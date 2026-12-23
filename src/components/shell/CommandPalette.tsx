"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { CornerDownLeft, Search } from "lucide-react";
import { flatChapters, parts, partColor } from "@/content/curriculum";
import { COMMANDS } from "@/lib/commands";
import { announceCourseAnchor, lessonHref } from "@/lib/course-anchor";
import { cn } from "@/lib/ui";
import { useKeybindings } from "../keys/KeybindingProvider";
import { useProgress } from "../providers/ProgressProvider";
import { Kbd, KeyCombo } from "../ui/Badge";
import { clearPageSearchMarks, revealPageSearchResult, runPageSearch, type PageSearchResult } from "./page-search";

type Item = { key: string; title: string; sub: string; group: string; color?: string; hay: string; href?: string; command?: string };

const CONTENT: Item[] = [
  ...parts.flatMap((p) => p.lessons.map((l) => ({
    key: `l:${l.slug}`, title: l.title, sub: p.title, group: "Lessons", href: lessonHref(l.slug), color: partColor(p),
    hay: `${l.title} ${l.summary}`.toLowerCase(),
  }))),
  ...flatChapters.map((x) => ({
    key: `c:${x.lesson.slug}/${x.chapter.slug}`, title: x.chapter.title, sub: `${x.lesson.title} · ${x.lesson.part.title}`, group: "Chapters",
    href: `/lesson/${x.lesson.slug}/${x.chapter.slug}/`, color: partColor(x.lesson.part),
    hay: `${x.chapter.title} ${x.chapter.summary} ${x.lesson.title}`.toLowerCase(),
  })),
];

const COMMAND_ITEMS: Item[] = COMMANDS.filter((c) => c.id !== "palette.open").map((c) => ({
  key: `cmd:${c.id}`, title: c.label, sub: c.group, group: c.group === "Navigation" ? "Go to" : "Commands",
  hay: `${c.label} ${c.group} ${c.id.replace(".", " ")}`.toLowerCase(), command: c.id,
}));

/**
 * Pondr-style palette: type to find lessons and chapters, start with ">" for
 * commands, or "/" to search the words of the chapter you are reading.
 */
export function CommandPalette({ open, initialQuery, onOpenChange }: {
  open: boolean; initialQuery?: string; onOpenChange: (o: boolean) => void; onHelp?: () => void;
}) {
  const router = useRouter();
  const { run, bindings } = useKeybindings();
  const { recent } = useProgress();
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const [pageResults, setPageResults] = useState<PageSearchResult[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);

  const mode = q.startsWith("/") ? "page" : q.startsWith(">") ? "commands" : "all";

  useEffect(() => {
    if (!open) { clearPageSearchMarks(); return; }
    const query = initialQuery ?? "";
    setQ(query); setIdx(0);
    setPageResults(query.startsWith("/") ? runPageSearch(query.slice(1)) : []);
    setTimeout(() => input.current?.focus(), 0);
  }, [open, initialQuery]);
  useEffect(() => { list.current?.querySelectorAll("[data-item]")[idx]?.scrollIntoView({ block: "nearest" }); }, [idx]);

  const results = useMemo<Item[]>(() => {
    if (mode === "page") {
      return pageResults.map((r) => ({ key: `p:${r.id}`, title: r.excerpt, sub: r.section, group: "In this chapter", hay: "", command: `page:${r.id}` }));
    }
    const text = mode === "commands" ? q.slice(1) : q;
    const words = text.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const pool = mode === "commands" ? COMMAND_ITEMS : [...CONTENT, ...COMMAND_ITEMS];
    if (words.length === 0) {
      if (mode === "commands") return COMMAND_ITEMS;
      const recentItems = recent.slice(0, 5).map((id) => CONTENT.find((c) => c.key === `c:${id}`)).filter((x): x is Item => Boolean(x)).map((x) => ({ ...x, group: "Recent" }));
      return [...recentItems, ...CONTENT.filter((c) => c.group === "Lessons").slice(0, 8), ...COMMAND_ITEMS.filter((c) => c.group === "Go to")];
    }
    return pool.filter((i) => words.every((w) => i.hay.includes(w))).slice(0, 40);
  }, [q, mode, pageResults, recent]);

  if (!open) return null;

  const go = (i: Item | undefined) => {
    if (!i) return;
    if (i.command?.startsWith("page:")) { onOpenChange(false); revealPageSearchResult(i.command.slice(5)); return; }
    onOpenChange(false);
    if (i.href) { router.push(i.href); announceCourseAnchor(i.href); }
    else if (i.command) setTimeout(() => run(i.command!), 0);
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-start justify-items-center bg-[var(--backdrop)] px-4 pt-[12vh] backdrop-blur-[3px]" onMouseDown={() => onOpenChange(false)}>
      <div role="dialog" aria-label="Search" onMouseDown={(e) => e.stopPropagation()}
        className="animate-rise w-full max-w-[40rem] overflow-hidden rounded-[var(--radius-lg)] border border-line bg-card shadow-lg">
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search size={16} className="text-muted" />
          <input ref={input} value={q} aria-label="Search"
            placeholder={mode === "page" ? "Search the words of this chapter…" : "Search lessons, or type > for commands, / for this chapter"}
            onChange={(e) => {
              const v = e.target.value;
              setQ(v); setIdx(0);
              setPageResults(v.startsWith("/") ? runPageSearch(v.slice(1)) : []);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => Math.min(i + 1, results.length - 1)); }
              else if (e.key === "ArrowUp") { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)); }
              else if (e.key === "Enter") { e.preventDefault(); go(results[idx]); }
              else if (e.key === "Escape") onOpenChange(false);
            }}
            className="h-12 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-muted" />
          <Kbd>Esc</Kbd>
        </div>
        <ul ref={list} className="max-h-[24rem] overflow-y-auto p-1.5">
          {results.length === 0 ? (
            <li className="px-3 py-6 text-center text-[13px] text-muted">
              {mode === "page" && q.length <= 1 ? "Type a word to find it in this chapter." : `Nothing matches “${mode === "all" ? q : q.slice(1)}”.`}
            </li>
          ) : null}
          {results.map((r, i) => (
            <li key={r.key}>
              {i === 0 || results[i - 1].group !== r.group ? (
                <p className="px-3 pt-2.5 pb-1 text-[11px] font-semibold uppercase tracking-[0.09em] text-muted-strong">{r.group}</p>
              ) : null}
              <button type="button" data-item onMouseMove={() => setIdx(i)} onClick={() => go(r)}
                className={cn("flex w-full items-center gap-3 rounded-[var(--radius-sm)] px-3 py-2 text-left", i === idx && "bg-hover")}>
                <span className="size-2 shrink-0 rounded-full" style={{ background: r.color ?? "var(--line-strong)" }} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] text-ink">{r.title}</span>
                  <span className="block truncate text-[12px] text-muted">{r.sub}</span>
                </span>
                {r.command && !r.command.startsWith("page:") ? <KeyCombo binding={bindings.get(r.command)} /> : null}
                {i === idx ? <CornerDownLeft size={13} className="text-muted" /> : null}
              </button>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-4 border-t border-line px-4 py-2 text-[11.5px] text-muted">
          <span><Kbd>↑</Kbd> <Kbd>↓</Kbd> move</span>
          <span><Kbd>↵</Kbd> open</span>
          <span><Kbd>&gt;</Kbd> commands</span>
          <span><Kbd>/</Kbd> in this chapter</span>
        </div>
      </div>
    </div>
  );
}
