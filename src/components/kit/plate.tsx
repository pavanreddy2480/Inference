"use client";
/**
 * Plates: large, quiet drawings in the page's own ink and paper.
 * One visual language for every plate, taken from the theme, so it follows light, dark and every palette:
 *   ink darkness = the size of a value · clay = pushes up (positive) · blue = pushes down (negative) · ochre = "look here"
 * Drawings are laid out in real pixels (see useWidth), so labels stay the same readable size on a phone.
 */
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";

export const ink = (v: number) => `color-mix(in srgb, var(--ink) ${(Math.max(0, Math.min(1, v)) * 100).toFixed(0)}%, var(--bg-sunken))`;
export const POS = "var(--clay)", NEG = "var(--ink-blue)", LOOK = "var(--ochre)";
/** Signed value as a colour: clay above zero, blue below, paper at zero. */
export const sign = (v: number, max = 1) => `color-mix(in srgb, ${v >= 0 ? POS : NEG} ${(Math.min(1, Math.abs(v) / max) * 100).toFixed(0)}%, var(--card-strong))`;
/** Number with a true minus sign. */
export const num = (v: number, d = 1) => { const s = Math.abs(v).toFixed(d); return (v < 0 && +s !== 0 ? "−" : "") + s; };

/** The one surface for anything set apart from the text: figures, tables, code, recap. */
export const card = "rounded-2xl bg-card shadow-[var(--shadow-md)] ring-1 ring-line";

/** The one style for every aside. The colour says what kind it is: clay = key idea, ochre = caution, blue = a picture to hold. */
export function Aside({ tone, title, children }: { tone: "clay" | "ochre" | "blue"; title: string; children: ReactNode }) {
  const color = tone === "blue" ? "var(--ink-blue)" : `var(--${tone})`;
  return (
    <aside className="my-8 rounded-r-xl border-l-[3px] bg-panel px-5 py-4 font-sans text-[0.95rem] leading-relaxed text-soft" style={{ borderColor: color }}>
      <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-widest" style={{ color }}>{title}</div>
      {children}
    </aside>
  );
}

/** The title on every figure card: the point of the drawing, in the display font. */
export function FigTitle({ children }: { children: ReactNode }) {
  return <div className="mb-5 text-[1.2rem] font-medium leading-tight tracking-tight text-ink sm:text-[1.35rem]" style={{ fontFamily: "var(--font-display)", textWrap: "balance" }}>{children}</div>;
}
/** The sentence under a drawing. */
export const figSay = "mt-5 text-[0.95rem] leading-relaxed text-soft [&_b]:font-semibold [&_b]:text-ink";

/** A drawing with a claim as its title and one live line underneath. */
export function Plate({ title, children, say, controls }: { title: string; children: ReactNode; say?: ReactNode; controls?: ReactNode }) {
  return (
    <figure className="my-10 font-sans" data-no-highlight aria-label={title}>
      <div className={`${card} p-4 sm:p-6`}>
        <FigTitle>{title}</FigTitle>
        {children}
        {controls && <div className="mt-5 flex flex-wrap items-center gap-2">{controls}</div>}
        {say && <div aria-live="polite" className="mt-4 min-h-[3.2em] text-[0.95rem] leading-relaxed text-soft [&_b]:font-semibold [&_b]:text-ink">{say}</div>}
      </div>
    </figure>
  );
}

export const ring = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]";
/** The one button style for every figure: ink when chosen, paper when not. */
export const pill = (on: boolean) => `min-h-9 max-w-full cursor-pointer rounded-full px-4 py-1.5 text-[0.92rem] font-medium leading-snug transition disabled:cursor-default disabled:opacity-40 ${ring} ${on ? "bg-[var(--ink)] text-[var(--card)]" : "bg-sunken text-ink hover:bg-hover"}`;

export function Btn({ children, onClick, main, on, disabled, label }: { children: ReactNode; onClick: () => void; main?: boolean; on?: boolean; disabled?: boolean; label?: string }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-pressed={on} aria-label={label}
      className={`min-h-10 rounded-full px-4 text-[0.95rem] font-medium transition disabled:opacity-40 ${ring} ${main || on ? "bg-[var(--ink)] text-[var(--card)]" : "bg-sunken text-ink hover:bg-hover"}`}>{children}</button>
  );
}

export function Range({ label, value, min, max, step = 1, onChange, show }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; show?: string }) {
  return (
    <label className="flex w-full items-center gap-3 text-[0.95rem] text-ink">
      <span className="shrink-0">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} aria-valuetext={show} onChange={(e) => onChange(+e.target.value)} className={`h-10 min-w-0 flex-1 accent-[var(--ink)] ${ring}`} />
      <span className="min-w-[3.2em] shrink-0 text-right font-medium tabular-nums">{show ?? value}</span>
    </label>
  );
}

/** Width of an element in pixels, so an SVG can be laid out 1:1. Starts at 600 for the static render. */
export function useWidth<E extends HTMLElement>(): [RefObject<E | null>, number] {
  const ref = useRef<E>(null);
  const [w, setW] = useState(600);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

/** An SVG drawn at the width it is given. `h` may depend on that width. */
export function Draw({ h, label, children }: { h: number | ((w: number) => number); label: string; children: (w: number, h: number) => ReactNode }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const H = typeof h === "function" ? h(w) : h;
  return (
    <div ref={ref} className="w-full">
      <svg viewBox={`0 0 ${w} ${H}`} role="img" aria-label={label} className="block w-full overflow-visible" style={{ fontFamily: "var(--font-ui)" }}>{children(w, H)}</svg>
    </div>
  );
}

export function Text({ x, y, children, size = 14, a = "middle", c = "var(--ink)", bold, halo, o }: {
  x: number; y: number; children: ReactNode; size?: number; a?: "start" | "middle" | "end"; c?: string; bold?: boolean; halo?: boolean; o?: number;
}) {
  return (
    <text x={x.toFixed(1)} y={y.toFixed(1)} fontSize={size} textAnchor={a} fill={c} fontWeight={bold ? 650 : 450} opacity={o} style={{ pointerEvents: "none", fontVariantNumeric: "tabular-nums" }}
      {...(halo ? { paintOrder: "stroke", stroke: "var(--card)", strokeWidth: 5, strokeLinejoin: "round" as const } : {})}>{children}</text>
  );
}

/** Square grid of values: `ink` for amounts, `sign` for positive and negative numbers. */
export function Cells({ x, y, s, n = 8, data, kind = "ink", max = 1, gap = 0, numbers, pick, onPick }: {
  x: number; y: number; s: number; n?: number; data: number[]; kind?: "ink" | "sign"; max?: number; gap?: number; numbers?: (v: number) => ReactNode; pick?: number | null; onPick?: (i: number) => void;
}) {
  const c = s / n;
  return (
    <g>
      {data.map((v, i) => {
        const X = x + (i % n) * c, Y = y + Math.floor(i / n) * c;
        return (
          <g key={i} onPointerEnter={onPick && (() => onPick(i))} onPointerDown={onPick && (() => onPick(i))}>
            <rect x={X.toFixed(2)} y={Y.toFixed(2)} width={(c - gap).toFixed(2)} height={(c - gap).toFixed(2)} fill={kind === "ink" ? ink(v) : sign(v, max)} />
            {numbers && <Text x={X + (c - gap) / 2} y={Y + c / 2 + c * 0.14} size={Math.round(c * 0.4)} c={kind === "ink" && v > 0.5 ? "var(--card)" : "var(--ink)"}>{numbers(v)}</Text>}
          </g>
        );
      })}
      {pick != null && <rect x={(x + (pick % n) * c - 1).toFixed(2)} y={(y + Math.floor(pick / n) * c - 1).toFixed(2)} width={(c - gap + 2).toFixed(2)} height={(c - gap + 2).toFixed(2)} fill="none" stroke={LOOK} strokeWidth={3} style={{ pointerEvents: "none" }} />}
    </g>
  );
}

/** Eases numbers toward `to` when it changes. Jumps when the reader prefers reduced motion. */
export function useEase(to: number[], ms = 700): number[] {
  const [v, setV] = useState(to);
  const cur = useRef(to), key = to.join();
  useEffect(() => {
    const goal = key.split(",").map(Number), from = cur.current;
    if (goal.every((g, i) => g === from[i])) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, t0 = performance.now();
    let raf = requestAnimationFrame(function f(t) {
      const p = calm ? 1 : Math.min(1, Math.max(0, (t - t0) / ms)), e = 1 - (1 - p) ** 3;
      cur.current = goal.map((g, i) => from[i] + (g - from[i]) * e);
      setV(cur.current);
      if (p < 1) raf = requestAnimationFrame(f);
    });
    return () => cancelAnimationFrame(raf);
  }, [key, ms]);
  return v;
}
