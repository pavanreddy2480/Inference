"use client";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { flatChapters, parts, partColor, lessonNumber } from "@/content/curriculum";
import { ButtonLink } from "../ui/Button";
import { ProgressBar, ProgressRing } from "../ui/Progress";
import { PageHeader, SectionHeader } from "../ui/Surface";
import { useProgress } from "../providers/ProgressProvider";

export function Home() {
  const { next, completed, total, partDone, recent, ready } = useProgress();
  const recentItems = recent.map((id) => flatChapters.find((x) => `${x.lesson.slug}/${x.chapter.slug}` === id)).filter(Boolean).slice(0, 4);
  const started = completed > 0;
  return (
    <div className="stagger mx-auto w-full max-w-[64rem]">
      <PageHeader kicker="Today" title={<>Understand inference, <em className="text-accent-ink">top to bottom.</em></>}
        description="One idea per chapter, with diagrams you can step through and numbers you can change. Pick up where you left off." />

      <section className="mb-12 grid gap-4 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="rounded-[var(--radius-lg)] border border-line bg-card p-6 shadow-sm">
          <p className="text-[11.5px] font-semibold uppercase tracking-[0.1em] text-accent-ink">{!ready ? " " : next ? (started ? "Continue" : "Start here") : "Course complete"}</p>
          {next ? (
            <>
              <h2 className="font-display mt-2 text-[1.9rem] leading-tight text-ink">{next.title}</h2>
              <p className="mt-2 text-[14px] text-muted">{flatChapters.find((x) => x.chapter.slug === next.chapter && x.lesson.slug === next.lesson)?.lesson.title}</p>
              <ButtonLink href={`/lesson/${next.lesson}/${next.chapter}/`} variant="primary" className="mt-5" trailing={<ArrowRight size={15} />}>{started ? "Continue" : "Start learning"}</ButtonLink>
            </>
          ) : ready ? <p className="mt-2 text-ink">You have read every chapter.</p> : <div className="h-24" />}
        </div>
        <div className="rounded-[var(--radius-lg)] border border-line bg-card p-6 shadow-sm">
          <p className="text-[11.5px] font-semibold uppercase tracking-[0.1em] text-muted">Progress</p>
          <p className="font-display tabular mt-2 text-[2.4rem] leading-none text-ink">{completed}<span className="text-muted">/{total}</span></p>
          <p className="mt-1 text-[12.5px] text-muted">chapters read</p>
          <ProgressBar value={completed} max={total} size="xs" className="mt-4" label="Course progress" />
        </div>
      </section>

      {recentItems.length > 0 ? (
        <section className="mb-12">
          <SectionHeader title="Recently opened" />
          <div className="grid gap-3 sm:grid-cols-2">
            {recentItems.map((x) => x && (
              <Link key={x.chapter.slug} href={`/lesson/${x.lesson.slug}/${x.chapter.slug}/`} className="rounded-[var(--radius)] border border-line bg-card px-4 py-3 no-underline shadow-sm transition-colors hover:border-line-strong">
                <span className="block text-[14px] font-medium text-ink">{x.chapter.title}</span>
                <span className="block text-[12px] text-muted">{x.lesson.title}</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section>
        <SectionHeader title="The course" meta="Eight parts, from first principles to the datacenter" />
        <div className="grid gap-4 md:grid-cols-2">
          {parts.map((p) => {
            const d = partDone(p.id);
            return (
              <Link key={p.id} href={`/part/${p.id.toLowerCase()}/`} className="group flex flex-col rounded-[var(--radius-lg)] border border-line bg-card p-5 no-underline shadow-sm transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-px hover:border-line-strong hover:shadow-md">
                <div className="flex items-start justify-between gap-3">
                  <span className="text-[11.5px] font-semibold uppercase tracking-[0.1em]" style={{ color: partColor(p) }}>Part {p.id}</span>
                  <ProgressRing value={d.percent} size={36} stroke={3.5} color={partColor(p)}><span className="tabular text-[10px] font-semibold text-ink-soft">{d.percent}</span></ProgressRing>
                </div>
                <h3 className="font-display mt-2 text-[1.4rem] leading-tight text-ink">{p.title}</h3>
                <p className="mt-1.5 line-clamp-2 text-[13.5px] leading-relaxed text-muted">{p.blurb}</p>
                <p className="mt-4 flex items-center justify-between text-[12px] text-muted"><span className="tabular">{p.lessons.length} lessons · {d.total} chapters</span><ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" /></p>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
