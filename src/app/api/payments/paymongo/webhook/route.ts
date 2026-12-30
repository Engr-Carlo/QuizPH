import { createHash } from "crypto";
import { Prisma } from "@prisma/client";
import { getPayMongoMode, verifyPayMongoWebhook } from "@/lib/paymongo";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

interface PayMongoWebhookPayload {
  event_type?: string;
  data?: {
    id?: string;
    type?: string;
    livemode?: boolean;
    created_at?: string;
    attributes?: {
      type?: string;
      livemode?: boolean;
      created_at?: string;
      data?: PayMongoResource;
    };
    data?: PayMongoResource;
  };
}

interface PayMongoResource {
  id?: string;
  attributes?: {
    reference_number?: string;
    amount?: number;
    currency?: string;
    livemode?: boolean;
    payment_id?: string;
    status?: string;
    payments?: Array<{
      id?: string;
      attributes?: {
        amount?: number;
        currency?: string;
        status?: string;
        source?: { type?: string };
      };
    }>;
  };
}

function parsePayMongoEvent(event: PayMongoWebhookPayload) {
  const envelope = event.data;
  if (!envelope) return null;
  if (envelope.type === "event" && envelope.attributes) {
    return {
      eventType: envelope.attributes.type,
      livemode: envelope.attributes.livemode,
      resource: envelope.attributes.data,
    };
  }
  return {
    eventType: envelope.type,
    livemode: envelope.livemode,
    resource: envelope.data,
  };
}

interface PayMongoRefundResource {
  id?: string;
  attributes?: {
    amount?: number;
    currency?: string;
    payment_id?: string;
    status?: string;
  };
}

/*
 * Current Checkout webhooks use a compact envelope while older/general
 * PayMongo events use data.type="event" + data.attributes. Supporting both
 * keeps checkout and refund events compatible.
 */
function parsePayMongoRefundResource(resource: PayMongoResource | undefined) {
  return resource as PayMongoRefundResource | undefined;
}

interface LockedPayment {
  id: string;
  userId: string;
  status: string;
  amountCentavos: number;
  creditsCentavos: number;
  providerCheckoutSessionId: string | null;
  livemode: boolean;
}

interface LockedWallet {
  id: string;
  freeBalanceCentavos: number;
  paidBalanceCentavos: number;
  reservedCentavos: number;
}

function transactionRows(transaction: unknown) {
  return transaction as unknown as Pick<
    typeof prisma,
    "$queryRaw" |
    "payment" |
    "teacherWallet" |
    "walletTransaction" |
    "payMongoEvent"
  >;
}

export async function POST(req: Request) {
  const rawBody = await req.text();
  try {
    verifyPayMongoWebhook(rawBody, req.headers.get("paymongo-signature"));
  } catch (error) {
    console.error("Rejected PayMongo webhook", error);
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
  }

  let event: PayMongoWebhookPayload;
  try {
    event = JSON.parse(rawBody) as PayMongoWebhookPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const parsedEvent = parsePayMongoEvent(event);
  if (!parsedEvent) {
    return NextResponse.json({ error: "Invalid webhook envelope." }, { status: 400 });
  }
  const eventType = parsedEvent.eventType;
  const refundEvent =
    eventType === "payment.refunded" ||
    eventType === "payment.refund.updated";
  if (eventType !== "checkout_session.payment.paid" && !refundEvent) {
    return NextResponse.json({ received: true, ignored: true });
  }
  const configuredLivemode = getPayMongoMode() === "live";
  if (parsedEvent.livemode !== configuredLivemode) {
    return NextResponse.json(
      { error: "Webhook mode does not match server mode." },
      { status: 400 },
    );
  }
  const digest = createHash("sha256").update(rawBody).digest("hex");

  if (refundEvent) {
    const refund = parsePayMongoRefundResource(parsedEvent.resource);
    const refundId = refund?.id;
    const refundAmount = refund?.attributes?.amount;
    const paymentId = refund?.attributes?.payment_id;
    const refundStatus = refund?.attributes?.status;
    if (
      refundStatus !== "succeeded" ||
      !refundId ||
      !paymentId ||
      typeof refundAmount !== "number" ||
      refund?.attributes?.currency !== "PHP" ||
      refundAmount < 1
    ) {
      return NextResponse.json({ received: true, ignored: true });
    }

    try {
      const processRefund = () => prisma.$transaction(async (transactionClient) => {
        const transaction = transactionRows(transactionClient);
        const resourceId = `refund:${refundId}`;
        const [existingEvent] = await transaction.$queryRaw<Array<{ id: string }>>(
          Prisma.sql`
            SELECT "id"
            FROM "PayMongoEvent"
            WHERE "digest" = ${digest}
               OR "resourceId" = ${resourceId}
            FOR UPDATE
          `,
        );
        if (existingEvent) return;

        const [payment] = await transaction.$queryRaw<
          Array<LockedPayment & { refundedCentavos: number }>
        >(Prisma.sql`
          SELECT
            "id",
            "userId",
            "status",
            "amountCentavos",
            "creditsCentavos",
            "refundedCentavos",
            "providerCheckoutSessionId",
            "livemode"
          FROM "Payment"
          WHERE "providerPaymentId" = ${paymentId}
          FOR UPDATE
        `);
        if (!payment) throw new Error("Refunded payment was not found.");
        if (payment.livemode !== configuredLivemode) {
          throw new Error("Refund mode does not match payment mode.");
        }
        if (payment.status !== "PAID" && payment.status !== "REFUNDED") {
          throw new Error("Payment is not eligible for refund reversal.");
        }

        const reversalCentavos = Math.min(
          refundAmount,
          Math.max(0, payment.amountCentavos - payment.refundedCentavos),
        );
        if (reversalCentavos === 0) {
          await transaction.payMongoEvent.create({
            data: {
              digest,
              eventType,
              resourceId,
              livemode: configuredLivemode,
              payload: rawBody.slice(0, 100_000),
              paymentId: payment.id,
            },
          });
          return;
        }

        const [wallet] = await transaction.$queryRaw<LockedWallet[]>(Prisma.sql`
          SELECT
            "id",
            "freeBalanceCentavos",
            "paidBalanceCentavos",
            "reservedCentavos"
          FROM "TeacherWallet"
          WHERE "userId" = ${payment.userId}
          FOR UPDATE
        `);
        if (!wallet) throw new Error("Teacher wallet was not found.");
        const updatedWallet = await transaction.teacherWallet.update({
          where: { id: wallet.id },
          data: {
            paidBalanceCentavos: {
              decrement: reversalCentavos,
            },
          },
          select: {
            freeBalanceCentavos: true,
            paidBalanceCentavos: true,
            reservedCentavos: true,
          },
        });
        const refundedCentavos = payment.refundedCentavos + reversalCentavos;
        await transaction.walletTransaction.create({
          data: {
            walletId: wallet.id,
            type: "PAYMENT_REFUND",
            amountCentavos: reversalCentavos,
            paidDelta: -reversalCentavos,
            description: `PayMongo refund · ${refundId}`,
            idempotencyKey: `paymongo-refund:${refundId}`,
            paymentId: payment.id,
            freeBalanceAfter: updatedWallet.freeBalanceCentavos,
            paidBalanceAfter: updatedWallet.paidBalanceCentavos,
            reservedAfter: updatedWallet.reservedCentavos,
          },
        });
        await transaction.payment.update({
          where: { id: payment.id },
          data: {
            refundedCentavos,
            status:
              refundedCentavos >= payment.amountCentavos
                ? "REFUNDED"
                : "PAID",
          },
        });
        await transaction.payMongoEvent.create({
          data: {
            digest,
            eventType,
            resourceId,
            livemode: configuredLivemode,
            payload: rawBody.slice(0, 100_000),
            paymentId: payment.id,
          },
        });
      }, { isolationLevel: "Serializable" });

      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          await processRefund();
          return NextResponse.json({ received: true });
        } catch (error) {
          const code =
            typeof error === "object" && error !== null && "code" in error
              ? String(error.code)
              : "";
          if (code === "P2002") {
            const existingRefundEvent = await prisma.payMongoEvent.findFirst({
              where: { resourceId: `refund:${refundId}` },
              select: { id: true },
            });
            if (existingRefundEvent) {
              return NextResponse.json({ received: true, duplicate: true });
            }
            throw error;
          }
          if (code !== "P2034" || attempt === 2) throw error;
          await new Promise((resolve) => setTimeout(resolve, 50 * (attempt + 1)));
        }
      }
    } catch (error) {
      console.error("Failed to process PayMongo refund", error);
      return NextResponse.json(
        { error: "Refund webhook could not be processed." },
        { status: 500 },
      );
    }
  }

  const checkoutSession = parsedEvent.resource;
  const checkoutSessionId = checkoutSession?.id;
  const referenceNumber = checkoutSession?.attributes?.reference_number;
  const paidPayment = checkoutSession?.attributes?.payments?.find(
    (payment) => payment.attributes?.status === "paid",
  );
  if (
    !checkoutSessionId ||
    !referenceNumber ||
    !paidPayment?.id ||
    typeof paidPayment.attributes?.amount !== "number" ||
    paidPayment.attributes.currency !== "PHP"
  ) {
    return NextResponse.json(
      { error: "Incomplete paid checkout event." },
      { status: 400 },
    );
  }
  const paidAttributes = paidPayment.attributes;
  if (!paidAttributes) {
    return NextResponse.json(
      { error: "Incomplete paid checkout event." },
      { status: 400 },
    );
  }

  try {
    const processEvent = () => prisma.$transaction(async (transactionClient) => {
      const transaction = transactionRows(transactionClient);
      const [existingEvent] = await transaction.$queryRaw<Array<{ id: string }>>(
        Prisma.sql`
          SELECT "id"
          FROM "PayMongoEvent"
          WHERE "digest" = ${digest}
             OR "resourceId" = ${`checkout:${checkoutSessionId}`}
          FOR UPDATE
        `,
      );
      if (existingEvent) return;

      const [payment] = await transaction.$queryRaw<LockedPayment[]>(Prisma.sql`
        SELECT
          "id",
          "userId",
          "status",
          "amountCentavos",
          "creditsCentavos",
          "providerCheckoutSessionId",
          "livemode"
        FROM "Payment"
        WHERE "referenceNumber" = ${referenceNumber}
        FOR UPDATE
      `);
      if (!payment) throw new Error("Payment reference was not found.");
      if (
        payment.providerCheckoutSessionId &&
        payment.providerCheckoutSessionId !== checkoutSessionId
      ) {
        throw new Error("Checkout session does not match the payment.");
      }
      if (payment.livemode !== configuredLivemode) {
        throw new Error("Payment mode does not match webhook mode.");
      }
      if (payment.amountCentavos !== paidAttributes.amount) {
        throw new Error("Paid amount does not match the package amount.");
      }

      if (payment.status === "PAID") {
        await transaction.payMongoEvent.create({
          data: {
            digest,
            eventType,
            resourceId: `checkout:${checkoutSessionId}`,
            livemode: configuredLivemode,
            payload: rawBody.slice(0, 100_000),
            paymentId: payment.id,
          },
        });
        return;
      }
      if (payment.status !== "PENDING") {
        throw new Error("Payment is no longer pending.");
      }

      await transaction.teacherWallet.upsert({
        where: { userId: payment.userId },
        update: {},
        create: { userId: payment.userId },
      });
      const [wallet] = await transaction.$queryRaw<LockedWallet[]>(Prisma.sql`
        SELECT
          "id",
          "freeBalanceCentavos",
          "paidBalanceCentavos",
          "reservedCentavos"
        FROM "TeacherWallet"
        WHERE "userId" = ${payment.userId}
        FOR UPDATE
      `);
      if (!wallet) throw new Error("Teacher wallet was not found.");

      const updatedWallet = await transaction.teacherWallet.update({
        where: { id: wallet.id },
        data: {
          paidBalanceCentavos: { increment: payment.creditsCentavos },
        },
        select: {
          freeBalanceCentavos: true,
          paidBalanceCentavos: true,
          reservedCentavos: true,
        },
      });
      await transaction.walletTransaction.create({
        data: {
          walletId: wallet.id,
          type: "PAID_CREDIT",
          amountCentavos: payment.creditsCentavos,
          paidDelta: payment.creditsCentavos,
          description: `Purchased QuizPH credits · ${referenceNumber}`,
          idempotencyKey: `paymongo-payment:${payment.id}`,
          paymentId: payment.id,
          freeBalanceAfter: updatedWallet.freeBalanceCentavos,
          paidBalanceAfter: updatedWallet.paidBalanceCentavos,
          reservedAfter: updatedWallet.reservedCentavos,
        },
      });
      await transaction.payment.update({
        where: { id: payment.id },
        data: {
          status: "PAID",
          providerCheckoutSessionId: checkoutSessionId,
          providerPaymentId: paidPayment.id,
          paymentMethod: paidAttributes.source?.type ?? null,
          paidAt: new Date(),
          failureReason: null,
        },
      });
      await transaction.payMongoEvent.create({
        data: {
          digest,
          eventType,
          resourceId: `checkout:${checkoutSessionId}`,
          livemode: configuredLivemode,
          payload: rawBody.slice(0, 100_000),
          paymentId: payment.id,
        },
      });
    }, { isolationLevel: "Serializable" });
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        await processEvent();
        break;
      } catch (error) {
        const code =
          typeof error === "object" && error !== null && "code" in error
            ? String(error.code)
            : "";
        if (code !== "P2034" || attempt === 2) throw error;
        await new Promise((resolve) => setTimeout(resolve, 50 * (attempt + 1)));
      }
    }
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      const completedPayment = await prisma.payment.findFirst({
        where: {
          referenceNumber,
          providerCheckoutSessionId: checkoutSessionId,
          status: "PAID",
        },
        select: { id: true },
      });
      if (completedPayment) {
        return NextResponse.json({ received: true, duplicate: true });
      }
    }
    console.error("Failed to process PayMongo webhook", error);
    return NextResponse.json(
      { error: "Webhook could not be processed." },
      { status: 500 },
    );
  }

  return NextResponse.json({ received: true });
}
