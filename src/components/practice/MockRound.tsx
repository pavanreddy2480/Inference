"use client";
import Link from "next/link";
import { CheckCircle2, Timer, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { parts } from "@/content/curriculum";
import { loadLessons, questionHref, seededShuffle, type Question } from "@/lib/practice";
import { cn } from "@/lib/ui";
import { usePractice } from "../providers/PracticeProvider";
import { Button } from "../ui/Button";
import { Chip } from "../ui/Badge";
import { ProgressBar } from "../ui/Progress";
import { Choice, LETTERS, QuestionBadges, Rich, Snippet, useOptionKeys, useOptions } from "./shared";

type Round = { questions: Question[]; picks: Record<string, string>; endsAt: number };

/** A timed, mixed round: no answers until the end. Missed questions join the review queue. */
export function MockRound() {
  const { mocks, addMock, rate, setQuestion } = usePractice();
  const [chosen, setChosen] = useState<string[]>(parts.map((p) => p.id));
  const [count, setCount] = useState(20);
  const [round, setRound] = useState<Round>();
  const [index, setIndex] = useState(0);
  const [finished, setFinished] = useState(false);
  const [left, setLeft] = useState(0);
  const [loading, setLoading] = useState(false);

  async function start() {
    setLoading(true);
    const slugs = parts.filter((p) => chosen.includes(p.id)).flatMap((p) => p.lessons.map((l) => l.slug));
    const pool = await loadLessons(slugs);
    const questions = seededShuffle(pool, `${Date.now()}`).slice(0, count);
    setRound({ questions, picks: {}, endsAt: Date.now() + count * 60_000 });
    setLeft(count * 60); setIndex(0); setFinished(false); setLoading(false);
  }

  function finish() {
    if (!round || finished) return;
    setFinished(true);
    let correct = 0;
    for (const x of round.questions) {
      if (round.picks[x.id] === x.answerId) { correct++; setQuestion(x.id, { done: true }); }
      else rate(x.id, "again");
    }
    addMock({ at: Date.now(), correct, total: round.questions.length });
    window.scrollTo({ top: 0 });
  }

  useEffect(() => {
    if (!round || finished) return;
    const tick = () => setLeft(Math.max(0, Math.round((round.endsAt - Date.now()) / 1000)));
    const timer = window.setInterval(tick, 500);
    return () => window.clearInterval(timer);
  }, [round, finished]);
  useEffect(() => { if (round && !finished && left === 0 && Date.now() >= round.endsAt) finish(); });

  const header = (
    <header className="mb-6">
      <Link href="/practice/" className="text-[12.5px] text-muted no-underline hover:text-ink">Practice</Link>
      <h1 className="font-display mt-2 text-[clamp(2rem,4vw,2.6rem)] leading-[1.08] text-ink">Mock round</h1>
    </header>
  );

  if (!round) {
    return (
      <div className="mx-auto w-full max-w-[48rem]">
        {header}
        <div className="rounded-[var(--radius-lg)] border border-line bg-card p-6 shadow-sm">
          <p className="mb-2 text-[13px] font-semibold text-ink">Parts to draw from</p>
          <div className="flex flex-wrap gap-2">
            {parts.map((p) => (
              <Chip key={p.id} active={chosen.includes(p.id)} onClick={() => setChosen((c) => (c.includes(p.id) ? c.filter((x) => x !== p.id) : [...c, p.id]))}>{p.id} · {p.title}</Chip>
            ))}
          </div>
          <p className="mt-5 mb-2 text-[13px] font-semibold text-ink">Questions</p>
          <div className="flex gap-2">{[10, 20, 30].map((n) => <Chip key={n} active={count === n} onClick={() => setCount(n)}>{n} · {n} min</Chip>)}</div>
          <Button variant="primary" className="mt-6" icon={<Timer size={15} />} disabled={!chosen.length || loading} onClick={start}>Start round</Button>
          {mocks.length ? (
            <ul className="mt-6 border-t border-line pt-3 text-[13px] text-muted">
              {mocks.slice(0, 5).map((m) => <li key={m.at} className="tabular flex justify-between py-1"><span>{new Date(m.at).toLocaleDateString()}</span><span>{m.correct}/{m.total}</span></li>)}
            </ul>
          ) : null}
        </div>
      </div>
    );
  }

  if (finished) {
    const correct = round.questions.filter((x) => round.picks[x.id] === x.answerId).length;
    return (
      <div className="mx-auto w-full max-w-[48rem]">
        {header}
        <p className="font-display text-[1.6rem] text-ink">You got {correct} of {round.questions.length}.</p>
        <p className="mt-1 text-[13.5px] text-muted">Missed questions come back in tomorrow&apos;s review.</p>
        <ol className="mt-6 flex flex-col gap-3">
          {round.questions.map((x) => {
            const ok = round.picks[x.id] === x.answerId;
            const text = (id?: string) => x.options.find((o) => o.id === id)?.text;
            return (
              <li key={x.id} className="rounded-[var(--radius-lg)] border border-line bg-card p-4 shadow-sm">
                <p className="flex items-start gap-2 text-[14.5px] font-medium text-ink">
                  {ok ? <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-success" /> : <XCircle size={17} className="mt-0.5 shrink-0 text-danger" />}
                  <span><Rich text={x.prompt} /></span>
                </p>
                <Snippet snippet={x.snippet} className="mt-2" />
                {!ok ? <p className="mt-2 text-[13.5px] text-muted">Your answer: {text(round.picks[x.id]) ? <Rich text={text(round.picks[x.id])!} /> : "none"}</p> : null}
                <p className="mt-1 text-[13.5px] text-ink">Answer: <Rich text={text(x.answerId)!} /></p>
                <p className="mt-2 text-[13.5px] leading-relaxed text-ink-soft"><Rich text={x.explanation} /></p>
                <Link href={questionHref(x.id)} prefetch={false} className="mt-2 inline-block text-[12.5px] text-muted hover:text-ink">Open question</Link>
              </li>
            );
          })}
        </ol>
        <Button variant="primary" className="mt-6" onClick={() => setRound(undefined)}>New round</Button>
      </div>
    );
  }

  const x = round.questions[index];
  const answered = Object.keys(round.picks).length;
  return (
    <div className="mx-auto w-full max-w-[48rem]">
      <div className="mb-3 flex items-center gap-3 text-[12px] text-muted">
        <span className="tabular font-medium text-ink-soft">{index + 1} / {round.questions.length}</span>
        <ProgressBar value={answered} max={round.questions.length} size="xs" className="flex-1" label="Answered" />
        <span className={cn("tabular inline-flex items-center gap-1 font-semibold", left < 60 ? "text-danger" : "text-ink-soft")}><Timer size={13} />{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</span>
      </div>
      <MockQuestion key={x.id} question={x} picked={round.picks[x.id]}
        onPick={(id) => setRound({ ...round, picks: { ...round.picks, [x.id]: id } })} />
      <nav className="mt-4 flex items-center justify-between gap-2">
        <Button size="sm" variant="ghost" disabled={index === 0} onClick={() => setIndex(index - 1)}>Previous</Button>
        <Button size="sm" variant="ghost" onClick={() => { if (window.confirm(`Finish now? ${round.questions.length - answered} unanswered.`)) finish(); }}>Finish round</Button>
        {index + 1 < round.questions.length
          ? <Button size="sm" variant="primary" onClick={() => setIndex(index + 1)}>Next</Button>
          : <Button size="sm" variant="primary" onClick={finish}>Finish</Button>}
      </nav>
    </div>
  );
}

function MockQuestion({ question, picked, onPick }: { question: Question; picked?: string; onPick: (id: string) => void }) {
  const options = useOptions(question);
  useOptionKeys(options.length, true, (i) => onPick(options[i].id));
  return (
    <article className="animate-rise rounded-[var(--radius-lg)] border border-line bg-card px-5 py-6 shadow-md sm:px-8">
      <div className="flex gap-1.5"><QuestionBadges question={question} /></div>
      <p className="font-display mt-4 text-[clamp(1.25rem,2.4vw,1.6rem)] leading-snug text-ink"><Rich text={question.prompt} /></p>
      <Snippet snippet={question.snippet} className="mt-4" />
      <fieldset className="mt-5 flex flex-col gap-2.5">
        <legend className="sr-only">Choose one answer</legend>
        {options.map((o, i) => <Choice key={o.id} name={question.id} letter={LETTERS[i]} text={o.text} state={picked === o.id ? "selected" : "idle"} checked={picked === o.id} disabled={false} keyHint={String(i + 1)} onChoose={() => onPick(o.id)} />)}
      </fieldset>
    </article>
  );
}
