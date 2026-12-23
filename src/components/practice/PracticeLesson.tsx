"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, ChevronRight, Layers, List, MessageCircleQuestion, Search, Star, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { findLesson } from "@/content/curriculum";
import { loadLesson, type Question } from "@/lib/practice";
import { cn } from "@/lib/ui";
import { usePractice } from "../providers/PracticeProvider";
import { Button, ButtonLink, IconButton } from "../ui/Button";
import { Chip } from "../ui/Badge";
import { DoneCheck } from "../ui/DoneCheck";
import { Select, TextField } from "../ui/Field";
import { ProgressBar } from "../ui/Progress";
import { EmptyState, Skeleton } from "../ui/Surface";
import { Doubts } from "./Doubts";
import { QuestionView } from "./QuestionView";
import { QuizCard } from "./QuizCard";
import { difficultyText, Rich, Snippet } from "./shared";

type Progress = "all" | "open" | "done" | "starred" | "noted";
type Level = "all" | "Easy" | "Medium" | "Hard";
type View = "list" | "quiz" | "doubts";

export function PracticeLesson({ slug }: { slug: string }) {
  const lesson = findLesson(slug)!;
  const router = useRouter();
  const openSlug = useSearchParams().get("q");
  const { q, setQuestion, clearQuestions, doubts } = usePractice();
  const [questions, setQuestions] = useState<Question[]>();
  const [view, setView] = useState<View>("list");
  const [query, setQuery] = useState("");
  const [progress, setProgress] = useState<Progress>("all");
  const [level, setLevel] = useState<Level>("all");
  const [expanded, setExpanded] = useState<string>();
  const [quizId, setQuizId] = useState<string>();
  const [active, setActive] = useState(-1);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => { loadLesson(slug).then(setQuestions); }, [slug]);
  // A link from a chapter (#chapter-slug) lands on that chapter's group.
  useEffect(() => {
    if (questions && !openSlug && window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, [questions]); // eslint-disable-line react-hooks/exhaustive-deps

  const visible = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return (questions ?? []).filter((x) => {
      const s = q[x.id];
      if (progress === "open" && s?.done) return false;
      if (progress === "done" && !s?.done) return false;
      if (progress === "starred" && !s?.starred) return false;
      if (progress === "noted" && !s?.note) return false;
      if (level !== "all" && x.difficulty !== level) return false;
      const hay = `${x.title} ${x.prompt} ${x.chapter} ${s?.note ?? ""}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [questions, q, query, progress, level]);

  const openIndex = questions && openSlug ? questions.findIndex((x) => x.id === `${slug}--${openSlug}`) : -1;
  const listKeys = view === "list" && openIndex < 0;

  // Pondr's list keys: j/k move, o or Enter opens, x marks done, s stars.
  useEffect(() => {
    if (!listKeys) return;
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.defaultPrevented) return;
      const t = e.target as HTMLElement;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName) && (t as HTMLInputElement).type !== "checkbox") return;
      if (document.querySelector("dialog[open], div[role=dialog]")) return;
      const move = (n: number) => {
        const next = Math.max(0, Math.min(visible.length - 1, n));
        setActive(next);
        listRef.current?.querySelector(`[data-index="${next}"]`)?.scrollIntoView({ block: "nearest" });
      };
      const item = visible[active];
      if (e.key === "j") move(active + 1);
      else if (e.key === "k") move(active - 1);
      else if (item && (e.key === "o" || (e.key === "Enter" && t === document.body))) open(item);
      else if (item && e.key === "x") setQuestion(item.id, { done: !q[item.id]?.done });
      else if (item && e.key === "s") setQuestion(item.id, { starred: !q[item.id]?.starred });
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const open = (x: Question) => router.push(`/practice/${slug}/?q=${x.id.split("--")[1]}`);
  const toList = () => router.push(`/practice/${slug}/`);

  if (!questions) return <div className="mx-auto w-full max-w-[52rem]" aria-busy="true"><Skeleton className="mb-6 h-16 w-72" /><Skeleton className="h-96 w-full" /></div>;

  if (openIndex >= 0) {
    return <QuestionView key={questions[openIndex].id} question={questions[openIndex]} index={openIndex} total={questions.length}
      onGo={(i) => open(questions[i])} onList={toList} />;
  }

  const done = questions.filter((x) => q[x.id]?.done).length;
  const next = questions.find((x) => !q[x.id]?.done);
  const quizIndex = Math.max(0, visible.findIndex((x) => x.id === quizId));
  const quiz = visible[quizIndex];
  const goQuiz = (i: number) => setQuizId(visible[Math.max(0, Math.min(visible.length - 1, i))]?.id);
  const startQuiz = () => { setQuizId((visible.find((x) => !q[x.id]?.done) ?? visible[0])?.id); setView("quiz"); };

  return (
    <div className="mx-auto w-full max-w-[52rem]">
      <header className="mb-6">
        <Link href="/practice/" className="text-[12.5px] text-muted no-underline hover:text-ink">Practice</Link>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <h1 className="font-display text-[clamp(2rem,4vw,2.6rem)] leading-[1.08] text-ink">{lesson.title}</h1>
          <div className="flex items-center gap-4">
            <span className="tabular text-[13px] text-muted" aria-label={`${done} of ${questions.length} done`}><span className="font-semibold text-ink">{done}</span> / {questions.length}</span>
            {next ? <Button variant="primary" trailing={<ArrowRight size={15} />} onClick={() => open(next)}>{done ? "Continue" : "Start"}</Button> : null}
          </div>
        </div>
        <ProgressBar value={done} max={questions.length || 1} size="xs" className="mt-5" label={`${lesson.title} completion`} />
      </header>

      <div className="sticky top-[var(--topbar-h)] z-10 -mx-1 mb-5 bg-[color-mix(in_srgb,var(--bg)_92%,transparent)] px-1 pt-1 pb-3 backdrop-blur-md" data-focus-hide>
        <div className="flex flex-wrap items-center gap-2" role="toolbar" aria-label="Question controls">
          {view !== "doubts" ? (
            <>
              <div className="relative min-w-[12rem] flex-1 sm:max-w-[18rem]">
                <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
                <TextField type="search" value={query} onChange={(e) => setQuery(e.currentTarget.value)} placeholder="Search title or note" aria-label="Search questions" className="pl-9" />
              </div>
              <Select value={progress} onChange={(e) => setProgress(e.currentTarget.value as Progress)} aria-label="Filter by progress" className="w-auto">
                <option value="all">All</option><option value="open">Open</option><option value="done">Done</option><option value="starred">Starred</option><option value="noted">Noted</option>
              </Select>
              <Select value={level} onChange={(e) => setLevel(e.currentTarget.value as Level)} aria-label="Filter by difficulty" className="w-auto">
                <option value="all">Any level</option><option>Easy</option><option>Medium</option><option>Hard</option>
              </Select>
            </>
          ) : null}
          <div className="flex items-center gap-1.5" role="group" aria-label="View">
            <Chip active={view === "list"} onClick={() => setView("list")}><List size={13} />List</Chip>
            <Chip active={view === "quiz"} onClick={startQuiz}><Layers size={13} />Quiz</Chip>
            <Chip active={view === "doubts"} onClick={() => setView("doubts")} count={doubts[slug]?.length || undefined}><MessageCircleQuestion size={13} />Doubts</Chip>
          </div>
          {view === "list" ? (
            <Button size="sm" variant="ghost" icon={<Trash2 size={14} />} className="ml-auto" disabled={!visible.length}
              onClick={() => { if (window.confirm(`Clear done marks and review dates for the ${visible.length} questions shown? Stars and notes are kept.`)) clearQuestions(visible.map((x) => x.id), { done: true }); }}>
              Clear
            </Button>
          ) : null}
        </div>
      </div>

      {view === "doubts" ? <Doubts lesson={slug} />
        : visible.length === 0 ? (
          <EmptyState title="No matches" description="No questions match the current controls."
            action={<Button size="sm" onClick={() => { setQuery(""); setProgress("all"); setLevel("all"); }}>Reset filters</Button>} />
        ) : view === "quiz" ? (
          <QuizCard key={quiz.id} question={quiz} index={quizIndex} total={visible.length} onGo={goQuiz}
            onRated={() => { goQuiz(quizIndex + 1); }} onList={() => setView("list")} />
        ) : (
          <div ref={listRef} className="flex flex-col gap-6">
            {lesson.chapters.map((c, n) => {
              const group = visible.filter((x) => x.chapter === c.slug);
              if (!group.length) return null;
              return (
                <section key={c.slug} id={c.slug} className="scroll-mt-32" aria-label={c.title}>
                  <h2 className="mb-1 flex items-baseline justify-between gap-3 border-b border-line pb-2">
                    <Link href={`/lesson/${slug}/${c.slug}/`} prefetch={false} className="text-[14px] font-semibold text-ink no-underline hover:underline">{n + 1}. {c.title}</Link>
                    <span className="tabular text-[12px] text-muted">{group.filter((x) => q[x.id]?.done).length}/{group.length}</span>
                  </h2>
                  <div role="list">
                    {group.map((x) => {
                      const i = visible.indexOf(x);
                      return <Row key={x.id} question={x} index={i} active={active === i} expanded={expanded === x.id}
                        onToggle={() => { setActive(i); setExpanded((v) => (v === x.id ? undefined : x.id)); }} />;
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        )}
    </div>
  );
}

const reveal = "sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100";

function Row({ question, index, active, expanded, onToggle }: { question: Question; index: number; active: boolean; expanded: boolean; onToggle: () => void }) {
  const { q, setQuestion } = usePractice();
  const s = q[question.id];
  const href = `/practice/${question.lesson}/?q=${question.id.split("--")[1]}`;
  return (
    <div role="listitem" data-index={index} className={cn("group relative -mx-2 scroll-mt-40 scroll-mb-24 rounded-[var(--radius)]", active && "bg-hover before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-r before:bg-accent")}>
      <div className="flex items-center gap-3 rounded-[var(--radius)] px-2 py-2 hover:bg-hover">
        <DoneCheck checked={Boolean(s?.done)} onChange={(done) => setQuestion(question.id, { done })} label={`Mark ${question.title} complete`} />
        <button type="button" aria-expanded={expanded} onClick={onToggle} className={cn("min-w-0 flex-1 truncate text-left text-[14.5px]", s?.done ? "text-muted" : "text-ink")}>{question.title}</button>
        <IconButton size="sm" className={cn(!s?.starred && reveal)} aria-pressed={Boolean(s?.starred)} label={s?.starred ? `Unstar ${question.title}` : `Star ${question.title}`} onClick={() => setQuestion(question.id, { starred: !s?.starred })}>
          <Star size={15} className={s?.starred ? "fill-current text-warning" : ""} />
        </IconButton>
        <Link href={href} prefetch={false} aria-label={`Open ${question.title}`} className={cn("hidden size-7 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-muted hover:bg-hover hover:text-ink sm:inline-flex", reveal)}><ChevronRight size={16} /></Link>
        <span className={cn("w-14 shrink-0 text-right text-[12px]", difficultyText(question.difficulty))}>{question.difficulty}</span>
      </div>
      {expanded ? (
        <div className="animate-rise pr-4 pb-4 pl-[2.625rem]">
          <p className="font-display text-[1.08rem] leading-relaxed text-ink"><Rich text={question.prompt} /></p>
          <Snippet snippet={question.snippet} className="mt-3" />
          <div className="mt-3 flex flex-wrap gap-2">
            <ButtonLink href={href} size="sm" variant="primary">Open question</ButtonLink>
            <Button size="sm" variant="ghost" onClick={() => setQuestion(question.id, { done: !s?.done })}>{s?.done ? "Mark open" : "Mark done"}</Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
