import Link from "next/link";
import { ReactNode } from "react";
import BrandLogo from "@/components/BrandLogo";

export default function LegalPage({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-surface text-foreground">
      <header className="border-b border-border bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <BrandLogo />
          <Link href="/register" className="rounded-lg bg-primary px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-primary-dark">
            Create account
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="rounded-xl border border-border bg-white p-6 shadow-sm sm:p-10">
          <div className="mb-6 rounded-lg border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-warning">
            Draft for legal and business review before publication. This notice should be removed only after the final operator details are confirmed.
          </div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">{eyebrow}</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
          <p className="mt-3 text-sm leading-6 text-muted">{description}</p>
          <p className="mt-2 text-xs text-muted">Draft date: December 31, 2026</p>
          <div className="mt-10 space-y-8 text-sm leading-7 text-muted [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-foreground [&_h3]:mb-1 [&_h3]:font-semibold [&_h3]:text-foreground [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_a]:font-medium [&_a]:text-primary [&_a]:underline">
            {children}
          </div>
        </div>
      </main>

      <footer className="border-t border-border bg-white px-4 py-8 sm:px-6">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 sm:flex-row">
          <BrandLogo />
          <nav className="flex gap-4 text-sm text-muted">
            <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
            <Link href="/terms" className="hover:text-foreground">Terms</Link>
          </nav>
          <p className="text-xs text-muted">Operated by Linang QuizPH Information Technology Services</p>
        </div>
      </footer>
    </div>
  );
}
