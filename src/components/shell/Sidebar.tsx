"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Moon, PanelLeftClose, PanelLeftOpen, Search, Sun } from "lucide-react";
import { parts, partColor } from "@/content/curriculum";
import { announceCourseAnchor, partHref } from "@/lib/course-anchor";
import { cn } from "@/lib/ui";
import { useProgress } from "../providers/ProgressProvider";
import { useSettings } from "../providers/SettingsProvider";
import { CommandKey } from "../ui/Badge";
import { ProgressRing } from "../ui/Progress";
import { Mark, Wordmark } from "./Logo";
import { PRIMARY_NAV, SECONDARY_NAV, type NavItem } from "./navigation";

export function Sidebar({ onSearch }: { onSearch: () => void }) {
  const pathname = usePathname();
  const { settings, update, resolvedTheme } = useSettings();
  const { partDone, completed, total } = useProgress();
  const rail = settings.appearance.sidebar === "rail";

  return (
    <aside
      aria-label="Primary navigation"
      className={cn(
        "app-sidebar sticky top-0 z-30 hidden h-dvh shrink-0 flex-col border-r border-line bg-panel md:flex",
        rail ? "w-[var(--sidebar-rail-width)]" : "w-[var(--sidebar-width)]",
      )}
    >
      <div className={cn("flex h-[var(--topbar-h)] items-center gap-2 px-3", rail && "justify-center px-0")}>
        <Link href="/" className="flex min-w-0 items-center gap-2.5 no-underline" aria-label="Inference home">
          <Mark className="size-8" />
          {!rail ? <Wordmark className="truncate text-[19px]" /> : null}
        </Link>
        {!rail ? (
          <button type="button" className="ml-auto grid size-7 place-items-center rounded-[var(--radius-sm)] text-muted-strong hover:bg-hover hover:text-ink"
            onClick={() => update("appearance", { sidebar: "rail" })} aria-label="Collapse sidebar"><PanelLeftClose size={15} /></button>
        ) : null}
      </div>

      <div className={cn("px-3 pt-1 pb-3", rail && "px-2")}>
        <button type="button" onClick={onSearch} title="Search lessons"
          className={cn("flex h-9 w-full items-center gap-2 rounded-[var(--radius)] border border-line bg-card px-3 text-[13px] text-muted shadow-sm transition-colors hover:border-line-strong hover:text-ink",
            rail && "mx-auto size-9 justify-center rounded-full px-0")}>
          <Search size={14} className="shrink-0" />
          {!rail ? (<><span className="flex-1 text-left">Search…</span><CommandKey command="palette.open" /></>) : null}
        </button>
      </div>

      <nav className="flex flex-col gap-0.5 px-2" aria-label="Sections">
        {PRIMARY_NAV.map((item) => <SidebarLink key={item.id} item={item} active={item.match(pathname)} rail={rail} />)}
      </nav>

      {!rail ? (
        <div className="mt-6 min-h-0 flex-1 overflow-y-auto px-4 pb-3">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.09em] text-muted-strong">Parts</p>
          <div className="flex flex-col gap-0.5">
            {parts.map((p) => {
              const d = partDone(p.id);
              const active = p.lessons.some((l) => pathname.startsWith(`/lesson/${l.slug}/`));
              return (
                <Link key={p.id} href={partHref(p.id)} onClick={() => announceCourseAnchor(partHref(p.id))}
                  className={cn("-mx-2 flex items-center gap-2.5 rounded-[var(--radius-sm)] px-2 py-1.5 text-[13px] no-underline transition-colors hover:bg-hover", active ? "bg-hover text-ink" : "text-ink-soft")}>
                  <ProgressRing value={d.percent} size={18} stroke={2.5} color={partColor(p)} label={`${p.title} ${d.percent}%`} />
                  <span className="flex-1 truncate"><span className="mr-1.5 text-muted">{p.id}</span>{p.title}</span>
                  <span className="tabular text-[11.5px] text-muted">{d.percent}%</span>
                </Link>
              );
            })}
          </div>
          <p className="mt-4 text-[11.5px] text-muted tabular">{completed} of {total} chapters read</p>
        </div>
      ) : <div className="flex-1" />}

      <div className="mt-auto flex flex-col gap-0.5 border-t border-line px-2 py-2">
        {SECONDARY_NAV.map((item) => <SidebarLink key={item.id} item={item} active={item.match(pathname)} rail={rail} />)}
        <div className={cn("flex items-center gap-1", rail ? "flex-col" : "px-1 pt-1")}>
          <button type="button" onClick={() => update("appearance", { theme: resolvedTheme === "dark" ? "light" : "dark" })}
            className="grid size-8 place-items-center rounded-[var(--radius-sm)] text-muted hover:bg-hover hover:text-ink"
            aria-label={resolvedTheme === "dark" ? "Switch to light theme" : "Switch to dark theme"}>
            {resolvedTheme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
          </button>
          {rail ? (
            <button type="button" className="grid size-8 place-items-center rounded-[var(--radius-sm)] text-muted hover:bg-hover hover:text-ink"
              onClick={() => update("appearance", { sidebar: "expanded" })} aria-label="Expand sidebar"><PanelLeftOpen size={15} /></button>
          ) : null}
        </div>
      </div>
    </aside>
  );
}

function SidebarLink({ item, active, rail }: { item: NavItem; active: boolean; rail: boolean }) {
  const Icon = item.icon;
  return (
    <Link href={item.href} aria-current={active ? "page" : undefined} aria-label={rail ? item.label : undefined} title={rail ? item.label : undefined}
      className={cn("group relative flex h-9 items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 text-[13.5px] font-medium no-underline transition-colors",
        rail && "justify-center px-0",
        active ? "bg-card text-ink shadow-sm ring-1 ring-line" : "text-ink-soft hover:bg-hover hover:text-ink")}>
      <Icon size={17} strokeWidth={active ? 2.1 : 1.8} className={cn("shrink-0", active ? "text-accent-ink" : "text-muted")} />
      {!rail ? <span className="flex-1 truncate">{item.label}</span> : null}
    </Link>
  );
}
