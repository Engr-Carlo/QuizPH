import { prisma } from "@/lib/prisma";

export interface TeacherEntitlement {
  eligible: boolean;
  reason: string | null;
}

export async function getTeacherEntitlement(
  userId: string,
): Promise<TeacherEntitlement> {
  const teacher = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      role: true,
      isActive: true,
      emailVerifiedAt: true,
      universityVerified: true,
      universities: { select: { isVerified: true } },
    },
  });

  if (!teacher || teacher.role !== "TEACHER") {
    return { eligible: false, reason: "Only teacher accounts receive credits." };
  }
  if (!teacher.isActive) {
    return { eligible: false, reason: "This account is inactive." };
  }
  if (!teacher.emailVerifiedAt) {
    return { eligible: false, reason: "Email verification is required." };
  }
  if (
    !teacher.universityVerified &&
    !teacher.universities.some(
      (university: { isVerified: boolean }) => university.isVerified,
    )
  ) {
    return { eligible: false, reason: "A verified university is required." };
  }

  return { eligible: true, reason: null };
}
