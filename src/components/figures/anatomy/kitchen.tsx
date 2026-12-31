"use client";
/** Batching as a kitchen: one trolley trip to the pantry (reading all the weights), then an arm serves every dish on the counter. */
import { useState } from "react";
import { Btn, num, Plate, Range } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S } from "@/components/iso/parts";
import type { Point3 } from "@/components/iso/iso-kit";

/* The model, in made-up kitchen seconds: one walk per round, then a moment for each dish. */
const TRIP = 4, PER_DISH = 0.25, MOST = 24;
const roundOf = (n: number) => TRIP + PER_DISH * n;
const perMinute = (n: number) => (60 * n) / roundOf(n);

/** 0.25 stays 0.25 and 5.00 becomes 5. */
const short = (v: number) => `${+v.toFixed(2)}`;

const W = 640, H = 396;
const BENCH = box(-178, -64, 360, 134, 8);
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-172, -34, 88], [-52, -44, 116]], W, H, { pad: 12, headroom: 12, azimuth: 58 });
const K = kit(P);
const HOLE = (d: string) => `<path class="iso-hole" d="${d}"/>`;

/* pantry: an open cupboard with four shelves of jars */
const PAN = box(-168, -40, 60, 72, 1.5), PAN_H = 84, SHELF = 19.4;
const jar = (x: number, y: number, z: number, h: number) => K.post(x, y, 4.6, z, h, { tone: "hi", hue: "clay", crease: "none" }) + K.post(x, y, 3.4, z + h, 2, { tone: "mid" });
const PANTRY = (() => {
  const { x, y, w, d } = PAN, out: string[] = [];
  for (const [a, b] of K.depth(k.corners(PAN, 7))) out.push(K.post(a, b, 4, 0, 3));
  out.push(K.slab(box(x, y, w, 3, 0.4), 3, PAN_H - 3), K.slab(box(x, y, 3, d, 0.4), 3, PAN_H - 3));
  out.push(HOLE(K.pane("left", y + 3, x + 3, x + w - 3, 4, PAN_H)));
  for (let s = 0; s < 4; s++) {
    const z = 3 + s * SHELF;
    out.push(K.slab(box(x + 3, y + 3, w - 6, d - 3, 0.4), z, 2.4, { tone: "hi", bevel: 0 }));
    for (const row of [40, 53]) for (let c = 0; c < 4; c++) out.push(jar(x + 9.8 + c * 12.8, y + row + 10, z + 2.4, 9 + ((s * 3 + c) % 3)));
    out.push(L(k.segment([x + 3, y + d, z], [x + w - 3, y + d, z], P), { tone: "mid" }));
  }
  // the side wall that faces the track, with the hatch the trolley loads at
  out.push(K.slab(box(x + w - 3, y, 3, d, 0.4), 3, PAN_H - 3, { tone: "hi" }));
  out.push(L(K.pane("right", x + w, -21, 21, 9, 46), { tone: "mid" }), HOLE(K.pane("right", x + w, -17, 17, 12, 42)));
  out.push(D(([[-19, 11], [19, 11], [-19, 44], [19, 44]] as const).map(([a, z]) => K.at([x + w, a, z])), { size: 0.6 }));
  out.push(L([56, 61, 66, 71].map((z) => K.pane("right", x + w, -16, 16, z, z + 2)).join(""), { tone: "lo" }));
  const top = k.insetPlan(PAN, -2);
  out.push(K.slab(top, PAN_H, 4, { tone: "hi", bevel: 0.8 }), L(k.planOutline(k.insetPlan(top, 5), PAN_H + 4, P), { tone: "faint" }), ...k.corners(top, 6).map(([a, b]) => K.screw(a, b, PAN_H + 4, 1.4)));
  return out.join("");
})();

/* counter: a cupboard with doors, and 24 marked places on its top */
const CTR = box(46, -40, 122, 82, 3), CT = 26, COLS = 6, ROWS = 4, STEP = 19;
const spot = (i: number) => { const c = Math.floor(i / ROWS), r = i % ROWS; return { x: 59.5 + c * STEP, y: -27.5 + (c % 2 ? ROWS - 1 - r : r) * STEP }; };
const ORDER = Array.from({ length: MOST }, (_, i) => i).sort((a, b) => { const p = spot(a), q = spot(b); return k.depthOf([p.x, p.y, 0], P) - k.depthOf([q.x, q.y, 0], P); });
const COUNTER = (() => {
  const { x, y, w, d } = CTR, face = y + d, side = x + w, out: string[] = [];
  out.push(K.slab(k.insetPlan(CTR, 4), 0, 4, { tone: "lo" }), K.slab(k.insetPlan(CTR, 2), 4, CT - 7, { tone: "hi" }));
  for (let i = 0; i < 4; i++) {
    const a = x + 6 + i * 28;
    out.push(L(K.pane("left", face - 2, a, a + 26, 6, 21), { tone: "mid" }), L(K.pane("left", face - 2, a + 3, a + 23, 8.4, 15), { tone: "faint" }));
    out.push(K.slab(box(a + 8, face - 2, 10, 2, 0.8), 17, 1.8, { tone: "mid", crease: "none", bevel: 0 }));
  }
  out.push(L([9, 13, 17].map((z) => K.pane("right", side - 2, -24, 24, z, z + 2)).join(""), { tone: "lo" }));
  out.push(K.slab(CTR, CT - 3, 3, { tone: "hi", bevel: 0.8 }), L(k.planOutline(k.insetPlan(CTR, 2.6), CT, P), { tone: "faint" }));
  for (let i = 0; i < MOST; i++) { const p = spot(i); out.push(L(k.ring(p.x, p.y, 5, CT, P, 24), { tone: "faint" })); }
  return out.join("");
})();
const PLATE_ART = K.post(0, 0, 5, CT, 1, { tone: "lo" }) + K.post(0, 0, 8.4, CT + 1, 1.6, { tone: "hi" }) + L(k.ring(0, 0, 6, CT + 2.6, P, 28), { tone: "lo" });
const FOOD = K.post(0, 0, 4.8, CT + 2.6, 4.6, { tone: "hi", hue: "sage" });

/* the arm: a rail along the back, a boom that slides on it, and a dropper that slides on the boom */
const RZ = 62, RY = -53, HOME = { x: 38, y: -8 };
const RAIL = (() => {
  const out: string[] = [];
  for (const x of [8, 176]) out.push(K.slab(box(x - 7, RY - 7, 14, 14, 2), 0, 4), K.screw(x + 4, RY + 4, 4, 1.1), K.post(x, RY, 3.6, 4, RZ - 4, { crease: "none" }), L([20, 44].map((z) => k.sideArc(x, RY, 3.6, z, P, 16)).join(""), { tone: "faint" }));
  out.push(K.slab(box(2, RY - 4, 180, 8, 1), RZ, 5, { tone: "hi" }), L(k.segment([2, RY + 4, RZ + 2.5], [182, RY + 4, RZ + 2.5], P), { tone: "faint" }));
  return out.join("");
})();
const BOOM = K.slab(box(-8, RY - 6, 16, 14, 1.5), RZ + 5, 5, { tone: "hi" }) + K.screw(-4.5, RY - 2, RZ + 10, 1.2) + K.screw(4.5, RY - 2, RZ + 10, 1.2)
  + K.slab(box(-2.6, RY + 8, 5.2, 92, 0.8), RZ + 5, 5, { tone: "mid" }) + K.slab(box(-4, RY + 100, 8, 3, 0.8), RZ + 4, 7);
const dropper = (tip: number) => {
  const z = RZ + 3, out = [K.slab(box(-5, -6, 8, 12, 1), z + 7, 3, { tone: "hi" })];
  out.push(K.post(7, 0, 3.4, tip, 3), K.post(7, 0, 1.9, tip + 3, z - tip - 3, { crease: "none" }));
  out.push(K.slab(box(3, -6, 8.5, 12, 1.2), z, 10, { tone: "hi" }), D([K.at([11.5, -3, z + 5]), K.at([11.5, 3, z + 5])], { size: 0.6 }));
  out.push(K.post(7, 0, 1.9, z + 10, Math.max(1, tip - CT + 1), { crease: "none" }), K.post(7, 0, 3, z + 10 + Math.max(1, tip - CT + 1), 2));
  return out.join("");
};
const UP = CT + 24, DOWN = CT + 8;

/* the track, and the trolley with twelve jars: every weight, every round */
const NEARBY = -84, DOCK = 18;
const TRACK = (() => {
  const out: string[] = [];
  for (let x = -103; x <= 38; x += 12) out.push(K.slab(box(x, -19, 5, 38, 0.8), 0, 1.4, { tone: "lo", bevel: 0 }));
  for (const y of [-14, 10]) out.push(K.slab(box(-108, y, 150, 4, 0.8), 1.4, 3, { bevel: 0.3 }));
  return out.join("") + K.slab(box(41, -18, 4, 36, 1), 0, 9);
})();
const trolley = (jars: number) => {
  const out: string[] = [], deck = box(-20, -17, 40, 34, 2);
  for (const y of [-12, 12]) for (const x of [-12, 12]) { const F = G.frameOf([x, y, 8], [0, 1, 0], [1, 0, 0], [0, 0, -1]); out.push(S(G.disc(-1.6, 1.6, 4, F, P), { tone: "mid" }), D(G.dotsOf(F, 1.6, 0, 1, P, { all: true }), { size: 0.5 })); }
  out.push(K.slab(deck, 9.5, 4, { tone: "hi" }), L(k.planOutline(k.insetPlan(deck, 1.6), 13.5, P), { tone: "faint" }));
  for (let i = 0; i < 12; i++) { const x = -14.1 + (i % 4) * 9.4, y = -10 + Math.floor(i / 4) * 10; out.push(i < jars ? K.post(x, y, 4, 13.5, 8, { tone: "hi", hue: "clay", crease: "none" }) + K.post(x, y, 3, 21.5, 1.8) : L(k.ring(x, y, 3, 13.5, P, 20), { tone: "faint" })); }
  return out.join("");
};
const TROLLEY = Array.from({ length: 13 }, (_, i) => trolley(i));

/* the clock: one turn is ten seconds */
const CLOCK = { x: -52, y: -46, z: 72, r: 36 }, FACE = 7;
const DIAL = G.frameOf([CLOCK.x, CLOCK.y, CLOCK.z], [0, 1, 0], [1, 0, 0], [0, 0, -1]);
const turn = (s: number) => (s / 10) * 2 * Math.PI - Math.PI / 2;
const CLOCK_ART = (() => {
  const { x, y, z, r } = CLOCK, foot = box(x - 20, y - 13, 40, 26, 3), out: string[] = [];
  out.push(K.slab(foot, 0, 7), ...k.corners(foot, 5).map(([a, b]) => K.screw(a, b, 7, 1.4)), K.slab(box(x - 7, y - 4, 14, 9, 1.5), 7, z - r - 4));
  out.push(S(G.disc(-4, FACE, r, DIAL, P, { bevel: 0.8 }), { tone: "hi", crease: "lo" }), L(G.circleOf(DIAL, FACE, r - 3.4, P), { tone: "mid" }));
  out.push(K.post(x, y + 1, 3, z + r - 0.8, 3.6), K.post(x, y + 1, 5, z + r + 2.8, 3));
  return out.join("");
})();
const wedge = (from: number, to: number, hue: string) => {
  const n = Math.max(2, Math.ceil((to - from) * 7)), r = CLOCK.r - 9.4;
  const pts = Array.from({ length: n + 1 }, (_, i) => K.at(G.pointOf(DIAL, FACE, r, turn(from + ((to - from) * i) / n))));
  return `<path d="${k.pathOf([K.at(G.pointOf(DIAL, FACE, 0, 0)), ...pts], true)}" style="fill:color-mix(in srgb,var(--${hue}) 62%,var(--card));stroke:color-mix(in srgb,var(--${hue}) 60%,var(--ink));stroke-width:.85"/>`;
};
const MARKS = L(G.spokesOf(DIAL, FACE, CLOCK.r - 6, CLOCK.r - 3.4, 40, P), { tone: "lo" }) + L(G.spokesOf(DIAL, FACE, CLOCK.r - 8, CLOCK.r - 3.4, 10, P, { phase: -Math.PI / 2 }), { tone: "hi", free: "start" });
const needle = (s: number) => `<path class="iso-line" data-tone="hi" data-free="end" d="${k.segment(G.pointOf(DIAL, FACE, 0, 0), G.pointOf(DIAL, FACE, CLOCK.r - 9, turn(s)), P)}" style="stroke-width:2.6"/>` + S(G.disc(FACE, FACE + 2, 3, DIAL, P), { tone: "hi" });
const BASE = K.bench(BENCH, { ruler: true }) + TRACK + PANTRY + CLOCK_ART;

/** Where everything is `s` seconds into a round for `n` dishes. */
function poseOf(s: number, n: number) {
  const x = DOCK + (NEARBY - DOCK) * (stage(s, 0, 1.6) - stage(s, 2.4, TRIP));
  const jars = s < 1.6 ? Math.round(12 * (1 - s / 0.5)) : Math.round(((s - 1.6) / 0.8) * 12);
  const last = spot(n - 1), q = Math.max(0, s - TRIP) / PER_DISH, i = Math.min(n - 1, Math.floor(q)), u = q >= n ? 1 : q - i;
  const from = i ? spot(i - 1) : HOME, to = spot(i), m = stage(u, 0, 0.45), home = stage(s, 0, 0.8);
  const arm = s < TRIP ? { x: last.x + (HOME.x - last.x) * home, y: last.y + (HOME.y - last.y) * home } : { x: from.x + (to.x - from.x) * m, y: from.y + (to.y - from.y) * m };
  return { x, jars: Math.max(0, Math.min(12, jars)), arm, dip: s < TRIP ? 0 : stage(u, 0.4, 0.62) - stage(u, 0.7, 0.95), served: Math.min(n, Math.floor(q + 0.4)) };
}

export function OneTripManyDishes() {
  const [n, setN] = useState(1);
  const [round, setRound] = useState(0);
  const [done, setDone] = useState(false);
  const secs = roundOf(n), t = useClip(done ? `round-${round}` : "rest", done ? secs * 560 : 0), s = done ? t * secs : 0;
  const pose = done ? poseOf(s, n) : { x: DOCK, jars: 0, arm: HOME, dip: 0, served: 0 };
  const busy = done && t < 1, walking = busy && s < TRIP;
  const dishes = n === 1 ? "1 dish" : `${n} dishes`, more = perMinute(n) / perMinute(1), slower = secs / roundOf(1);
  return (
    <Plate title="One trip can serve many dishes"
      controls={<><Range label="Dishes" value={n} min={1} max={MOST} onChange={(v) => { setN(v); setDone(false); }} show={`${n}`} /><Btn main disabled={busy} onClick={() => { setDone(true); setRound(round + 1); }}>Make one round</Btn></>}
      say={<><b>{dishes}: {TRIP} s of walking + {short(PER_DISH * n)} s of serving = {short(secs)} s.</b> Every diner waits that long for each step, and the kitchen serves <b>{perMinute(n).toFixed(0)} dishes a minute</b>.{" "}
        {n === 1 ? "Nearly all of the round is walking. Add dishes and look at the clock." : <>Next to a single dish, that is {num(more, 1)} times the output for {num(slower, 1)} times the wait. The walk did not get any longer.</>}</>}>
      <Scene w={W} h={H} label={`A toy kitchen: a pantry of jars, a trolley on a track, a counter with ${dishes}, and an arm above them. The clock shows ${TRIP} seconds of walking and ${short(PER_DISH * n)} seconds of serving.`}>
        {(f) => <>
          <Art html={BASE} />
          <Art html={wedge(0, TRIP, "ochre")} /><Art html={wedge(TRIP, secs, "sage")} /><Art html={MARKS} /><Art html={needle(s)} />
          <Art html={RAIL} />
          <Art html={TROLLEY[pose.jars]} transform={k.translateAlong(P, [pose.x, 0, 0])} />
          <Art html={COUNTER} />
          {ORDER.filter((i) => i < n).map((i) => { const p = spot(i), at = k.translateAlong(P, [p.x, p.y, 0]); return <g key={i}><Art html={PLATE_ART} transform={at} />{i < pose.served && <Art html={FOOD} transform={at} />}</g>; })}
          <Art html={BOOM} transform={k.translateAlong(P, [pose.arm.x - 7, 0, 0])} />
          <Art html={dropper(UP + (DOWN - UP) * pose.dip)} transform={k.translateAlong(P, [pose.arm.x - 7, pose.arm.y, 0])} />
          <Name at={K.at([PAN.x + PAN.w / 2, PAN.y + PAN.d / 2, PAN_H + 4])} f={f} dy={5} size={13}>Pantry</Name>
          <Name at={K.at([CLOCK.x, CLOCK.y, CLOCK.z + CLOCK.r + 6] as Point3)} f={f} dy={-10}>{short(secs)} s a round</Name>
          <Name at={[K.at([-90, 70, -16])[0], K.at([-90, 70, -16])[1]]} f={f} dy={38} c={walking ? "var(--ochre)" : undefined}>The long walk</Name>
          <Name at={[W - 4, K.at([120, RY, RZ])[1]]} f={f} dy={-30} a="end">{perMinute(n).toFixed(0)} a minute</Name>
        </>}
      </Scene>
    </Plate>
  );
}
