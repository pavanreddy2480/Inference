"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { CornerDownLeft, Search } from "lucide-react";
import { flatChapters, parts, partColor } from "@/content/curriculum";
import { cn } from "@/lib/ui";
import { Kbd } from "../ui/Badge";

type Item = { key: string; title: string; sub: string; href: string; color: string; hay: string };

const ITEMS: Item[] = [
  ...parts.flatMap((p) => p.lessons.map((l) => ({
    key: `l:${l.slug}`, title: l.title, sub: `Lesson · ${p.title}`, href: `/lesson/${l.slug}/`, color: partColor(p),
    hay: `${l.title} ${l.summary}`.toLowerCase(),
  }))),
  ...flatChapters.map((x) => {
    const p = x.lesson.part;
    return {
      key: `c:${x.lesson.slug}/${x.chapter.slug}`, title: x.chapter.title, sub: `${x.lesson.title} · ${p.title}`,
      href: `/lesson/${x.lesson.slug}/${x.chapter.slug}/`, color: partColor(p),
      hay: `${x.chapter.title} ${x.chapter.summary} ${x.lesson.title}`.toLowerCase(),
    };
  }),
  { key: "p:today", title: "Today", sub: "Page", href: "/", color: "var(--muted)", hay: "today home" },
  { key: "p:learn", title: "Learn", sub: "Page", href: "/learn/", color: "var(--muted)", hay: "learn curriculum" },
  { key: "p:settings", title: "Settings", sub: "Page", href: "/settings/", color: "var(--muted)", hay: "settings theme palette accent" },
];

export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);

  const results = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const pool = words.length ? ITEMS.filter((i) => words.every((w) => i.hay.includes(w))) : ITEMS.filter((i) => i.key.startsWith("l:") || i.key.startsWith("p:"));
    return pool.slice(0, 30);
  }, [q]);

  useEffect(() => { if (open) { setQ(""); setIdx(0); setTimeout(() => input.current?.focus(), 0); } }, [open]);
  useEffect(() => setIdx(0), [q]);
  useEffect(() => { list.current?.children[idx]?.scrollIntoView({ block: "nearest" }); }, [idx]);

  if (!open) return null;
  const go = (i: Item | undefined) => { if (i) { onOpenChange(false); router.push(i.href); } };
  return (
    <div className="fixed inset-0 z-50 grid place-items-start justify-items-center bg-[var(--backdrop)] px-4 pt-[12vh] backdrop-blur-[3px]" onMouseDown={() => onOpenChange(false)}>
      <div role="dialog" aria-label="Search" onMouseDown={(e) => e.stopPropagation()}
        className="animate-rise w-full max-w-[38rem] overflow-hidden rounded-[var(--radius-lg)] border border-line bg-card shadow-lg">
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search size={16} className="text-muted" />
          <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search lessons and chapters…" aria-label="Search"
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => Math.min(i + 1, results.length - 1)); }
              else if (e.key === "ArrowUp") { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)); }
              else if (e.key === "Enter") go(results[idx]);
              else if (e.key === "Escape") onOpenChange(false);
            }}
            className="h-12 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-muted" />
          <Kbd>Esc</Kbd>
        </div>
        <ul ref={list} className="max-h-[22rem] overflow-y-auto p-1.5">
          {results.length === 0 ? <li className="px-3 py-6 text-center text-[13px] text-muted">Nothing matches “{q}”.</li> : null}
          {results.map((r, i) => (
            <li key={r.key}>
              <button type="button" onMouseMove={() => setIdx(i)} onClick={() => go(r)}
                className={cn("flex w-full items-center gap-3 rounded-[var(--radius-sm)] px-3 py-2 text-left", i === idx && "bg-hover")}>
                <span className="size-2 shrink-0 rounded-full" style={{ background: r.color }} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] text-ink">{r.title}</span>
                  <span className="block truncate text-[12px] text-muted">{r.sub}</span>
                </span>
                {i === idx ? <CornerDownLeft size={13} className="text-muted" /> : null}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
