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
  `DO $$ BEGIN
    CREATE TYPE "SessionBillingStatus" AS ENUM (
      'NONE',
      'RESERVED',
      'SETTLED',
      'RELEASED'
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
