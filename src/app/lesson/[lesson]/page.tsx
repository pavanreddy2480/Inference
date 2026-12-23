import Link from "next/link";
import { notFound } from "next/navigation";
import { allLessons, findLesson, lessonNumber, movedLessons, partColor } from "@/content/curriculum";
import { Moved } from "@/components/pages/Moved";
import { LessonChapters } from "@/components/pages/LessonChapters";

export const dynamicParams = false;
export const generateStaticParams = () => [...allLessons.map((l) => l.slug), ...Object.keys(movedLessons)].map((lesson) => ({ lesson }));
export async function generateMetadata({ params }: { params: Promise<{ lesson: string }> }) {
  return { title: findLesson((await params).lesson)?.title };
}
export default async function LessonPage({ params }: { params: Promise<{ lesson: string }> }) {
  const { lesson } = await params;
  if (movedLessons[lesson]) return <Moved href={`/lesson/${movedLessons[lesson]}/`} />;
  const l = findLesson(lesson);
  if (!l) notFound();
  return (
    <div className="mx-auto w-full max-w-[46rem]">
      <header className="mb-8">
        <Link href={`/part/${l.part.id.toLowerCase()}/`} className="text-[11.5px] font-semibold uppercase tracking-[0.1em] no-underline" style={{ color: partColor(l.part) }}>
          Part {l.part.id} · {l.part.title}
        </Link>
        <h1 className="font-display mt-2 text-[clamp(2rem,4vw,2.6rem)] leading-[1.08] text-ink">
          <span className="tabular mr-3 text-muted">{String(lessonNumber(l.slug)).padStart(2, "0")}</span>{l.title}
        </h1>
        <p className="mt-3 max-w-[38rem] text-[15px] leading-relaxed text-muted">{l.summary}</p>
      </header>
      <LessonChapters slug={l.slug} />
    </div>
  );
}
