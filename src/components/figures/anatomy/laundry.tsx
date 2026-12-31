"use client";
/** Pipelining as a small laundry: washer, dryer and folding table, four loads, and a board that records which machine worked in which hour. */
import { useState } from "react";
import { Btn, Plate } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, G, k, kit, L, S, type Hue } from "@/components/iso/parts";
import type { Point3 } from "@/components/iso/iso-kit";

/* The model: load `l` starts step `s` (0 wash, 1 dry, 2 fold, 3 on the shelf) at this hour. Every step takes one hour. */
type Mode = "one" | "over";
const LOADS: Hue[] = ["clay", "blue", "ochre", "sage"], STEPS = 3;
const start = (m: Mode, l: number, s: number) => (m === "one" ? l * STEPS + s : l + s);
const TOTAL = { one: start("one", LOADS.length - 1, STEPS), over: start("over", LOADS.length - 1, STEPS) };
const loadIn = (m: Mode, s: number, hour: number) => LOADS.findIndex((_, l) => start(m, l, s) === hour);
/* Inside one hour the machines work first, then doors open and loads move on. Moving is not counted as time. */
const workOf = (hour: number, u: number) => Math.max(0, Math.min(1, hour === 0 ? (u - 0.3) / 0.2 : u / 0.5));

const W = 640, H = 404;
const BENCH = box(-204, -74, 396, 158, 8);
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-150, -46, 88]], W, H, { pad: 10, headroom: 14, azimuth: 60 });
const K = kit(P);
const AT = [-62, 4, 71, 145], FRONT = -16, LANE = 28, DECK = 4, DOOR = { r: 16, z: 26 }, TABLE = 25;
const waitX = (l: number) => -108 - l * 27, levelZ = (l: number) => 9 + l * 17;
const upright = (x: number, y: number, z: number) => G.frameOf([x, y, z], [0, 1, 0], [1, 0, 0], [0, 0, 1]);

const CLOCK = { x: -150, y: -46, z: 56, r: 25 }, DIAL = G.frameOf([CLOCK.x, CLOCK.y, CLOCK.z], [0, 1, 0], [1, 0, 0], [0, 0, -1]);
const BACK = (() => {
  const out = [K.bench(BENCH)], { x, y, z, r } = CLOCK;
  out.push(K.slab(box(x - 19, y - 12, 38, 28, 3), 0, 6), ...k.corners(box(x - 19, y - 12, 38, 28, 3), 5).map(([a, b]) => K.screw(a, b, 6, 1.3)), K.slab(box(x - 6, y - 4, 12, 9, 1.5), 6, z - r - 4));
  out.push(S(G.disc(-3, 8, r, DIAL, P, { bevel: 0.8 }), { tone: "hi", crease: "lo" }), L(G.circleOf(DIAL, 8, r - 3.4, P), { tone: "mid" }), L(G.spokesOf(DIAL, 8, r - 7, r - 3.4, 12, P), { tone: "mid" }), L(G.spokesOf(DIAL, 8, r - 8.6, r - 3.4, 4, P), { tone: "hi" }));
  out.push(K.post(x, y + 2, 3.4, z + r - 0.8, 4), K.post(x, y + 2, 5, z + r + 3.2, 2.6));
  return out.join("");
})();
const hand = (hours: number) => { const a = (hours / 12) * 2 * Math.PI, pt = (q: number): Point3 => [CLOCK.x + q * Math.sin(a), CLOCK.y + 8.4, CLOCK.z + q * Math.cos(a)]; return `<path class="iso-line" data-tone="hi" data-free="end" d="${k.segment(pt(0), pt(CLOCK.r - 8), P)}" style="stroke-width:2.6"/>` + S(G.disc(8, 9.6, 2.8, DIAL, P), { tone: "hi" }); };

/** Washer and dryer: the same case with its own panel. The washer has a soap drawer and a bottle, the dryer a vent and a pipe. */
const machine = (i: number) => {
  const x = AT[i], b = box(x - 26, -62, 52, 46, 3), out: string[] = [], top = 58;
  out.push(K.slab(k.insetPlan(b, 3), 0, 4), K.slab(b, 4, top - 4, { tone: "hi", bevel: 1, inner: L(k.sideSeam(b, 46, P, 4), { tone: "faint" }) }), L(k.planOutline(k.insetPlan(b, 4), top, P), { tone: "faint" }));
  out.push(L(K.pane("right", x + 26, -54, -26, 12, 38), { tone: "faint" }), ...k.corners(b, 7).map(([a, c]) => K.screw(a, c, top, 1.2)));
  out.push(S(G.disc(0, 2.6, 4, upright(x + 14, FRONT, 52), P), { tone: "hi" }), L(k.segment([x + 14, FRONT + 2.7, 52], [x + 16, FRONT + 2.7, 55], P), { tone: "hi", free: true }));
  if (i === 0) out.push(L(K.pane("left", FRONT, x - 22, x - 4, 48.6, 55.4), { tone: "mid" }), L(K.pane("left", FRONT, x - 17, x - 9, 50, 51.4), { tone: "mid" }), K.post(x - 12, -46, 5, top, 12, { tone: "hi" }), L(k.sideArc(x - 12, -46, 5, top + 4, P) + k.sideArc(x - 12, -46, 5, top + 9, P), { tone: "faint" }), K.post(x - 12, -46, 2.6, top + 12, 3.4));
  else out.push(L([49, 51.6, 54.2].map((z) => K.pane("left", FRONT, x - 22, x - 4, z, z + 1.2)).join(""), { tone: "mid" }), K.post(x + 8, -46, 9, top, 2.4), K.post(x + 8, -46, 6.4, top + 2.4, 13, { tone: "hi" }), L([5, 8, 11].map((z) => k.sideArc(x + 8, -46, 6.4, top + z, P)).join(""), { tone: "lo" }), `<path class="iso-hole" d="${k.ring(x + 8, -46, 4.4, top + 15.4, P)}"/>`);
  out.push(L(G.circleOf(upright(x, FRONT, DOOR.z), 0, DOOR.r + 1.6, P), { tone: "mid" }), `<path class="iso-hole" d="${G.circleOf(upright(x, FRONT, DOOR.z), 0, DOOR.r - 2.4, P)}"/>`);
  return out.join("");
};
const CASES = [machine(0), machine(1)];
const lamp = (i: number, lit: boolean) => S(G.disc(0, 1.8, 2.2, upright(AT[i] + 4.5, FRONT, 52), P), { tone: "hi", lit });
const LAMPS = [0, 1].map((i) => [lamp(i, false), lamp(i, true)]);
const paint = (h: Hue, share: number) => `color-mix(in srgb,var(--${h === "blue" ? "ink-blue" : h}) ${share}%,var(--card))`;
/** What the round window shows: cloth in the load's colour, with folds that turn while the drum turns. */
function cloth(i: number, h: Hue, s: number, y: number, turn: number) {
  const F = upright(AT[i], y, DOOR.z), r = DOOR.r - 4.6, a = turn * 2 * Math.PI, folds = [0, 1, 2].map((n) => k.pathOf([0.15, 0.4, 0.65, 0.9, 1].map((q) => k.iso(G.pointOf(F, s, r * q, a + n * 2.1 + q * 1.1), P)))).join("");
  return `<path d="${G.circleOf(F, s, r, P)}" class="iso-line" data-tone="mid" style="fill:${paint(h, 62)}"/>` + L(folds, { tone: "hi", free: true });
}
/** A door hinged on its left edge. `open` runs from 0 (shut) to 1. */
function door(i: number, open: number, h: Hue | undefined, turn: number) {
  const a = open * 1.72, c = Math.cos(a), s = Math.sin(a), x = AT[i] - DOOR.r, F = G.frameOf([x + DOOR.r * c, FRONT + 0.4 + DOOR.r * s, DOOR.z], [-s, c, 0], [c, s, 0], [0, 0, 1]), face = c * Math.sin(Math.PI / 3) > s * 0.5 ? 3.4 : 0;
  return S(G.disc(0, 3.4, DOOR.r, F, P, { bevel: 0.5 }), { tone: "hi", crease: "lo" }) + `<path d="${G.circleOf(F, face, DOOR.r - 4.6, P)}" class="iso-line" data-tone="mid" style="fill:color-mix(in srgb,var(--ink) 9%,var(--card))"/>`
    + (h && open < 0.05 ? cloth(i, h, 3.4, FRONT + 0.4, turn) : "") + [-5, 5].map((z) => S(G.disc(-1, 1, 1.7, G.frameOf([x, FRONT + 1.5, DOOR.z + z], [0, 0, 1], [1, 0, 0], [0, 1, 0]), P), { tone: "mid" })).join("");
}

const DESK = (() => {
  const x = AT[2], b = box(x - 30, -60, 60, 42, 2.5), out: string[] = [];
  for (const [a, c] of K.depth(k.corners(b, 5))) out.push(K.slab(box(a - 2.5, c - 2.5, 5, 5, 0.8), 0, TABLE - 4));
  out.push(K.slab(box(x - 27, -57, 54, 36, 1), 7, 2), K.slab(b, TABLE - 4, 4, { tone: "hi", bevel: 0.7 }), L(k.planOutline(k.insetPlan(b, 3), TABLE, P), { tone: "faint" }), L(k.planOutline(box(x - 1, -50, 25, 21, 1), TABLE, P), { tone: "lo" }));
  return out.join("");
})();
const RACK = box(AT[3] - 23, -60, 46, 42, 1.5), RTOP = levelZ(4) + 1;
const legs = (front: boolean) => k.corners(RACK, 2.5).filter(([, y]) => (y > -39) === front).map(([x, y]) => K.slab(box(x - 1.8, y - 1.8, 3.6, 3.6, 0.6), 0, RTOP) + K.post(x, y, 2.6, RTOP, 2)).join("");
const LEGS = [legs(false), legs(true)];
const BOARDS = LOADS.map((_, l) => K.slab(k.insetPlan(RACK, 1.6), levelZ(l) - 2.4, 2.4, { tone: "hi", bevel: 0 }));

const RAIL = (() => {
  const out: string[] = [];
  for (let x = -192; x < 160; x += 34) out.push(K.slab(box(x, LANE - 13, 6, 26, 1), 0, 1.6, { tone: "lo", bevel: 0 }));
  for (const y of [LANE - 9, LANE + 6]) out.push(K.slab(box(-200, y, 364, 3, 0.8), 1.6, DECK - 1.6, { bevel: 0.3 }));
  out.push(K.slab(box(164, LANE - 13, 5, 26, 1), 0, 9));
  return out.join("");
})();
const basket = (h: Hue) => {
  const b = box(-11.5, -9, 23, 18, 2.5);
  return K.slab(b, 0, 9, { tone: "hi", bevel: 0 }) + L([-7, -2.4, 2.2, 6.8].map((x) => K.pane("left", 9, x - 1, x + 1.4, 2, 7)).join("") + [-5, 0.6].map((y) => K.pane("right", 11.5, y, y + 2.4, 2, 7)).join(""), { tone: "lo" })
    + K.slab(k.insetPlan(b, -1), 9, 2.6, { tone: "hi", hue: h, bevel: 0 }) + `<path class="iso-hole" d="${k.planOutline(k.insetPlan(b, 1.4), 11.6, P)}"/>`;
};
const heap = (h: Hue, q = 1) => K.slab(box(-9 * q, -6.5 * q, 18 * q, 13 * q, 5 * q), 0, 4.6 * q, { tone: "hi", hue: h, bevel: 0 }) + K.slab(box(-7 * q, -4.5 * q, 12 * q, 9 * q, 4 * q), 4.6 * q, 3.4 * q, { tone: "hi", hue: h, bevel: 0 });
const SHEET = 2.5, pile = (h: Hue, n: number) => Array.from({ length: n }, (_, i) => K.slab(box(-10, -7.5, 20, 15, 1.2), i * SHEET, SHEET, { tone: "hi", hue: h, bevel: 0 })).join("");
const ART = LOADS.map((h) => ({ basket: basket(h), heap: heap(h), small: heap(h, 0.7), pile: [0, 1, 2, 3, 4].map((n) => pile(h, n)) }));

/* The board: one row for each machine, one column for each hour. A coloured tile is an hour of work, an empty slot an idle hour. */
const CELL = 21, BX = -110, BY = 47, ROW = 9.4, cellX = (hour: number) => BX + hour * CELL;
const BOARD = (() => {
  const b = box(BX - 42, BY - 2.5, 12 * CELL + 47, 3 * ROW + 5, 2), out = [K.slab(b, 0, 3, { tone: "hi", bevel: 0.6 })];
  for (let r = 0; r < 3; r++) { out.push(k.faceTextSvg(k.topMatrix([BX - 4, BY + r * ROW + 7.6], 3, P), ["wash", "dry", "fold"][r], { size: 9.6, tone: "hi", anchor: "end" })); for (let c = 0; c < 12; c++) out.push(L(k.planOutline(box(cellX(c) + 1, BY + r * ROW + 1, CELL - 2, ROW - 2, 0.8), 3, P, 2), { tone: "lo" })); }
  return out.join("");
})();
const tile = (h: Hue, r: number, hour: number, w: number) => w < 0.04 ? "" : K.slab(box(cellX(hour) + 1.6, BY + r * ROW + 1.6, (CELL - 3.2) * w, ROW - 3.2, 0.4), 3, 2.6, { tone: "hi", hue: h, bevel: 0 });
const flag = (hour: number) => { const x = cellX(hour), y = BY + 3 * ROW + 5.6; return K.post(x, y, 2.6, 0, 2) + K.post(x, y, 0.9, 2, 17, { tone: "hi", crease: "none" }) + S(G.prismOf(upright(x, y, 0), [[0.8, 11], [12, 15], [0.8, 19]], -0.5, 0.5, P), { tone: "hi", hue: "ochre" }); };
const FLAGS = { one: flag(TOTAL.one), over: flag(TOTAL.over) };

const mix = (a: Point3, b: Point3, q: number): Point3 => [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q];
/** Where load `l`, its basket and its clothes are at hour `T`. */
function placeOf(m: Mode, l: number, T: number) {
  let j = 0, q = 0; // j = steps already reached, q = progress of the move into the next one
  for (let s = 0; s <= STEPS; s++) { const e = start(m, l, s), p = e === 0 ? stage(T, 0, 0.22) : stage(T, e - 0.42, e - 0.08); if (p >= 1) j = s + 1; else { q = p; break; } }
  const xAt = (n: number) => (n === 0 ? waitX(l) : AT[n - 1]), nest = l * 4.4, slide = stage(q, 0.3, 0.7), x = j > STEPS ? AT[3] : xAt(j) + (xAt(j + 1) - xAt(j)) * slide;
  const z = DECK + nest * (j > STEPS ? 1 : j === STEPS ? slide : 0), rest = (n: number): Point3 => (n === 3 ? [AT[2] + 11.5, -39.5, TABLE] : n === 4 ? [AT[3], -27, levelZ(l)] : [AT[n - 1], -30, DOOR.z - 5]);
  const on: Point3 = [x, LANE, z + 9.5];
  let c = on;
  if (j > 0 && q < 0.3) c = mix(rest(j), on, stage(q, 0, 0.3));
  if (j <= STEPS && q > 0.7) { const up = stage(q, 0.7, 0.85), inn = stage(q, 0.85, 1); c = j === STEPS ? mix(mix(on, [AT[3], -6, levelZ(l) + 1], up), rest(4), inn) : mix(on, j === 2 ? [AT[2] - 12, -39.5, TABLE] : rest(j + 1), stage(q, 0.7, 1)); }
  return { l, j, q, basket: [x, LANE, z] as Point3, cloth: c, folded: j >= STEPS };
}

const LABEL: Record<Mode, string> = { one: "One load at a time", over: "Start the next at once" };
const NAMES = ["washer", "dryer", "table"], list = (a: string[]) => (a.length > 1 ? `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}` : a[0]);
export function LaundryLine() {
  const [mode, setMode] = useState<Mode>("one");
  const [run, setRun] = useState({ from: 0, to: 0, go: 0 });
  const [done, setDone] = useState<Record<Mode, boolean>>({ one: false, over: false });
  const total = TOTAL[mode], hours = run.to - run.from, t = useClip(run.go, hours > 1 ? 500 * hours : 2600);
  const busy = t < 1, T = run.from + hours * t, hour = Math.min(Math.floor(T), total - 1), u = T - hour, work = workOf(hour, u), s = run.to, over = s === total;
  const other: Mode = mode === "one" ? "over" : "one", shown = Math.min(total, hour + work);
  const go = (to: number) => { setRun({ from: s, to, go: run.go + 1 }); if (to === total) setDone({ ...done, [mode]: true }); };
  const reset = (m: Mode) => { setMode(m); setRun({ from: 0, to: 0, go: run.go }); };
  const spots = LOADS.map((_, l) => placeOf(mode, l, T)).sort((a, b) => a.basket[0] - b.basket[0] || a.l - b.l);
  const shut = (m: number) => { const now = loadIn(mode, m, hour) >= 0, next = loadIn(mode, m, hour + 1) >= 0; return Math.max(now ? (hour === 0 ? stage(u, 0.22, 0.3) : 1) * (1 - stage(u, 0.5, 0.58)) : 0, next ? stage(u, 0.92, 1) : 0); };
  const inside = (m: number) => { const p = spots.find((q) => (q.j === m + 1 && (q.q === 0 || q.cloth[1] < FRONT)) || (q.j === m && q.q > 0.7 && q.cloth[1] < FRONT)); return p && LOADS[p.l]; };
  const inFlight = (p: typeof spots[number]) => p.j === 0 || p.j > 2 || p.q > 0 && p.cloth[1] >= FRONT || p.j === 2 && p.q > 0.7;
  const folding = (p: typeof spots[number]) => (p.j === STEPS && p.q === 0 ? Math.min(4, Math.floor((start(mode, p.l, 2) === hour ? work : 0) * 4 + 0.001)) : 4);
  const ran = s > 0 ? [0, 1, 2].filter((m) => loadIn(mode, m, s - 1) >= 0) : [], idle = [0, 1, 2].filter((m) => !ran.includes(m)), has = [0, 1, 2].filter((m) => loadIn(mode, m, s) >= 0);
  const drawCloth = (p: typeof spots[number]) => {
    const a = ART[p.l], n = folding(p);
    if (!p.folded) return <Art html={a.heap} transform={k.translateAlong(P, p.cloth)} />;
    return <>{n < 4 && <Art html={n < 2 ? a.heap : a.small} transform={k.translateAlong(P, [AT[2] - 12, -39.5, TABLE])} />}{n > 0 && <Art html={a.pile[n]} transform={k.translateAlong(P, p.cloth)} />}</>;
  };
  return (
    <Plate title="Overlap the loads, finish in half the time"
      controls={<><span role="group" aria-label="When does the next load start?" className="flex w-full flex-wrap items-center gap-2">{(["one", "over"] as Mode[]).map((m) => <Btn key={m} on={mode === m} disabled={busy} onClick={() => reset(m)}>{LABEL[m]}</Btn>)}</span>
        <Btn main disabled={busy || over} onClick={() => go(s + 1)}>Next hour</Btn><Btn disabled={busy || over} onClick={() => go(total)}>Run the day</Btn>{s > 0 && <Btn disabled={busy} onClick={() => reset(mode)}>Start over</Btn>}</>}
      say={busy ? <><b>Hour {hour + 1}.</b> {mode === "one" ? (hour < 9 ? "Only one load is on its way. The others wait for it to be folded." : "The last load is on its way, alone.") : hour < 3 ? "As soon as the washer is empty, the next load goes in." : "All loads have started, so the last ones move through."} Watch the board fill: one row for each machine, one column for each hour.</>
        : over ? <><b>All four loads are done after {total} hours.</b> {done[other] ? <>The other way took {TOTAL[other]} hours. No single load got faster: <b>each one still took 3 hours</b>. Overlapping makes 4 loads 2 times faster, and with many loads it gets close to 3 times.</> : mode === "one" ? "Look at the empty slots on the board: in every hour, two of the three machines stood idle. Now start the next load at once." : "Each load still took 3 hours, one in each machine. Now run the day with one load at a time."}</>
        : s === 0 ? <><b>Four loads, three steps.</b> Washing, drying and folding take one hour each. {mode === "one" ? "Here, a load must be folded before the next one may start." : "Here, the next load starts as soon as the washer is free."}</>
        : <><b>After hour {s}.</b> The {list(ran.map((m) => NAMES[m]))} worked{idle.length ? `, the ${list(idle.map((m) => NAMES[m]))} stood idle` : ". Nothing stood idle"}. {mode === "one" ? (has[0] === 0 ? "One load is folded, so only now the next one starts." : s > 9 ? "This is the last load." : "The washer is free, but the next load still waits.") : has.length === 1 ? "Only the last load is still on the way." : `${has.length} loads are on the way at the same time.`}</>}>
      <Scene w={W} h={H} label={`A small laundry with a washer, a dryer, a folding table and a shelf. ${LABEL[mode]}. ${Math.floor(shown + 0.001)} of ${total} hours have passed. ${spots.filter((p) => p.j > STEPS).length} of 4 loads are finished.`}>
        {(f) => <>
          <Art html={BACK} /><Art html={hand(shown)} />
          {[0, 1].map((m) => { const c = shut(m), h = inside(m); return <g key={m}><Art html={CASES[m]} /><Art html={LAMPS[m][+(c > 0.9)]} />{h && c < 0.95 && <Art html={cloth(m, h, 0.2, FRONT, 0)} />}<Art html={door(m, 1 - c, h, c === 1 && busy ? work * 3 : 0)} /></g>; })}
          <Art html={DESK} /><Art html={LEGS[0]} />
          {LOADS.map((_, l) => { const p = spots.find((q) => q.l === l)!; return <g key={l}><Art html={BOARDS[l]} />{p.cloth[0] > AT[3] - 1 && p.cloth[1] < -14 && drawCloth(p)}</g>; })}
          <Art html={K.slab(k.insetPlan(RACK, 1.6), RTOP - 2.6, 2.6, { tone: "hi" })} /><Art html={LEGS[1]} />
          <Art html={RAIL} />
          {spots.map((p) => <Art key={p.l} html={ART[p.l].basket} transform={k.translateAlong(P, p.basket)} />)}
          {spots.map((p) => inFlight(p) && !(p.cloth[0] > AT[3] - 1 && p.cloth[1] < -14) && <g key={p.l}>{drawCloth(p)}</g>)}
          <Art html={BOARD} />
          {[0, 1, 2].map((r) => Array.from({ length: hour + 1 }, (_, c) => { const l = loadIn(mode, r, c); return l < 0 ? null : <Art key={`${r}-${c}`} html={tile(LOADS[l], r, c, c < hour ? 1 : work)} />; }))}
          {(["over", "one"] as Mode[]).map((m) => (m === mode ? over && !busy : done[m]) && <g key={m}><Art html={FLAGS[m]} /><Name at={K.at([cellX(TOTAL[m]), 84, -16])} f={f} dy={18} c="var(--ochre)">{TOTAL[m]} hours</Name></g>)}
          <Name at={K.at([CLOCK.x, CLOCK.y, CLOCK.z + CLOCK.r + 6])} f={f} dy={-8}>{Math.floor(shown + 0.001) === 1 ? "1 hour" : `${Math.floor(shown + 0.001)} hours`}</Name>
          {["Wash", "Dry", "Fold", "Done"].map((n, i) => <Name key={n} at={K.at([AT[i] - (i === 2 ? 12 : 0), [-46, -46, -60, -60][i], [74, 76, TABLE, RTOP + 3][i]])} f={f} dy={-10}>{n}</Name>)}
        </>}
      </Scene>
    </Plate>
  );
}
