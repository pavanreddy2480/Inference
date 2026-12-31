"use client";
/** A float as an address in a stepped shelf unit: the exponent sends the crane to a shelf, the mantissa to one of its eight slots. */
import { useState } from "react";
import { Btn, Plate, Range } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S } from "@/components/iso/parts";

/* FP8 E4M3, as in the chapter: 3 mantissa bits, bias 7. Only the four shelves from 1 to 16 are built here. */
const BIAS = 7, SLOTS = 8, SHELVES = [0, 1, 2, 3], ASKS = [5, 1.5, 3.3, 7, 11];
const valueOf = (e: number, m: number) => (1 + m / SLOTS) * 2 ** e;
const place = (v: number) => { const e = Math.floor(Math.log2(v)), m = Math.round((v / 2 ** e - 1) * SLOTS); return m === SLOTS ? { e: e + 1, m: 0 } : { e, m }; };
const bin = (v: number, n: number) => v.toString(2).padStart(n, "0");

const W = 640, H = 396;
const BENCH = box(-196, -52, 392, 124, 8);
const UNIT = 40, X0 = -136, REAR = -42, FRONT = -14, FOOT = 6, STEP = 25, FLOOR = 2.4, MAST = 122;
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-184, -42, 110], [X0 - 9, 1, MAST + 6]], W, H, { pad: 10, headroom: 0, azimuth: 63 });
const K = kit(P);
const wide = (e: number) => UNIT * 2 ** e, slot = (e: number) => wide(e) / SLOTS;
const levelZ = (e: number) => FOOT + (3 - e) * STEP, xOf = (e: number, m: number) => X0 + m * slot(e); // every shelf starts at the same end; wide ones are low
const DEPTH = FRONT - REAR;

const BACK = (() => {
  const out = [K.bench(BENCH, { ruler: true })], all = FOOT + 4 * STEP;
  // the crane's two rails, on sleepers
  for (let x = -174; x <= 180; x += 22) out.push(K.slab(box(x, -9, 5, 24, 0.8), 0, 1.2, { tone: "lo", bevel: 0 }));
  for (const y of [-7, 10]) out.push(K.slab(box(-182, y, 370, 3, 0.8), 1.2, 2.4, { bevel: 0.3 }));
  for (const x of [-187, 185]) out.push(K.slab(box(x, -10, 5, 26, 1), 0, 8), K.screw(x + 2.5, -5, 8, 1.2), K.screw(x + 2.5, 11, 8, 1.2));
  // the tall end of the unit, with a name plate for each shelf
  out.push(K.slab(box(-183, REAR + 2, 50 + wide(3), DEPTH - 5, 1), 0, FOOT));
  const end = box(-185, REAR, 49, DEPTH, 1);
  out.push(K.slab(end, FOOT, all - FOOT, { tone: "hi", bevel: 0.6 }));
  return out.join("");
})();
const plate = (e: number, on: boolean) => {
  const z = levelZ(e);
  return `<path d="${K.pane("left", FRONT, -183, -149, z + 4, z + 22)}" class="iso-line" data-tone="${on ? "hi" : "lo"}" style="fill:${on ? "color-mix(in srgb,var(--ink-blue) 30%,var(--card))" : "var(--card)"}"/>`
    + k.faceTextSvg(k.sideMatrix([-166, FRONT], z + 8.2, P, "left"), `${2 ** e}–${2 ** (e + 1)}`, { size: 14, tone: "hi", anchor: "middle" });
};
const PLATES = SHELVES.map((e) => [plate(e, false), plate(e, true)]);
const base = (e: number, on: boolean) => K.slab(box(X0, REAR, wide(e) + 2, DEPTH, 0.6), levelZ(e), FLOOR, { tone: "hi", hue: on ? "blue" : undefined, bevel: 0 })
  + K.slab(box(X0, REAR, wide(e) + 2, 2, 0.2), levelZ(e) + FLOOR, STEP - FLOOR - 2, { bevel: 0 });
const BASES = SHELVES.map((e) => [base(e, false), base(e, true)]);
/** A divider at the start of every slot. The last one is the end wall of the shelf. */
const WALLS = SHELVES.map((e) => Array.from({ length: SLOTS + 1 }, (_, j) => K.slab(box(xOf(e, j), REAR + 2, j === SLOTS ? 2 : 0.9, DEPTH - 2, 0.1), levelZ(e) + FLOOR, STEP - FLOOR - 2, { bevel: 0, tone: "mid", crease: "none" })));
const ROOFS = SHELVES.map((e) => {
  const top = box(e ? X0 : -185, REAR, wide(e) + 2 + (e ? 0 : 49), DEPTH, 0.8), z = levelZ(e) + STEP - 2;
  const open = box(top.x + (e ? wide(e) / 2 : 0), REAR, e ? wide(e) / 2 : top.w, DEPTH, 1);
  return K.slab(top, z, 2, { tone: "hi", bevel: 0 }) + L(k.planOutline(k.insetPlan({ ...open, x: open.x + (e ? 3 : 0), w: open.w - (e ? 3 : 0) }, 3), z + 2, P), { tone: "faint" })
    + k.corners({ ...open, x: open.x + (e ? 3 : 0), w: open.w - (e ? 3 : 0) }, 6.5).map(([x, y]) => K.screw(x, y, z + 2, 1.2)).join("");
});
const SPOT = SHELVES.map((e) => K.slab(box(0.9, REAR + 2, slot(e) - 0.9, DEPTH - 2, 0.1), levelZ(e) + FLOOR, 0.5, { tone: "hi", hue: "sage", bevel: 0 }));
/** The number: a book as thin as the narrowest slot, standing at the start of its slot. */
const BOOK = K.slab(box(1, 0, 3.7, 22, 0.4), 0, 17, { tone: "hi", hue: "ochre", bevel: 0 }) + L([3.4, 13].map((z) => K.pane("left", 22, 1, 4.7, z, z + 1.2)).join(""), { tone: "hi" });

/* The crane: a truck on the rails, a mast, and a table that climbs it. The pusher slides the book off the table into the slot. */
const TRUCK = (() => {
  const out: string[] = [];
  for (const y of [-5.5, 11.5]) for (const x of [-16, 8]) out.push(S(G.disc(-1.6, 1.6, 2.8, G.frameOf([x, y, 6], [0, 1, 0], [1, 0, 0], [0, 0, -1]), P), { tone: "mid" }));
  const deck = box(-22, -10, 36, 26, 2);
  out.push(K.slab(deck, 6, 4, { tone: "hi" }), ...k.corners(deck, 4).map(([x, y]) => K.screw(x, y, 10, 1)));
  out.push(K.post(-9, 3, 5.4, 10, 3), K.post(-9, 3, 2.2, 13, MAST - 13, { crease: "none" }));
  for (let z = 24; z < MAST - 4; z += 10) out.push(L(k.sideArc(-9, 3, 2.2, z, P, 12), { tone: "faint" }));
  out.push(K.slab(box(-14, -1, 10, 8, 1.4), MAST, 5, { tone: "hi" }), K.screw(-9, 3, MAST + 5, 1.6));
  return out.join("");
})();
const TABLE = K.slab(box(-14, -2, 10, 10, 1.4), -5, 11, { tone: "hi" }) + D([[-11, 8, 0.5], [-7, 8, 0.5]].map((p) => K.at(p as [number, number, number])), { size: 0.6 }) + K.slab(box(-5, FRONT + 1.4, 14, 27, 1), -3, 3, { tone: "hi" });
const pusher = (into: number) => { const y = 10 - 25 * into; // the plate behind the book, on its rod
  return K.slab(box(0, y, 5.7, 1.8, 0.4), 1.5, 11, { tone: "hi", bevel: 0 }) + K.slab(box(1.8, y + 1.8, 2, 20, 0.6), 5.5, 2, { bevel: 0 }) + K.slab(box(0.4, y + 21.8, 4.8, 2, 0.5), 3.5, 6, { bevel: 0 }); };
const RACK = (() => { // the eight-bit register: sign, exponent, mantissa
  const c = box(-102, 34, 212, 24, 2);
  return K.slab(c, 0, 5, { tone: "hi", bevel: 0.6 }) + k.corners(c, 3.4).map(([x, y]) => K.screw(x, y, 5, 0.9)).join("");
})();
const bitX = (i: number) => -95 + i * 23 + (i > 0 ? 8 : 0) + (i > 4 ? 8 : 0);
const key = (i: number, up: number) => K.slab(box(bitX(i), 36.5, 19, 19, 1.6), 5, 3 + 6 * up, { tone: "hi", hue: i === 0 ? undefined : i < 5 ? "blue" : "sage", bevel: 0 });

type Pose = { x: number; z: number; into: number };
type Goal = { e: number; m: number; ask: number | null };
const rest = (g: Goal): Pose => ({ x: xOf(g.e, g.m), z: levelZ(g.e) + FLOOR, into: 1 });
export function ShelvesAndSlots() {
  const [goal, setGoal] = useState<Goal>({ e: 2, m: 2, ask: 5 });
  const [old, setOld] = useState<Goal>(goal);
  const [from, setFrom] = useState<Pose>(rest(goal));
  const [go, setGo] = useState(0);
  const t = useClip(go, 3600), busy = t < 1, { e, m, ask } = goal, end = rest(goal), v = valueOf(e, m), gap = 2 ** e / SLOTS;
  const exact = ask === null ? end.x : X0 + (ask / 2 ** e - 1) * wide(e); // where the asked number would really be
  const out = stage(t, 0, 0.16), up = stage(t, 0.18, 0.42), along = stage(t, 0.46, 0.74), snap = stage(t, 0.75, 0.8), home = stage(t, 0.81, 0.91), away = stage(t, 0.92, 1);
  const pose = { x: +(from.x + (exact - from.x) * along + (end.x - exact) * snap).toFixed(2), z: +(from.z + (end.z - from.z) * up).toFixed(2), into: +(from.into * (1 - out) + home).toFixed(3) };
  const run = (next: Goal) => { setOld({ ...goal, e: up > 0.98 ? e : old.e, m: snap > 0.98 ? m : old.m }); setFrom(pose); setGoal(next); setGo(go + 1); };
  const onShelf = up > 0.98 ? e : -1, spot = snap > 0.98 ? 1 : 0;
  const bits = (g: { e: number; m: number }) => `0${bin(g.e + BIAS, 4)}${bin(g.m, 3)}`, was = bits(old), is = bits(goal);
  const rise = (i: number) => { const p = i < 5 ? up : along; return +was[i] + (+is[i] - +was[i]) * p; };
  // the book is inside a slot only at the ends of the clip; in between it rides in front of the whole unit
  const inside = pose.into > 0.02 ? (home > 0 ? { e, m } : from.into > 0.9 ? { e: old.e, m: old.m } : null) : null;
  const book = <Art html={BOOK} transform={k.translateAlong(P, [pose.x, -11 - 25 * pose.into, pose.z])} />;
  const code = `0 ${bin(e + BIAS, 4)} ${bin(m, 3)}`, low = 2 ** e;
  return (
    <Plate title="The exponent picks the shelf, the mantissa the slot"
      controls={<>
        {ASKS.map((q) => <Btn key={q} on={ask === q} onClick={() => run({ ...place(q), ask: q })} label={`Store ${q}`}>{q}</Btn>)}
        <Range label="Exponent" min={0} max={3} value={e} show={`${bin(e + BIAS, 4)}`} onChange={(q) => run({ e: q, m, ask: null })} />
        <Range label="Mantissa" min={0} max={7} value={m} show={bin(m, 3)} onChange={(q) => run({ e, m: q, ask: null })} />
      </>}
      say={busy
        ? <>{ask !== null && <>Storing <b>{ask}</b>. </>}First the crane goes to the shelf. That is the exponent. Then it goes along to the slot. That is the mantissa.</>
        : <>{ask !== null && ask !== v
          ? <><b>{ask} has no slot of its own.</b> On the shelf from {low} to {low * 2}, the nearest slots are {v} and {v < ask ? v + gap : v - gap}. The closer one is {v}, so <b>{v}</b> is stored, as <b>{code}</b>.</>
          : <><b>{v} = {low} × {1 + m / SLOTS}.</b> The exponent is {e}, stored as {e} + {BIAS} = {e + BIAS}: the shelf from {low} to {low * 2}. The mantissa is {m}: go {m} slots along. Stored: <b>{code}</b>.</>} Every shelf has 8 slots. On this one they are <b>{gap}</b> apart. (FP8 E4M3 has more shelves than these four.)</>}>
      <Scene w={W} h={H} label={`A stepped shelf unit with four shelves. Each has eight slots, and each is twice as wide as the one above. A book stands on the shelf from ${low} to ${low * 2}, in slot ${m} of 0 to 7. That is ${v}, with bits ${code}.`}>
        {(f) => <>
          <Art html={BACK} />{SHELVES.map((q) => <Art key={q} html={PLATES[q][+(q === onShelf)]} />)}
          {[3, 2, 1, 0].map((q) => <g key={q}><Art html={BASES[q][+(q === onShelf)]} />
            {WALLS[q].map((wall, j) => <g key={j}><Art html={wall} />{q === onShelf && j === m && spot > 0 && <Art html={SPOT[q]} transform={k.translateAlong(P, [xOf(q, j), 0, 0])} />}{inside && inside.e === q && inside.m === j && book}</g>)}
            <Art html={ROOFS[q]} /></g>)}
          <Art html={TRUCK} transform={k.translateAlong(P, [pose.x, 0, 0])} />
          <g transform={k.translateAlong(P, [pose.x, 0, pose.z])}><Art html={TABLE} /></g>
          {!inside && book}
          <Art html={pusher(home > 0 ? home - away : from.into > 0.9 ? stage(t, 0, 0.06) * (1 - out) : pose.into)} transform={k.translateAlong(P, [pose.x, 0, pose.z])} />
          <Art html={RACK} />
          {[...is].map((_, i) => { const r = rise(i); return <g key={i}><Art html={key(i, +r.toFixed(2))} />
            <text transform={k.topMatrix([bitX(i) + 9.5, 51.6], 8 + 6 * r, P)} fontSize={16} fontWeight={700} textAnchor="middle" fill="var(--ink)">{r > 0.5 ? 1 : 0}</text></g>; })}
          <Name at={K.at([bitX(1) + 24, 72, -11])} f={f} dy={26} c="var(--ink-blue)">Exponent</Name>
          <Name at={K.at([bitX(5) + 40, 72, -11])} f={f} dy={26} c="var(--sage)">Mantissa</Name>
          <Name at={K.at([110, REAR, levelZ(3) + STEP + 26])} f={f} dy={-26}>{busy ? "Storing" : "Stored"}: {busy ? "…" : v}</Name>
        </>}
      </Scene>
    </Plate>
  );
}
