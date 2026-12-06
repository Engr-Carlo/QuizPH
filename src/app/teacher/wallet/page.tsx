"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import DashboardLayout from "@/components/DashboardLayout";
import { Panel } from "@/components/dashboard/primitives";
import {
  FREE_CREDIT_CAP_CENTAVOS,
  FREE_MONTHLY_CREDIT_CENTAVOS,
} from "@/lib/teacher-credit";
import {
  PREMIUM_PRICING_VERSION,
  PREMIUM_RATES_CENTAVOS,
} from "@/lib/premium-session-pricing";

interface WalletTransaction {
  id: string;
  type: string;
  amountCentavos: number;
  description: string;
  freeDelta: number;
  paidDelta: number;
  reservedDelta: number;
  createdAt: string;
}

interface WalletData {
  entitlement: { eligible: boolean; reason: string | null };
  grantAmountCentavos: number;
  balanceCentavos: number;
  availableCentavos: number;
  freeBalanceCentavos: number;
  paidBalanceCentavos: number;
  reservedCentavos: number;
  transactions: WalletTransaction[];
}

function money(centavos: number) {
  return `₱${(centavos / 100).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function transactionTone(type: string) {
  if (type === "MONTHLY_CREDIT" || type === "PAID_CREDIT") return "text-success";
  if (type === "SESSION_RESERVATION_INCREASE" || type === "SESSION_RESERVATION") {
    return "text-warning";
  }
  return "text-danger";
}

export default function TeacherWalletPage() {
  const [wallet, setWallet] = useState<WalletData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      const res = await fetch("/api/teacher/wallet", { cache: "no-store" });
      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        setError(payload?.error || "Wallet could not be loaded.");
        return;
      }
      setWallet(payload);
    }
    void load();
  }, []);

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
              Virtual credits
            </p>
            <h1 className="mt-1 text-2xl font-black text-foreground">
              Teacher Wallet
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-muted">
              QuizPH credits fund premium anti-cheat. They are not real money and
              cannot be withdrawn or transferred.
            </p>
          </div>
          <Link
            href="/teacher/my-quizzes"
            className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white"
          >
            Choose a quiz
          </Link>
        </div>

        {error && (
          <div className="rounded-xl border border-danger/25 bg-danger/5 px-4 py-3 text-sm text-danger">
            {error}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <WalletCard
            label="Available credits"
            value={wallet ? money(wallet.availableCentavos) : "—"}
            hint="Balance minus active reservations"
          />
          <WalletCard
            label="Free credits"
            value={wallet ? money(wallet.freeBalanceCentavos) : "—"}
            hint={`${money(FREE_MONTHLY_CREDIT_CENTAVOS)} monthly · ${money(FREE_CREDIT_CAP_CENTAVOS)} cap`}
          />
          <WalletCard
            label="Reserved"
            value={wallet ? money(wallet.reservedCentavos) : "—"}
            hint="Held for active premium sessions"
          />
          <WalletCard
            label="Paid credits"
            value={wallet ? money(wallet.paidBalanceCentavos) : "—"}
            hint="Future feature · no payment system yet"
          />
        </div>

        {wallet && !wallet.entitlement.eligible && (
          <div className="rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-warning">
            {wallet.entitlement.reason} Basic quizzes remain available.
          </div>
        )}
        {wallet && wallet.grantAmountCentavos > 0 && (
          <div className="rounded-xl border border-success/25 bg-success/8 px-4 py-3 text-sm text-success">
            {money(wallet.grantAmountCentavos)} monthly credit has been added.
          </div>
        )}

        <div className="grid gap-4 lg:grid-cols-[1.25fr_.75fr]">
          <Panel
            title="Recent wallet activity"
            subtitle="Every grant, reservation, and charge is recorded here."
          >
            <div className="divide-y divide-border">
              {(wallet?.transactions ?? []).map((transaction) => (
                <div
                  key={transaction.id}
                  className="flex items-start justify-between gap-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">
                      {transaction.description}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {new Date(transaction.createdAt).toLocaleString("en-PH", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                  <p
                    className={`whitespace-nowrap text-sm font-black ${transactionTone(transaction.type)}`}
                  >
                    {transaction.type === "SESSION_RESERVATION" ||
                    transaction.type === "SESSION_RESERVATION_INCREASE"
                      ? `${money(transaction.amountCentavos)} reserved`
                      : `${money(transaction.amountCentavos)} ${
                          transaction.freeDelta < 0 || transaction.paidDelta < 0
                            ? "used"
                            : "added"
                        }`}
                  </p>
                </div>
              ))}
              {wallet && wallet.transactions.length === 0 && (
                <div className="py-8 text-center text-sm text-muted">
                  No wallet activity yet.
                </div>
              )}
            </div>
          </Panel>

          <Panel
            title="Premium anti-cheat rates"
            subtitle={`Pricing ${PREMIUM_PRICING_VERSION}`}
          >
            <div className="space-y-3 text-sm">
              <RateRow label="Session fee" value={money(PREMIUM_RATES_CENTAVOS.baseSession)} />
              <RateRow label="Each student" value={money(PREMIUM_RATES_CENTAVOS.participant)} />
              <RateRow label="Each student-question" value="₱0.006" />
              <RateRow label="Each session minute" value={money(PREMIUM_RATES_CENTAVOS.sessionMinute)} />
            </div>
            <div className="mt-5 rounded-xl bg-surface p-3 text-xs leading-5 text-muted">
              A premium session reserves its maximum estimate before it starts.
              If another student joins late, additional credit is reserved.
              The final charge uses actual elapsed session time, and unused
              reservation is released.
            </div>
          </Panel>
        </div>
      </div>
    </DashboardLayout>
  );
}

function WalletCard({ label, value, hint }: {
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="rounded-2xl border border-border bg-white p-5 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">
        {label}
      </p>
      <p className="mt-2 text-2xl font-black text-foreground">{value}</p>
      <p className="mt-1 text-xs text-muted">{hint}</p>
    </div>
  );
}

function RateRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-muted">{label}</span>
      <span className="font-bold text-foreground">{value}</span>
    </div>
  );
}
