import { notFound } from "next/navigation";
import { findPart, parts } from "@/content/curriculum";
import { partHref } from "@/lib/course-anchor";
import { Moved } from "@/components/pages/Moved";

/** Part pages were folded into the course page; old links open that part there. */
export const dynamicParams = false;
export const generateStaticParams = () => parts.map((p) => ({ part: p.id.toLowerCase() }));
export default async function Page({ params }: { params: Promise<{ part: string }> }) {
  const p = findPart((await params).part);
  if (!p) notFound();
  return <Moved href={partHref(p.id)} />;
}
