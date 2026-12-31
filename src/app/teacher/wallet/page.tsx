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
  PREMIUM_RATES_CENTAVOS,
} from "@/lib/premium-session-pricing";
import { CREDIT_PACKAGES } from "@/lib/credit-packages";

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
  payments: TeacherPayment[];
  paymentsAvailable: boolean;
  paymentHistoryAvailable?: boolean;
}

interface TeacherPayment {
  id: string;
  packageId: string;
  amountCentavos: number;
  creditsCentavos: number;
  status: string;
  referenceNumber: string;
  paymentMethod: string | null;
  refundedCentavos: number;
  checkoutUrl: string | null;
  failureReason: string | null;
  paidAt: string | null;
  createdAt: string;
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
  const [buyingPackage, setBuyingPackage] = useState<string | null>(null);
  const [paymentResult, setPaymentResult] = useState<string | null>(null);

  useEffect(() => {
    const initialPaymentResult =
      new URLSearchParams(window.location.search).get("payment");
    const paymentTimer = setTimeout(
      () => setPaymentResult(initialPaymentResult),
      0,
    );
    if (initialPaymentResult) {
      window.history.replaceState({}, "", window.location.pathname);
    }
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
    return () => clearTimeout(paymentTimer);
  }, []);

  async function buyCredits(packageId: string) {
    setBuyingPackage(packageId);
    setError("");
    const res = await fetch("/api/teacher/wallet/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ packageId }),
    });
    const payload = await res.json().catch(() => null);
    if (!res.ok || !payload?.checkoutUrl) {
      setError(payload?.error || "PayMongo checkout could not be opened.");
      setBuyingPackage(null);
      return;
    }
    window.location.assign(payload.checkoutUrl);
  }

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Wallet
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-muted">
              Credits are used for Premium Mode sessions. They cannot be withdrawn or transferred.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {wallet?.paymentsAvailable && (
              <button
                type="button"
                onClick={() =>
                  document
                    .getElementById("buy-paid-credits")
                    ?.scrollIntoView({ behavior: "smooth", block: "start" })
                }
                className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-primary-dark"
              >
                Buy credits
              </button>
            )}
            <Link
              href="/teacher/my-quizzes"
              className="rounded-lg border border-border bg-white px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-surface"
            >
              Choose a quiz
            </Link>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-danger/25 bg-danger/5 px-4 py-3 text-sm text-danger">
            {error}
          </div>
        )}
        {paymentResult === "success" && (
          <div className="rounded-xl border border-success/25 bg-success/8 px-4 py-3 text-sm text-success">
            PayMongo reports that checkout is complete. Your credits appear after
            the secure payment webhook confirms the PHP amount.
          </div>
        )}
        {paymentResult === "cancelled" && (
          <div className="rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-warning">
            Checkout was cancelled. No paid credits were added.
          </div>
        )}
        {wallet?.paymentHistoryAvailable === false && (
          <div className="rounded-lg border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-warning">
            Your balance is available, but payment history is temporarily unavailable while the database payment schema is being updated.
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
            hint="Held for active Premium Mode sessions"
          />
          <WalletCard
            label="Paid credits"
            value={wallet ? money(wallet.paidBalanceCentavos) : "—"}
            hint="Credits you purchased"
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

        <div id="buy-paid-credits" className="scroll-mt-24">
          <Panel
            title="Buy credits"
            subtitle={wallet?.paymentsAvailable ? "Secure hosted checkout by PayMongo" : "Coming soon"}
          >
            {wallet && !wallet.paymentsAvailable ? (
              <p className="text-sm text-muted">
                Online payments are not available yet. Your free monthly credit still works for Premium Mode.
              </p>
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  {CREDIT_PACKAGES.map((creditPackage) => (
                    <button
                      key={creditPackage.id}
                      type="button"
                      onClick={() => buyCredits(creditPackage.id)}
                      disabled={!wallet || Boolean(buyingPackage) || wallet.entitlement.eligible === false}
                      className="rounded-lg border border-border bg-white p-4 text-left transition hover:border-primary hover:bg-primary/5 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <p className="text-lg font-bold text-foreground">
                        {money(creditPackage.creditsCentavos)}
                      </p>
                      <p className="mt-1 text-xs text-muted">
                        Pay {money(creditPackage.amountCentavos)}
                      </p>
                      <p className="mt-3 text-xs font-semibold text-primary">
                        {buyingPackage === creditPackage.id ? "Opening…" : "Buy"}
                      </p>
                    </button>
                  ))}
                </div>
                <p className="mt-3 text-xs text-muted">
                  Payment methods are shown by PayMongo at checkout. QuizPH never sees
                  your GCash, Maya, bank, or card credentials.
                </p>
              </>
            )}
          </Panel>
        </div>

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
            title="Premium Mode rates"
            subtitle="Charged only when Premium Mode is used"
          >
            <div className="space-y-3 text-sm">
              <RateRow label="Session fee" value={money(PREMIUM_RATES_CENTAVOS.baseSession)} />
              <RateRow label="Each student" value={money(PREMIUM_RATES_CENTAVOS.participant)} />
              <RateRow label="Each student-question" value="₱0.006" />
              <RateRow label="Each session minute" value={money(PREMIUM_RATES_CENTAVOS.sessionMinute)} />
            </div>
            <div className="mt-5 rounded-xl bg-surface p-3 text-xs leading-5 text-muted">
              A Premium Mode session reserves its maximum estimate before it starts.
              If another student joins late, additional credit is reserved.
              The final charge uses actual elapsed session time, and unused
              reservation is released.
            </div>
          </Panel>
        </div>

        {Boolean(wallet?.paymentsAvailable || wallet?.payments.length) && <Panel
          title="Payment history"
          subtitle="Your credit purchases"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted">
                  <th className="px-3 py-2">Reference</th>
                  <th className="px-3 py-2">Credits</th>
                  <th className="px-3 py-2">Amount</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Date</th>
                </tr>
              </thead>
              <tbody>
                {(wallet?.payments ?? []).map((payment) => (
                  <tr key={payment.id} className="border-b border-border/50 last:border-0">
                    <td className="px-3 py-3">
                      <p className="font-mono text-xs font-semibold text-foreground">
                        {payment.referenceNumber}
                      </p>
                      <p className="text-[11px] text-muted">
                        {payment.paymentMethod || "Pending method"}
                      </p>
                      {payment.refundedCentavos > 0 && (
                        <p className="text-[11px] text-danger">
                          {money(payment.refundedCentavos)} refunded
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-3 font-semibold">
                      {money(payment.creditsCentavos)}
                    </td>
                    <td className="px-3 py-3">
                      {money(payment.amountCentavos)}
                    </td>
                    <td className="px-3 py-3">
                      <span className={`rounded-full px-2 py-1 text-[11px] font-semibold ${
                        payment.status === "PAID"
                          ? "bg-success/10 text-success"
                          : payment.status === "PENDING"
                            ? "bg-warning/10 text-warning"
                            : "bg-danger/10 text-danger"
                      }`}>
                        {payment.status}
                      </span>
                      {payment.status === "PENDING" && payment.checkoutUrl && (
                        <a
                          href={payment.checkoutUrl}
                          className="ml-2 text-[11px] font-semibold text-primary underline"
                        >
                          Resume
                        </a>
                      )}
                    </td>
                    <td className="px-3 py-3 text-xs text-muted">
                      {new Date(payment.paidAt || payment.createdAt).toLocaleString("en-PH")}
                    </td>
                  </tr>
                ))}
                {wallet && wallet.payments.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-3 py-8 text-center text-sm text-muted">
                      No credit purchases yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Panel>}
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
