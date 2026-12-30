"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="max-w-sm text-center">
        <h1 className="text-2xl font-bold text-foreground">Something went wrong</h1>
        <p className="mt-2 text-sm text-muted">
          Please try again. If you were taking a quiz, your saved answers are kept on this device until they sync.
        </p>
        <div className="mt-6 flex justify-center gap-2">
          <button type="button" onClick={reset} className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-dark">
            Try again
          </button>
          <Link href="/" className="rounded-lg border border-border px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-surface">
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}
