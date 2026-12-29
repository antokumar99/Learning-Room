import Link from "next/link";
import { ReportProblem } from "@/components/reports/ReportProblem";

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-surface print:hidden">
      <div className="mx-auto flex max-w-6xl flex-wrap items-baseline justify-between gap-x-8 gap-y-3 px-4 py-6 text-sm sm:px-6">
        <p className="max-w-prose text-muted">
          Every simulation runs the real algorithm, and every answer is marked by fixed rules, so the same work always gets the same result.
        </p>
        <nav aria-label="Footer" className="flex gap-5">
          <Link href="/subjects" className="link">
            Course catalogue
          </Link>
          <Link href="/account" className="link">
            Your account
          </Link>
        </nav>
        <div className="w-full">
          <ReportProblem />
        </div>
      </div>
    </footer>
  );
}
