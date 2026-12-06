import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export class QuizEditLockedError extends Error {
  constructor() {
    super(
      "This quiz is being used by an active premium session and cannot be changed until it ends.",
    );
  }
}

export class QuizQuestionMismatchError extends Error {
  constructor() {
    super("Question not found in this quiz.");
  }
}

export async function withQuizEditLock<T>(
  quizId: string,
  operation: (transaction: Pick<
    typeof prisma,
    "$queryRaw" |
    "quiz" |
    "quizSession" |
    "question" |
    "option" |
    "answer" |
    "participant"
  >) => Promise<T>,
) {
  return prisma.$transaction(async (transactionClient) => {
    const transaction = transactionClient as unknown as Pick<
      typeof prisma,
      "$queryRaw" |
      "quiz" |
      "quizSession" |
      "question" |
      "option" |
      "answer" |
      "participant"
    >;
    await transaction.$queryRaw(Prisma.sql`
      SELECT "id"
      FROM "Quiz"
      WHERE "id" = ${quizId}
      FOR UPDATE
    `);
    const activePremiumSessions = await transaction.quizSession.count({
      where: {
        quizId,
        status: "ACTIVE",
        premiumAntiCheatEnabled: true,
        billingStatus: "RESERVED",
      },
    });
    if (activePremiumSessions > 0) {
      throw new QuizEditLockedError();
    }
    return operation(transaction);
  }, { isolationLevel: "Serializable", timeout: 20_000 });
}
