"use client";

import { useEffect, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import AuthShell, { AuthAlert, PasswordInput, authButton, authInput, authLabel } from "@/components/AuthShell";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [showResend, setShowResend] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [previewCode, setPreviewCode] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const emailFromQuery = params.get("email");
    if (emailFromQuery) setEmail(emailFromQuery);

    if (params.get("verified") === "true") {
      setInfo("Email verified successfully. You can sign in now.");
      return;
    }

    if (params.get("registered") === "true") {
      setInfo("Account created. Please verify your email before signing in.");
    }
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");
    setShowResend(false);
    setLoading(true);

    const res = await signIn("credentials", {
      email: email.toLowerCase().trim(),
      password,
      redirect: false,
    });

    setLoading(false);

    if (res?.error) {
      setError("Invalid email or password. Please try again.");
      // Show a passive resend hint — we never confirm whether the email exists.
      setShowResend(true);
      return;
    }

    const sessionRes = await fetch("/api/auth/session");
    const session = await sessionRes.json();
    const role = session?.user?.role;

    if (role === "SUPER_ADMIN") router.push("/admin");
    else if (role === "TEACHER") router.push("/teacher");
    else router.push("/student");
  }

  async function handleResendCode() {
    if (!email) {
      setError("Please enter your email first.");
      return;
    }

    setError("");
    setInfo("");
    setResendLoading(true);

    const res = await fetch("/api/email-verification/resend", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = await res.json();

    setResendLoading(false);

    if (!res.ok) {
      setError(data.error || "Failed to resend verification code.");
      return;
    }

    setInfo(data.message || "Verification code sent.");
    if (data.previewCode) setPreviewCode(data.previewCode);
  }

  return (
    <AuthShell title="Welcome back" description="Sign in to your account to continue.">
      {info && <AuthAlert tone="success">{info}</AuthAlert>}
      {error && <AuthAlert tone="error">{error}</AuthAlert>}
      {previewCode && (
        <AuthAlert tone="warning">
          Dev preview code: <span className="font-bold tracking-[0.2em]">{previewCode}</span>
        </AuthAlert>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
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
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="password" className="text-sm font-medium text-foreground">Password</label>
            <Link href="/forgot-password" className="text-xs font-medium text-primary hover:underline">
              Forgot password?
            </Link>
          </div>
          <PasswordInput
            id="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
            placeholder="••••••••"
          />
        </div>

        <button type="submit" disabled={loading} className={authButton}>
          {loading ? "Signing in…" : "Sign in"}
        </button>

        {showResend && (
          <div className="flex items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={handleResendCode}
              disabled={resendLoading}
              className="text-sm font-semibold text-primary hover:underline disabled:opacity-50"
            >
              {resendLoading ? "Sending…" : "Resend verification email"}
            </button>
            <Link href={`/verify-email?email=${encodeURIComponent(email)}`} className="text-sm text-muted transition hover:text-foreground">
              Verify email
            </Link>
          </div>
        )}
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        Don&apos;t have an account?{" "}
        <Link href="/register" className="font-semibold text-primary hover:underline">
          Create one
        </Link>
      </p>
    </AuthShell>
  );
}
