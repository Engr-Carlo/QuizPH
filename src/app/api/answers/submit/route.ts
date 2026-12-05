import { auth } from "@/lib/auth";
import { logCompute } from "@/lib/logCompute";
import { touchUserActivity } from "@/lib/touch-user-activity";
import { checkRateLimit, jsonBodyError, readJsonBody, requestIdentity } from "@/lib/api-protection";
import { submitLimiter } from "@/lib/rate-limit";
import { AnswerCheckpointError, saveAnswerCheckpoint } from "@/lib/answer-checkpoint";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const t0 = performance.now();
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { participantId } = await readJsonBody(req, 4_000);
    const rate = await checkRateLimit(submitLimiter, req, "/api/answers/submit", requestIdentity(req, session.user.id));
    if (rate instanceof NextResponse) return rate;
    if (typeof participantId !== "string" || participantId.length > 100) {
      return NextResponse.json({ error: "Invalid participant" }, { status: 400 });
    }

    await touchUserActivity(session.user.id);
    const checkpoint = await saveAnswerCheckpoint(session.user.id, {
      participantId,
      answers: [],
      finish: true,
    });

    await logCompute("/api/answers/submit", "session", performance.now() - t0, session.user.id);
    return NextResponse.json({
      id: checkpoint.participantId,
      isFinished: true,
      ...checkpoint,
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
        { error: "Submission conflict. Please retry." },
        { status: 409 },
      );
    }
    console.error("Failed to submit quiz", error);
    return NextResponse.json(
      { error: "Failed to submit quiz" },
      { status: 500 }
    );
  }
}
