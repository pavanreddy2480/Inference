import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { allLessons, findLesson } from "@/content/curriculum";
import { PracticeLesson } from "@/components/practice/PracticeLesson";

export const dynamicParams = false;
export const generateStaticParams = () => allLessons.map((l) => ({ lesson: l.slug }));
export async function generateMetadata({ params }: { params: Promise<{ lesson: string }> }): Promise<Metadata> {
  return { title: `Practice: ${findLesson((await params).lesson)?.title}` };
}

export default async function Page({ params }: { params: Promise<{ lesson: string }> }) {
  const { lesson } = await params;
  if (!findLesson(lesson)) notFound();
  return <Suspense><PracticeLesson slug={lesson} /></Suspense>;
}
