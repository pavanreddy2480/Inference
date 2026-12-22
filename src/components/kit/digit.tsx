"use client";
/** The reader's own handwritten digit, shared by every figure and remembered between chapters. */
import { useMemo, useRef, useSyncExternalStore, type PointerEvent } from "react";
import { rasterize, SAMPLES, type Stroke } from "@/lib/digit-net";
import { ink } from "./plate";

type Digit = { strokes: Stroke[]; sample: number | null };
const KEY = "inference:digit";
const start: Digit = { strokes: SAMPLES[3], sample: 3 };
let now: Digit = start, loaded = false;
const subs = new Set<() => void>();

function set(d: Digit) {
  now = d;
  try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* private mode: the drawing lasts for this page only */ }
  subs.forEach((f) => f());
}
function subscribe(f: () => void) {
  subs.add(f);
  if (!loaded) {
    loaded = true;
    try {
      const d = JSON.parse(localStorage.getItem(KEY) ?? "null");
      if (Array.isArray(d?.strokes) && d.strokes.flat(2).every(Number.isFinite)) { now = d; queueMicrotask(() => subs.forEach((g) => g())); }
    } catch { /* keep the sample */ }
  }
  return () => { subs.delete(f); };
}

export function useDigit() {
  const d = useSyncExternalStore(subscribe, () => now, () => start);
  const x = useMemo(() => rasterize(d.strokes), [d.strokes]);
  return { ...d, x, empty: d.strokes.length === 0 };
}

/** Square of paper to draw on with a mouse, pen or finger. */
export function DrawPad() {
  const { strokes, sample, empty } = useDigit();
  const drawing = useRef(false);
  const at = (e: PointerEvent<SVGSVGElement>): [number, number] => {
    const b = e.currentTarget.getBoundingClientRect(), c = (v: number) => +Math.max(0.03, Math.min(0.97, v)).toFixed(3);
    return [c((e.clientX - b.left) / b.width), c((e.clientY - b.top) / b.height)];
  };
  return (
    <div className="relative">
      <svg viewBox="0 0 1 1" role="img" aria-label="Drawing area. Draw a digit from 0 to 9, or choose a sample below." className="block aspect-square w-full cursor-crosshair touch-none rounded-lg ring-1 ring-[var(--line-strong)]" style={{ background: "var(--bg-sunken)" }}
        onPointerDown={(e) => { drawing.current = true; e.currentTarget.setPointerCapture(e.pointerId); set({ strokes: [...(sample === null ? strokes : []), [at(e)]], sample: null }); }}
        onPointerMove={(e) => {
          if (!drawing.current) return;
          const p = at(e), last = now.strokes[now.strokes.length - 1], q = last[last.length - 1];
          if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.012) set({ strokes: [...now.strokes.slice(0, -1), [...last, p]], sample: null });
        }}
        onPointerUp={() => { drawing.current = false; }} onPointerCancel={() => { drawing.current = false; }}>
        {strokes.map((s, i) => <path key={i} d={"M" + (s.length > 1 ? s : [s[0], s[0]]).map((p) => p.join(" ")).join("L")} fill="none" stroke="var(--ink)" strokeWidth={0.1} strokeLinecap="round" strokeLinejoin="round" />)}
      </svg>
      {empty && <div className="pointer-events-none absolute inset-0 grid place-items-center text-[0.95rem] text-muted">Draw a digit</div>}
    </div>
  );
}

export function Samples() {
  const { sample, empty } = useDigit();
  return (
    <div className="@container">
    <div className="mb-1 flex items-center justify-between gap-2 text-[0.95rem] text-muted">Draw or pick:
      <button type="button" disabled={empty} onClick={() => set({ strokes: [], sample: null })} className="min-h-9 rounded-full px-3 font-medium text-ink underline underline-offset-4 hover:bg-hover disabled:opacity-40">Clear</button>
    </div>
    <div className="grid grid-cols-5 gap-1.5 @xs:grid-cols-10" role="group" aria-label="Sample digits">
      {SAMPLES.map((s, i) => (
        <button key={i} type="button" aria-label={`Use a sample ${i}`} aria-pressed={sample === i} onClick={() => set({ strokes: s, sample: i })}
          className={`grid h-10 place-items-center rounded-md transition ${sample === i ? "bg-[var(--ink)]" : "bg-sunken hover:bg-hover"}`}>
          <svg viewBox="0 0 1 1" className="h-9 w-9 max-w-full" aria-hidden="true">{s.map((q, k) => <path key={k} d={"M" + q.map((p) => p.join(" ")).join("L")} fill="none" stroke={sample === i ? "var(--card)" : ink(0.8)} strokeWidth={0.09} strokeLinecap="round" strokeLinejoin="round" />)}</svg>
        </button>
      ))}
    </div>
    </div>
  );
}
