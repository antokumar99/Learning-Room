import type { Metadata } from "next";
import { Atkinson_Hyperlegible_Mono, Atkinson_Hyperlegible_Next } from "next/font/google";
import { AccountSync } from "@/components/account/AccountSync";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { THEME_SCRIPT } from "@/lib/theme-script";
import "./globals.css";

const sans = Atkinson_Hyperlegible_Next({ subsets: ["latin"], variable: "--font-atkinson" });
const mono = Atkinson_Hyperlegible_Mono({ subsets: ["latin"], variable: "--font-atkinson-mono" });

export const metadata: Metadata = {
  title: { default: "CSE Learning Room", template: "%s | CSE Learning Room" },
  description: "Learn computer science by running it: step through algorithms, predict what happens, and check your answers.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="light" className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <a href="#main" className="btn sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-10">
          Skip to content
        </a>
        <SiteHeader />
        <main id="main" className="mx-auto w-full max-w-6xl px-4 pb-16 pt-8 sm:px-6">
          <AccountSync />
          {children}
        </main>
      </body>
    </html>
  );
}
