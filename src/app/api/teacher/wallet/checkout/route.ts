import { randomUUID } from "crypto";
import { auth } from "@/lib/auth";
import {
  checkRateLimit,
  jsonBodyError,
  readJsonBody,
  requestIdentity,
} from "@/lib/api-protection";
import { getCreditPackage, CREDIT_PACKAGES } from "@/lib/credit-packages";
import {
  createPayMongoCheckoutSession,
  getPayMongoMode,
  PayMongoConfigurationError,
} from "@/lib/paymongo";
import { prisma } from "@/lib/prisma";
import { checkoutLimiter } from "@/lib/rate-limit";
import { getTeacherEntitlement } from "@/lib/teacher-entitlement";
import { NextResponse } from "next/server";

function applicationUrl(req: Request) {
  const configured = process.env.PAYMONGO_APP_URL
    || process.env.AUTH_URL
    || process.env.NEXTAUTH_URL;
  if (configured) return configured.replace(/\/$/, "");
  return new URL(req.url).origin;
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "TEACHER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await readJsonBody(req, 4_000);
    const rate = await checkRateLimit(
      checkoutLimiter,
      req,
      "/api/teacher/wallet/checkout",
      requestIdentity(req, session.user.id),
    );
    if (rate instanceof NextResponse) return rate;
    if (rate.result.count > rate.result.limit) {
      return NextResponse.json(
        { error: "Too many checkout attempts. Please try again shortly." },
        {
          status: 429,
          headers: {
            "Retry-After": String(
              Math.max(1, Math.ceil(rate.result.retryAfterMs / 1000)),
            ),
          },
        },
      );
    }

    const packageId = typeof body.packageId === "string"
      ? body.packageId
      : "";
    const creditPackage = getCreditPackage(packageId);
    if (!creditPackage) {
      return NextResponse.json(
        {
          error: "Invalid credit package.",
          packages: CREDIT_PACKAGES.map((item) => item.id),
        },
        { status: 400 },
      );
    }

    const entitlement = await getTeacherEntitlement(session.user.id);
    if (!entitlement.eligible) {
      return NextResponse.json(
        { error: entitlement.reason || "Teacher is not eligible to purchase credits." },
        { status: 403 },
      );
    }

    const teacher = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { email: true },
    });
    if (!teacher?.email) {
      return NextResponse.json(
        { error: "Teacher account email is unavailable." },
        { status: 400 },
      );
    }

    const baseUrl = applicationUrl(req);
    const paymentId = randomUUID();
    const referenceNumber = `QPH-${paymentId.slice(0, 12).toUpperCase()}`;
    const payment = await prisma.payment.create({
      data: {
        id: paymentId,
        userId: session.user.id,
        provider: "PAYMONGO",
        status: "PENDING",
        packageId: creditPackage.id,
        amountCentavos: creditPackage.amountCentavos,
        creditsCentavos: creditPackage.creditsCentavos,
        currency: "PHP",
        referenceNumber,
        livemode: getPayMongoMode() === "live",
      },
    });

    try {
      const checkout = await createPayMongoCheckoutSession({
        packageName: creditPackage.label,
        amountCentavos: creditPackage.amountCentavos,
        referenceNumber,
        paymentId: payment.id,
        userId: session.user.id,
        email: teacher.email,
        successUrl:
          `${baseUrl}/teacher/wallet?payment=success&reference=${encodeURIComponent(referenceNumber)}`,
        cancelUrl:
          `${baseUrl}/teacher/wallet?payment=cancelled&reference=${encodeURIComponent(referenceNumber)}`,
      });
      await prisma.payment.update({
        where: { id: payment.id },
        data: {
          providerCheckoutSessionId: checkout.checkoutSessionId,
          checkoutUrl: checkout.checkoutUrl,
          livemode: checkout.livemode,
        },
      });
      return NextResponse.json({
        paymentId: payment.id,
        referenceNumber,
        checkoutUrl: checkout.checkoutUrl,
        amountCentavos: creditPackage.amountCentavos,
        creditsCentavos: creditPackage.creditsCentavos,
        livemode: checkout.livemode,
      }, { status: 201 });
    } catch (error) {
      await prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: "FAILED",
          failureReason:
            error instanceof Error
              ? error.message.slice(0, 500)
              : "PayMongo checkout could not be created.",
        },
      });
      throw error;
    }
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message === "BODY_TOO_LARGE" || error.message === "INVALID_JSON")
    ) {
      return jsonBodyError(error);
    }
    if (error instanceof PayMongoConfigurationError) {
      return NextResponse.json(
        { error: error.message, code: "PAYMONGO_NOT_CONFIGURED" },
        { status: 503 },
      );
    }
    console.error("Failed to create PayMongo checkout", error);
    return NextResponse.json(
      { error: "Checkout could not be created." },
      { status: 502 },
    );
  }
}
