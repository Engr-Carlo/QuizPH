import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getManilaMonthKey } from "@/lib/teacher-credit";
import { getTeacherEntitlement } from "@/lib/teacher-entitlement";
import { ensureMonthlyTeacherCredit } from "@/lib/teacher-wallet";
import { NextResponse } from "next/server";

function isEligibleTeacher(teacher: {
  role: string;
  isActive: boolean;
  emailVerifiedAt: Date | null;
  universityVerified: boolean;
  universities: { isVerified: boolean }[];
}) {
  return (
    teacher.role === "TEACHER" &&
    teacher.isActive &&
    Boolean(teacher.emailVerifiedAt) &&
    (
      teacher.universityVerified ||
      teacher.universities.some((university) => university.isVerified)
    )
  );
}

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user || session.user.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(req.url);
  const search = url.searchParams.get("search")?.trim() ?? "";
  const eligibleFilter = url.searchParams.get("eligibility") ?? "ALL";
  let teachers;
  try {
    teachers = await prisma.user.findMany({
    where: { role: "TEACHER" },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      emailVerifiedAt: true,
      university: true,
      universityVerified: true,
      universities: { select: { isVerified: true } },
      wallet: {
        select: {
          freeBalanceCentavos: true,
          paidBalanceCentavos: true,
          reservedCentavos: true,
          monthlyGrants: {
            where: { monthKey: getManilaMonthKey() },
            select: { amountCentavos: true, createdAt: true },
            take: 1,
          },
        },
      },
    },
    orderBy: { name: "asc" },
    take: 500,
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
            "Wallet database tables or columns are missing. Run the admin wallet setup, then reload.",
          code: "WALLET_SCHEMA_MISSING",
        },
        { status: 503 },
      );
    }
    console.error("Failed to load admin wallets", error);
    return NextResponse.json(
      { error: "Wallets could not be loaded." },
      { status: 500 },
    );
  }

  const mappedRows = teachers
    .map((teacher: (typeof teachers)[number]) => {
      const eligible = isEligibleTeacher(teacher);
      const freeBalanceCentavos = teacher.wallet?.freeBalanceCentavos ?? 0;
      const paidBalanceCentavos = teacher.wallet?.paidBalanceCentavos ?? 0;
      const reservedCentavos = teacher.wallet?.reservedCentavos ?? 0;
      let reason: string | null = null;
      if (!teacher.isActive) reason = "Inactive account";
      else if (!teacher.emailVerifiedAt) reason = "Email not verified";
      else if (
        !teacher.universityVerified &&
        !teacher.universities.some(
          (university: { isVerified: boolean }) => university.isVerified,
        )
      ) reason = "University not verified";

      return {
        id: teacher.id,
        name: teacher.name,
        email: teacher.email,
        university: teacher.university,
        isActive: teacher.isActive,
        emailVerified: Boolean(teacher.emailVerifiedAt),
        universityVerified:
          teacher.universityVerified ||
          teacher.universities.some(
            (university: { isVerified: boolean }) => university.isVerified,
          ),
        eligible,
        reason,
        freeBalanceCentavos,
        paidBalanceCentavos,
        reservedCentavos,
        availableCentavos:
          freeBalanceCentavos + paidBalanceCentavos - reservedCentavos,
        totalBalanceCentavos: freeBalanceCentavos + paidBalanceCentavos,
        currentMonthGrantCentavos:
          teacher.wallet?.monthlyGrants[0]?.amountCentavos ?? 0,
        currentMonthGranted: Boolean(teacher.wallet?.monthlyGrants[0]),
      };
    });
  const normalizedSearch = search.toLocaleLowerCase("en-PH");
  const rows = mappedRows.filter(
    (teacher: (typeof mappedRows)[number]) => {
      if (
        normalizedSearch &&
        !teacher.name.toLocaleLowerCase("en-PH").includes(normalizedSearch) &&
        !teacher.email.toLocaleLowerCase("en-PH").includes(normalizedSearch) &&
        !(teacher.university ?? "")
          .toLocaleLowerCase("en-PH")
          .includes(normalizedSearch)
      ) {
        return false;
      }
      if (eligibleFilter === "ELIGIBLE") return teacher.eligible;
      if (eligibleFilter === "INELIGIBLE") return !teacher.eligible;
      if (eligibleFilter === "NOT_GRANTED") {
        return teacher.eligible && !teacher.currentMonthGranted;
      }
      return true;
    },
  );

  const stats = mappedRows.reduce(
    (result: {
      teacherCount: number;
      eligibleCount: number;
      grantedCount: number;
      freeCentavos: number;
      paidCentavos: number;
      reservedCentavos: number;
    }, teacher: (typeof mappedRows)[number]) => ({
      teacherCount: result.teacherCount + 1,
      eligibleCount: result.eligibleCount + (teacher.eligible ? 1 : 0),
      grantedCount:
        result.grantedCount + (teacher.currentMonthGranted ? 1 : 0),
      freeCentavos: result.freeCentavos + teacher.freeBalanceCentavos,
      paidCentavos: result.paidCentavos + teacher.paidBalanceCentavos,
      reservedCentavos: result.reservedCentavos + teacher.reservedCentavos,
    }),
    {
      teacherCount: 0,
      eligibleCount: 0,
      grantedCount: 0,
      freeCentavos: 0,
      paidCentavos: 0,
      reservedCentavos: 0,
    },
  );
  let payments;
  try {
    payments = await prisma.payment.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        status: true,
        packageId: true,
        amountCentavos: true,
        creditsCentavos: true,
        refundedCentavos: true,
        currency: true,
        referenceNumber: true,
        providerCheckoutSessionId: true,
        providerPaymentId: true,
        paymentMethod: true,
        livemode: true,
        failureReason: true,
        paidAt: true,
        createdAt: true,
        user: { select: { id: true, name: true, email: true } },
      },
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
            "Payment database tables or columns are missing. Run the admin wallet setup, then reload.",
          code: "WALLET_SCHEMA_MISSING",
        },
        { status: 503 },
      );
    }
    throw error;
  }

  return NextResponse.json({
    monthKey: getManilaMonthKey(),
    teachers: rows,
    stats,
    payments,
  });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user || session.user.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let action: unknown;
  try {
    ({ action } = await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  if (action !== "grant-eligible-monthly") {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }

  const teachers = await prisma.user.findMany({
    where: { role: "TEACHER" },
    select: { id: true },
    orderBy: { id: "asc" },
  });

  let eligibleCount = 0;
  let grantedCount = 0;
  let totalGrantedCentavos = 0;
  let cappedCount = 0;

  try {
    for (const teacher of teachers) {
      const entitlement = await getTeacherEntitlement(teacher.id);
      if (!entitlement.eligible) continue;
      eligibleCount += 1;
      const result = await ensureMonthlyTeacherCredit(teacher.id);
      if (result.grantAmountCentavos > 0) {
        grantedCount += 1;
        totalGrantedCentavos += result.grantAmountCentavos;
      } else {
        cappedCount += 1;
      }
    }
  } catch (error) {
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? String(error.code)
        : "";
    if (code === "P2021" || code === "P2022") {
      return NextResponse.json(
        {
          error:
            "Wallet database tables or columns are missing. Run wallet setup first.",
          code: "WALLET_SCHEMA_MISSING",
        },
        { status: 503 },
      );
    }
    throw error;
  }

  return NextResponse.json({
    monthKey: getManilaMonthKey(),
    teacherCount: teachers.length,
    eligibleCount,
    grantedCount,
    cappedOrAlreadyGrantedCount: cappedCount,
    totalGrantedCentavos,
  });
}
