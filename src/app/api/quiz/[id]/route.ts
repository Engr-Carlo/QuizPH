import { auth } from "@/lib/auth";
import { getQuizWithLegacyFallback } from "@/lib/legacy-quiz-api";
import { logCompute } from "@/lib/logCompute";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { QuizEditLockedError, withQuizEditLock } from "@/lib/quiz-edit-guard";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const t0 = performance.now();
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  try {
    const quiz = await prisma.quiz.findUnique({
      where: { id },
      include: {
        questions: {
          include: { options: true },
          orderBy: { order: "asc" },
        },
        sessions: {
          include: {
            _count: { select: { participants: true } },
          },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!quiz) {
      return NextResponse.json({ error: "Quiz not found" }, { status: 404 });
    }

    if (quiz.teacherId !== session.user.id && session.user.role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await logCompute("/api/quiz/[id]", "quiz", performance.now() - t0, session.user.id);
    return NextResponse.json(quiz);
  } catch (error) {
    console.error(`Failed to load quiz ${id} via Prisma, trying legacy fallback`, error);

    try {
      const quiz = await getQuizWithLegacyFallback(id);

      if (!quiz) {
        return NextResponse.json({ error: "Quiz not found" }, { status: 404 });
      }

      if (quiz.teacherId !== session.user.id && session.user.role !== "SUPER_ADMIN") {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }

      return NextResponse.json(quiz);
    } catch (fallbackError) {
      console.error(`Legacy quiz fallback failed for ${id}`, fallbackError);
      return NextResponse.json(
        { error: "Failed to load quiz" },
        { status: 500 }
      );
    }
  }
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user.role !== "TEACHER" && session.user.role !== "SUPER_ADMIN")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = await req.json();

    const quiz = await prisma.quiz.findUnique({ where: { id } });
    if (!quiz || (quiz.teacherId !== session.user.id && session.user.role !== "SUPER_ADMIN")) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const updated = await withQuizEditLock(id, (transaction) => transaction.quiz.update({
      where: { id },
      data: {
        title: body.title,
        description: body.description,
        timerType: body.timerType,
        duration: body.duration,
        questionSelectionMode: body.questionSelectionMode,
        randomQuestionScope: body.questionSelectionMode === "RANDOM"
          ? body.randomQuestionScope
          : "SESSION",
        questionDrawCount: body.questionSelectionMode === "RANDOM"
          ? body.questionDrawCount ?? null
          : null,
        randomizeQuestions: body.randomizeQuestions,
        randomizeAnswers: body.randomizeAnswers,
        antiCheatEnabled: Boolean(body.antiCheatEnabled),
        allowSkip: Boolean(body.allowSkip ?? true),
      },
    }));

    return NextResponse.json(updated);
  } catch (error) {
    if (error instanceof QuizEditLockedError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error("Failed to update quiz", error);
    return NextResponse.json(
      { error: "Failed to update quiz" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  const quiz = await prisma.quiz.findUnique({ where: { id } });
  if (!quiz || (quiz.teacherId !== session.user.id && session.user.role !== "SUPER_ADMIN")) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  try {
    await withQuizEditLock(id, (transaction) => transaction.quiz.delete({ where: { id } }));
  } catch (error) {
    if (error instanceof QuizEditLockedError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    throw error;
  }

  return NextResponse.json({ message: "Deleted" });
}
