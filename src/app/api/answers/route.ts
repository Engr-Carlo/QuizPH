import { auth } from "@/lib/auth";
import { checkRateLimit, jsonBodyError, readJsonBody, requestIdentity } from "@/lib/api-protection";
import {
  AnswerCheckpointError,
  saveAnswerCheckpoint,
  type CheckpointAnswer,
} from "@/lib/answer-checkpoint";
import { logCompute } from "@/lib/logCompute";
import { answerLimiter } from "@/lib/rate-limit";
import { touchUserActivity } from "@/lib/touch-user-activity";
import { NextResponse } from "next/server";

function isCheckpointAnswer(value: unknown): value is CheckpointAnswer {
  if (typeof value !== "object" || value === null) return false;
  const answer = value as Record<string, unknown>;
  return (
    typeof answer.questionId === "string" &&
    answer.questionId.length > 0 &&
    answer.questionId.length <= 100 &&
    typeof answer.answerText === "string" &&
    answer.answerText.length <= 20_000
  );
}

export async function POST(req: Request) {
  const startedAt = performance.now();
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await readJsonBody(req, 10_500_000);
    const participantId = body.participantId;
    const rate = await checkRateLimit(
      answerLimiter,
      req,
      "/api/answers",
      requestIdentity(req, session.user.id),
    );
    if (rate instanceof NextResponse) return rate;

    if (typeof participantId !== "string" || participantId.length > 100) {
      return NextResponse.json({ error: "Invalid participant" }, { status: 400 });
    }

    const rawAnswers: unknown[] = Array.isArray(body.answers)
      ? body.answers
      : body.questionId === undefined && body.answerText === undefined
        ? []
        : [{ questionId: body.questionId, answerText: body.answerText }];
    const finish = body.finish;
    if (finish !== undefined && typeof finish !== "boolean") {
      return NextResponse.json({ error: "Invalid finish flag" }, { status: 400 });
    }
    const maximumAnswerCount = finish === true ? 500 : 5;
    if (
      rawAnswers.length > maximumAnswerCount ||
      !rawAnswers.every(isCheckpointAnswer)
    ) {
      return NextResponse.json({ error: "Invalid answers" }, { status: 400 });
    }
    if (
      rawAnswers.length === 0 &&
      finish !== true &&
      body.lastQuestionIndex === undefined
    ) {
      return NextResponse.json({ error: "No checkpoint data supplied" }, { status: 400 });
    }

    const lastQuestionIndex = body.lastQuestionIndex;
    if (
      lastQuestionIndex !== undefined &&
      (!Number.isInteger(lastQuestionIndex) || (lastQuestionIndex as number) < 0)
    ) {
      return NextResponse.json({ error: "Invalid question index" }, { status: 400 });
    }

    await touchUserActivity(session.user.id);
    const checkpoint = await saveAnswerCheckpoint(session.user.id, {
      participantId,
      answers: rawAnswers as CheckpointAnswer[],
      lastQuestionIndex: lastQuestionIndex as number | undefined,
      finish,
    });

    await logCompute(
      "/api/answers",
      "session",
      performance.now() - startedAt,
      session.user.id,
    );
    const isLegacyRequest = !Array.isArray(body.answers)
      && body.questionId !== undefined;
    const response = isLegacyRequest
      ? {
          ...checkpoint,
          answer: checkpoint.lastAnswer
            ? {
                participantId,
                ...checkpoint.lastAnswer,
              }
            : undefined,
          isCorrect: checkpoint.lastAnswer?.isCorrect,
        }
      : checkpoint;
    return NextResponse.json(response, {
      status: checkpoint.alreadyFinished ? 200 : 201,
    });
  } catch (error) {
    if (error instanceof AnswerCheckpointError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof Error && (error.message === "BODY_TOO_LARGE" || error.message === "INVALID_JSON")) {
      return jsonBodyError(error);
    }
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2034") {
      return NextResponse.json(
        { error: "Checkpoint conflict. Please retry." },
        { status: 409 },
      );
    }
    console.error("Failed to save answer checkpoint", error);
    return NextResponse.json(
      { error: "Failed to save answer checkpoint" },
      { status: 500 },
    );
  }
}
