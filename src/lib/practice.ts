/** The question bank and the review schedule, ported from Pondr. Safe to import on server and client. */
import type { Difficulty, QuestionBlueprint } from "@/content/questions/types";

export type { Difficulty };
export type Option = { id: string; text: string };
export type Question = {
  id: string;
  lesson: string;
  chapter: string;
  title: string;
  difficulty: Difficulty;
  prompt: string;
  snippet?: string;
  options: Option[];
  answerId: string;
  explanation: string;
};

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
/** Ids come from the lesson and the title, so adding or reordering questions keeps saved progress. */
export const questionId = (lesson: string, title: string) => `${lesson}--${slugify(title)}`;
export const lessonOf = (id: string) => id.split("--")[0];
export const questionHref = (id: string) => `/practice/${lessonOf(id)}/?q=${id.split("--")[1]}`;

/** Authoring puts the right answer first; here it moves to a fixed slot per question (as Pondr does). */
export function buildQuestions(lesson: string, rows: readonly QuestionBlueprint[]): Question[] {
  return rows.map(([title, difficulty, chapter, prompt, answer, one, two, three, explanation, snippet], index) => {
    const slot = [2, 0, 3, 1][index % 4];
    const texts = [one, two, three];
    texts.splice(slot, 0, answer);
    return {
      id: questionId(lesson, title), lesson, chapter, title, difficulty, prompt, snippet, explanation,
      options: texts.map((text, i) => ({ id: "abcd"[i], text })),
      answerId: "abcd"[slot],
    };
  });
}

export async function loadLesson(lesson: string): Promise<Question[]> {
  const rows = (await import(`@/content/questions/${lesson}`)).default as QuestionBlueprint[];
  return buildQuestions(lesson, rows);
}
export const loadLessons = async (lessons: string[]) => (await Promise.all(lessons.map(loadLesson))).flat();

function hash(value: string) {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) { h ^= value.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
/** Stable per-seed permutation. */
export function seededShuffle<T>(items: readonly T[], seed: string): T[] {
  let state = hash(seed);
  const random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/* ---- spaced repetition: Pondr's four-button SM-2 ---- */
export type Rating = "again" | "hard" | "good" | "easy";
export type Schedule = { ease: number; interval: number; reps: number; lapses: number; due: string };
export const RATINGS: Array<{ id: Rating; label: string }> = [
  { id: "again", label: "Again" }, { id: "hard", label: "Hard" }, { id: "good", label: "Good" }, { id: "easy", label: "Easy" },
];

/** Local date; the study day starts at 4 a.m. */
export function dayKey(date = new Date()) {
  const d = new Date(date.getTime() - 4 * 3_600_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function addDays(key: string, days: number) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}
export function schedule(current: Schedule | undefined, rating: Rating, today: string): Schedule {
  const ease = current?.ease ?? 2.5, interval = current?.interval ?? 0, reps = current?.reps ?? 0, lapses = current?.lapses ?? 0;
  if (rating === "again") return { ease: Math.max(1.3, ease - 0.2), interval: 1, reps: 0, lapses: lapses + 1, due: addDays(today, 1) };
  const nextEase = Math.min(3, Math.max(1.3, ease + (rating === "hard" ? -0.15 : rating === "easy" ? 0.15 : 0)));
  let next: number;
  if (reps === 0) next = rating === "hard" ? 1 : rating === "good" ? 2 : 4;
  else if (reps === 1) next = rating === "hard" ? 3 : rating === "good" ? 6 : 9;
  else next = Math.max(interval + 1, Math.round(interval * (rating === "hard" ? 1.2 : rating === "good" ? nextEase : nextEase * 1.3)));
  next = Math.min(next, 180);
  return { ease: Number(nextEase.toFixed(2)), interval: next, reps: reps + 1, lapses, due: addDays(today, next) };
}
export const formatInterval = (days: number) => (days < 30 ? `${Math.max(1, days)}d` : `${Math.round(days / 30)}mo`);
