"use client";

import { Suspense, useState, useRef, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import DashboardLayout from "@/components/DashboardLayout";

const SECURE_MODE_RULES = [
  "The quiz runs in fullscreen.",
  "Leaving fullscreen, switching tabs, or copying and pasting is recorded.",
  "Your teacher can see these records while you take the quiz.",
];

function JoinQuizPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [chars, setChars] = useState(Array(6).fill(""));
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [pendingUrl, setPendingUrl] = useState<string | null>(null);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  const code = chars.join("");

  async function joinWithCode(nextCode: string) {
    if (nextCode.length < 6) return;
    setError("");
    setLoading(true);

    const res = await fetch("/api/sessions/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: nextCode }),
    });

    const data = await res.json();
    setLoading(false);

    if (!res.ok) {
      setError(
        data.alreadyCompleted
          ? "You already completed this quiz. Your score is available on your dashboard."
          : data.error || "Failed to join quiz"
      );
      return;
    }

    const url = `/student/quiz/${data.session.id}?participantId=${data.participant.id}`;
    // Premium Mode is only decided when the teacher starts, so a waiting quiz shows the notice if it's configured.
    const secureMode = data.session.status === "WAITING"
      ? data.session.quiz?.antiCheatEnabled
      : data.session.premiumAntiCheatEnabled;
    if (secureMode) setPendingUrl(url);
    else router.push(url);
  }

  useEffect(() => {
    const qrCode = searchParams.get("code") || searchParams.get("sessionCode");
    if (!qrCode) return;

    const normalized = qrCode.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    if (!normalized) return;

    setChars(Array.from({ length: 6 }, (_, idx) => normalized[idx] ?? ""));

    const timer = window.setTimeout(() => {
      void joinWithCode(normalized);
    }, 250);

    return () => window.clearTimeout(timer);
  }, [searchParams]);

  function handleChar(idx: number, val: string) {
    const c = val.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(-1);
    const next = [...chars];
    next[idx] = c;
    setChars(next);
    if (c && idx < 5) inputs.current[idx + 1]?.focus();
  }

  function handleKeyDown(idx: number, e: React.KeyboardEvent) {
    if (e.key === "Backspace" && !chars[idx] && idx > 0) {
      inputs.current[idx - 1]?.focus();
    }
  }

  function handlePaste(e: React.ClipboardEvent) {
    const text = e.clipboardData.getData("text").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    const next = Array(6).fill("");
    text.split("").forEach((c, i) => { next[i] = c; });
    setChars(next);
    inputs.current[Math.min(text.length, 5)]?.focus();
    e.preventDefault();
  }

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    await joinWithCode(code);
  }

  return (
    <DashboardLayout>
      {pendingUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 px-4">
          <div role="dialog" aria-modal="true" aria-labelledby="secure-mode-title" className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <h2 id="secure-mode-title" className="text-lg font-bold text-foreground">This quiz uses Premium Mode</h2>
              <span className="premium-badge">Premium</span>
            </div>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-foreground">
              {SECURE_MODE_RULES.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setPendingUrl(null)}
                className="rounded-lg border border-border px-4 py-2.5 text-sm font-semibold text-foreground transition hover:bg-surface"
              >
                Go back
              </button>
              <button
                type="button"
                onClick={() => router.push(pendingUrl)}
                className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark"
              >
                I understand, enter quiz
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="mx-auto max-w-md py-4 sm:py-10">
        <form onSubmit={handleJoin} className="rounded-xl border border-border bg-white p-5 shadow-sm sm:p-8">
          <h1 className="text-center text-2xl font-bold tracking-tight text-foreground">Join a quiz</h1>
          <p className="mt-1.5 text-center text-sm text-muted">Enter the 6-character code from your teacher.</p>

          {error && (
            <p role="alert" className="mt-5 rounded-lg border border-danger/25 bg-danger/5 px-3.5 py-2.5 text-sm text-danger">
              {error}
            </p>
          )}

          <div className="my-6 grid grid-cols-6 gap-1.5 sm:gap-2" onPaste={handlePaste}>
            {chars.map((c, i) => (
              <input
                key={i}
                ref={(el) => { inputs.current[i] = el; }}
                type="text"
                inputMode="text"
                autoCapitalize="characters"
                autoComplete="off"
                aria-label={`Code character ${i + 1}`}
                value={c}
                onChange={(e) => handleChar(i, e.target.value)}
                onKeyDown={(e) => handleKeyDown(i, e)}
                maxLength={2}
                className={`h-14 w-full min-w-0 rounded-lg border text-center font-mono text-2xl font-semibold uppercase transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 ${
                  c ? "border-primary bg-primary/10 text-primary" : "border-border bg-white text-foreground"
                }`}
                autoFocus={i === 0}
              />
            ))}
          </div>

          <button
            type="submit"
            disabled={loading || code.length < 6}
            className="w-full rounded-lg bg-primary py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-40"
          >
            {loading ? "Joining…" : "Join quiz"}
          </button>
        </form>
      </div>
    </DashboardLayout>
  );
}

export default function JoinQuizPage() {
  return (
    <Suspense fallback={
      <DashboardLayout>
        <div className="mx-auto max-w-md py-20 text-center text-sm text-muted">Loading join form…</div>
      </DashboardLayout>
    }>
      <JoinQuizPageContent />
    </Suspense>
  );
}
