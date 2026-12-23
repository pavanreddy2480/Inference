"use client";
import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import { ArrowRight, ChevronRight } from "lucide-react";
import { flatChapters, lessonNumber, partColor, parts, type Part } from "@/content/curriculum";
import { COURSE_ANCHOR_EVENT, partAnchor } from "@/lib/course-anchor";
import { cn } from "@/lib/ui";
import { ButtonLink } from "../ui/Button";
import { DoneCheck } from "../ui/DoneCheck";
import { ProgressBar, ProgressRing } from "../ui/Progress";
import { useProgress } from "../providers/ProgressProvider";

/**
 * The one course page: where to pick up, then the whole course as a single path.
 * Parts fold; the part you are in starts open. /#part-b or /#<lesson-slug> opens and scrolls to it.
 */
export function Home() {
  const { next, completed, total, ready } = useProgress();
  const nextX = next ? flatChapters.find((x) => x.lesson.slug === next.lesson && x.chapter.slug === next.chapter) : undefined;
  const currentPart = nextX?.lesson.part.id ?? parts[0].id;
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const isOpen = (id: string) => open[id] ?? id === currentPart;

  useEffect(() => {
    const reveal = (hash: string) => {
      const id = hash.replace(/^#/, "");
      if (!id) return;
      const part = parts.find((p) => partAnchor(p.id) === id || p.lessons.some((l) => l.slug === id));
      if (!part) return;
      setOpen((o) => ({ ...o, [part.id]: true }));
      requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })));
    };
    reveal(window.location.hash);
    const onAnchor = (e: Event) => reveal((e as CustomEvent<string>).detail);
    const onHash = () => reveal(window.location.hash);
    window.addEventListener(COURSE_ANCHOR_EVENT, onAnchor);
    window.addEventListener("hashchange", onHash);
    return () => { window.removeEventListener(COURSE_ANCHOR_EVENT, onAnchor); window.removeEventListener("hashchange", onHash); };
  }, []);

  const started = completed > 0;

  return (
    <div className="mx-auto w-full max-w-[72rem]">
      <header className="animate-rise mb-8">
        <p className="text-[11.5px] font-semibold uppercase tracking-[0.1em] text-accent-ink">Inference</p>
        <h1 className="font-display mt-2 text-[clamp(2rem,3.6vw,2.7rem)] leading-[1.06] font-medium text-ink">
          Understand inference, <em className="text-accent-ink">top to bottom.</em>
        </h1>
        <p className="mt-3 max-w-[40rem] text-[15px] leading-relaxed text-muted">
          One course, read in order. Each chapter is one idea, with diagrams you can step through and numbers you can change.
        </p>
      </header>

      <section aria-label="Continue" className="mb-10 flex max-w-[48rem] flex-col gap-4 rounded-[var(--radius-lg)] border border-line bg-card p-5 shadow-sm sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <p className="text-[11.5px] font-semibold uppercase tracking-[0.1em] text-accent-ink">
            {!ready ? " " : nextX ? (started ? "Continue" : "Start here") : "Course complete"}
          </p>
          {nextX ? (
            <>
              <p className="font-display mt-1 truncate text-[1.45rem] leading-tight text-ink">{nextX.chapter.title}</p>
              <p className="mt-0.5 truncate text-[13px] text-muted">Part {nextX.lesson.part.id} · {nextX.lesson.title}</p>
            </>
          ) : ready ? <p className="font-display mt-1 text-[1.45rem] text-ink">You have read every chapter.</p> : <div className="h-12" />}
          <div className="mt-3 flex items-center gap-3">
            <ProgressBar value={completed} max={total} size="xs" className="max-w-56 flex-1" label="Course progress" />
            <span className="tabular text-[12px] text-muted">{completed} of {total} read</span>
          </div>
        </div>
        {nextX ? (
          <ButtonLink href={`/lesson/${nextX.lesson.slug}/${nextX.chapter.slug}/`} variant="primary" trailing={<ArrowRight size={15} />}>
            {started ? "Continue" : "Start"}
          </ButtonLink>
        ) : null}
      </section>

      <div className="flex flex-col gap-2">
        {parts.map((p) => (
          <PartSection key={p.id} part={p} open={isOpen(p.id)} onToggle={() => setOpen((o) => ({ ...o, [p.id]: !isOpen(p.id) }))} />
        ))}
      </div>
    </div>
  );
}

function PartSection({ part, open, onToggle }: { part: Part; open: boolean; onToggle: () => void }) {
  const { isDone, setDone, partDone, lessonDone } = useProgress();
  const d = partDone(part.id);
  const color = partColor(part);
  return (
    <section id={partAnchor(part.id)} className="scroll-mt-20" style={{ "--track": color } as CSSProperties}>
      <button type="button" aria-expanded={open} onClick={onToggle} className="flex w-full items-center gap-4 rounded-[var(--radius-md)] px-2 py-3 text-left hover:bg-hover">
        <ProgressRing value={d.percent} size={38} stroke={3.5} color={color}><span className="tabular text-[10px] font-semibold text-ink-soft">{part.id}</span></ProgressRing>
        <span className="min-w-0 flex-1">
          <span className="font-display block text-[1.3rem] leading-tight text-ink">{part.title}</span>
          <span className={cn("mt-0.5 block text-[13px] leading-snug text-muted", !open && "truncate")}>{part.blurb}</span>
        </span>
        <span className="tabular hidden text-[12px] text-muted sm:block">{d.done}/{d.total}</span>
        <ChevronRight size={16} className={cn("shrink-0 text-muted transition-transform", open && "rotate-90")} />
      </button>
      {open ? (
        <div className="mt-2 mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {part.lessons.map((l) => {
            const ld = lessonDone(l.slug);
            const complete = ld.total > 0 && ld.done === ld.total;
            return (
              <article key={l.slug} id={l.slug} className="flex scroll-mt-20 flex-col rounded-[var(--radius-lg)] border border-line bg-card p-4 shadow-sm transition-colors hover:border-line-strong">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="tabular text-[12px] font-semibold text-muted">{String(lessonNumber(l.slug)).padStart(2, "0")}</span>
                  <span className={cn("tabular text-[12px]", complete ? "text-success" : "text-muted")}>{ld.done}/{ld.total}</span>
                </div>
                <h3 className="mt-1 text-[15.5px] leading-snug font-semibold text-ink">{l.title}</h3>
                <p className="mt-1 text-[12.5px] leading-snug text-muted">{l.summary}</p>
                <ProgressBar value={ld.done} max={ld.total} size="xs" className="mt-3" label={`${l.title} progress`} />
                <ol className="mt-2 -mx-1.5 flex flex-col">
                  {l.chapters.map((c, i) => {
                    const id = `${l.slug}/${c.slug}`;
                    const done = isDone(id);
                    return (
                      <li key={c.slug} className="group flex items-center gap-2.5 rounded-[var(--radius-sm)] px-1.5 py-1.5 hover:bg-hover">
                        <DoneCheck checked={done} onChange={(v) => setDone(id, v)} label={`Mark ${c.title} as read`} size={18} />
                        <Link href={`/lesson/${l.slug}/${c.slug}/`} title={c.summary} className={cn("min-w-0 flex-1 text-[13.5px] leading-snug no-underline", done ? "text-muted line-through decoration-line-strong" : "text-ink")}>
                          {i + 1}. {c.title}
                        </Link>
                        <ArrowRight size={13} className="shrink-0 text-muted opacity-0 transition-opacity group-hover:opacity-100" />
                      </li>
                    );
                  })}
                </ol>
              </article>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}
