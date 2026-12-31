"use client";
/** Fetch, decode, execute on an automatic machine: a cabinet of cards and drawers, one rail, a reader, four trays and a press. */
import { useState } from "react";
import { Btn, Plate } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, G, k, kit, L, S, type Hue } from "@/components/iso/parts";

/* The program and its 15 beats, as in the chapter: y = 10 + 3 × 4. */
const PROG = [
  { op: "LOAD r1, w", say: "copy w from memory into register r1", kind: "load", uses: [1], drawer: 0 },
  { op: "LOAD r2, x", say: "copy x from memory into register r2", kind: "load", uses: [2], drawer: 1 },
  { op: "MUL r3, r1, r2", say: "r3 = r1 × r2", kind: "math", uses: [1, 2, 3], sign: "×" },
  { op: "ADD r0, r0, r3", say: "r0 = r0 + r3, the running total", kind: "math", uses: [0, 3], sign: "+" },
  { op: "STORE r0, y", say: "copy r0 back to memory at y", kind: "store", uses: [0], drawer: 2 },
] as const;
type Tile = { v: number; hue: Hue } | null;
type Beat = { pc: number; phase: "fetch" | "decode" | "execute"; before: Tile[]; regs: Tile[]; y: number | null; bus: boolean; a?: number; b?: number; out?: number };
const BEATS: Beat[] = (() => {
  const out: Beat[] = [], data = { w: 3, x: 4 };
  let regs: Tile[] = [{ v: 10, hue: "sage" }, null, null, null], y: number | null = null;
  PROG.forEach((p, pc) => {
    out.push({ pc, phase: "fetch", before: regs, regs, y, bus: true }, { pc, phase: "decode", before: regs, regs, y, bus: false });
    const before = regs, set = (i: number, t: Tile) => { regs = regs.map((r, j) => (j === i ? t : r)); };
    let math = {};
    if (pc === 0) set(1, { v: data.w, hue: "clay" });
    if (pc === 1) set(2, { v: data.x, hue: "blue" });
    if (pc === 2) { const a = regs[1]!.v, b = regs[2]!.v; math = { a, b, out: a * b }; set(3, { v: a * b, hue: "sage" }); }
    if (pc === 3) { const a = regs[0]!.v, b = regs[3]!.v; math = { a, b, out: a + b }; set(0, { v: a + b, hue: "sage" }); }
    if (pc === 4) y = regs[0]!.v;
    out.push({ pc, phase: "execute", before, regs, y, bus: p.kind !== "math", ...math });
  });
  return out;
})();
const N = BEATS.length, isMath = (b: Beat) => b.out !== undefined;
const ms = (b: Beat) => (isMath(b) ? 3400 : b.bus ? 2900 : 1100), RUN = 0.62;
const busBeats = (n: number) => BEATS.slice(0, n).filter((b) => b.bus).length, mathBeats = (n: number) => BEATS.slice(0, n).filter(isMath).length;

const W = 640, H = 404;
const BENCH = box(-186, -70, 372, 142, 8);
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-178, -44, 94], [106, -60, 116]], W, H, { pad: 12, headroom: 14, azimuth: 60 });
const K = kit(P);
type V3 = [number, number, number];
const mix = (a: number, b: number, p: number) => a + (b - a) * p, go = (p: V3) => k.translateAlong(P, p.map((v) => +v.toFixed(2)) as V3);
const HOLE = (d: string) => `<path class="iso-hole" d="${d}"/>`;
const face = (x: number, y: number, z: number, text: string, size: number) => k.faceTextSvg(k.sideMatrix([x, y], z, P, "left"), text, { size, tone: "hi", anchor: "middle" });
const tint = (d: string, hue: string | null, tone = "lo") => `<path d="${d}" class="iso-line" data-tone="${tone}" style="fill:${hue ? `color-mix(in srgb,var(--${hue}) 50%,var(--card))` : "var(--card)"}"/>`;

/* the cabinet: five cards on ledges, three drawers beside them */
const CAB = box(-178, -44, 122, 52, 2), WALL = CAB.y + CAB.d, TALL = 90, CARD_X = -136, CARD_W = 72, DRAWER_X = -78, OPEN = 19;
const cardZ = (i: number) => 9 + (4 - i) * 16, drawerZ = (i: number) => 60 - i * 27;
const card = (i: number, hue?: Hue) => K.slab(box(-CARD_W / 2, -1.5, CARD_W, 3, 0.5), 0, 14, { tone: "hi", hue, bevel: 0 }) + face(0, 1.5, 3.8, PROG[i].op, 9.6);
const CARDS = PROG.map((_, i) => [card(i), card(i, "ochre")]);
const CABINET = (() => {
  const out = [K.slab(k.insetPlan(CAB, -2), 0, 4), K.slab(CAB, 4, TALL - 4, { tone: "hi", bevel: 0.6 })];
  for (let i = 0; i < 5; i++) out.push(K.slab(box(CARD_X - CARD_W / 2 - 2, WALL, CARD_W + 4, 5, 0.8), cardZ(i) - 1.6, 1.6, { tone: "mid", bevel: 0 }));
  out.push(K.slab(k.insetPlan(CAB, -1.6), TALL, 3.4, { tone: "hi" }), L(k.planOutline(k.insetPlan(CAB, 4), TALL + 3.4, P), { tone: "faint" }), ...k.corners(CAB, 7).map(([x, y]) => K.screw(x, y, TALL + 3.4, 1.4)));
  return out.join("");
})();
/** A drawer pulled out by `open`, with its name and value on the front. `inside` is what lies in it. */
const drawer = (i: number, open: number, text: string, lit: boolean) => {
  const z = drawerZ(i), x = DRAWER_X - 18, front = WALL + open;
  return { back: open > 0.5 ? HOLE(K.pane("left", WALL, x, x + 36, z, z + 24)) + K.slab(box(x, WALL, 36, open, 0.2), z, 2, { bevel: 0 }) + K.slab(box(x, WALL, 1.6, open, 0.2), z + 2, 18, { bevel: 0 }) : "",
    front: (open > 0.5 ? K.slab(box(x + 34.4, WALL, 1.6, open, 0.2), z + 2, 18, { bevel: 0 }) : "") + K.slab(box(x - 0.6, front, 37.2, 2.6, 0.6), z - 0.4, 25, { tone: "hi", lit, bevel: 0 }) + face(DRAWER_X, front + 2.6, z + 10.5, text, text.length > 5 ? 11 : 13) + K.slab(box(DRAWER_X - 7, front + 2.6, 14, 2.6, 0.8), z + 3, 2.4, { crease: "none", bevel: 0 }) };
};

/* the reader and its wheel, the program counter */
const RD = box(-48, -36, 78, 26, 3), READ_X = -9, SLOT = { y: -1, z: 19 }, STEP_H = 20;
const PC = G.frameOf([READ_X, -24, 70], [0, 1, 0], [1, 0, 0], [0, 0, -1]), PCR = 22, TURN = (2 * Math.PI) / 5;
const READER = (lit: boolean) => {
  const out = [K.slab(RD, 0, 44, { tone: "hi", bevel: 0.8 }), ...[-42, 24].map((x) => K.screw(x, -30, 44, 1.4))];
  out.push(tint(K.pane("left", -10, -34, 16, 36, 41), lit ? "ochre" : null, "mid"));
  out.push(K.slab(box(-48, -10, 78, 18, 1.5), 0, STEP_H, { tone: "hi" }), HOLE(k.planOutline(box(READ_X - 38, SLOT.y - 2.4, 76, 4.8, 1), STEP_H, P)));
  out.push(K.slab(box(READ_X - 8, -31, 16, 8, 1.5), 44, 10), K.slab(box(READ_X - 3, -32, 6, 5, 1), 54, 41));
  out.push(S(G.disc(0, 6, PCR, PC, P, { bevel: 0.8 }), { tone: "hi", crease: "lo" }));
  const arc = Array.from({ length: 9 }, (_, i) => K.at(G.pointOf(PC, 6, PCR - 1.6, -Math.PI / 2 + ((i - 4) / 8) * TURN)));
  out.push(tint(k.pathOf([K.at(G.pointOf(PC, 6, 0, 0)), ...arc], true), "ochre"));
  return out.join("");
};
const READERS = [READER(false), READER(true)];
const LIP = K.slab(box(-48, SLOT.y + 1.6, 78, 7.4, 1.5), 0, STEP_H, { tone: "hi", bevel: 0 });
const POINTER = S(G.disc(6, 8, 4, PC, P), { tone: "mid" }) + K.slab(box(READ_X - 3, -32, 6, 17, 1), 93, 3.4, { tone: "hi", lit: true, bevel: 0 });

/* the four trays, and the press behind them */
const REG_Z = 12, regX = (i: number) => 56 + i * 33;
const tray = (i: number, lit: boolean) => { const x = regX(i) - 15.5; return K.slab(box(x, -12, 31, 24, 1.6), 0, REG_Z, { tone: "hi", lit, bevel: 0.4 }) + face(regX(i), 12, 2.4, `r${i}`, 10) + K.slab(box(x, -12, 31, 2.6, 0.6), REG_Z, 24, { tone: "hi", bevel: 0 }) + K.slab(box(x, 9.6, 31, 2.4, 0.5), REG_Z, 2.4, { bevel: 0 }); };
const TRAYS = [0, 1, 2, 3].map((i) => [tray(i, false), tray(i, true)]);
const tileArt = (t: { v: number; hue: Hue }) => K.slab(box(-13.6, -8.4, 27.2, 16.8, 1.4), 0, 20, { tone: "hi", hue: t.hue, bevel: 0.4 }) + face(0, 8.4, 4.4, `${t.v}`, 16.5);
const BED = { x: 106, y: -46, z: 44 }, UP = 71, HOOD_H = 23;
const PRESS_BACK = K.slab(box(56, -64, 100, 36, 2), 0, 8) + K.slab(box(66, -61, 80, 30, 2), 8, BED.z - 8, { tone: "hi" }) + L([18, 24, 30].map((z) => K.pane("left", -31, 84, 128, z, z + 2)).join(""), { tone: "lo" }) + K.post(62, BED.y, 5, 8, 3) + K.post(62, BED.y, 3.4, 11, 87, { crease: "none" });
const hood = (z: number, hot: boolean) => K.post(BED.x, BED.y, 5, z + HOOD_H, 99 - z - HOOD_H, { crease: "none" }) + K.slab(box(BED.x - 34, BED.y - 12, 68, 24, 2), z, HOOD_H, { tone: "hi", hue: hot ? "clay" : undefined, bevel: 0.6 }) + L([5, 10, 15].map((q) => K.pane("left", BED.y + 12, BED.x - 24, BED.x + 24, z + q, z + q + 2)).join(""), { tone: "lo" });
const crown = (sign: string) => { const c = box(54, -61, 104, 30, 3); return K.post(150, BED.y, 5, 8, 3) + K.post(150, BED.y, 3.4, 11, 87, { crease: "none" }) + K.slab(c, 98, 18, { tone: "hi", bevel: 1 }) + L(k.planOutline(k.insetPlan(c, 4), 116, P), { tone: "faint" }) + k.corners(c, 8).map(([x, y]) => K.screw(x, y, 116, 1.4)).join("") + tint(K.pane("left", -31, 94, 118, 100, 114.4), sign ? "clay" : null, "mid") + (sign ? face(106, -31, 102, sign, 17) : ""); };
const CROWN: Record<string, string> = { "": crown(""), "×": crown("×"), "+": crown("+") };

/* the rail and its carrier: the bus */
const ROAD = 38, DECK = 13;
const RAIL = (() => { const out: string[] = []; for (let x = -172; x <= 170; x += 15) out.push(K.slab(box(x, ROAD - 8, 5, 16, 0.8), 0, 1.4, { tone: "lo", bevel: 0 })); out.push(K.slab(box(-178, ROAD - 3, 356, 6, 0.8), 1.4, 4, { bevel: 0.3 })); for (const x of [-182, 177]) out.push(K.slab(box(x, ROAD - 7, 5, 14, 1), 0, 9)); return out.join(""); })();
const CARRIER = K.slab(box(-14, -8, 28, 16, 1.5), 3, 6) + K.slab(box(-32, -9.6, 64, 19.2, 2), 9, DECK - 9, { tone: "hi" }) + [-27, 27].map((x) => K.screw(x, 0, DECK, 1.4)).join("");

/* the beat strip: one block for every beat done */
const beatX = (i: number) => -147 + i * 18 + Math.floor(i / 3) * 6;
const STRIP = K.slab(box(-151, 54, 302, 13, 2), 0, 2.4, { tone: "hi" }) + L(BEATS.map((_, i) => k.planOutline(box(beatX(i), 56, 15, 9, 1), 2.4, P)).join(""), { tone: "lo" });
const beatBlock = (b: Beat, i: number) => K.slab(box(beatX(i) + 0.6, 56.6, 13.8, 7.8, 0.8), 2.4, 8, { tone: "hi", hue: b.bus ? "ochre" : isMath(b) ? "clay" : undefined, bevel: 0 });
const BLOCKS = BEATS.map(beatBlock);
const BASE = K.bench(BENCH) + CABINET;

const stopOf = (n: number): number => { for (let i = n - 1; i >= 0; i--) { const b = BEATS[i], p = PROG[b.pc]; if (b.bus) return b.phase === "fetch" ? READ_X : p.kind === "store" ? DRAWER_X : regX(p.uses[0]); } return READ_X; };

type Item = { html: string; at: V3; where: "slot" | "bed" | "drawer" | "front" };
/** Everything that moves, `q` of the way through beat `i`. Before the first beat, i is 0 and q is 0. */
function poseOf(i: number, q: number) {
  const b = BEATS[i], p = PROG[b.pc], s = (a: number, z: number) => stage(q, a, z), from = stopOf(i), items: Item[] = [];
  const pose = { x: from, wheel: b.pc, open: 0, y: BEATS[i - 1]?.y ?? null, regs: b.before as Tile[], hood: UP, hot: false, items };
  const inSlot = (pc: number, z = SLOT.z) => items.push({ html: CARDS[pc][1], at: [READ_X, SLOT.y, z], where: "slot" });
  if (b.phase === "fetch") {
    pose.wheel = b.pc ? b.pc - 1 + s(0, 0.16) : 0;
    if (b.pc && q < 0.16) inSlot(b.pc - 1, mix(SLOT.z, 2, s(0, 0.16)));
    const ride = s(0.5, 0.76), up = s(0.76, 0.84), back = s(0.84, 0.93), down = s(0.93, 1);
    pose.x = mix(mix(from, CARD_X, s(0.04, 0.3)), READ_X, ride);
    if (q === 1) inSlot(b.pc);
    else if (q > 0.3) items.push({ html: CARDS[b.pc][1], at: [pose.x, mix(mix(WALL + 1.6, ROAD, s(0.3, 0.38)), SLOT.y, back), mix(mix(mix(cardZ(b.pc), DECK, s(0.38, 0.5)), STEP_H + 2, up), SLOT.z, down)], where: back > 0.9 ? "slot" : "front" });
    return pose;
  }
  inSlot(b.pc);
  if (b.phase === "decode") return pose;
  if (p.kind === "math") {
    const [l, r] = p.sign === "×" ? [1, 2] : [0, 3], to = p.sign === "×" ? 3 : 0, hi = BED.z + 3, down = s(0.34, 0.44) - s(0.54, 0.66);
    if (p.sign === "+" && q > 0) pose.regs = b.before.map((t, j) => (j === 0 ? null : t)); // the old total itself goes to the press
    if (q > 0 && q < 0.5) [l, r].forEach((reg, j) => { const back = s(0.18, 0.27); items.push({ html: tileArt(b.before[reg]!), at: [mix(regX(reg), BED.x + (j ? 15 : -15), s(0.09, 0.18)), mix(0, BED.y, back), mix(mix(REG_Z, hi, s(0, 0.1)), BED.z, s(0.27, 0.32))], where: back > 0.5 ? "bed" : "front" }); });
    else if (q >= 0.5 && q < 1) { const out = s(0.68, 0.78); items.push({ html: tileArt(b.regs[to]!), at: [mix(BED.x, regX(to), s(0.78, 0.87)), mix(BED.y, 0, out), mix(mix(BED.z, hi, s(0.64, 0.68)), REG_Z, s(0.87, 1))], where: out < 0.5 ? "bed" : "front" }); }
    pose.hood = mix(UP, BED.z, down); pose.hot = down > 0.6;
    if (q === 1) pose.regs = b.regs;
    return pose;
  }
  const reg = regX(p.uses[0]), z0 = drawerZ(p.drawer) + 2, over = z0 + 25, tile = p.kind === "load" ? b.regs[p.uses[0]]! : b.before[0]!, yIn = WALL + 9.6;
  if (p.kind === "load") {
    pose.open = s(0.08, 0.22) - s(0.46, 0.56);
    pose.x = mix(mix(from, DRAWER_X, s(0, 0.22)), reg, s(0.52, 0.78));
    const out = s(0.32, 0.4), back = s(0.84, 0.93);
    if (q === 1) pose.regs = b.regs;
    else if (q > 0.08) items.push({ html: tileArt(tile), at: [pose.x > DRAWER_X + 0.5 && q < 0.3 ? DRAWER_X : pose.x, mix(mix(yIn, ROAD, out), 0, back), mix(mix(mix(mix(z0, over, s(0.22, 0.32)), DECK, s(0.4, 0.5)), REG_Z + 4, s(0.78, 0.84)), REG_Z, s(0.93, 1))], where: q < 0.32 ? "drawer" : "front" });
  } else {
    pose.open = s(0.48, 0.6) - s(0.88, 1);
    pose.x = mix(mix(from, reg, s(0, 0.16)), DRAWER_X, s(0.36, 0.6));
    if (q > 0.88) pose.y = b.y;
    if (q > 0.12 && q < 1) items.push({ html: tileArt(tile), at: [q < 0.3 ? reg : pose.x, mix(mix(0, ROAD, s(0.2, 0.28)), yIn, s(0.7, 0.78)), mix(mix(mix(mix(REG_Z, REG_Z + 4, s(0.14, 0.2)), DECK, s(0.28, 0.34)), over, s(0.6, 0.7)), z0, s(0.78, 0.87))], where: q > 0.78 ? "drawer" : "front" });
  }
  return pose;
}

type Move = { from: number; to: number; key: number; ms: number; run: boolean };
const cost = (a: number, z: number) => { let sum = 0; for (let i = Math.floor(a); i < Math.ceil(z); i++) sum += ms(BEATS[i]) * (Math.min(z, i + 1) - Math.max(a, i)); return sum; };
/** Where the machine is after `time` ms at normal speed, starting from beat position `a`. */
const after = (a: number, z: number, time: number) => { let at = a, left = time; while (at < z - 1e-9) { const i = Math.floor(at + 1e-9), rest = (i + 1 - at) * ms(BEATS[i]); if (left < rest) return at + left / ms(BEATS[i]); left -= rest; at = i + 1; } return z; };

export function ProgramMachine() {
  const [move, setMove] = useState<Move>({ from: 0, to: 0, key: 0, ms: 0, run: false });
  const t = useClip(move.key, move.ms), busy = t < 1, all = cost(move.from, move.to);
  const pos = busy ? after(move.from, move.to, t * all) : move.to, moving = busy && pos < move.to;
  const i = pos === 0 ? 0 : moving ? Math.floor(pos + 1e-9) : Math.ceil(pos - 1e-9) - 1, q = pos === 0 ? 0 : moving ? pos - i : 1, done = moving ? i : Math.round(pos);
  const start = pos === 0 && !moving, b = BEATS[i], p = PROG[b.pc], pose = poseOf(i, q);
  const play = (to: number, run = false) => setMove({ from: pos, to, key: move.key + 1, ms: cost(pos, to) * (run ? RUN : 1), run });
  const jump = (to: number) => setMove({ from: to, to, key: move.key + 1, ms: 0, run: false });
  const decoded = !start && b.phase !== "fetch", sign = decoded && p.kind === "math" ? p.sign : "", data = p.kind !== "math" ? p.drawer : -1;
  const show = (where: Item["where"]) => pose.items.filter((it) => it.where === where).map((it, j) => <Art key={j} html={it.html} transform={go(it.at)} />);
  const opened = [0, 1, 2].map((d) => drawer(d, d === data ? OPEN * pose.open : 0, d === 0 ? "w = 3" : d === 1 ? "x = 4" : `y = ${pose.y ?? "?"}`, decoded && d === data));
  const bus = busBeats(done), math = mathBeats(done), low = (x: number): [number, number] => K.at([x, 72, -16]);
  const v = b.a !== undefined ? `${b.a} ${p.kind === "math" ? p.sign : ""} ${b.b}` : "";
  return (
    <Plate title="Most beats move data, only two do math"
      controls={<><Btn main disabled={busy || done === N} onClick={() => play(done + 1)}>Next beat</Btn>
        {busy && move.run ? <Btn onClick={() => play(i + 1)}>Pause</Btn> : <Btn disabled={busy || done === N} onClick={() => play(N, true)}>Run it all</Btn>}
        <Btn disabled={busy || done === 0} onClick={() => jump(done - 1)}>Back</Btn><Btn disabled={busy || done === 0} onClick={() => jump(0)}>Start over</Btn></>}
      say={start ? <><b>Five instructions wait in memory, as cards.</b> The running total, 10, is already in tray r0. Every beat puts a block on the front strip: ochre if it used the bus, red if it did math, plain if it did neither.</>
        : !moving && done === N ? <><b>Done: y = 22.</b> The total went back to memory over the bus. Of {N} beats, <b>{bus} used the bus</b> and <b>only {math} did math</b>. The other {N - bus - math} worked out what an instruction means. Two of the five instructions do arithmetic: MUL and ADD.</>
        : <><b>Beat {i + 1} of {N}, {b.phase}: {p.op}.</b> {b.phase === "fetch" ? <>The wheel is the program counter. It says instruction {b.pc + 1}, so a copy of that card rides the bus to the reader.</>
          : b.phase === "decode" ? <>The reader works out what the card means: {p.say}. It lights the parts it needs. Nothing travels.</>
          : p.kind === "math" ? <>The press works on the numbers from the trays: <b>{v}{moving ? "" : ` = ${b.out}`}</b>. No trip to memory.</>
          : p.kind === "load" ? <>A copy of the number rides the bus from its drawer to tray r{p.uses[0]}.</> : <>A copy of the total rides the bus back to drawer y.</>}</>}>
      <Scene w={W} h={H} label={`A machine that runs a program of five cards. ${done} of ${N} beats done: ${bus} used the bus, ${math} did math. Trays r0 to r3 hold ${pose.regs.map((r) => r?.v ?? "nothing").join(", ")}. Drawer y holds ${pose.y ?? "nothing yet"}.`}>
        {(f) => <>
          <Art html={BASE} />
          {PROG.map((_, c) => <Art key={c} html={CARDS[c][+(!start && c === b.pc)]} transform={go([CARD_X, WALL + 1.6, cardZ(c)])} />)}
          <Art html={PRESS_BACK} />{show("bed")}<Art html={hood(+pose.hood.toFixed(2), pose.hot)} /><Art html={CROWN[sign]} />
          <Art html={READERS[+(!start && b.phase === "decode")]} />
          {[1, 2, 3, 4, 5].map((d) => <text key={d} className="iso-face-text" data-tone="hi" fontSize={12.5} textAnchor="middle" transform={`${k.sideMatrix([READ_X, -18], 70, P, "left")} rotate(${((d - 1 - pose.wheel) * 72).toFixed(1)}) translate(0 -9.6)`}>{d}</text>)}
          <Art html={POINTER} />{show("slot")}<Art html={LIP} />
          {pose.regs.map((r, c) => <g key={c}><Art html={TRAYS[c][+(decoded && (p.uses as readonly number[]).includes(c))]} />{r && <Art html={tileArt(r)} transform={go([regX(c), 0, REG_Z])} />}</g>)}
          {[2, 1, 0].map((d) => <g key={d}><Art html={opened[d].back} />{d === data && show("drawer")}<Art html={opened[d].front} /></g>)}
          <Art html={RAIL} /><Art html={CARRIER} transform={go([pose.x, ROAD, 0])} />{show("front")}
          <Art html={STRIP} />{BLOCKS.slice(0, done).map((h, c) => <Art key={c} html={h} />)}
          <Name at={K.at([-117, -44, TALL + 4])} f={f} dy={-20}>Memory</Name>
          <Name at={K.at([READ_X - 16, -24, 104])} f={f} dy={-10} a="start">{f > 1.3 ? "Counter" : "Program counter"}</Name>
          <Name at={K.at([106, -61, 116])} f={f} dy={-10}>Press</Name>
          <Name at={low(-90)} f={f} dy={28} c="var(--ochre)">Bus beats: {bus}</Name>
          <Name at={low(70)} f={f} dy={28} c="var(--clay)">Math beats: {math}</Name>
        </>}
      </Scene>
    </Plate>
  );
}
