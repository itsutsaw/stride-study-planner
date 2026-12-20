import type { Metadata } from "next";
import "./globals.css";
import "./student.css";
import "./analytics.css";
import "./upgrade.css";

export const metadata: Metadata = {
  title: "Stride — Study Planner",
  description: "Plan your study week, prepare for exams and interviews, and track progress by subject.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
