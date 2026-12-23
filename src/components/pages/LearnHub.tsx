"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, Check, Search } from "lucide-react";
import { allLessons, flatChapters, partColor, lessonNumber } from "@/content/curriculum";
import { TextField } from "../ui/Field";
import { DataList, ListRow } from "../ui/ListRow";
import { ProgressBar, ProgressRing } from "../ui/Progress";
import { PageHeader, SectionHeader } from "../ui/Surface";
import { parts } from "@/content/curriculum";
import { useProgress } from "../providers/ProgressProvider";

export function LearnHub() {
  const { completed, total, partDone, lessonDone, recent } = useProgress();
  const [q, setQ] = useState("");
  const matches = useMemo(() => {
    const n = q.trim().toLowerCase();
    if (!n) return [];
    return flatChapters.filter((x) => `${x.chapter.title} ${x.chapter.summary} ${x.lesson.title}`.toLowerCase().includes(n)).slice(0, 12);
  }, [q]);
  const recentItems = recent.map((id) => flatChapters.find((x) => `${x.lesson.slug}/${x.chapter.slug}` === id)).filter(Boolean).slice(0, 5);

  return (
    <div className="stagger mx-auto w-full max-w-[76rem]">
      <PageHeader kicker="Learn" title="Curriculum" description="Eight parts, meant to be read in order. Every chapter is one idea and picks up where the last one stopped."
        actions={<div className="text-right"><p className="font-display tabular text-[2rem] leading-none text-ink">{completed}<span className="text-muted">/{total}</span></p><p className="mt-1 text-[12px] text-muted">chapters read</p></div>} />

      <section className="mb-12">
        <SectionHeader title="Parts" meta="Each part builds on the one before" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {parts.map((p) => {
            const d = partDone(p.id);
            return (
              <Link key={p.id} href={`/part/${p.id.toLowerCase()}/`} className="group flex flex-col rounded-[var(--radius-lg)] border border-line bg-card p-5 no-underline shadow-sm transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-px hover:border-line-strong hover:shadow-md">
                <div className="flex items-start justify-between gap-3">
                  <span className="text-[11.5px] font-semibold uppercase tracking-[0.1em]" style={{ color: partColor(p) }}>Part {p.id}</span>
                  <ProgressRing value={d.percent} size={36} stroke={3.5} color={partColor(p)}><span className="tabular text-[10px] font-semibold text-ink-soft">{d.percent}</span></ProgressRing>
                </div>
                <h3 className="font-display mt-3 text-[1.35rem] leading-tight text-ink">{p.title}</h3>
                <p className="mt-2 line-clamp-3 text-[13px] leading-relaxed text-muted">{p.blurb}</p>
                <div className="mt-auto pt-5">
                  <ProgressBar value={d.done} max={d.total || 1} size="xs" color={d.total > 0 && d.done === d.total ? "var(--success)" : partColor(p)} />
                  <div className="mt-2.5 flex items-center justify-between text-[12px] text-muted"><span className="tabular">{d.done}/{d.total} · {p.lessons.length} lessons</span><ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5 group-hover:text-ink" /></div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
        <section>
          <SectionHeader title="Find a chapter" />
          <div className="relative mb-3">
            <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
            <TextField value={q} onChange={(e) => setQ(e.currentTarget.value)} placeholder="Search by title or topic…" aria-label="Search chapters" className="pl-9" />
          </div>
          {q.trim() ? (
            matches.length ? (
              <DataList>{matches.map((x) => <ChapterRow key={x.chapter.slug} x={x} />)}</DataList>
            ) : <p className="px-1 text-[13px] text-muted">No chapters match “{q.trim()}”.</p>
          ) : recentItems.length ? (
            <>
              <p className="mb-2 px-1 text-[12px] font-medium uppercase tracking-[0.08em] text-muted">Recently opened</p>
              <DataList>{recentItems.map((x) => x && <ChapterRow key={x.chapter.slug} x={x} />)}</DataList>
            </>
          ) : <p className="px-1 text-[13px] text-muted">Chapters you open will show up here.</p>}
        </section>
        <section>
          <SectionHeader title="All lessons" meta={`${allLessons.length} lessons`} />
          <DataList>
            {allLessons.map((l) => {
              const d = lessonDone(l.slug);
              return <ListRow key={l.slug} href={`/lesson/${l.slug}/`} leading={<span className="tabular w-5 text-[12px] text-muted">{lessonNumber(l.slug)}</span>} title={l.title} subtitle={l.part.title}
                trailing={<span className="tabular text-[12px] text-muted">{d.done}/{d.total}</span>} />;
            })}
          </DataList>
        </section>
      </div>
    </div>
  );
}

function ChapterRow({ x }: { x: (typeof flatChapters)[number] }) {
  const { isDone } = useProgress();
  const done = isDone(`${x.lesson.slug}/${x.chapter.slug}`);
  return (
    <ListRow href={`/lesson/${x.lesson.slug}/${x.chapter.slug}/`}
      leading={<span className={`grid size-[18px] place-items-center rounded-full border-[1.5px] ${done ? "border-success bg-success text-bg" : "border-line-strong"}`}>{done ? <Check size={10} strokeWidth={3.5} /> : null}</span>}
      title={x.chapter.title} subtitle={x.lesson.title} />
  );
}
