import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { QuizEditLockedError, withQuizEditLock } from "@/lib/quiz-edit-guard";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user.role !== "TEACHER" && session.user.role !== "SUPER_ADMIN")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: quizId } = await params;
  const body = await req.json();

  const quiz = await prisma.quiz.findUnique({ where: { id: quizId } });
  if (!quiz || quiz.teacherId !== session.user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  try {
    const question = await withQuizEditLock(quizId, async (transaction) => {
      const questionCount = await transaction.question.count({ where: { quizId } });
      const normalizedPoints = Number(body.points ?? 1);
      const safePoints = Number.isFinite(normalizedPoints)
        ? Math.min(Math.max(Math.round(normalizedPoints), 1), 100)
        : 1;
      return transaction.question.create({
        data: {
          quizId,
          type: body.type,
          topic: body.topic ?? "General",
          text: body.text,
          order: body.order ?? questionCount,
          includedInQuiz: body.includedInQuiz ?? true,
          points: safePoints,
          mathTolerance: body.type === "MATH" ? (body.mathTolerance ?? 0) : 0,
          options: {
            create: body.options?.map((opt: { text: string; isCorrect: boolean }) => ({
              text: opt.text,
              isCorrect: opt.isCorrect,
            })) ?? [],
          },
        },
        include: { options: true },
      });
    });
    return NextResponse.json(question, { status: 201 });
  } catch (error) {
    if (error instanceof QuizEditLockedError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    throw error;
  }
}
