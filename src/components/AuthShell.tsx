"use client";

import { InputHTMLAttributes, ReactNode, useState } from "react";
import BrandLogo from "@/components/BrandLogo";
import { HERO_PHOTO } from "@/components/dashboard/primitives";
import Link from "next/link";
import { PRIVACY_CONTACT_EMAIL } from "@/lib/legal";

export const authLabel = "mb-1.5 block text-sm font-medium text-foreground";
export const authInput =
  "w-full rounded-lg border border-border bg-white px-3.5 py-2.5 text-sm text-foreground transition placeholder:text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25";
export const authButton =
  "w-full rounded-lg bg-primary py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-50";

export default function AuthShell({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-white">
      <aside className="relative hidden w-[52%] flex-col justify-between overflow-hidden bg-ink p-12 text-white lg:flex">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={HERO_PHOTO} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover object-center" />
        <div className="absolute inset-0 bg-gradient-to-r from-ink/95 via-ink/80 to-ink/55" />
        <BrandLogo inverted className="relative" />
        <div className="relative max-w-sm">
          <p className="text-3xl font-bold leading-tight tracking-tight">Online quizzes built for Filipino classrooms.</p>
          <ul className="mt-6 space-y-2.5 text-sm text-white/70">
            <li>Join with a 6-character code or QR</li>
            <li>Follow progress live and grade automatically</li>
            <li><span className="text-amber-200">Premium Mode</span> for important exams</li>
          </ul>
        </div>
        <p className="relative text-xs text-white/60">
          &copy; {new Date().getFullYear()} QuizPH<br />
          Operated by Linang QuizPH Information Technology Services
        </p>
      </aside>

      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-[400px]">
          <div className="mb-8 flex justify-center lg:hidden">
            <BrandLogo />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">{title}</h1>
          {description && <p className="mt-1.5 text-sm text-muted">{description}</p>}
          <div className="mt-6">{children}</div>
          <div className="mt-8 border-t border-border pt-4 text-center text-xs leading-5 text-muted">
            <nav className="flex justify-center gap-4" aria-label="Legal and privacy links">
              <Link href="/privacy" className="font-medium hover:text-primary hover:underline">Privacy Policy</Link>
              <Link href="/terms" className="font-medium hover:text-primary hover:underline">Terms of Service</Link>
            </nav>
            <p className="mt-2">
              Privacy contact:{" "}
              <a href={`mailto:${PRIVACY_CONTACT_EMAIL}`} className="text-primary hover:underline">
                {PRIVACY_CONTACT_EMAIL}
              </a>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}

const ALERT_TONE = {
  error: "border-danger/25 bg-danger/5 text-danger",
  success: "border-success/25 bg-success/5 text-success",
  warning: "border-warning/30 bg-warning/10 text-warning",
};

export function AuthAlert({ tone, children }: { tone: keyof typeof ALERT_TONE; children: ReactNode }) {
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`mb-4 rounded-lg border px-3.5 py-2.5 text-sm ${ALERT_TONE[tone]}`}>
      {children}
    </div>
  );
}

export function PasswordInput(props: InputHTMLAttributes<HTMLInputElement>) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input {...props} type={visible ? "text" : "password"} className={`${authInput} pr-16`} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-xs font-medium text-muted transition hover:text-foreground"
        aria-label={visible ? "Hide password" : "Show password"}
      >
        {visible ? "Hide" : "Show"}
      </button>
    </div>
  );
}
