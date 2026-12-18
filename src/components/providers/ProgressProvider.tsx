"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { allLessons, flatChapters, parts } from "@/content/curriculum";

const KEY = "inference:progress:v2";
/** done/saved: chapter id → time. notes: chapter id → Markdown (highlights are `>` quote blocks). */
type State = { done: Record<string, number>; recent: string[]; saved: Record<string, number>; notes: Record<string, string> };
const empty: State = { done: {}, recent: [], saved: {}, notes: {} };

type Ctx = {
  ready: boolean;
  isDone: (id: string) => boolean;
  setDone: (id: string, done: boolean) => void;
  visit: (id: string) => void;
  recent: string[];
  isSaved: (id: string) => boolean;
  setSaved: (id: string, saved: boolean) => void;
  saved: Record<string, number>;
  notesFor: (id: string) => string;
  setNotes: (id: string, notes: string) => void;
  notes: Record<string, string>;
  total: number;
  completed: number;
  lessonDone: (lessonSlug: string) => { done: number; total: number };
  partDone: (partId: string) => { done: number; total: number; percent: number };
  next: { lesson: string; chapter: string; title: string } | null;
};
const C = createContext<Ctx | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(empty);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try { setState({ ...empty, ...JSON.parse(localStorage.getItem(KEY) || "{}") }); } catch {}
    setReady(true);
  }, []);
  const save = useCallback((fn: (s: State) => State) => {
    setState((cur) => { const n = fn(cur); localStorage.setItem(KEY, JSON.stringify(n)); return n; });
  }, []);
  const setDone = useCallback((id: string, done: boolean) => save((s) => {
    const d = { ...s.done }; if (done) d[id] = Date.now(); else delete d[id];
    return { ...s, done: d };
  }), [save]);
  const setSaved = useCallback((id: string, on: boolean) => save((s) => {
    const d = { ...s.saved }; if (on) d[id] = Date.now(); else delete d[id];
    return { ...s, saved: d };
  }), [save]);
  const setNotes = useCallback((id: string, text: string) => save((s) => {
    const d = { ...s.notes }; if (text.trim()) d[id] = text; else delete d[id];
    return { ...s, notes: d };
  }), [save]);
  const visit = useCallback((id: string) => save((s) => ({ ...s, recent: [id, ...s.recent.filter((x) => x !== id)].slice(0, 12) })), [save]);

  const value = useMemo<Ctx>(() => {
    const isDone = (id: string) => !!state.done[id];
    const lessonDone = (slug: string) => {
      const l = allLessons.find((x) => x.slug === slug);
      const total = l?.chapters.length ?? 0;
      return { done: l ? l.chapters.filter((c) => isDone(`${slug}/${c.slug}`)).length : 0, total };
    };
    const partDone = (id: string) => {
      const p = parts.find((x) => x.id === id);
      let done = 0, total = 0;
      p?.lessons.forEach((l) => { const r = lessonDone(l.slug); done += r.done; total += r.total; });
      return { done, total, percent: total ? Math.round((done / total) * 100) : 0 };
    };
    const first = flatChapters.find((x) => !isDone(`${x.lesson.slug}/${x.chapter.slug}`));
    return {
      ready, isDone, setDone, visit, recent: state.recent,
      isSaved: (id: string) => !!state.saved[id], setSaved, saved: state.saved,
      notesFor: (id: string) => state.notes[id] ?? "", setNotes, notes: state.notes,
      total: flatChapters.length, completed: Object.keys(state.done).length,
      lessonDone, partDone,
      next: first ? { lesson: first.lesson.slug, chapter: first.chapter.slug, title: first.chapter.title } : null,
    };
  }, [state, ready, setDone, visit, setSaved, setNotes]);
  return <C.Provider value={value}>{children}</C.Provider>;
}
export function useProgress() {
  const c = useContext(C);
  if (!c) throw new Error("useProgress outside provider");
  return c;
}
