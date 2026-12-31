import Link from "next/link";
import BrandLogo from "@/components/BrandLogo";
import { PREMIUM_RATES_CENTAVOS } from "@/lib/premium-session-pricing";
import { FREE_MONTHLY_CREDIT_CENTAVOS } from "@/lib/teacher-credit";

const peso = (centavos: number) => `₱${(centavos / 100).toLocaleString("en-PH", { minimumFractionDigits: 2 })}`;

const SAMPLE_ROWS = [
  { name: "J. Dela Cruz", answered: 7, score: 6, note: null },
  { name: "M. Santos", answered: 10, score: 9, note: null },
  { name: "P. Reyes", answered: 4, score: 3, note: "Tab switch" },
  { name: "A. Villalobos", answered: 6, score: 5, note: null },
];

function MonitorPreview() {
  return (
    <figure>
      <div className="overflow-hidden rounded-xl border border-border bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <p className="text-sm font-semibold text-foreground">Science Quiz · Live monitor</p>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-success">
            <span className="h-1.5 w-1.5 rounded-full bg-success" />
            In session
          </span>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted">
              <th className="px-4 py-2 font-medium">Student</th>
              <th className="px-2 py-2 font-medium">Answered</th>
              <th className="px-4 py-2 text-right font-medium">Score</th>
            </tr>
          </thead>
          <tbody>
            {SAMPLE_ROWS.map((row) => (
              <tr key={row.name} className="border-b border-border/60 last:border-0">
                <td className="px-4 py-3 text-foreground">
                  {row.name}
                  {row.note && (
                    <span className="ml-2 whitespace-nowrap rounded-md bg-warning/10 px-1.5 py-0.5 text-[11px] font-medium text-warning">{row.note}</span>
                  )}
                </td>
                <td className="px-2 py-3">
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 w-16 rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${row.answered * 10}%` }} />
                    </div>
                    <span className="text-xs tabular-nums text-muted">{row.answered}/10</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-right font-semibold tabular-nums text-foreground">{row.score}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <figcaption className="mt-2 text-center text-xs text-muted">Illustration with sample data</figcaption>
    </figure>
  );
}

const FEATURES = [
  {
    title: "Quiz builder",
    desc: "Multiple choice, true/false, short answer and math questions, with per-quiz or per-question timers and optional shuffling.",
  },
  {
    title: "Join by code or QR",
    desc: "Students enter a 6-character code or scan a QR code from their browser. Nothing to install from an app store.",
  },
  {
    title: "Live monitoring",
    desc: "Follow each student's progress, scores and leaderboard position while the quiz is running.",
  },
  {
    title: "Automatic grading",
    desc: "Answers are checked for you, including math answers with an allowed tolerance.",
  },
  {
    title: "Premium Mode",
    desc: "Requires fullscreen and records fullscreen exits, tab switches and copy-paste attempts for the teacher to review.",
  },
  {
    title: "Student review",
    desc: "After the quiz, students can see which answers were right or wrong and what the correct answer was.",
  },
];

const STEPS = [
  { title: "Create a quiz", desc: "Add your questions, set a timer and choose whether to turn on Premium Mode." },
  { title: "Share the code", desc: "Start a session and show the join code or QR code to your class." },
  { title: "Watch it live", desc: "Track progress as students answer, then review the results when you end the session." },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-white text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <BrandLogo />
          <nav className="flex items-center gap-1 sm:gap-2">
            <a href="#features" className="hidden rounded-lg px-3 py-2 text-sm text-muted transition hover:text-foreground sm:block">Features</a>
            <a href="#pricing" className="hidden rounded-lg px-3 py-2 text-sm text-muted transition hover:text-foreground sm:block">Pricing</a>
            <Link href="/login" className="rounded-lg px-3 py-2 text-sm font-medium text-foreground transition hover:bg-surface">Sign in</Link>
            <Link href="/register" className="rounded-lg bg-primary px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-primary-dark">Sign up</Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="bg-surface">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:py-20">
            <div>
              <h1 className="text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl">
                Online quizzes built for Filipino classrooms
              </h1>
              <p className="mt-5 max-w-lg text-lg leading-relaxed text-muted">
                Create a quiz, share a code, and follow your class live. QuizPH grades the answers so you can focus on teaching.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link href="/register" className="inline-flex items-center justify-center rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-dark">
                  Create free account
                </Link>
                <a href="#demo" className="inline-flex items-center justify-center rounded-lg border border-border bg-white px-6 py-3 text-sm font-semibold text-foreground transition hover:bg-surface">
                  Watch the demo
                </a>
              </div>
              <p className="mt-4 text-sm text-muted">Basic quizzes are free. No credit card required.</p>
            </div>
            <MonitorPreview />
          </div>
        </section>

        <section id="features" className="scroll-mt-16 px-4 py-16 sm:px-6 lg:py-20">
          <div className="mx-auto max-w-6xl">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">What you can do with QuizPH</h2>
            <div className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map(({ title, desc }) => (
                <div key={title} className="border-t border-border pt-4">
                  <h3 className="font-semibold">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="demo" className="scroll-mt-16 border-y border-border bg-surface px-4 py-16 sm:px-6 lg:py-20">
          <div className="mx-auto max-w-4xl">
            <h2 className="text-center text-2xl font-bold tracking-tight sm:text-3xl">See it in action</h2>
            <video
              className="mt-8 aspect-video w-full rounded-xl border border-border bg-slate-900 shadow-lg"
              src="/quizph-promo.mp4"
              poster="/quizph-promo-thumb.png"
              controls
              playsInline
              preload="none"
            />
          </div>
        </section>

        <section className="px-4 py-16 sm:px-6 lg:py-20">
          <div className="mx-auto max-w-6xl">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">How it works</h2>
            <ol className="mt-10 grid gap-8 md:grid-cols-3">
              {STEPS.map(({ title, desc }, index) => (
                <li key={title}>
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-sm font-semibold text-primary">{index + 1}</span>
                  <h3 className="mt-4 font-semibold">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{desc}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="pricing" className="scroll-mt-16 border-t border-border bg-surface px-4 py-16 sm:px-6 lg:py-20">
          <div className="mx-auto max-w-4xl">
            <h2 className="text-center text-2xl font-bold tracking-tight sm:text-3xl">Simple pricing</h2>
            <div className="mt-10 grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-border bg-white p-6">
                <h3 className="font-semibold">Basic</h3>
                <p className="mt-3 text-3xl font-bold">Free</p>
                <p className="mt-3 text-sm leading-relaxed text-muted">
                  Quiz builder, join codes, live monitoring, automatic grading and results.
                </p>
              </div>
              <div className="premium-panel rounded-xl border bg-white p-6">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-semibold">Premium Mode</h3>
                  <span className="premium-badge">Premium</span>
                </div>
                <p className="mt-3 text-3xl font-bold">Pay per session</p>
                <p className="mt-3 text-sm leading-relaxed text-muted">
                  {peso(PREMIUM_RATES_CENTAVOS.baseSession)} per session, plus {peso(PREMIUM_RATES_CENTAVOS.participant)} per student,
                  ₱{PREMIUM_RATES_CENTAVOS.studentQuestionHundredths / 10000} per student-question and {peso(PREMIUM_RATES_CENTAVOS.sessionMinute)} per minute, paid with QuizPH credits.
                </p>
                <p className="mt-4 rounded-lg border border-amber-200 bg-white/70 px-3 py-2 text-sm font-medium text-amber-800">
                  Teachers with a verified email and university get {peso(FREE_MONTHLY_CREDIT_CENTAVOS)} in free credits every month.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="bg-ink px-4 py-16 text-center text-white sm:px-6">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Ready for your next quiz?</h2>
          <Link href="/register" className="mt-6 inline-flex items-center justify-center rounded-lg bg-[#fff] px-6 py-3 text-sm font-semibold text-[#0B1A2C] transition hover:bg-[#EEF2F7]">
            Create free account
          </Link>
        </section>
      </main>

      <footer className="border-t border-border px-4 py-8 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 sm:flex-row">
          <BrandLogo />
          <div className="flex flex-col items-center gap-2 text-sm sm:items-end">
            <nav className="flex gap-4 text-muted">
              <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
              <Link href="/terms" className="hover:text-foreground">Terms</Link>
            </nav>
            <p className="text-muted">&copy; {new Date().getFullYear()} QuizPH. Made in the Philippines.</p>
            <p className="text-xs text-muted">Operated by Linang QuizPH Information Technology Services</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
