import { notFound } from "next/navigation";
import { findPart, parts } from "@/content/curriculum";
import { PartPage } from "@/components/pages/PartPage";

export const dynamicParams = false;
export const generateStaticParams = () => parts.map((p) => ({ part: p.id.toLowerCase() }));
export async function generateMetadata({ params }: { params: Promise<{ part: string }> }) {
  const p = findPart((await params).part); return { title: p?.title };
}
export default async function Page({ params }: { params: Promise<{ part: string }> }) {
  const p = findPart((await params).part);
  if (!p) notFound();
  return <PartPage part={p} />;
}
