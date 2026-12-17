"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState, type PropsWithChildren } from "react";
import { ArrowUp } from "lucide-react";
import { cn } from "@/lib/ui";
import { ProgressProvider } from "../providers/ProgressProvider";
import { SettingsProvider, useSettings } from "../providers/SettingsProvider";
import { CommandPalette } from "./CommandPalette";
import { MobileTabs } from "./MobileTabs";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";

export function AppShell({ children }: PropsWithChildren) {
  return (
    <SettingsProvider>
      <ProgressProvider>
        <Layout>{children}</Layout>
      </ProgressProvider>
    </SettingsProvider>
  );
}

function Layout({ children }: PropsWithChildren) {
  const pathname = usePathname();
  const { update, resolvedTheme } = useSettings();
  const [palette, setPalette] = useState(false);
  const [top, setTop] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "k") { e.preventDefault(); setPalette((o) => !o); }
      else if (mod && e.shiftKey && e.key.toLowerCase() === "l") { e.preventDefault(); update({ theme: resolvedTheme === "dark" ? "light" : "dark" }); }
      else if (e.key === "/" && !/input|textarea|select/i.test((e.target as HTMLElement)?.tagName ?? "")) { e.preventDefault(); setPalette(true); }
    };
    const onScroll = () => setTop(window.scrollY > 640);
    window.addEventListener("keydown", onKey); window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("scroll", onScroll); };
  }, [update, resolvedTheme]);

  return (
    <div className="flex min-h-dvh overflow-x-clip bg-bg text-ink">
      <a href="#main" className="sr-only z-50 rounded bg-ink px-3 py-2 text-bg focus:not-sr-only focus:fixed focus:top-2 focus:left-2">Skip to content</a>
      <Sidebar onSearch={() => setPalette(true)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar onSearch={() => setPalette(true)} />
        <main id="main" key={pathname} className="page-enter min-w-0 flex-1 px-4 pt-6 pb-28 sm:px-8 sm:pt-8 md:pb-16 lg:px-12">{children}</main>
      </div>
      <MobileTabs />
      <button type="button" aria-label="Scroll to top" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        className={cn("fixed right-5 bottom-20 z-30 grid size-10 place-items-center rounded-full border border-line bg-card text-muted shadow-md transition-[opacity,transform] hover:text-ink md:bottom-6",
          top ? "opacity-100" : "pointer-events-none translate-y-2 opacity-0")}><ArrowUp size={16} /></button>
      <CommandPalette open={palette} onOpenChange={setPalette} />
    </div>
  );
}
