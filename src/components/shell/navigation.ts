import { BookOpen, Bookmark, ListChecks, Settings, type LucideIcon } from "lucide-react";
import { findLesson } from "@/content/curriculum";

export type NavItem = { id: string; href: string; label: string; icon: LucideIcon; match: (p: string) => boolean };
export const starts = (p: string, base: string) => p === base || p.startsWith(`${base}/`);

export const PRIMARY_NAV: NavItem[] = [
  { id: "course", href: "/", label: "Course", icon: BookOpen, match: (p) => p === "/" || starts(p, "/lesson") },
  { id: "practice", href: "/practice", label: "Practice", icon: ListChecks, match: (p) => starts(p, "/practice") },
  { id: "saved", href: "/saved", label: "Saved", icon: Bookmark, match: (p) => starts(p, "/saved") },
];
export const SECONDARY_NAV: NavItem[] = [
  { id: "settings", href: "/settings", label: "Settings", icon: Settings, match: (p) => starts(p, "/settings") },
];

export const isReaderPath = (p: string) => /^\/lesson\/[^/]+\/[^/]+\/?$/.test(p);

export function crumbs(pathname: string): string[] {
  const p = pathname.replace(/\/$/, "") || "/";
  if (p === "/") return ["Course"];
  if (p === "/settings") return ["Settings"];
  if (p === "/saved") return ["Saved"];
  if (starts(p, "/practice")) {
    const slug = p.split("/")[2];
    const name = slug === "mock" ? "Mock round" : slug === "review" ? "Due today" : slug ? findLesson(slug)?.title : undefined;
    return name ? ["Practice", name] : ["Practice"];
  }
  if (starts(p, "/lesson")) {
    const [, , lesson, chapter] = p.split("/");
    const l = findLesson(lesson);
    const out = ["Course", l ? `${l.part.id} · ${l.part.title}` : "", l?.title ?? "Lesson"];
    if (chapter) out.push(l?.chapters.find((c) => c.slug === chapter)?.title ?? "Chapter");
    return out.filter(Boolean);
  }
  return ["Inference"];
}
