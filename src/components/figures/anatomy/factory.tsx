"use client";
/** The factory behind the roofline: a belt that brings boxes of jobs, and a crew that does one job each per minute. The slower of the two sets the output. */
import { useState } from "react";
import { Btn, Plate, Range, Stats } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S } from "@/components/iso/parts";
import type { Flat, Point3, Projection, SolidPaths } from "@/components/iso/iso-kit";

const sphereOf = (G as unknown as { sphereOf: (c: Point3, r: number, P: Projection, o: { steps: number }) => SolidPaths }).sphereOf;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const r2 = (v: number) => Math.round(v * 100) / 100, pc = (v: number) => `${Math.round(v * 100)}%`;
/** The old figure's model: one worker does one job a minute. */
const model = (belt: number, workers: number, per: number) => { const feed = belt * per, done = Math.min(workers, feed); return { feed, done, beltBusy: Math.min(1, workers / feed), crewBusy: done / workers, opened: Math.ceil(done / per), left: belt - Math.floor(done / per) }; };

const W = 640, H = 420;
const BENCH = box(-198, -112, 396, 178, 8);
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-166, -78, 86]], W, H, { pad: 8, headroom: 32, azimuth: 62, elevation: 37 });
const K = kit(P);
const BZ = 30, LANE = -79, WALL = -130, END = 60, LONG = END - WALL, CW = 16, CD = 25, CH = 9; // the belt is one minute long
const LAND = box(END, -108, 128, 58, 2), OPEN = END + 11, FLAT = { x: OPEN, y: -100 };
const SPOTS = range(10).map((q) => ({ x: END + 118 - Math.floor(q / 2) * 20, y: q % 2 ? -65 : -93 })); // where boxes queue, far end first
const TOP = 13, SPINE = box(62, -32, 20, 92, 2), ROWS = [-22, 32], DEEP = 18, PITCH = 26;
const SEATS = [0, 1].flatMap((row) => range(12).map((i) => ({ row, side: i < 8 ? 0 : 1, x: i < 8 ? 49 - i * PITCH : 95 + (i - 8) * PITCH, y: ROWS[row] }))).sort((a, b) => Math.abs(a.x - 72) - Math.abs(b.x - 72) || a.row - b.row);

const crate = (n: number, x0 = -CW / 2) => { // open box with its jobs inside; x0 cuts it at the warehouse wall
  const w = CW / 2 - x0; if (w < 0.6) return "";
  const out = [K.slab(box(x0, -CD / 2, w, CD, 0.6), 0, CH, { tone: "hi", bevel: 0 })];
  if (w > 3.4) out.push(`<path class="iso-hole" d="${k.planOutline(box(x0 + 1.4, -CD / 2 + 1.4, w - 2.8, CD - 2.8, 0.3), CH, P)}"/>`);
  for (const i of range(8).filter((q) => q < n).sort((a, b) => (a >> 1) - (b >> 1) || a - b)) { const x = i % 2 ? 0.4 : -5.6; if (x > x0 + 1) out.push(K.slab(box(x, -10.4 + (i >> 1) * 5.4, 5.2, 4.6, 0.4), CH - 3, 6, { tone: "hi", hue: "ochre", bevel: 0 })); }
  return out.join("");
};
const CRATE = range(9).map((n) => crate(n));
const ITEM = K.slab(box(-3, -3, 6, 6, 0.5), 0, 6, { tone: "hi", hue: "ochre", bevel: 0 });
const GOOD = K.slab(box(-4, -4, 8, 8, 0.8), 0, 6, { tone: "hi", hue: "sage", bevel: 0 }) + K.slab(box(-1, -4, 2, 8, 0.2), 6, 0.6, { tone: "hi", hue: "sage", bevel: 0 });
const FLATS = range(10).map((i) => K.slab(box(FLAT.x - 8, FLAT.y - 6, 16, 12, 0.4), BZ + i * 1.3, 1.1, { tone: "hi", bevel: 0 }));

const BACK = (() => {
  const out = [K.bench(BENCH)];
  // warehouse: plinth, walls with ribs, a saw-tooth roof, and the door the belt comes out of
  const h = box(-190, -106, WALL + 190, 54, 1), eave = 58;
  out.push(K.slab(k.insetPlan(h, -3), 0, 3), K.slab(h, 3, eave - 3, { tone: "hi", bevel: 0, inner: L(k.sideSeam(h, 24, P, 4), { tone: "faint" }) }));
  out.push(L(range(5).map((i) => K.pane("left", h.y + h.d, -184 + i * 10, -177 + i * 10, 34, 50)).join(""), { tone: "lo" }), `<path class="iso-hole" d="${K.pane("left", h.y + h.d, -178, -150, 3, 21)}"/>`, L(range(5).map((i) => k.segment([-178, h.y + h.d, 6 + i * 3], [-150, h.y + h.d, 6 + i * 3], P)).join(""), { tone: "lo" }));
  const roof = { o: [-194, 0, eave], a: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] } as G.Frame;
  for (const i of range(3)) out.push(S(G.prismOf(roof, [[i * 22.6, 0], [i * 22.6 + 22.6, 0], [i * 22.6 + 22.6, 3], [i * 22.6, 15]], 49, 109, P), { tone: "hi" }));
  out.push(`<path class="iso-hole" d="${K.pane("right", WALL, LANE - 15, LANE + 15, BZ - 1, BZ + 20)}"/>`, L(K.pane("right", WALL, LANE - 18, LANE + 18, BZ - 4, BZ + 23), { tone: "mid" }));
  // the belt: trestles, bed, rollers
  for (const x of [-104, -58, -12, 34]) out.push(K.slab(box(x - 5, LANE - 17, 10, 34, 1), 0, 2), ...[LANE - 12, LANE + 12].map((y) => K.slab(box(x - 2, y - 2, 4, 4, 0.6), 2, BZ - 9, { crease: "none" })));
  out.push(K.slab(box(WALL, LANE - 15, LONG, 30, 1), BZ - 7, 7, { tone: "hi", bevel: 0.5 }));
  out.push(range(13).map((i) => S(G.disc(15, 16.4, 2.5, G.frameOf([WALL + 8 + i * 14.4, LANE, BZ - 3.5], [0, 1, 0], [1, 0, 0], [0, 0, -1]), P), { tone: "mid" })).join(""));
  // the landing at the factory door
  for (const x of [LAND.x + 24, LAND.x + LAND.w - 8]) out.push(...[LAND.y + 6, LAND.y + LAND.d - 6].map((y) => K.slab(box(x - 2.5, y - 2.5, 5, 5, 0.6), 0, BZ - 5, { crease: "none" })));
  out.push(K.slab(LAND, BZ - 5, 5, { tone: "hi", bevel: 0.6 }), L(SPOTS.map(({ x, y }) => k.planOutline(box(x - CW / 2 - 0.8, y - CD / 2 - 0.8, CW + 1.6, CD + 1.6, 1), BZ, P)).join(""), { tone: "lo" }));
  return out.join("");
})();
/** The factory door: a frame the belt runs through. The far post is drawn before the boxes, the rest after them. */
const GATE = [K.slab(box(END - 4, LANE - 22, 5, 5, 0.6), 0, BZ + 22, { tone: "hi", crease: "none" }), K.slab(box(END - 4, LANE + 17, 5, 5, 0.6), 0, BZ + 22, { tone: "hi", crease: "none" }) + K.slab(box(END - 5, LANE - 24, 7, 48, 0.8), BZ + 22, 6, { tone: "hi", bevel: 0 })];
const seams = (q: number) => L(range(14).map((i) => WALL + ((i * LONG) / 13 + q) % LONG).filter((x) => x > WALL + 0.5).map((x) => k.lineOnTop([x, LANE - 15], [x, LANE + 15], BZ, P)).join(""), { tone: "lo" });
const CHUTE = (() => { const F = { o: [OPEN, 0, 0], a: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1] } as G.Frame, run = (up: number): Flat[] => [[-50, BZ - 3], [-30, TOP - 2], [-30, TOP + up], [-50, BZ + up]];
  return S(G.prismOf(F, run(2.5), -8, -6.5, P), { tone: "hi" }) + S(G.prismOf(F, run(0), -6.5, 6.5, P), { tone: "hi" }) + S(G.prismOf(F, run(2.5), 6.5, 8, P), { tone: "hi" }); })();
const spine = K.slab(k.insetPlan(SPINE, 2), 0, TOP - 3, { crease: "none" }) + K.slab(SPINE, TOP - 3, 3, { tone: "hi", bevel: 0.5 }) + L(range(17).map((i) => k.lineOnTop([62, -29 + i * 5.4], [82, -29 + i * 5.4], TOP, P)).join(""), { tone: "lo" });
/** One work bench: legs, top, a slide along its front edge and a marked place for each worker. */
const table = (row: number, side: number) => {
  const a = side ? 82 : -148, b = side ? 188 : 62, y = ROWS[row], out: string[] = [];
  for (let x = a + 6; x < b; x += 48) out.push(K.slab(box(x, y + 2, 4, DEEP - 4, 0.6), 0, TOP - 3, { crease: "none" }));
  out.push(K.slab(box(a + 2, y + DEEP - 5, b - a - 4, 2, 0.4), 4, 3, { bevel: 0 }), K.slab(box(a, y, b - a, DEEP, 1), TOP - 3, 3, { tone: "hi", bevel: 0 }), L(k.lineOnTop([a, y + 10.6], [b, y + 10.6], TOP, P), { tone: "lo" }));
  out.push(L(SEATS.filter((q) => q.row === row && q.side === side).map((q) => k.planOutline(box(q.x - 5, y + 1, 10, 8.6, 1), TOP, P)).join(""), { tone: "faint" }));
  return out.join("");
};
const TABLES = [0, 1].map((r) => [table(r, 0), table(r, 1)]);
/** A worker behind the bench. Sitting and pale without a job, standing and red with one. */
const person = (on: boolean) => { const o = { tone: "hi" as const, hue: on ? "clay" as const : undefined }, z = on ? 0 : -5; return (on ? "" : K.post(0, -9, 5, 0, 7, { tone: "lo" })) + K.post(0, -9, 6, Math.max(0, z + 4), 17 + Math.min(0, z + 4), { ...o, crease: "none" }) + K.post(0, -9, 4.4, 17 + z + 4, 1.6, o) + S(sphereOf([0, -9, 27.6 + z], 5.6, P, { steps: 24 }), { tone: "hi" }); };
const PERSON = [person(false), person(true)];
const MALLET = K.slab(box(3.6, -8, 1.8, 13, 0.3), 1.6, 1.8, { tone: "hi", bevel: 0 }) + K.slab(box(-2.4, 2.6, 8.4, 5, 0.8), 0, 5, { tone: "hi", bevel: 0 });

/** The way of one job: down the slide, along the middle counter, along the bench, then back to the worker's place. */
const way = (i: number): Point3[] => { const s = SEATS[i], y = s.y + 14.2; return [[OPEN, -52, BZ], [OPEN, -30, TOP], [OPEN, y, TOP], [s.x, y, TOP], [s.x, s.y + 5.4, TOP]]; };
const along = (p: Point3[], u: number): { at: Point3; leg: number } => {
  const d = p.slice(1).map((q, i) => Math.hypot(q[0] - p[i][0], q[1] - p[i][1], q[2] - p[i][2])); let go = u * d.reduce((a, b) => a + b, 0);
  for (let i = 0; i < d.length; i++) { if (go <= d[i] || i === d.length - 1) { const f = Math.min(1, go / d[i]); return { at: p[i].map((v, q) => r2(v + (p[i + 1][q] - v) * f)) as Point3, leg: i }; } go -= d[i]; }
  return { at: p[0], leg: 0 };
};
/** Labels keep their size on a phone, so there they move sideways to stay clear of the machine. */
const apart = (at: Point3, by: number, f: number): [number, number] => { const [x, y] = K.at(at); return [x + by * Math.max(0, f - 1), y]; };
const BRING = 0.5, RIDE = 0.15, WORK = [0.67, 0.95];

export function BeltFactory() {
  const [belt, setBelt] = useState(4), [workers, setWorkers] = useState(8), [per, setPer] = useState(1);
  const [run, setRun] = useState({ n: 0, ms: 0 });
  const t = useClip(run.n, run.ms), busy = t < 1, m = model(belt, workers, per), pitch = LONG / belt;
  const set = (b: number, w: number, p: number) => { setBelt(b); setWorkers(w); setPer(p); setRun({ n: run.n + 1, ms: 0 }); };
  const shift = Math.min(1, t / BRING) * LONG, came = (q: number) => ((q + 0.5) / belt) * BRING; // box q reaches the door
  const jobs = range(m.done).map((j) => { const box = Math.floor(j / per), a = came(box) + 0.004 + (j % per) * 0.006, u = busy ? Math.max(0, Math.min(1, (t - a) / RIDE)) : 1; return { j, ...along(way(j), u), gone: !busy || t >= a, here: u === 1, made: !busy || t > WORK[1] - 0.05 + 0.05 * (j / m.done) }; });
  const boxes = range(belt).filter((q) => !busy || t >= came(q)).map((q) => {
    const used = Math.min(per, Math.max(0, m.done - q * per)), a = came(q), spot = SPOTS[q - Math.floor(m.done / per)], out = jobs.filter((v) => Math.floor(v.j / per) === q && v.gone).length;
    if (used === per) return { q, flat: out === per, n: per - out, x: OPEN, y: LANE };
    const from = a + used * 0.006 + (used ? 0.006 : 0), x = busy ? stage(t, from, from + 0.03) : 1, y = busy ? stage(t, from + 0.026, from + 0.044) : 1;
    return { q, flat: false, n: per - out, x: OPEN + (spot.x - OPEN) * x, y: LANE + (spot.y - LANE) * y };
  });
  const flats = boxes.filter((b) => b.flat).length, standing = boxes.filter((b) => !b.flat).sort((a, b) => k.depthOf([a.x, a.y, 0], P) - k.depthOf([b.x, b.y, 0], P));
  const made = jobs.filter((v) => v.made).length, working = jobs.filter((v) => v.here).length, piled = boxes.filter((b) => !b.flat && (b.x !== OPEN)).length;
  const beat = busy && t > WORK[0] && t < WORK[1] ? Math.abs(Math.cos(((t - WORK[0]) / (WORK[1] - WORK[0])) * Math.PI * 5)) : -1;
  const side = m.feed < workers ? "belt" : m.feed > workers ? "crew" : "both";
  const put = (at: Point3) => k.translateAlong(P, at);
  const group = (row: number, s: number) => <g key={`${row}${s}`}>
    {SEATS.map((q, i) => ({ ...q, i })).filter((q) => q.i < workers && q.row === row && q.side === s).sort((a, b) => a.x - b.x).map((q) => <Art key={q.i} html={PERSON[+!!jobs[q.i]?.here]} transform={put([q.x, q.y, 0])} />)}
    <Art html={TABLES[row][s]} />
    {jobs.filter((v) => v.gone && v.leg > 2 - +(v.leg === 2) && SEATS[v.j].row === row && SEATS[v.j].side === s).map((v) => <g key={v.j}><Art html={v.made ? GOOD : ITEM} transform={put(v.at)} />
      {beat >= 0 && v.here && !v.made && <Art html={MALLET} transform={put([v.at[0], v.at[1] - 5, TOP + 6 + 9 * beat])} />}</g>)}
  </g>;
  return (
    <Plate title="The slower side sets the output"
      controls={<>
        <Btn main disabled={busy} onClick={() => setRun({ n: run.n + 1, ms: 6000 })}>Run one minute</Btn>
        <Btn on={per === 1} onClick={() => set(belt, workers, 1)}>1 job per box</Btn><Btn on={per === 8} onClick={() => set(belt, workers, 8)}>8 jobs per box</Btn>
        <Range label="Belt (bandwidth)" min={1} max={10} value={belt} show={`${belt} ${belt > 1 ? "boxes" : "box"}/min`} onChange={(v) => set(v, workers, per)} />
        <Range label="Workers (compute)" min={1} max={24} value={workers} show={`${workers} ${workers > 1 ? "jobs" : "job"}/min`} onChange={(v) => set(belt, v, per)} />
        <Range label="Jobs per box (intensity)" min={1} max={8} value={per} onChange={(v) => set(belt, workers, v)} />
      </>}
      say={busy
        ? t < WORK[0] ? <><b>The belt brings this minute&apos;s boxes.</b> The gold blocks inside are jobs. Each one goes to a free worker, and a worker can take one job a minute.</> : <><b>Everyone with a job works.</b> The others can only wait. In a real factory the belt keeps running meanwhile. Here the two are drawn one after the other.</>
        : <><b>{side === "belt" ? `The belt is the limit: ${belt} × ${per} = ${m.feed} ${m.feed > 1 ? "jobs arrive" : "job arrives"} for ${workers} worker${workers > 1 ? "s" : ""}.` : side === "crew" ? `The workers are the limit: ${belt} × ${per} = ${m.feed} ${m.feed > 1 ? "jobs arrive" : "job arrives"}, but ${workers} ${workers > 1 ? "workers finish" : "worker finishes"} only ${m.done}.` : `Exactly balanced: ${belt} × ${per} = ${m.feed} ${m.feed > 1 ? "jobs arrive" : "job arrives"} for ${workers} worker${workers > 1 ? "s" : ""}.`}</b> {side === "belt" ? "More workers would not help." : side === "crew" ? `The rest waits at the door. In the long run the belt only has to run ${pc(m.beltBusy)} of the time.` : "Nobody waits and nothing piles up."} {per === 1 ? "Decode for one user is like this: about 1 job per box." : per >= 6 ? "Prefill is like this: many jobs per box." : "Decode is like 1 job per box, prefill like many."}</>}>
      <Scene w={W} h={H} label={`A small factory. A belt from a warehouse brings ${belt} boxes a minute, each with ${per} ${per > 1 ? "jobs" : "job"}. ${working} of ${workers} workers have a job. ${piled} boxes wait at the door. ${made} jobs finished.`}>
        {(f) => <>
          <Art html={BACK} /><Art html={seams(busy ? shift % LONG : 0)} /><Art html={GATE[0]} />
          {range(2 * belt).map((i) => i - belt).map((i) => ({ i, x: WALL + (i + 0.5) * pitch + (busy ? shift : 0) })).filter((b) => b.x > WALL - CW / 2 && b.x < END).map((b) => <Art key={b.i} html={b.x - CW / 2 < WALL ? crate(per, r2(WALL - b.x)) : CRATE[per]} transform={put([b.x, LANE, BZ])} />)}
          {range(flats).map((i) => <Art key={i} html={FLATS[i]} />)}
          {standing.map((b) => <Art key={b.q} html={CRATE[b.n]} transform={put([b.x, b.y, BZ])} />)}
          <Art html={GATE[1]} /><Art html={CHUTE} />
          {jobs.filter((v) => v.gone && v.leg === 0).map((v) => <Art key={v.j} html={ITEM} transform={put(v.at)} />)}
          {group(0, 0)}{group(1, 0)}<Art html={spine} />
          {jobs.filter((v) => v.gone && v.leg === 1).map((v) => <Art key={v.j} html={ITEM} transform={put(v.at)} />)}
          {group(0, 1)}{group(1, 1)}
          <Name at={K.at([-162, -106, 74])} f={f} dy={-13}>Warehouse</Name>
          <Name at={apart([-30, -94, BZ + 14], 14, f)} f={f} dy={-22} c="var(--ochre)">Belt: {belt} a minute</Name>
          <Name at={apart([130, -108, BZ + 14], 16, f)} f={f} dy={-14} c={piled ? "var(--ochre)" : undefined}>Waiting: {piled}</Name>
          <Name at={K.at([-90, 66, -16])} f={f} dy={26} c="var(--clay)">Working: {working} of {workers}</Name>
          <Name at={K.at([60, 66, -16])} f={f} dy={26} c="var(--sage)">Jobs done: {made}</Name>
        </>}
      </Scene>
      <Stats items={[["Jobs the belt can feed", `${m.feed}/min`], ["Jobs finished", busy ? "…" : `${m.done}/min`], ["Belt busy", busy ? "…" : pc(m.beltBusy)], ["Workers busy", busy ? "…" : pc(m.crewBusy)]]} />
    </Plate>
  );
}
