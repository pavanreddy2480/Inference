"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type PropsWithChildren } from "react";
import { ArrowUp } from "lucide-react";
import { cn } from "@/lib/ui";
import { KeybindingProvider, useCommand } from "../keys/KeybindingProvider";
import { FocusModeProvider, useFocusMode } from "../providers/FocusModeProvider";
import { PracticeProvider } from "../providers/PracticeProvider";
import { ProgressProvider, useProgress } from "../providers/ProgressProvider";
import { SettingsProvider, useSettings } from "../providers/SettingsProvider";
import { CommandPalette } from "./CommandPalette";
import { MobileTabs } from "./MobileTabs";
import { isReaderPath } from "./navigation";
import { ShortcutsOverlay } from "./ShortcutsOverlay";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { TopBarSlotProvider } from "./TopBarSlot";

export function AppShell({ children }: PropsWithChildren) {
  return (
    <SettingsProvider>
      <ProgressProvider>
       <PracticeProvider>
         <FocusModeProvider>
           <KeybindingProvider>
             <TopBarSlotProvider>
               <Layout>{children}</Layout>
             </TopBarSlotProvider>
           </KeybindingProvider>
         </FocusModeProvider>
       </PracticeProvider>
      </ProgressProvider>
    </SettingsProvider>
  );
}

function Layout({ children }: PropsWithChildren) {
  const pathname = usePathname();
  const router = useRouter();
  const { settings, update, resolvedTheme } = useSettings();
  const { next } = useProgress();
  const focus = useFocusMode();
  const [palette, setPalette] = useState<{ open: boolean; query?: string }>({ open: false });
  const [helpOpen, setHelpOpen] = useState(false);

  const reader = isReaderPath(pathname);
  const focusOn = (reader || /^\/practice\/[^/]+/.test(pathname)) && focus.focusMode;

  useEffect(() => {
    document.documentElement.dataset.readerFocus = focusOn ? "true" : "false";
  }, [focusOn]);

  useEffect(() => {
    if (!focusOn) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("dialog[open], div[role=dialog]")) focus.setFocusMode(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [focus, focusOn]);

  useCommand("palette.open", () => setPalette((c) => ({ open: !c.open })));
  useCommand("search.page", () => setPalette({ open: true, query: "/" }), reader);
  useCommand("shortcuts.help", () => setHelpOpen(true));
  useCommand("theme.toggle", () => update("appearance", { theme: resolvedTheme === "dark" ? "light" : "dark" }));
  useCommand("sidebar.toggle", () => update("appearance", { sidebar: settings.appearance.sidebar === "rail" ? "expanded" : "rail" }));
  useCommand("focus.toggle", () => focus.setFocusMode((c) => !c), reader);
  useCommand("nav.continue", () => { if (next) router.push(`/lesson/${next.lesson}/${next.chapter}/`); }, Boolean(next));

  return (
    <div className="flex min-h-dvh overflow-x-clip bg-bg text-ink">
      <a href="#main" className="sr-only z-50 rounded bg-ink px-3 py-2 text-bg focus:not-sr-only focus:fixed focus:top-2 focus:left-2">Skip to content</a>
      {focusOn ? null : <Sidebar onSearch={() => setPalette({ open: true })} />}
      <div className="flex min-w-0 flex-1 flex-col">
        {focusOn ? null : <TopBar onSearch={() => setPalette({ open: true })} onHelp={() => setHelpOpen(true)} />}
        <main id="main" key={pathname}
          className={cn("app-main page-enter min-w-0 flex-1 px-4 pt-6 pb-28 sm:px-8 sm:pt-8 md:pb-16 lg:px-12", focusOn && "app-main--focus")}>
          {children}
        </main>
      </div>
      {focusOn ? <FocusExit onExit={() => focus.setFocusMode(false)} /> : <MobileTabs />}
      <ScrollToTop faint={focusOn} />
      <CommandPalette open={palette.open} initialQuery={palette.query} onOpenChange={(open) => setPalette({ open })} onHelp={() => setHelpOpen(true)} />
      <ShortcutsOverlay open={helpOpen} onOpenChange={setHelpOpen} />
    </div>
  );
}

function FocusExit({ onExit }: { onExit: () => void }) {
  return (
    <button type="button" onClick={onExit} title="Leave focus reading (Esc)"
      className="focus-outline fixed top-4 right-4 z-40 flex items-center gap-1.5 rounded-full border border-line bg-[color-mix(in_srgb,var(--card)_85%,transparent)] px-3 py-1.5 text-[12px] font-medium text-muted opacity-40 shadow-sm backdrop-blur-md transition-opacity hover:opacity-100 hover:text-ink focus-visible:opacity-100">
      Exit focus <span className="rounded bg-hover px-1 py-0.5 text-[10px] leading-none">Esc</span>
    </button>
  );
}

function ScrollToTop({ faint }: { faint?: boolean }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 640);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <button type="button" aria-label="Scroll to top" title="Scroll to top" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      className={cn(
        "fixed right-5 bottom-20 z-30 grid size-10 place-items-center rounded-full border border-line bg-card text-muted shadow-md transition-[opacity,transform] duration-200 hover:text-ink md:bottom-6",
        visible ? (faint ? "bottom-6 opacity-30 hover:opacity-100 focus-visible:opacity-100" : "opacity-100") : "pointer-events-none translate-y-2 opacity-0",
      )}>
      <ArrowUp size={16} />
    </button>
  );
}
