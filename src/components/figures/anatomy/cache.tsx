"use client";
/** A cache as a small rack beside the processor: a hit is one quick pick, a miss sends the overhead crane to the long store for a whole crate of four. */
import { useState } from "react";
import { Btn, Choice, Plate, Range, Stats } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S } from "@/components/iso/parts";
import type { Point3 } from "@/components/iso/iso-kit";

/* The chapter's toy cache: 4 slots, lines of 4 values, 24 requests. The slot least recently used is given up first. */
type Pattern = "sequential" | "reuse" | "random";
const LINE = 4, SLOTS = 4, N = 24;
function accesses(p: Pattern): number[] {
  if (p === "sequential") return Array.from({ length: N }, (_, i) => i);
  if (p === "reuse") return Array.from({ length: N }, (_, i) => [0, 1, 2, 3, 4, 5][i % 6]);
  return Array.from({ length: N }, (_, i) => (i * 37 + 11) % 64); // a fixed "random" spread over 64 places
}
function simulate(addrs: number[]) {
  const cache: number[] = []; // least recently used line first
  return addrs.map((a) => {
    const line = Math.floor(a / LINE), at = cache.indexOf(line), hit = at >= 0;
    if (hit) cache.splice(at, 1); else if (cache.length >= SLOTS) cache.shift();
    cache.push(line);
    return { a, line, hit, cache: [...cache] };
  });
}
/** The same run, with the bay each crate stands in: a new crate takes the bay of the one that leaves. */
type Bays = (number | null)[];
function plan(p: Pattern) {
  let bays: Bays = Array(SLOTS).fill(null);
  return simulate(accesses(p)).map((q) => {
    const before = bays, gone = before.findIndex((l) => l !== null && !q.cache.includes(l)), free = before.indexOf(null);
    const bay = q.hit ? before.indexOf(q.line) : gone >= 0 ? gone : free;
    bays = before.map((l, i) => (i === bay ? q.line : l));
    return { ...q, before, after: bays, bay, out: gone >= 0 ? before[gone] : null };
  });
}
const RUNS: Record<Pattern, ReturnType<typeof plan>> = { sequential: plan("sequential"), reuse: plan("reuse"), random: plan("random") };

const W = 640, H = 420;
const BENCH = box(-204, -54, 398, 124, 8);
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-200, 3, 149], [150, 3, 149], [-168, 3, 157]], W, H, { pad: 8, headroom: 4, azimuth: 62 });
const K = kit(P);
const REAR = -36, FRONT = -11, FOOT = 6, TIER = 24, BOARD = 2, PITCH = 62, LEFT = -194, RACK = 66, CW = 58, LANE = 3, CD = 23;
const levelZ = (row: number) => FOOT + row * TIER + BOARD; // where a crate stands
const homeOf = (line: number): Spot => ({ x: LEFT + 2 + (line % 4) * PITCH + 1, row: 3 - Math.floor(line / 4) });
const bayOf = (b: number): Spot => ({ x: RACK + 3, row: 3 - b });
type Spot = { x: number; row: number };
const RAIL = 141;

/** One unit: plinth, back wall, then boards and walls. `cols` bays wide and four tiers high. Crates are drawn between its walls. */
const unit = (x: number, cols: number) => {
  const w = cols * PITCH + 2, top = FOOT + 4 * TIER;
  const back = K.slab(box(x - 2, REAR - 2, w + 4, FRONT - REAR + 5, 1), 0, FOOT) + K.slab(box(x, REAR - 2, w, 2, 0.3), FOOT, top - FOOT, { bevel: 0 });
  const board = (row: number) => K.slab(box(x, REAR, w, FRONT - REAR, 0.3), FOOT + row * TIER, BOARD, { tone: "hi", bevel: 0 });
  const wall = (c: number, row: number) => K.slab(box(x + c * PITCH, REAR, 2, FRONT - REAR, 0.2), FOOT + row * TIER + BOARD, TIER - BOARD, { tone: "hi", bevel: 0, crease: "none" });
  const roof = box(x - 1.5, REAR - 2, w + 3, FRONT - REAR + 3.5, 0.8);
  const lid = K.slab(roof, top, 2.4, { tone: "hi", bevel: 0.3 }) + L(k.planOutline(k.insetPlan(roof, 3), top + 2.4, P), { tone: "faint" }) + k.corners(roof, 6).map(([a, b]) => K.screw(a, b, top + 2.4, 1.1)).join("");
  return { back, boards: [0, 1, 2, 3].map(board), walls: [0, 1, 2, 3].map((row) => Array.from({ length: cols + 1 }, (_, c) => wall(c, row))), lid };
};
const STORE = unit(LEFT, 4), NEAR = unit(RACK, 1);

/* A crate, drawn at its own origin: a floor with two skids, a back and ends, four numbered cubes and a low lip. */
const CUBE = 13, cubeX = (i: number) => 1.7 + i * (CUBE + 0.5), cubeY = 5;
const crateParts = (moved: boolean) => {
  const hue = moved ? "ochre" as const : undefined;
  const rear = K.slab(box(4, 1, 5, CD - 2, 0.4), 0, 1.4, { tone: "lo", bevel: 0 }) + K.slab(box(CW - 9, 1, 5, CD - 2, 0.4), 0, 1.4, { tone: "lo", bevel: 0 })
    + K.slab(box(0, 0, CW, CD, 0.6), 1.4, 1.4, { tone: "hi", hue, bevel: 0 }) + K.slab(box(0, 0, CW, 1.5, 0.3), 2.8, 7, { tone: "hi", hue, bevel: 0 }) + K.slab(box(0, 0, 1.4, CD, 0.3), 2.8, 5, { tone: "hi", hue, bevel: 0 });
  const lip = K.slab(box(CW - 1.4, 0, 1.4, CD, 0.3), 2.8, 5, { tone: "hi", hue, bevel: 0 }) + K.slab(box(0, CD - 1.5, CW, 1.5, 0.3), 2.8, 3, { tone: "hi", hue, bevel: 0 });
  return { rear, lip };
};
const CRATE = [crateParts(false), crateParts(true)];
const cubeAt = (a: number, asked: boolean) => K.slab(box(0, 0, CUBE, CUBE, 0.8), 0, CUBE, { tone: "hi", hue: asked ? "blue" : undefined, bevel: 0 })
  + k.faceTextSvg(k.sideMatrix([CUBE / 2, CUBE], 3.1, P, "left"), `${a}`, { size: 9.4, tone: "hi", anchor: "middle" });
const CUBES = Array.from({ length: 64 }, (_, a) => [cubeAt(a, false), cubeAt(a, true)]);
function Crate({ line, moved, skip, ask }: { line: number; moved: boolean; skip?: number | null; ask?: number | null }) {
  const c = CRATE[+moved];
  return <><Art html={c.rear} />{[0, 1, 2, 3].map((i) => { const a = line * LINE + i; return a === skip ? null : <Art key={i} html={CUBES[a][+(a === ask)]} transform={k.translateAlong(P, [cubeX(i), cubeY, 2.8])} />; })}<Art html={c.lip} /></>;
}

const BEAM = (() => {
  const beam = box(-200, LANE - 4, 356, 8, 1), out = [K.slab(beam, RAIL, 7, { tone: "hi" })];
  for (let x = -190; x < 150; x += 20) out.push(D([K.at([x, LANE + 4, RAIL + 3.5])], { size: 0.6 }));
  return out.join("") + K.screw(-195, LANE, RAIL + 7, 1.4) + K.screw(151, LANE, RAIL + 7, 1.4);
})();
const leg = (x: number) => K.slab(box(x - 7, LANE - 8, 14, 16, 1.5), 0, 4) + K.slab(box(x - 3, LANE - 3, 6, 6, 1), 4, RAIL - 4, { tone: "hi", bevel: 0 }) + [LANE - 5.5, LANE + 5.5].map((y) => K.screw(x, y, 4, 1)).join("");
const BACK = K.bench(BENCH) + STORE.back + leg(-198);
const LEG = leg(153);
/** The crane's fork: two arms carry a flat bed. `near` parts are drawn after the crate on it. */
const FAR_ARM = K.slab(box(-3, LANE - 2, 2.4, 5, 0.5), -2, 20, { tone: "hi", bevel: 0 });
const BED = K.slab(box(-3, LANE - 11, CW + 6, 23, 1), -3, 2.4, { tone: "hi", bevel: 0.2 });
const NEAR_ARM = K.slab(box(CW + 0.6, LANE - 2, 2.4, 5, 0.5), -2, 20, { tone: "hi", bevel: 0 }) + K.slab(box(-3, LANE - 3, CW + 6, 7, 1), 18, 3, { tone: "hi", bevel: 0.2 });
const TROLLEY = K.slab(box(CW / 2 - 13, LANE - 7, 26, 14, 1.5), RAIL + 7, 6, { tone: "hi" }) + K.post(CW / 2, LANE, 4.4, RAIL + 13, 3) + K.screw(CW / 2 - 9, LANE, RAIL + 13, 1) + K.screw(CW / 2 + 9, LANE, RAIL + 13, 1);
const ropes = (z: number) => L([CW / 2 - 9, CW / 2 + 9].map((x) => k.segment([x, LANE + 0.5, z + 21], [x, LANE + 0.5, RAIL], P)).join(""), { tone: "mid" });

/* The processor in front of the rack, with a socket for the number it asked for, and the picker that fetches it. */
const PROC = box(70, 24, 66, 34, 3), TOP = 13, SOCKET: Point3 = [96, 34, TOP], MAST = 175, ARM_Y = 52;
const CHIP = (() => {
  const out = [K.slab(k.insetPlan(PROC, -2.5), 0, 3), K.slab(PROC, 3, TOP - 3, { tone: "hi", bevel: 0.8 }), L(k.planOutline(box(SOCKET[0] - 2, SOCKET[1] - 2, CUBE + 4, CUBE + 4, 1), TOP, P), { tone: "mid" })];
  for (const x of [76, 85]) for (const y of [30, 39, 48]) out.push(K.slab(box(x, y, 6.5, 6.5, 0.8), TOP, 3, { tone: "hi", hue: "clay", bevel: 0 }));
  for (const [x, y] of k.corners(PROC, 4).slice(1)) out.push(K.screw(x, y, TOP, 0.9));
  return out.join("") + L([0, 1, 2, 3, 4, 5, 6, 7].map((i) => K.pane("left", 58, 78 + i * 6.6, 81 + i * 6.6, 4.5, 8.5)).join(""), { tone: "lo" });
})();
const mast = K.slab(box(MAST - 6, ARM_Y - 9, 13, 14, 1.5), 0, 4) + K.post(MAST, ARM_Y - 2, 2.2, 4, 98, { crease: "none" }) + K.post(MAST, ARM_Y - 2, 3.4, 102, 3);
/** The arm reaches along x from the mast, then a thin rod goes back to the cube's front face. */
const arm = (x: number, y: number, z: number) => {
  const cx = x + CUBE / 2, cz = z + 6.5, out = [K.slab(box(cx - 3, y, 6, 1.4, 0.4), cz - 3, 6, { tone: "hi", bevel: 0 })];
  if (y + 1.4 < ARM_Y - 4) out.push(K.slab(box(cx - 1, y + 1.4, 2, ARM_Y - 5.4 - y, 0.3), cz - 1, 2, { tone: "hi", bevel: 0 }));
  return out.join("") + K.slab(box(cx - 2.5, ARM_Y - 4, MAST - cx + 2.5, 4, 0.8), cz - 2, 4, { tone: "hi", bevel: 0 }) + K.slab(box(MAST - 5, ARM_Y - 7, 10, 10, 1.4), cz - 4.5, 9, { tone: "hi" });
};

/* The record: one pin for each request. A miss stands tall, a hit stays low. */
const LAMP = (i: number) => -188 + i * 10.4;
const STRIP = (() => { const s = box(-196, 46, 256, 17, 2); return K.slab(s, 0, 5, { tone: "hi", bevel: 0.5 }) + D([[-193, 54.5], [57, 54.5]].map(([x, y]) => K.at([x, y, 5])), { size: 0.6 }) + Array.from({ length: N }, (_, i) => L(k.ring(LAMP(i) + 2, 54.5, 3.6, 5, P, 20), { tone: "lo" })).join(""); })();
const PIN = { hit: K.post(2, 54.5, 3.4, 5, 3, { tone: "hi", hue: "sage" }), miss: K.post(2, 54.5, 3.4, 5, 13, { tone: "hi", hue: "ochre" }) };

/** Clips, so a crate or a cube that is halfway in shows only through its own opening. */
const opening = (x: number, right: number, top: number, bottom: number) => k.pathOf([K.at([x - 40, FRONT, top]), K.at([right, FRONT, top]), K.at([right, FRONT, bottom - 200]), K.at([x - 40, FRONT, bottom - 200])], true);

type Load = { line: number; at: Spot; pull: number; x: number; z: number };
const PARK = { x: 4, z: 118 };
/** Where the crane is at share `u` of a miss: an old crate goes home first, then the new one comes. */
function crane(q: ReturnType<typeof plan>[number], u: number) {
  const legs: { from: Spot; to: Spot; line: number; a: number; b: number }[] = [], bay = bayOf(q.bay);
  if (q.out !== null) legs.push({ from: bay, to: homeOf(q.out), line: q.out, a: 0.06, b: 0.4 }, { from: homeOf(q.line), to: bay, line: q.line, a: 0.4, b: 0.78 });
  else legs.push({ from: homeOf(q.line), to: bay, line: q.line, a: 0.06, b: 0.74 });
  let x = PARK.x, z = PARK.z, load: Load | null = null;
  const bays = [...q.before];
  for (const g of legs) {
    const s = (a: number, b: number) => stage(u, g.a + (g.b - g.a) * a, g.a + (g.b - g.a) * b), go = s(0, 0.3), pull = s(0.32, 0.45), carry = s(0.47, 0.85), push = s(0.87, 1);
    if (u < g.a) break;
    const mid = { x: x + (g.from.x - x) * go, z: z + (levelZ(g.from.row) - z) * go };
    x = mid.x + (g.to.x - g.from.x) * carry; z = mid.z + (levelZ(g.to.row) - levelZ(g.from.row)) * carry;
    if (pull > 0 && push < 1) { load = { line: g.line, at: carry > 0 ? g.to : g.from, pull: Math.min(pull, 1 - push), x, z }; if (g.line === q.out) bays[q.bay] = null; } else load = null;
    if (push >= 1) bays[q.bay] = g.line === q.out ? null : g.line;
  }
  const home = stage(u, legs[legs.length - 1].b, legs[legs.length - 1].b + 0.1);
  return { x: x + (PARK.x - x) * home, z: z + (PARK.z - z) * home, load, bays };
}
/** The picked cube between its crate (0) and the socket (1): lift over the lip, out, down. */
function cubePath(a: number, bay: number, v: number): Point3 {
  const s = bayOf(bay), x = s.x + cubeX(a % LINE), z = levelZ(s.row) + 2.8, y = REAR + 1 + cubeY, up = stage(v, 0, 0.12), out = stage(v, 0.12, 0.5), down = stage(v, 0.5, 0.86);
  return [x + (SOCKET[0] - x) * down, y + (SOCKET[1] - y) * out, z + 3.6 * up + (TOP - z - 3.6) * down];
}
const SLOW = { hit: 1300, miss: 3300, swap: 5200 }, FAST = { hit: 90, miss: 330, swap: 330 };
const kind = (q: { hit: boolean; out: number | null }) => (q.hit ? "hit" : q.out === null ? "miss" : "swap") as keyof typeof SLOW;
const PATTERNS: { value: Pattern; label: string; name: string; after: string }[] = [
  { value: "sequential", label: "Walk in order", name: "In order", after: "3 hits for every miss: each trip brings a number and its 3 neighbours, and the neighbours are asked for next." },
  { value: "reuse", label: "Reuse a few values", name: "The same 6 values again and again", after: "Two trips bring everything. After that, every value is already in the rack." },
  { value: "random", label: "Jump around", name: "Jumping around", after: "Each crate goes back before its other cubes are wanted, so the neighbours never help." },
];

export function CacheShelf() {
  const [p, setP] = useState<Pattern>("sequential");
  const [run, setRun] = useState({ from: 0, to: 0, go: 0, fast: false });
  const trace = RUNS[p], cost = run.fast ? FAST : SLOW, times = trace.slice(run.from, run.to).map((q) => cost[kind(q)]), sum = times.reduce((a, b) => a + b, 0);
  const t = useClip(run.go, sum), busy = t < 1 && sum > 0;
  let n = run.to, u = 1; // `n` requests started; the last one is `u` of the way through
  if (busy) { let left = t * sum, i = 0; while (i < times.length - 1 && left >= times[i]) left -= times[i++]; n = run.from + i + 1; u = left / times[i]; }
  const now = n ? trace[n - 1] : null, last = n > 1 ? trace[n - 2] : null, done = u >= 1 ? n : n - 1;
  const step = (to: number, fast: boolean) => setRun((r) => ({ from: fast && r.to === N ? 0 : r.to, to, go: r.go + 1, fast }));
  const jump = (to: number) => setRun((r) => ({ from: to, to, go: r.go, fast: false }));
  // first the last cube goes back to its crate, then the crane works if it must, then the new cube is picked
  const c = now && !now.hit ? crane(now, u) : null, bays: Bays = c ? c.bays : now ? now.before : Array(SLOTS).fill(null), back = now?.hit ? 0.4 : 0.06, start = now ? (now.hit ? 0.42 : now.out === null ? 0.78 : 0.82) : 1;
  const v = !now ? 0 : u < back && last ? 1 - u / back : stage(u, start, 1) === 0 ? 0 : Math.min(1, (u - start) / (1 - start));
  const held = now && v > 0 ? (u < back && last ? { a: last.a, bay: last.bay } : { a: now.a, bay: now.bay }) : null, spot = held ? cubePath(held.a, held.bay, v) : null;
  const pos = c ?? { ...PARK, load: null }, load = pos.load, lost = new Set(bays.filter((l) => l !== null)); if (load) lost.add(load.line);
  const hits = trace.slice(0, done).filter((q) => q.hit).length, info = PATTERNS.find((q) => q.value === p)!, first = now ? now.line * LINE : 0;
  const mates = now ? [0, 1, 2, 3].map((i) => first + i).filter((a) => a !== now.a).join(", ") : "";
  const slot = (u0: typeof STORE, row: number, col: number, line: number | null, x: number) => <g key={`${row}-${col}`}><Art html={u0.walls[row][col]} />
    {line !== null && <g transform={k.translateAlong(P, [x, REAR + 1, levelZ(row)])}><Crate line={line} moved={u0 === NEAR} skip={u0 === NEAR ? held?.a : null} ask={now?.a} /></g>}</g>;
  const cubeIn = spot && spot[1] + CUBE > FRONT && spot[1] < FRONT;
  return (
    <Plate title="Ask for one, get its neighbours too"
      controls={<><Choice value={p} onChange={(q) => { setP(q); jump(0); }} options={PATTERNS} />
        <div className="flex w-full flex-wrap gap-2"><Btn main disabled={busy || run.to === N} onClick={() => step(run.to + 1, false)}>Next request</Btn><Btn disabled={busy} onClick={() => step(N, true)}>Run all 24</Btn><Btn disabled={busy || run.to === 0} onClick={() => jump(0)}>Start over</Btn></div>
        <Range label="Requests so far" value={done} min={0} max={N} onChange={jump} /></>}
      say={!now ? <><b>{info.name}.</b> The rack is empty. The processor will ask for 24 values, one at a time. The rack has room for 4 crates of 4 values.</>
        : busy && run.fast ? <><b>{info.name}.</b> Count the tall pins: each one is a trip to the store. All three patterns run at the same speed.</>
        : busy ? <><b>Request {n}: value {now.a}.</b> {u < start && !now.hit ? "It is not in the rack, so the crane must fetch its whole crate." : "It is in the rack, so the picker takes it."}</>
        : n === N ? <><b>{hits} hits, {N - hits} misses.</b> {info.after} {p !== "reuse" && "When the rack is full, the crate that was not used for the longest time goes back. "}(A real cache copies the values and leaves the originals in place.)</>
        : now.hit ? <><b>Value {now.a} was already in the rack: a hit.</b> One quick pick, and no trip.</>
        : <><b>Value {now.a} was not in the rack: a miss.</b> The crane brought the whole crate, so {mates} came along for free.{now.out !== null && ` The crate not used for the longest time, ${now.out * LINE} to ${now.out * LINE + 3}, went back to make room.`}</>}>
      <Scene w={W} h={H} label={`A long store with 64 numbered cubes in crates of 4, and a rack with 4 bays beside a processor. ${done} of 24 requests done: ${hits} hits and ${done - hits} misses. In the rack: ${bays.filter((l) => l !== null).map((l) => `${l! * LINE} to ${l! * LINE + 3}`).join(", ") || "nothing"}.`}>
        {(f) => <>
          <defs>{load && load.pull < 1 && <clipPath id="cs-crate"><path d={opening(load.at.x, load.at.x + CW + 1, levelZ(load.at.row) + TIER - BOARD, levelZ(load.at.row))} /></clipPath>}
            {cubeIn && <clipPath id="cs-cube"><path d={opening(spot[0], spot[0] + CUBE, levelZ(3 - held!.bay) + TIER - BOARD, spot[2])} /></clipPath>}</defs>
          <Art html={BACK} />
          {[0, 1, 2, 3].map((row) => <g key={row}><Art html={STORE.boards[row]} />{[0, 1, 2, 3].map((col) => { const line = (3 - row) * 4 + col; return slot(STORE, row, col, lost.has(line) ? null : line, homeOf(line).x); })}<Art html={STORE.walls[row][4]} /></g>)}
          <Art html={STORE.lid} /><Art html={NEAR.back} />
          {[0, 1, 2, 3].map((row) => <g key={row}><Art html={NEAR.boards[row]} />{slot(NEAR, row, 0, bays[3 - row], RACK + 3)}<Art html={NEAR.walls[row][1]} /></g>)}
          <Art html={NEAR.lid} /><Art html={LEG} />
          <g transform={k.translateAlong(P, [pos.x, 0, pos.z])}><Art html={FAR_ARM} /><Art html={BED} /></g>
          {load && <g clipPath={load.pull < 1 ? "url(#cs-crate)" : undefined}><g transform={k.translateAlong(P, [load.x, REAR + 1 + (LANE - 11.5 - REAR - 1) * load.pull, load.z])}><Crate line={load.line} moved ask={now?.a} /></g></g>}
          <g transform={k.translateAlong(P, [pos.x, 0, pos.z])}><Art html={NEAR_ARM} /></g><Art html={ropes(pos.z)} transform={k.translateAlong(P, [pos.x, 0, 0])} />
          <Art html={BEAM} /><Art html={TROLLEY} transform={k.translateAlong(P, [pos.x, 0, 0])} />
          <Art html={STRIP} />{trace.slice(0, done).map((q, i) => <Art key={i} html={q.hit ? PIN.hit : PIN.miss} transform={k.translateAlong(P, [LAMP(i), 0, 0])} />)}
          <Art html={CHIP} />
          {spot && <g clipPath={cubeIn ? "url(#cs-cube)" : undefined}><Art html={CUBES[held!.a][1]} transform={k.translateAlong(P, spot)} /></g>}
          <Art html={mast} /><Art html={arm(spot ? spot[0] : SOCKET[0], spot ? spot[1] + CUBE : SOCKET[1] + CUBE, spot ? spot[2] + 17 * stage(v, 0.88, 1) : TOP + 17)} />
          <Name at={K.at([-40, LANE, RAIL + 20])} f={f} dy={-10}>Store</Name>
          <Name at={K.at([RACK + 34, LANE, RAIL + 20])} f={f} dy={-10} c="var(--ochre)">Rack</Name>
          <Name at={K.at([-120, 74, -16])} f={f} dy={24}>{done - hits} {done - hits === 1 ? "trip" : "trips"}</Name>
          <Name at={K.at([14, 74, -16])} f={f} dy={26} c="var(--ink-blue)">{now ? `Asked: ${now.a}` : "Processor"}</Name>
        </>}
      </Scene>
      <Stats items={[["Hits (low pins)", hits], ["Misses (tall pins): trips to the store, DRAM", done - hits], ["Hit rate", done ? `${((hits / done) * 100).toFixed(0)}%` : "–"]]} />
    </Plate>
  );
}
