"use client";

import { useState } from "react";
import Link from "next/link";
import AuthShell, { AuthAlert, authButton, authInput, authLabel } from "@/components/AuthShell";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);

    const res = await fetch("/api/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.toLowerCase().trim() }),
    });
    const data = await res.json();
    setLoading(false);

    if (!res.ok) {
      setError(data.error || "Something went wrong. Please try again.");
      return;
    }

    setMessage(data.message || "Check your email for a reset link.");
  }

  return (
    <AuthShell title="Reset your password" description="Enter your account email and we'll send you a reset link.">
      <form onSubmit={handleSubmit} className="space-y-4">
        {message && (
          <AuthAlert tone="success">
            {message}
            <span className="mt-1 block text-xs opacity-80">The link expires in 15 minutes.</span>
          </AuthAlert>
        )}
        {error && <AuthAlert tone="error">{error}</AuthAlert>}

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

        <button type="submit" disabled={loading} className={authButton}>
          {loading ? "Sending…" : "Send reset link"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        Remember your password?{" "}
        <Link href="/login" className="font-semibold text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
