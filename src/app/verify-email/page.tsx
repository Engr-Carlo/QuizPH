"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AuthShell, { AuthAlert, authButton, authInput, authLabel } from "@/components/AuthShell";

export default function VerifyEmailPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [previewCode, setPreviewCode] = useState("");
  const [deliveryWarning, setDeliveryWarning] = useState("");

  // Countdown for resend cooldown
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setInterval(() => {
      setResendCooldown((c) => (c <= 1 ? 0 : c - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [resendCooldown]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setEmail(params.get("email") || "");
    setPreviewCode(params.get("previewCode") || "");
    if (params.get("deliveryFailed") === "true") {
      setDeliveryWarning("We could not send the verification email right now. Please try resending the code in a moment.");
    }
  }, []);

  async function handleVerify(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    const res = await fetch("/api/email-verification/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, code }),
    });

    const data = await res.json();
    setLoading(false);

    if (!res.ok) {
      setError(data.error || "Verification failed");
      return;
    }

    setSuccess("Email verified. You can now sign in.");
    setTimeout(() => {
      router.push(`/login?verified=true&email=${encodeURIComponent(email)}`);
    }, 900);
  }

  async function handleResend() {
    setError("");
    setSuccess("");
    setResending(true);

    const res = await fetch("/api/email-verification/resend", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });

    const data = await res.json();
    setResending(false);

    if (res.status === 429) {
      // Server told us exactly how long to wait — use that value
      const waitSecs = data.waitForSeconds ?? 60;
      setResendCooldown(waitSecs);
      setError(`Please wait ${waitSecs} seconds before requesting a new code.`);
      return;
    }

    if (!res.ok || data.deliveryFailed) {
      setError(data.error || "Failed to resend code");
      if (data.previewCode) {
        setPreviewCode(data.previewCode);
      }
      return;
    }

    setSuccess(data.message || "Verification code sent");
    setDeliveryWarning("");
    // Sync with backend cooldown (60s) — use server value if available
    setResendCooldown(data.waitForSeconds ?? 60);
    if (data.previewCode) {
      setPreviewCode(data.previewCode);
    }
  }

  return (
    <AuthShell title="Verify your email" description="Enter the 6-digit code we sent to your email.">
      {(error || success) && <AuthAlert tone={error ? "error" : "success"}>{error || success}</AuthAlert>}
      {deliveryWarning && <AuthAlert tone="warning">{deliveryWarning}</AuthAlert>}
      {previewCode && (
        <AuthAlert tone="warning">
          Dev preview code: <span className="font-bold tracking-[0.2em]">{previewCode}</span>
        </AuthAlert>
      )}

      <form onSubmit={handleVerify} className="space-y-4">
        <div>
          <label htmlFor="email" className={authLabel}>Email address</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
            className={authInput}
            placeholder="you@example.com"
          />
        </div>

        <div>
          <label htmlFor="code" className={authLabel}>Verification code</label>
          <input
            id="code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            required
            className={`${authInput} text-center font-mono text-lg tracking-[0.4em]`}
            placeholder="000000"
          />
        </div>

        <button type="submit" disabled={loading} className={authButton}>
          {loading ? "Verifying…" : "Verify email"}
        </button>
      </form>

      <div className="mt-4 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={handleResend}
          disabled={!email || resending || resendCooldown > 0}
          className="text-sm font-semibold text-primary hover:underline disabled:opacity-50"
        >
          {resending ? "Sending…" : resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend code"}
        </button>

        <Link href="/login" className="text-sm text-muted transition hover:text-foreground">
          Back to sign in
        </Link>
      </div>
    </AuthShell>
  );
}
