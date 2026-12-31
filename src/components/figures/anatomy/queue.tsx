"use client";
/** A press with five seats and a waiting rail. Each press gives every unfinished request one word. Two rules decide when a seat is filled again. */
import { useState } from "react";
import { Btn, Plate } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, k, kit, L } from "@/components/iso/parts";
import type { Point3 } from "@/components/iso/iso-kit";

/* The model: how many words each request still needs, five seats, and two rules for filling them. */
const NEED: Record<string, number> = { X: 2, Y: 4, A: 6, B: 3, C: 5, D: 4, E: 3 };
const IDS = Object.keys(NEED), SEATS = 5;
type Rule = "group" | "join";
type Frame = { seats: (string | null)[]; line: string[]; got: Record<string, number>; done: string[] };
function simulate(rule: Rule): Frame[] {
  let f: Frame = { seats: IDS.slice(0, SEATS), line: IDS.slice(SEATS), got: Object.fromEntries(IDS.map((id) => [id, 0])), done: [] };
  const out = [f];
  while (f.seats.some(Boolean)) {
    const got = { ...f.got }, line = [...f.line], full = (id: string | null) => !!id && got[id] >= NEED[id];
    for (const id of f.seats) if (id && !full(id)) got[id]++;
    const leave = rule === "join" || f.seats.every((id) => !id || full(id));
    const off = leave ? f.seats.filter(full) as string[] : [];
    const kept = f.seats.map((id) => id && off.includes(id) ? null : id);
    // the first in line rolls to the farthest of the seats being filled, so nobody overtakes
    const free = leave ? kept.flatMap((id, i) => id ? [] : [i]).slice(0, line.length).reverse() : [], seats = [...kept];
    for (const i of free) seats[i] = line.shift() ?? null;
    f = { seats, line, got, done: [...f.done, ...off] };
    out.push(f);
  }
  return out;
}
const RUNS = { group: simulate("group"), join: simulate("join") };
const ALL = Object.values(NEED).reduce((a, b) => a + b, 0);

const W = 640, H = 384;
const BENCH = box(-176, -78, 352, 160, 8);
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-92, -14, 100]], W, H, { pad: 10, headroom: 10, azimuth: 58 });
const K = kit(P);
const seatX = (i: number) => -58 + i * 43, SEAT_Y = -14, LINE_Y = 38, OUT_Y = -55, FLOOR = 7;
const lineX = (i: number) => -112 - i * 38;
const RING = 5, PEG0 = 7, REST = 66, DOWN = 50;
const TRAY = box(-82, -34, 220, 40, 3), DONE = box(134, -73, 36, 36, 3), DONE_H = 54;
const markX = (s: number) => -34 + s * 18;

const BACK = (() => {
  const out = [K.bench(BENCH)];
  // way out: a rail behind the seats that ends in the Done box
  for (let x = -76; x < 130; x += 34) out.push(K.slab(box(x, -70, 6, 30, 1), 0, FLOOR - 4, { bevel: 0 }));
  out.push(K.slab(box(-82, -70, 216, 30, 2), FLOOR - 4, 4), K.slab(box(-82, -71, 216, 2, 0.5), FLOOR, 4, { bevel: 0 }));
  return out.join("");
})();
const DONE_BOX = (() => {
  const { x, y, w, d } = DONE;
  return K.slab(k.insetPlan(DONE, -2), 0, 4) + K.slab(DONE, 4, DONE_H - 4, { tone: "hi" }) + K.slab(k.insetPlan(DONE, -1.6), DONE_H, 3.4, { tone: "hi" }) + L(k.planOutline(k.insetPlan(DONE, 3), DONE_H + 3.4, P), { tone: "faint" })
    + L([14, 19, 24, 29].map((z) => K.pane("right", x + w, y + 7, y + d - 7, z, z + 2)).join(""), { tone: "lo" }) + L(K.pane("right", x + w, y + 9, y + d - 9, 38, 47), { tone: "lo" }) + D([K.at([x + w, y + 12, 42.5]), K.at([x + w, y + d - 12, 42.5])], { size: 0.5 });
})();
const lamp = (i: number, on: boolean) => { const x = DONE.x + 8 + (i % 3) * 10, y = DONE.y + 8 + Math.floor(i / 3) * 10; return K.post(x, y, 3.8, DONE_H + 3.4, 1.4) + K.post(x, y, 2.7, DONE_H + 4.8, 2.4, { tone: "hi", hue: on ? "sage" : undefined }); };
const SEATING = (() => {
  const out = [K.slab(k.insetPlan(TRAY, -2), 0, 3), K.slab(TRAY, 3, FLOOR - 3, { tone: "hi", bevel: 0.8 })];
  for (const [x, y] of k.corners(TRAY, 4)) out.push(K.screw(x, y, FLOOR, 1.2));
  return out.join("");
})();
const seat = (i: number, lit: boolean) => K.slab(box(seatX(i) - 16, SEAT_Y - 16, 32, 32, 3), FLOOR, 1.4, { tone: "mid", lit, bevel: 0 }) + L(k.ring(seatX(i), SEAT_Y, 5, FLOOR + 1.4, P, 24), { tone: "lo" }) + D([K.at([seatX(i), SEAT_Y, FLOOR + 1.4])], { size: 0.7 });
const SEAT = Array.from({ length: SEATS }, (_, i) => [seat(i, false), seat(i, true)]);
const RAIL = (() => {
  const out: string[] = [];
  for (const x of [-164, -126, -88, -40, 8, 56, 104, 128]) out.push(K.slab(box(x, 24, 6, 28, 1), 0, FLOOR - 4, { bevel: 0 }));
  const deck = box(-170, 23, 310, 30, 2);
  out.push(K.slab(deck, FLOOR - 4, 4, { tone: "hi" }), L([31, 45].map((y) => k.lineOnTop([-170, y], [140, y], FLOOR, P)).join(""), { tone: "faint" }), K.slab(box(-170, 22, 82, 2, 0.5), FLOOR, 5, { bevel: 0 }), K.slab(box(136, 24, 4, 28, 1), FLOOR, 6, { bevel: 0 }));
  return out.join("");
})();
const RAIL_NEAR = K.slab(box(-170, 52, 310, 2, 0.5), FLOOR, 4, { bevel: 0 });

/* A request rides on a blue block with a peg. The peg has room for exactly the words it still needs. */
const pegTop = (id: string) => PEG0 + NEED[id] * RING + 3;
const ringAt = (z: number) => K.post(0, 0, 9, z, RING - 0.6, { tone: "hi", hue: "sage" });
const cache: Record<string, string> = {};
const carrier = (id: string, n: number) => cache[id + n] ??= K.slab(box(-13, -13, 26, 26, 2), 0, PEG0, { tone: "hi", hue: "blue", bevel: 0 })
  + Array.from({ length: n }, (_, i) => ringAt(PEG0 + i * RING)).join("") + peg(id, PEG0 + n * RING);
const peg = (id: string, from: number) => pegTop(id) > from ? K.post(0, 0, 2.4, from, pegTop(id) - from, { tone: "hi", crease: "none" }) + L(k.ring(0, 0, 1.2, pegTop(id), P, 12), { tone: "faint" }) : "";

const POSTS = [-94, 150];
const HEAD = (() => {
  const beam = box(-104, SEAT_Y - 9, 264, 18, 3), out: string[] = [];
  for (let i = 0; i < SEATS; i++) out.push(K.post(seatX(i), SEAT_Y, 11, 0, 10, { tone: "hi" }), L(k.sideArc(seatX(i), SEAT_Y, 11, 2.4, P, 28), { tone: "faint" }));
  out.push(K.slab(beam, 10, 9, { tone: "hi", bevel: 0.8 }), L(k.planOutline(k.insetPlan(beam, 2.5), 19, P), { tone: "faint" }));
  for (let i = 0; i < SEATS; i++) for (const q of [-9, 0, 9]) out.push(K.slab(box(seatX(i) + q - 3.4, SEAT_Y - 3.4, 6.8, 6.8, 0.8), 19, 4, { tone: "hi", hue: "clay", bevel: 0 }));
  for (const x of POSTS) out.push(K.post(x, SEAT_Y, 6, 19, 3), L(k.ring(x, SEAT_Y, 3.6, 22, P, 20), { tone: "mid" }));
  return out.join("");
})();
const postsLow = (z: number) => POSTS.map((x) => K.post(x, SEAT_Y, 8, 0, 4) + K.post(x, SEAT_Y, 3.6, 4, z - 4, { crease: "none" })).join("");
const postsHigh = (z: number) => POSTS.map((x) => K.post(x, SEAT_Y, 3.6, z, 98 - z, { crease: "none" }) + K.post(x, SEAT_Y, 5, 98, 2.4)).join("");

/* The counter: one slider for each rule on a scale of ten steps, so both results stay in view. */
const SCALE = (() => {
  const plan = box(markX(0) - 8, 58, 196, 18, 2), t = k.topTicks(markX(0), markX(10), 18, 5, 58.6, 2.4, [3, 5], P);
  return K.slab(plan, 0, 2.4, { tone: "mid" }) + L(t.minor) + L(t.major, { tone: "mid" }) + L(k.lineOnTop([markX(0), 70], [markX(10), 70], 2.4, P), { tone: "mid" }) + D([K.at([markX(0), 70, 2.4]), K.at([markX(10), 70, 2.4])], { size: 0.7 });
})();
const slider = (lit: boolean) => K.slab(box(-4, -4, 8, 8, 1), 0, 6, { tone: "hi", lit, bevel: 0 });
const SLIDERS = [slider(false), slider(true)];

const LONG = { group: "When all finish", join: "Between steps" };
export function WaitingInLine() {
  const [rule, setRule] = useState<Rule>("join");
  const [run, setRun] = useState({ from: 0, to: 0, go: 0 });
  const [best, setBest] = useState<Record<Rule, boolean>>({ group: false, join: false });
  const frames = RUNS[rule], end = frames.length - 1;
  const t = useClip(run.go, run.to - run.from > 1 ? 600 * (run.to - run.from) : 1700);
  const T = run.from + (run.to - run.from) * t, busy = t < 1;
  const n = Math.min(Math.floor(T), Math.max(0, run.to - 1)), u = T - n, a = frames[n], b = frames[Math.min(end, n + 1)], at = frames[Math.round(T)];
  const go = (to: number) => { setRun({ from: run.to, to, go: run.go + 1 }); if (to === end) setBest({ ...best, [rule]: true }); };
  const reset = (r: Rule) => { setRule(r); setRun({ from: 0, to: 0, go: run.go }); };
  const head = REST - (REST - DOWN) * (stage(u, 0, 0.18) - stage(u, 0.36, 0.52));
  const place = (id: string): { p: Point3; lane: "out" | "seat" | "line" } | null => {
    const s0 = a.seats.indexOf(id), s1 = b.seats.indexOf(id), q0 = a.line.indexOf(id), q1 = b.line.indexOf(id);
    if (a.done.includes(id)) return null;
    if (s0 >= 0 && s1 >= 0) return { p: [seatX(s0), SEAT_Y, FLOOR + 1.4], lane: "seat" };
    if (s0 >= 0) { const back = stage(u, 0.46, 0.62), x = seatX(s0) + 330 * Math.max(0, u - 0.6) / 0.4; return x > DONE.x + 16 ? null : { p: [x, SEAT_Y + (OUT_Y - SEAT_Y) * back, FLOOR + 1.4 * (1 - back)], lane: back > 0.5 ? "out" : "seat" }; }
    if (q1 >= 0) return { p: [lineX(q0) + (lineX(q1) - lineX(q0)) * stage(u, 0.6, 0.9), LINE_Y, FLOOR], lane: "line" };
    const along = stage(u, 0.5, 0.84), inn = stage(u, 0.82, 1);
    return { p: [lineX(q0) + (seatX(s1) - lineX(q0)) * along, LINE_Y + (SEAT_Y - LINE_Y) * inn, FLOOR + 1.4 * inn], lane: inn > 0.6 ? "seat" : "line" };
  };
  const spots = IDS.map((id) => ({ id, s: place(id) })).filter((q): q is { id: string; s: NonNullable<ReturnType<typeof place>> } => !!q.s).sort((p, q) => p.s.p[0] - q.s.p[0]);
  const draw = (lane: string) => spots.filter((q) => q.s.lane === lane).map(({ id, s }) => {
    const gets = b.got[id] > a.got[id], landed = u >= 0.36, z = PEG0 + a.got[id] * RING, fall = REST + 2 - FLOOR - 1.4 - (REST - DOWN) * stage(u, 0, 0.18);
    const rz = z + (fall - z) * (1 - stage(u, 0.18, 0.36));
    return <g key={id} transform={k.translateAlong(P, s.p)}><Art html={carrier(id, gets && landed ? b.got[id] : a.got[id])} />{gets && !landed && u > 0.01 && <Art html={ringAt(rz) + peg(id, rz + RING - 0.6)} />}</g>;
  });
  const idle = (f: Frame, i: number) => { const id = f.seats[i]; return f.line.length > 0 && (!id || f.got[id] >= NEED[id]); };
  const f0 = u > 0.36 ? b : a, wasted = [0, 1, 2, 3, 4].filter((i) => idle(f0, i));
  const s = run.to, over = s === end, other: Rule = rule === "join" ? "group" : "join", prev = frames[Math.max(0, s - 1)], cur = frames[s];
  const off = cur.done.filter((id) => !prev.done.includes(id)), came = cur.seats.filter((id) => id && prev.line.includes(id)) as string[], names = (l: string[]) => l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}` : l[0], plural = (l: string[]) => l.length > 1;
  const stuck = cur.seats.filter((id, i) => id && idle(cur, i)) as string[];
  return (
    <Plate title="A free seat should not wait"
      controls={<><Btn main disabled={busy || over} onClick={() => go(s + 1)}>Next step</Btn><Btn disabled={busy || over} onClick={() => go(end)}>Run to the end</Btn>{s > 0 && <Btn disabled={busy} onClick={() => reset(rule)}>Start over</Btn>}
        <span role="group" aria-label="When may a waiting request sit down?" className="flex w-full flex-wrap items-center gap-2"><span className="mr-1 text-[0.95rem] text-soft">Fill a free seat:</span><Btn on={rule === "join"} disabled={busy} onClick={() => reset("join")}>Between steps</Btn><Btn on={rule === "group"} disabled={busy} onClick={() => reset("group")}>When all finish</Btn></span></>}
      say={busy ? <><b>Step {Math.min(end, n + 1)}.</b> The press comes down once, and every unfinished request gets one word.</>
        : over ? <><b>All 7 requests done in {end} steps.</b> {best[other] ? <>With &ldquo;{LONG[other]}&rdquo; the same {ALL} words took {RUNS[other].length - 1}. To keep it simple, reading a new prompt is not counted.</> : <>Now switch to &ldquo;{LONG[other]}&rdquo; and run the same requests again.</>}</>
        : s === 0 ? <><b>Five seats, seven requests.</b> X and Y are partway through their answers. A, B and C just sat down. D and E wait. A full peg is a finished answer.</>
        : <><b>Step {s}.</b> One press, one word each. {off.length ? <>{names(off)} finished and left{came.length ? <>, and {rule === "join" ? <b>{names(came)} took the free seat at once</b> : <>only now can {names(came)} sit down</>}</> : ""}.</> : stuck.length ? <>{names(stuck)} {plural(stuck) ? "are" : "is"} finished, but <b>the seat{plural(stuck) ? "s stay" : " stays"} blocked</b> until the whole group is done. {names(cur.line)} still wait.</> : "Nobody has finished yet."}</>}>
      <Scene w={W} h={H} label={`A press over five seats. In the seats: ${at.seats.filter(Boolean).join(", ") || "nobody"}. Waiting: ${at.line.join(", ") || "nobody"}. Finished: ${at.done.join(", ") || "nobody"}. Steps so far: ${Math.round(T)}.`}>
        {(f) => <>
          <Art html={BACK} />{draw("out")}<Art html={DONE_BOX} />
          {IDS.map((id, i) => <Art key={id} html={lamp(i, i < (u > 0.9 ? b : a).done.length)} />)}
          <Art html={SEATING} />{SEAT.map((q, i) => <Art key={i} html={q[+wasted.includes(i)]} />)}
          <Art html={postsLow(head + 10)} />{draw("seat")}
          <Art html={HEAD} transform={k.translateAlong(P, [0, 0, head])} /><Art html={postsHigh(head + 22)} />
          <Art html={RAIL} />{draw("line")}<Art html={RAIL_NEAR} />
          <Art html={SCALE} />
          {best[other] && <Art html={SLIDERS[0]} transform={k.translateAlong(P, [markX(RUNS[other].length - 1), 70, 2.4])} />}
          <Art html={SLIDERS[1]} transform={k.translateAlong(P, [markX(n + stage(u, 0, 0.3)), 70, 2.4])} />
          {spots.filter(({ s: q }) => q.p[0] < DONE.x - 6 || q.lane !== "out").map(({ id, s: q }) => { const c = K.at([q.p[0], q.p[1] + 13, q.p[2]]); return <Name key={id} at={c} f={f} dy={6} size={13}>{id}</Name>; })}
          <Name at={K.at([DONE.x + 24, DONE.y, DONE_H + 8])} f={f} dy={-12}>Done</Name>
          <Name at={K.at([-150, 22, 50])} f={f} dy={-8}>Waiting</Name>
          <Name at={K.at([markX(T), 82, -16])} f={f} dy={24}>{Math.round(T) === 1 ? "1 step" : `${Math.round(T)} steps`}</Name>
          {best[other] && Math.abs(RUNS[other].length - 1 - T) > 3 && <Name at={K.at([markX(RUNS[other].length - 1), 82, -16])} f={f} dy={24} c="var(--ink-soft, var(--ink))">{RUNS[other].length - 1}</Name>}
        </>}
      </Scene>
    </Plate>
  );
}
