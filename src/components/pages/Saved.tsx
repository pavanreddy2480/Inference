"use client";
import Link from "next/link";
import { useState } from "react";
import { Bookmark, Highlighter, NotebookPen, X } from "lucide-react";
import { flatChapters, partColor } from "@/content/curriculum";
import { cn } from "@/lib/ui";
import { parseHighlights } from "../reader/Highlights";
import { useProgress } from "../providers/ProgressProvider";
import { Badge } from "../ui/Badge";
import { IconButton } from "../ui/Button";
import { SegmentedControl } from "../ui/Tabs";
import { EmptyState, PageHeader } from "../ui/Surface";

type View = "saved" | "notes";
const find = (id: string) => flatChapters.find((x) => `${x.lesson.slug}/${x.chapter.slug}` === id);

/** Chapters saved for later, and every chapter's notes and highlights in one place (Pondr's review shelf). */
export function SavedPage() {
  const { saved, setSaved, notes, ready } = useProgress();
  const [view, setView] = useState<View>("saved");
  const savedIds = Object.entries(saved).sort((a, b) => b[1] - a[1]).map(([id]) => id).filter((id) => find(id));
  const noteIds = Object.keys(notes).filter((id) => find(id) && notes[id].trim());

  return (
    <div className="stagger mx-auto w-full max-w-[52rem]">
      <PageHeader kicker="Saved" title="Come back to these"
        description="Chapters you saved for later, and the notes and highlights you made while reading. Everything stays in this browser."
        actions={
          <SegmentedControl<View> ariaLabel="View" value={view} onChange={setView}
            options={[{ value: "saved", label: `Saved · ${savedIds.length}` }, { value: "notes", label: `Notes · ${noteIds.length}` }]} />
        } />

      {!ready ? null : view === "saved" ? (
        savedIds.length === 0 ? (
          <EmptyState icon={<Bookmark />} title="Nothing saved yet"
            description="Press the bookmark at the top of any chapter (or B) to keep it here for later." />
        ) : (
          <ul className="overflow-hidden rounded-[var(--radius-lg)] border border-line bg-card shadow-sm">
            {savedIds.map((id) => {
              const x = find(id)!;
              return (
                <li key={id} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-b-0">
                  <span className="size-2 shrink-0 rounded-full" style={{ background: partColor(x.lesson.part) }} />
                  <Link href={`/lesson/${x.lesson.slug}/${x.chapter.slug}/`} className="min-w-0 flex-1 no-underline">
                    <span className="block truncate text-[14.5px] font-medium text-ink">{x.chapter.title}</span>
                    <span className="block truncate text-[12.5px] text-muted">{x.lesson.title} · {x.chapter.summary}</span>
                  </Link>
                  <IconButton size="sm" label="Remove from saved" onClick={() => setSaved(id, false)}><X size={14} /></IconButton>
                </li>
              );
            })}
          </ul>
        )
      ) : noteIds.length === 0 ? (
        <EmptyState icon={<NotebookPen />} title="No notes yet"
          description="Select any sentence in a chapter and press Highlight or Note. Your notes for every chapter collect here." />
      ) : (
        <div className="flex flex-col gap-4">
          {noteIds.map((id) => {
            const x = find(id)!;
            const quotes = parseHighlights(notes[id]);
            const own = notes[id].split(/\n\s*\n/).filter((b) => !b.trimStart().startsWith(">")).join("\n\n").trim();
            return (
              <article key={id} className="rounded-[var(--radius-lg)] border border-line bg-card p-5 shadow-sm">
                <Link href={`/lesson/${x.lesson.slug}/${x.chapter.slug}/#chapter-notes`} className="no-underline">
                  <p className="text-[11.5px] font-semibold uppercase tracking-[0.1em]" style={{ color: partColor(x.lesson.part) }}>{x.lesson.title}</p>
                  <h2 className="font-display mt-1 text-[1.35rem] leading-tight text-ink hover:underline">{x.chapter.title}</h2>
                </Link>
                {quotes.length ? (
                  <div className="mt-3 flex flex-col gap-2">
                    <Badge tone="accent" className="self-start"><Highlighter size={11} /> {quotes.length} highlight{quotes.length === 1 ? "" : "s"}</Badge>
                    {quotes.map((q, i) => (
                      <blockquote key={i} className="font-display border-l-2 border-accent pl-3 text-[15.5px] leading-relaxed text-ink-soft italic">{q}</blockquote>
                    ))}
                  </div>
                ) : null}
                {own ? <p className={cn("text-[13.5px] leading-relaxed whitespace-pre-wrap text-muted", quotes.length && "mt-3 border-t border-line pt-3")}>{own}</p> : null}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
