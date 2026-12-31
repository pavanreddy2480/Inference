"use client";
/** Percentiles as a rack of 100 rods, sorted by height. Two riders read rod 50 and rod 99, and a bar levels them all to the average. */
import { useState } from "react";
import { Btn, num, Plate, useEase } from "@/components/kit";
import { Art, Name, Scene } from "@/components/iso/scene";
import { box, D, k, kit, L, S, type Hue } from "@/components/iso/parts";

/* 100 made-up waits in seconds. The random numbers come from a fixed seed, so everyone sees the same list. */
const COUNT = 100, HUGE = [13, 38, 61, 86];
const CALM = (() => {
  let s = 42; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: COUNT }, () => Math.round(90 * Math.exp((r() + r() + r() + r() - 2) * 0.35)) / 100);
})();
const EXTRA = [2.4, 3.8, 3.1, 3.5];
type Wait = { s: number; huge: boolean };
const line = (spiky: boolean): Wait[] => CALM.map((s, i) => { const h = spiky ? HUGE.indexOf(i) : -1; return { s: h < 0 ? s : s + EXTRA[h], huge: h >= 0 }; }).sort((a, b) => a.s - b.s);
const LINES = { calm: line(false), spiky: line(true) };
const read = (list: Wait[]) => ({ p50: list[49].s, p99: list[98].s, mean: list.reduce((a, w) => a + w.s, 0) / COUNT });

const W = 640, H = 416, GAP = 4.1, SEC = 30, TOP = 5;
const X = (i: number) => (i - 49.5) * GAP;
const BENCH = box(-232, -36, 464, 92, 8);
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-216, -14, 172], [216, -14, 172]], W, H - 22, { pad: 10, azimuth: 66 });
const K = kit(P);
const Z0 = 14, zOf = (s: number) => Z0 + s * SEC;

/** A post of the levelling bar, one at each end of the rack. */
const post = (x: number) => K.slab(box(x - 6, -7, 12, 13, 2), 0, 5) + K.screw(x, 3.4, 5, 1) + K.post(x, -1, 2.4, 5, 60, { crease: "none" }) + K.post(x, -1, 3.6, 65, 3);
const WALL = { x: -216, w: 432, y: -8.6 };
const BACK = (() => {
  const { x, w, y } = WALL, top = zOf(TOP) + 5, out = [K.bench(BENCH, { ruler: true })];
  // the measuring wall: one line for each second
  out.push(K.slab(box(x, y - 5, w, 5, 0.4), 4, top - 4, { tone: "mid" }));
  out.push(L(Array.from({ length: 9 }, (_, i) => k.segment([X(i * 10 + 9.5), y, 4], [X(i * 10 + 9.5), y, top], P)).join("") + Array.from({ length: TOP }, (_, i) => k.segment([x, y, zOf(i + 0.5)], [x + w, y, zOf(i + 0.5)], P)).join(""), { tone: "faint" }));
  for (let s = 1; s <= TOP; s++) out.push(L(k.segment([x, y, zOf(s)], [x + w, y, zOf(s)], P), { tone: "lo" }));
  for (const q of [x + 3, x + w - 3]) for (const z of [24, 90, top - 5]) out.push(D([K.at([q, y, z])], { size: 0.8 }));
  out.push(K.slab(box(x - 3, y - 8, w + 6, 11, 1.5), top, 4, { tone: "hi", bevel: 0.8 }));
  out.push(L(k.rise([x + w, y], 4, top - 4, P), { tone: "lo" }));
  out.push(post(-222));
  return out.join("");
})();
const scale = (size: number) => Array.from({ length: TOP - 1 }, (_, i) => k.faceTextSvg(k.sideMatrix([WALL.x + 7, WALL.y], zOf(i + 1) + 2.6, P, "left"), `${i + 1} s`, { size, tone: "hi" })).join("");
/** The rack: a wooden block with 100 holes, a mark every ten rods. */
const RACK = (() => {
  const plan = box(X(0) - 7, -8, GAP * 99 + 14, 11, 1.4);
  // one mark under every tenth rod, a longer one under rods 50 and 100
  const mark = (i: number, len: number) => k.segment([X(i), plan.y + plan.d, Z0], [X(i), plan.y + plan.d, Z0 - len], P);
  return K.slab(box(plan.x - 2, -8, plan.w + 4, 13, 1.4), 0, 3) + K.slab(plan, 3, Z0 - 3, { tone: "hi" }) + L([9, 19, 29, 39, 59, 69, 79, 89].map((i) => mark(i, 3)).join("")) + L(mark(49, 5) + mark(99, 5), { tone: "mid" });
})();
const rod = (x: number, h: number, hue?: Hue) => S(k.cylinder(x, -4, 1.75, Z0, h, P, 12), { tone: "mid", hue, crease: "none" });

/** The rail in front, with a carriage under rod 50 and one under rod 99. */
const RAIL = K.slab(box(-212, 22, 424, 8, 1), 0, 4, { bevel: 0.4 }) + [-216, 211].map((x) => K.slab(box(x, 19, 5, 14, 1), 0, 8)).join("");
function rider(i: number, s: number, tall: number, hue: Hue) {
  const x = X(i), z = zOf(s), out: string[] = [];
  out.push(K.slab(box(x - 8, 17, 16, 18, 2), 4, 7, { tone: "hi" }), K.screw(x - 4.6, 31, 11, 1.1), K.screw(x + 4.6, 31, 11, 1.1));
  out.push(K.slab(box(x - 1.6, 24, 3.2, 3.2, 0.4), 11, z - 14, { bevel: 0, crease: "none" }));
  // the finger that touches the rod's tip, on a collar that rides the stem
  out.push(K.slab(box(x - 1.4, 0.3, 2.8, 21.7, 0.4), z - 1.4, 2.8, { tone: "hi", hue, bevel: 0 }), K.slab(box(x - 5, 21, 10, 9.5, 1.4), z - 4, 8, { tone: "hi", hue }));
  out.push(D([K.at([x, 30.5, z])], { size: 0.9 }));
  out.push(K.slab(box(x - 1.6, 24, 3.2, 3.2, 0.4), z + 4, Math.max(1, tall - z - 4), { bevel: 0, crease: "none" }), K.post(x, 25.6, 3, Math.max(tall, z + 5), 2.4));
  return out.join("");
}
/** The average, as a level bar held between two posts. */
const LEVEL = K.slab(box(-226, -5, 8, 8, 1.4), -4, 8, { tone: "hi", lit: true }) + K.slab(box(-218, -2, 436, 2, 0.4), -1.4, 2.8, { tone: "hi", lit: true, bevel: 0 });
const LEVEL_END = K.slab(box(218, -5, 8, 8, 1.4), -4, 8, { tone: "hi", lit: true });
const POST = post(222);

export function SlowFew() {
  const [spiky, setSpiky] = useState(false);
  const list = LINES[spiky ? "spiky" : "calm"], now = read(list), was = read(LINES.calm);
  const h = useEase(list.map((w) => w.s), 1100), shown = { p50: h[49], p99: h[98], mean: h.reduce((a, v) => a + v, 0) / COUNT };
  const sec = (v: number) => `${num(v, 2)} s`;
  return (
    <Plate title="Rod 99 shows what the average hides"
      controls={<><Btn main={!spiky} disabled={spiky} onClick={() => setSpiky(true)}>Make 4 prompts huge</Btn><Btn disabled={!spiky} onClick={() => setSpiky(false)}>Back to calm traffic</Btn></>}
      say={spiky
        ? <><b>Only the tail shot up.</b> The middle rod, p50, {sec(was.p50) === sec(now.p50) ? <>stayed at {sec(now.p50)}</> : <>went from {sec(was.p50)} to {sec(now.p50)}</>}. The average went from {sec(was.mean)} to {sec(now.mean)}. But p99 jumped from {sec(was.p99)} to <b>{sec(now.p99)}</b>. The average alone would never tell you.</>
        : <><b>100 made-up waits, lined up from fastest to slowest.</b> A taller rod is a longer wait. Rod 50 is <b>p50</b>: half the waits are that long or shorter. Rod 99 is <b>p99</b>: only 1 in 100 is slower.</>}>
      <Scene w={W} h={H} label={`A rack of 100 rods sorted by height, each one a waiting time. Rod 50 reads ${sec(now.p50)}, rod 99 reads ${sec(now.p99)}, and the average bar sits at ${sec(now.mean)}.`}>
        {(f) => <>
          <Art html={BACK} /><Art html={scale(+Math.min(15, 9.5 * f).toFixed(1))} /><Art html={RACK} />
          <Art html={h.map((s, i) => rod(X(i), s * SEC, i === 49 ? "sage" : i === 98 ? "clay" : list[i].huge ? "blue" : undefined)).join("")} />
          <Art html={LEVEL} transform={k.translateAlong(P, [0, 0, zOf(shown.mean)])} />
          <Art html={POST} /><Art html={LEVEL_END} transform={k.translateAlong(P, [0, 0, zOf(shown.mean)])} />
          <Art html={RAIL} />
          <Art html={rider(49, shown.p50, zOf(2), "sage")} /><Art html={rider(98, shown.p99, zOf(2), "clay")} />
          <Name at={K.at([X(11), WALL.y, zOf(shown.mean)])} f={f} a="start" dy={-18} c="var(--ochre)">Average {sec(shown.mean)}</Name>
          <Name at={[4, K.at([-232, 56, -16])[1]]} f={f} dy={26} a="start">Fastest first</Name>
          <Name at={K.at([X(49), 56, -16])} f={f} dy={24} c="var(--sage)">p50: {sec(shown.p50)}</Name>
          <Name at={[W - 4, H - 6]} f={f} a="end" c="var(--clay)">p99: {sec(shown.p99)}</Name>
        </>}
      </Scene>
    </Plate>
  );
}
