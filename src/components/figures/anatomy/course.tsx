"use client";
/** The whole course as one machine: a cabinet of weights, a trolley on a road, a press, and a tray of words. */
import { useMemo } from "react";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S } from "@/components/iso/parts";

const W = 640, H = 388;
const BENCH = box(-172, -62, 350, 130, 8);
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-128, 0, 92], [94, 0, 118]], W, H - 6, { pad: 14, headroom: 14, azimuth: 57 });
const K = kit(P);
const DOCK = -72, MID = 6, UNDER = 94, REST = 52;
const CAB = box(-160, -44, 62, 84, 2), CAB_H = 86, ROWS = 5, COLS = 3;
const LIT = { row: 3, col: 1 };
const cell = (row: number, col: number) => ({ x: CAB.x + 4 + col * 18.2, z: 5 + row * 15.8, w: 17, h: 14 });

function drawerFront(row: number, col: number, y: number, lit = false) {
  const c = cell(row, col), m = c.x + c.w / 2;
  return K.slab(box(c.x, y, c.w, 2, 0.6), c.z, c.h, { tone: lit ? "hi" : "mid", lit })
    + L(K.pane("left", y + 2, m - 5, m + 5, c.z + 7.5, c.z + 11.5), { tone: "lo" })
    + K.slab(box(m - 3.4, y + 2, 6.8, 2, 0.8), c.z + 3, 1.8, { tone: "mid", crease: "none", bevel: 0 });
}
const weights = (x: number, y: number, z: number, cols: number, rows: number, gap: number, s: number, h: number) => {
  const out: string[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push(K.slab(box(x + (c - (cols - 1) / 2) * gap - s / 2, y + (r - (rows - 1) / 2) * gap - s / 2, s, s, 0.8), z, h, { tone: "hi", hue: "clay", bevel: 0 }));
  return out.join("");
};

const BACK = (() => {
  const out = [K.bench(BENCH, { ruler: true })];
  // memory: a cabinet of drawers with a loading hatch on the road side
  out.push(K.slab(k.insetPlan(CAB, -2), 0, 4), K.slab(CAB, 4, CAB_H - 4, { tone: "hi" }));
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (r !== LIT.row || c !== LIT.col) out.push(drawerFront(r, c, CAB.y + CAB.d));
  const l = cell(LIT.row, LIT.col);
  out.push(`<path class="iso-hole" d="${K.pane("left", CAB.y + CAB.d, l.x, l.x + l.w, l.z, l.z + l.h)}"/>`);
  out.push(K.slab(k.insetPlan(CAB, -1.6), CAB_H, 3.4, { tone: "hi" }), L(k.planOutline(k.insetPlan(CAB, 4), CAB_H + 3.4, P), { tone: "faint" }));
  for (const [x, y] of k.corners(CAB, 5)) out.push(K.screw(x, y, CAB_H + 3.4, 1.4));
  const wall = CAB.x + CAB.w;
  out.push(L(K.pane("right", wall, -21, 21, 8, 50), { tone: "mid" }), `<path class="iso-hole" d="${K.pane("right", wall, -17, 17, 9, 46)}"/>`);
  out.push(D([[wall, -19, 12], [wall, 19, 12], [wall, -19, 46], [wall, 19, 46]].map((p) => K.at(p as [number, number, number])), { size: 0.6 }));
  out.push(L([58, 63, 68, 73].map((z) => K.pane("right", wall, -16, 16, z, z + 2)).join(""), { tone: "lo" }));
  // the road: sleepers, two rails, end stops
  for (let x = -90; x <= 116; x += 12) out.push(K.slab(box(x, -19, 5, 38, 0.8), 0, 1.4, { tone: "lo", bevel: 0 }));
  for (const y of [-14, 10]) out.push(K.slab(box(-97, y, 219, 4, 0.8), 1.4, 3, { bevel: 0.3 }));
  out.push(K.slab(box(120, -20, 5, 40, 1), 0, 10), K.screw(122.5, -15, 10, 1.4), K.screw(122.5, 15, 10, 1.4));
  // the chip: bed blocks and the two far posts of the press
  for (const y of [-42, 24]) out.push(K.slab(box(62, y, 66, 18, 2), 0, 7));
  for (const x of [71, 119]) out.push(K.post(x, -33, 6, 7, 3), K.post(x, -33, 4, 10, 74, { crease: "none" }), L([28, 60].map((z) => k.sideArc(x, -33, 4, z, P, 16)).join(""), { tone: "faint" }));
  return out.join("");
})();
const NEAR = (() => {
  const out: string[] = [];
  for (const x of [71, 119]) out.push(K.post(x, 33, 6, 7, 3), K.post(x, 33, 4, 10, 74, { crease: "none" }), L([28, 60].map((z) => k.sideArc(x, 33, 4, z, P, 16)).join(""), { tone: "faint" }));
  const crown = box(60, -42, 70, 84, 4);
  out.push(K.slab(crown, 82, 15, { tone: "hi", bevel: 1 }), L(k.sideSeam(crown, 86, P, 4), { tone: "faint" }), L(k.planOutline(k.insetPlan(crown, 4), 97, P), { tone: "faint" }));
  for (const [x, y] of k.corners(crown, 9)) out.push(K.screw(x, y, 97));
  // the chip's own face: a grid of small multipliers, seen on the crown
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) out.push(K.slab(box(76.5 + c * 10, -21 + r * 11, 7.4, 8.4, 0.8), 97, 2, { tone: "mid", bevel: 0 }));
  out.push(L(K.pane("left", 42, 78, 112, 88, 95), { tone: "lo" }), D([K.at([80.5, 42, 91.5]), K.at([109.5, 42, 91.5])], { size: 0.5 }));
  return out.join("");
})();
const TRAY = box(140, -34, 34, 72, 2);
const OUTLET = (() => {
  const out = [K.slab(box(131, -36, 9, 76, 1), 0, 16, { tone: "mid" })];
  out.push(K.slab(TRAY, 0, 2.4, { tone: "mid" }), L([-16, 2, 20].map((y) => k.lineOnTop([140, y], [174, y], 2.4, P)).join(""), { tone: "faint" }));
  for (let i = 0; i < 4; i++) out.push(`<path class="iso-hole" d="${K.pane("right", 140, -32 + i * 18, -18 + i * 18, 2.8, 8)}"/>`);
  return out.join("");
})();
const WORDS = ["The", "cat", "sat", "on"];
const word = (i: number, out: number) => out < 0.02 ? "" : K.slab(box(140, -32 + i * 18, 28 * out, 14, 1), 2.6, 4, { tone: "hi", hue: "sage", bevel: 0 })
  + (out > 0.98 ? k.faceTextSvg(k.topMatrix([154, -22.4 + i * 18], 6.6, P), WORDS[i], { size: 8.4, tone: "hi", anchor: "middle" }) : "");
const LIP = K.slab(box(174, -35, 3, 74, 1), 0, 7, { tone: "mid" });

const trolley = (load: "empty" | "full" | "small") => {
  const out: string[] = [];
  for (const y of [-12, 12]) for (const x of [-12, 12]) {
    const F = G.frameOf([x, y, 8], [0, 1, 0], [1, 0, 0], [0, 0, -1]);
    out.push(S(G.disc(-1.6, 1.6, 4, F, P), { tone: "mid" }), D(G.dotsOf(F, 1.6, 0, 1, P, { all: true }), { size: 0.5 }));
  }
  const deck = box(-20, -17, 40, 34, 2);
  out.push(K.slab(deck, 9.5, 4, { tone: "hi" }), L(k.planOutline(k.insetPlan(deck, 1.6), 13.5, P), { tone: "faint" }));
  if (load !== "empty") out.push(weights(0, 0, 13.5, 4, 3, 9.2, load === "full" ? 8 : 4.4, load === "full" ? 8 : 4.4));
  else out.push(D(k.dotGrid(-13.8, -9.2, 4, 3, 9.2, 13.5, P), { size: 0.6 }));
  out.push(K.slab(box(20, -3, 4, 6, 1), 10, 3, { bevel: 0 }));
  return out.join("");
};
const TROLLEY = { empty: trolley("empty"), full: trolley("full"), small: trolley("small") };
const ram = () => {
  const out: string[] = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) out.push(K.post(94 + (c - 1.5) * 9.2, (r - 1) * 9.2, 2.6, 0, 5, { crease: "none" }));
  const plate = box(72, -20, 44, 40, 3);
  out.push(K.slab(plate, 5, 7, { tone: "hi", lit: true }), L(k.planOutline(k.insetPlan(plate, 3), 12, P), { tone: "faint" }), ...k.corners(plate, 6).map(([x, y]) => K.screw(x, y, 12, 1.4)));
  out.push(K.post(94, 0, 9, 12, 3));
  return out.join("");
};
const RAM = ram();
/** The shaft between the ram and the crown: it grows as the ram comes down. */
const shaft = (z: number) => K.post(94, 0, 6, z + 15, Math.max(1, 82 - z - 15), { crease: "none" }) + L([18, 21].map((q) => k.sideArc(94, 0, 6, z + q, P, 16)).join(""), { tone: "lo" });

type Pose = { drawer: number; x: number; load: keyof typeof TROLLEY; ram: number; words: number[] };
/** One trip: load, roll to the press, strike, a word comes out, roll back. */
function trip(t: number, top: number) {
  return { x: DOCK + (UNDER - DOCK) * (stage(t, 0.05, 0.45) - stage(t, 0.75, 1)), ram: REST - (REST - top) * (stage(t, 0.46, 0.54) - stage(t, 0.58, 0.68)), out: stage(t, 0.56, 0.72), full: t < 0.74 };
}
function poseOf(step: number, t: number): Pose {
  if (step === 0) return { drawer: stage(t, 0, 1), x: DOCK, load: "empty", ram: REST, words: [0, 0, 0, 0] };
  if (step === 1) { const n = Math.min(1, Math.floor(t * 2)), q = trip(t * 2 - n, 21.5); return { drawer: 1 - stage(t, 0, 0.1), x: q.x, load: q.full ? "full" : "empty", ram: q.ram, words: [n ? 1 : q.out, n ? q.out : 0, 0, 0] }; }
  if (step === 2) return { drawer: 0, x: DOCK + (MID - DOCK) * stage(t, 0, 1), load: "full", ram: REST, words: [1, 1, 0, 0] };
  const q = trip(t * 0.72, 17.9);
  return { drawer: 0, x: q.x, load: "small", ram: q.ram, words: [q.out, q.out, q.out, q.out] };
}

export function CourseMachine({ step }: { step: number }) {
  const t = useClip(step, [700, 6400, 2600, 3600][step]);
  const { drawer, x, load, ram: z, words } = poseOf(step, t);
  const l = cell(LIT.row, LIT.col), face = CAB.y + CAB.d, pull = 24 * drawer;
  const open = useMemo(() => drawer < 0.02 ? drawerFront(LIT.row, LIT.col, face)
    : K.slab(box(l.x + 0.6, face, l.w - 1.2, pull, 0.2), l.z, 1.4, { bevel: 0 })
      + K.slab(box(l.x + 0.6, face, 1.2, pull, 0.2), l.z + 1.4, 8, { bevel: 0 })
      + (pull > 21 ? weights(l.x + l.w / 2, face + 10.5, l.z + 1.4, 2, 3, 6.6, 5.4, 5.4) : "")
      + K.slab(box(l.x + l.w - 1.8, face, 1.2, pull, 0.2), l.z + 1.4, 8, { bevel: 0 })
      + drawerFront(LIT.row, LIT.col, face + pull, true), [drawer, face, l.h, l.w, l.x, l.z, pull]);
  const tiles = words.map((v, i) => word(i, v)).join("");
  const road = K.at([-12, 24, 0]);
  return (
    <Scene w={W} h={H} label={["A cabinet of small drawers stands for memory. One drawer is open and full of weights.", "A trolley carries the weights to a press, the press comes down, and one word slides out. Then it all happens again.", "The loaded trolley is halfway along the road while the press waits.", "The trolley carries smaller weights, and one press gives four words."][step]}>
      {(f) => <>
        <Art html={BACK} />
        <Art html={TROLLEY[load]} transform={k.translateAlong(P, [x, 0, 0])} />
        <Art html={RAM} transform={k.translateAlong(P, [0, 0, z])} />
        <Art html={shaft(z)} />
        <Art html={NEAR} />
        <Art html={OUTLET} /><Art html={tiles} /><Art html={LIP} />
        <Art html={open} />
        <Name at={K.at([-129, -2, CAB_H + 3.4])} f={f} dy={5}>Memory</Name>
        <Name at={K.at([60, -42, 97])} f={f} dy={-12} c={step === 2 ? "var(--ochre)" : undefined}>{step === 2 ? "Chip, waiting" : "Chip"}</Name>
        <Name at={[road[0] - 20, H - 60]} f={f} dy={0} a="end" c={step === 2 ? "var(--ochre)" : undefined}>{step === 2 ? "The slow road" : step === 3 ? "Smaller load" : "The road"}</Name>
        <Name at={[W - 2, H - 4]} f={f} a="end">{step === 3 ? "4 words, 1 trip" : "Words out"}</Name>
      </>}
    </Scene>
  );
}
