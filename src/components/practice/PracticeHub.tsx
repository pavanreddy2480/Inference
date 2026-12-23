"use client";
import Link from "next/link";
import { ArrowRight, Check, ChevronRight, RotateCcw, Timer } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { lessonNumber, partColor, parts } from "@/content/curriculum";
import { lessonOf, questionHref } from "@/lib/practice";
import { cn } from "@/lib/ui";
import { usePractice } from "../providers/PracticeProvider";
import { ButtonLink } from "../ui/Button";
import { ProgressBar } from "../ui/Progress";

export function PracticeHub({ ids }: { ids: Record<string, string[]> }) {
  const { q, due, mocks } = usePractice();
  const all = Object.values(ids).flat();
  const doneIn = (lesson: string) => (ids[lesson] ?? []).filter((id) => q[id]?.done).length;
  const done = all.filter((id) => q[id]?.done).length;
  const known = new Set(all);
  // Pick up where the last question was touched.
  const last = Object.entries(q).filter(([id, s]) => s.at && known.has(id)).sort((a, b) => b[1].at! - a[1].at!)[0]?.[0];
  const lastLesson = last ? lessonOf(last) : undefined;
  const nextId = (lastLesson ? ids[lastLesson].find((id) => !q[id]?.done) : undefined) ?? all.find((id) => !q[id]?.done) ?? all[0];
  const dueCount = due.filter((id) => known.has(id)).length;
  const mock = mocks[0];

  const primary = dueCount
    ? { href: "/practice/review/", text: `Review ${dueCount}` }
    : { href: questionHref(nextId), text: last ? "Continue" : "Start" };

  const review = (
    <section aria-label="Review">
      <h2 className="mb-1 border-b border-line pb-2 text-[14px] font-semibold text-ink">Review</h2>
      <Row href="/practice/review/" title="Due today" icon={<RotateCcw size={16} />} color="var(--accent)" status={dueCount ? `${dueCount} due` : "None"} highlight={dueCount > 0} />
      <Row href="/practice/mock/" title="Mock round" icon={<Timer size={16} />} color="var(--clay)" status={mock ? `Last ${mock.correct}/${mock.total}` : ""} />
    </section>
  );

  return (
    <div className="mx-auto w-full max-w-[46rem]">
      <header className="mb-10">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <h1 className="font-display text-[clamp(2rem,4vw,2.6rem)] leading-[1.08] text-ink">Practice</h1>
          <div className="flex items-center gap-4">
            <span className="tabular text-[13px] text-muted" aria-label={`${done} of ${all.length} questions done`}><span className="font-semibold text-ink">{done}</span> / {all.length}</span>
            <ButtonLink href={primary.href} variant="primary" trailing={<ArrowRight size={15} />}>{primary.text}</ButtonLink>
          </div>
        </div>
        <ProgressBar value={done} max={all.length || 1} size="xs" className="mt-5" label="Practice progress" />
      </header>
      <div className="flex flex-col gap-8">
        {dueCount ? review : null}
        {parts.map((p) => (
          <section key={p.id} aria-label={p.title}>
            <h2 className="mb-1 border-b border-line pb-2 text-[14px] font-semibold text-ink"><span className="mr-2 text-muted">{p.id}</span>{p.title}</h2>
            {p.lessons.filter((l) => ids[l.slug]).map((l) => (
              <Row key={l.slug} href={`/practice/${l.slug}/`} title={l.title} icon={<span className="tabular text-[12px] font-semibold">{lessonNumber(l.slug)}</span>}
                color={partColor(p)} done={doneIn(l.slug)} total={ids[l.slug].length} />
            ))}
          </section>
        ))}
        {dueCount ? null : review}
      </div>
    </div>
  );
}

/** Pondr's practice row: icon, name, then progress or a short status. */
function Row({ href, title, icon, color, done, total, status, highlight }: {
  href: string; title: string; icon: ReactNode; color: string; done?: number; total?: number; status?: string; highlight?: boolean;
}) {
  const tracked = total !== undefined && done !== undefined;
  const finished = tracked && total > 0 && done === total;
  return (
    <Link href={href} prefetch={false} className={cn("group -mx-2 flex items-center gap-3.5 rounded-[var(--radius)] px-2 py-3 no-underline transition-colors hover:bg-hover", highlight && "bg-[color-mix(in_srgb,var(--accent)_9%,transparent)]")}>
      <span className="grid size-8 shrink-0 place-items-center rounded-[var(--radius)]" style={{ color, background: `color-mix(in srgb, ${color} 13%, transparent)` } as CSSProperties}>
        {finished ? <Check size={16} strokeWidth={2.5} /> : icon}
      </span>
      <span className={cn("min-w-0 flex-1 truncate text-[15px] font-medium", finished ? "text-muted" : "text-ink")}>{title}</span>
      {tracked ? (
        <>
          <ProgressBar value={done} max={total || 1} size="xs" color={finished ? "var(--success)" : color} className="hidden w-36 shrink-0 sm:block md:w-48" label={`${title} completion`} />
          <span className="tabular w-16 shrink-0 text-right text-[12.5px] text-muted">{done}/{total}</span>
        </>
      ) : <span className={cn("tabular shrink-0 text-[12.5px]", highlight ? "font-semibold text-accent-ink" : "text-muted")}>{status}</span>}
      <ChevronRight size={15} className="shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-ink" />
    </Link>
  );
}
