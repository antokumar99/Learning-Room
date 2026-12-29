import type { Metadata } from "next";
import { Atkinson_Hyperlegible_Mono, Atkinson_Hyperlegible_Next, STIX_Two_Text } from "next/font/google";
import { AccountSync } from "@/components/account/AccountSync";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { ErrorWatch } from "@/components/reports/ErrorWatch";
import { THEME_SCRIPT } from "@/lib/theme-script";
import "./globals.css";

const sans = Atkinson_Hyperlegible_Next({ subsets: ["latin"], variable: "--font-atkinson" });
/** Made for scientific publishing. Used for headings only. */
const serif = STIX_Two_Text({ subsets: ["latin"], variable: "--font-stix" });
const mono = Atkinson_Hyperlegible_Mono({ subsets: ["latin"], variable: "--font-atkinson-mono" });

export const metadata: Metadata = {
  title: { default: "CSE Learning Room", template: "%s | CSE Learning Room" },
  description: "Learn computer science by running it: step through algorithms, predict what happens, and check your answers.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="light" className={`${sans.variable} ${serif.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-dvh flex-col">
        <a href="#main" className="btn sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-10">
          Skip to content
        </a>
        <SiteHeader />
        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pb-16 pt-8 sm:px-6">
          <ErrorWatch />
          <AccountSync />
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
