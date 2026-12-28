import type { Metadata } from "next";
import { Gloock, Manrope } from "next/font/google";
import { cookies } from "next/headers";
import Sidebar from "@/components/Sidebar";
import TopBar from "@/components/TopBar";
import { cn } from "@/lib/utils";
import "./globals.css";

const body = Manrope({ subsets: ["latin", "latin-ext"], variable: "--font-sans" });
const figures = Gloock({ subsets: ["latin"], weight: "400", variable: "--font-figures" });

export const metadata: Metadata = { title: { default: "Today | Otla admin", template: "%s | Otla admin" }, robots: { index: false } };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Kept in a cookie so the page arrives in the right colours, without a flash.
  const dark = (await cookies()).get("theme")?.value === "dark";
  return (
    <html lang="en-IN" className={cn("font-sans", body.variable, figures.variable, dark && "dark")}>
      <body className="antialiased">
        <a href="#main" className="sr-only z-50 rounded-lg bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to content</a>
        <div className="mx-auto flex max-w-[1600px] gap-4 p-3">
          <aside className="sticky top-3 hidden h-[calc(100dvh-1.5rem)] w-56 shrink-0 rounded-2xl bg-sidebar lg:block"><Sidebar dark={dark} /></aside>
          <div className="min-w-0 flex-1">
            <TopBar dark={dark} />
            <main id="main">{children}</main>
          </div>
        </div>
      </body>
    </html>
  );
}
