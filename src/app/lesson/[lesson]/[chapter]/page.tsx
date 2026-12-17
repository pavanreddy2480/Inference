import Link from "next/link";
import { notFound } from "next/navigation";
import type { ComponentType } from "react";
import { flatChapters, lessonNumber } from "@/content/curriculum";
import { MarkRead } from "@/components/MarkRead";

export const dynamicParams = false;
export const generateStaticParams = () => flatChapters.map((x) => ({ lesson: x.lesson.slug, chapter: x.chapter.slug }));

async function load(lesson: string, chapter: string): Promise<ComponentType | null> {
  try {
    return (await import(`@/content/lessons/${lesson}/${chapter}`)).default;
  } catch {
    return null;
  }
}

export default async function ChapterPage({ params }: { params: Promise<{ lesson: string; chapter: string }> }) {
  const { lesson, chapter } = await params;
  const idx = flatChapters.findIndex((x) => x.lesson.slug === lesson && x.chapter.slug === chapter);
  if (idx < 0) notFound();
  const { lesson: l, chapter: ch } = flatChapters[idx];
  const prev = flatChapters[idx - 1];
  const next = flatChapters[idx + 1];
  const Body = await load(lesson, chapter);
  const n = l.chapters.findIndex((c) => c.slug === chapter) + 1;

  return (
    <article className="mx-auto max-w-[44rem] px-5 py-12 lg:px-8">
      <p className="font-mono text-xs text-muted">
        <Link href={`/lesson/${l.slug}/`} className="hover:text-ink">LESSON {lessonNumber(l.slug)} · {l.title.toUpperCase()}</Link> · CHAPTER {n}/{l.chapters.length}
      </p>
      <h1 className="mt-3 font-serif text-4xl leading-tight tracking-tight">{ch.title}</h1>
      <p className="mt-3 font-serif text-xl text-muted">{ch.summary}</p>
      <div className="prose-lesson mt-10">
        {Body ? <Body /> : (
          <div className="rounded-2xl border border-dashed border-line2 bg-card p-6 font-sans text-sm text-muted">
            This chapter is still being written.
          </div>
        )}
      </div>
      <div className="mt-14 flex items-center justify-between border-t border-line pt-6">
        <MarkRead id={`${lesson}/${chapter}`} />
      </div>
      <nav className="mt-6 grid gap-3 sm:grid-cols-2">
        {prev ? (
          <Link href={`/lesson/${prev.lesson.slug}/${prev.chapter.slug}/`} className="rounded-xl border border-line p-4 hover:bg-hover">
            <span className="text-xs text-muted">← Previous</span>
            <span className="block font-medium">{prev.chapter.title}</span>
          </Link>
        ) : <span />}
        {next && (
          <Link href={`/lesson/${next.lesson.slug}/${next.chapter.slug}/`} className="rounded-xl border border-line p-4 text-right hover:bg-hover">
            <span className="text-xs text-muted">Next →</span>
            <span className="block font-medium">{next.chapter.title}</span>
          </Link>
        )}
      </nav>
    </article>
  );
}
