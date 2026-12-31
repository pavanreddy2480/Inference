"use client";
/** Input reuse on a bed of 64 pins, one per pixel: each time the filter stops above a pin, that pin rises one notch, so the overlap grows a hill. */
import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Btn, Plate, Range } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, k, kit, L } from "@/components/iso/parts";
import type { Point3 } from "@/components/iso/iso-kit";

/* The model: an 8 × 8 picture and a filter of size × size that stops at every place where it fits. */
const N = 8, range = (n: number) => Array.from({ length: n }, (_, i) => i);
const across = (size: number) => N - size + 1, stopsOf = (size: number) => across(size) ** 2;
/** Stop `s` as [column, row]. The filter goes along one row and comes back along the next. */
const stopAt = (size: number, s: number) => { const o = across(size), r = Math.floor(s / o), c = s % o; return [r % 2 ? o - 1 - c : c, r]; };
const reads = (size: number, stops: number) => { const v = range(N * N).map(() => 0); for (let s = 0; s < stops; s++) { const [c, r] = stopAt(size, s); for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) v[(r + j) * N + c + i]++; } return v; };
const FULL = [0, 1, 2, 3, 4, 5].map((s) => (s ? reads(s, stopsOf(s)) : [])), PEAK = FULL.map((v) => Math.max(0, ...v));

const W = 640, H = 412;
const BENCH = box(-126, -32, 254, 162, 8);
const U = 12.6, X0 = -112, Y0 = 0, FLOOR = 9, NOTCH = 3.7, CAP = 3, PARK = 36;
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [X0 + 25, -24, 107]], W, H - 24, { pad: 8, headroom: 0, azimuth: 58, elevation: 30 });
const K = kit(P);
const mid = (i: number) => (i + 0.5) * U;

const RAIL_Y = [-19, 118], COUNTER = box(80, 28, 42, 38, 3);
const BACK = (() => {
  const out = [K.bench(BENCH)], bed = box(X0 - 5, Y0 - 5, N * U + 10, N * U + 10, 4);
  for (const y of RAIL_Y) {
    out.push(K.slab(box(-116, y - 3, 190, 6, 1), 0, 3), L([-1.4, 1.4].map((q) => k.lineOnTop([-116, y + q], [74, y + q], 3, P)).join(""), { tone: "faint" }));
    for (const x of [-120, 72]) out.push(K.slab(box(x, y - 5, 5, 10, 1), 0, 7), K.screw(x + 2.5, y, 7, 1.3));
  }
  out.push(K.slab(k.insetPlan(bed, 2), 0, 3), K.slab(bed, 3, FLOOR - 3, { tone: "hi", bevel: 0.8 }), L(k.planOutline(k.insetPlan(bed, 2.6), FLOOR, P), { tone: "faint" }));
  out.push(...k.corners(bed, 2.8).map(([x, y]) => D([K.at([x, y, FLOOR])], { size: 0.6 })), `<path class="iso-hole" d="${range(64).map((i) => k.ring(X0 + mid(i % N), Y0 + mid(i >> 3), 4.8, FLOOR, P, 20)).join("")}"/>`);
  // the mat the filter parks above
  const mat = box(3, 18, 66, 66, 3);
  out.push(K.slab(mat, 0, 2, { tone: "mid" }), L(k.planOutline(k.insetPlan(mat, 4), 2, P), { tone: "faint" }), ...k.corners(mat, 7).map(([x, y]) => K.screw(x, y, 2, 1.4)));
  return out.join("");
})();
/** One pin, built at the origin: a rod with a ring cut for every read, and a cap that stands for the pixel. */
const kept = new Map<string, string>();
const pin = (h: number, on: boolean) => {
  const key = `${h.toFixed(2)}${on}`, old = kept.get(key); if (old) return old;
  const top = FLOOR + h * NOTCH, rings = range(Math.floor(h + 0.01)).map((i) => k.sideArc(0, 0, 3.4, top - i * NOTCH, P, 10)).join("");
  const art = (h > 0.02 ? K.post(0, 0, 3.4, FLOOR, h * NOTCH, { crease: "none", hue: on ? "ochre" : undefined }) + L(rings, { tone: "mid" }) : "") + K.post(0, 0, 5, top, CAP, { tone: "hi", hue: on ? "ochre" : "blue" });
  kept.set(key, art); return art;
};
const SLOT = range(64).map((i) => k.translateAlong(P, [X0 + mid(i % N), Y0 + mid(i >> 3), 0]));

/* The gantry: two trucks on the rails, two legs, a beam, a trolley, and the filter hanging from it. */
/** The beam sits lower for a small filter, because its hill is lower. */
const beamOf = (size: number) => FLOOR + PEAK[size] * NOTCH + 27, SIZES = [0, 1, 2, 3, 4, 5];
const leg = (y: number, top: number) => K.slab(box(-11, y - 6, 22, 12, 2), 3, 7, { tone: "hi" }) + D([-7, 7].map((x) => K.at([x, y + 6, 6.5])), { size: 0.7 }) + K.slab(box(-4, y - 3.5, 8, 7, 1), 10, top - 10, { tone: "hi", crease: "lo" });
const LEGS = SIZES.map((s) => RAIL_Y.map((y) => leg(y, beamOf(s))));
const BEAMS = SIZES.map(beamOf).map((BEAM) => K.slab(box(-6, RAIL_Y[0] - 7, 12, RAIL_Y[1] - RAIL_Y[0] + 14, 1.6), BEAM, 8, { tone: "hi" }) + L([-2.4, 2.4].map((x) => k.lineOnTop([x, RAIL_Y[0] + 4], [x, RAIL_Y[1] - 4], BEAM + 8, P)).join("") + k.lineOnTop([-2.4, RAIL_Y[0] + 4], [2.4, RAIL_Y[0] + 4], BEAM + 8, P) + k.lineOnTop([-2.4, RAIL_Y[1] - 4], [2.4, RAIL_Y[1] - 4], BEAM + 8, P), { tone: "lo" }) + RAIL_Y.map((y) => K.screw(0, y, BEAM + 8, 1.6)).join(""));
const TROLLEYS = SIZES.map(beamOf).map((BEAM) => K.slab(box(-9, -9, 18, 18, 2), BEAM + 8, 5, { tone: "hi" }) + K.post(0, 0, 4, BEAM + 13, 4) + k.corners(box(-9, -9, 18, 18, 2), 3).map(([x, y]) => D([K.at([x, y, BEAM + 13])], { size: 0.6 })).join(""));
/** The filter: one red weight above each pixel it reads, on an open grid of bars. It hangs a little above the tallest pin. */
const lowOf = (size: number) => FLOOR + PEAK[size] * NOTCH + CAP + 5;
const HEAD = [0, 1, 2, 3, 4, 5].map((s) => {
  if (!s) return "";
  const z = lowOf(s), o = (-s * U) / 2, out: string[] = [], list = range(s * s);
  for (const i of range(s)) out.push(K.slab(box(o + mid(i) - 1.6, o + 1, 3.2, s * U - 2, 0.6), z + 5, 2, { bevel: 0 }));
  for (const j of range(s)) out.push(K.slab(box(o + 1, o + mid(j) - 1.6, s * U - 2, 3.2, 0.6), z + 6.4, 2, { bevel: 0 }));
  for (const n of list) out.push(K.post(o + mid(n % s), o + mid(Math.floor(n / s)), 5.2, z, 9.4, { tone: "hi", hue: "clay" }));
  return out.join("") + K.post(0, 0, 3.6, z + 9.4, 3) + K.post(0, 0, 2, z + 12.4, beamOf(s) - z - 12.4, { crease: "none" });
});
/** The counter: how many times each weight has been used, which is the number of stops. */
const COUNT_BOX = (() => {
  const c = COUNTER, y = c.y + c.d;
  return K.slab(k.insetPlan(c, -4), 0, 4) + k.corners(k.insetPlan(c, -4), 2.6).map(([a, b]) => D([K.at([a, b, 4])], { size: 0.6 })).join("") + K.slab(c, 4, 36, { tone: "hi", bevel: 1 }) + L(k.planOutline(k.insetPlan(c, 4), 40, P), { tone: "faint" })
    + K.post(c.x + 32, c.y + 12, 4.4, 40, 2) + K.knurled(c.x + 32, c.y + 12, 3.6, 42, 4, 18) + `<path d="${K.pane("left", y, c.x + 4, c.x + c.w - 4, 10, 34)}" class="iso-line" data-tone="mid" style="fill:var(--card)"/>`
    + L([14, 19, 24, 29].map((z) => K.pane("right", c.x + c.w, c.y + 8, y - 8, z, z + 2)).join(""), { tone: "lo" });
})();

type Run = { size: number; from: number; to: number; kind: "size" | "sweep" | "stop"; ms: number; key: number };
const WAIT = 0.1, HOME = 0.92;
export function PinBed() {
  const [run, setRun] = useState<Run>({ size: 3, from: 36, to: 36, kind: "size", ms: 0, key: 0 });
  const [pick, setPick] = useState(27), [focus, setFocus] = useState(false);
  const t = useClip(run.key, run.ms), busy = t < 1, { size, kind } = run, all = stopsOf(size), full = run.to === all;
  const last = useRef<number[]>(FULL[3]), before = useRef<number[]>(FULL[3]);
  // where the filter is, how many stops it has finished, and how far the pins under it have risen
  const park = [PARK, Y0 + (N * U) / 2], spot = (s: number) => { const [c, r] = stopAt(size, s); return [X0 + (c + size / 2) * U, Y0 + (r + size / 2) * U]; };
  const mix = (a: number[], b: number[], p: number) => [a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p];
  let done = run.to, grow = 0, at = full ? park : spot(run.to - 1);
  if (busy && kind === "sweep") {
    const p = Math.max(0, Math.min(all, ((t - WAIT) / (HOME - WAIT)) * all)), s = Math.min(all - 1, Math.floor(p)), q = p - s;
    done = p >= all ? all : s; grow = p >= all ? 0 : stage(q, 0.4, 0.9);
    at = t < WAIT ? mix(park, spot(0), stage(t, 0, WAIT)) : p >= all ? mix(spot(all - 1), park, stage(t, HOME, 1)) : s ? mix(spot(s - 1), spot(s), stage(q, 0, 0.45)) : spot(0);
  } else if (busy && kind === "stop") {
    done = run.from; grow = stage(t, 0.45, 0.75);
    at = mix(run.from ? spot(run.from - 1) : park, spot(run.from), stage(t, 0, 0.42)); if (full) at = mix(at, park, stage(t, 0.78, 1));
    if (grow >= 1) { done++; grow = 0; }
  }
  const base = reads(size, done), next = grow ? reads(size, done + 1) : base, fade = kind === "size" ? stage(t, 0, 1) : run.from ? 1 : stage(t, 0, kind === "sweep" ? WAIT : 0.4);
  const high = base.map((v, i) => { const now = v + (next[i] - v) * grow; return Math.round((before.current[i] * (1 - fade) + now * fade) * 20) / 20; });
  last.current = high;
  const go = (r: Omit<Run, "key">) => { before.current = last.current; setRun({ ...r, key: run.key + 1 }); };
  const oneStop = () => { const from = full ? 0 : run.to; go({ size, from, to: from + 1, kind: "stop", ms: 1200 }); };

  const count = base[pick], row = pick >> 3, col = pick % N, topOf = (i: number): [number, number] => K.at([X0 + mid(i % N), Y0 + mid(i >> 3), FLOOR + high[i] * NOTCH + CAP]);
  const point = (e: PointerEvent<SVGGElement>) => {
    const b = e.currentTarget.ownerSVGElement!.getBoundingClientRect(), x = ((e.clientX - b.left) * W) / b.width, y = ((e.clientY - b.top) * W) / b.width;
    const far = high.map((_, i) => { const q = topOf(i); return Math.hypot(q[0] - x, q[1] - y); }), best = Math.min(...far);
    if (best < 22) setPick(far.indexOf(best));
  };
  const keys = (e: KeyboardEvent) => { const d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key]; if (d) { e.preventDefault(); const c = col + d[0], r = row + d[1]; if (c >= 0 && c < N && r >= 0 && r < N) setPick(r * N + c); } };
  const times = (n: number) => `${n} time${n === 1 ? "" : "s"}`, peak = Math.max(...base), name = `${size}×${size}`;
  return (
    <Plate title="Overlap piles up reads in the middle"
      controls={<><Btn main disabled={busy} onClick={() => go({ size, from: 0, to: all, kind: "sweep", ms: 6000 })}>Run the sweep</Btn><Btn disabled={busy} onClick={oneStop}>One stop</Btn><span className="text-[0.95rem] text-muted">Touch a pin, or use the arrow keys</span>
        <Range label="Filter size" value={size} min={1} max={5} show={name} onChange={(s) => go({ size: s, from: stopsOf(s), to: stopsOf(s), kind: "size", ms: 800 })} /></>}
      say={busy && kind !== "size" ? <><b>The {name} filter stops, reads {size === 1 ? "1 pixel" : `${size * size} pixels`}, and moves on by one.</b> Each pin below it rises one notch per read. {size > 1 && "Watch the pins that it reads again at the next stop."}</>
        : !full ? <><b>{run.to} of {all} stops.</b> The {size === 1 ? "one weight has" : `same ${size * size} weights have`} been used {times(run.to)}. {size > 1 ? "The next stop overlaps this one, so some pins will rise again." : "The next stop reads a new pixel, because a 1×1 filter never overlaps itself."}</>
        : size === 1 ? <><b>A 1×1 filter has no overlap, so the bed stays level.</b> Every pixel is read once, and the one weight is used {all} times.</>
        : <><b>With a {name} filter, a corner pixel is read once and a middle pixel {PEAK[size]} times.</b> Each weight is used {across(size)} × {across(size)} = {all} times.{size === 5 && " In a larger picture the middle would reach 5 × 5 = 25, but here only 4 × 4 = 16 stops fit."}</>}>
      <Scene w={W} h={H} label={`A bed of 8 by 8 pins, one for each pixel, under a ${name} filter on a gantry. ${done} of ${all} stops done. The most-read pixel was read ${times(peak)}. Each weight was used ${times(done)}.`}>
        {(f) => <>
          <Art html={BACK} />
          <Art html={LEGS[size][0]} transform={k.translateAlong(P, [at[0], 0, 0])} />
          <g role="slider" tabIndex={0} aria-label="Chosen pixel" aria-valuemin={1} aria-valuemax={64} aria-valuenow={pick + 1} aria-valuetext={`Row ${row + 1}, column ${col + 1}: read ${times(count)}`} style={{ outline: "none", cursor: "pointer", touchAction: "pan-y" }}
            onPointerDown={point} onKeyDown={keys} onFocus={(e) => setFocus(e.currentTarget.matches(":focus-visible"))} onBlur={() => setFocus(false)}>
            <path d={k.planOutline(box(X0 - 5, Y0 - 5, N * U + 10, N * U + 10, 4), FLOOR, P)} fill="transparent" />
            {high.map((h, i) => <Art key={i} html={pin(h, i === pick)} transform={SLOT[i]} />)}
            {focus && <path d={k.ring(X0 + mid(col), Y0 + mid(row), 8, FLOOR + high[pick] * NOTCH + CAP, P)} fill="none" stroke="var(--focus)" strokeWidth={2.5} />}
          </g>
          <Art html={COUNT_BOX} />
          <text className="iso-face-text" data-tone="hi" transform={k.sideMatrix([COUNTER.x + COUNTER.w / 2, COUNTER.y + COUNTER.d], 15, P, "left")} fontSize={20} textAnchor="middle">{done}</text>
          <Art html={HEAD[size]} transform={k.translateAlong(P, [at[0], at[1], 0])} />
          <Art html={LEGS[size][1]} transform={k.translateAlong(P, [at[0], 0, 0])} />
          <Art html={BEAMS[size]} transform={k.translateAlong(P, [at[0], 0, 0])} />
          <Art html={TROLLEYS[size]} transform={k.translateAlong(P, [at[0], at[1], 0])} />
          <Name at={K.at([-104, 130, -16])} f={f} dy={30} c="var(--ink-blue)">Most reads: {peak}</Name>
          <Name at={K.at([-34, 130, -16])} f={f} dy={36} c="var(--ochre)">Gold pin: {count}</Name>
          <Name at={K.at([74, 130, -16])} f={f} dy={34}>Uses of each weight: {done}</Name>
          <Name at={[630, 112]} f={f} dy={-36} a="end" c="var(--clay)">Filter: {size * size} weight{size > 1 && "s"}</Name>
        </>}
      </Scene>
    </Plate>
  );
}
