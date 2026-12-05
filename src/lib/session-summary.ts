import { prisma } from "@/lib/prisma";

export async function loadSessionSummary(
  sessionId: string,
  userId: string,
  role: string,
) {
  const quizSession = await prisma.quizSession.findUnique({
    where: { id: sessionId },
    select: {
      id: true,
      code: true,
      status: true,
      startedAt: true,
      endedAt: true,
      createdAt: true,
      quiz: {
        select: {
          id: true,
          title: true,
          teacherId: true,
        },
      },
    },
  });

  if (!quizSession) {
    return { status: 404, error: "Not found" } as const;
  }
  if (quizSession.quiz.teacherId !== userId && role !== "SUPER_ADMIN") {
    return { status: 403, error: "Forbidden" } as const;
  }

  return {
    status: 200,
    session: {
      id: quizSession.id,
      code: quizSession.code,
      status: quizSession.status,
      startedAt: quizSession.startedAt,
      endedAt: quizSession.endedAt,
      createdAt: quizSession.createdAt,
      quiz: {
        id: quizSession.quiz.id,
        title: quizSession.quiz.title,
      },
    },
  } as const;
}
