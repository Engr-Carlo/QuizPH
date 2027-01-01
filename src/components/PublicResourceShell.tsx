import Link from "next/link";
import type { ReactNode } from "react";
import BrandLogo from "@/components/BrandLogo";

export default function PublicResourceShell({
  children,
  eyebrow = "QuizPH resources",
  title,
  description,
}: {
  children: ReactNode;
  eyebrow?: string;
  title: string;
  description: string;
}) {
  return (
    <div className="min-h-screen bg-white text-foreground">
      <header className="border-b border-border bg-white">
        <div className="mx-auto flex h-20 max-w-6xl items-center justify-between px-4 sm:px-6">
          <BrandLogo />
          <nav className="flex items-center gap-2" aria-label="Public navigation">
            <Link href="/guide" className="hidden px-3 py-2 text-sm font-medium text-muted hover:text-primary sm:block">
              User guide
            </Link>
            <Link href="/faq" className="hidden px-3 py-2 text-sm font-medium text-muted hover:text-primary sm:block">
              FAQ
            </Link>
            <Link href="/login" className="px-3 py-2 text-sm font-semibold text-foreground hover:text-primary">
              Sign in
            </Link>
            <Link href="/register" className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-dark">
              Create account
            </Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="border-b border-border bg-white px-4 py-12 sm:px-6 sm:py-16">
          <div className="mx-auto max-w-4xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">{eyebrow}</p>
            <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-muted sm:text-base">{description}</p>
          </div>
        </section>
        <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">{children}</div>
      </main>

      <footer className="border-t border-border bg-white px-4 py-8 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
          <BrandLogo />
          <nav className="flex flex-wrap gap-4">
            <Link href="/privacy" className="hover:text-primary">Privacy</Link>
            <Link href="/terms" className="hover:text-primary">Terms</Link>
            <Link href="/" className="hover:text-primary">Back to home</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
