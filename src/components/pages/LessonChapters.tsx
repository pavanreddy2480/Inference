"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { findLesson } from "@/content/curriculum";
import { cn } from "@/lib/ui";
import { DoneCheck } from "../ui/DoneCheck";
import { ProgressBar } from "../ui/Progress";
import { useProgress } from "../providers/ProgressProvider";

export function LessonChapters({ slug }: { slug: string }) {
  const l = findLesson(slug)!;
  const { isDone, setDone, lessonDone } = useProgress();
  const d = lessonDone(slug);
  return (
    <>
      <ProgressBar value={d.done} max={d.total || 1} size="xs" className="mb-4" label="Lesson progress" />
      <ol>
        {l.chapters.map((c, i) => {
          const id = `${slug}/${c.slug}`;
          return (
            <li key={c.slug} className="group flex items-center gap-3 rounded-[var(--radius-sm)] px-2 py-3 hover:bg-hover">
              <DoneCheck checked={isDone(id)} onChange={(v) => setDone(id, v)} label={`Mark ${c.title} as read`} size={20} />
              <Link href={`/lesson/${slug}/${c.slug}/`} className="min-w-0 flex-1 no-underline">
                <span className={cn("block text-[15px]", isDone(id) ? "text-muted" : "text-ink")}>{i + 1}. {c.title}</span>
                <span className="block text-[13px] text-muted">{c.summary}</span>
              </Link>
              <ArrowRight size={14} className="text-muted opacity-0 transition-opacity group-hover:opacity-100" />
            </li>
          );
        })}
      </ol>
    </>
  );
}
