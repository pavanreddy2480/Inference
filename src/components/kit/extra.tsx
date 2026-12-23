"use client";
/**
 * Extra teaching blocks for long-form "from zero" chapters.
 * Re-exported from "@/components/kit".
 */
import { motion, useInView } from "motion/react";
import { useRef, useState, type ReactNode } from "react";
import { palette, type Tone } from "./index";

const mix = (tone: Tone, pct: number) => `color-mix(in srgb, ${palette[tone]} ${pct}%, transparent)`;

/** A tinted aside with a custom heading. Use Analogy / Picture / Recap below instead of this directly. */
export function Note({ tone, title, icon, children }: { tone: Tone; title: string; icon?: string; children: ReactNode }) {
  return (
    <aside className="my-7 rounded-2xl border p-5 font-sans text-[0.95rem] leading-relaxed text-soft"
      style={{ borderColor: mix(tone, 40), background: mix(tone, 6) }}>
      <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-widest" style={{ color: palette[tone] }}>{icon ? `${icon} ` : ""}{title}</div>
      <div className="[&_p]:mb-2 [&_p:last-child]:mb-0">{children}</div>
    </aside>
  );
}

/** An everyday comparison ("think of it like…"). */
export function Analogy({ title = "Think of it like this", children }: { title?: string; children: ReactNode }) {
  return <Note tone="teal" title={title}>{children}</Note>;
}

/** The one picture the reader should keep in their head. */
export function Picture({ title = "Mental picture", children }: { title?: string; children: ReactNode }) {
  return <Note tone="plum" title={title}>{children}</Note>;
}

/** End-of-chapter summary: numbered takeaways. */
export function Recap({ items, title = "What to remember" }: { items: ReactNode[]; title?: string }) {
  return (
    <section className="my-10 rounded-2xl border border-line bg-card p-6 font-sans shadow-[var(--shadow-md)]">
      <div className="mb-3 text-[11px] font-semibold uppercase tracking-widest text-muted">{title}</div>
      <ol className="!m-0 !list-none space-y-3 !p-0">
        {items.map((it, i) => (
          <li key={i} className="flex gap-3 text-[0.95rem] leading-relaxed text-soft">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold" style={{ background: mix("clay", 15), color: palette.clay }}>{i + 1}</span>
            <span>{it}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** A check-yourself question with clickable choices and an explanation. */
export function Quiz({ q, choices, answer, explain }: { q: ReactNode; choices: ReactNode[]; answer: number; explain: ReactNode }) {
  const [pick, setPick] = useState<number | null>(null);
  return (
    <div className="my-8 rounded-2xl border border-line bg-sunken p-5 font-sans">
      <div className="mb-1 text-[11px] font-semibold uppercase tracking-widest text-muted">Check yourself</div>
      <div className="mb-3 text-[0.98rem] font-medium leading-relaxed text-ink">{q}</div>
      <div className="grid gap-2">
        {choices.map((c, i) => {
          const chosen = pick === i, right = i === answer, show = pick !== null;
          const tone: Tone | null = show && right ? "sage" : chosen && !right ? "clay" : null;
          return (
            <button key={i} onClick={() => setPick(i)}
              className="rounded-xl border px-4 py-2.5 text-left text-sm text-soft transition hover:bg-hover"
              style={{ borderColor: tone ? palette[tone] : "var(--line)", background: tone ? mix(tone, 10) : "var(--card)" }}>
              {c}
            </button>
          );
        })}
      </div>
      {pick !== null && (
        <motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="mt-3 text-sm leading-relaxed text-soft">
          <strong className="text-ink">{pick === answer ? "Right. " : "Not quite. "}</strong>{explain}
        </motion.div>
      )}
    </div>
  );
}

/** An inline term with a short definition shown on hover/tap. */
export function Term({ children, tip }: { children: ReactNode; tip: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-block" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button type="button" onClick={() => setOpen(!open)} className="cursor-help border-b border-dotted border-current p-0 font-[inherit] text-ink">{children}</button>
      {open && (
        <span role="tooltip" className="absolute bottom-full left-1/2 z-20 mb-2 w-64 -translate-x-1/2 rounded-xl border border-line bg-[var(--card-strong)] p-3 font-sans text-xs leading-relaxed text-soft shadow-[var(--shadow-md)]">
          {tip}
        </span>
      )}
    </span>
  );
}

/** Row of small number tiles. */
export function Stats({ items }: { items: [ReactNode, ReactNode][] }) {
  return (
    <div className={`mt-4 grid gap-2 font-sans sm:gap-3 ${["grid-cols-1", "grid-cols-2", "grid-cols-3", "grid-cols-2 sm:grid-cols-4"][Math.min(items.length, 4) - 1]}`}>
      {items.map(([k, v], i) => (
        <div key={i} className="rounded-xl bg-sunken px-1.5 py-3 text-center sm:px-3">
          <div className="text-xs text-muted">{k}</div>
          <div className="font-mono text-xs tabular-nums text-ink sm:text-sm">{v}</div>
        </div>
      ))}
    </div>
  );
}

/** Segmented control for picking one option. */
export function Choice<T extends string | number>({ options, value, onChange, label }: {
  options: { value: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; label?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 font-sans text-sm text-soft">
      {label && <span>{label}</span>}
      <div className="inline-flex flex-wrap rounded-[1.25rem] border border-line bg-sunken p-1">
        {options.map((o) => (
          <button key={String(o.value)} onClick={() => onChange(o.value)}
            className={`rounded-full px-3 py-1 transition ${o.value === value ? "bg-[var(--card-strong)] text-ink shadow-sm" : "text-muted hover:text-ink"}`}>{o.label}</button>
        ))}
      </div>
    </div>
  );
}

/**
 * Horizontal bar comparison. Bars grow when scrolled into view.
 * `log` uses a log scale (for values spanning orders of magnitude).
 */
export function Bars({ items, log = false, format = (v) => String(v), max }: {
  items: { label: ReactNode; value: number; tone?: Tone; note?: ReactNode }[]; log?: boolean; format?: (v: number) => string; max?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, margin: "-40px" });
  const m = max ?? Math.max(...items.map((i) => i.value));
  const mn = log ? Math.min(...items.map((i) => i.value)) / 2 : 0;
  const frac = (v: number) => log ? Math.max(0.02, (Math.log10(v) - Math.log10(mn)) / (Math.log10(m) - Math.log10(mn))) : v / m;
  return (
    <div ref={ref} className="space-y-3 font-sans">
      {items.map((it, i) => (
        <div key={i}>
          <div className="mb-1 flex justify-between gap-3 text-xs text-soft"><span>{it.label}</span><span className="font-mono text-ink">{format(it.value)}</span></div>
          <div className="h-5 overflow-hidden rounded-md bg-sunken">
            <motion.div className="h-full rounded-md" style={{ background: palette[it.tone ?? "clay"], opacity: 0.75 }}
              initial={{ width: 0 }} animate={{ width: seen ? `${frac(it.value) * 100}%` : 0 }} transition={{ duration: 0.8, delay: i * 0.08, ease: "easeOut" }} />
          </div>
          {it.note && <div className="mt-1 text-[11px] text-muted">{it.note}</div>}
        </div>
      ))}
      {log && <div className="text-right text-[11px] text-muted">log scale: each step is ×10</div>}
    </div>
  );
}

/**
 * A dot that travels along a list of SVG points. Plays when `play` is true
 * (wire it to a button or a Stepper step; never autoplay forever).
 */
export function Packet({ points, play, duration = 1.2, delay = 0, tone = "clay", r = 6, label }: {
  points: [number, number][]; play: boolean; duration?: number; delay?: number; tone?: Tone; r?: number; label?: string;
}) {
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  return (
    <motion.g initial={false} animate={play ? { x: xs.map((x) => x - xs[0]), y: ys.map((y) => y - ys[0]), opacity: [0, 1, 1, 0].slice(0, Math.max(2, Math.min(4, points.length))) } : { x: 0, y: 0, opacity: 0 }}
      transition={play ? { duration, delay, ease: "easeInOut" } : { duration: 0 }}>
      <circle cx={xs[0]} cy={ys[0]} r={r} fill={palette[tone]} stroke="var(--card-strong)" strokeWidth={1.5} />
      {label && <text x={xs[0]} y={ys[0] - r - 4} textAnchor="middle" fontSize={11} fontWeight={600} fill={palette[tone]}>{label}</text>}
    </motion.g>
  );
}

/** Play / replay button for one-shot animations. Returns [playing, button]. */
export function usePlay(): [number, ReactNode] {
  const [n, setN] = useState(0);
  const btn = (
    <button onClick={() => setN((x) => x + 1)} className="rounded-full border border-line2 px-3 py-1 font-sans text-sm text-soft transition hover:bg-hover">
      {n === 0 ? "▶ Play" : "↻ Replay"}
    </button>
  );
  return [n, btn];
}

/**
 * A marked place for a picture that will be drawn later.
 * `id` is a short unique name (e.g. "paged-kv-block-table"); `brief` says exactly what the picture must show.
 */
export function ImageSlot({ id, title, brief, caption }: { id: string; title: string; brief: ReactNode; caption?: ReactNode }) {
  return (
    <figure className="my-9 font-sans" data-image-slot={id}>
      <div className="rounded-2xl border-2 border-dashed border-line bg-sunken/50 p-5 sm:p-6">
        <div className="text-xs font-semibold uppercase tracking-wider text-muted">Image to come · {id}</div>
        <div className="mt-1 text-base font-semibold text-ink">{title}</div>
        <div className="mt-2 text-sm leading-relaxed text-muted">{brief}</div>
      </div>
      {caption && <figcaption className="mt-2 px-1 text-center text-sm text-muted">{caption}</figcaption>}
    </figure>
  );
}
