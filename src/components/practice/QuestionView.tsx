"use client";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2, List, Maximize2, NotebookPen, Star, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { clearNoteDraft, useNoteDraft } from "@/hooks/useNoteDraft";
import { findLesson } from "@/content/curriculum";
import type { Question } from "@/lib/practice";
import { cn } from "@/lib/ui";
import { useCommand } from "../keys/KeybindingProvider";
import { useFocusMode } from "../providers/FocusModeProvider";
import { usePractice } from "../providers/PracticeProvider";
import { useSettings } from "../providers/SettingsProvider";
import { Button, buttonClass, IconButton } from "../ui/Button";
import { CommandKey } from "../ui/Badge";
import { TextArea } from "../ui/Field";
import { Choice, LETTERS, QuestionBadges, RatingBar, Rich, Snippet, useOptionKeys, useOptions, type ChoiceState } from "./shared";

export function QuestionView({ question, index, total, onGo, onList }: {
  question: Question; index: number; total: number; onGo: (index: number) => void; onList: () => void;
}) {
  const { q, setQuestion } = usePractice();
  const { settings } = useSettings();
  const focus = useFocusMode();
  const state = q[question.id];
  const lesson = findLesson(question.lesson)!;
  const chapter = lesson.chapters.find((c) => c.slug === question.chapter);
  const [selected, setSelected] = useState<string>();
  const [revealed, setRevealed] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const options = useOptions(question);
  const onAnswer = settings.reading.revealOnAnswer;
  const correctIndex = options.findIndex((o) => o.id === question.answerId);
  const right = revealed && selected === question.answerId;
  const hasPrev = index > 0, hasNext = index + 1 < total;

  function reveal(id: string | undefined) {
    if (!id || revealed) return;
    setRevealed(true);
    if (id === question.answerId) setQuestion(question.id, { done: true });
  }
  function choose(id: string) {
    if (revealed) return;
    setSelected(id);
    if (onAnswer) reveal(id);
  }

  useOptionKeys(options.length, !revealed, (i) => choose(options[i].id));
  useCommand("review.reveal", () => reveal(selected), !onAnswer && Boolean(selected) && !revealed);
  useCommand("reader.prev", () => onGo(index - 1), hasPrev);
  useCommand("reader.next", () => onGo(index + 1), hasNext);
  useCommand("focus.toggle", () => focus.setFocusMode((v) => !v));
  useEffect(() => { window.scrollTo({ top: 0 }); }, []);

  const stateOf = (id: string): ChoiceState => {
    if (!revealed) return selected === id ? "selected" : "idle";
    if (id === question.answerId) return "correct";
    return selected === id ? "wrong" : "dimmed";
  };

  return (
    <article className="mx-auto w-full max-w-[48rem]">
      <div className="mb-5 flex items-center gap-2">
        <button type="button" onClick={onList} className="inline-flex min-w-0 items-center gap-1 text-[12.5px] text-muted hover:text-ink">
          <ArrowLeft size={13} aria-hidden="true" /><span className="truncate">{lesson.title}</span>
        </button>
        <div className="ml-auto flex shrink-0 items-center gap-0.5">
          <IconButton size="sm" aria-pressed={Boolean(state?.done)} active={state?.done} label={state?.done ? "Mark open" : "Mark done"} onClick={() => setQuestion(question.id, { done: !state?.done })}>
            <CheckCircle2 size={16} className={state?.done ? "text-success" : ""} />
          </IconButton>
          <IconButton size="sm" aria-pressed={Boolean(state?.starred)} active={state?.starred} label={state?.starred ? "Unstar" : "Star"} onClick={() => setQuestion(question.id, { starred: !state?.starred })}>
            <Star size={16} className={state?.starred ? "fill-current text-warning" : ""} />
          </IconButton>
          <IconButton size="sm" aria-expanded={notesOpen} active={notesOpen || Boolean(state?.note)} label={notesOpen ? "Hide note" : state?.note ? "Show note" : "Add note"} onClick={() => setNotesOpen((v) => !v)}>
            <NotebookPen size={16} />
          </IconButton>
          <Button size="sm" variant={focus.focusMode ? "primary" : "secondary"} icon={<Maximize2 size={14} />} aria-pressed={focus.focusMode} onClick={() => focus.setFocusMode((v) => !v)} className="ml-1.5">
            <span className="hidden sm:inline">Focus</span>
          </Button>
        </div>
      </div>

      <div className="animate-rise rounded-[var(--radius-lg)] border border-line bg-card shadow-md">
        <header className="px-5 pt-5 sm:px-8 sm:pt-7">
          <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-muted">
            <span className="text-[11.5px] font-semibold uppercase tracking-[0.1em] text-accent-ink">{chapter?.title}</span>
            <span className="tabular">· Question {index + 1} of {total}</span>
            <span className="ml-auto flex items-center gap-1.5"><QuestionBadges question={question} done={state?.done} /></span>
          </div>
          <h1 className="mt-4 text-[13px] font-semibold uppercase tracking-[0.06em] text-muted">{question.title}</h1>
          <p className="font-display mt-2 text-[clamp(1.3rem,2.6vw,1.7rem)] leading-snug text-ink"><Rich text={question.prompt} /></p>
          <Snippet snippet={question.snippet} className="mt-5" />
        </header>

        <fieldset className="mt-6 flex flex-col gap-2.5 px-5 sm:px-8">
          <legend className="sr-only">Choose one answer</legend>
          {options.map((o, i) => (
            <Choice key={o.id} name={question.id} letter={LETTERS[i]} text={o.text} state={stateOf(o.id)} checked={selected === o.id}
              disabled={revealed} keyHint={revealed ? undefined : String(i + 1)} onChoose={() => choose(o.id)} />
          ))}
        </fieldset>

        {!revealed ? (
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5 pb-6 sm:px-8">
            <p className="text-[12.5px] text-muted">{onAnswer ? "Pick an answer to see the explanation." : "Pick an answer, then check it."}<span className="hidden sm:inline"> Keys 1–4 choose.</span></p>
            {!onAnswer ? <Button variant="primary" disabled={!selected} onClick={() => reveal(selected)}>Check answer</Button> : null}
          </div>
        ) : (
          <section aria-live="polite" className={cn("animate-rise mt-6 rounded-b-[var(--radius-lg)] border-t px-5 py-5 sm:px-8 sm:py-6", right ? "border-[color-mix(in_srgb,var(--success)_35%,var(--line))] bg-[color-mix(in_srgb,var(--success)_7%,var(--card))]" : "border-[color-mix(in_srgb,var(--danger)_35%,var(--line))] bg-[color-mix(in_srgb,var(--danger)_6%,var(--card))]")}>
            <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className={cn("inline-flex items-center gap-1.5 self-center", right ? "text-success" : "text-danger")}>
                {right ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
                <strong className="font-display text-[1.2rem] font-medium">{right ? "Correct." : "Incorrect."}</strong>
              </span>
              <span className="text-[13.5px] text-ink-soft">Answer {LETTERS[correctIndex]}. <Rich text={options[correctIndex].text} /></span>
            </p>
            <p className="mt-3 text-[14.5px] leading-relaxed text-ink-soft"><Rich text={question.explanation} /></p>
            <Link href={`/lesson/${question.lesson}/${question.chapter}/`} prefetch={false} className="mt-3 inline-block text-[12.5px] text-muted hover:text-ink">Read the chapter: {chapter?.title}</Link>
            <div className="mt-4 border-t border-line pt-4">
              <p className="mb-2 text-[12px] text-muted">How hard was that? This schedules a review.</p>
              <RatingBar id={question.id} onRated={() => { if (settings.reading.nextAfterRating && hasNext) onGo(index + 1); }} />
            </div>
          </section>
        )}
      </div>

      <nav className="mt-4 flex items-center justify-between gap-2" aria-label="Question navigation">
        <Button size="sm" variant="ghost" icon={<ArrowLeft size={14} />} disabled={!hasPrev} onClick={() => onGo(index - 1)}>Previous</Button>
        <div className="flex items-center gap-2">
          <button type="button" onClick={onList} className={buttonClass("ghost", "sm")}><List size={14} />Back to list</button>
          <span className="hidden items-center gap-1 md:inline-flex"><CommandKey command="reader.prev" /><CommandKey command="reader.next" /></span>
        </div>
        <Button size="sm" variant={revealed ? "primary" : "ghost"} trailing={<ArrowRight size={14} />} disabled={!hasNext} onClick={() => onGo(index + 1)}>Next</Button>
      </nav>

      {notesOpen ? <Note id={question.id} saved={state?.note ?? ""} onSave={(note) => setQuestion(question.id, { note })} /> : null}
    </article>
  );
}

function Note({ id, saved, onSave }: { id: string; saved: string; onSave: (note: string) => void }) {
  const key = `practice:${id}`;
  const [draft, setDraft] = useNoteDraft(key, saved);
  const save = (text: string) => { clearNoteDraft(key); onSave(text.trim()); };
  return (
    <section className="mt-6" aria-label="Question note">
      <TextArea value={draft} onChange={(e) => setDraft(e.currentTarget.value)} rows={4} placeholder="Why is this the answer? What did you get wrong?" aria-label="Note" />
      <div className="mt-2 flex items-center justify-end gap-2">
        <span className="mr-auto text-[12px] text-muted">{draft.trim() === saved.trim() ? (saved ? "Saved" : "") : "Not saved yet"}</span>
        <Button size="sm" variant="ghost" disabled={!saved && !draft} onClick={() => { setDraft(""); save(""); }}>Clear</Button>
        <Button size="sm" variant="primary" disabled={draft.trim() === saved.trim()} onClick={() => save(draft)}>Save note</Button>
      </div>
    </section>
  );
}
