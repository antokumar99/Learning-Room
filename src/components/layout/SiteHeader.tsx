"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { useOwner } from "@/lib/progress-store";
import { ThemeToggle } from "./ThemeToggle";

const LINKS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/subjects", label: "Subjects" },
  { href: "/progress", label: "Progress" },
];
const ACCOUNT = { href: "/account", label: "Account" };
const ADMIN = { href: "/admin", label: "Admin" };
const SIGN_IN = { href: "/sign-in", label: "Sign in" };

export function SiteHeader() {
  const path = usePathname();
  const signedIn = useOwner() !== null;
  // Only decides whether to show the link. The server checks the role on every admin page and request.
  const isAdmin = authClient.useSession().data?.user.role === "admin";
  return (
    <header className="site-header print:hidden">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 px-4 sm:gap-x-6 py-2 sm:px-6">
        <Link href="/" className="mr-auto py-2 font-serif text-lg font-bold sm:text-xl">
          CSE Learning Room
        </Link>
        <nav aria-label="Main" className="flex flex-wrap gap-x-4 max-sm:order-last max-sm:w-full sm:gap-x-5">
          {[...LINKS, signedIn ? ACCOUNT : SIGN_IN, ...(signedIn && isAdmin ? [ADMIN] : [])].map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              aria-current={path.startsWith(href) ? "page" : undefined}
              className="border-b-4 border-transparent py-2 font-semibold hover:border-current aria-[current]:border-marker"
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
