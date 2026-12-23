"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { dayKey, schedule, type Rating, type Schedule } from "@/lib/practice";

export const PRACTICE_KEY = "inference:practice:v1";

export type QuestionState = { done?: boolean; starred?: boolean; note?: string; at?: number };
export type Doubt = { id: string; text: string; answer: string; at: number };
export type MockResult = { at: number; correct: number; total: number };
type State = {
  q: Record<string, QuestionState>;
  reviews: Record<string, Schedule>;
  doubts: Record<string, Doubt[]>;
  mocks: MockResult[];
};
const empty: State = { q: {}, reviews: {}, doubts: {}, mocks: [] };

type Ctx = State & {
  ready: boolean;
  today: string;
  due: string[];
  setQuestion: (id: string, patch: QuestionState) => void;
  clearQuestions: (ids: string[], what: { done?: boolean; starred?: boolean; note?: boolean }) => void;
  rate: (id: string, rating: Rating) => void;
  setDoubts: (lesson: string, fn: (list: Doubt[]) => Doubt[]) => void;
  addMock: (result: MockResult) => void;
};
const C = createContext<Ctx | null>(null);

export function PracticeProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(empty);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const read = () => {
      try { setState({ ...empty, ...JSON.parse(localStorage.getItem(PRACTICE_KEY) || "{}") }); } catch {}
    };
    read();
    setReady(true);
    // Keep two open tabs from overwriting each other.
    const onStorage = (e: StorageEvent) => { if (e.key === PRACTICE_KEY) read(); };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  const save = useCallback((fn: (s: State) => State) => {
    setState((cur) => {
      const next = fn(cur);
      try { localStorage.setItem(PRACTICE_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
  }, []);

  const actions = useMemo(() => ({
    setQuestion: (id: string, patch: QuestionState) =>
      save((s) => ({ ...s, q: { ...s.q, [id]: { ...s.q[id], ...patch, at: Date.now() } } })),
    clearQuestions: (ids: string[], what: { done?: boolean; starred?: boolean; note?: boolean }) =>
      save((s) => {
        const q = { ...s.q }, reviews = { ...s.reviews };
        for (const id of ids) {
          if (!q[id]) continue;
          const item = { ...q[id] };
          if (what.done) { delete item.done; delete item.at; delete reviews[id]; }
          if (what.starred) delete item.starred;
          if (what.note) delete item.note;
          q[id] = item;
        }
        return { ...s, q, reviews };
      }),
    rate: (id: string, rating: Rating) =>
      save((s) => ({ ...s, reviews: { ...s.reviews, [id]: schedule(s.reviews[id], rating, dayKey()) } })),
    setDoubts: (lesson: string, fn: (list: Doubt[]) => Doubt[]) =>
      save((s) => ({ ...s, doubts: { ...s.doubts, [lesson]: fn(s.doubts[lesson] ?? []) } })),
    addMock: (result: MockResult) => save((s) => ({ ...s, mocks: [result, ...s.mocks].slice(0, 20) })),
  }), [save]);

  const value = useMemo<Ctx>(() => {
    const today = dayKey();
    const due = Object.entries(state.reviews).filter(([, r]) => r.due <= today).sort((a, b) => a[1].due.localeCompare(b[1].due)).map(([id]) => id);
    return { ...state, ready, today, due, ...actions };
  }, [state, ready, actions]);
  return <C.Provider value={value}>{children}</C.Provider>;
}

export function usePractice() {
  const c = useContext(C);
  if (!c) throw new Error("usePractice outside provider");
  return c;
}
