"use client";
import { Check, X } from "lucide-react";
import { Fragment, useEffect, useMemo, useRef } from "react";
import { formatInterval, RATINGS, schedule, seededShuffle, type Difficulty, type Question, type Rating } from "@/lib/practice";
import { cn } from "@/lib/ui";
import { useCommand } from "../keys/KeybindingProvider";
import { usePractice } from "../providers/PracticeProvider";
import { useSettings } from "../providers/SettingsProvider";
import { Badge, Kbd } from "../ui/Badge";

export const LETTERS = ["A", "B", "C", "D"];
export const difficultyTone = (d: Difficulty) => (d === "Easy" ? "success" : d === "Hard" ? "danger" : "warning") as "success" | "danger" | "warning";
export const difficultyText = (d: Difficulty) => (d === "Easy" ? "text-success" : d === "Hard" ? "text-danger" : "text-warning");

/** Plain text with optional `inline code`. */
export function Rich({ text }: { text: string }) {
  return <>{text.split(/`([^`]+)`/g).map((part, i) => (i % 2 ? <code key={i} className="rounded bg-hover px-1 py-0.5 font-mono text-[0.88em]">{part}</code> : <Fragment key={i}>{part}</Fragment>))}</>;
}

export function Snippet({ snippet, className }: { snippet?: string; className?: string }) {
  if (!snippet) return null;
  return (
    <pre className={cn("overflow-x-auto rounded-[var(--radius)] border border-line bg-bg-sunken px-4 py-3.5 font-mono text-[13px] leading-[1.6] whitespace-pre-wrap text-ink", className)}>
      <code>{snippet}</code>
    </pre>
  );
}

export function useOptions(question: Question) {
  const { settings } = useSettings();
  const shuffle = settings.reading.shuffleOptions;
  return useMemo(() => (shuffle ? seededShuffle(question.options, question.id) : question.options), [question, shuffle]);
}

export type ChoiceState = "idle" | "selected" | "correct" | "wrong" | "dimmed";
const cardTone: Record<ChoiceState, string> = {
  idle: "cursor-pointer border-line bg-card hover:border-line-strong hover:bg-hover",
  selected: "cursor-pointer border-[color-mix(in_srgb,var(--accent)_55%,var(--line))] bg-accent-soft shadow-[0_0_0_1px_color-mix(in_srgb,var(--accent)_40%,transparent)]",
  correct: "border-[color-mix(in_srgb,var(--success)_55%,var(--line))] bg-success-soft",
  wrong: "border-[color-mix(in_srgb,var(--danger)_55%,var(--line))] bg-danger-soft",
  dimmed: "border-line bg-card opacity-60",
};
const letterTone: Record<ChoiceState, string> = {
  idle: "border border-line-strong bg-bg text-ink-soft group-hover:border-ink-soft",
  selected: "bg-ink text-bg",
  correct: "bg-success text-bg",
  wrong: "bg-danger text-bg",
  dimmed: "border border-line bg-bg text-muted",
};

export function Choice({ name, letter, text, state, checked, disabled, keyHint, onChoose }: {
  name: string; letter: string; text: string; state: ChoiceState; checked: boolean; disabled: boolean; keyHint?: string; onChoose: () => void;
}) {
  return (
    <label className={cn("group relative flex min-h-14 items-start gap-3.5 rounded-[var(--radius-lg)] border px-4 py-3.5 transition-[background,border-color,box-shadow,opacity] duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--accent)]", cardTone[state])}>
      <input className="sr-only" type="radio" name={name} checked={checked} disabled={disabled} onChange={onChoose} />
      <span className={cn("grid size-8 shrink-0 place-items-center rounded-[var(--radius-sm)] font-mono text-[13px] font-semibold", letterTone[state])}>{letter}</span>
      <span className="min-w-0 flex-1 self-center text-[14.5px] leading-relaxed text-ink [overflow-wrap:anywhere]"><Rich text={text} /></span>
      {state === "correct" ? <Check size={18} strokeWidth={2.5} className="mt-1.5 shrink-0 text-success" aria-label="Correct answer" />
        : state === "wrong" ? <X size={18} strokeWidth={2.5} className="mt-1.5 shrink-0 text-danger" aria-label="Your answer" />
        : keyHint ? <span className="mt-1.5 hidden sm:inline-flex"><Kbd>{keyHint}</Kbd></span> : null}
    </label>
  );
}

/** 1–4 or A–D pick an option. Off after answering, when 1–4 rate recall instead. */
export function useOptionKeys(count: number, enabled: boolean, onPick: (index: number) => void) {
  const pick = useRef(onPick);
  useEffect(() => { pick.current = onPick; }, [onPick]);
  useEffect(() => {
    if (!enabled) return;
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.repeat) return;
      const t = e.target as HTMLElement;
      if (t.tagName === "TEXTAREA" || (t.tagName === "INPUT" && !["radio", "checkbox"].includes((t as HTMLInputElement).type))) return;
      if (document.querySelector("dialog[open], div[role=dialog]")) return;
      const key = e.key.toLowerCase();
      const index = /^[1-9]$/.test(key) ? Number(key) - 1 : /^[a-d]$/.test(key) ? key.charCodeAt(0) - 97 : -1;
      if (index < 0 || index >= count) return;
      // Deferred so that two-key chords such as "g c" win over a bare letter.
      window.setTimeout(() => { if (!e.defaultPrevented) pick.current(index); }, 0);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [count, enabled]);
}

const rateTone: Record<Rating, string> = {
  again: "hover:border-[color-mix(in_srgb,var(--danger)_45%,var(--line))] hover:bg-danger-soft",
  hard: "hover:border-[color-mix(in_srgb,var(--warning)_45%,var(--line))] hover:bg-warning-soft",
  good: "hover:border-[color-mix(in_srgb,var(--success)_45%,var(--line))] hover:bg-success-soft",
  easy: "hover:border-[color-mix(in_srgb,var(--info)_45%,var(--line))] hover:bg-info-soft",
};

export function RatingBar({ id, onRated }: { id: string; onRated?: (rating: Rating) => void }) {
  const { reviews, today, rate } = usePractice();
  const choose = (r: Rating) => { rate(id, r); onRated?.(r); };
  useCommand("review.again", () => choose("again"));
  useCommand("review.hard", () => choose("hard"));
  useCommand("review.good", () => choose("good"));
  useCommand("review.easy", () => choose("easy"));
  return (
    <div className="grid grid-cols-4 gap-2" role="group" aria-label="Rate your recall">
      {RATINGS.map((r, i) => (
        <button key={r.id} type="button" onClick={() => choose(r.id)}
          className={cn("flex h-16 flex-col items-center justify-center gap-0.5 rounded-[var(--radius)] border border-line bg-card transition-colors", rateTone[r.id])}>
          <span className="text-[13.5px] font-semibold text-ink">{r.label}</span>
          <span className="tabular flex items-center gap-1.5 text-[11.5px] text-muted">
            {formatInterval(schedule(reviews[id], r.id, today).interval)}
            <Kbd className="hidden sm:inline-flex">{i + 1}</Kbd>
          </span>
        </button>
      ))}
    </div>
  );
}

export function QuestionBadges({ question, done }: { question: Question; done?: boolean }) {
  return (
    <>
      <Badge tone="accent">MCQ</Badge>
      <Badge tone={difficultyTone(question.difficulty)}>{question.difficulty}</Badge>
      {done ? <Badge tone="success">Done</Badge> : null}
    </>
  );
}
