"use client";
/** Counting in binary on a mechanical counter: four wheels that carry only 0 and 1. A full turn of one wheel pushes the next one on. */
import { useRef, useState } from "react";
import { Btn, Plate, Range } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S } from "@/components/iso/parts";
import type { Point3 } from "@/components/iso/iso-kit";

const W = 640, H = 408, AZ = 62;
const BENCH = box(-132, -60, 270, 126, 8);
const R = 36, WIDE = 37, GAP = 12, ZC = R + 14, WORTH = [8, 4, 2, 1];
const LAY = { a: (100 * Math.PI) / 180, r: 8 }, LAY_Y = (R + LAY.r + 1) * Math.cos(LAY.a), LAY_Z = ZC + (R + LAY.r + 1) * Math.sin(LAY.a);
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-112, -10, 112], [126, 0, 90]], W, H, { pad: 12, headroom: 10, azimuth: AZ });
const K = kit(P);
/** Left edge of wheel `j`, counted from the left. */
const left = (j: number) => -106 + j * (WIDE + GAP), MID = (j: number) => left(j) + WIDE / 2, RIGHT = left(3) + WIDE;
const AXIS = G.frameOf([0, 0, ZC], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
const LAYF = G.frameOf([0, LAY_Y, LAY_Z], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
const HALF = Math.PI;
// the part of a rim the reader can see, and the angle that faces the reader best
const FRONT = Math.atan2(0.5, 0.866 * Math.sin((AZ * Math.PI) / 180)), LOW = FRONT - Math.PI / 2, HIGH = FRONT + Math.PI / 2;

/** Half turns made by wheel `b` (0 is the ones wheel) when the count is `c`. Between two counts, each wheel waits for its neighbour's push. */
const LAG = 0.7;
function turns(c: number, b: number) {
  const n = Math.floor(c + 1e-9), q = Math.max(0, c - n), base = Math.floor(n / 2 ** b);
  if ((n + 1) % 2 ** b) return base;
  let moved = 1; while (moved < 4 && (n + 1) % 2 ** moved === 0) moved++;
  const long = 1 / (1 + (moved - 1) * LAG);
  return base + stage(q, b * LAG * long, (b * LAG + 1) * long);
}
const movedBy = (n: number) => [1, 2, 4, 8].filter((w) => (n + 1) % w === 0).length;

const on = (x: number, a: number, r = R + 0.15) => K.at(G.pointOf(AXIS, x, r, a));
const clamp = (a: number) => Math.max(LOW, Math.min(HIGH, a));
/** Brings an angle to within half a turn of the reader's side. */
const near = (a: number) => FRONT + ((((a - FRONT + HALF) % (2 * HALF)) + 2 * HALF) % (2 * HALF)) - HALF;
/** A shape printed on the rim: points are [across, up] in world units, bent round the wheel and cut at the horizon. */
const print = (x: number, a: number, shape: [number, number][]) => { const c = near(a), p = shape.map(([u, v]) => c + v / R); return p.every((v) => v <= LOW) || p.every((v) => v >= HIGH) ? "" : k.pathOf(shape.map(([u], i) => on(x + u, clamp(p[i]))), true); };
const oval = (a: number, b: number): [number, number][] => Array.from({ length: 36 }, (_, i) => { const t = (i / 36) * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t); return [a * Math.sign(c) * Math.abs(c) ** 0.8, b * Math.sign(s) * Math.abs(s) ** 0.8]; });
const ZERO = [oval(8, 13), oval(4.2, 9.2)], ONE: [number, number][] = [[-1.6, -13], [2.4, -13], [2.4, 13], [-1, 13], [-6.4, 8.6], [-6.4, 4.4], [-1.6, 7.6]];
const patch = (h: number, w: number): [number, number][] => { const n = 24, side = (u: number, s: number) => Array.from({ length: n + 1 }, (_, i): [number, number] => [u, s * (-h + (2 * h * i) / n)]); return [...side(w, 1), ...side(-w, -1)]; };
const PAINT = patch(HALF * R * 0.36, WIDE / 2 - 5.5);

const TEETH = 32, BODY = [0, 1, 2, 3].map((j) => S(G.disc(left(j), left(j) + WIDE, R, AXIS, P, { bevel: 0.6 }), { tone: "hi", crease: "lo" }));
const HUB = [0, 1, 2, 3].map((j) => S(G.disc(left(j) + WIDE, left(j) + WIDE + (j < 3 ? GAP : 5), 8, AXIS, P), { tone: "mid" }));
const arcAt = (x: number) => k.pathOf(Array.from({ length: 41 }, (_, i) => on(x, LOW + ((HIGH - LOW) * i) / 40)));
const BANDS = [0, 1, 2, 3].map((j) => L(arcAt(left(j) + 4) + arcAt(left(j) + WIDE - 4), { tone: "mid" }));
const PIN_REST = (80 * Math.PI) / 180;
const pin = (j: number, t: number) => { const a = PIN_REST - t * HALF, c = Math.cos(a), s = Math.sin(a); return S(G.prismOf(AXIS, [[R - 1, -2.6], [R + 5, -1.8], [R + 5, 1.8], [R - 1, 2.6]].map(([r, w]) => [r * c - w * s, r * s + w * c] as [number, number]), left(j) + 0.2, left(j) + 4, P), { tone: "hi", hue: "clay" }); };

/** One wheel after `t` half turns: rim, toothed edge, the painted half with its 1, the 0, and the pin that pushes the neighbour. */
function wheel(j: number, t: number) {
  const x = MID(j), zero = FRONT - t * HALF, one = zero + HALF, out: string[] = [], pinFront = Math.abs(near(PIN_REST - t * HALF) - FRONT) < HALF / 2 + 0.05, teeth: string[] = [], holes: string[] = [];
  if (!pinFront) out.push(pin(j, t));
  out.push(BODY[j], BANDS[j]);
  for (let i = 0; i < TEETH; i++) { const a = near(((i + 0.5) / TEETH) * 2 * HALF - t * HALF); if (a > LOW && a < HIGH) teeth.push(k.pathOf([on(left(j) + WIDE - 4, a), on(left(j) + WIDE, a)])); }
  out.push(L(teeth.join(""), { tone: "mid" }));
  const paint = print(x, one, PAINT), digit = "fill:var(--anatomy-hi);stroke:none";
  if (paint) out.push(`<path d="${paint}" class="iso-line" data-tone="mid" style="fill:color-mix(in srgb,var(--ochre) 55%,var(--card))"/>`);
  out.push(`<path d="${print(x, one, ONE)}" style="${digit}"/><path d="${ZERO.map((s) => print(x, zero, s)).join("")}" fill-rule="evenodd" style="${digit}"/>`);
  // the side of the wheel: a rim ring and holes that turn with it
  const side = left(j) + WIDE;
  out.push(L(G.circleOf(AXIS, side, R - 5, P), { tone: "lo" }));
  for (let i = 0; i < 6; i++) holes.push(G.circleOf(G.frameOf(G.pointOf(AXIS, side, 20, (i / 6) * 2 * HALF - t * HALF), [1, 0, 0], [0, 1, 0], [0, 0, 1]), 0, 5, P));
  out.push(`<path class="iso-hole" d="${holes.join("")}"/>`, HUB[j]);
  if (pinFront) out.push(pin(j, t));
  return out.join("");
}
/** The small gear over a gap. It meshes with the toothed edge on its left; the pin on its right pushes its star. */
function pinion(j: number, t: number) {
  const a = (t * HALF * R) / LAY.r, x = left(j) + WIDE, teeth = Array.from({ length: 32 }, (_, i): [number, number] => { const q = a + ((i + 0.5) / 32) * 2 * HALF, r = LAY.r + (i % 4 < 2 ? 0.9 : -1.5); return [r * Math.cos(q), r * Math.sin(q)]; });
  const star = Array.from({ length: 16 }, (_, i): [number, number] => { const q = a + ((i + 0.5) / 16) * 2 * HALF, r = i % 4 < 2 ? 7.4 : 3.4; return [r * Math.cos(q), r * Math.sin(q)]; });
  return S(G.disc(x - 7, x - 4.6, 4, LAYF, P), { tone: "mid" }) + S(G.prismOf(LAYF, teeth, x - 4, x, P), { tone: "hi", crease: "lo" }) + S(G.disc(x, x + GAP, 3.4, LAYF, P), { tone: "mid" }) + S(G.prismOf(LAYF, star, x + GAP, x + GAP + 4, P), { tone: "hi", crease: "lo" }) + S(G.disc(x + GAP + 4, x + GAP + 6.4, 4, LAYF, P), { tone: "mid" });
}

/** An end bracket: foot, upright, and two bearings, one for the wheels and one for the small gears. */
const bracket = (x: number) => {
  const foot = box(x - 5, -24, 17, 48, 2), out = [K.slab(foot, 0, 5), ...[-18, 18].map((y) => K.screw(x + 7, y, 5, 1.6))];
  out.push(S(G.prismOf(G.frameOf([x, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]), [[-15, 5], [15, 5], [10, ZC], [LAY_Y + 7, LAY_Z + 7], [LAY_Y - 7, LAY_Z + 7], [-15, ZC]], 0, 7, P), { tone: "hi", crease: "lo" }));
  out.push(S(G.disc(7, 10, 9, G.frameOf([x, 0, ZC], [1, 0, 0], [0, 1, 0], [0, 0, 1]), P, { bevel: 0.5 }), { tone: "mid" }), S(G.disc(7, 9, 4.6, G.frameOf([x, LAY_Y, LAY_Z], [1, 0, 0], [0, 1, 0], [0, 0, 1]), P), { tone: "mid" }));
  return out.join("");
};
const X_LEFT = left(0) - 13, X_RIGHT = RIGHT + 5;
const BACK = (() => {
  const out = [K.bench(BENCH, { ruler: true })], wall = box(-120, -50, 204, 7, 1.5);
  out.push(K.slab(box(-124, -54, 212, 15, 2), 0, 4), K.slab(wall, 4, 72, { tone: "hi" }));
  out.push(L([0, 1, 2, 3].map((j) => K.pane("left", -43, left(j) + 3, left(j) + WIDE - 3, 60, 63) + K.pane("left", -43, left(j) + 3, left(j) + WIDE - 3, 66, 69)).join(""), { tone: "lo" }));
  out.push(bracket(X_LEFT), S(G.disc(X_LEFT + 7, left(0), 5, AXIS, P), { tone: "mid" }));
  return out.join("");
})();
const SHAFT = S(G.disc(X_LEFT + 7, X_RIGHT, 2, LAYF, P), { tone: "mid" });
/** The near side: the bracket, and the sill in front that names each wheel's worth. */
const NEAR = (() => {
  const out = [bracket(X_RIGHT)], sill = box(-112, 44, 200, 8, 1.6);
  out.push(K.slab(k.insetPlan(sill, -2.5), 0, 3), K.slab(sill, 3, 17, { tone: "hi" }));
  WORTH.forEach((w, j) => out.push(`<path d="${K.pane("left", 52, MID(j) - 14, MID(j) + 14, 5, 18)}" class="iso-line" data-tone="mid" style="fill:var(--card)"/>`, D([-11.6, 11.6].map((x) => K.at([MID(j) + x, 52, 11.5])), { size: 0.6 }), k.faceTextSvg(k.sideMatrix([MID(j), 52], 7, P, "left"), `${w}s`, { size: 12.5, tone: "hi", anchor: "middle" })));
  return out.join("");
})();
/** The hand crank sits on the same shaft as the ones wheel, so one click is one half turn. */
function crank(t: number) {
  const a = 0.9 - t * HALF, x = X_RIGHT + 10, c = Math.cos(a), s = Math.sin(a), q = (r: number, w: number): [number, number] => [r * c - w * s, r * s + w * c], tip = G.pointOf(AXIS, 0, 28, a), H0 = G.frameOf(tip, [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  return S(G.disc(x, x + 7, 4.6, AXIS, P), { tone: "mid" }) + S(G.prismOf(AXIS, [q(-9, -5), q(28, -3.6), q(32, 0), q(28, 3.6), q(-9, 5)], x + 7, x + 11, P), { tone: "hi", crease: "lo" }) + S(G.disc(x + 11, x + 14, 4.6, AXIS, P, { bevel: 0.5 }), { tone: "hi" })
    + S(G.disc(x + 11, x + 14, 3, H0, P), { tone: "mid" }) + S(G.disc(x + 14, x + 34, 5, H0, P, { bevel: 1 }), { tone: "hi" });
}

const binary = (v: number) => v.toString(2).padStart(4, "0");
const COUNT = ["", "One wheel", "Two wheels", "Three wheels", "All four wheels"];
type Move = { from: number; to: number; kind: "rest" | "add" | "run" | "slide"; ms: number; key: number };
export function BitOdometer() {
  const [move, setMove] = useState<Move>({ from: 6, to: 6, kind: "rest", ms: 0, key: 0 });
  const t = useClip(move.key, move.ms), busy = t < 1, shown = useRef(6);
  const c = t >= 1 ? move.to : move.from + (move.to - move.from) * t, v = move.to % 16, now = Math.floor(c + 1e-6) % 16;
  shown.current = c % 16;
  const go = (from: number, to: number, kind: Move["kind"], ms: number) => setMove({ from, to, kind, ms, key: move.key + 1 });
  const add = () => go(v, v + 1, "add", 700 + 550 * (movedBy(v) - 1));
  const m = movedBy(move.from), wrapped = move.to === 16;
  return (
    <Plate title="A full turn pushes the next wheel"
      controls={<><Btn main disabled={busy} onClick={add}>Add 1</Btn><Btn disabled={busy} onClick={() => go(0, 15, "run", 6000)}>Count from 0 to 15</Btn>
        <Range label="Count" value={busy && move.kind !== "slide" ? now : v} min={0} max={15} onChange={(q) => go(shown.current, q, "slide", Math.min(900, 250 + 80 * Math.abs(q - shown.current)))} /></>}
      say={busy && move.kind === "add" ? <><b>{move.from} + 1 = ?</b> The crank turns the wheel on the right. {m > 1 ? "That wheel finishes a full turn, so watch its pin push the next one." : "Watch how far the turn travels."}</>
        : busy && move.kind === "run" ? <><b>Counting.</b> Compare the wheels. The 1s wheel rolls on every step, the next every 2 steps, then every 4, then every 8.</>
        : wrapped ? <><b>15 + 1 rolled over to 0.</b> All four wheels finished a full turn. There is no fifth wheel for the last pin to push, so the counter starts again at 0000.</>
        : move.kind === "add" ? <><b>{move.from} + 1 = {v}, written {binary(v)}.</b> {COUNT[m]} rolled. {m === 1 ? "It went from 0 to 1, which is half a turn, so its pin pushed nothing." : `Each wheel that went from 1 back to 0 finished a full turn and pushed the wheel to its left.${m === 4 ? " (Slowed down here, so you can see each push.)" : ""}`}</>
        : v === 15 ? <><b>15 is written 1111.</b> Every wheel shows 1, and there is no larger number on four wheels. Add 1 and see what happens.</>
        : <><b>{v} is written {binary(v)}.</b> The 1s wheel rolls on every step, the next every 2 steps, then every 4, then every 8. {v === 7 ? "Three wheels show 1 now. Add 1 and watch the push travel left." : "Add 1 and watch which wheels move."}</>}>
      <Scene w={W} h={H} label={`A mechanical counter with four wheels that carry only 0 and 1, and a hand crank. The wheels show ${binary(now)}, which is ${now}.`}>
        {(f) => <>
          <Art html={BACK} />
          {[0, 1, 2, 3].map((j) => <Art key={j} html={wheel(j, turns(c, 3 - j))} />)}
          <Art html={SHAFT} />
          {[0, 1, 2].map((j) => <Art key={j} html={pinion(j, turns(c, 3 - j))} />)}
          <Art html={NEAR} /><Art html={crank(turns(c, 0))} />
          <Name at={K.at([left(1) + WIDE + GAP / 2, LAY_Y, LAY_Z + 12])} f={f} dy={-12} a="start">Small gears</Name>
          <Name at={K.at([94, -46, 58])} f={f} a="start">Crank</Name>
          <Name at={K.at([-70, 66, -16])} f={f} dy={34} c="var(--ink)">Count: {now}</Name>
        </>}
      </Scene>
    </Plate>
  );
}
