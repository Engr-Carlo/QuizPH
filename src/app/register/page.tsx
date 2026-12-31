"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import UniversitySelector from "@/components/UniversitySelector";
import AuthShell, { AuthAlert, PasswordInput, authButton, authInput, authLabel } from "@/components/AuthShell";
import { PRIVACY_CONTACT_EMAIL } from "@/lib/legal";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [universities, setUniversities] = useState<string[]>([]);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState<"STUDENT" | "TEACHER">("STUDENT");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (role === "TEACHER" && universities.length === 0) {
      setError("At least one university is required for teacher accounts.");
      return;
    }
    setLoading(true);

    const res = await fetch("/api/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        email,
        password,
        role,
        university: universities[0] ?? "",
        universities,
        acceptedTerms,
        acceptedPrivacy,
      }),
    });

    const data = await res.json();
    setLoading(false);

    if (data.requiresVerification) {
      const target = new URLSearchParams({
        email,
        registered: "true",
      });
      if (data.previewCode) {
        target.set("previewCode", data.previewCode);
      }
      if (data.deliveryFailed) {
        target.set("deliveryFailed", "true");
      }
      router.push(`/verify-email?${target.toString()}`);
      return;
    }

    if (!res.ok) {
      setError(data.error || "Registration failed");
      return;
    }

    const target = new URLSearchParams({
      email,
      registered: "true",
    });
    if (data.previewCode) {
      target.set("previewCode", data.previewCode);
    }

    router.push(`/verify-email?${target.toString()}`);
  }

  return (
    <AuthShell title="Create your account" description="Free to sign up. No credit card required.">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <AuthAlert tone="error">{error}</AuthAlert>}

        <fieldset>
          <legend className={authLabel}>I am a</legend>
          <div className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-surface p-1">
            {(["STUDENT", "TEACHER"] as const).map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={role === r}
                onClick={() => setRole(r)}
                className={`rounded-md py-2 text-sm font-semibold transition ${
                  role === r ? "bg-white text-primary shadow-sm" : "text-muted hover:text-foreground"
                }`}
              >
                {r === "STUDENT" ? "Student" : "Teacher"}
              </button>
            ))}
          </div>
        </fieldset>

        <div>
          <label htmlFor="name" className={authLabel}>Full name</label>
          <input
            id="name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            autoComplete="name"
            className={authInput}
            placeholder="Juan dela Cruz"
          />
        </div>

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

        <UniversitySelector
          value={universities}
          onChange={setUniversities}
          required={role === "TEACHER"}
          label={role === "TEACHER" ? "University" : "University (optional)"}
          placeholder="Search or add your university"
        />

        <div>
          <label htmlFor="password" className={authLabel}>Password</label>
          <PasswordInput
            id="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="At least 8 characters"
          />
          <p className="mt-1.5 text-xs text-muted">At least 8 characters, with 1 letter and 1 number.</p>
        </div>

        <div>
          <label htmlFor="confirmPassword" className={authLabel}>Confirm password</label>
          <PasswordInput
            id="confirmPassword"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            autoComplete="new-password"
            placeholder="Re-enter your password"
          />
          {confirmPassword && password !== confirmPassword && (
            <p className="mt-1.5 text-xs text-danger">Passwords do not match yet.</p>
          )}
        </div>

        <div className="space-y-3 rounded-lg border border-border bg-surface p-3.5">
          <label className="flex cursor-pointer items-start gap-3 text-xs leading-5 text-muted">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(event) => setAcceptedTerms(event.target.checked)}
              required
              className="mt-0.5 h-4 w-4 flex-shrink-0 accent-primary"
            />
            <span>
              I have read and agree to the{" "}
              <Link href="/terms" target="_blank" rel="noreferrer" className="font-medium text-primary hover:underline">
                Terms of Service
              </Link>.
            </span>
          </label>
          <label className="flex cursor-pointer items-start gap-3 text-xs leading-5 text-muted">
            <input
              type="checkbox"
              checked={acceptedPrivacy}
              onChange={(event) => setAcceptedPrivacy(event.target.checked)}
              required
              className="mt-0.5 h-4 w-4 flex-shrink-0 accent-primary"
            />
            <span>
              I have read and agree to the{" "}
              <Link href="/privacy" target="_blank" rel="noreferrer" className="font-medium text-primary hover:underline">
                Privacy Policy
              </Link>
              . {role === "STUDENT" && "I confirm that I have my parent, guardian, or school's permission to use QuizPH."}
            </span>
          </label>
          <p className="border-t border-border pt-2.5 text-[11px] leading-4 text-muted">
            Privacy questions:{" "}
            <a href={`mailto:${PRIVACY_CONTACT_EMAIL}`} className="font-medium text-primary hover:underline">
              {PRIVACY_CONTACT_EMAIL}
            </a>
          </p>
        </div>

        <button type="submit" disabled={loading || !acceptedTerms || !acceptedPrivacy} className={authButton}>
          {loading ? "Creating account…" : "Create account"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
