import Link from "next/link";
import { cn } from "@/lib/utils";

export default function BrandLogo({ inverted, className, href = "/" }: { inverted?: boolean; className?: string; href?: string }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2.5", className)}>
      <span className={cn("flex h-8 w-8 items-center justify-center rounded-lg", inverted ? "bg-white/15" : "bg-primary")}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <polyline points="9 14 11 16 15 12" />
        </svg>
      </span>
      <span className={cn("text-lg font-bold tracking-tight", inverted ? "text-white" : "text-foreground")}>QuizPH</span>
    </Link>
  );
}
