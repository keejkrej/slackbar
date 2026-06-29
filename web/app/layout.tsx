import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "slackbar — your AI coding colleagues",
  description:
    "A Workplace-style feed where you @-mention the eve coding agent to do real work, async. Built on Vercel eve.",
};

export default function RootLayout({ children }: { readonly children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
