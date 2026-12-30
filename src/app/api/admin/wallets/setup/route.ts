import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

const setupStatements = [
  `DO $$ BEGIN
    CREATE TYPE "WalletTransactionType" AS ENUM (
      'MONTHLY_CREDIT',
      'SESSION_RESERVATION',
      'SESSION_RESERVATION_INCREASE',
      'SESSION_CHARGE',
      'SESSION_RELEASE',
      'ADMIN_ADJUSTMENT',
      'PAID_CREDIT'
    );
  EXCEPTION WHEN duplicate_object THEN NULL;
  END $$`,
  `ALTER TYPE "WalletTransactionType"
   ADD VALUE IF NOT EXISTS 'PAYMENT_REFUND'`,
  `DO $$ BEGIN
    CREATE TYPE "SessionBillingStatus" AS ENUM (
      'NONE',
      'RESERVED',
      'SETTLED',
      'RELEASED'
    );
  EXCEPTION WHEN duplicate_object THEN NULL;
  END $$`,
  `DO $$ BEGIN
    CREATE TYPE "PaymentProvider" AS ENUM ('PAYMONGO');
  EXCEPTION WHEN duplicate_object THEN NULL;
  END $$`,
  `DO $$ BEGIN
    CREATE TYPE "PaymentStatus" AS ENUM (
      'PENDING',
      'PAID',
      'FAILED',
      'EXPIRED',
      'REFUNDED'
    );
  EXCEPTION WHEN duplicate_object THEN NULL;
  END $$`,
  `ALTER TABLE "QuizSession"
   ADD COLUMN IF NOT EXISTS "premiumAntiCheatEnabled" BOOLEAN NOT NULL DEFAULT false,
   ADD COLUMN IF NOT EXISTS "billingStatus" "SessionBillingStatus" NOT NULL DEFAULT 'NONE',
   ADD COLUMN IF NOT EXISTS "billingPricingVersion" TEXT,
   ADD COLUMN IF NOT EXISTS "billingQuestionCount" INTEGER NOT NULL DEFAULT 0,
   ADD COLUMN IF NOT EXISTS "billingParticipantDurationSeconds" INTEGER NOT NULL DEFAULT 0,
   ADD COLUMN IF NOT EXISTS "billingDurationSeconds" INTEGER NOT NULL DEFAULT 0,
   ADD COLUMN IF NOT EXISTS "reservedCentavos" INTEGER NOT NULL DEFAULT 0,
   ADD COLUMN IF NOT EXISTS "chargedCentavos" INTEGER NOT NULL DEFAULT 0,
   ADD COLUMN IF NOT EXISTS "billedParticipantCount" INTEGER NOT NULL DEFAULT 0,
   ADD COLUMN IF NOT EXISTS "billedElapsedMinutes" INTEGER NOT NULL DEFAULT 0,
   ADD COLUMN IF NOT EXISTS "billedAt" TIMESTAMP(3)`,
  `CREATE INDEX IF NOT EXISTS "QuizSession_billingStatus_idx"
   ON "QuizSession" ("billingStatus")`,
  `CREATE TABLE IF NOT EXISTS "TeacherWallet" (
    "id" TEXT NOT NULL,
    "freeBalanceCentavos" INTEGER NOT NULL DEFAULT 0,
    "paidBalanceCentavos" INTEGER NOT NULL DEFAULT 0,
    "reservedCentavos" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userId" TEXT NOT NULL,
    CONSTRAINT "TeacherWallet_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "TeacherWallet_userId_key"
   ON "TeacherWallet" ("userId")`,
  `DO $$ BEGIN
    ALTER TABLE "TeacherWallet"
    ADD CONSTRAINT "TeacherWallet_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END $$`,
  `CREATE TABLE IF NOT EXISTS "WalletTransaction" (
    "id" TEXT NOT NULL,
    "type" "WalletTransactionType" NOT NULL,
    "amountCentavos" INTEGER NOT NULL,
    "freeDelta" INTEGER NOT NULL DEFAULT 0,
    "paidDelta" INTEGER NOT NULL DEFAULT 0,
    "reservedDelta" INTEGER NOT NULL DEFAULT 0,
    "description" TEXT NOT NULL,
    "sessionId" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "freeBalanceAfter" INTEGER NOT NULL,
    "paidBalanceAfter" INTEGER NOT NULL,
    "reservedAfter" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "walletId" TEXT NOT NULL,
    CONSTRAINT "WalletTransaction_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "WalletTransaction_idempotencyKey_key"
   ON "WalletTransaction" ("idempotencyKey")`,
  `CREATE INDEX IF NOT EXISTS "WalletTransaction_walletId_createdAt_idx"
   ON "WalletTransaction" ("walletId", "createdAt")`,
  `CREATE INDEX IF NOT EXISTS "WalletTransaction_sessionId_idx"
   ON "WalletTransaction" ("sessionId")`,
  `DO $$ BEGIN
    ALTER TABLE "WalletTransaction"
    ADD CONSTRAINT "WalletTransaction_walletId_fkey"
    FOREIGN KEY ("walletId") REFERENCES "TeacherWallet"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END $$`,
  `CREATE TABLE IF NOT EXISTS "WalletMonthlyGrant" (
    "id" TEXT NOT NULL,
    "monthKey" TEXT NOT NULL,
    "amountCentavos" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "walletId" TEXT NOT NULL,
    CONSTRAINT "WalletMonthlyGrant_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "WalletMonthlyGrant_walletId_monthKey_key"
   ON "WalletMonthlyGrant" ("walletId", "monthKey")`,
  `CREATE INDEX IF NOT EXISTS "WalletMonthlyGrant_monthKey_idx"
   ON "WalletMonthlyGrant" ("monthKey")`,
  `DO $$ BEGIN
    ALTER TABLE "WalletMonthlyGrant"
    ADD CONSTRAINT "WalletMonthlyGrant_walletId_fkey"
    FOREIGN KEY ("walletId") REFERENCES "TeacherWallet"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END $$`,
  `ALTER TABLE "WalletTransaction"
   ADD COLUMN IF NOT EXISTS "paymentId" TEXT`,
  `CREATE TABLE IF NOT EXISTS "Payment" (
    "id" TEXT NOT NULL,
    "provider" "PaymentProvider" NOT NULL DEFAULT 'PAYMONGO',
    "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "packageId" TEXT NOT NULL,
    "amountCentavos" INTEGER NOT NULL,
    "creditsCentavos" INTEGER NOT NULL,
    "refundedCentavos" INTEGER NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'PHP',
    "providerCheckoutSessionId" TEXT,
    "providerPaymentId" TEXT,
    "referenceNumber" TEXT NOT NULL,
    "checkoutUrl" TEXT,
    "paymentMethod" TEXT,
    "livemode" BOOLEAN NOT NULL,
    "failureReason" TEXT,
    "paidAt" TIMESTAMP(3),
    "expiredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userId" TEXT NOT NULL,
    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "Payment_providerCheckoutSessionId_key"
   ON "Payment" ("providerCheckoutSessionId")`,
  `ALTER TABLE "Payment"
   ADD COLUMN IF NOT EXISTS "refundedCentavos" INTEGER NOT NULL DEFAULT 0`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "Payment_providerPaymentId_key"
   ON "Payment" ("providerPaymentId")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "Payment_referenceNumber_key"
   ON "Payment" ("referenceNumber")`,
  `CREATE INDEX IF NOT EXISTS "Payment_userId_createdAt_idx"
   ON "Payment" ("userId", "createdAt")`,
  `CREATE INDEX IF NOT EXISTS "Payment_status_createdAt_idx"
   ON "Payment" ("status", "createdAt")`,
  `CREATE INDEX IF NOT EXISTS "Payment_providerCheckoutSessionId_idx"
   ON "Payment" ("providerCheckoutSessionId")`,
  `DO $$ BEGIN
    ALTER TABLE "Payment"
    ADD CONSTRAINT "Payment_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END $$`,
  `DROP INDEX IF EXISTS "WalletTransaction_paymentId_key"`,
  `CREATE INDEX IF NOT EXISTS "WalletTransaction_paymentId_idx"
   ON "WalletTransaction" ("paymentId")`,
  `CREATE TABLE IF NOT EXISTS "PayMongoEvent" (
    "id" TEXT NOT NULL,
    "digest" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "resourceId" TEXT,
    "livemode" BOOLEAN NOT NULL,
    "payload" TEXT NOT NULL,
    "processedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paymentId" TEXT,
    CONSTRAINT "PayMongoEvent_pkey" PRIMARY KEY ("id")
  )`,
  `ALTER TABLE "PayMongoEvent"
   ADD COLUMN IF NOT EXISTS "resourceId" TEXT`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "PayMongoEvent_digest_key"
   ON "PayMongoEvent" ("digest")`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "PayMongoEvent_resourceId_key"
   ON "PayMongoEvent" ("resourceId")`,
  `CREATE INDEX IF NOT EXISTS "PayMongoEvent_eventType_processedAt_idx"
   ON "PayMongoEvent" ("eventType", "processedAt")`,
  `CREATE INDEX IF NOT EXISTS "PayMongoEvent_paymentId_idx"
   ON "PayMongoEvent" ("paymentId")`,
];

export async function POST() {
  const session = await auth();
  if (!session?.user || session.user.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    for (const statement of setupStatements) {
      await prisma.$executeRawUnsafe(statement);
    }
    return NextResponse.json({
      ok: true,
      message: "Wallet database schema is ready.",
    });
  } catch (error) {
    console.error("Failed to set up wallet database schema", error);
    return NextResponse.json(
      { error: "Wallet database setup failed." },
      { status: 500 },
    );
  }
}
