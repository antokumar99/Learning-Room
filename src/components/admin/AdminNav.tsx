"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/accounts", label: "Accounts" },
  { href: "/admin/assignments", label: "Assignments" },
  { href: "/admin/announcements", label: "Announcements" },
  { href: "/admin/questions", label: "Questions" },
  { href: "/admin/reports", label: "Reports" },
  { href: "/admin/log", label: "Admin log" },
];

export function AdminNav() {
  const path = usePathname();
  return (
    <nav aria-label="Administration" className="lg:sticky lg:top-6 lg:self-start">
      <p className="mb-2 font-bold max-lg:sr-only">Administration</p>
      <ul className="flex flex-wrap gap-x-1 border-line max-lg:border-b max-lg:pb-3 lg:flex-col">
        {LINKS.map(({ href, label }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={(href === "/admin" ? path === href : path.startsWith(href)) ? "page" : undefined}
              className="block rounded-md px-3 py-2 font-semibold text-muted hover:text-ink aria-[current]:bg-marker aria-[current]:text-marker-ink"
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
