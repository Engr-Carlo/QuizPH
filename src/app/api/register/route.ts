import { prisma } from "@/lib/prisma";
import { registerSchema } from "@/lib/validations";
import { createAndSendVerificationCode } from "@/lib/email-verification";
import { hash } from "bcryptjs";
import { NextResponse } from "next/server";
import { checkRateLimit, jsonBodyError, readJsonBody, requestIdentity } from "@/lib/api-protection";
import { registerLimiter } from "@/lib/rate-limit";
import { LEGAL_VERSION } from "@/lib/legal";

export async function POST(req: Request) {
  try {
    const body = await readJsonBody(req, 24_000);
    const rate = await checkRateLimit(registerLimiter, req, "/api/register", requestIdentity(req));
    if (rate instanceof NextResponse) return rate;
    const parsed = registerSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0].message },
        { status: 400 }
      );
    }

    const { name, email, password, role, university, universities } = parsed.data;
    const consentAcceptedAt = new Date();
    const normalizedEmail = email.toLowerCase().trim();
    const normalizeUniversityNames = (value: unknown): string[] => {
      const list = Array.isArray(value) ? value : typeof value === "string" ? [value] : [];
      return [...new Set(list.map((entry) => String(entry).trim()).filter(Boolean))];
    };
    const selectedUniversities = normalizeUniversityNames(universities ?? university);
    const primaryUniversity = selectedUniversities[0] ?? "";

    if (role === "TEACHER" && !primaryUniversity) {
      return NextResponse.json(
        { error: "University is required for teacher accounts." },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      if (!existing.emailVerifiedAt) {
        const resendResult = await createAndSendVerificationCode({
          id: existing.id,
          email: existing.email,
          name: existing.name,
        });

        if (!resendResult.sent && !resendResult.waitForSeconds) {
          return NextResponse.json(
            {
              error: resendResult.error || "Account exists, but we could not send a verification email right now",
              requiresVerification: true,
              deliveryFailed: true,
              email: normalizedEmail,
              previewCode: resendResult.previewCode,
            },
            { status: 200 }
          );
        }

        return NextResponse.json(
          {
            message: "Account exists but email is not verified",
            requiresVerification: true,
            email: normalizedEmail,
            previewCode: resendResult.previewCode,
          },
          { status: 200 }
        );
      }

      return NextResponse.json(
        { error: "Email already registered" },
        { status: 409 }
      );
    }

    const passwordHash = await hash(password, 12);

    const user = await prisma.user.create({
      data: {
        name,
        email: normalizedEmail,
        passwordHash,
        role,
        university: primaryUniversity || null,
        universityVerified: false,
        termsAcceptedAt: consentAcceptedAt,
        privacyAcceptedAt: consentAcceptedAt,
        legalConsentVersion: LEGAL_VERSION,
      },
    });

    if (role === "TEACHER" && selectedUniversities.length > 0) {
      for (const universityName of selectedUniversities) {
        const universityRecord = await prisma.university.upsert({
          where: { name: universityName },
          create: { name: universityName },
          update: {},
        });

        await prisma.userUniversity.upsert({
          where: {
            userId_universityId: {
              userId: user.id,
              universityId: universityRecord.id,
            },
          },
          update: {},
          create: {
            userId: user.id,
            universityId: universityRecord.id,
            isPrimary: universityName === primaryUniversity,
            isVerified: false,
          },
        });
      }
    }

    const verificationResult = await createAndSendVerificationCode({
      id: user.id,
      email: user.email,
      name: user.name,
    });

    if (!verificationResult.sent && !verificationResult.waitForSeconds) {
      return NextResponse.json(
        {
          error: verificationResult.error || "Account created, but we could not send the verification email",
          userId: user.id,
          requiresVerification: true,
          deliveryFailed: true,
          email: user.email,
          previewCode: verificationResult.previewCode,
        },
        { status: 201 }
      );
    }

    return NextResponse.json(
      {
        message: "Account created. Please verify your email.",
        userId: user.id,
        requiresVerification: true,
        email: user.email,
        previewCode: verificationResult.previewCode,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof Error && (error.message === "BODY_TOO_LARGE" || error.message === "INVALID_JSON")) {
      return jsonBodyError(error);
    }
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    );
  }
}
