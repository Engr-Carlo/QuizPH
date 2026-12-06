import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import {
  QuizEditLockedError,
  QuizQuestionMismatchError,
  withQuizEditLock,
} from "@/lib/quiz-edit-guard";

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string; questionId: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user.role !== "TEACHER" && session.user.role !== "SUPER_ADMIN")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: quizId, questionId } = await params;
  const body = await req.json();

  const quiz = await prisma.quiz.findUnique({ where: { id: quizId } });
  if (!quiz || quiz.teacherId !== session.user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  try {
    const result = await withQuizEditLock(quizId, async (transaction) => {
      const ownedQuestion = await transaction.question.findFirst({
        where: { id: questionId, quizId },
        select: { id: true },
      });
      if (!ownedQuestion) throw new QuizQuestionMismatchError();
  // Snapshot old options before deleting — needed to map stored answerText (old option IDs) → text
  const oldOptions = await transaction.option.findMany({ where: { questionId } });
  const oldIdToText = new Map(oldOptions.map((o: (typeof oldOptions)[number]) => [o.id, o.text]));
  const previousQuestion = await transaction.question.findUnique({
    where: { id: questionId },
    select: { points: true },
  });
  const oldPoints = previousQuestion?.points ?? 1;
  const normalizedPoints = Number(body.points ?? 1);
  const newPoints = Number.isFinite(normalizedPoints)
    ? Math.min(Math.max(Math.round(normalizedPoints), 1), 100)
    : 1;

  // Delete old options and recreate + update question inside one transaction
  await transaction.option.deleteMany({ where: { questionId } });
  const updated = await transaction.question.update({
      where: { id: questionId },
      data: {
        type: body.type,
        topic: body.topic ?? "General",
        text: body.text,
        order: body.order,
        includedInQuiz: body.includedInQuiz ?? true,
        points: newPoints,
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

  // ── Re-grade existing answers ───────────────────────────────────────────
  // Find the new correct option
  const newCorrectOption = updated.options.find((o: (typeof updated.options)[number]) => o.isCorrect);

  // All answers ever submitted for this question (across all sessions)
  const existingAnswers = await transaction.answer.findMany({
    where: { questionId },
  });

  if (existingAnswers.length > 0) {
    const normalize = (v: string) => {
      const stripped = v.replace(/\s/g, "");
      const n = parseFloat(stripped);
      return isNaN(n) ? stripped.toLowerCase() : n;
    };

    const correctNormalized =
      body.type === "MATH" ? normalize(newCorrectOption?.text ?? "") : null;

    // Compute which answers changed correctness
    type ScoreChange = { answerId: string; participantId: string; delta: number };
    const changes: ScoreChange[] = [];

    for (const answer of existingAnswers) {
      // answerText is the old option ID for MCQ/TRUE_FALSE, raw text for SHORT_ANSWER/MATH
      const chosenText =
        body.type === "MCQ" || body.type === "TRUE_FALSE"
          ? (oldIdToText.get(answer.answerText) ?? answer.answerText)
          : answer.answerText;

      let newIsCorrect = false;
      if (body.type === "MCQ" || body.type === "TRUE_FALSE") {
        newIsCorrect = chosenText === newCorrectOption?.text;
      } else if (body.type === "SHORT_ANSWER") {
        newIsCorrect =
          (newCorrectOption?.text ?? "").toLowerCase().trim() ===
          chosenText.toLowerCase().trim();
      } else if (body.type === "MATH") {
        const student = normalize(chosenText);
        if (
          typeof correctNormalized === "number" &&
          typeof student === "number"
        ) {
          const tolerance = body.mathTolerance ?? 0;
          newIsCorrect =
            Math.abs(correctNormalized - student) <=
            (tolerance > 0 ? tolerance : 1e-9);
        } else {
          newIsCorrect = correctNormalized === student;
        }
      }

      if (answer.isCorrect !== newIsCorrect) {
        changes.push({
          answerId: answer.id,
          participantId: answer.participantId,
          delta: newIsCorrect ? newPoints : -oldPoints,
        });
      }
    }

    if (changes.length > 0) {
      // Batch answer updates: 2 updateMany ops instead of N individual updates
      const nowCorrectIds = changes.filter((c) => c.delta > 0).map((c) => c.answerId);
      const nowIncorrectIds = changes.filter((c) => c.delta < 0).map((c) => c.answerId);

      // Group score deltas by participant — 1 update per participant instead of N
      const scoreDeltas = new Map<string, number>();
      for (const c of changes) {
        scoreDeltas.set(c.participantId, (scoreDeltas.get(c.participantId) ?? 0) + c.delta);
      }

      if (nowCorrectIds.length > 0) {
        await transaction.answer.updateMany({
          where: { id: { in: nowCorrectIds } },
          data: { isCorrect: true },
        });
      }
      if (nowIncorrectIds.length > 0) {
        await transaction.answer.updateMany({
          where: { id: { in: nowIncorrectIds } },
          data: { isCorrect: false },
        });
      }
      for (const [pid, delta] of scoreDeltas.entries()) {
        await transaction.participant.update({
          where: { id: pid },
          data: { score: { increment: delta } },
        });
      }
    }
  }

      return {
        ...updated,
        regraded: existingAnswers.length,
      };
    });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof QuizEditLockedError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    if (error instanceof QuizQuestionMismatchError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    throw error;
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string; questionId: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user.role !== "TEACHER" && session.user.role !== "SUPER_ADMIN")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: quizId, questionId } = await params;

  const quiz = await prisma.quiz.findUnique({ where: { id: quizId } });
  if (!quiz || quiz.teacherId !== session.user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  try {
    await withQuizEditLock(
      quizId,
      async (transaction) => {
        const ownedQuestion = await transaction.question.findFirst({
          where: { id: questionId, quizId },
          select: { id: true },
        });
        if (!ownedQuestion) throw new QuizQuestionMismatchError();
        return transaction.question.delete({ where: { id: questionId } });
      },
    );
    return NextResponse.json({ message: "Deleted" });
  } catch (error) {
    if (error instanceof QuizEditLockedError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    if (error instanceof QuizQuestionMismatchError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    throw error;
  }
}
