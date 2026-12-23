"use client";
/**
 * Authoring kit for chapters. Import everything from "@/components/kit".
 * Chapter files must start with "use client".
 */
import katex from "katex";
import { motion, AnimatePresence } from "motion/react";
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";

/* ------------------------------ text blocks ------------------------------ */

export function Callout({ kind = "idea", title, children }: { kind?: "idea" | "warn" | "note"; title?: string; children: ReactNode }) {
  const s = {
    idea: ["border-clay/40 bg-clay/5", "text-clay", "Key idea"],
    warn: ["border-ochre/50 bg-ochre/5", "text-ochre", "Watch out"],
    note: ["border-blue/40 bg-blue/5", "text-blue", "Note"],
  }[kind];
  return (
    <aside className={`my-7 rounded-2xl border p-5 font-sans text-[0.95rem] leading-relaxed text-soft ${s[0]}`}>
      <div className={`mb-1 text-[11px] font-semibold uppercase tracking-widest ${s[1]}`}>{title ?? s[2]}</div>
      {children}
    </aside>
  );
}

/** LaTeX. Inline by default; pass `block` for a centred display equation. */
export function Tex({ children, block = false }: { children: string; block?: boolean }) {
  const html = useMemo(() => katex.renderToString(children, { displayMode: block, throwOnError: false }), [children, block]);
  return block
    ? <div className="my-6 overflow-x-auto text-center" dangerouslySetInnerHTML={{ __html: html }} />
    : <span dangerouslySetInnerHTML={{ __html: html }} />;
}

export function Code({ children, title }: { children: string; title?: string }) {
  return (
    <figure className="my-6 overflow-hidden rounded-xl border border-[var(--code-border)] bg-[var(--code-bg)] font-sans">
      {title && <figcaption className="border-b border-[var(--code-border)] px-4 py-1.5 font-mono text-xs text-muted">{title}</figcaption>}
      <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-6 text-ink">{children.trim()}</pre>
    </figure>
  );
}

export function Figure({ caption, children }: { caption?: ReactNode; children: ReactNode }) {
  return (
    <figure className="my-9 font-sans">
      <div className="rounded-2xl border border-line bg-card p-4 shadow-[var(--shadow-md)] sm:p-6">{children}</div>
      {caption && <figcaption className="mt-2 px-1 text-center text-sm text-muted">{caption}</figcaption>}
    </figure>
  );
}

export function DataTable({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="my-7 overflow-x-auto rounded-xl border border-line font-sans text-sm">
      <table className="w-full text-left">
        <thead className="bg-sunken text-xs uppercase tracking-wider text-muted">
          <tr>{head.map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="px-3 py-2 text-soft">{c}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------ interactions ------------------------------ */

export function Slider({ label, value, min, max, step = 1, onChange, format }: {
  label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; format?: (v: number) => string;
}) {
  return (
    <label className="grid min-w-0 grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 text-sm text-soft sm:flex">
      <span className="sm:w-36 sm:shrink-0">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} className="order-last col-span-2 h-1 w-full min-w-0 accent-[var(--clay)] sm:order-none sm:w-auto sm:flex-1" />
      <span className="shrink-0 text-right font-mono text-xs sm:w-20 tabular-nums text-ink">{format ? format(value) : value}</span>
    </label>
  );
}

export function Tabs({ tabs }: { tabs: { label: string; content: ReactNode }[] }) {
  const [i, setI] = useState(0);
  return (
    <div className="font-sans">
      <div className="mb-4 inline-flex max-w-full overflow-x-auto rounded-full border border-line bg-sunken p-1 text-sm [&>button]:shrink-0 [&>button]:whitespace-nowrap">
        {tabs.map((t, k) => (
          <button key={t.label} onClick={() => setI(k)} className={`rounded-full px-3 py-1 transition ${k === i ? "bg-[var(--card-strong)] text-ink shadow-sm" : "text-muted hover:text-ink"}`}>{t.label}</button>
        ))}
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
          {tabs[i].content}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/**
 * Step-through animation. `render(step)` returns the diagram for that step
 * (usually SVG using motion elements so changes animate). `steps[i].text` is the caption.
 */
export function Stepper({ steps, render, autoPlayMs }: {
  steps: { title: string; text?: ReactNode }[]; render: (step: number) => ReactNode; autoPlayMs?: number;
}) {
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setI((x) => (x + 1) % steps.length), autoPlayMs ?? 1800);
    return () => clearInterval(t);
  }, [playing, steps.length, autoPlayMs]);
  const btn = "shrink-0 whitespace-nowrap rounded-full border border-line2 px-3 py-1 text-sm text-soft transition hover:bg-hover disabled:opacity-40";
  return (
    <div className="font-sans">
      <div>{render(i)}</div>
      <div className="mt-4 rounded-xl bg-sunken p-4">
        <div className="text-sm font-semibold text-ink">{i + 1}. {steps[i].title}</div>
        {steps[i].text && <div className="mt-1 text-sm leading-relaxed text-soft">{steps[i].text}</div>}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button className={btn} disabled={i === 0} onClick={() => { setPlaying(false); setI(i - 1); }}>← Back</button>
        <button className={btn} onClick={() => setPlaying(!playing)}>{playing ? "Pause" : "Play"}</button>
        <button className={btn} disabled={i === steps.length - 1} onClick={() => { setPlaying(false); setI(i + 1); }}>Next →</button>
        <div className="ml-auto flex flex-wrap justify-end gap-1.5">
          {steps.map((_, k) => (
            <button key={k} aria-label={`Step ${k + 1}`} onClick={() => { setPlaying(false); setI(k); }}
              className={`h-2 rounded-full transition-all ${k === i ? "w-5 bg-clay" : "w-2 bg-line2"}`} />
          ))}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ SVG diagram helpers ------------------------------ */

export const palette = {
  clay: "var(--clay)", ochre: "var(--ochre)", sage: "var(--sage)", blue: "var(--blue)", plum: "var(--plum)", teal: "var(--teal)",
  ink: "var(--ink)", muted: "var(--muted)", line: "var(--line-strong)", card: "var(--card-strong)", sunken: "var(--bg-sunken)",
};
export type Tone = keyof typeof palette;

export function Svg({ w, h, children, label }: { w: number; h: number; children: ReactNode; label: string }) {
  return (
    <div className="svg-scroll" style={{ "--svg-min": `${Math.round(w * 0.88)}px` } as CSSProperties}>
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label} className="mx-auto block h-auto w-full" style={{ fontFamily: "var(--font-ui)" }}>
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill="var(--muted)" />
        </marker>
      </defs>
      {children}
    </svg>
    </div>
  );
}

export function Box({ x, y, w, h, label, sub, tone = "line", fill, active = true, size = 13 }: {
  x: number; y: number; w: number; h: number; label?: string; sub?: string; tone?: Tone; fill?: boolean; active?: boolean; size?: number;
}) {
  const col = palette[tone];
  return (
    <motion.g animate={{ opacity: active ? 1 : 0.3 }} transition={{ duration: 0.3 }}>
      <rect x={x} y={y} width={w} height={h} rx={10} fill={fill ? col : palette.card} fillOpacity={fill ? 0.18 : 1} stroke={col} strokeWidth={1.5} />
      {label && <text x={x + w / 2} y={y + h / 2 + (sub ? -2 : 4)} textAnchor="middle" fontSize={size} fontWeight={600} fill={palette.ink}>{label}</text>}
      {sub && <text x={x + w / 2} y={y + h / 2 + 14} textAnchor="middle" fontSize={size - 2} fill={palette.muted}>{sub}</text>}
    </motion.g>
  );
}

export function Arrow({ x1, y1, x2, y2, active = true, dashed = false, tone = "muted" }: {
  x1: number; y1: number; x2: number; y2: number; active?: boolean; dashed?: boolean; tone?: Tone;
}) {
  return (
    <motion.line x1={x1} y1={y1} x2={x2} y2={y2} stroke={palette[tone]} strokeWidth={1.8} strokeDasharray={dashed ? "5 4" : undefined}
      markerEnd="url(#arrow)" animate={{ opacity: active ? 1 : 0.25 }} transition={{ duration: 0.3 }} />
  );
}

export function Label({ x, y, children, anchor = "middle", size = 12, tone = "muted", bold = false }: {
  x: number; y: number; children: ReactNode; anchor?: "start" | "middle" | "end"; size?: number; tone?: Tone; bold?: boolean;
}) {
  return <text x={x} y={y} textAnchor={anchor} fontSize={size} fill={palette[tone]} fontWeight={bold ? 600 : 400}>{children}</text>;
}

/** A matrix drawn as a grid of cells; `hl(r,c)` may return a Tone to colour a cell. */
export function MatrixGrid({ x, y, rows, cols, cell = 22, hl, label, values }: {
  x: number; y: number; rows: number; cols: number; cell?: number; hl?: (r: number, c: number) => Tone | undefined; label?: string; values?: (r: number, c: number) => string | number;
}) {
  return (
    <g>
      {Array.from({ length: rows }).flatMap((_, r) => Array.from({ length: cols }).map((_, c) => {
        const t = hl?.(r, c);
        return (
          <g key={`${r}-${c}`}>
            <motion.rect x={x + c * cell} y={y + r * cell} width={cell - 2} height={cell - 2} rx={4}
              animate={{ fill: t ? palette[t] : palette.sunken, fillOpacity: t ? 0.55 : 1 }} stroke={palette.line} strokeWidth={0.8} transition={{ duration: 0.25 }} />
            {values && <text x={x + c * cell + (cell - 2) / 2} y={y + r * cell + cell / 2 + 3} textAnchor="middle" fontSize={cell * 0.42} fill={palette.ink}>{values(r, c)}</text>}
          </g>
        );
      }))}
      {label && <text x={x + (cols * cell) / 2} y={y - 8} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.ink}>{label}</text>}
    </g>
  );
}

/** Formats numbers like 1.2e12 -> "1.20T". */
export function fmt(n: number, unit = ""): string {
  const a = Math.abs(n);
  const [d, s] = a >= 1e15 ? [1e15, "P"] : a >= 1e12 ? [1e12, "T"] : a >= 1e9 ? [1e9, "G"] : a >= 1e6 ? [1e6, "M"] : a >= 1e3 ? [1e3, "K"] : [1, ""];
  const v = n / d;
  return `${v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2)}${s}${unit}`;
}

export * from "./extra";
export * from "./plate";
export * from "./digit";
export * from "./netview";
