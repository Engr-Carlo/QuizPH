import { randomUUID } from "crypto";
import { Prisma, type Option } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { pusherServer } from "@/lib/pusher-server";
import { selectQuestionsForSession } from "@/lib/utils";

export interface CheckpointAnswer {
  questionId: string;
  answerText: string;
}

export interface AnswerCheckpointInput {
  participantId: string;
  answers: CheckpointAnswer[];
  lastQuestionIndex?: number;
  finish?: boolean;
}

interface AnswerQuestion {
  id: string;
  order: number;
  includedInQuiz: boolean;
  type: string;
  points: number;
  mathTolerance: number;
  options: Option[];
}

interface ChangedAnswer extends CheckpointAnswer {
  isCorrect: boolean;
}

interface ParticipantUpdateRow {
  score: number;
  isFinished: boolean;
  finishedAt: Date | null;
  lastQuestionIndex: number;
}

interface LockedParticipant {
  score: number;
  isFinished: boolean;
  finishedAt: Date | null;
  lastQuestionIndex: number;
  sessionStatus: "WAITING" | "ACTIVE" | "ENDED";
}

interface StoredAnswer {
  questionId: string;
  answerText: string;
  isCorrect: boolean;
}

export class AnswerCheckpointError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

function isAnswerCorrect(question: AnswerQuestion, answerText: string) {
  const correctOption = question.options.find((option) => option.isCorrect);

  if (question.type === "MCQ" || question.type === "TRUE_FALSE") {
    return correctOption?.id === answerText || correctOption?.text === answerText;
  }

  if (question.type === "SHORT_ANSWER") {
    return correctOption?.text.toLowerCase().trim() === answerText.toLowerCase().trim();
  }

  if (question.type === "MATH") {
    const normalize = (value: string) => {
      const stripped = value.replace(/\s/g, "");
      if (/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(stripped)) {
        const number = Number(stripped);
        if (Number.isFinite(number)) return number;
      }
      return stripped.toLowerCase();
    };
    const correct = normalize(correctOption?.text ?? "");
    const student = normalize(answerText);
    if (typeof correct === "number" && typeof student === "number") {
      const tolerance = question.mathTolerance > 0 ? question.mathTolerance : 1e-9;
      return Math.abs(correct - student) <= tolerance;
    }
    return correct === student;
  }

  return false;
}

function answerInsertValue(
  participantId: string,
  answer: ChangedAnswer,
  timestamp: Date,
) {
  return Prisma.sql`
    (${randomUUID()}, ${answer.answerText}, ${answer.isCorrect}, ${timestamp},
     ${participantId}, ${answer.questionId})
  `;
}

export async function saveAnswerCheckpoint(
  userId: string,
  input: AnswerCheckpointInput,
) {
  const { participantId } = input;
  const finish = input.finish === true;
  const latestAnswers = new Map<string, string>();
  for (const answer of input.answers) {
    latestAnswers.set(answer.questionId, answer.answerText);
  }

  const participant = await prisma.participant.findUnique({
    where: { id: participantId },
    select: {
      id: true,
      userId: true,
      score: true,
      isFinished: true,
      finishedAt: true,
      lastQuestionIndex: true,
      sessionId: true,
      user: { select: { name: true } },
      session: {
        select: {
          status: true,
          quiz: {
            select: {
              questionSelectionMode: true,
              randomQuestionScope: true,
              questionDrawCount: true,
              questions: {
                select: { id: true, order: true, includedInQuiz: true },
                orderBy: { order: "asc" },
              },
            },
          },
        },
      },
      _count: { select: { answers: true } },
    },
  });

  if (!participant || participant.userId !== userId) {
    throw new AnswerCheckpointError("Forbidden", 403);
  }

  if (participant.isFinished) {
    if (!finish) {
      throw new AnswerCheckpointError("Quiz is already finished", 400);
    }
    if (!participant.finishedAt) {
      await prisma.participant.update({
        where: { id: participantId },
        data: { finishedAt: new Date() },
      });
    }
    return {
      participantId,
      score: participant.score,
      answerCount: participant._count.answers,
      savedCount: 0,
      newlyAnsweredCount: 0,
      finished: true,
      alreadyFinished: true,
    };
  }

  if (participant.session.status !== "ACTIVE" && !finish) {
    throw new AnswerCheckpointError("Quiz is not active for this participant", 400);
  }

  const allowedQuestions = selectQuestionsForSession({
    questions: participant.session.quiz.questions,
    mode: participant.session.quiz.questionSelectionMode,
    drawCount: participant.session.quiz.questionDrawCount,
    seed: participant.session.quiz.questionSelectionMode === "RANDOM"
      && participant.session.quiz.randomQuestionScope === "PARTICIPANT"
        ? `${participant.sessionId}:${participant.id}`
        : participant.sessionId,
  });
  const allowedQuestionIds = new Set(allowedQuestions.map((question) => question.id));
  if ([...latestAnswers.keys()].some((questionId) => !allowedQuestionIds.has(questionId))) {
    throw new AnswerCheckpointError("Question is not assigned to this participant", 403);
  }

  let questions: AnswerQuestion[] = [];
  if (latestAnswers.size > 0) {
    questions = await prisma.question.findMany({
      where: { id: { in: [...latestAnswers.keys()] } },
      select: {
        id: true,
        order: true,
        includedInQuiz: true,
        type: true,
        points: true,
        mathTolerance: true,
        options: true,
      },
    }) as AnswerQuestion[];
  }
  const questionMap = new Map(questions.map((question) => [question.id, question]));

  const evaluatedAnswers: ChangedAnswer[] = [...latestAnswers].map(
    ([questionId, answerText]) => {
      const question = questionMap.get(questionId);
      if (!question) {
        throw new AnswerCheckpointError("Question not found", 404);
      }
      return {
        questionId,
        answerText,
        isCorrect: isAnswerCorrect(question, answerText),
      };
    },
  );

  const nextQuestionIndex = input.lastQuestionIndex === undefined
    ? participant.lastQuestionIndex
    : Math.min(
        Math.max(0, Math.trunc(input.lastQuestionIndex)),
        Math.max(0, allowedQuestions.length - 1),
      );
  const answeredAt = new Date();

  const checkpoint = await prisma.$transaction(async (transactionClient) => {
    const transaction = transactionClient as unknown as Pick<
      typeof prisma,
      "$queryRaw" | "$executeRaw"
    >;
    const [lockedParticipant] = await transaction.$queryRaw<LockedParticipant[]>(Prisma.sql`
      SELECT
        participant."score",
        participant."isFinished",
        participant."finishedAt",
        participant."lastQuestionIndex",
        session."status" AS "sessionStatus"
      FROM "Participant" AS participant
      INNER JOIN "QuizSession" AS session ON session."id" = participant."sessionId"
      WHERE participant."id" = ${participantId}
        AND participant."userId" = ${userId}
      FOR UPDATE OF participant
    `);

    if (!lockedParticipant) {
      throw new AnswerCheckpointError("Participant not found", 403);
    }
    if (lockedParticipant.isFinished) {
      if (!finish) {
        throw new AnswerCheckpointError("Quiz is already finished", 400);
      }
      const [count] = await transaction.$queryRaw<Array<{ answerCount: number }>>(Prisma.sql`
        SELECT COUNT(*)::integer AS "answerCount"
        FROM "Answer"
        WHERE "participantId" = ${participantId}
      `);
      return {
        updatedParticipant: lockedParticipant,
        answerCount: count?.answerCount ?? 0,
        newlyAnsweredCount: 0,
        changedAnswers: [] as ChangedAnswer[],
        alreadyFinished: true,
      };
    }
    if (lockedParticipant.sessionStatus !== "ACTIVE" && !finish) {
      throw new AnswerCheckpointError("Quiz is not active for this participant", 400);
    }

    const existingAnswers: StoredAnswer[] = evaluatedAnswers.length > 0
      ? await transaction.$queryRaw<StoredAnswer[]>(Prisma.sql`
          SELECT "questionId", "answerText", "isCorrect"
          FROM "Answer"
          WHERE "participantId" = ${participantId}
            AND "questionId" IN (${Prisma.join(evaluatedAnswers.map(
              (answer) => answer.questionId,
            ))})
        `)
      : [];
    const existingByQuestion = new Map<string, StoredAnswer>(
      existingAnswers.map((answer: StoredAnswer) => [answer.questionId, answer]),
    );
    const changedAnswers = evaluatedAnswers.filter((answer) => {
      const existing = existingByQuestion.get(answer.questionId);
      return !existing
        || existing.answerText !== answer.answerText
        || existing.isCorrect !== answer.isCorrect;
    });
    const newlyAnsweredCount = evaluatedAnswers.filter(
      (answer) => !existingByQuestion.has(answer.questionId),
    ).length;

    if (changedAnswers.length > 0) {
      const answerValues = changedAnswers.map((answer) =>
        answerInsertValue(participantId, answer, answeredAt),
      );
      await transaction.$executeRaw(Prisma.sql`
        INSERT INTO "Answer" (
          "id", "answerText", "isCorrect", "answeredAt", "participantId", "questionId"
        )
        VALUES ${Prisma.join(answerValues)}
        ON CONFLICT ("participantId", "questionId") DO UPDATE SET
          "answerText" = EXCLUDED."answerText",
          "isCorrect" = EXCLUDED."isCorrect",
          "answeredAt" = EXCLUDED."answeredAt"
      `);
    }

    const [updatedParticipant] = await transaction.$queryRaw<ParticipantUpdateRow[]>(Prisma.sql`
      UPDATE "Participant" AS participant
      SET
        "score" = COALESCE((
          SELECT SUM(
            CASE WHEN answer."isCorrect" THEN question."points" ELSE 0 END
          )::integer
          FROM "Answer" AS answer
          INNER JOIN "Question" AS question ON question."id" = answer."questionId"
          WHERE answer."participantId" = participant."id"
        ), 0),
        "lastQuestionIndex" = ${nextQuestionIndex},
        "isFinished" = ${finish},
        "finishedAt" = ${finish
          ? lockedParticipant.finishedAt ?? answeredAt
          : lockedParticipant.finishedAt}
      WHERE participant."id" = ${participantId}
      RETURNING
        "score",
        "isFinished",
        "finishedAt",
        "lastQuestionIndex"
    `);
    if (!updatedParticipant) {
      throw new AnswerCheckpointError("Participant could not be updated", 409);
    }
    const [count] = await transaction.$queryRaw<Array<{ answerCount: number }>>(Prisma.sql`
      SELECT COUNT(*)::integer AS "answerCount"
      FROM "Answer"
      WHERE "participantId" = ${participantId}
    `);
    return {
      updatedParticipant,
      answerCount: count?.answerCount ?? 0,
      newlyAnsweredCount,
      changedAnswers,
      alreadyFinished: false,
    };
  }, { isolationLevel: "Serializable" });

  const {
    updatedParticipant,
    answerCount,
    newlyAnsweredCount,
    changedAnswers,
    alreadyFinished,
  } = checkpoint;
  if (finish) {
    if (alreadyFinished) {
      return {
        participantId,
        score: updatedParticipant.score,
        answerCount,
        savedCount: 0,
        newlyAnsweredCount: 0,
        finished: true,
        alreadyFinished: true,
        lastAnswer: evaluatedAnswers.at(-1),
      };
    }
    await pusherServer.trigger(
      `session-${participant.sessionId}`,
      "participant-finished",
      {
        participantId,
        participantName: participant.user.name,
        score: updatedParticipant.score,
        answerCount,
      },
    ).catch((error) => {
      console.error("Failed to publish participant finish event", error);
    });
  } else if (changedAnswers.length > 0) {
    await pusherServer.trigger(
      `session-${participant.sessionId}`,
      "answer-submitted",
      {
        participantId,
        participantName: participant.user.name,
        score: updatedParticipant.score,
        answerCount,
        newlyAnsweredCount,
      },
    ).catch((error) => {
      console.error("Failed to publish answer checkpoint event", error);
    });
  }

  return {
    participantId,
    score: updatedParticipant.score,
    answerCount,
    savedCount: changedAnswers.length,
    newlyAnsweredCount,
    finished: updatedParticipant.isFinished,
    alreadyFinished: false,
    lastAnswer: evaluatedAnswers.at(-1),
  };
}
