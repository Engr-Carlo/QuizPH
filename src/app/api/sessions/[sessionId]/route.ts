import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { pusherServer } from "@/lib/pusher-server";
import { getQuizActiveQuestionCount, selectQuestionsForSession } from "@/lib/utils";
import { touchUserActivity } from "@/lib/touch-user-activity";
import {
  endQuizSessionWithBilling,
  SessionBillingError,
  startQuizSessionWithBilling,
} from "@/lib/premium-session-billing";
import { WalletInsufficientCreditError } from "@/lib/teacher-wallet";
import { NextResponse } from "next/server";

function buildTimerState(startedAt: Date | null, durationSeconds: number) {
  if (!startedAt) {
    return { timeLeft: durationSeconds, timerEndsAt: null as string | null };
  }

  const timerEndsAt = new Date(startedAt.getTime() + durationSeconds * 1000);
  return {
    timeLeft: Math.max(
      0,
      Math.ceil((timerEndsAt.getTime() - Date.now()) / 1000),
    ),
    timerEndsAt: timerEndsAt.toISOString(),
  };
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user.role !== "TEACHER" && session.user.role !== "SUPER_ADMIN")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { sessionId } = await params;
  const body = await req.json();
  const { status, archived, basicMode } = body;

  if (typeof archived !== "boolean" && !["ACTIVE", "ENDED"].includes(status)) {
    return NextResponse.json({ error: "Invalid session update" }, { status: 400 });
  }

  const quizSession = await prisma.quizSession.findUnique({
    where: { id: sessionId },
    include: { quiz: true },
  });

  if (!quizSession || (quizSession.quiz.teacherId !== session.user.id && session.user.role !== "SUPER_ADMIN")) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (typeof archived === "boolean") {
    if (quizSession.status !== "ENDED") {
      return NextResponse.json({ error: "Only ended sessions can be archived" }, { status: 400 });
    }

    const updated = await prisma.quizSession.update({
      where: { id: sessionId },
      data: { archivedAt: archived ? new Date() : null },
    });

    return NextResponse.json(updated);
  }

  let updated;
  try {
    updated = status === "ACTIVE"
      ? await startQuizSessionWithBilling(sessionId, {
          basicMode: basicMode === true,
        })
      : await endQuizSessionWithBilling(sessionId);
  } catch (error) {
    if (error instanceof WalletInsufficientCreditError) {
      return NextResponse.json({
        error: error.message,
        code: "INSUFFICIENT_CREDITS",
        requiredCentavos: error.requiredCentavos,
        availableCentavos: error.availableCentavos,
      }, { status: 402 });
    }
    if (error instanceof SessionBillingError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2034"
    ) {
      return NextResponse.json(
        { error: "The session changed while updating it. Please retry." },
        { status: 409 },
      );
    }
    console.error("Failed to update billed quiz session", error);
    return NextResponse.json(
      { error: "Failed to update quiz session" },
      { status: 500 },
    );
  }

  // Notify all participants via Pusher
  await pusherServer.trigger(`session-${sessionId}`, "session-status", {
    status: updated.status,
  });

  return NextResponse.json(updated);
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user.role !== "TEACHER" && session.user.role !== "SUPER_ADMIN")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { sessionId } = await params;

  const quizSession = await prisma.quizSession.findUnique({
    where: { id: sessionId },
    include: { quiz: true },
  });

  if (!quizSession || (quizSession.quiz.teacherId !== session.user.id && session.user.role !== "SUPER_ADMIN")) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (quizSession.status !== "ENDED") {
    return NextResponse.json({ error: "Only ended sessions can be deleted" }, { status: 400 });
  }

  await prisma.quizSession.delete({ where: { id: sessionId } });

  return NextResponse.json({ message: "Session deleted" });
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user.role === "STUDENT") {
    return NextResponse.json(
      { error: "Use the student session endpoint" },
      { status: 403 },
    );
  }

  let currentUserId: string | null = session.user.id ?? null;
  if (!currentUserId && session.user.email) {
    const userByEmail = await prisma.user.findUnique({
      where: { email: session.user.email.toLowerCase().trim() },
      select: { id: true },
    });
    currentUserId = userByEmail?.id ?? null;
  }
  if (!currentUserId) {
    return NextResponse.json(
      { error: "Session user identity unavailable" },
      { status: 401 },
    );
  }

  const { sessionId } = await params;
  const quizSession = await prisma.quizSession.findUnique({
    where: { id: sessionId },
    select: {
      id: true,
      code: true,
      status: true,
      startedAt: true,
      endedAt: true,
      archivedAt: true,
      createdAt: true,
      quizId: true,
      quiz: {
        select: {
          id: true,
          title: true,
          timerType: true,
          duration: true,
          questionSelectionMode: true,
          randomQuestionScope: true,
          questionDrawCount: true,
          randomizeQuestions: true,
          randomizeAnswers: true,
          antiCheatEnabled: true,
          allowSkip: true,
          teacherId: true,
          questions: {
            select: {
              id: true,
              type: true,
              topic: true,
              text: true,
              order: true,
              includedInQuiz: true,
              points: true,
              mathTolerance: true,
              options: {
                select: { id: true, text: true, isCorrect: true },
              },
            },
            orderBy: { order: "asc" },
          },
        },
      },
      participants: {
        select: {
          id: true,
          score: true,
          isFinished: true,
          finishedAt: true,
          joinedAt: true,
          quizStartedAt: true,
          lastQuestionIndex: true,
          sessionId: true,
          userId: true,
          user: { select: { name: true, email: true } },
          violations: { select: { type: true, timestamp: true } },
          answers: {
            select: { questionId: true, isCorrect: true, answerText: true },
          },
        },
        orderBy: { score: "desc" },
      },
    },
  });
  if (!quizSession) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const isTeacher = quizSession.quiz.teacherId === currentUserId;
  const isAdmin = session.user.role === "SUPER_ADMIN";
  const isParticipant = quizSession.participants.some(
    (participant: (typeof quizSession.participants)[number]) =>
      participant.userId === currentUserId,
  );
  if (!isTeacher && !isAdmin && !isParticipant) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await touchUserActivity(currentUserId);
  const participantId = new URL(req.url).searchParams.get("participantId") || "";
  const seed =
    quizSession.quiz.questionSelectionMode === "RANDOM" &&
    quizSession.quiz.randomQuestionScope === "PARTICIPANT" &&
    participantId
      ? `${quizSession.id}:${participantId}`
      : quizSession.id;
  const selectedQuestions = selectQuestionsForSession({
    questions: quizSession.quiz.questions,
    mode: quizSession.quiz.questionSelectionMode,
    drawCount: quizSession.quiz.questionDrawCount,
    seed,
  });
  const activeQuestionCount = getQuizActiveQuestionCount({
    questions: quizSession.quiz.questions,
    mode: quizSession.quiz.questionSelectionMode,
    drawCount: quizSession.quiz.questionDrawCount,
  });
  const participants = quizSession.participants.map((
    participant: (typeof quizSession.participants)[number],
  ) => {
    const timerState = buildTimerState(
      participant.quizStartedAt,
      quizSession.quiz.duration,
    );
    return {
      ...participant,
      timeLeft: participant.isFinished ? 0 : timerState.timeLeft,
      timerEndsAt: participant.isFinished ? null : timerState.timerEndsAt,
    };
  });

  let resumeData: {
    timeLeft: number;
    lastQuestionIndex: number;
    timerEndsAt: string | null;
    isFinished?: boolean;
    alreadyCompleted?: boolean;
    score?: number | null;
  } | null = null;
  if (quizSession.status === "ACTIVE") {
    const participant = participantId
      ? await prisma.participant.findFirst({
          where: { id: participantId, sessionId },
        })
      : await prisma.participant.findFirst({
          where: { userId: currentUserId, sessionId },
        });
    if (participant?.isFinished) {
      resumeData = {
        isFinished: true,
        alreadyCompleted: true,
        score: participant.score,
        timeLeft: 0,
        lastQuestionIndex: 0,
        timerEndsAt: null,
      };
    } else if (participant) {
      let startedAt = participant.quizStartedAt;
      if (!startedAt) {
        const updated = await prisma.participant.update({
          where: { id: participant.id },
          data: { quizStartedAt: new Date() },
        });
        startedAt = updated.quizStartedAt;
      }
      const timerState = buildTimerState(startedAt, quizSession.quiz.duration);
      resumeData = {
        timeLeft: timerState.timeLeft,
        lastQuestionIndex: participant.lastQuestionIndex,
        timerEndsAt: timerState.timerEndsAt,
      };
    }
  }

  return NextResponse.json({
    ...quizSession,
    participants,
    quiz: {
      ...quizSession.quiz,
      activeQuestionCount,
      questions: selectedQuestions,
    },
    resumeData,
  });
}
