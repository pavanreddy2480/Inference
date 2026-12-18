import type { Metadata, Viewport } from "next";
import "@fontsource-variable/geist";
import "@fontsource-variable/newsreader";
import "@fontsource-variable/newsreader/wght-italic.css";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/source-serif-4";
import "@fontsource-variable/literata";
import "@fontsource-variable/atkinson-hyperlegible-next";
import "./globals.css";
import { AppShell } from "@/components/shell/AppShell";
import { SETTINGS_INIT_SCRIPT } from "@/lib/settings";

/** Pondr's pattern: the browser runs the theme script from the server HTML; React's own
 * render marks it text/plain, so React does not warn about a <script> in a component. */
function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

export const metadata: Metadata = {
  title: { default: "Inference", template: "%s · Inference" },
  description: "A calm, visual course on AI inference: models, systems and hardware, with diagrams and animations.",
};
export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f6f1e7" }, { media: "(prefers-color-scheme: dark)", color: "#1b1916" }] };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning className="h-full antialiased">
      <head><InlineScript html={SETTINGS_INIT_SCRIPT} /></head>
      <body className="min-h-full"><AppShell>{children}</AppShell></body>
    </html>
  );
}
