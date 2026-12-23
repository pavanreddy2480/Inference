"use client";
import { ArrowLeft, ArrowRight, Check, Eye, List, SquareArrowOutUpRight } from "lucide-react";
import { useState } from "react";
import type { Question, Rating } from "@/lib/practice";
import { cn } from "@/lib/ui";
import { useCommand } from "../keys/KeybindingProvider";
import { usePractice } from "../providers/PracticeProvider";
import { Button, ButtonLink } from "../ui/Button";
import { CommandKey } from "../ui/Badge";
import { ProgressBar } from "../ui/Progress";
import { questionHref } from "@/lib/practice";
import { LETTERS, QuestionBadges, RatingBar, Rich, Snippet, useOptions } from "./shared";

/** Flashcard pass: answer in your head, reveal, then rate. Mount with key={question.id}. */
export function QuizCard({ question, index, total, onGo, onRated, onList }: {
  question: Question; index: number; total: number; onGo: (i: number) => void; onRated: (r: Rating) => void; onList: () => void;
}) {
  const { q, setQuestion } = usePractice();
  const [revealed, setRevealed] = useState(false);
  const options = useOptions(question);
  useCommand("review.reveal", () => setRevealed(true), !revealed);
  useCommand("reader.prev", () => onGo(index - 1), index > 0);
  useCommand("reader.next", () => onGo(index + 1), index + 1 < total);

  return (
    <section className="mx-auto w-full max-w-[48rem]" aria-label="Quiz card">
      <div className="mb-3 flex items-center gap-3 text-[12px] text-muted">
        <span className="tabular font-medium text-ink-soft">{index + 1} / {total}</span>
        <ProgressBar value={index + 1} max={total} size="xs" className="flex-1" label="Quiz progress" />
      </div>
      <article className="animate-rise rounded-[var(--radius-lg)] border border-line bg-card shadow-md">
        <div className="px-5 pt-5 pb-6 sm:px-8 sm:pt-7">
          <div className="flex flex-wrap items-center gap-1.5"><QuestionBadges question={question} done={q[question.id]?.done} /></div>
          <h2 className="mt-4 text-[13px] font-semibold uppercase tracking-[0.06em] text-muted">{question.title}</h2>
          <p className="font-display mt-2 text-[clamp(1.25rem,2.4vw,1.6rem)] leading-snug text-ink"><Rich text={question.prompt} /></p>
          <Snippet snippet={question.snippet} className="mt-5" />
          <ol className="mt-5 grid gap-2" aria-label="Options">
            {options.map((o, i) => {
              const correct = revealed && o.id === question.answerId;
              return (
                <li key={o.id} className={cn("flex items-start gap-3 rounded-[var(--radius)] border px-3.5 py-2.5 text-[14.5px] leading-snug", correct ? "border-[color-mix(in_srgb,var(--success)_45%,var(--line))] bg-success-soft text-ink" : revealed ? "border-line text-muted" : "border-line text-ink-soft")}>
                  <span className={cn("grid size-6 shrink-0 place-items-center rounded-full border text-[11.5px] font-semibold", correct ? "border-success bg-success text-bg" : "border-line-strong text-muted")}>
                    {correct ? <Check size={13} strokeWidth={3} /> : LETTERS[i]}
                  </span>
                  <span><Rich text={o.text} />{correct ? <span className="sr-only"> (correct answer)</span> : null}</span>
                </li>
              );
            })}
          </ol>
        </div>
        {revealed ? (
          <div className="animate-rise rounded-b-[var(--radius-lg)] border-t border-line bg-bg-sunken px-5 py-5 sm:px-8" aria-live="polite">
            <p className="mb-2 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-muted">Explanation</p>
            <p className="text-[14.5px] leading-relaxed text-ink-soft"><Rich text={question.explanation} /></p>
            <p className="mt-5 mb-2 text-[12px] text-muted">How well did you recall it? Again keeps it open; the rest mark it done.</p>
            <RatingBar id={question.id} onRated={(r) => { setQuestion(question.id, { done: r !== "again" }); onRated(r); }} />
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-4 sm:px-8">
            <span className="text-[12.5px] text-muted">Answer in your head first.</span>
            <Button variant="primary" icon={<Eye size={15} />} onClick={() => setRevealed(true)} trailing={<span className="hidden sm:inline-flex"><CommandKey command="review.reveal" /></span>}>Reveal</Button>
          </div>
        )}
      </article>
      <nav className="mt-4 flex items-center justify-between gap-2" aria-label="Quiz navigation">
        <Button size="sm" variant="ghost" icon={<ArrowLeft size={14} />} disabled={index === 0} onClick={() => onGo(index - 1)}>Previous</Button>
        <div className="flex items-center gap-1">
          <Button size="sm" variant="ghost" icon={<List size={14} />} onClick={onList}><span className="sr-only sm:not-sr-only">Back to list</span></Button>
          <ButtonLink href={questionHref(question.id)} size="sm" variant="ghost" icon={<SquareArrowOutUpRight size={14} />}><span className="sr-only sm:not-sr-only">Open</span></ButtonLink>
        </div>
        <Button size="sm" variant="ghost" trailing={<ArrowRight size={14} />} disabled={index + 1 >= total} onClick={() => onGo(index + 1)}>Next</Button>
      </nav>
    </section>
  );
}
