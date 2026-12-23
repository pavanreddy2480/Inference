import type { Metadata } from "next";
import { allLessons } from "@/content/curriculum";
import { PracticeHub } from "@/components/practice/PracticeHub";
import { loadLesson } from "@/lib/practice";

export const metadata: Metadata = { title: "Practice" };

export default async function Page() {
  const ids = Object.fromEntries(await Promise.all(allLessons.map(async (l) => [l.slug, (await loadLesson(l.slug)).map((q) => q.id)] as const)));
  return <PracticeHub ids={ids} />;
}
