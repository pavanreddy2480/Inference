"use client";
/** Training and inference on one machine: six knobs (the weights), an error gauge, and a rod that carries the error back. */
import { useState } from "react";
import { Btn, num, Plate, useEase } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S } from "@/components/iso/parts";
import type { Point3 } from "@/components/iso/iso-kit";

/* The model is real: six weights, twelve worked examples, plain gradient descent. */
const TRUE = [1.2, -0.8, 0.5, -1.4, 0.9, 1.6], FIRST = [-1.3, 1.1, -0.6, 0.9, -1.5, 0.2], RATE = 0.16;
const EXAMPLES = (() => { let s = 7; const r = () => { s = (s * 1103515245 + 12345) % 2147483648; return Math.round((s / 1073741824 - 1) * 100) / 100; }; return Array.from({ length: 12 }, () => { const x = TRUE.map(r); return { x, y: x.reduce((a, v, i) => a + v * TRUE[i], 0) }; }); })();
const miss = (w: number[]) => EXAMPLES.map((e) => e.x.reduce((a, v, i) => a + v * w[i], 0) - e.y);
const errorOf = (w: number[]) => miss(w).reduce((a, d) => a + d * d, 0) / EXAMPLES.length;
const learn = (w: number[]) => { const d = miss(w); return w.map((v, i) => v - RATE * (2 / EXAMPLES.length) * EXAMPLES.reduce((a, e, j) => a + d[j] * e.x[i], 0)); };
const TOP = errorOf(FIRST);

const W = 640, H = 356;
const BENCH = box(-166, -66, 332, 144, 8);
const BH_TOP = 88;
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-61, 0, BH_TOP], [116, -10, 88]], W, H, { pad: 14, headroom: 14, azimuth: 60 });
const K = kit(P);
const BOX = box(-66, -40, 104, 80, 5), BH = 32;
const KNOBS = [-20, 20].flatMap((y) => [-48, -14, 20].map((x) => ({ x, y })));
const TURN = 1.05; // radians per unit of weight
const GAUGE = { x: 114, y: -14, z: 48, r: 27 };
const DIAL = G.frameOf([GAUGE.x, GAUGE.y, GAUGE.z], [0, 1, 0], [1, 0, 0], [0, 0, -1]);
const FACE = 9;

const BACK = (() => {
  const out = [K.bench(BENCH, { ruler: true })];
  // way in: a tray of question cards and a track into the box
  out.push(K.slab(box(-160, -24, 96, 48, 2), 0, 3), K.slab(box(-160, -24, 96, 3, 1), 3, 4, { bevel: 0 }));
  out.push(D([-150, -74].map((x) => K.at([x, -20, 3])), { size: 0.6 }));
  // way out: a track under the gauge
  out.push(K.slab(box(38, 2, 58, 40, 2), 0, 3), D([[90, 7], [90, 37]].map(([x, y]) => K.at([x, y, 3])), { size: 0.6 }));
  return out.join("");
})();
const LIP_IN = K.slab(box(-160, 21, 94, 3, 1), 3, 4, { bevel: 0 });
const card = (z: number, lines = true) => K.slab(box(-22, -16, 44, 32, 2), z, 1.8, { tone: "hi", bevel: 0 })
  + (lines ? L([-9, -3, 3, 9].map((y, i) => k.lineOnTop([-16, y], [[14, 8, 16, 2][i], y], z + 1.8, P)).join(""), { tone: "mid", free: true }) : "");
const STACK = [0, 1, 2].map((i) => card(3 + i * 2, i === 2)).join("");
const CARD = card(9);

const CASE = (() => {
  const out = [K.slab(k.insetPlan(BOX, -3), 0, 4), K.slab(BOX, 4, BH - 4, { tone: "hi", bevel: 1 })];
  out.push(L(k.sideSeam(BOX, 9, P, 8), { tone: "faint" }), L(k.planOutline(k.insetPlan(BOX, 3.5), BH, P), { tone: "faint" }));
  for (const [x, y] of k.corners(BOX, 6)) out.push(K.screw(x, y, BH, 1.4));
  for (const { x, y } of KNOBS) { const t = k.radialTicks(x, y, 15.4, 24, 6, BH, [1.8, 3.2], P); out.push(L(k.ring(x, y, 15.4, BH, P, 48), { tone: "faint" }), L(t.minor), L(t.major, { tone: "mid" })); }
  // sockets for the error rod, one under each pair of knobs, and the slot the answer leaves by
  for (const x of [-48, -14, 20]) out.push(`<path class="iso-hole" d="${K.pane("left", 40, x - 10, x + 4, 11, 19)}"/>`, L(K.pane("left", 40, x - 12, x + 6, 9, 21), { tone: "mid" }));
  out.push(`<path class="iso-hole" d="${K.pane("right", 38, 5, 37, 8, 12.5)}"/>`, L(K.pane("right", 38, 2.5, 39, 6, 15), { tone: "mid" }));
  return out.join("");
})();
const knob = ({ x, y }: { x: number; y: number }) => K.post(x, y, 11.6, BH, 1.6) + K.knurled(x, y, 10, BH + 1.6, 8, 34) + L(k.ring(x, y, 7.6, BH + 9.6, P, 32), { tone: "faint" });
const KNOB = KNOBS.map(knob);
const hand = (i: number, w: number) => { const { x, y } = KNOBS[i], a = w * TURN, c = Math.cos(a), s = Math.sin(a); return k.lineOnTop([x - s * 2.5, y + c * 2.5], [x + s * 9, y - c * 9], BH + 9.7, P); };

/** The lock: a bar between the two rows of knobs. Down, its rubber pads hold all six. */
const POSTS = [-61, 14].map((x) => K.post(x, 0, 2.2, BH, 54, { crease: "none" }) + K.post(x, 0, 3.4, BH + 54, 2)).join("");
const lockBar = (down: boolean) => {
  const out: string[] = [];
  for (const { x } of KNOBS.slice(0, 3)) out.push(K.slab(box(x - 3, -11, 6, 22, 1), 0, 5, { tone: "hi", lit: down, bevel: 0 }));
  out.push(K.slab(box(-66, -5, 94, 10, 2), 5, 6, { tone: "hi", lit: down }));
  for (const x of [-61, 14]) out.push(K.post(x, 0, 4, 11, 3), L(k.ring(x, 0, 2.6, 14, P, 16), { tone: "mid" }));
  out.push(D(KNOBS.slice(0, 3).map(({ x }) => K.at([x, 0, 11])), { size: 0.7 }));
  return out.join("");
};
const LOCK = { on: lockBar(true), off: lockBar(false) };

const GAUGE_ART = (() => {
  const { x, y, z, r } = GAUGE, out: string[] = [];
  out.push(K.slab(box(x - 17, y - 12, 34, 26, 3), 0, 8), ...k.corners(box(x - 17, y - 12, 34, 26, 3), 5).map(([a, b]) => K.screw(a, b, 8, 1.4)));
  out.push(K.slab(box(x - 6, y - 4, 12, 10, 1.5), 8, z - r - 4, { crease: "lo" }));
  out.push(S(G.disc(-3, FACE, r, DIAL, P, { bevel: 0.8 }), { tone: "hi", crease: "lo" }), L(G.circleOf(DIAL, FACE, r - 4.4, P), { tone: "mid" }));
  const from = angle(0) - Math.PI / 2, to = angle(1) - Math.PI / 2;
  out.push(L(G.spokesOf(DIAL, FACE, r - 7, r - 4.4, 30, P, { from, to: to }), { tone: "lo" }), L(G.spokesOf(DIAL, FACE, r - 9, r - 4.4, 6, P, { from, to }) + G.spokesOf(DIAL, FACE, r - 9, r - 4.4, 1, P, { from: to, to }), { tone: "hi" }));
  out.push(K.post(x, y + 3, 3, z + r - 0.6, 4), K.post(x, y + 3, 4.6, z + r + 3, 3));
  return out.join("");
})();
/** Needle angle for a share of the scale, measured from straight up. */
function angle(share: number) { return -2.2 + 4.4 * share; }
const needle = (share: number) => {
  const a = angle(share), s = Math.sin(a), c = Math.cos(a), pt = (q: number): Point3 => [GAUGE.x + q * s, GAUGE.y + FACE + 0.4, GAUGE.z + q * c];
  return `<path class="iso-line" data-tone="lit" data-free="start" d="${k.segment(pt(-5), pt(GAUGE.r - 8), P)}" style="stroke-width:2.4"/>` + S(G.disc(FACE, FACE + 1.6, 2.6, DIAL, P), { tone: "hi" });
};

/** The error rod: a housing at the gauge, a bar along the front, and three pins that reach the knobs. */
const rod = (lit: boolean) => {
  const out: string[] = [];
  for (const x of [-48, -14, 20]) out.push(S(G.disc(40.5, 52, 2.8, G.frameOf([x, 0, 15], [0, 1, 0], [1, 0, 0], [0, 0, -1]), P), { tone: "mid", lit }));
  out.push(K.slab(box(-58, 50, 164, 7, 1.4), 11, 8, { tone: "hi", lit }));
  const arrows = [-34, 0, 40, 60, 80].map((x) => k.pathOf([K.at([x + 4, 57, 17.4]), K.at([x, 57, 15]), K.at([x + 4, 57, 12.6])])).join("");
  out.push(L(arrows, { tone: lit ? "hi" : "mid", free: true }), D([-52, -20, 14].map((x) => K.at([x, 53.5, 19])), { size: 0.7 }));
  return out.join("");
};
const ROD = { on: rod(true), off: rod(false) };
const GUIDES = [-62, 62].map((x) => K.slab(box(x, 46, 8, 22, 1.4), 0, 11)).join("");
const HOUSING = K.slab(box(102, 0, 26, 68, 3), 0, 9) + K.slab(box(104, 45, 22, 20, 2), 9, 14, { tone: "hi" }) + k.corners(box(104, 45, 22, 20, 2), 4.5).map(([x, y]) => K.screw(x, y, 23, 1.3)).join("")
  + L([12, 16].map((z) => K.pane("left", 65, 108, 122, z, z + 2)).join(""), { tone: "lo" });

export function TrainOrUse() {
  const [w, setW] = useState(FIRST);
  const [prev, setPrev] = useState(FIRST);
  const [steps, setSteps] = useState(0);
  const [locked, setLocked] = useState(false);
  const [asked, setAsked] = useState(0);
  const [go, setGo] = useState(0);
  const t = useClip(go, locked ? 1900 : 3200);
  const [lock] = useEase([locked ? 1 : 0], 700);
  const e = errorOf(w), before = errorOf(prev), busy = t < 1;
  const train = (n: number) => { let v = w; for (let i = 0; i < n; i++) v = learn(v); setPrev(w); setW(v); setSteps(steps + n); setGo(go + 1); };
  const reset = () => { setW(FIRST); setPrev(FIRST); setSteps(0); setLocked(false); setAsked(0); };
  // one clip: the card goes through, then (training only) the rod carries the error back and the knobs turn
  const inn = locked ? stage(t, 0, 0.5) : stage(t, 0, 0.3), out = go ? (locked ? stage(t, 0.45, 0.8) : stage(t, 0.27, 0.45)) : 0;
  const back = locked || !busy ? 0 : stage(t, 0.52, 0.72) - stage(t, 0.86, 1), turn = locked ? 1 : stage(t, 0.58, 0.8);
  const now = w.map((v, i) => prev[i] + (v - prev[i]) * turn), shown = before + (e - before) * (locked ? 1 : stage(t, 0.7, 0.95));
  const x = 38, width = 42 * out;
  return (
    <Plate title="One machine, two jobs"
      controls={locked
        ? <><Btn main disabled={busy} onClick={() => { setPrev(w); setAsked(asked + 1); setGo(go + 1); }}>Ask a question</Btn><Btn disabled={busy} onClick={() => { setLocked(false); setPrev(w); }}>Unlock the knobs</Btn><Btn disabled={busy} onClick={reset}>Start over</Btn></>
        : <><Btn main disabled={busy} onClick={() => train(1)}>Train one step</Btn><Btn disabled={busy} onClick={() => train(25)}>Train 25 steps</Btn><Btn disabled={busy || steps === 0} onClick={() => { setLocked(true); setPrev(w); }}>Lock it and use it</Btn>{steps > 0 && <Btn disabled={busy} onClick={reset}>Start over</Btn>}</>}
      say={locked
        ? <><b>This is inference.</b> The bar holds every knob and the error rod is unhooked. {asked === 0 ? "Ask it something and watch what moves." : <>{asked} question{asked > 1 ? "s" : ""} answered. A card went in, an answer came out, and <b>no knob moved</b>.</>}</>
        : steps === 0 ? <><b>This is training.</b> The six knobs are the weights, and they start in random places. The gauge shows how wrong the answers are: <b>{num(e, 2)}</b>.</>
        : <><b>Training, step {steps}.</b> Cards went in, answers came out, and the rod carried the error back to turn all six knobs a little. The error went from {num(before, 2)} to <b>{num(e, 2)}</b>.{e < 0.02 && " It is nearly zero, so the machine is ready to use."}</>}>
      <Scene w={W} h={H} label={locked ? `The knobs are locked by a bar and the error rod is unhooked. ${asked} questions answered.` : `A box with six knobs, a gauge that reads an error of ${num(e, 2)}, and a rod from the gauge back to the knobs. ${steps} training steps done.`}>
        {(f) => <>
          <Art html={BACK} />
          <Art html={STACK} transform={k.translateAlong(P, [-132, 0, 0])} />
          {busy && inn < 1 && <Art html={CARD} transform={k.translateAlong(P, [-132 + 100 * inn, 0, -5.2 * stage(inn, 0.1, 0.4)])} />}
          <Art html={LIP_IN} />
          <Art html={CASE} />
          {[0, 1, 2].map((i) => <g key={i}><Art html={KNOB[i]} /><path className="iso-line" data-tone="hi" d={hand(i, now[i])} style={{ strokeWidth: 2.2 }} /></g>)}
          <Art html={POSTS} />
          <Art html={locked ? LOCK.on : LOCK.off} transform={k.translateAlong(P, [0, 0, BH + 1.6 + 38 * (1 - lock)])} />
          {[3, 4, 5].map((i) => <g key={i}><Art html={KNOB[i]} /><path className="iso-line" data-tone="hi" d={hand(i, now[i])} style={{ strokeWidth: 2.2 }} /></g>)}
          <Art html={GAUGE_ART} /><Art html={needle(Math.min(1, shown / TOP / 1.05))} />
          {width > 1 && <Art html={K.slab(box(x, 6, width, 30, 0.5), 8.4, 1.8, { tone: "hi", hue: "sage", bevel: 0 })} />}
          <Art html={GUIDES} />
          <Art html={back > 0.02 ? ROD.on : ROD.off} transform={k.translateAlong(P, [-6 * back, 9 * lock, 0])} />
          <Art html={HOUSING} />
          <Name at={[80, K.at([-140, -58, 0])[1]]} f={f} dy={-10}>Questions</Name>
          <Name at={K.at([-2, 0, BH_TOP])} f={f} dy={-26}>{locked ? "Weights, locked" : "Weights"}</Name>
          <Name at={K.at([GAUGE.x, GAUGE.y, GAUGE.z + GAUGE.r + 7])} f={f} dy={-10}>Error</Name>
          <Name at={[K.at([-60, 78, -16])[0], K.at([-60, 78, -16])[1]]} f={f} dy={40}>{locked ? "Error rod, unhooked" : "Error goes back"}</Name>
        </>}
      </Scene>
    </Plate>
  );
}
