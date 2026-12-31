"use client";
/** Batching as a printing press: a heavy plate of weights rides a hoist from its store to the press bed. One trip can print one sheet, or a whole bed of them. */
import { useState } from "react";
import { Btn, Plate, Range } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S } from "@/components/iso/parts";

/* W is 4 × 5: a request is 4 numbers, its answer is 5 numbers, and each request costs 20 multiply-adds. */
const IN = 4, OUT = 5, WEIGHTS = IN * OUT, MAX = 8;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

const W = 640, H = 396;
const BENCH = box(-186, -62, 372, 136, 8);
const AXIS = -14, GIRDER = 100; // the hoist runs along y = AXIS, under a girder at this height
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-176, AXIS, GIRDER + 22], [172, AXIS, GIRDER + 22]], W, H, { pad: 10, headroom: 0, azimuth: 62, elevation: 33 });
const K = kit(P);
const STORE = box(-168, -46, 116, 64, 3), SHELF = 40;
const TABLE = box(36, -48, 122, 112, 3), BED = 13, SLOT = 13, X0 = 45;
const PLATE = { w: 104, d: 54, h: 6 }, HOME = -110, PRESS = X0 + 52, FLY = 58; // plate centres, and how high its underside flies

const BACK = (() => {
  const out = [K.bench(BENCH, { ruler: true })];
  // left leg of the hoist
  out.push(K.slab(box(-183, AXIS - 13, 13, 26, 2), 0, 5), K.slab(box(-180, AXIS - 6, 7, 12, 1), 5, GIRDER - 5, { crease: "none" }));
  // the store: a rack whose shelves hold the plates of other layers, with a cradle on top
  out.push(K.slab(k.insetPlan(STORE, -2.5), 0, 3), K.slab(STORE, 3, SHELF - 3, { tone: "hi", bevel: 0.8 }));
  const { x, y, w, d } = STORE, f = y + d;
  for (const z of [7, 18, 29]) {
    out.push(`<path class="iso-hole" d="${K.pane("left", f, x + 5, x + w - 5, z, z + 8)}"/>`);
    out.push(`<path d="${K.pane("left", f, x + 8, x + w - 8, z, z + 5)}" class="iso-line" data-tone="mid" style="fill:color-mix(in srgb,var(--clay) 34%,var(--card))"/>`);
    out.push(D([x + 14, x + w - 14].map((q) => K.at([q, f, z + 2.5])), { size: 0.6 }), L(K.pane("right", x + w, y + 10, f - 10, z + 1, z + 7), { tone: "lo" }), D([K.at([x + w, AXIS, z + 4])], { size: 0.7 }));
  }
  out.push(L(k.planOutline(k.insetPlan(STORE, 2.6), SHELF, P), { tone: "faint" }), ...k.corners(STORE, 5).map(([a, b]) => K.screw(a, b, SHELF, 1.2)));
  for (const q of [HOME - 40, HOME + 32]) out.push(K.slab(box(q, y + 8, 8, d - 16, 1), SHELF, 3));
  // the press: a feed table in front, the bed behind it, eight guided places
  out.push(K.slab(k.insetPlan(TABLE, -3), 0, 3), K.slab(TABLE, 3, BED - 3, { tone: "hi", bevel: 0.8, inner: L(k.sideSeam(TABLE, 6, P, 4), { tone: "faint" }) }));
  const bed = box(X0 - 3, AXIS - 30, 8 * SLOT + 6, 60, 1);
  out.push(L(k.planOutline(bed, BED, P), { tone: "mid" }), L(range(MAX + 1).map((i) => k.lineOnTop([X0 + i * SLOT, AXIS - 30], [X0 + i * SLOT, 60], BED, P)).join(""), { tone: "lo" }), L(k.lineOnTop([X0, 60], [X0 + 8 * SLOT, 60], BED, P), { tone: "lo" }));
  for (const q of [X0 - 5, X0 + 8 * SLOT + 5]) out.push(pin(q, AXIS - 31));
  return out.join("");
})();
/** A guide pin at a corner of the bed. The plate comes down between the four. */
function pin(x: number, y: number) { return K.post(x, y, 4, BED, 2) + K.post(x, y, 2.2, BED + 2, 20, { crease: "none" }) + K.post(x, y, 3, BED + 22, 2.4); }
const FRONT_PINS = [X0 - 5, X0 + 8 * SLOT + 5].map((q) => pin(q, AXIS + 31)).join("");

/** A sheet: 4 marks for a request, 5 for its answer. Built at the front place, moved from there. */
const sheet = (done: boolean) => {
  const n = done ? OUT : IN;
  return K.slab(box(1.2, 18, SLOT - 2.4, 40, 0.6), BED, 1, { tone: "hi", hue: done ? "sage" : "blue", bevel: 0 })
    + L(range(n).map((i) => k.planOutline(box(3.6, 18 + (40 * (i + 0.5)) / n - 2, SLOT - 7.2, 4, 0.6), BED + 1, P)).join(""), { tone: "hi" });
};
const SHEET = [sheet(false), sheet(true)], SLIDE = AXIS - 38; // how far a sheet slides back to lie centred under the plate

const WPLATE = (() => {
  const p = box(-PLATE.w / 2, AXIS - PLATE.d / 2, PLATE.w, PLATE.d, 2), out = [K.slab(p, 0, PLATE.h, { tone: "hi", hue: "clay", bevel: 0.6 })];
  for (const r of range(IN)) for (const c of range(OUT)) out.push(K.slab(box(p.x + 6 + c * 19, p.y + 5 + r * 11.5, 16, 8.5, 0.8), PLATE.h, 3, { tone: "hi", hue: "clay", bevel: 0 }));
  return out.join("");
})();
/** The yoke that holds the plate: two cross bars on four hangers and a beam between them. */
const YOKE = (() => {
  const out: string[] = [];
  for (const x of [-44, 44]) { for (const y of [AXIS - 24.5, AXIS + 24.5]) out.push(K.post(x, y, 1.5, PLATE.h, 9, { crease: "none" })); out.push(K.slab(box(x - 3, AXIS - 28, 6, 56, 1.4), PLATE.h + 9, 4, { tone: "hi" })); }
  out.push(K.slab(box(-47, AXIS - 3.5, 94, 7, 1.4), PLATE.h + 13, 5, { tone: "hi" }), D([-44, 44].map((x) => K.at([x, AXIS, PLATE.h + 18])), { size: 0.7 }));
  for (const x of [-16, 16]) out.push(K.post(x, AXIS, 4, PLATE.h + 18, 2));
  return out.join("");
})();
const GIRDER_ART = (() => {
  const g = box(-186, AXIS - 5, 372, 10, 1), out = [K.slab(g, GIRDER, 3, { bevel: 0 }), K.slab(box(-186, AXIS - 2, 372, 4, 0.6), GIRDER + 3, 7, { bevel: 0 }), K.slab(g, GIRDER + 10, 3, { tone: "hi", bevel: 0 })];
  out.push(D(range(10).map((i) => K.at([-168 + i * 37, AXIS + 2, GIRDER + 13])), { size: 0.6 }));
  return out.join("");
})();
const TROLLEY = (() => { // hangs from the lower flange on two side plates
  const out = [K.slab(box(-26, AXIS - 10, 52, 20, 2), GIRDER - 13, 9, { tone: "hi" }), K.slab(box(-22, AXIS + 6, 44, 3, 1), GIRDER - 4, 13, { tone: "hi", bevel: 0 })];
  for (const x of [-13, 13]) out.push(S(G.disc(9, 11.5, 4.4, G.frameOf([x, AXIS, GIRDER + 4], [0, 1, 0], [1, 0, 0], [0, 0, -1]), P), { tone: "mid" }), D([K.at([x, AXIS + 11.5, GIRDER + 4])], { size: 0.7 }));
  return out.join("");
})();
const rams = (z: number) => [-16, 16].map((x) => K.post(x, AXIS, 2.4, z + PLATE.h + 20, GIRDER - 13 - z - PLATE.h - 20, { crease: "none" })).join("");
const BEFORE_RIGHT = K.slab(box(171, AXIS - 13, 13, 26, 2), 0, 5) + K.slab(box(174, AXIS - 6, 7, 12, 1), 5, GIRDER - 5, { crease: "none" });

/* In front: a counter, and a rail that takes one peg for each trip. */
const COUNTER = box(-36, 28, 50, 32, 3), TALLY = box(-168, 36, 116, 20, 2);
const FRONT = (() => {
  const { x, y, w, d } = COUNTER, out: string[] = [];
  out.push(K.slab(TALLY, 0, 5, { tone: "hi" }), L(range(MAX).map((i) => k.ring(-157 + i * 13.5, 46, 4.6, 5, P, 20)).join(""), { tone: "mid" }));
  out.push(K.slab(k.insetPlan(COUNTER, -2.5), 0, 3), K.slab(COUNTER, 3, 31, { tone: "hi", bevel: 0.8 }), L(k.planOutline(k.insetPlan(COUNTER, 3), 34, P), { tone: "faint" }), ...k.corners(COUNTER, 6).map(([a, b]) => K.screw(a, b, 34, 1.2)));
  out.push(K.post(x + w / 2, y + d / 2, 5, 34, 2), K.post(x + w / 2, y + d / 2, 3.4, 36, 3));
  out.push(`<path d="${K.pane("left", y + d, x + 8, x + w - 8, 6.5, 30)}" class="iso-line" data-tone="hi" style="fill:var(--card)"/>`, L([10, 15, 20, 25].map((z) => K.pane("right", x + w, y + 8, y + d - 8, z, z + 2)).join(""), { tone: "lo" }));
  return out.join("");
})();
const PEG = K.post(0, 46, 4, 5, 11, { tone: "hi", hue: "ochre" }) + K.post(0, 46, 2.4, 16, 2, { tone: "hi", hue: "ochre" });

export function WeightsOnce() {
  const [batch, setBatch] = useState(false);
  const [n, setN] = useState(4);
  const [ran, setRan] = useState(false);
  const [run, setRun] = useState({ go: 0, ms: 0 });
  const t = useClip(run.go, run.ms), busy = ran && t < 1, trips = batch ? 1 : n;
  const at = Math.min(trips - 1, Math.floor(t * trips)), p = busy ? t * trips - at : ran ? 1 : 0; // which trip, and how far along it is
  const change = (next: () => void) => { setRan(false); next(); };
  const start = () => { setRan(true); setRun({ go: run.go + 1, ms: trips * Math.max(batch ? 2000 : 0, Math.min(2000, 6000 / trips)) }); };
  // one trip: sheet in, plate up, across, down on the sheets, up, back, sheet out
  const go = stage(p, 0.12, 0.38) - stage(p, 0.6, 0.86), x = +(HOME + (PRESS - HOME) * go).toFixed(2);
  const rest = SHELF + 3, dip = stage(p, 0.36, 0.47) - stage(p, 0.52, 0.62), z = +(FLY + (rest - FLY) * (1 - stage(p, 0.02, 0.12) + stage(p, 0.86, 0.98)) + (BED + 1 - FLY) * dip).toFixed(2);
  const slide = stage(p, 0.02, 0.2) - stage(p, 0.64, 0.8), printed = p > 0.5, count = !ran ? 0 : busy ? at + (p > 0.12 ? 1 : 0) : trips;
  const state = (i: number) => { const mine = batch || i === at; return { done: ran && (!busy || (mine ? printed : i < at)), back: busy && mine ? slide : 0 }; };
  const macs = n * WEIGHTS, s = n > 1 ? "s" : "";
  return (
    <Plate title="Lay the requests side by side, fetch once"
      controls={<>
        <Btn on={!batch} disabled={busy} onClick={() => change(() => setBatch(false))}>One request at a time</Btn><Btn on={batch} disabled={busy} onClick={() => change(() => setBatch(true))}>Batched together</Btn>
        <Range label="Requests" min={1} max={MAX} value={n} onChange={(v) => { if (!busy) change(() => setN(v)); }} />
        <Btn main disabled={busy} onClick={start}>{ran && !busy ? "Run again" : "Run"}</Btn>
      </>}
      say={busy
        ? <><b>Trip {at + 1}{batch ? "" : ` of ${n}`}.</b> The plate holds all {WEIGHTS} weights. {batch ? `The ${n} sheet${s} lie${n > 1 ? "" : "s"} in the press together.` : "One sheet lies in the press."}</>
        : !ran
          ? <><b>{n} request{s} waiting.</b> The red plate is the weight matrix W, with {IN} × {OUT} = {WEIGHTS} weights, and one trip reads them all. {batch ? "All sheets go into the press together, as one matrix." : "Each sheet goes into the press alone, as one vector."}</>
          : <><b>{n} answer{s}, {trips} trip{trips > 1 ? "s" : ""}.</b> {batch && n > 1
            ? <>The answers are the same as one at a time, and so are the {n} × {WEIGHTS} = {macs} multiply-adds. But only <b>{WEIGHTS} weights were read</b>, not {macs}, because each one was used {n} times.</>
            : <>That is {n} × {WEIGHTS} = {macs} multiply-adds, and <b>{macs} weights read</b>. {n > 1 ? `Every weight was fetched ${n} times, and each fetch was used once.` : "Each fetch was used once. One request alone has nobody to share the trip with."}</>}</>}>
      <Scene w={W} h={H} label={`A plate of ${WEIGHTS} weights hangs from a hoist between its store and a press. ${n} request sheet${s}, ${batch ? "batched together" : "one at a time"}. Trips so far: ${count}. ${ran && !busy ? "All answers are printed." : ""}`}>
        {(f) => <>
          <Art html={BACK} />
          {range(n).map((i) => { const q = state(i); return <Art key={i} html={SHEET[+q.done]} transform={k.translateAlong(P, [X0 + i * SLOT, SLIDE * q.back, 0])} />; })}
          <g transform={k.translateAlong(P, [x, 0, z])}><Art html={WPLATE} /><Art html={YOKE} /></g>
          <Art html={GIRDER_ART} />
          <g transform={k.translateAlong(P, [x, 0, 0])}><Art html={rams(z)} /><Art html={TROLLEY} /></g>
          <Art html={FRONT_PINS} /><Art html={BEFORE_RIGHT} /><Art html={FRONT} />
          {range(count).map((i) => <Art key={i} html={PEG} transform={k.translateAlong(P, [-157 + i * 13.5, 0, 0])} />)}
          <text transform={k.sideMatrix([COUNTER.x + COUNTER.w / 2, COUNTER.y + COUNTER.d], 9.5, P, "left")} fontSize={24} fontWeight={650} textAnchor="middle" fill="var(--ink)">{count}</text>
          <Name at={K.at([-110, 74, -11])} f={f} dy={30} c="var(--ochre)">Trips: {count}</Name>
          <Name at={K.at([TABLE.x + 50, 74, -11])} f={f} dy={30} c={ran && !busy ? "var(--sage)" : "var(--ink-blue)"}>{ran && !busy ? `${n} answer${s}` : `${n} request${s}`}</Name>
          <Name at={K.at([HOME + 8, AXIS, GIRDER + 13])} f={f} dy={-18}>Memory</Name>
          <Name at={K.at([PRESS + 8, AXIS, GIRDER + 13])} f={f} dy={-18}>Press</Name>
        </>}
      </Scene>
    </Plate>
  );
}
