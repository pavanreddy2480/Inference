"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { flatChapters, lessonNumber, partColor } from "@/content/curriculum";
import { cn } from "@/lib/ui";
import { Button } from "../ui/Button";
import { useProgress } from "../providers/ProgressProvider";

type Heading = { id: string; text: string };

export function Reader({ lesson, chapter, children }: { lesson: string; chapter: string; children: ReactNode }) {
  const idx = flatChapters.findIndex((x) => x.lesson.slug === lesson && x.chapter.slug === chapter);
  const { lesson: l, chapter: ch } = flatChapters[idx];
  const prev = flatChapters[idx - 1];
  const next = flatChapters[idx + 1];
  const id = `${lesson}/${chapter}`;
  const { isDone, setDone, visit } = useProgress();
  const done = isDone(id);
  const body = useRef<HTMLDivElement>(null);
  const [heads, setHeads] = useState<Heading[]>([]);
  const [active, setActive] = useState("");
  const [pct, setPct] = useState(0);
  const n = l.chapters.findIndex((c) => c.slug === chapter) + 1;
  const color = partColor(l.part);

  useEffect(() => { visit(id); }, [id, visit]);

  useEffect(() => {
    const el = body.current; if (!el) return;
    const collect = () => {
      const hs = [...el.querySelectorAll("h2")].map((h, i) => {
        if (!h.id) h.id = `s-${i}-${(h.textContent ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40)}`;
        return { id: h.id, text: h.textContent ?? "" };
      });
      setHeads(hs);
    };
    collect();
    const mo = new MutationObserver(collect); mo.observe(el, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, [id]);

  useEffect(() => {
    const onScroll = () => {
      const el = body.current; if (!el) return;
      const r = el.getBoundingClientRect();
      const total = r.height - window.innerHeight * 0.6;
      setPct(Math.max(0, Math.min(100, total > 0 ? (-r.top / total) * 100 : 0)));
      let cur = "";
      for (const h of heads) { const e = document.getElementById(h.id); if (e && e.getBoundingClientRect().top < 140) cur = h.id; }
      setActive(cur);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [heads]);

  return (
    <>
      <div className="fixed inset-x-0 top-[var(--topbar-h)] z-10 h-0.5 bg-transparent md:left-[var(--sidebar-width)]" aria-hidden="true">
        <div className="h-full transition-[width] duration-150" style={{ width: `${pct}%`, background: color }} />
      </div>
      <div className="reader-grid mx-auto grid w-full max-w-[72rem] grid-cols-1 gap-12 xl:grid-cols-[minmax(0,46rem)_14rem] xl:justify-center">
        <article className="min-w-0">
          <p className="text-[12px] text-muted">
            <Link href={`/lesson/${l.slug}/`} className="no-underline hover:text-ink">
              <span className="font-semibold uppercase tracking-[0.1em]" style={{ color }}>Lesson {lessonNumber(l.slug)}</span> · {l.title}
            </Link>
            <span className="tabular"> · Chapter {n} of {l.chapters.length}</span>
          </p>
          <h1 className="font-display mt-3 text-[clamp(2.1rem,4.4vw,2.9rem)] leading-[1.08] font-medium text-ink">{ch.title}</h1>
          <p className="font-display mt-3 text-[1.25rem] leading-snug text-muted italic">{ch.summary}</p>
          <div ref={body} className="prose-lesson mt-10">{children}</div>

          <div className="mt-14 flex items-center justify-between gap-4 border-t border-line pt-6">
            <Button variant={done ? "secondary" : "primary"} onClick={() => setDone(id, !done)} icon={done ? <Check size={15} /> : undefined}>
              {done ? "Marked as read" : "Mark as read"}
            </Button>
          </div>
          <nav className="mt-6 grid gap-3 sm:grid-cols-2" aria-label="Chapters">
            {prev ? (
              <Link href={`/lesson/${prev.lesson.slug}/${prev.chapter.slug}/`} className="group rounded-[var(--radius)] border border-line bg-card p-4 no-underline shadow-sm transition-colors hover:border-line-strong">
                <span className="flex items-center gap-1 text-[12px] text-muted"><ArrowLeft size={13} /> Previous</span>
                <span className="mt-0.5 block text-[14.5px] font-medium text-ink">{prev.chapter.title}</span>
              </Link>
            ) : <span />}
            {next ? (
              <Link href={`/lesson/${next.lesson.slug}/${next.chapter.slug}/`} className="group rounded-[var(--radius)] border border-line bg-card p-4 text-right no-underline shadow-sm transition-colors hover:border-line-strong">
                <span className="flex items-center justify-end gap-1 text-[12px] text-muted">Next <ArrowRight size={13} /></span>
                <span className="mt-0.5 block text-[14.5px] font-medium text-ink">{next.chapter.title}</span>
              </Link>
            ) : null}
          </nav>
        </article>

        <aside className="hidden xl:block" aria-label="On this page">
          <div className="sticky top-[calc(var(--topbar-h)+2rem)]">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.09em] text-muted-strong">On this page</p>
            <ul className="border-l border-line">
              {heads.map((h) => (
                <li key={h.id}>
                  <a href={`#${h.id}`} className={cn("-ml-px block border-l-2 py-1 pl-3 text-[12.5px] leading-snug no-underline transition-colors",
                    active === h.id ? "border-accent font-medium text-ink" : "border-transparent text-muted hover:text-ink")}>{h.text}</a>
                </li>
              ))}
            </ul>
            <ul className="mt-6 space-y-0.5 border-t border-line pt-4">
              {l.chapters.map((c) => (
                <li key={c.slug}>
                  <Link href={`/lesson/${l.slug}/${c.slug}/`} className={cn("flex items-center gap-2 py-1 text-[12.5px] no-underline", c.slug === chapter ? "font-medium text-ink" : "text-muted hover:text-ink")}>
                    <span className={cn("grid size-3.5 shrink-0 place-items-center rounded-full border", isDone(`${l.slug}/${c.slug}`) ? "border-success bg-success text-bg" : "border-line-strong")}>
                      {isDone(`${l.slug}/${c.slug}`) ? <Check size={8} strokeWidth={4} /> : null}
                    </span>
                    <span className="truncate">{c.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </>
  );
}
