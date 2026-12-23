import { notFound } from "next/navigation";
import { allLessons, findLesson, movedLessons } from "@/content/curriculum";
import { lessonHref } from "@/lib/course-anchor";
import { Moved } from "@/components/pages/Moved";

/** Lesson pages were folded into the course page; old links open that lesson there. */
export const dynamicParams = false;
export const generateStaticParams = () => [...allLessons.map((l) => l.slug), ...Object.keys(movedLessons)].map((lesson) => ({ lesson }));
export default async function LessonPage({ params }: { params: Promise<{ lesson: string }> }) {
  const { lesson } = await params;
  const slug = movedLessons[lesson] ?? lesson;
  if (!findLesson(slug)) notFound();
  return <Moved href={lessonHref(slug)} />;
}
