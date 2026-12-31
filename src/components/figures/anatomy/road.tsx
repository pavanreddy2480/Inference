"use client";
/** One single-track railway between a memory depot and a processor. Instructions, inputs and results take turns, and the processor waits. */
import { useState } from "react";
import { Btn, Plate } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S, type Hue } from "@/components/iso/parts";

/* A made-up timetable, in minutes: six crossings of the track, and the work once everything has arrived. */
const CROSS = 1, WORK = 2;
const LEGS = [{ go: "in", what: 0 }, { go: "back" }, { go: "in", what: 1 }, { go: "back" }, { go: "in", what: 2 }, { go: "work" }, { go: "out" }] as const;
type Mode = "none" | "cpu" | "road";
const plan = (m: Mode) => {
  let at = 0;
  const legs = LEGS.map((l) => { const from = at; at += l.go === "work" ? WORK / (m === "cpu" ? 2 : 1) : CROSS / (m === "road" ? 2 : 1); return { ...l, from, to: at }; });
  const work = legs.filter((l) => l.go === "work").reduce((s, l) => s + l.to - l.from, 0);
  return { legs, all: at, work, wait: at - work };
};
const MODES: Mode[] = ["none", "cpu", "road"], PLANS = { none: plan("none"), cpu: plan("cpu"), road: plan("road") }, MINUTE = 800;
const TITLES = { none: "As built", cpu: "Processor ×2", road: "Road ×2" };

const W = 640, H = 392;
const BENCH = box(-188, -72, 376, 110, 8);
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-112, -66, 116], [150, -66, 116]], W, H, { pad: 12, headroom: 0, azimuth: 60 });
const K = kit(P);
type V3 = [number, number, number];
const mix = (a: number, b: number, p: number) => a + (b - a) * p, go = (p: V3) => k.translateAlong(P, p.map((v) => +v.toFixed(2)) as V3);
const HOLE = (d: string) => `<path class="iso-hole" d="${d}"/>`;
const face = (x: number, y: number, z: number, text: string, size: number, anchor: "middle" | "start" = "middle") => k.faceTextSvg(k.sideMatrix([x, y], z, P, "left"), text, { size, tone: "hi", anchor });
const paint = (d: string, fill: string, tone = "lo") => `<path d="${d}" class="iso-line" data-tone="${tone}" style="fill:${fill}"/>`;
const soft = (hue: string) => `color-mix(in srgb,var(--${hue}) 62%,var(--card))`;

const WALL = -14, ROAD = 12, DECK = 11, QY = -29, QZ = 8;
/** Stops of the shuttle: the depot door for results, the head of the queue, and the processor's door. */
const DOOR = -148, HEAD = -50, CPU = 119, PITCH = 19, WAITING = 4;

/* crates: white for an instruction, blue for an input, green for a result */
const KINDS: { text: string; hue?: Hue }[] = [{ text: "" }, { text: "w", hue: "blue" }, { text: "x", hue: "blue" }, { text: "y", hue: "sage" }];
const crate = (kind: number, x = 0, w = 15, y = 0, d = 15) => {
  const { text, hue } = KINDS[kind], front = y - 7.5 + d;
  return K.slab(box(x - 7.5 + 15 - w, y - 7.5, w, d, 0.6), 0, 15, { tone: "hi", hue, bevel: 0 }) + (w < 15 || d < 15 ? "" : text ? face(x, front, 4, text, 13) : L([4, 7.5, 11].map((z, i) => k.segment([x - 4.6, front, z], [x + [1, 4.6, 3][i], front, z], P)).join(""), { tone: "hi", free: true }));
};
const CRATES = KINDS.map((_, i) => crate(i));
/** A crate sliding through a door in the front wall: only the part outside is drawn. */
const through = (kind: number, y: number) => { const cut = Math.max(0, WALL - (y - 7.5)); return cut < 0.05 ? { html: CRATES[kind], y } : cut > 14.8 ? null : { html: crate(kind, 0, 15, cut, 15 - cut), y }; };
/** A crate rolling out of the depot's side wall. */
const DEPOT = box(-184, -62, 66, 48, 1.5), SIDE = DEPOT.x + DEPOT.w;

const BASE = (() => {
  const out = [K.bench(BENCH, { ruler: true })];
  // posts of the board, behind everything
  for (const x of [-100, 24, 142]) out.push(K.slab(box(x - 7, -71, 14, 12, 1.5), 0, 4), K.post(x, -65, 3, 4, 56, { crease: "none" }));
  // the depot: walls, a pitched roof, a goods door and open racks
  out.push(K.slab(k.insetPlan(DEPOT, -2), 0, 4), K.slab(DEPOT, 4, 36, { tone: "hi", bevel: 0 }));
  out.push(L(K.pane("left", WALL, DOOR - 14, DOOR + 14, 8, 33), { tone: "mid" }), HOLE(K.pane("left", WALL, DOOR - 11, DOOR + 11, 9, 30)));
  for (const x of [-180, -133]) for (const z of [9, 20]) out.push(HOLE(K.pane("left", WALL, x, x + 11, z, z + 9)));
  const F = G.frameOf([DEPOT.x - 3, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  out.push(L(K.pane("right", SIDE, QY - 12, QY + 12, 6, 28), { tone: "mid" }), HOLE(K.pane("right", SIDE, QY - 9.5, QY + 9.5, 8, 25)));
  out.push(S(G.prismOf(F, [[-66, 39], [-10, 39], [-10, 42], [-38, 62], [-66, 42]], 0, DEPOT.w + 6, P), { tone: "hi", crease: "lo" }));
  out.push(L(Array.from({ length: 11 }, (_, i) => DEPOT.x + 3 + i * 6).map((x) => k.segment([x, -10, 42], [x, -38, 62], P)).join(""), { tone: "faint" }));
  // the platform where crates wait, with rollers
  const plat = box(SIDE, QY - 11, 78, 22, 1);
  out.push(K.slab(plat, 0, QZ, { tone: "hi", bevel: 0.4 }), L(Array.from({ length: 12 }, (_, i) => k.lineOnTop([SIDE + 4 + i * 6.4, QY - 9], [SIDE + 4 + i * 6.4, QY + 9], QZ, P)).join(""), { tone: "faint" }));
  return out.join("");
})();
const TRACK = (() => {
  const out: string[] = [];
  for (let x = -176; x <= 172; x += 11) out.push(K.slab(box(x, ROAD - 12, 5, 24, 0.8), 0, 1.4, { tone: "lo", bevel: 0 }));
  for (const y of [-8, 5]) out.push(K.slab(box(-180, ROAD + y, 358, 3, 0.6), 1.4, 2.6, { bevel: 0.3 }));
  for (const x of [-185, 177]) out.push(K.slab(box(x, ROAD - 11, 5, 22, 1), 0, 9), K.screw(x + 2.5, ROAD, 9, 1.3));
  return out.join("");
})();
const SHUTTLE = (() => {
  const out: string[] = [], deck = box(-16, -11, 32, 22, 2);
  for (const y of [-6.5, 6.5]) for (const x of [-10, 10]) out.push(S(G.disc(-1.4, 1.4, 3.4, G.frameOf([x, y, 7], [0, 1, 0], [1, 0, 0], [0, 0, -1]), P), { tone: "mid" }));
  out.push(K.slab(deck, 7.6, DECK - 7.6, { tone: "hi" }), ...k.corners(deck, 3.4).map(([x, y]) => K.screw(x, y, DECK, 0.9)), K.slab(box(16, -3, 4, 6, 1), 8, 2.4, { bevel: 0 }));
  return out.join("");
})();

/* the processor's building: a door, three windows that fill as crates arrive, and a gear that turns while it works */
const HALL = box(98, -58, 84, 44, 2), GEAR = G.frameOf([158, WALL, 25], [0, 1, 0], [1, 0, 0], [0, 0, -1]), TEETH = 12;
const HALL_ART = (() => {
  const out = [K.slab(k.insetPlan(HALL, -2), 0, 4), K.slab(HALL, 4, 44, { tone: "hi", bevel: 0.8 })];
  out.push(L(K.pane("left", WALL, CPU - 14, CPU + 14, 8, 33), { tone: "mid" }), HOLE(K.pane("left", WALL, CPU - 11, CPU + 11, 9, 30)));
  out.push(L([12, 17, 22, 27, 32].map((z) => K.pane("right", 182, -50, -24, z, z + 2)).join(""), { tone: "lo" }));
  for (let i = 0; i < 9; i++) out.push(K.slab(box(106 + i * 8, -52, 4, 32, 0.6), 48, 5, { bevel: 0 }));
  return out.join("");
})();
const WINDOWS = [0, 1, 2, 3].map((n) => [0, 1, 2].map((i) => paint(K.pane("left", WALL, CPU - 14 + i * 10, CPU - 6 + i * 10, 36, 44), i < n ? (i ? soft("ink-blue") : "var(--card-strong)") : "color-mix(in srgb,var(--ink) 30%,var(--card))", "mid")).join(""));
const gear = (turn: number, hot: boolean) => {
  const teeth = Array.from({ length: TEETH * 4 }, (_, i): [number, number] => { const a = turn + ((i + 0.5) / (TEETH * 4)) * 2 * Math.PI, r = i % 4 < 2 ? 17 : 13.4; return [r * Math.cos(a), r * Math.sin(a)]; });
  return S(G.disc(0, 2, 5, GEAR, P), { tone: "mid" }) + S(G.prismOf(GEAR, teeth, 2, 6, P), { tone: "hi", crease: "lo", hue: hot ? "clay" : undefined }) + L(G.circleOf(GEAR, 6, 10.4, P) + G.spokesOf(GEAR, 6, 4, 10.4, 5, P, { phase: turn }), { tone: "mid" }) + S(G.disc(6, 8, 4, GEAR, P), { tone: "hi" });
};
/** A signal beside the track. The arm is raised when the track is free for that side. */
const signal = (x: number, up: number) => {
  const y = -7, F = G.frameOf([x, y, 38], [0, 1, 0], [1, 0, 0], [0, 0, 1]), a = up * 0.9, c = Math.cos(a), s = Math.sin(a), q = (r: number, w: number): [number, number] => [r * c - w * s, r * s + w * c];
  return K.post(x, y, 4.4, 0, 2.4) + K.post(x, y, 1.7, 2.4, 41, { crease: "none" }) + K.post(x, y, 2.6, 43.4, 2) + S(G.prismOf(F, [q(-4, -2.4), q(17, -2.4), q(17, 2.4), q(-4, 2.4)], 1.8, 3.6, P), { tone: "hi", lit: up > 0.5 }) + D([K.at([x, y + 3.6, 38])], { size: 0.8 });
};

/* the board: one row for each way of running the job, one flap for each half minute */
const BD = box(-112, -67, 266, 4, 1), BF = BD.y + BD.d, CELL = 10.4, CX = BD.x + BD.w - 16 * CELL - 5, rowZ = (r: number) => 94 - r * 15.4;
const BOARD = (() => {
  const out = [K.slab(BD, 59, 57, { tone: "hi", bevel: 0.6 })];
  for (const x of [BD.x + 3.4, BD.x + BD.w - 2.6]) out.push(D([K.at([x, BF, 112]), K.at([x, BF, 62])], { size: 0.6 }));
  return out.join("");
})();
const flaps = (r: number, minutes: number, on: boolean) => {
  const p = PLANS[MODES[r]], z = rowZ(r), out = [paint(K.pane("left", BF, BD.x + 5, CX - 3, z, z + 13.4), on ? "color-mix(in srgb,var(--ink) 12%,var(--card))" : "var(--card)", on ? "hi" : "lo"), face(BD.x + 9, BF, z + 3.4, TITLES[MODES[r]], 11.4, "start")];
  const job = p.legs.find((l) => l.go === "work")!;
  for (let i = 0; i < 16; i++) {
    const at = (i + 0.5) / 2, fill = at > p.all || at > minutes ? "var(--card)" : at > job.from && at < job.to ? soft("clay") : soft("ochre"), x = CX + i * CELL;
    out.push(paint(K.pane("left", BF, x + 0.5, x + CELL - 0.5, z, z + 13.4), fill));
  }
  return out.join("") + L(k.segment([CX + 0.5, BF, z + 6.7], [CX + 16 * CELL - 0.5, BF, z + 6.7], P), { tone: "faint" });
};
const MARKS = [0, 2, 4, 6, 8].map((m) => (m === 8 ? face(CX + 16 * CELL, BF, 109.6, "8", 9) : face(CX + m * 2 * CELL, BF, 109.6, `${m}`, 9))).join("");

type Pose = { x: number; crate: { html: string; at: V3 } | null; got: number; taken: number; shift: number; turn: number; hot: boolean; inn: number; out: number };
/** Where everything is `m` minutes into the job. */
function poseOf(mode: Mode, m: number): Pose {
  const p = PLANS[mode], end = m >= p.all, n = end ? LEGS.length - 1 : p.legs.findIndex((l) => m < l.to), leg = p.legs[n], q = end ? 1 : (m - leg.from) / (leg.to - leg.from), s = (a: number, z: number) => stage(q, a, z);
  const loads = p.legs.slice(0, n).filter((l) => l.go === "in").length, job = p.legs[5];
  const pose: Pose = { x: CPU, crate: null, got: end || n > 5 ? 0 : loads, taken: loads, shift: 0, turn: (Math.max(0, Math.min(m, job.to) - job.from) / (job.to - job.from)) * 2 * Math.PI, hot: leg.go === "work", inn: 0, out: 0 };
  if (leg.go === "in") {
    const at = n === 0 ? mix(DOOR, HEAD, s(0, 0.2)) : HEAD, load = s(0.2, 0.36), ride = s(0.36, 0.82), drop = s(0.82, 1);
    pose.x = mix(at, CPU, ride); pose.inn = s(0.24, 0.36) - s(0.8, 0.95); pose.shift = s(0.4, 0.66);
    if (q > 0) pose.taken = loads + 1;
    const t = through(leg.what, mix(mix(QY, ROAD, load), WALL - 8, drop));
    if (t && q > 0) pose.crate = { html: t.html, at: [load < 1 ? HEAD : pose.x, t.y, mix(QZ, DECK, load)] };
  } else if (leg.go === "back") { pose.x = mix(CPU, HEAD, s(0.05, 0.95)); pose.shift = 1; pose.out = s(0, 0.1) - s(0.88, 1); }
  else if (leg.go === "out") {
    const load = s(0, 0.2), drop = s(0.82, 1), t = end ? null : through(3, mix(mix(WALL - 8, ROAD, load), WALL - 8, drop));
    pose.x = mix(CPU, DOOR, s(0.2, 0.8)); pose.shift = 1; pose.out = s(0.08, 0.2) - s(0.8, 0.95);
    if (t) pose.crate = { html: t.html, at: [pose.x, t.y, DECK] };
  } else pose.shift = 1;
  return pose;
}

const pct = (a: number, b: number) => `${Math.round((a / b) * 100)}%`, mins = (v: number) => `${+v.toFixed(1)} min`;
export function OneRoad() {
  const [run, setRun] = useState<{ mode: Mode; key: number; seen: Mode[] }>({ mode: "none", key: 0, seen: ["none"] });
  const { mode, seen } = run, p = PLANS[mode], t = useClip(run.key, p.all * MINUTE), busy = t < 1, m = busy ? t * p.all : p.all, pose = poseOf(mode, m), was = PLANS.none;
  const start = (next: Mode) => setRun({ mode: next, key: run.key + 1, seen: seen.includes(next) ? seen : [...seen, next] });
  const job = p.legs[5], worked = Math.max(0, Math.min(m, job.to) - job.from), waited = m - worked, leg = p.legs.find((l) => m < l.to);
  // the queue: crate `j` from the head; the one being taken has left, and a new one rolls out of the depot
  const line = Array.from({ length: WAITING + 1 }, (_, j) => ({ kind: (pose.taken + j) % 3, x: HEAD - PITCH * (j + (pose.taken ? 1 - pose.shift : 0)) }));
  return (
    <Plate title="One road, so everything waits its turn"
      controls={<><Btn main disabled={busy} onClick={() => start(mode)}>Run one job</Btn><Btn on={mode === "cpu"} disabled={busy} onClick={() => start(mode === "cpu" ? "none" : "cpu")}>Processor twice as fast</Btn><Btn on={mode === "road"} disabled={busy} onClick={() => start(mode === "road" ? "none" : "road")}>Road twice as fast</Btn></>}
      say={busy ? (leg?.go === "work" ? <><b>Now the processor works.</b> All three crates have arrived, so the gear turns.</>
          : leg?.go === "in" ? <><b>{leg.what === 0 ? "An instruction comes in." : "An input comes in."}</b> The other crates wait, because the road holds one shuttle. The processor waits too.</>
          : leg?.go === "back" ? <><b>The shuttle goes back for the next crate.</b> The processor still cannot start.</> : <><b>The result goes out,</b> over the same road. Until it is gone, no new instruction can come in.</>)
        : mode === "none" ? <><b>One job takes {mins(p.all)}, and the processor works for {mins(p.work)} of it.</b> An instruction (white), two inputs (blue) and a result (green) share one road. That takes six crossings of 1 minute. The timetable is made up, and real wires need no empty trips back.</>
        : mode === "cpu" ? <><b>From {mins(was.all)} to {mins(p.all)}.</b> The work now takes {mins(p.work)}, but the six crossings still take {mins(p.wait)}. The processor waits {pct(p.wait, p.all)} of the time, up from {pct(was.wait, was.all)}. (Made-up timetable.)</>
        : <><b>From {mins(was.all)} to {mins(p.all)}.</b> The six crossings now take {mins(p.wait)}, down from {mins(was.wait)}. That saves {mins(was.all - p.all)}. The faster processor saved only {mins(was.all - PLANS.cpu.all)}. (Made-up timetable.)</>}>
      <Scene w={W} h={H} label={`A single-track railway between a memory depot and a processor building, with one shuttle and a queue of crates. ${TITLES[mode]}: ${mins(+m.toFixed(1))} of ${mins(p.all)}. The processor worked ${mins(worked)} and waited ${mins(waited)}.`}>
        {(f) => <>
          <Art html={BASE} /><Art html={BOARD} />
          {MODES.map((r, i) => <Art key={r} html={flaps(i, r === mode ? Math.round(m * 2) / 2 : seen.includes(r) ? 99 : 0, r === mode)} />)}<Art html={MARKS} />
          {[...line].reverse().map((c, i) => { const cut = Math.max(0, SIDE - (c.x - 7.5)); return cut > 14.6 ? null : <Art key={i} html={cut > 0.05 ? crate(c.kind, 0, 15 - cut) : CRATES[c.kind]} transform={go([c.x, QY, QZ])} />; })}
          <Art html={HALL_ART} /><Art html={WINDOWS[pose.got]} /><Art html={gear(+pose.turn.toFixed(2), pose.hot)} />
          <Art html={signal(-30, +pose.inn.toFixed(2))} /><Art html={signal(82, +pose.out.toFixed(2))} />
          <Art html={TRACK} /><Art html={SHUTTLE} transform={go([pose.x, ROAD, 0])} />
          {pose.crate && <Art html={pose.crate.html} transform={go(pose.crate.at)} />}
          <Name at={[46, K.at([-184, -38, 62])[1]]} f={f} dy={-12} a="start">Memory</Name>
          <Name at={K.at([84, 38, -16])} f={f} dy={28}>Processor</Name>
          <Name at={[Math.max(6 + 52 * f, K.at([-132, 38, -16])[0]), K.at([-132, 38, -16])[1]]} f={f} dy={28} c="var(--ochre)">Waiting: {mins(waited)}</Name>
          <Name at={K.at([-28, 38, -16])} f={f} dy={28} c="var(--clay)">Working: {mins(worked)}</Name>
        </>}
      </Scene>
    </Plate>
  );
}
