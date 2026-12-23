"use client";
/**
 * Live 3D drawings made of blocks, drawn on a canvas. Drag to turn, or focus it and use the arrow keys.
 * Use it when the shape itself changes with a slider. For a detailed picture of a real object, use Picture3D.
 */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { Tone } from "./index";
import { ring } from "./plate";

type P3 = [number, number, number];
/** A box: its lowest corner, its size (x, y, height), and optionally lines that cut its faces into cells. */
export type Block = { at: P3; size: P3; tone: Tone; alpha?: number; cells?: P3 };
export type Tag = { at: P3; text: string; tone?: Tone };

/** Boxes from back to front. A box goes first when it lies on the far side of every gap between the two. */
function order(b: Block[], c: P3): number[] {
  const n = b.length, before: number[][] = b.map(() => []);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    let s = 0, mixed = false;
    for (let k = 0; k < 3; k++) {
      const gap = b[i].at[k] + b[i].size[k] <= b[j].at[k] + 1e-6 ? 1 : b[j].at[k] + b[j].size[k] <= b[i].at[k] + 1e-6 ? -1 : 0, d = gap * Math.sign(c[k]);
      if (d && s && d !== s) mixed = true;
      if (d) s = d;
    }
    if (!mixed && s) (s > 0 ? before[j] : before[i]).push(s > 0 ? i : j);
  }
  const out: number[] = [], seen = new Uint8Array(n);
  const visit = (i: number) => { if (seen[i]) return; seen[i] = 1; before[i].forEach(visit); out.push(i); };
  for (let i = 0; i < n; i++) visit(i);
  return out;
}

export function Solid({ blocks, tags = [], center, span, height: tall = 320, yaw = -0.62, label }: {
  blocks: Block[]; tags?: Tag[]; center: P3; span: number; height?: number; yaw?: number; label: string;
}) {
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), grab = useRef<{ x: number; y: number; a: number; t: number } | null>(null);
  const [view, setView] = useState({ a: yaw, t: 0.56 }), [w, setW] = useState(0), [theme, setTheme] = useState(0);
  const quadrant = `${Math.sign(Math.sin(view.a))},${Math.sign(Math.cos(view.a))}`;
  const sorted = useMemo(() => { const [s, k] = quadrant.split(",").map(Number); return order(blocks, [s, -k, 1]); }, [blocks, quadrant]);

  useEffect(() => {
    const el = box.current!, ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el);
    const mo = new MutationObserver(() => setTheme((v) => v + 1)); mo.observe(document.documentElement, { attributes: true });
    return () => { ro.disconnect(); mo.disconnect(); };
  }, []);

  const height = w ? Math.min(tall, Math.round(w * 0.8)) : tall;
  const sa = Math.sin(view.a), ca = Math.cos(view.a), st = Math.sin(view.t), ct = Math.cos(view.t);
  const flat = ([x, y, z]: P3): [number, number] => {
    const X = x - center[0], Y = y - center[1], Z = z - center[2];
    return [X * ca + Y * sa, (X * sa - Y * ca) * st - Z * ct];
  };
  // The scale comes from `span`. If a turn would push something past the edge, shrink and shift just enough to keep it in.
  let l = Infinity, r = -Infinity, u = Infinity, d = -Infinity;
  const grow = (p: P3) => { const [x, y] = flat(p); l = Math.min(l, x); r = Math.max(r, x); u = Math.min(u, y); d = Math.max(d, y); };
  for (const { at: [x, y, z], size: [dx, dy, dz] } of blocks) for (let i = 0; i < 8; i++) grow([x + (i & 1) * dx, y + ((i >> 1) & 1) * dy, z + (i >> 2) * dz]);
  tags.forEach((t) => grow(t.at));
  const mx = tags.length ? 34 : 8, my = 12, k = Math.min(w / span, height / (span * 0.62), (w - 2 * mx) / (r - l), (height - 2 * my) / (d - u));
  const keep = (mid: number, lo: number, hi: number, size: number, m: number) => Math.max(m - lo * k, Math.min(size - m - hi * k, mid));
  const ox = keep(w / 2, l, r, w, mx), oy = keep(height / 2, u, d, height, my);
  const at = (p: P3): [number, number] => { const [x, y] = flat(p); return [ox + x * k, oy + y * k]; };

  useEffect(() => {
    const cv = canvas.current; if (!cv || !w) return;
    const r = Math.min(3, window.devicePixelRatio || 1), g = cv.getContext("2d")!, css = getComputedStyle(cv), col = (t: Tone) => css.getPropertyValue(t === "line" ? "--line-strong" : t === "sunken" ? "--bg-sunken" : t === "card" ? "--card-strong" : `--${t}`).trim();
    cv.width = w * r; cv.height = height * r; g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, height); g.lineJoin = "round"; const paper = col("card");
    const path = (p: P3[]) => { p.forEach((q, i) => { const [x, y] = at(q); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath(); };
    // One soft shadow for everything that stands on the floor.
    g.beginPath();
    for (const b of blocks) if (b.at[2] < 0.01 && (b.alpha ?? 1) > 0.5) { const [x, y] = b.at, [dx, dy, h] = b.size, s = Math.min(h, 6) * 0.3; path([[x, y, 0], [x + dx, y, 0], [x + dx + s, y + s, 0], [x + dx + s, y + dy + s, 0], [x + s, y + dy + s, 0], [x, y + dy, 0]]); }
    g.fillStyle = "rgba(40,30,20,.13)"; g.fill();
    for (const i of sorted) {
      const { at: [x, y, z], size: [dx, dy, dz], tone, alpha = 1, cells } = blocks[i], c = col(tone), X = sa > 0 ? x + dx : x, Y = ca > 0 ? y : y + dy;
      const faces: [P3, P3, P3, string, number, number][] = [
        [[X, y, z], [0, dy, 0], [0, 0, dz], "rgba(20,12,8,.34)", 1, 2],
        [[x, Y, z], [dx, 0, 0], [0, 0, dz], "rgba(20,12,8,.14)", 0, 2],
        [[x, y, z + dz], [dx, 0, 0], [0, dy, 0], "rgba(255,255,255,.2)", 0, 1],
      ];
      for (const [o, u, v, shade, cu, cv2] of faces) {
        const pt = (a: number, b: number): P3 => [o[0] + u[0] * a + v[0] * b, o[1] + u[1] * a + v[1] * b, o[2] + u[2] * a + v[2] * b];
        g.beginPath(); path([pt(0, 0), pt(1, 0), pt(1, 1), pt(0, 1)]); g.globalAlpha = alpha; g.fillStyle = paper; g.fill(); g.globalAlpha = alpha * 0.78; g.fillStyle = c; g.fill(); g.globalAlpha = alpha; if (alpha > 0.3) { g.fillStyle = shade; g.fill(); }
        g.strokeStyle = "rgba(255,255,255,.38)"; g.lineWidth = 0.8;
        if (cells) { g.beginPath(); for (let q = 1; q < cells[cu]; q++) { g.moveTo(...at(pt(q / cells[cu], 0))); g.lineTo(...at(pt(q / cells[cu], 1))); } for (let q = 1; q < cells[cv2]; q++) { g.moveTo(...at(pt(0, q / cells[cv2]))); g.lineTo(...at(pt(1, q / cells[cv2]))); } g.stroke(); }
        g.beginPath(); path([pt(0, 0), pt(1, 0), pt(1, 1), pt(0, 1)]); g.stroke(); g.globalAlpha = 1;
      }
    }
  });

  const down = (e: PointerEvent<HTMLDivElement>) => { grab.current = { x: e.clientX, y: e.clientY, ...view }; e.currentTarget.setPointerCapture(e.pointerId); };
  const moveTo = (e: PointerEvent<HTMLDivElement>) => {
    const s = grab.current; if (!s) return;
    setView({ a: s.a + (e.clientX - s.x) * 0.009, t: e.pointerType === "touch" ? s.t : Math.max(0.15, Math.min(1.35, s.t + (e.clientY - s.y) * 0.006)) });
  };
  const key = (e: KeyboardEvent) => {
    const d = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key]; if (!d) return;
    e.preventDefault(); setView((v) => ({ a: v.a + d[0], t: Math.max(0.15, Math.min(1.35, v.t + d[1])) }));
  };
  const stop = () => { grab.current = null; };
  return (
    <div ref={box} role="img" aria-label={`${label}. Use the arrow keys to turn it.`} tabIndex={0} data-solid onPointerDown={down} onPointerMove={moveTo} onPointerUp={stop} onPointerCancel={stop} onKeyDown={key}
      className={`relative cursor-grab touch-pan-y select-none overflow-hidden rounded-lg active:cursor-grabbing ${ring}`} style={{ height }}>
      <canvas ref={canvas} className="block h-full w-full" />
      {w > 0 && tags.map((t) => { const [x, y] = at(t.at); return <span key={t.text} className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-md bg-card/85 px-1.5 py-0.5 text-[0.8rem] font-semibold leading-tight" style={{ left: x, top: y, color: `var(--${t.tone ?? "ink"})` }}>{t.text}</span>; })}
    </div>
  );
}
