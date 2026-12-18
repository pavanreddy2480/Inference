import { BookOpen, Bookmark, Home, Settings, type LucideIcon } from "lucide-react";
import { findLesson, findPart } from "@/content/curriculum";

export type NavItem = { id: string; href: string; label: string; icon: LucideIcon; match: (p: string) => boolean };
export const starts = (p: string, base: string) => p === base || p.startsWith(`${base}/`);

export const PRIMARY_NAV: NavItem[] = [
  { id: "today", href: "/", label: "Today", icon: Home, match: (p) => p === "/" },
  { id: "learn", href: "/learn", label: "Learn", icon: BookOpen, match: (p) => p === "/learn" || starts(p, "/part") || starts(p, "/lesson") },
  { id: "saved", href: "/saved", label: "Saved", icon: Bookmark, match: (p) => starts(p, "/saved") },
];
export const SECONDARY_NAV: NavItem[] = [
  { id: "settings", href: "/settings", label: "Settings", icon: Settings, match: (p) => starts(p, "/settings") },
];

export const isReaderPath = (p: string) => /^\/lesson\/[^/]+\/[^/]+\/?$/.test(p);

export function crumbs(pathname: string): string[] {
  const p = pathname.replace(/\/$/, "") || "/";
  if (p === "/") return ["Today"];
  if (p === "/learn") return ["Learn"];
  if (p === "/settings") return ["Settings"];
  if (p === "/saved") return ["Saved"];
  if (starts(p, "/part")) { const part = findPart(p.split("/")[2]); return ["Learn", part ? `${part.id} · ${part.title}` : "Part"]; }
  if (starts(p, "/lesson")) {
    const [, , lesson, chapter] = p.split("/");
    const l = findLesson(lesson);
    const out = ["Learn", l ? `${l.part.id} · ${l.part.title}` : "", l?.title ?? "Lesson"];
    if (chapter) out.push(l?.chapters.find((c) => c.slug === chapter)?.title ?? "Chapter");
    return out.filter(Boolean);
  }
  return ["Inference"];
}
