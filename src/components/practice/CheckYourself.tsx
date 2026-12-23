"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { dayKey, loadLesson, seededShuffle, type Question } from "@/lib/practice";
import { Button } from "../ui/Button";
import { Rich, Snippet } from "./shared";

/** Pondr's "Check yourself": three questions from the chapter's set, to answer out loud. */
export function CheckYourself({ lesson, chapter }: { lesson: string; chapter: string }) {
  const [all, setAll] = useState<Question[]>([]);
  const [round, setRound] = useState(0);
  const [shown, setShown] = useState<Record<string, boolean>>({});
  useEffect(() => {
    loadLesson(lesson).then((x) => setAll(x.filter((y) => y.chapter === chapter))).catch(() => setAll([]));
  }, [lesson, chapter]);
  if (!all.length) return null;
  const order = seededShuffle(all, `${dayKey()}:${chapter}`);
  const picks = [0, 1, 2].map((i) => order[(round * 3 + i) % order.length]);

  return (
    <div className="border-t border-line pt-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[14px] font-semibold text-ink">Check yourself</p>
        <Button size="sm" variant="ghost" onClick={() => { setRound(round + 1); setShown({}); }}>Shuffle</Button>
      </div>
      <p className="text-[12.5px] text-muted">Answer out loud, then check.</p>
      <ol className="mt-3 flex flex-col gap-3">
        {picks.map((x) => (
          <li key={x.id} className="rounded-[var(--radius)] border border-line bg-panel px-4 py-3">
            <p className="text-[14.5px] leading-snug text-ink"><Rich text={x.prompt} /></p>
            <Snippet snippet={x.snippet} className="mt-2" />
            {shown[x.id] ? (
              <div className="animate-rise mt-2 text-[13.5px] leading-relaxed">
                <p className="font-medium text-success"><Rich text={x.options.find((o) => o.id === x.answerId)!.text} /></p>
                <p className="mt-1 text-ink-soft"><Rich text={x.explanation} /></p>
              </div>
            ) : (
              <button type="button" className="mt-1.5 text-[12.5px] text-muted underline underline-offset-2 hover:text-ink" onClick={() => setShown((s) => ({ ...s, [x.id]: true }))}>Show answer</button>
            )}
          </li>
        ))}
      </ol>
      <Link href={`/practice/${lesson}/#${chapter}`} prefetch={false} className="mt-3 inline-block text-[13px] font-medium text-accent-ink no-underline hover:underline">Practice all {all.length} questions on this chapter →</Link>
    </div>
  );
}
