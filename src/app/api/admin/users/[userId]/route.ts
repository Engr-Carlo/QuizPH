import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ userId: string }> }
) {
  const session = await auth();
  if (!session?.user || session.user.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { userId } = await params;
  const body = await req.json();
  const { isActive, name, email, role, university, universityVerified } = body;

  if (userId === session.user.id && isActive === false) {
    return NextResponse.json({ error: "Cannot deactivate your own account" }, { status: 400 });
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const updateData: Record<string, unknown> = {};

  if (typeof isActive === "boolean") updateData.isActive = isActive;
  if (typeof name === "string" && name.trim()) updateData.name = name.trim();
  if (typeof email === "string" && email.trim()) {
    const normalizedEmail = email.toLowerCase().trim();
    const conflict = await prisma.user.findFirst({ where: { email: normalizedEmail, NOT: { id: userId } } });
    if (conflict) return NextResponse.json({ error: "Email already in use" }, { status: 409 });
    updateData.email = normalizedEmail;
  }
  if (typeof university === "string") {
    const trimmedUniversity = university.trim();
    updateData.university = trimmedUniversity || null;
    if (user.role === "TEACHER" && !trimmedUniversity) {
      updateData.universityVerified = false;
    }
  }
  if (typeof universityVerified === "boolean") {
    updateData.universityVerified = universityVerified;
  }
  if (typeof role === "string" && ["TEACHER", "STUDENT", "SUPER_ADMIN"].includes(role)) {
    if (userId === session.user.id && role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Cannot change your own role" }, { status: 400 });
    }
    updateData.role = role;
  }

  if (Object.keys(updateData).length === 0) {
    return NextResponse.json({ error: "No valid fields to update" }, { status: 400 });
  }

  const updated = await prisma.user.update({ where: { id: userId }, data: updateData });

  return NextResponse.json({ message: "User updated", user: updated });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ userId: string }> }
) {
  const session = await auth();
  if (!session?.user || session.user.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { userId } = await params;

  // Prevent deleting yourself
  if (userId === session.user.id) {
    return NextResponse.json({ error: "Cannot delete your own account" }, { status: 400 });
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  let paymentHistory = 0;
  try {
    paymentHistory = await prisma.payment.count({
      where: { userId },
    });
  } catch (error) {
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? String(error.code)
        : "";
    if (code === "P2021" || code === "P2022") {
      return NextResponse.json(
        {
          error:
            "Payment history could not be checked. Set up the payment database schema before deleting accounts.",
          code: "PAYMENT_SCHEMA_MISSING",
        },
        { status: 503 },
      );
    }
    throw error;
  }
  if (paymentHistory > 0) {
    return NextResponse.json(
      {
        error:
          "This account has payment history and cannot be deleted. Deactivate it instead.",
      },
      { status: 409 },
    );
  }

  const activePremiumParticipation = await prisma.quizSession.count({
    where: {
      status: "ACTIVE",
      premiumAntiCheatEnabled: true,
      billingStatus: "RESERVED",
      OR: [
        { quiz: { teacherId: userId } },
        { participants: { some: { userId } } },
      ],
    },
  });
  if (activePremiumParticipation > 0) {
    return NextResponse.json(
      {
        error:
          "This account is participating in an active premium session. " +
          "End the session before deleting the account.",
      },
      { status: 409 },
    );
  }

  await prisma.user.delete({ where: { id: userId } });

  return NextResponse.json({ message: "User deleted" });
}
