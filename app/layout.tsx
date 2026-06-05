import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Script-Locked Sales Coach",
  description:
    "A cold-call coach that walks a live transcript through a locked script as a deterministic state machine — no drift, no repeated cues.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="border-b border-edge/70 bg-ink/80 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
            <Link href="/" className="flex items-center gap-2 font-semibold">
              <span className="grid h-7 w-7 place-items-center rounded-md bg-sky-500 text-sm font-bold text-white">
                SC
              </span>
              <span>Script-Locked Sales Coach</span>
            </Link>
            <nav className="flex items-center gap-1 text-sm">
              <Link href="/" className="btn">
                Console
              </Link>
              <Link href="/script" className="btn">
                Script
              </Link>
              <Link href="/settings" className="btn">
                Settings
              </Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
      </body>
    </html>
  );
}
