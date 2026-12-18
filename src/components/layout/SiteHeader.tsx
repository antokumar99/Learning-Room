"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useOwner } from "@/lib/progress-store";
import { ThemeToggle } from "./ThemeToggle";

const LINKS = [
  { href: "/subjects", label: "Subjects" },
  { href: "/progress", label: "Progress" },
];
const ACCOUNT = { href: "/account", label: "Account" };
const SIGN_IN = { href: "/sign-in", label: "Sign in" };

export function SiteHeader() {
  const path = usePathname();
  const signedIn = useOwner() !== null;
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 px-4 sm:gap-x-6 py-2 sm:px-6">
        <Link href="/" className="mr-auto py-2 font-bold sm:text-lg">
          CSE Learning Room
        </Link>
        <nav aria-label="Main" className="flex gap-5 max-sm:order-last max-sm:w-full">
          {[...LINKS, signedIn ? ACCOUNT : SIGN_IN].map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              aria-current={path.startsWith(href) ? "page" : undefined}
              className="border-b-4 border-transparent py-2 font-semibold hover:border-line aria-[current]:border-marker"
            >
              {label}
            </Link>
          ))}
        </nav>
        <ThemeToggle />
      </div>
    </header>
  );
}
