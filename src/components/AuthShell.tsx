"use client";

import { InputHTMLAttributes, ReactNode, useState } from "react";
import BrandLogo from "@/components/BrandLogo";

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
      <aside className="hidden w-[42%] flex-col justify-between bg-ink p-12 text-white lg:flex">
        <BrandLogo inverted />
        <div className="max-w-sm">
          <p className="text-3xl font-bold leading-tight tracking-tight">Online quizzes built for Filipino classrooms.</p>
          <ul className="mt-6 space-y-2.5 text-sm text-white/70">
            <li>Join with a 6-character code or QR</li>
            <li>Follow progress live and grade automatically</li>
            <li>Optional secure mode for important exams</li>
          </ul>
        </div>
        <p className="text-xs text-white/50">&copy; {new Date().getFullYear()} QuizPH</p>
      </aside>

      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-[400px]">
          <div className="mb-8 flex justify-center lg:hidden">
            <BrandLogo />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">{title}</h1>
          {description && <p className="mt-1.5 text-sm text-muted">{description}</p>}
          <div className="mt-6">{children}</div>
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
