import Link from "next/link";
import BrandLogo from "@/components/BrandLogo";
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

const PRICING_FEATURES = [
  { feature: "Quiz builder and question bank", free: "✓", individual: "✓", institutional: "✓" },
  { feature: "Join codes, QR joining and automatic grading", free: "✓", individual: "✓", institutional: "✓" },
  { feature: "Live progress monitoring and results", free: "✓", individual: "✓", institutional: "✓" },
  { feature: "Randomized questions and answer choices", free: "✓", individual: "✓", institutional: "✓" },
  { feature: "Premium Mode monitoring", free: "Uses credits", individual: "Unlimited", institutional: "Unlimited" },
  { feature: "Monthly Premium Mode credits", free: "₱100", individual: "Not needed", institutional: "Not needed" },
  { feature: "Coverage", free: "1 teacher", individual: "1 teacher", institutional: "Entire college" },
  { feature: "Student accounts", free: "Free", individual: "Free", institutional: "Free" },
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
          <div className="mx-auto max-w-6xl">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Made for Filipino classrooms</p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Simple plans that grow with your classroom</h2>
              <p className="mt-3 text-sm leading-6 text-muted">
                Start for free, move to unlimited Premium Mode as an individual teacher, or bring QuizPH to an entire college.
              </p>
            </div>
            <div className="mt-10 grid gap-4 lg:grid-cols-3">
              <div className="rounded-xl border border-border bg-white p-6">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-semibold">Free</h3>
                  <span className="rounded-full bg-success/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-success">Available</span>
                </div>
                <p className="mt-3 text-3xl font-bold">₱0<span className="text-sm font-medium text-muted">/month</span></p>
                <p className="mt-3 text-sm leading-6 text-muted">
                  Create and run standard quizzes, plus {peso(FREE_MONTHLY_CREDIT_CENTAVOS)} in free monthly credits for eligible verified teachers.
                </p>
                <p className="mt-4 text-xs font-medium text-foreground">
                  Best for trying QuizPH or running occasional quizzes.
                </p>
              </div>
              <div className="premium-panel rounded-xl border p-6">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-semibold">Individual</h3>
                  <span className="premium-badge">Coming soon</span>
                </div>
                <p className="mt-3 text-3xl font-bold">₱100<span className="text-sm font-medium text-muted">/month</span></p>
                <p className="mt-3 text-sm leading-6 text-muted">
                  Unlimited normal Premium Mode usage for one teacher. No per-session, student, question, or credit charges.
                </p>
                <p className="mt-4 text-xs font-medium text-foreground">
                  Best for teachers who regularly run monitored quizzes and major assessments.
                </p>
              </div>
              <div className="rounded-xl border border-primary/25 bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-semibold">Institutional</h3>
                  <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-primary">Planned</span>
                </div>
                <p className="mt-3 text-3xl font-bold">Custom pricing</p>
                <p className="mt-3 text-sm leading-6 text-muted">
                  One plan for an entire college or institution, with unlimited normal Premium Mode use for authorized teachers.
                </p>
                <p className="mt-4 text-xs font-medium text-foreground">
                  Best for colleges, universities, departments, and training institutions.
                </p>
              </div>
            </div>

            <div className="mt-8 overflow-hidden rounded-xl border border-border bg-white">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-border bg-white">
                      <th className="px-5 py-4 font-semibold text-foreground">Compare features</th>
                      <th className="px-5 py-4 text-center font-semibold text-foreground">Free</th>
                      <th className="px-5 py-4 text-center font-semibold text-primary">Individual</th>
                      <th className="px-5 py-4 text-center font-semibold text-primary">Institutional</th>
                    </tr>
                  </thead>
                  <tbody>
                    {PRICING_FEATURES.map((row) => (
                      <tr key={row.feature} className="border-b border-border/70 last:border-0">
                        <th scope="row" className="px-5 py-3.5 font-medium text-foreground">{row.feature}</th>
                        <td className="px-5 py-3.5 text-center text-muted">{row.free}</td>
                        <td className="px-5 py-3.5 text-center text-muted">{row.individual}</td>
                        <td className="px-5 py-3.5 text-center text-muted">{row.institutional}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mt-5 rounded-xl border border-border bg-white px-5 py-4">
              <p className="text-sm font-semibold text-foreground">Unlimited with fair-use protection</p>
              <p className="mt-1 text-xs leading-5 text-muted">
                Unlimited plans are for normal teaching and academic use. QuizPH may review or restrict automated activity,
                reselling, bot traffic, shared access outside the authorized institution, and unusually high-volume usage
                that affects platform reliability.
              </p>
            </div>
            <p className="mt-4 text-center text-xs text-muted">
              Free credits are available today. Individual and Institutional subscriptions are planned pricing and are not yet billed.
            </p>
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
