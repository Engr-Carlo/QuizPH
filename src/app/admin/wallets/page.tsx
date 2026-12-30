"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { useConfirm } from "@/components/ConfirmDialog";

interface TeacherWallet {
  id: string;
  name: string;
  email: string;
  university: string | null;
  isActive: boolean;
  emailVerified: boolean;
  universityVerified: boolean;
  eligible: boolean;
  reason: string | null;
  freeBalanceCentavos: number;
  paidBalanceCentavos: number;
  reservedCentavos: number;
  availableCentavos: number;
  totalBalanceCentavos: number;
  currentMonthGrantCentavos: number;
  currentMonthGranted: boolean;
}

interface WalletResponse {
  monthKey: string;
  teachers: TeacherWallet[];
  stats: {
    teacherCount: number;
    eligibleCount: number;
    grantedCount: number;
    freeCentavos: number;
    paidCentavos: number;
    reservedCentavos: number;
  };
  payments: AdminPayment[];
}

interface AdminPayment {
  id: string;
  status: string;
  packageId: string;
  amountCentavos: number;
  creditsCentavos: number;
  refundedCentavos: number;
  currency: string;
  referenceNumber: string;
  providerCheckoutSessionId: string | null;
  providerPaymentId: string | null;
  paymentMethod: string | null;
  livemode: boolean;
  failureReason: string | null;
  paidAt: string | null;
  createdAt: string;
  user: { id: string; name: string; email: string };
}

function money(centavos: number) {
  return `₱${(centavos / 100).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function AdminWalletsPage() {
  const [data, setData] = useState<WalletResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [granting, setGranting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [eligibility, setEligibility] = useState("ALL");
  const [setupNeeded, setSetupNeeded] = useState(false);
  const [settingUp, setSettingUp] = useState(false);
  const [confirm, confirmDialog] = useConfirm();

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (eligibility !== "ALL") params.set("eligibility", eligibility);
    const res = await fetch(`/api/admin/wallets?${params}`, {
      cache: "no-store",
    });
    const payload = await res.json().catch(() => null);
    if (!res.ok) {
      setSetupNeeded(payload?.code === "WALLET_SCHEMA_MISSING");
      setError(payload?.error || "Wallets could not be loaded.");
      setLoading(false);
      return;
    }
    setData(payload);
    setError("");
    setLoading(false);
  }, [eligibility, search]);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 250);
    return () => clearTimeout(timer);
  }, [load]);

  async function grantEligibleTeachers() {
    const confirmed = await confirm({
      title: "Grant monthly credit?",
      message: "Every eligible teacher who has not received this month's ₱100 free credit will get it.",
      confirmLabel: "Grant credit",
    });
    if (!confirmed) return;

    setGranting(true);
    setNotice("");
    setError("");
    const res = await fetch("/api/admin/wallets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "grant-eligible-monthly" }),
    });
    const payload = await res.json().catch(() => null);
    if (!res.ok) {
      setError(payload?.error || "Monthly credits could not be granted.");
      setGranting(false);
      return;
    }
    setNotice(
      `Granted ${money(payload.totalGrantedCentavos)} to ` +
      `${payload.grantedCount} eligible teacher${payload.grantedCount === 1 ? "" : "s"}.`,
    );
    await load();
    setGranting(false);
  }

  async function setupWalletDatabase() {
    setSettingUp(true);
    setError("");
    setNotice("");
    const res = await fetch("/api/admin/wallets/setup", {
      method: "POST",
    });
    const payload = await res.json().catch(() => null);
    if (!res.ok) {
      setError(payload?.error || "Wallet database setup failed.");
      setSettingUp(false);
      return;
    }
    setSetupNeeded(false);
    setNotice("Wallet database schema is ready.");
    await load();
    setSettingUp(false);
  }

  const totalAvailableCentavos = useMemo(
    () => (data?.teachers ?? []).reduce(
      (total, teacher) => total + teacher.availableCentavos,
      0,
    ),
    [data],
  );

  return (
    <DashboardLayout>
      {confirmDialog}
      <div className="mx-auto max-w-7xl space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Teacher Wallets</h1>
            <p className="mt-1 text-sm text-muted">
              Monitor virtual balances, reservations, and monthly eligibility for {data?.monthKey ?? "the current month"}.
            </p>
          </div>
          <button
            type="button"
            onClick={grantEligibleTeachers}
            disabled={granting}
            className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary/90 disabled:opacity-50"
          >
            {granting ? "Granting credits…" : "Grant eligible teachers ₱100"}
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-danger/25 bg-danger/5 px-4 py-3 text-sm text-danger">
            {error}
          </div>
        )}
        {setupNeeded && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/30 bg-warning/8 px-4 py-3">
            <p className="text-sm text-warning">
              The database does not contain the wallet schema yet.
            </p>
            <button
              type="button"
              onClick={setupWalletDatabase}
              disabled={settingUp}
              className="rounded-lg bg-warning px-3.5 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              {settingUp ? "Setting up…" : "Set up wallet database"}
            </button>
          </div>
        )}
        {notice && (
          <div className="rounded-xl border border-success/25 bg-success/8 px-4 py-3 text-sm text-success">
            {notice}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <SummaryCard
            label="Eligible teachers"
            value={data?.stats.eligibleCount ?? 0}
            hint={`${data?.stats.teacherCount ?? 0} total teacher accounts`}
          />
          <SummaryCard
            label="Free credits"
            value={money(data?.stats.freeCentavos ?? 0)}
            hint="Monthly credits currently held"
          />
          <SummaryCard
            label="Reserved"
            value={money(data?.stats.reservedCentavos ?? 0)}
            hint="Active premium anti-cheat sessions"
          />
          <SummaryCard
            label="Available"
            value={money(totalAvailableCentavos)}
            hint={`${money(data?.stats.paidCentavos ?? 0)} paid credit`}
          />
        </div>

        <div className="overflow-hidden rounded-xl border border-border bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-foreground">Teacher balances</h2>
              <p className="mt-0.5 text-xs text-muted">
                {data?.teachers.length ?? 0} matching teacher account{data?.teachers.length === 1 ? "" : "s"}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search teacher, email, university…"
                className="w-64 rounded-lg border border-border px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
              <select
                value={eligibility}
                onChange={(event) => setEligibility(event.target.value)}
                className="rounded-lg border border-border bg-white px-3 py-2 text-sm focus:border-primary focus:outline-none"
              >
                <option value="ALL">All teachers</option>
                <option value="ELIGIBLE">Eligible</option>
                <option value="INELIGIBLE">Ineligible</option>
                <option value="NOT_GRANTED">Not granted this month</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-surface text-left text-xs font-semibold uppercase tracking-wide text-muted">
                  <th className="px-5 py-3">Teacher</th>
                  <th className="px-4 py-3">University</th>
                  <th className="px-4 py-3 text-center">Eligibility</th>
                  <th className="px-4 py-3 text-right">Free</th>
                  <th className="px-4 py-3 text-right">Paid</th>
                  <th className="px-4 py-3 text-right">Reserved</th>
                  <th className="px-5 py-3 text-right">Available</th>
                </tr>
              </thead>
              <tbody>
                {(data?.teachers ?? []).map((teacher) => (
                  <tr
                    key={teacher.id}
                    className="border-b border-border/50 last:border-0 hover:bg-surface/60"
                  >
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-foreground">{teacher.name}</p>
                      <p className="text-xs text-muted">{teacher.email}</p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-muted">
                      <p>{teacher.university || "—"}</p>
                      <p className="mt-0.5">
                        {teacher.emailVerified ? "Email verified" : "Email pending"}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        teacher.eligible
                          ? "bg-success/10 text-success"
                          : "bg-warning/10 text-warning"
                      }`}>
                        {teacher.eligible ? "Eligible" : teacher.reason}
                      </span>
                      {teacher.eligible && (
                        <p className="mt-1 text-[10px] text-muted">
                          {teacher.currentMonthGranted
                            ? `${money(teacher.currentMonthGrantCentavos)} granted this month`
                            : "Not granted this month"}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right font-medium text-foreground">
                      {money(teacher.freeBalanceCentavos)}
                    </td>
                    <td className="px-4 py-3.5 text-right text-muted">
                      {money(teacher.paidBalanceCentavos)}
                    </td>
                    <td className="px-4 py-3.5 text-right text-warning">
                      {money(teacher.reservedCentavos)}
                    </td>
                    <td className="px-5 py-3.5 text-right font-black text-foreground">
                      {money(teacher.availableCentavos)}
                    </td>
                  </tr>
                ))}
                {!loading && data?.teachers.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-5 py-12 text-center text-sm text-muted">
                      No matching teacher wallets found.
                    </td>
                  </tr>
                )}
                {loading && (
                  <tr>
                    <td colSpan={7} className="px-5 py-12 text-center text-sm text-muted">
                      Loading wallet balances…
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-border bg-white">
          <div className="border-b border-border px-5 py-4">
            <h2 className="text-sm font-semibold text-foreground">PayMongo reconciliation</h2>
            <p className="mt-0.5 text-xs text-muted">
              Most recent 100 checkout attempts and provider references.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-surface text-left text-xs uppercase tracking-wide text-muted">
                  <th className="px-5 py-3">Teacher</th>
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-4 py-3 text-right">PHP</th>
                  <th className="px-4 py-3 text-right">Credits</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Provider</th>
                  <th className="px-5 py-3">Created</th>
                </tr>
              </thead>
              <tbody>
                {(data?.payments ?? []).map((payment) => (
                  <tr key={payment.id} className="border-b border-border/50 last:border-0">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-foreground">{payment.user.name}</p>
                      <p className="text-xs text-muted">{payment.user.email}</p>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs">
                      {payment.referenceNumber}
                    </td>
                    <td className="px-4 py-3.5 text-right font-medium">
                      {money(payment.amountCentavos)}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      {money(payment.creditsCentavos)}
                      {payment.refundedCentavos > 0 && (
                        <p className="text-[10px] text-danger">
                          -{money(payment.refundedCentavos)} refunded
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className={`rounded-full px-2 py-1 text-[11px] font-semibold ${
                        payment.status === "PAID"
                          ? "bg-success/10 text-success"
                          : payment.status === "PENDING"
                            ? "bg-warning/10 text-warning"
                            : "bg-danger/10 text-danger"
                      }`}>
                        {payment.status}
                      </span>
                      <p className="mt-1 text-[10px] text-muted">
                        {payment.livemode ? "Live" : "Test"}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-muted">
                      <p>{payment.paymentMethod || "—"}</p>
                      <p className="max-w-40 truncate font-mono text-[10px]">
                        {payment.providerPaymentId ||
                          payment.providerCheckoutSessionId ||
                          "No provider ID"}
                      </p>
                      {payment.failureReason && (
                        <p className="max-w-56 truncate text-danger">
                          {payment.failureReason}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-muted">
                      {new Date(payment.createdAt).toLocaleString("en-PH")}
                    </td>
                  </tr>
                ))}
                {data && data.payments.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-5 py-10 text-center text-sm text-muted">
                      No PayMongo checkout attempts yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

function SummaryCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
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
