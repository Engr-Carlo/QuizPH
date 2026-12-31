import { auth } from "@/lib/auth";
import { isPayMongoConfigured } from "@/lib/paymongo";
import { prisma } from "@/lib/prisma";
import { getTeacherWalletSummary } from "@/lib/teacher-wallet";
import { NextResponse } from "next/server";

interface WalletPaymentRecord {
  id: string;
  packageId: string;
  amountCentavos: number;
  creditsCentavos: number;
  currency: string;
  status: string;
  providerPaymentId: string | null;
  referenceNumber: string;
  paymentMethod: string | null;
  refundedCentavos: number;
  checkoutUrl: string | null;
  failureReason: string | null;
  paidAt: Date | null;
  createdAt: Date;
}

export async function GET() {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "TEACHER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const summary = await getTeacherWalletSummary(session.user.id);
    let payments: WalletPaymentRecord[] = [];
    let paymentHistoryAvailable = true;

    try {
      payments = await prisma.payment.findMany({
        where: { userId: session.user.id },
        orderBy: { createdAt: "desc" },
        take: 20,
        select: {
          id: true,
          packageId: true,
          amountCentavos: true,
          creditsCentavos: true,
          currency: true,
          status: true,
          providerPaymentId: true,
          referenceNumber: true,
          paymentMethod: true,
          refundedCentavos: true,
          checkoutUrl: true,
          failureReason: true,
          paidAt: true,
          createdAt: true,
        },
      });
    } catch (error) {
      const prismaError = error as { code?: string };
      if (prismaError.code !== "P2021" && prismaError.code !== "P2022") {
        throw error;
      }
      paymentHistoryAvailable = false;
      console.warn("Payment history is unavailable because the payment schema is incomplete.");
    }

    return NextResponse.json({
      ...summary,
      payments,
      paymentsAvailable: isPayMongoConfigured() && paymentHistoryAvailable,
      paymentHistoryAvailable,
    }, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    console.error("Failed to load teacher wallet", error);
    return NextResponse.json(
      { error: "Wallet could not be loaded" },
      { status: 500 },
    );
  }
}
