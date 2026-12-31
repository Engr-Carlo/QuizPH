import type { ReactNode } from "react";
import Link from "next/link";
import BrandLogo from "@/components/BrandLogo";
import { FREE_MONTHLY_CREDIT_CENTAVOS } from "@/lib/teacher-credit";
import { HERO_PHOTO } from "@/components/dashboard/primitives";

const peso = (centavos: number) => `₱${(centavos / 100).toLocaleString("en-PH", { minimumFractionDigits: 2 })}`;

const FEATURES = [
  {
    title: "Quiz builder",
    desc: "Multiple choice, true/false, short answer and math questions, with per-quiz or per-question timers and optional shuffling.",
    icon: "builder",
  },
  {
    title: "Join by code or QR",
    desc: "Students enter a 6-character code or scan a QR code from their browser. Nothing to install from an app store.",
    icon: "join",
  },
  {
    title: "Live monitoring",
    desc: "Follow each student's progress, scores and leaderboard position while the quiz is running.",
    icon: "monitor",
  },
  {
    title: "Automatic grading",
    desc: "Answers are checked for you, including math answers with an allowed tolerance.",
    icon: "grade",
  },
  {
    title: "Premium Mode",
    desc: "Requires fullscreen and records fullscreen exits, tab switches and copy-paste attempts for the teacher to review.",
    icon: "security",
  },
  {
    title: "Student review",
    desc: "After the quiz, students can see which answers were right or wrong and what the correct answer was.",
    icon: "review",
  },
];

function FeatureIcon({ type }: { type: string }) {
  const paths: Record<string, ReactNode> = {
    builder: (
      <>
        <path d="M4 5h16v14H4z" />
        <path d="M8 9h8M8 13h5" />
      </>
    ),
    join: (
      <>
        <rect x="3" y="3" width="5" height="5" rx="1" />
        <rect x="16" y="3" width="5" height="5" rx="1" />
        <rect x="3" y="16" width="5" height="5" rx="1" />
        <path d="M12 3v6M8 12h8M12 12v9M16 12v3h5" />
      </>
    ),
    monitor: (
      <>
        <rect x="3" y="4" width="18" height="13" rx="2" />
        <path d="M8 21h8M12 17v4M7 12l3-3 3 2 4-5" />
      </>
    ),
    grade: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M8 12l2.5 2.5L16.5 8" />
      </>
    ),
    security: (
      <>
        <path d="M12 3l8 3v5c0 5-3.4 8.7-8 10-4.6-1.3-8-5-8-10V6z" />
        <path d="M9 12l2 2 4-4" />
      </>
    ),
    review: (
      <>
        <path d="M4 5h16v14H4zM8 9h8M8 13h8M8 17h5" />
      </>
    ),
  };

  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[type]}
    </svg>
  );
}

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
        <div className="mx-auto flex h-20 max-w-6xl items-center justify-between px-4 sm:h-24 sm:px-6">
          <BrandLogo />
          <nav className="flex items-center gap-1 sm:gap-2">
            <a href="#features" className="hidden rounded-lg px-3 py-2 text-sm font-medium text-primary transition hover:bg-primary/5 md:block">Solutions</a>
            <a href="#how-it-works" className="hidden rounded-lg px-3 py-2 text-sm font-medium text-primary transition hover:bg-primary/5 lg:block">How it works</a>
            <a href="#pricing" className="hidden rounded-lg px-3 py-2 text-sm font-medium text-primary transition hover:bg-primary/5 md:block">Pricing</a>
            <Link href="/login" className="rounded-lg px-3 py-2 text-sm font-medium text-foreground transition hover:bg-surface">Sign in</Link>
            <Link href="/register" className="rounded-lg bg-primary px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-dark">Get started</Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="relative isolate min-h-[560px] overflow-hidden bg-ink lg:min-h-[620px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={HERO_PHOTO}
            alt="Students participating in a Filipino classroom"
            className="absolute inset-0 h-full w-full object-cover object-[58%_center]"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-ink/95 via-ink/78 to-ink/18" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink/45 via-transparent to-transparent" />
          <div className="relative mx-auto flex min-h-[560px] max-w-6xl items-center px-4 py-16 sm:px-6 lg:min-h-[620px] lg:py-20">
            <div className="max-w-[680px] text-white">
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-white/75">For Filipino classrooms</p>
              <h1 className="mt-5 text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl lg:text-[4.25rem]">
                Better quizzes.<br />Focused learning.
              </h1>
              <p className="mt-6 max-w-xl text-base leading-7 text-white/88 sm:text-lg">
                Create assessments, share a code or QR, and monitor every student live—without complicated setup.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link href="/register" className="inline-flex items-center justify-center rounded-lg bg-primary px-6 py-3.5 text-sm font-bold text-white shadow-lg transition hover:bg-primary-dark">
                  Create a free account
                </Link>
                <a href="#demo" className="inline-flex items-center justify-center rounded-lg border border-white/55 bg-white/10 px-6 py-3.5 text-sm font-bold text-white backdrop-blur-sm transition hover:bg-white/20">
                  Watch the demo
                </a>
              </div>
              <p className="mt-5 text-sm font-medium text-white/70">Basic quizzes are free. No credit card required.</p>
            </div>
          </div>
        </section>

        <section id="features" className="scroll-mt-16 px-4 py-16 sm:px-6 lg:py-20">
          <div className="mx-auto max-w-6xl">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Our classroom solutions</p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Everything you need to run a quiz</h2>
              <p className="mt-3 text-sm leading-6 text-muted">
                Simple tools for teachers, clear participation for students, and better information for every assessment.
              </p>
            </div>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map(({ title, desc, icon }) => (
                <div
                  key={title}
                  className="group rounded-xl border border-border bg-white p-6 transition duration-300 hover:-translate-y-1 hover:border-primary/35 hover:shadow-[0_16px_40px_-20px_rgba(31,75,153,0.35)]"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary transition group-hover:bg-primary group-hover:text-white">
                    <FeatureIcon type={icon} />
                  </div>
                  <h3 className="mt-5 text-lg font-bold">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted">{desc}</p>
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

        <section id="how-it-works" className="scroll-mt-16 bg-primary px-4 py-16 text-white sm:px-6 lg:py-20">
          <div className="mx-auto max-w-6xl">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/70">Start in minutes</p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">How QuizPH works</h2>
              <p className="mt-3 text-sm leading-6 text-white/75">
                No app download is required for students. Open QuizPH in a browser and start teaching.
              </p>
            </div>
            <ol className="mt-10 grid gap-4 md:grid-cols-3">
              {STEPS.map(({ title, desc }, index) => (
                <li key={title} className="rounded-xl border border-white/20 bg-white/10 p-6 backdrop-blur-sm">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-sm font-bold text-primary">{index + 1}</span>
                  <h3 className="mt-5 text-lg font-bold">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-white/75">{desc}</p>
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

        <section className="bg-primary px-4 py-16 text-center text-white sm:px-6">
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
