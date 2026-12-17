"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { parts, lessonNumber } from "@/content/curriculum";
import { useProgress } from "@/lib/progress";

export function Sidebar() {
  const path = usePathname() || "";
  const { read } = useProgress();
  const [open, setOpen] = useState(false);
  const activeLesson = path.split("/")[2];

  const nav = (
    <nav className="space-y-6 pb-16">
      {parts.map((p) => (
        <div key={p.id}>
          <div className="px-2 mb-1 text-[11px] font-semibold tracking-widest uppercase text-muted">
            {p.id} · {p.title}
          </div>
          <ul>
            {p.lessons.map((l) => {
              const isActive = l.slug === activeLesson;
              const done = l.chapters.filter((c) => read[`${l.slug}/${c.slug}`]).length;
              return (
                <li key={l.slug}>
                  <Link
                    href={`/lesson/${l.slug}/`}
                    onClick={() => setOpen(false)}
                    className={`flex items-baseline gap-2 rounded-lg px-2 py-1.5 text-sm transition ${
                      isActive ? "bg-hover text-ink font-medium" : "text-soft hover:bg-hover"
                    }`}
                  >
                    <span className="w-5 shrink-0 text-xs tabular-nums text-muted">{lessonNumber(l.slug)}</span>
                    <span className="flex-1">{l.title}</span>
                    {done > 0 && <span className="text-[10px] text-sage tabular-nums">{done}/{l.chapters.length}</span>}
                  </Link>
                  {isActive && (
                    <ul className="ml-7 mt-1 mb-2 border-l border-line pl-3 space-y-0.5">
                      {l.chapters.map((c) => {
                        const href = `/lesson/${l.slug}/${c.slug}/`;
                        const here = path === href;
                        return (
                          <li key={c.slug}>
                            <Link href={href} onClick={() => setOpen(false)}
                              className={`block py-1 text-[13px] ${here ? "text-clay font-medium" : "text-muted hover:text-ink"}`}>
                              {read[`${l.slug}/${c.slug}`] ? "✓ " : ""}{c.title}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  return (
    <>
      <button onClick={() => setOpen(!open)} className="lg:hidden fixed bottom-4 right-4 z-40 rounded-full bg-ink text-bg px-4 py-2 text-sm shadow-lg">
        {open ? "Close" : "Contents"}
      </button>
      <aside className={`${open ? "fixed inset-0 z-30 bg-bg p-4 pt-20 overflow-y-auto" : "hidden"} lg:block lg:sticky lg:top-14 lg:h-[calc(100vh-3.5rem)] lg:w-72 lg:shrink-0 lg:overflow-y-auto lg:border-r lg:border-line lg:p-4`}>
        {nav}
      </aside>
    </>
  );
}
