import Link from "next/link";
import PublicResourceShell from "@/components/PublicResourceShell";

const GUIDES = [
  {
    number: "01",
    title: "Create your account",
    description: "Choose Student or Teacher, verify your email, and review the Privacy Policy and Terms of Service.",
  },
  {
    number: "02",
    title: "Build a quiz",
    description: "Add multiple-choice, true/false, short-answer, or math questions. Set the timer and choose which questions appear.",
  },
  {
    number: "03",
    title: "Choose delivery and integrity",
    description: "Use Flexible for practice, Balanced for routine assessment, or Maximum Security for high-stakes exams.",
  },
  {
    number: "04",
    title: "Start a session",
    description: "Create a session from the quiz page and share the six-character code or QR code with your class.",
  },
  {
    number: "05",
    title: "Monitor and review",
    description: "Follow progress live, then review automatic grades, student answers, and any recorded Premium Mode events.",
  },
];

export default function GuidePage() {
  return (
    <PublicResourceShell
      eyebrow="User guide"
      title="How to use QuizPH"
      description="A simple public guide for teachers and students, from account creation to final quiz review."
    >
      <div className="grid gap-4">
        {GUIDES.map((guide) => (
          <section key={guide.number} className="flex gap-5 border border-border bg-white p-6">
            <span className="text-3xl font-bold text-primary/25">{guide.number}</span>
            <div>
              <h2 className="text-lg font-bold text-foreground">{guide.title}</h2>
              <p className="mt-2 text-sm leading-6 text-muted">{guide.description}</p>
            </div>
          </section>
        ))}
      </div>
      <div className="mt-8 flex flex-col gap-3 border border-border bg-white p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-semibold text-foreground">Need a quick answer?</p>
          <p className="mt-1 text-sm text-muted">Browse questions for students, teachers, credits, and privacy.</p>
        </div>
        <Link href="/faq" className="inline-flex items-center justify-center rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-white hover:bg-primary-dark">
          Open FAQ
        </Link>
      </div>
    </PublicResourceShell>
  );
}
