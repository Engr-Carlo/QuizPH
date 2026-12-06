import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  FREE_CREDIT_CAP_CENTAVOS,
  FREE_MONTHLY_CREDIT_CENTAVOS,
  getManilaMonthKey,
} from "@/lib/teacher-credit";
import { getTeacherEntitlement } from "@/lib/teacher-entitlement";

export class WalletInsufficientCreditError extends Error {
  constructor(
    public readonly requiredCentavos: number,
    public readonly availableCentavos: number,
  ) {
    super("Insufficient QuizPH credits for premium anti-cheat.");
  }
}

interface WalletRow {
  id: string;
  freeBalanceCentavos: number;
  paidBalanceCentavos: number;
  reservedCentavos: number;
}

function transactionRows(transaction: unknown) {
  return transaction as unknown as Pick<
    typeof prisma,
    "$queryRaw" |
    "teacherWallet" |
    "walletTransaction" |
    "walletMonthlyGrant"
  >;
}

export async function ensureTeacherWallet(userId: string) {
  return prisma.teacherWallet.upsert({
    where: { userId },
    update: {},
    create: { userId },
  });
}

export async function ensureMonthlyTeacherCredit(userId: string) {
  const entitlement = await getTeacherEntitlement(userId);
  if (!entitlement.eligible) return { entitlement, grantAmountCentavos: 0 };

  const monthKey = getManilaMonthKey();
  await ensureTeacherWallet(userId);

  const grantAmountCentavos = await prisma.$transaction(
    async (transactionClient) => {
      const transaction = transactionRows(transactionClient);
      const [wallet] = await transaction.$queryRaw<WalletRow[]>(Prisma.sql`
        SELECT
          "id",
          "freeBalanceCentavos",
          "paidBalanceCentavos",
          "reservedCentavos"
        FROM "TeacherWallet"
        WHERE "userId" = ${userId}
        FOR UPDATE
      `);
      if (!wallet) throw new Error("Teacher wallet could not be loaded.");

      const existingGrant = await transaction.walletMonthlyGrant.findUnique({
        where: { walletId_monthKey: { walletId: wallet.id, monthKey } },
        select: { amountCentavos: true },
      });
      if (existingGrant) return 0;

      const grantAmountCentavos = Math.min(
        FREE_MONTHLY_CREDIT_CENTAVOS,
        Math.max(0, FREE_CREDIT_CAP_CENTAVOS - wallet.freeBalanceCentavos),
      );
      const updated = await transaction.teacherWallet.update({
        where: { id: wallet.id },
        data: { freeBalanceCentavos: { increment: grantAmountCentavos } },
        select: {
          freeBalanceCentavos: true,
          paidBalanceCentavos: true,
          reservedCentavos: true,
        },
      });
      await transaction.walletMonthlyGrant.create({
        data: { walletId: wallet.id, monthKey, amountCentavos: grantAmountCentavos },
      });
      await transaction.walletTransaction.create({
        data: {
          walletId: wallet.id,
          type: "MONTHLY_CREDIT",
          amountCentavos: grantAmountCentavos,
          freeDelta: grantAmountCentavos,
          description:
            grantAmountCentavos > 0
              ? `Monthly free credit for ${monthKey}`
              : `Monthly free credit cap already reached for ${monthKey}`,
          idempotencyKey: `monthly-credit:${userId}:${monthKey}`,
          freeBalanceAfter: updated.freeBalanceCentavos,
          paidBalanceAfter: updated.paidBalanceCentavos,
          reservedAfter: updated.reservedCentavos,
        },
      });
      return grantAmountCentavos;
    },
    { isolationLevel: "Serializable" },
  );

  return { entitlement, grantAmountCentavos };
}

export async function getTeacherWalletSummary(userId: string) {
  const monthly = await ensureMonthlyTeacherCredit(userId);
  const wallet = await prisma.teacherWallet.findUnique({
    where: { userId },
    include: {
      transactions: {
        orderBy: { createdAt: "desc" },
        take: 30,
      },
      monthlyGrants: {
        orderBy: { createdAt: "desc" },
        take: 12,
      },
    },
  });

  const balance = wallet
    ? wallet.freeBalanceCentavos + wallet.paidBalanceCentavos
    : 0;
  const available = balance - (wallet?.reservedCentavos ?? 0);
  return {
    entitlement: monthly.entitlement,
    grantAmountCentavos: monthly.grantAmountCentavos,
    monthKey: getManilaMonthKey(),
    balanceCentavos: balance,
    availableCentavos: available,
    freeBalanceCentavos: wallet?.freeBalanceCentavos ?? 0,
    paidBalanceCentavos: wallet?.paidBalanceCentavos ?? 0,
    reservedCentavos: wallet?.reservedCentavos ?? 0,
    transactions: wallet?.transactions ?? [],
    monthlyGrants: wallet?.monthlyGrants ?? [],
  };
}
