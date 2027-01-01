import type { ReactNode } from "react";
import Link from "next/link";
import BrandLogo from "@/components/BrandLogo";
import { FREE_MONTHLY_CREDIT_CENTAVOS } from "@/lib/teacher-credit";
import { HERO_PHOTO } from "@/components/dashboard/primitives";

const CAMPUS_PHOTO =
  "https://images.pexels.com/photos/34236707/pexels-photo-34236707.jpeg?auto=compress&cs=tinysrgb&w=1600";
const CAMPUS_DETAIL_PHOTO =
  "https://images.pexels.com/photos/40090251/pexels-photo-40090251.jpeg?auto=compress&cs=tinysrgb&w=1600";

const peso = (centavos: number) =>
  `₱${(centavos / 100).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
  })}`;

const SOLUTIONS = [
  {
    title: "Quiz and exam builder",
    description:
      "Build multiple-choice, true/false, short-answer, and math assessments with flexible timers and question banks.",
    icon: "builder",
  },
  {
    title: "Live classroom monitoring",
    description:
      "Follow participation, progress, answers, and scores while a session is still running.",
    icon: "monitor",
  },
  {
    title: "Premium integrity mode",
    description:
      "Add fullscreen monitoring, app-switch records, copy/paste events, and randomized delivery to important exams.",
    icon: "security",
  },
  {
    title: "Institutional deployment",
    description:
      "A planned college-wide plan for schools that need organized access for multiple authorized teachers.",
    icon: "institution",
  },
];

const WHY_QUIZPH = [
  {
    title: "Built around the classroom",
    description:
      "Teachers keep control of timers, delivery settings, grading, review, and student access.",
  },
  {
    title: "Works from any browser",
    description:
      "Students join with a six-character code or QR. There is nothing to install from an app store.",
  },
  {
    title: "Stronger integrity, fairer oversight",
    description:
      "Premium Mode helps teachers monitor selected events. It supports judgment without automatically accusing students.",
  },
  {
    title: "Simple enough for everyday use",
    description:
      "Create a quiz quickly, start a session, view progress, and review the results from one connected workflow.",
  },
];

const STEPS = [
  {
    title: "Create",
    description:
      "Add questions, select a timer, and choose a Flexible, Balanced, or Maximum Security delivery setup.",
  },
  {
    title: "Share",
    description:
      "Start the session and share the secure join code or classroom QR code with students.",
  },
  {
    title: "Monitor",
    description:
      "Watch answers and progress live, review selected integrity events, and close the session when ready.",
  },
  {
    title: "Review",
    description:
      "Use automatic results, item answers, scores, and student review to close the learning loop.",
  },
];

const PRICING_FEATURES = [
  {
    feature: "Quiz builder and question bank",
    free: "Included",
    individual: "Included",
    institutional: "Included",
  },
  {
    feature: "Automatic grading and student results",
    free: "Included",
    individual: "Included",
    institutional: "Included",
  },
  {
    feature: "Live progress monitoring",
    free: "Included",
    individual: "Included",
    institutional: "Included",
  },
  {
    feature: "Premium Mode monitoring",
    free: "Uses credits",
    individual: "Unlimited normal use",
    institutional: "Unlimited normal use",
  },
  {
    feature: "Randomized delivery presets",
    free: "Included",
    individual: "Included",
    institutional: "Included",
  },
  {
    feature: "Account coverage",
    free: "1 teacher",
    individual: "1 teacher",
    institutional: "Entire institution",
  },
];

function ArrowIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      className={className}
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      className="h-5 w-5 flex-shrink-0 text-primary"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m5 12 4 4L19 6" />
    </svg>
  );
}

function SolutionIcon({ type }: { type: string }) {
  const paths: Record<string, ReactNode> = {
    builder: (
      <>
        <path d="M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
        <path d="M7 8h10M7 12h6M7 16h8" />
      </>
    ),
    monitor: (
      <>
        <rect x="3" y="4" width="18" height="13" rx="2" />
        <path d="M8 21h8M12 17v4M7 12l3-3 3 2 4-5" />
      </>
    ),
    security: (
      <>
        <path d="M12 3l8 3v5c0 5-3.4 8.7-8 10-4.6-1.3-8-5-8-10V6z" />
        <path d="m9 12 2 2 4-4" />
      </>
    ),
    institution: (
      <>
        <path d="m3 9 9-5 9 5M5 10h14M6 20h12M8 10v10M12 10v10M16 10v10" />
        <path d="M4 20h16" />
      </>
    ),
  };

  return (
    <svg
      width="30"
      height="30"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[type]}
    </svg>
  );
}

function SectionHeading({
  eyebrow,
  title,
  description,
  centered = false,
  light = false,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  centered?: boolean;
  light?: boolean;
}) {
  return (
    <div className={centered ? "mx-auto max-w-3xl text-center" : "max-w-3xl"}>
      <p
        className={`text-xs font-bold uppercase tracking-[0.22em] ${
          light ? "text-white/65" : "text-primary"
        }`}
      >
        {eyebrow}
      </p>
      <h2
        className={`mt-3 text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-[2.75rem] ${
          light ? "text-white" : "text-foreground"
        }`}
      >
        {title}
      </h2>
      {description && (
        <p
          className={`mt-4 text-sm leading-7 sm:text-base ${
            light ? "text-white/75" : "text-muted"
          }`}
        >
          {description}
        </p>
      )}
    </div>
  );
}

export default function Home() {
  return (
    <div className="min-h-screen bg-white text-foreground">
      <header className="sticky top-0 z-40 border-b border-border/80 bg-white/95 shadow-sm backdrop-blur">
        <div className="mx-auto flex h-20 max-w-6xl items-center justify-between px-4 sm:h-24 sm:px-6">
          <div className="sm:scale-110 sm:origin-left">
            <BrandLogo />
          </div>
          <nav className="flex items-center gap-1" aria-label="Main navigation">
            <a href="#about" className="hidden px-3 py-2 text-sm font-medium text-foreground transition hover:text-primary lg:block">
              About
            </a>
            <a href="#solutions" className="hidden px-3 py-2 text-sm font-medium text-foreground transition hover:text-primary md:block">
              Solutions
            </a>
            <a href="#why-quizph" className="hidden px-3 py-2 text-sm font-medium text-foreground transition hover:text-primary lg:block">
              Why QuizPH
            </a>
            <a href="#pricing" className="hidden px-3 py-2 text-sm font-medium text-foreground transition hover:text-primary md:block">
              Plans
            </a>
            <Link href="/faq" className="hidden px-3 py-2 text-sm font-medium text-foreground transition hover:text-primary lg:block">
              Resources
            </Link>
            <span className="mx-2 hidden h-5 w-px bg-border sm:block" />
            <Link href="/login" className="px-2.5 py-2 text-sm font-semibold text-foreground transition hover:text-primary sm:px-3">
              Sign in
            </Link>
            <Link href="/register" className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-dark">
              Get started
            </Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="relative isolate min-h-[650px] overflow-hidden bg-ink lg:min-h-[720px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={HERO_PHOTO}
            alt="A student and teacher working together in a classroom"
            className="absolute inset-0 h-full w-full object-cover object-[58%_center]"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-ink/96 via-ink/76 to-ink/20" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink/35 via-transparent to-ink/5" />
          <div className="relative mx-auto flex min-h-[650px] max-w-6xl items-center px-4 py-20 sm:px-6 lg:min-h-[720px]">
            <div className="max-w-[710px] text-white">
              <p className="text-xs font-bold uppercase tracking-[0.24em] text-white/70">
                Online assessment. Classroom integrity.
              </p>
              <h1 className="mt-5 text-[2.7rem] font-bold leading-[1.05] tracking-tight sm:text-6xl lg:text-[4.6rem]">
                Assessments that keep every student engaged.
              </h1>
              <p className="mt-6 max-w-2xl text-base leading-7 text-white/85 sm:text-xl sm:leading-8">
                QuizPH brings quiz creation, live monitoring, automatic grading, and flexible integrity controls into one practical platform for schools and teachers.
              </p>
              <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/register"
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3.5 text-sm font-bold text-white shadow-lg transition hover:bg-primary-dark"
                >
                  Create a free account
                  <ArrowIcon />
                </Link>
                <a
                  href="#solutions"
                  className="inline-flex items-center justify-center rounded-lg border border-white/55 bg-white/10 px-6 py-3.5 text-sm font-bold text-white backdrop-blur-sm transition hover:bg-white/20"
                >
                  Explore our solutions
                </a>
              </div>
            </div>
          </div>
        </section>

        <section className="border-b border-border bg-white">
          <div className="mx-auto grid max-w-6xl divide-y divide-border px-4 sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:px-6">
            {[
              ["01", "Create one connected workflow", "From question bank to final results"],
              ["02", "Join in seconds", "Six-character code or classroom QR"],
              ["03", "Choose the integrity level", "Flexible, Balanced, or Maximum Security"],
            ].map(([number, title, description]) => (
              <div key={number} className="flex items-center gap-4 px-2 py-6 sm:px-7">
                <span className="text-3xl font-bold text-primary/25">{number}</span>
                <div>
                  <p className="text-sm font-bold text-foreground">{title}</p>
                  <p className="mt-1 text-xs text-muted">{description}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section id="solutions" className="scroll-mt-28 bg-white px-4 py-20 sm:px-6 lg:py-28">
          <div className="mx-auto max-w-6xl">
            <SectionHeading
              centered
              eyebrow="Our educational solutions"
              title="One platform for the full assessment process"
              description="QuizPH combines the tools teachers use before, during, and after an assessment so the class stays organized from the first question to the final review."
            />
            <div className="mt-14 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {SOLUTIONS.map((solution, index) => (
                <article
                  key={solution.title}
                  className="group flex min-h-[310px] flex-col border border-border bg-white p-6 transition duration-300 hover:-translate-y-1 hover:border-primary/30 hover:shadow-xl"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-14 w-14 items-center justify-center rounded-xl bg-primary/8 text-primary transition group-hover:bg-primary group-hover:text-white">
                      <SolutionIcon type={solution.icon} />
                    </span>
                    <span className="text-xs font-bold tracking-[0.18em] text-muted/45">
                      0{index + 1}
                    </span>
                  </div>
                  <h3 className="mt-7 text-xl font-bold leading-tight">{solution.title}</h3>
                  <p className="mt-3 text-sm leading-6 text-muted">{solution.description}</p>
                  <a
                    href="#features"
                    className="mt-auto inline-flex items-center gap-2 pt-6 text-xs font-bold uppercase tracking-[0.12em] text-primary"
                  >
                    Learn more
                    <ArrowIcon className="transition group-hover:translate-x-1" />
                  </a>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="about" className="scroll-mt-28 bg-white px-4 py-20 sm:px-6 lg:py-28">
          <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[1fr_0.95fr] lg:gap-20">
            <div className="relative">
              <figure className="overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={CAMPUS_PHOTO}
                  alt="Historic university architecture in Oxford, United Kingdom"
                  className="aspect-[4/3] h-full w-full object-cover"
                />
                <figcaption className="bg-white px-3 py-2 text-[10px] leading-4 text-muted">
                  Oxford campus stock photo by{" "}
                  <a className="underline" href="https://www.pexels.com/photo/historic-gothic-architecture-of-university-campus-34236707/" target="_blank" rel="noreferrer">Fahim Shizan / Pexels</a>.
                  {" "}Not affiliated with QuizPH.
                </figcaption>
              </figure>
              <div className="absolute -bottom-8 -right-3 hidden w-56 bg-primary p-6 text-white shadow-xl sm:block lg:-right-10">
                <p className="text-4xl font-bold">One</p>
                <p className="mt-2 text-sm leading-6 text-white/75">
                  connected platform for the classroom assessment workflow.
                </p>
              </div>
            </div>
            <div className="lg:pb-8">
              <SectionHeading
                eyebrow="Who we are"
                title="Built to make online assessment feel practical"
                description="QuizPH is a Filipino-built assessment platform designed for the real rhythm of teaching: preparing quickly, managing a live class, checking progress, and understanding what happened after submission."
              />
              <div className="mt-8 space-y-5 border-t border-border pt-7">
                <p className="text-sm leading-7 text-muted">
                  Teachers should not need a complex system to run a secure and organized quiz. QuizPH keeps the student experience simple while giving educators the visibility and settings they need.
                </p>
                <p className="text-sm leading-7 text-muted">
                  QuizPH is operated by Linang QuizPH Information Technology Services. The platform is structured to support individual teachers today and institution-wide planning next.
                </p>
              </div>
              <Link
                href="/register"
                className="mt-8 inline-flex items-center gap-2 border-b-2 border-primary pb-1 text-sm font-bold text-primary transition hover:border-primary-dark"
              >
                Start using QuizPH
                <ArrowIcon />
              </Link>
            </div>
          </div>
        </section>

        <section id="features" className="scroll-mt-28 bg-ink px-4 py-20 text-white sm:px-6 lg:py-28">
          <div className="mx-auto grid max-w-6xl gap-14 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
            <div>
              <SectionHeading
                light
                eyebrow="How it works"
                title="A clear process from setup to review"
                description="QuizPH keeps the workflow focused. Each stage is designed to answer one classroom question: What happens next?"
              />
              <a
                href="#demo"
                className="mt-8 inline-flex items-center gap-2 rounded-lg border border-white/35 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/10"
              >
                Watch the product demo
                <ArrowIcon />
              </a>
            </div>
            <ol className="grid gap-px overflow-hidden border border-white/15 bg-white/15 sm:grid-cols-2">
              {STEPS.map((step, index) => (
                <li key={step.title} className="bg-ink p-7 sm:p-8">
                  <span className="text-xs font-bold tracking-[0.2em] text-white/45">
                    STEP 0{index + 1}
                  </span>
                  <h3 className="mt-7 text-2xl font-bold">{step.title}</h3>
                  <p className="mt-3 text-sm leading-6 text-white/65">{step.description}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="demo" className="scroll-mt-28 bg-white px-4 py-20 sm:px-6 lg:py-28">
          <div className="mx-auto max-w-6xl">
            <div className="grid overflow-hidden border border-border bg-white shadow-xl lg:grid-cols-[0.75fr_1.25fr]">
              <div className="flex flex-col justify-center p-8 sm:p-12">
                <p className="text-xs font-bold uppercase tracking-[0.22em] text-primary">Product overview</p>
                <h2 className="mt-4 text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
                  See QuizPH in action
                </h2>
                <p className="mt-5 text-sm leading-7 text-muted">
                  Walk through quiz creation, live participation, automatic grading, monitoring, and student results.
                </p>
                <Link href="/register" className="mt-8 inline-flex items-center gap-2 text-sm font-bold text-primary">
                  Try it with a free account
                  <ArrowIcon />
                </Link>
              </div>
              <video
                className="aspect-video h-full min-h-[320px] w-full bg-ink object-cover"
                src="/quizph-promo.mp4"
                poster="/quizph-promo-thumb.png"
                controls
                playsInline
                preload="none"
              />
            </div>
          </div>
        </section>

        <section id="why-quizph" className="scroll-mt-28 bg-white px-4 py-20 sm:px-6 lg:py-28">
          <div className="mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-2 lg:gap-20">
            <div className="order-2 lg:order-1">
              <SectionHeading
                eyebrow="Why choose QuizPH"
                title="Designed for teaching, not for unnecessary complexity"
                description="The platform gives schools a focused set of assessment tools without asking teachers to change the way they run a class."
              />
              <div className="mt-9 grid gap-6 sm:grid-cols-2">
                {WHY_QUIZPH.map((item) => (
                  <div key={item.title} className="flex items-start gap-3">
                    <CheckIcon />
                    <div>
                      <h3 className="text-sm font-bold text-foreground">{item.title}</h3>
                      <p className="mt-1.5 text-xs leading-5 text-muted">{item.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="order-1 lg:order-2">
              <figure className="relative">
                <div className="absolute -left-5 -top-5 h-28 w-28 bg-primary/10" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={CAMPUS_DETAIL_PHOTO}
                  alt="Historic university building in Oxford, United Kingdom"
                  className="relative aspect-[5/6] w-full object-cover"
                />
                <div className="absolute bottom-0 left-0 max-w-xs bg-white p-6 shadow-xl">
                  <p className="text-sm font-bold text-foreground">A student-friendly experience</p>
                  <p className="mt-2 text-xs leading-5 text-muted">
                    No installation, clear joining, saved progress, and review after submission.
                  </p>
                </div>
                <figcaption className="bg-white px-1 pt-2 text-[10px] leading-4 text-muted">
                  Oxford campus stock photo by{" "}
                  <a className="underline" href="https://www.pexels.com/photo/historic-university-building-in-oxford-40090251/" target="_blank" rel="noreferrer">Ahmet Hilmi Ermiş / Pexels</a>.
                  {" "}Not affiliated with QuizPH.
                </figcaption>
              </figure>
            </div>
          </div>
        </section>

        <section className="border-y border-border bg-white px-4 py-16 sm:px-6">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-primary">For colleges and institutions</p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight">
                Bring QuizPH to an entire college or institution.
              </h2>
              <p className="mt-3 text-sm leading-7 text-muted">
                Institutional coverage is planned for authorized teachers across one school or college, with unlimited normal Premium Mode usage and coordinated deployment.
              </p>
            </div>
            <a
              href="mailto:incentivecardsystem@gmail.com?subject=QuizPH%20Institutional%20Inquiry"
              className="inline-flex flex-shrink-0 items-center gap-2 rounded-lg bg-primary px-6 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-primary-dark"
            >
              Contact our team
              <ArrowIcon />
            </a>
          </div>
        </section>

        <section id="pricing" className="scroll-mt-28 bg-white px-4 py-20 sm:px-6 lg:py-28">
          <div className="mx-auto max-w-6xl">
            <SectionHeading
              centered
              eyebrow="Plans and access"
              title="A practical path from free use to institution-wide access"
              description="The Free tier is available now. Individual and Institutional subscriptions are planned; they are presented here for transparency and planning."
            />
            <div className="mt-14 grid gap-5 lg:grid-cols-3">
              <div className="border border-border bg-white p-7 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-muted">Free</p>
                <p className="mt-4 text-4xl font-bold text-foreground">₱0<span className="text-sm font-medium text-muted"> / month</span></p>
                <p className="mt-4 text-sm leading-6 text-muted">
                  Basic quizzes plus {peso(FREE_MONTHLY_CREDIT_CENTAVOS)} in free monthly Premium Mode credits for eligible verified teachers.
                </p>
                <Link href="/register" className="mt-7 inline-flex w-full items-center justify-center rounded-lg border border-primary px-5 py-3 text-sm font-bold text-primary transition hover:bg-primary/5">
                  Create account
                </Link>
              </div>
              <div className="relative border-2 border-primary bg-primary p-7 text-white shadow-xl">
                <span className="absolute right-5 top-5 rounded-full bg-white/15 px-3 py-1 text-[10px] font-bold uppercase tracking-wide">
                  Planned
                </span>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/65">Individual</p>
                <p className="mt-4 text-4xl font-bold">₱100<span className="text-sm font-medium text-white/65"> / month</span></p>
                <p className="mt-4 text-sm leading-6 text-white/75">
                  Unlimited normal Premium Mode usage for one teacher without per-session or per-student credit charges.
                </p>
                <div className="mt-7 flex min-h-11 items-center justify-center rounded-lg bg-white px-5 py-3 text-sm font-bold text-primary">
                  Coming soon
                </div>
              </div>
              <div className="border border-border bg-white p-7 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-muted">Institutional</p>
                <p className="mt-4 text-3xl font-bold text-foreground sm:text-4xl">Custom pricing</p>
                <p className="mt-4 text-sm leading-6 text-muted">
                  A planned plan for an entire college or institution, covering authorized teachers for coordinated academic use.
                </p>
                <a href="mailto:incentivecardsystem@gmail.com?subject=QuizPH%20Institutional%20Inquiry" className="mt-7 inline-flex w-full items-center justify-center rounded-lg border border-primary px-5 py-3 text-sm font-bold text-primary transition hover:bg-primary/5">
                  Contact us
                </a>
              </div>
            </div>

            <div className="mt-10 overflow-hidden border border-border">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead className="bg-ink text-white">
                    <tr>
                      <th className="px-6 py-4 font-semibold">Compare features</th>
                      <th className="px-6 py-4 text-center font-semibold">Free</th>
                      <th className="px-6 py-4 text-center font-semibold">Individual</th>
                      <th className="px-6 py-4 text-center font-semibold">Institutional</th>
                    </tr>
                  </thead>
                  <tbody>
                    {PRICING_FEATURES.map((row) => (
                      <tr key={row.feature} className="border-b border-border/70 last:border-0">
                        <th scope="row" className="px-6 py-4 font-semibold text-foreground">{row.feature}</th>
                        <td className="px-6 py-4 text-center text-muted">{row.free}</td>
                        <td className="px-6 py-4 text-center text-muted">{row.individual}</td>
                        <td className="px-6 py-4 text-center text-muted">{row.institutional}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <p className="mt-5 text-center text-xs leading-5 text-muted">
              “Unlimited” is intended for normal teaching and academic use. Automated traffic, reselling,
              unauthorized shared access, and unusually high-volume use that affects platform reliability are
              covered by the fair-use policy.
            </p>
          </div>
        </section>

        <section className="relative overflow-hidden bg-primary px-4 py-20 text-white sm:px-6">
          <div className="absolute -right-20 -top-28 h-80 w-80 rounded-full border-[60px] border-white/5" />
          <div className="relative mx-auto flex max-w-6xl flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-white/60">Ready when you are</p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
                Build your next assessment with QuizPH.
              </h2>
              <p className="mt-3 text-sm leading-6 text-white/75">
                Start with the free classroom tools and Premium Mode credits, then plan for your institution as it grows.
              </p>
            </div>
            <Link href="/register" className="inline-flex items-center gap-2 rounded-lg bg-white px-6 py-3.5 text-sm font-bold text-primary shadow-lg transition hover:bg-slate-50">
              Create a free account
              <ArrowIcon />
            </Link>
          </div>
        </section>
      </main>

      <footer className="bg-ink px-4 py-14 text-white sm:px-6">
        <div className="mx-auto grid max-w-6xl gap-10 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div>
            <BrandLogo inverted />
            <p className="mt-5 max-w-sm text-xs leading-6 text-white/55">
              Online assessment tools for teachers, students, and Philippine educational institutions.
            </p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/45">Platform</p>
            <nav className="mt-4 flex flex-col gap-3 text-sm text-white/70">
              <a href="#solutions" className="hover:text-white">Solutions</a>
              <a href="#features" className="hover:text-white">How it works</a>
              <a href="#pricing" className="hover:text-white">Plans</a>
              <a href="#demo" className="hover:text-white">Demo</a>
            </nav>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/45">Resources</p>
            <nav className="mt-4 flex flex-col gap-3 text-sm text-white/70">
              <Link href="/guide" className="hover:text-white">User guide</Link>
              <Link href="/faq" className="hover:text-white">FAQ</Link>
              <Link href="/privacy" className="hover:text-white">Privacy Policy</Link>
              <Link href="/terms" className="hover:text-white">Terms of Service</Link>
            </nav>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/45">Account & contact</p>
            <nav className="mt-4 flex flex-col gap-3 text-sm text-white/70">
              <Link href="/login" className="hover:text-white">Sign in</Link>
              <Link href="/register" className="hover:text-white">Create account</Link>
              <a href="mailto:incentivecardsystem@gmail.com" className="break-all hover:text-white">
                incentivecardsystem@gmail.com
              </a>
            </nav>
          </div>
        </div>
        <div className="mx-auto mt-12 flex max-w-6xl flex-col gap-3 border-t border-white/10 pt-6 text-xs text-white/40 sm:flex-row sm:items-center sm:justify-between">
          <p>&copy; {new Date().getFullYear()} QuizPH. Made in the Philippines.</p>
          <p>Assessment technology for Filipino classrooms.</p>
        </div>
      </footer>
    </div>
  );
}
