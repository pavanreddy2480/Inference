"use client";
/**
 * Scene kit: bold, full-colour interactive drawings.
 * Each Scene has one flat ground colour, one paler stage, labels on the parts (no legends),
 * big controls, and one live sentence that says what just happened.
 * Scenes keep their own colours in light and dark mode, so hex values live here and in scene drawings only.
 */
import "@fontsource-variable/red-hat-display";
import "@fontsource-variable/red-hat-text";
import "@fontsource-variable/sofia-sans-semi-condensed";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

export const grounds = {
  sky: { b: "#cfe4ff", i: "#10203a", s: "#e8f2ff" },
  night: { b: "#101014", i: "#ffffff", s: "#1b1b22" },
  pink: { b: "#f6d3e3", i: "#3a0f28", s: "#fbeaf2" },
  paper: { b: "#ffffff", i: "#15151c", s: "#f1f1f7" },
  plum: { b: "#3b1c52", i: "#ffffff", s: "#28103a" },
  teal: { b: "#0d5f59", i: "#ffffff", s: "#f1e3c2" },
  yellow: { b: "#ffd440", i: "#1c1600", s: "#ffe48a" },
  coral: { b: "#ff7a59", i: "#1d0a04", s: "#ff7a59" },
} as const;
export type Ground = keyof typeof grounds;

const DISPLAY = '"Red Hat Display Variable", var(--font-ui)';
const BODY = '"Red Hat Text Variable", var(--font-ui)';
const LABEL = '"Sofia Sans Semi Condensed Variable", var(--font-ui)';

/** Width of every stage's viewBox. Keep text at 18 or more so it reads on a phone. */
export const SW = 540;

export function Scene({ ground, title, hint, say, controls, children }: {
  ground: Ground; title: string; hint: ReactNode; say?: ReactNode; controls?: ReactNode; children: ReactNode;
}) {
  const g = grounds[ground], dark = g.i === "#ffffff";
  return (
    <figure className="my-10 max-sm:-mx-3" data-no-highlight>
      <div className={`rounded-2xl p-4 sm:p-7 ${ground === "paper" ? "border border-line" : ""}`}
        style={{ background: g.b, color: g.i, fontFamily: BODY, colorScheme: dark ? "dark" : "light", "--si": g.i, "--sb": g.b } as CSSProperties}>
        <div style={{ fontFamily: DISPLAY, fontWeight: 800, lineHeight: 1.08, textWrap: "balance" }} className="text-[1.6rem] sm:text-[2rem]">{title}</div>
        <div className="mb-4 mt-2 text-[1rem] leading-normal">{hint}</div>
        {children}
        {controls && <div className="mt-4 space-y-1">{controls}</div>}
        {say && <div aria-live="polite" className="mt-3 min-h-[4.5em] text-[1.05rem] font-semibold leading-normal">{say}</div>}
      </div>
    </figure>
  );
}

/** The drawing area. `cam` = [x, y, width] moves and zooms the view. */
export function Stage({ ground, h, label, cam, children, svgRef, ...rest }: {
  ground: Ground; h: number; label: string; cam?: number[]; children: ReactNode; svgRef?: React.Ref<SVGSVGElement>;
} & Omit<React.SVGProps<SVGSVGElement>, "ref" | "label">) {
  const [x, y, w] = cam ?? [0, 0, SW];
  return (
    <svg ref={svgRef} role="img" aria-label={label} viewBox={[x, y, w, (w * h) / SW].map((v) => v.toFixed(1)).join(" ")}
      className="block w-full rounded-lg" {...rest}
      style={{ background: grounds[ground].s, aspectRatio: `${SW}/${h}`, fontFamily: LABEL, fontWeight: 700, ...rest.style }}>
      {children}
    </svg>
  );
}

/** Stage text. `halo` paints an outline in that colour so labels can sit on the drawing. */
export function T({ x, y, children, size = 19, a = "middle", fill = "currentColor", halo, hw = 5, o }: {
  x: number; y: number; children: ReactNode; size?: number; a?: "start" | "middle" | "end"; fill?: string; halo?: string; hw?: number; o?: number;
}) {
  return (
    <text x={x.toFixed(1)} y={y.toFixed(1)} fontSize={size.toFixed(1)} textAnchor={a} fill={fill} opacity={o} style={{ pointerEvents: "none", userSelect: "none" }}
      {...(halo ? { paintOrder: "stroke", stroke: halo, strokeWidth: hw, strokeLinejoin: "round" as const } : {})}>{children}</text>
  );
}

const focus = "focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-[#2f6bff]";

export function SButton({ children, onClick, pressed, disabled }: { children: ReactNode; onClick: () => void; pressed?: boolean; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-pressed={pressed}
      className={`min-h-11 rounded-md border-2 px-4 text-[1rem] font-semibold transition-opacity disabled:opacity-40 ${focus}`}
      style={{ borderColor: "var(--si)", background: pressed ? "var(--si)" : "transparent", color: pressed ? "var(--sb)" : "var(--si)" }}>{children}</button>
  );
}
export const SRow = ({ children }: { children: ReactNode }) => <div className="flex flex-wrap gap-2 pb-1">{children}</div>;

/** One-of-many switch drawn as buttons. */
export function SPick<V extends string | number>({ options, value, onChange }: { options: [V, string][]; value: V; onChange: (v: V) => void }) {
  return <SRow>{options.map(([v, l]) => <SButton key={v} pressed={v === value} onClick={() => onChange(v)}>{l}</SButton>)}</SRow>;
}

export function SSlider({ label, value, min, max, step = 1, onChange, show }: {
  label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; show?: string;
}) {
  return (
    <label className="grid grid-cols-[5.6em_minmax(0,1fr)_4.4em] sm:grid-cols-[7.5em_minmax(0,1fr)_4.6em] items-center gap-x-3 text-[1rem] font-semibold leading-tight">
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} aria-valuetext={show} onChange={(e) => onChange(+e.target.value)}
        className={`m-0 h-11 w-full ${focus}`} style={{ accentColor: "var(--si)" }} />
      <span className="text-right tabular-nums">{show ?? value}</span>
    </label>
  );
}

/** Big paragraph whose DragNumbers are the controls. */
export const Sentence = ({ children }: { children: ReactNode }) => (
  <div style={{ fontFamily: DISPLAY, fontWeight: 800 }} className="text-[1.4rem] leading-[1.55] sm:text-[1.75rem]">{children}</div>
);

/** A number inside a sentence. Drag sideways or use the arrow keys. */
export function DragNumber({ options, value, onChange, format, label }: {
  options: number[]; value: number; onChange: (v: number) => void; format: (v: number) => string; label: string;
}) {
  const d = useRef<[number, number] | null>(null);
  const at = options.indexOf(value);
  const go = (i: number) => onChange(options[Math.max(0, Math.min(options.length - 1, i))]);
  const px = Math.max(6, Math.min(26, 260 / options.length));
  return (
    <span role="slider" tabIndex={0} aria-label={label} aria-valuemin={0} aria-valuemax={options.length - 1} aria-valuenow={at} aria-valuetext={format(value)}
      className={`inline-block cursor-ew-resize touch-pan-y select-none whitespace-nowrap rounded-md bg-[#111] px-2.5 leading-[1.3] text-white ${focus}`}
      onPointerDown={(e: PointerEvent<HTMLSpanElement>) => { d.current = [e.clientX, at]; e.currentTarget.setPointerCapture(e.pointerId); }}
      onPointerMove={(e) => { if (d.current) go(d.current[1] + Math.round((e.clientX - d.current[0]) / px)); }}
      onPointerUp={() => { d.current = null; }} onPointerCancel={() => { d.current = null; }}
      onKeyDown={(e: KeyboardEvent) => {
        const s = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
        if (s) { e.preventDefault(); e.stopPropagation(); go(at + s); }
      }}>{format(value)}</span>
  );
}

/** Plain black comparison bars for under a sentence. */
export function PlainBars({ items }: { items: { label: string; value: number }[] }) {
  const m = Math.max(...items.map((i) => i.value));
  return (
    <div className="mt-4 space-y-3 font-semibold">
      {items.map((i) => (
        <div key={i.label}>{i.label}
          <div className="mt-1 h-6 rounded bg-[#111] transition-[width] duration-200" style={{ width: `${Math.max(0.6, (i.value / m) * 100).toFixed(2)}%` }} />
        </div>
      ))}
    </div>
  );
}

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Eases a list of numbers toward `to` whenever it changes. */
export function useTween(to: number[], ms = 800): number[] {
  const [v, setV] = useState(to);
  const cur = useRef(to);
  const key = to.join();
  useEffect(() => {
    const target = key.split(",").map(Number), from = cur.current;
    let raf = 0;
    const t0 = performance.now();
    const f = (t: number) => {
      const p = calm() ? 1 : Math.min(1, Math.max(0, (t - t0) / ms)), e = p * p * (3 - 2 * p);
      cur.current = target.map((x, i) => from[i] + (x - from[i]) * e);
      setV(cur.current);
      if (p < 1) raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, [key, ms]);
  return v;
}

/* ------------------------------ isometric blocks ------------------------------ */

export type RGB = readonly [number, number, number];
export const rgb = (c: RGB, k = 1) => `rgb(${c.map((v) => Math.round(Math.max(0, Math.min(255, v * k)))).join()})`;
/** Same kind of data, same colour, in every scene. */
export const hue = { weight: [132, 96, 214], input: [255, 150, 60], result: [60, 176, 120], slope: [255, 208, 60], error: [232, 74, 60], idle: [204, 194, 212] } as const satisfies Record<string, RGB>;

export const iso = (x: number, y: number, z: number): [number, number] => [(x - y) * 15, (x + y) * 8 - z * 15];
export const face = (pts: [number, number][]) => "M" + pts.map((p) => p.map((v) => v.toFixed(1)).join(" ")).join("L") + "Z";

/** An isometric block. Draw far blocks (small x + y) first. */
export function Block({ x, y, z = 0, w = 1, d = 1, h = 1, c, o = 1, gap = 0.06 }: { x: number; y: number; z?: number; w?: number; d?: number; h?: number; c: RGB; o?: number; gap?: number }) {
  x += gap; y += gap; w -= 2 * gap; d -= 2 * gap;
  return (
    <g opacity={o}>
      <path fill={rgb(c, 0.8)} d={face([iso(x, y + d, z + h), iso(x + w, y + d, z + h), iso(x + w, y + d, z), iso(x, y + d, z)])} />
      <path fill={rgb(c, 0.62)} d={face([iso(x + w, y, z + h), iso(x + w, y + d, z + h), iso(x + w, y + d, z), iso(x + w, y, z)])} />
      <path fill={rgb(c)} d={face([iso(x, y, z + h), iso(x + w, y, z + h), iso(x + w, y + d, z + h), iso(x, y + d, z + h)])} />
    </g>
  );
}

/** Dotted track on the floor between two stations. */
export function Track({ from, to, c, o = 1 }: { from: [number, number]; to: [number, number]; c: RGB; o?: number }) {
  const [a, b] = iso(from[0], from[1], 0.05), [u, v] = iso(to[0], to[1], 0.05);
  return <path d={`M${a.toFixed(1)} ${b.toFixed(1)}L${u.toFixed(1)} ${v.toFixed(1)}`} stroke={rgb(c, 0.95)} strokeWidth={4} strokeDasharray="1 8" strokeLinecap="round" opacity={o} />;
}

/** Guided tour: a camera glides between stops. `at` is the iso point to centre, `w` the view width. */
export function Tour({ title, hint, label, h = 340, stops, render }: {
  title: string; hint: ReactNode; label: string; h?: number;
  stops: { at: [number, number, number]; w: number; say: ReactNode }[];
  render: (step: number, k: number) => ReactNode;
}) {
  const [s, setS] = useState(0);
  const cams = stops.map((q) => { const [x, y] = iso(...q.at); return [x - q.w / 2, y - (q.w * h) / SW / 2, q.w]; });
  const cam = useTween(cams[s]);
  const last = s === stops.length - 1;
  return (
    <Scene ground="pink" title={title} hint={hint} say={stops[s].say}
      controls={<SRow><SButton disabled={s === 0} onClick={() => setS(s - 1)}>Back</SButton><SButton onClick={() => setS(last ? 0 : s + 1)}>{last ? "Back to start" : "Next stop"}</SButton><span className="self-center pl-1 font-semibold tabular-nums">{s + 1} of {stops.length}</span></SRow>}>
      <Stage ground="pink" h={h} label={label} cam={cam}>{render(s, cam[2] / SW)}</Stage>
    </Scene>
  );
}
