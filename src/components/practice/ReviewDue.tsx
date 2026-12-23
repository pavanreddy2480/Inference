"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { allLessons } from "@/content/curriculum";
import { lessonOf, loadLessons, type Question } from "@/lib/practice";
import { usePractice } from "../providers/PracticeProvider";
import { ButtonLink } from "../ui/Button";
import { EmptyState, Skeleton } from "../ui/Surface";
import { QuizCard } from "./QuizCard";

/** Due cards, one at a time. The queue is fixed when the page opens, so rating doesn't shift it. */
export function ReviewDue() {
  const { due, ready } = usePractice();
  const [queue, setQueue] = useState<Question[]>();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!ready || queue) return;
    const known = new Set(allLessons.map((l) => l.slug));
    const ids = due.filter((id) => known.has(lessonOf(id)));
    loadLessons([...new Set(ids.map(lessonOf))]).then((all) => {
      const byId = new Map(all.map((x) => [x.id, x]));
      setQueue(ids.map((id) => byId.get(id)).filter((x): x is Question => Boolean(x)));
    });
  }, [ready, due, queue]);

  const current = queue?.[index];
  return (
    <div className="mx-auto w-full max-w-[48rem]">
      <header className="mb-6">
        <Link href="/practice/" className="text-[12.5px] text-muted no-underline hover:text-ink">Practice</Link>
        <h1 className="font-display mt-2 text-[clamp(2rem,4vw,2.6rem)] leading-[1.08] text-ink">Due today</h1>
      </header>
      {!queue ? <Skeleton className="h-96 w-full" />
        : current ? <QuizCard key={current.id} question={current} index={index} total={queue.length} onGo={setIndex} onRated={() => setIndex((i) => i + 1)} onList={() => history.back()} />
        : <EmptyState title={queue.length ? "All reviewed" : "Nothing due"} description={queue.length ? `You went through ${queue.length} card${queue.length === 1 ? "" : "s"}.` : "Answer a question and rate it, and it comes back here when it is time to see it again."}
            action={<ButtonLink href="/practice/" variant="primary">Back to practice</ButtonLink>} />}
    </div>
  );
}
