"use client";

import { useMemo, useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { PageHeader } from "@/components/dashboard/primitives";

const FAQ_ITEMS = [
  {
    section: "Students",
    question: "How do I join a quiz?",
    answer: "Tap Join a Quiz, enter the 6-character code from your teacher, then wait on the lobby screen. If your teacher shares a QR code, you can scan it with your phone camera instead.",
  },
  {
    section: "Students",
    question: "Can I go back to a previous question?",
    answer: "Yes, if your teacher allows question skipping. Use Previous or select a question from the question list. Your current answer is saved before you move.",
  },
  {
    section: "Students",
    question: "What happens when my connection drops?",
    answer: "Reopen QuizPH and join the same session with your account. Your saved answer and question position can be restored, but the timer continues from its original schedule.",
  },
  {
    section: "Students",
    question: "Does switching away from the quiz automatically disqualify me?",
    answer: "No. Premium Mode records selected browser events for the teacher to review. It does not prove misconduct or automatically change a grade.",
  },
  {
    section: "Students",
    question: "Where can I see my score?",
    answer: "Your score appears after submission. A finished session is also listed in your student dashboard and can be reviewed from there.",
  },
  {
    section: "Teachers",
    question: "Which question types does QuizPH support?",
    answer: "Multiple choice, true/false, short answer and math questions. You can use timers, random question sets, randomized order and automatic grading.",
  },
  {
    section: "Teachers",
    question: "What is Premium Mode?",
    answer: "Premium Mode is the optional paid classroom monitoring feature. It requires fullscreen and records fullscreen exits, tab or window switches and copy-paste actions during an active quiz.",
  },
  {
    section: "Teachers",
    question: "Are basic quizzes still free?",
    answer: "Yes. Building quizzes, joining by code or QR, automatic grading, live progress and normal results remain available without Premium Mode credits.",
  },
  {
    section: "Teachers",
    question: "How do Premium Mode credits work?",
    answer: "Verified teachers receive monthly free credit, subject to eligibility and the free-credit cap. A Premium Mode session reserves an estimate before it starts and settles to actual usage afterward.",
  },
  {
    section: "Accounts & payments",
    question: "Are Individual and Institutional plans available now?",
    answer: "Not yet. QuizPH currently uses the free-credit model. The planned Individual plan is ₱100 per month, while Institutional pricing will cover an entire authorized college or institution and will be quoted separately.",
  },
  {
    section: "Accounts & payments",
    question: "What does unlimited use mean?",
    answer: "Unlimited means normal teaching and academic use without a fixed classroom quiz count. Automated traffic, bots, reselling, unauthorized shared access, and unusually high-volume usage that affects reliability may be reviewed under the fair-use policy.",
  },
  {
    section: "Teachers",
    question: "Can I start without Premium Mode if I do not have enough credit?",
    answer: "Yes. QuizPH asks before the session starts. You can keep the quiz in basic mode and continue without Premium Mode monitoring.",
  },
  {
    section: "Teachers",
    question: "Can I pause or restart a quiz timer?",
    answer: "No. A running timer is tied to the server schedule so students cannot gain time by closing or refreshing the page.",
  },
  {
    section: "Accounts & payments",
    question: "Why do I need to verify my email?",
    answer: "Email verification protects your account and is required before eligible teachers can receive monthly credit.",
  },
  {
    section: "Accounts & payments",
    question: "Why is online credit purchase shown as coming soon?",
    answer: "Credit purchases remain unavailable until QuizPH completes payment-provider activation. Your existing free monthly credit can still be used.",
  },
  {
    section: "Accounts & payments",
    question: "Does QuizPH store my card or GCash details?",
    answer: "No. Payment details are handled by the payment provider. QuizPH stores the transaction reference, amount, status and credit movement needed for your wallet history.",
  },
  {
    section: "Support",
    question: "How do I report a problem?",
    answer: "Open Report Bug in the sidebar. Add a short subject and description, and attach a screenshot if helpful. The support conversation keeps your replies and the QuizPH team response together.",
  },
  {
    section: "Support",
    question: "Can I request help with my data or privacy?",
    answer: "Yes. Submit a support report and clearly label it as a privacy request. QuizPH may verify your identity before changing or deleting account information.",
  },
];

export default function FaqPage() {
  const [query, setQuery] = useState("");
  const [activeSection, setActiveSection] = useState("All");
  const sections = ["All", ...new Set(FAQ_ITEMS.map((item) => item.section))];
  const items = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return FAQ_ITEMS.filter((item) =>
      (activeSection === "All" || item.section === activeSection) &&
      (!needle || `${item.section} ${item.question} ${item.answer}`.toLowerCase().includes(needle))
    );
  }, [activeSection, query]);

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-4xl space-y-6 pb-12">
        <PageHeader
          title="Frequently Asked Questions"
          description="Quick answers for students, teachers, accounts and payments."
        />

        <div className="rounded-xl border border-border bg-white p-4 shadow-sm">
          <label htmlFor="faq-search" className="sr-only">Search FAQ</label>
          <input
            id="faq-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search for a question..."
            className="w-full rounded-lg border border-border bg-surface px-4 py-3 text-sm text-foreground placeholder:text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            {sections.map((section) => (
              <button
                key={section}
                type="button"
                onClick={() => setActiveSection(section)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  activeSection === section
                    ? "bg-primary text-white"
                    : "border border-border bg-white text-muted hover:border-primary/40 hover:text-primary"
                }`}
              >
                {section}
              </button>
            ))}
          </div>
        </div>

        {items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-white p-10 text-center text-sm text-muted">
            No questions matched your search.
          </div>
        ) : (
          <div className="space-y-2">
            {items.map((item) => (
              <details key={item.question} className="group overflow-hidden rounded-xl border border-border bg-white shadow-sm">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">{item.section}</p>
                    <h2 className="mt-1 text-sm font-semibold text-foreground sm:text-base">{item.question}</h2>
                  </div>
                  <span className="text-lg text-muted transition group-open:rotate-45" aria-hidden="true">+</span>
                </summary>
                <p className="border-t border-border/70 px-5 py-4 text-sm leading-6 text-muted">{item.answer}</p>
              </details>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
