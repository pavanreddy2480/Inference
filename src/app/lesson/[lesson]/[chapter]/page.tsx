import { notFound } from "next/navigation";
import type { ComponentType } from "react";
import { flatChapters, movedChapters } from "@/content/curriculum";
import { Moved } from "@/components/pages/Moved";
import { Reader } from "@/components/pages/Reader";

export const dynamicParams = false;
export const generateStaticParams = () => [
  ...flatChapters.map((x) => ({ lesson: x.lesson.slug, chapter: x.chapter.slug })),
  ...Object.keys(movedChapters).map((id) => ({ lesson: id.split("/")[0], chapter: id.split("/")[1] })),
];
export async function generateMetadata({ params }: { params: Promise<{ lesson: string; chapter: string }> }) {
  const { lesson, chapter } = await params;
  return { title: flatChapters.find((x) => x.chapter.slug === chapter)?.chapter.title };
}

async function load(lesson: string, chapter: string): Promise<ComponentType | null> {
  try { return (await import(`@/content/lessons/${lesson}/${chapter}`)).default; } catch { return null; }
}

export default async function ChapterPage({ params }: { params: Promise<{ lesson: string; chapter: string }> }) {
  const { lesson, chapter } = await params;
  const to = movedChapters[`${lesson}/${chapter}`];
  if (to) return <Moved href={`/lesson/${to}/`} />;
  if (!flatChapters.some((x) => x.lesson.slug === lesson && x.chapter.slug === chapter)) notFound();
  const Body = await load(lesson, chapter);
  return (
    <Reader lesson={lesson} chapter={chapter}>
      {Body ? <Body /> : <div className="rounded-[var(--radius-lg)] border border-dashed border-line-strong bg-card p-6 font-sans text-sm text-muted">This chapter is still being written.</div>}
    </Reader>
  );
}
