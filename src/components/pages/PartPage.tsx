"use client";
import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { ArrowRight, ChevronRight } from "lucide-react";
import { lessonNumber, partColor, type Part } from "@/content/curriculum";
import { cn } from "@/lib/ui";
import { ButtonLink } from "../ui/Button";
import { DoneCheck } from "../ui/DoneCheck";
import { ProgressBar } from "../ui/Progress";
import { useProgress } from "../providers/ProgressProvider";

/** A part is one path read top to bottom. Finished lessons fold to one line. */
export function PartPage({ part }: { part: Part }) {
  const { isDone, setDone, partDone, lessonDone } = useProgress();
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const d = partDone(part.id);
  const nextChapter = part.lessons.flatMap((l) => l.chapters.map((c) => ({ l, c }))).find(({ l, c }) => !isDone(`${l.slug}/${c.slug}`));
  const started = d.done > 0;

  return (
    <div className="mx-auto w-full max-w-[46rem]" style={{ "--track": partColor(part) } as CSSProperties}>
      <header className="mb-10">
        <p className="text-[11.5px] font-semibold uppercase tracking-[0.1em]" style={{ color: partColor(part) }}>Part {part.id}</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <h1 className="font-display text-[clamp(2rem,4vw,2.6rem)] leading-[1.08] text-ink">{part.title}</h1>
          <div className="flex items-center gap-4">
            <span className="tabular text-[13px] text-muted"><span className="font-semibold text-ink">{d.done}</span> / {d.total}</span>
            {nextChapter ? (
              <ButtonLink href={`/lesson/${nextChapter.l.slug}/${nextChapter.c.slug}/`} variant="primary" trailing={<ArrowRight size={15} />}>{started ? "Continue" : "Start"}</ButtonLink>
            ) : null}
          </div>
        </div>
        <p className="mt-3 max-w-[38rem] text-[15px] leading-relaxed text-muted">{part.blurb}</p>
        <ProgressBar value={d.done} max={d.total || 1} size="xs" color="var(--track)" className="mt-5" label="Part progress" />
      </header>

      <div className="flex flex-col gap-8">
        {part.lessons.map((l) => {
          const ld = lessonDone(l.slug);
          const finished = ld.total > 0 && ld.done === ld.total;
          const open = toggled[l.slug] ?? !finished;
          return (
            <section key={l.slug}>
              <button type="button" aria-expanded={open} onClick={() => setToggled((t) => ({ ...t, [l.slug]: !open }))}
                className="group flex w-full items-center gap-3 border-b border-line pb-2.5 text-left">
                <ChevronRight size={15} className={cn("shrink-0 text-muted transition-transform", open && "rotate-90")} />
                <span className="tabular w-6 text-[12px] text-muted">{String(lessonNumber(l.slug)).padStart(2, "0")}</span>
                <span className="flex-1">
                  <span className="font-display block text-[1.35rem] leading-tight text-ink">{l.title}</span>
                  {open ? <span className="mt-0.5 block text-[13px] text-muted">{l.summary}</span> : null}
                </span>
                <span className={cn("tabular text-[12px]", finished ? "text-success" : "text-muted")}>{ld.done}/{ld.total}</span>
              </button>
              {open ? (
                <ol className="mt-1">
                  {l.chapters.map((c, i) => {
                    const id = `${l.slug}/${c.slug}`;
                    return (
                      <li key={c.slug} className="group flex items-center gap-3 rounded-[var(--radius-sm)] px-2 py-2.5 hover:bg-hover">
                        <DoneCheck checked={isDone(id)} onChange={(v) => setDone(id, v)} label={`Mark ${c.title} as read`} size={20} />
                        <Link href={`/lesson/${l.slug}/${c.slug}/`} className="min-w-0 flex-1 no-underline">
                          <span className={cn("block text-[14.5px]", isDone(id) ? "text-muted line-through decoration-line-strong" : "text-ink")}>{i + 1}. {c.title}</span>
                          <span className="block truncate text-[12.5px] text-muted">{c.summary}</span>
                        </Link>
                        <ArrowRight size={14} className="text-muted opacity-0 transition-opacity group-hover:opacity-100" />
                      </li>
                    );
                  })}
                </ol>
              ) : null}
            </section>
          );
        })}
      </div>
    </div>
  );
}
