import { Prisma, type QuizSession } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  calculateLateParticipantReservationCentavos,
  calculatePremiumSessionCentavos,
  getMaximumSessionSeconds,
  PREMIUM_PRICING_VERSION,
  PREMIUM_RATES_CENTAVOS,
} from "@/lib/premium-session-pricing";
import { getQuizActiveQuestionCount } from "@/lib/utils";
import {
  ensureMonthlyTeacherCredit,
  ensureTeacherWallet,
  WalletInsufficientCreditError,
} from "@/lib/teacher-wallet";

export class SessionBillingError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
  }
}

interface LockedSession {
  id: string;
  quizId: string;
  status: "WAITING" | "ACTIVE" | "ENDED";
  startedAt: Date | null;
  endedAt: Date | null;
  premiumAntiCheatEnabled: boolean;
  billingStatus: "NONE" | "RESERVED" | "SETTLED" | "RELEASED";
  billingQuestionCount: number;
  billingParticipantDurationSeconds: number;
  billingDurationSeconds: number;
  reservedCentavos: number;
  teacherId: string;
}

interface LockedWallet {
  id: string;
  freeBalanceCentavos: number;
  paidBalanceCentavos: number;
  reservedCentavos: number;
}

function billingTransaction(
  transaction: unknown,
) {
  return transaction as unknown as Pick<
    typeof prisma,
    "$queryRaw" |
    "quiz" |
    "participant" |
    "quizSession" |
    "teacherWallet" |
    "walletTransaction"
  >;
}

async function lockWallet(
  transaction: ReturnType<typeof billingTransaction>,
  teacherId: string,
) {
  const [wallet] = await transaction.$queryRaw<LockedWallet[]>(Prisma.sql`
    SELECT
      wallet."id",
      wallet."freeBalanceCentavos",
      wallet."paidBalanceCentavos",
      wallet."reservedCentavos"
    FROM "TeacherWallet" AS wallet
    WHERE wallet."userId" = ${teacherId}
    FOR UPDATE OF wallet
  `);
  if (!wallet) throw new SessionBillingError("Teacher wallet was not found.", 400);
  return wallet;
}

async function lockSession(
  transaction: ReturnType<typeof billingTransaction>,
  sessionId: string,
) {
  const [session] = await transaction.$queryRaw<LockedSession[]>(Prisma.sql`
    SELECT
      session."id",
      session."quizId",
      session."status",
      session."startedAt",
      session."endedAt",
      session."premiumAntiCheatEnabled",
      session."billingStatus",
      session."billingQuestionCount",
      session."billingParticipantDurationSeconds",
      session."billingDurationSeconds",
      session."reservedCentavos",
      quiz."teacherId"
    FROM "QuizSession" AS session
    INNER JOIN "Quiz" AS quiz ON quiz."id" = session."quizId"
    WHERE session."id" = ${sessionId}
    FOR UPDATE OF session
  `);
  if (!session) throw new SessionBillingError("Session not found.", 404);
  return session;
}

export async function startQuizSessionWithBilling(
  sessionId: string,
  options: { basicMode?: boolean } = {},
) {
  const preliminarySession = await prisma.quizSession.findUnique({
    where: { id: sessionId },
    select: {
      quiz: {
        select: { id: true, teacherId: true, antiCheatEnabled: true },
      },
    },
  });
  if (!preliminarySession) throw new SessionBillingError("Session not found.", 404);

  const monthlyCredit = await ensureMonthlyTeacherCredit(
    preliminarySession.quiz.teacherId,
  );
  await ensureTeacherWallet(preliminarySession.quiz.teacherId);
  const idempotencyKey = `session-reservation:${sessionId}:start`;

  return prisma.$transaction(async (transactionClient) => {
    const transaction = billingTransaction(transactionClient);
    await transaction.$queryRaw(Prisma.sql`
      SELECT "id"
      FROM "Quiz"
      WHERE "id" = ${preliminarySession.quiz.id}
      FOR UPDATE
    `);
    const lockedSession = await lockSession(transaction, sessionId);
    if (lockedSession.status === "ENDED") {
      throw new SessionBillingError("This session has already ended.", 400);
    }
    if (lockedSession.status !== "WAITING") {
      return transaction.quizSession.findUniqueOrThrow({ where: { id: sessionId } });
    }

    const quiz = await transaction.quiz.findUniqueOrThrow({
      where: { id: lockedSession.quizId },
      select: {
        antiCheatEnabled: true,
        timerType: true,
        duration: true,
        questionSelectionMode: true,
        questionDrawCount: true,
        questions: {
          select: { id: true, order: true, includedInQuiz: true },
        },
      },
    });
    const premiumEnabled =
      quiz.antiCheatEnabled && options.basicMode !== true;
    if (!premiumEnabled) {
      const startedAt = new Date();
      await transaction.participant.updateMany({
        where: { sessionId, quizStartedAt: null },
        data: { quizStartedAt: startedAt },
      });
      return transaction.quizSession.update({
        where: { id: sessionId },
        data: {
          status: "ACTIVE",
          startedAt,
          archivedAt: null,
          premiumAntiCheatEnabled: false,
          billingStatus: "NONE",
          billingPricingVersion: null,
          billingQuestionCount: 0,
          billingParticipantDurationSeconds: 0,
          billingDurationSeconds: 0,
          reservedCentavos: 0,
          chargedCentavos: 0,
        },
      });
    }
    if (!monthlyCredit.entitlement.eligible) {
      const questionCount = getQuizActiveQuestionCount({
        questions: quiz.questions,
        mode: quiz.questionSelectionMode,
        drawCount: quiz.questionDrawCount,
      });
      const participantCount = await transaction.participant.count({
        where: { sessionId },
      });
      const durationSeconds = getMaximumSessionSeconds(
        quiz.timerType,
        quiz.duration,
        questionCount,
      );
      const estimate = calculatePremiumSessionCentavos({
        participantCount,
        questionCount,
        elapsedMinutes: Math.ceil(durationSeconds / 60),
      });
      throw new WalletInsufficientCreditError(estimate.totalCentavos, 0);
    }

    const questionCount = getQuizActiveQuestionCount({
      questions: quiz.questions,
      mode: quiz.questionSelectionMode,
      drawCount: quiz.questionDrawCount,
    });
    const participantCount = await transaction.participant.count({
      where: { sessionId },
    });
    const participantDurationSeconds = getMaximumSessionSeconds(
      quiz.timerType,
      quiz.duration,
      questionCount,
    );
    const estimate = calculatePremiumSessionCentavos({
      participantCount,
      questionCount,
      elapsedMinutes: Math.ceil(participantDurationSeconds / 60),
    });
    const wallet = await lockWallet(transaction, lockedSession.teacherId);
    const startedAt = new Date();
    const availableCentavos =
      wallet.freeBalanceCentavos +
      wallet.paidBalanceCentavos -
      wallet.reservedCentavos;
    const requiredCentavos = estimate.totalCentavos;
    if (availableCentavos < requiredCentavos) {
      throw new WalletInsufficientCreditError(
        requiredCentavos,
        Math.max(0, availableCentavos),
      );
    }

    const updatedWallet = await transaction.teacherWallet.update({
      where: { id: wallet.id },
      data: { reservedCentavos: { increment: requiredCentavos } },
      select: {
        freeBalanceCentavos: true,
        paidBalanceCentavos: true,
        reservedCentavos: true,
      },
    });
    await transaction.walletTransaction.create({
      data: {
        walletId: wallet.id,
        type: "SESSION_RESERVATION",
        amountCentavos: requiredCentavos,
        reservedDelta: requiredCentavos,
        description: "Premium anti-cheat session reservation",
        sessionId,
        idempotencyKey,
        freeBalanceAfter: updatedWallet.freeBalanceCentavos,
        paidBalanceAfter: updatedWallet.paidBalanceCentavos,
        reservedAfter: updatedWallet.reservedCentavos,
      },
    });
    await transaction.participant.updateMany({
      where: { sessionId, quizStartedAt: null },
      data: { quizStartedAt: startedAt },
    });
    return transaction.quizSession.update({
      where: { id: sessionId },
      data: {
        status: "ACTIVE",
        startedAt,
        archivedAt: null,
        premiumAntiCheatEnabled: true,
        billingStatus: "RESERVED",
        billingPricingVersion: PREMIUM_PRICING_VERSION,
        billingQuestionCount: questionCount,
        billingParticipantDurationSeconds: participantDurationSeconds,
        billingDurationSeconds: participantDurationSeconds,
        reservedCentavos: requiredCentavos,
        chargedCentavos: 0,
        billedParticipantCount: participantCount,
        billedElapsedMinutes: Math.ceil(participantDurationSeconds / 60),
      },
    });
  }, { isolationLevel: "Serializable" });
}

export async function joinStudentToSessionWithBilling(
  sessionId: string,
  studentId: string,
  participantCap: number,
) {
  return prisma.$transaction(async (transactionClient) => {
    const transaction = billingTransaction(transactionClient);
    const session = await lockSession(transaction, sessionId);
    if (session.status === "ENDED") {
      throw new SessionBillingError("This quiz has already ended.", 400);
    }
    const joinedAt = new Date();

    const participantCount = await transaction.participant.count({
      where: { sessionId },
    });
    if (participantCount >= participantCap) {
      throw new SessionBillingError(
        "This session has reached its participant capacity.",
        429,
      );
    }

    if (
      session.status === "ACTIVE" &&
      session.premiumAntiCheatEnabled &&
      session.billingStatus === "RESERVED"
    ) {
      const wallet = await lockWallet(transaction, session.teacherId);
      let requiredCentavos = calculateLateParticipantReservationCentavos(
        session.billingQuestionCount,
      );
      const elapsedSeconds = session.startedAt
        ? Math.max(
            0,
            Math.floor((joinedAt.getTime() - session.startedAt.getTime()) / 1000),
          )
        : 0;
      const candidateSessionDurationSeconds =
        elapsedSeconds + session.billingParticipantDurationSeconds;
      const previousDurationMinutes = Math.ceil(session.billingDurationSeconds / 60);
      const candidateDurationMinutes = Math.ceil(candidateSessionDurationSeconds / 60);
      requiredCentavos +=
        Math.max(0, candidateDurationMinutes - previousDurationMinutes) *
        PREMIUM_RATES_CENTAVOS.sessionMinute;
      const availableCentavos =
        wallet.freeBalanceCentavos +
        wallet.paidBalanceCentavos -
        wallet.reservedCentavos;
      if (availableCentavos < requiredCentavos) {
        throw new WalletInsufficientCreditError(requiredCentavos, availableCentavos);
      }

      const updatedWallet = await transaction.teacherWallet.update({
        where: { id: wallet.id },
        data: { reservedCentavos: { increment: requiredCentavos } },
        select: {
          freeBalanceCentavos: true,
          paidBalanceCentavos: true,
          reservedCentavos: true,
        },
      });
      await transaction.walletTransaction.create({
        data: {
          walletId: wallet.id,
          type: "SESSION_RESERVATION_INCREASE",
          amountCentavos: requiredCentavos,
          reservedDelta: requiredCentavos,
          description: "Additional premium capacity for a late student",
          sessionId,
          idempotencyKey: `session-reservation:${sessionId}:student:${studentId}`,
          freeBalanceAfter: updatedWallet.freeBalanceCentavos,
          paidBalanceAfter: updatedWallet.paidBalanceCentavos,
          reservedAfter: updatedWallet.reservedCentavos,
        },
      });
      await transaction.quizSession.update({
        where: { id: sessionId },
        data: {
          reservedCentavos: { increment: requiredCentavos },
          billedParticipantCount: { increment: 1 },
          billingDurationSeconds: Math.max(
            session.billingDurationSeconds,
            candidateSessionDurationSeconds,
          ),
        },
      });
    }

    const participant = await transaction.participant.create({
      data: {
        sessionId,
        userId: studentId,
        quizStartedAt: session.status === "ACTIVE" ? joinedAt : null,
      },
    });
    return { participant, session };
  }, { isolationLevel: "Serializable" });
}

export async function endQuizSessionWithBilling(
  sessionId: string,
): Promise<QuizSession> {
  return prisma.$transaction(async (transactionClient) => {
    const transaction = billingTransaction(transactionClient);
    const session = await lockSession(transaction, sessionId);
    if (session.status === "ENDED") {
      return transaction.quizSession.findUniqueOrThrow({ where: { id: sessionId } });
    }

    if (
      !session.premiumAntiCheatEnabled ||
      session.billingStatus !== "RESERVED"
    ) {
      const endedAt = new Date();
      return transaction.quizSession.update({
        where: { id: sessionId },
        data: {
          status: "ENDED",
          endedAt,
          billingStatus: session.premiumAntiCheatEnabled ? "RELEASED" : "NONE",
        },
      });
    }

    const wallet = await lockWallet(transaction, session.teacherId);
    const endedAt = new Date();
    const participantCount = await transaction.participant.count({
      where: { sessionId },
    });
    // Each premium timer is bounded at start and late joins reserve additional
    // time, so bill only the reserved activity window even if the teacher leaves
    // the monitor open long after students have completed.
    const actualSeconds = session.startedAt
      ? Math.max(
          0,
          Math.min(
            Math.floor((endedAt.getTime() - session.startedAt.getTime()) / 1000),
            session.billingDurationSeconds,
          ),
        )
      : 0;
    const elapsedMinutes = Math.ceil(actualSeconds / 60);
    const charge = calculatePremiumSessionCentavos({
      participantCount,
      questionCount: session.billingQuestionCount,
      elapsedMinutes,
    });
    if (charge.totalCentavos > session.reservedCentavos) {
      throw new SessionBillingError(
        "Premium reservation is no longer sufficient for this session.",
        409,
      );
    }

    const freeCharge = Math.min(
      wallet.freeBalanceCentavos,
      charge.totalCentavos,
    );
    const paidCharge = charge.totalCentavos - freeCharge;
    // A PayMongo refund can reduce paid credits after an active session has
    // already reserved them. Honor the reservation and carry the resulting
    // paid-credit debt forward; future purchases naturally repay it.

    const updatedWallet = await transaction.teacherWallet.update({
      where: { id: wallet.id },
      data: {
        freeBalanceCentavos: { decrement: freeCharge },
        paidBalanceCentavos: { decrement: paidCharge },
        reservedCentavos: { decrement: session.reservedCentavos },
      },
      select: {
        freeBalanceCentavos: true,
        paidBalanceCentavos: true,
        reservedCentavos: true,
      },
    });
    await transaction.walletTransaction.create({
      data: {
        walletId: wallet.id,
        type: "SESSION_CHARGE",
        amountCentavos: charge.totalCentavos,
        freeDelta: -freeCharge,
        paidDelta: -paidCharge,
        reservedDelta: -session.reservedCentavos,
        description:
          `Premium anti-cheat: ${participantCount} student(s), ` +
          `${session.billingQuestionCount} questions, ${elapsedMinutes} minute(s)`,
        sessionId,
        idempotencyKey: `session-charge:${sessionId}`,
        freeBalanceAfter: updatedWallet.freeBalanceCentavos,
        paidBalanceAfter: updatedWallet.paidBalanceCentavos,
        reservedAfter: updatedWallet.reservedCentavos,
      },
    });
    return transaction.quizSession.update({
      where: { id: sessionId },
      data: {
        status: "ENDED",
        endedAt,
        billingStatus: "SETTLED",
        reservedCentavos: 0,
        chargedCentavos: charge.totalCentavos,
        billedParticipantCount: participantCount,
        billedElapsedMinutes: elapsedMinutes,
        billedAt: endedAt,
      },
    });
  }, { isolationLevel: "Serializable" });
}
