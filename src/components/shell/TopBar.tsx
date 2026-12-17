"use client";
import { usePathname } from "next/navigation";
import { Moon, Search, Sun } from "lucide-react";
import { cn } from "@/lib/ui";
import { useSettings } from "../providers/SettingsProvider";
import { CommandKey } from "../ui/Badge";
import { Mark } from "./Logo";
import { crumbs } from "./navigation";

export function TopBar({ onSearch }: { onSearch: () => void }) {
  const pathname = usePathname();
  const list = crumbs(pathname);
  const { update, resolvedTheme } = useSettings();
  return (
    <header className="app-topbar sticky top-0 z-20 border-b border-line bg-[color-mix(in_srgb,var(--bg)_88%,transparent)] backdrop-blur-md">
      <div className="flex h-[var(--topbar-h)] items-center gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 flex-1 items-center gap-1.5 text-[13px]">
          <Mark className="size-6 md:hidden" />
          <span className="text-line-strong md:hidden">/</span>
          {list.map((c, i) => (
            <span key={i} className="flex min-w-0 items-center gap-1.5">
              {i > 0 ? <span className="text-line-strong">/</span> : null}
              <span className={cn("truncate", i === list.length - 1 ? "font-medium text-ink" : "text-muted max-sm:hidden")}>{c}</span>
            </span>
          ))}
        </div>
        <button type="button" onClick={onSearch} aria-label="Search lessons"
          className="hidden h-8 w-[min(24rem,34vw)] items-center gap-2 rounded-[var(--radius)] border border-line bg-card px-3 text-left text-[13px] text-muted shadow-sm transition-colors hover:border-line-strong hover:text-ink sm:flex">
          <Search size={14} className="shrink-0" />
          <span className="flex-1 truncate">Search or jump to…</span>
          <CommandKey command="palette.open" />
        </button>
        <div className="flex items-center gap-1">
          <button type="button" onClick={onSearch} aria-label="Search" className="grid size-8 place-items-center rounded-[var(--radius-sm)] text-muted hover:bg-hover hover:text-ink sm:hidden"><Search size={16} /></button>
          <button type="button" onClick={() => update({ theme: resolvedTheme === "dark" ? "light" : "dark" })} aria-label="Toggle theme"
            className="grid size-8 place-items-center rounded-[var(--radius-sm)] text-muted hover:bg-hover hover:text-ink md:hidden">
            {resolvedTheme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        </div>
      </div>
    </header>
  );
}
