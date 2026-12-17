import Link from "next/link";
import { notFound } from "next/navigation";
import { allLessons, findLesson, lessonNumber } from "@/content/curriculum";

export const dynamicParams = false;
export const generateStaticParams = () => allLessons.map((l) => ({ lesson: l.slug }));

export default async function LessonPage({ params }: { params: Promise<{ lesson: string }> }) {
  const { lesson } = await params;
  const l = findLesson(lesson);
  if (!l) notFound();
  return (
    <div className="mx-auto max-w-3xl px-5 py-12 lg:px-10">
      <p className="font-mono text-xs text-muted">LESSON {lessonNumber(l.slug)} · PART {l.part.id}</p>
      <h1 className="mt-2 font-serif text-4xl tracking-tight">{l.title}</h1>
      <p className="mt-3 font-serif text-xl text-soft">{l.summary}</p>
      <ol className="mt-10 divide-y divide-line rounded-2xl border border-line bg-card">
        {l.chapters.map((c, i) => (
          <li key={c.slug}>
            <Link href={`/lesson/${l.slug}/${c.slug}/`} className="flex gap-4 p-4 hover:bg-hover first:rounded-t-2xl last:rounded-b-2xl">
              <span className="font-mono text-sm text-muted pt-0.5">{i + 1}</span>
              <span>
                <span className="block font-medium">{c.title}</span>
                <span className="block text-sm text-muted">{c.summary}</span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
