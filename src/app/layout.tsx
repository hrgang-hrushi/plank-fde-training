import type { Metadata } from "next";
import { Footer } from "@/components/footer";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "WorkBot", template: "%s | WorkBot" },
  description:
    "WorkBot is an AI work assistant that finishes tasks and reports back.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      {/* Browser extensions such as Grammarly add attributes to <body> before
          React hydrates. This silences that mismatch for <body>'s own
          attributes only; children are still checked. */}
      <body
        className="flex min-h-screen flex-col antialiased"
        suppressHydrationWarning
      >
        <div className="flex-1">{children}</div>
        <Footer />
      </body>
    </html>
  );
}
