import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getQuizActiveQuestionCount, selectQuestionsForSession } from "@/lib/utils";
import { touchUserActivity } from "@/lib/touch-user-activity";
import { NextResponse } from "next/server";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  const session = await auth();
  if (
    !session?.user?.id ||
    (session.user.role !== "TEACHER" && session.user.role !== "SUPER_ADMIN")
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { sessionId } = await params;
  const quizSession = await prisma.quizSession.findUnique({
    where: { id: sessionId },
    select: {
      id: true,
      code: true,
      status: true,
      quiz: {
        select: {
          title: true,
          questionSelectionMode: true,
          randomQuestionScope: true,
          questionDrawCount: true,
          teacherId: true,
          questions: {
            select: {
              id: true,
              text: true,
              order: true,
              includedInQuiz: true,
              points: true,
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
          quizStartedAt: true,
          user: { select: { name: true, email: true } },
          violations: { select: { type: true, timestamp: true } },
          answers: {
            select: { questionId: true, answerText: true, isCorrect: true },
          },
        },
        orderBy: { score: "desc" },
      },
    },
  });

  if (!quizSession) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (
    quizSession.quiz.teacherId !== session.user.id &&
    session.user.role !== "SUPER_ADMIN"
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await touchUserActivity(session.user.id);
  const selectedQuestions = selectQuestionsForSession({
    questions: quizSession.quiz.questions,
    mode: quizSession.quiz.questionSelectionMode,
    drawCount: quizSession.quiz.questionDrawCount,
    seed: sessionId,
  });
  type ResultQuestion = (typeof quizSession.quiz.questions)[number];
  const participants = quizSession.participants.map((
    participant: (typeof quizSession.participants)[number],
  ) => {
    const assignedQuestions: ResultQuestion[] =
      quizSession.quiz.questionSelectionMode === "RANDOM" &&
      quizSession.quiz.randomQuestionScope === "PARTICIPANT"
        ? selectQuestionsForSession({
            questions: quizSession.quiz.questions,
            mode: quizSession.quiz.questionSelectionMode,
            drawCount: quizSession.quiz.questionDrawCount,
            seed: `${sessionId}:${participant.id}`,
          })
        : selectedQuestions;
    return {
      ...participant,
      questionIds: assignedQuestions.map((question) => question.id),
      activeQuestionCount: assignedQuestions.length,
      totalPoints: assignedQuestions.reduce(
        (total, question) => total + question.points,
        0,
      ),
    };
  });
  const resultQuestions =
    quizSession.quiz.questionSelectionMode === "RANDOM" &&
    quizSession.quiz.randomQuestionScope === "PARTICIPANT"
      ? quizSession.quiz.questions.filter((
          question: ResultQuestion,
        ) => question.includedInQuiz !== false)
      : selectedQuestions;

  return NextResponse.json({
    id: quizSession.id,
    code: quizSession.code,
    status: quizSession.status,
    quiz: {
      title: quizSession.quiz.title,
      activeQuestionCount: getQuizActiveQuestionCount({
        questions: quizSession.quiz.questions,
        mode: quizSession.quiz.questionSelectionMode,
        drawCount: quizSession.quiz.questionDrawCount,
      }),
      questions: resultQuestions,
    },
    participants,
  });
}
