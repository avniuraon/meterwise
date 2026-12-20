
import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Meterwise | LLM Cost Optimizer",
  description:
    "Optimize your LLM API spending with intelligent model routing, prompt caching, and batch processing.",
  keywords: [
    "LLM",
    "AI cost optimization",
    "API cost calculator",
    "model routing",
    "prompt caching",
  ],
};

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#09090b] text-white antialiased">
        {children}
      </body>
    </html>
  );
}
