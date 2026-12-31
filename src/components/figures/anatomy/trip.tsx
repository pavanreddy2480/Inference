"use client";
/** One request as a letter in a small sorting office: hatch, cutter, waiting rail, then the GPU's press and printer, and a chute home. */
import { useState } from "react";
import { Btn, Plate } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S } from "@/components/iso/parts";
import type { Point3 } from "@/components/iso/iso-kit";

const W = 640, H = 384;
const BENCH = box(-200, -92, 352, 176, 8);
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-129, -30, 62], [28, -56, 92]], W, H, { pad: 10, headroom: 10, azimuth: 58 });
const K = kit(P);
/* The belt runs along y = LANE at height TOP. The answer comes home along y = HOME. */
const LANE = -30, TOP = 12, HOME = 45, LOW = 7;
const WALL = -132, BLADE = -75, GATE = -12, PRESS = 28, PRINT = 98, BRIDGE = 7;
const PIECE = 9, CUTS = 5;
const PLINTH = box(-5, -60, 144, 81, 3);

const cubes = (x: number, y: number, z: number, cols: number, rows: number) => Array.from({ length: rows * cols }, (_, i) =>
  K.slab(box(x + (i % cols - (cols - 1) / 2) * 9 - 3.4, y + (Math.floor(i / cols) - (rows - 1) / 2) * 9 - 3.4, 6.8, 6.8, 0.8), z, 4, { tone: "hi", hue: "clay", bevel: 0 })).join("");
const post = (x: number, y: number, z: number, h: number) => K.post(x, y, 5, z, 3) + K.post(x, y, 3.2, z + 3, h - 3, { crease: "none" }) + L(k.sideArc(x, y, 3.2, z + h * 0.6, P, 16), { tone: "faint" });

const BACK = (() => {
  const out = [K.bench(BENCH, { ruler: true })];
  // the belt: legs, deck, roller ends on the near side
  for (const x of [-184, -146, -108, -62, -24]) out.push(K.slab(box(x - 3, -46, 6, 32, 1), 0, TOP - 5, { bevel: 0 }));
  const deck = box(-192, -48, 184, 36, 2);
  out.push(K.slab(deck, TOP - 5, 5, { tone: "hi" }), L(k.planOutline(k.insetPlan(deck, 2.5), TOP, P), { tone: "faint" }));
  for (let x = -183; x < -12; x += 11) out.push(S(G.disc(0, 1.2, 1.7, G.frameOf([x, -12, TOP - 2.5], [0, 1, 0], [1, 0, 0], [0, 0, -1]), P), { tone: "mid" }));
  // the plinth: a heavy block for the two GPU machines
  out.push(K.slab(k.insetPlan(PLINTH, -3), 0, 4), K.slab(PLINTH, 4, TOP - 4, { tone: "hi", bevel: 1 }), L(k.planOutline(k.insetPlan(PLINTH, 3.5), TOP, P), { tone: "faint" }));
  for (const [x, y] of k.corners(PLINTH, 7)) out.push(K.screw(x, y, TOP, 1.4));
  out.push(L([-48, -42, -36, -30, -24, -18, -12, -6, 0, 6].map((y) => K.pane("right", PLINTH.x + PLINTH.w, y, y + 3, 5.4, 10)).join(""), { tone: "lo" }));
  // bed plates under the press and the printer
  out.push(L(k.planOutline(box(-1, -45, 58, 30, 1), TOP, P), { tone: "lo" }), L(k.planOutline(box(69, -45, 58, 30, 1), TOP, P), { tone: "lo" }), D([[59, -30], [67, -30]].map(([x, y]) => K.at([x, y, TOP])), { size: 0.7 }));
  // far halves of the frames
  out.push(K.slab(box(WALL, -57, 9, 9, 1), 0, 42), post(BLADE, -52, 0, 52), post(4, -52, TOP, 56), post(52, -52, TOP, 56), K.post(GATE, -52, 3, 0, 26));
  return out.join("");
})();

/* Near halves, drawn over the letter. `on` lights the part the reader should watch. */
const HATCH = (() => {
  const top = box(WALL - 2, -59, 13, 57, 1.5);
  return K.slab(box(WALL, -12, 9, 9, 1), 0, 42) + L(K.pane("left", -3, WALL + 2, WALL + 7, 10, 34), { tone: "lo" })
    + K.slab(top, 42, 9, { tone: "hi" }) + L(K.pane("right", WALL + 11, -46, -15, 44, 49), { tone: "lo" }) + [-53, -8].map((y) => K.screw(WALL + 4.5, y, 51, 1.4)).join("");
})();
const shutter = (up: number, on: boolean) => {
  const plan = box(WALL + 3, -48, 3, 36, 0.4), z = TOP + up;
  return { low: z < 41 ? K.slab(plan, z, 42 - z, { tone: "hi", lit: on, bevel: 0 }) : "", high: up > 3 ? K.slab(plan, 51, up - 2, { tone: "hi", lit: on, bevel: 0 }) : "" };
};
const CUTTER = post(BLADE, -8, 0, 52) + K.slab(box(BLADE - 6, -58, 12, 56, 2), 52, 7, { tone: "hi" }) + [-52, -8].map((y) => K.screw(BLADE, y, 59, 1.4)).join("");
const blade = (on: boolean) => K.slab(box(BLADE - 1.2, -47, 2.4, 34, 0.3), 0, 13, { tone: "hi", lit: on, bevel: 0 }) + K.slab(box(BLADE - 3, -47, 6, 34, 0.8), 13, 5, { tone: "mid", lit: on, bevel: 0 });
const BLADES = [blade(false), blade(true)];
const bladeRod = (z: number) => K.post(BLADE, LANE, 2.4, z + 18, Math.max(0.5, 52 - z - 18), { crease: "none" });
const handle = (z: number) => K.post(BLADE, LANE, 2.4, 59, z + 2, { crease: "none" }) + K.knurled(BLADE, LANE, 5, 61 + z, 5, 18);
const arm = (up: number, on: boolean) => K.slab(box(GATE - 1.5, -52, 3, 44, 0.6), TOP + 3 + up, 4, { tone: "hi", lit: on, bevel: 0 });
/* A clock on the gate post: its hand turns while the letter waits. */
const CLOCK = G.frameOf([GATE, -9, 37], [0, 1, 0], [1, 0, 0], [0, 0, -1]);
const GATE_NEAR = K.post(GATE, -9, 3, 0, 28) + S(G.disc(-2, 4, 9.5, CLOCK, P, { bevel: 0.6 }), { tone: "hi" }) + L(G.circleOf(CLOCK, 4, 7.6, P), { tone: "faint" }) + L(G.spokesOf(CLOCK, 4, 5.8, 7.6, 12, P), { tone: "mid" });
const hand = (turn: number, on: boolean) => { const q = turn * 2 * Math.PI; return `<path class="iso-line" data-tone="${on ? "lit" : "mid"}" data-free="end" d="${k.segment([GATE, -4.8, 37], [GATE + 5.4 * Math.sin(q), -4.8, 37 + 5.4 * Math.cos(q)], P)}" style="stroke-width:1.8"/>` + D([K.at([GATE, -4.8, 37])], { size: 1 }); };

const PRESS_NEAR = (() => {
  const crown = box(-6, -60, 68, 60, 4);
  return post(4, -8, TOP, 56) + post(52, -8, TOP, 56) + K.slab(crown, TOP + 56, 12, { tone: "hi", bevel: 1 }) + L(k.planOutline(k.insetPlan(crown, 4), TOP + 68, P), { tone: "faint" })
    + k.corners(crown, 8).map(([x, y]) => K.screw(x, y, TOP + 68, 1.4)).join("") + cubes(PRESS, LANE, TOP + 68, 4, 4) + L(K.pane("left", 0, 12, 44, TOP + 59, TOP + 65), { tone: "lo" });
})();
const platen = (on: boolean) => {
  const plate = box(PRESS - 29, LANE - 15, 58, 30, 2);
  return K.slab(plate, 0, 7, { tone: "hi", lit: on }) + L(k.planOutline(k.insetPlan(plate, 2.5), 7, P), { tone: "faint" }) + k.corners(plate, 5).map(([x, y]) => K.screw(x, y, 7, 1.2)).join("") + K.post(PRESS, LANE, 8, 7, 3);
};
const PLATENS = [platen(false), platen(true)];
const ram = (z: number) => K.post(PRESS, LANE, 5, z + 10, Math.max(0.5, TOP + 56 - z - 10), { crease: "none" });

const PRINTER = (() => {
  const head = box(PRINT - 34, BRIDGE - 13, 68, 26, 3);
  return post(PRINT - 28, BRIDGE, TOP, 40) + post(PRINT + 28, BRIDGE, TOP, 40) + K.slab(head, TOP + 40, 12, { tone: "hi", bevel: 1 }) + L(k.planOutline(k.insetPlan(head, 3), TOP + 52, P), { tone: "faint" })
    + cubes(PRINT, BRIDGE, TOP + 52, 6, 2) + L(K.pane("left", BRIDGE + 13, PRINT - 20, PRINT + 20, TOP + 43, TOP + 49), { tone: "lo" });
})();
const stamp = (on: boolean) => K.slab(box(PRINT - 15, BRIDGE - 8, 30, 16, 1.5), 0, 6, { tone: "hi", lit: on }) + K.slab(box(PRINT - 9, BRIDGE - 5, 18, 10, 1), 6, 4, { lit: on });
const STAMPS = [stamp(false), stamp(true)];
const stampRod = (z: number) => K.post(PRINT, BRIDGE, 3, z + 10, Math.max(0.5, TOP + 40 - z - 10), { crease: "none" });

const chuteEnd = PRINT + 20;
const CHUTE = (() => {
  const out: string[] = [];
  for (const x of [-104, -48, 8, 64, 108]) out.push(K.slab(box(x, 35, 7, 20, 1), 0, LOW - 3, { bevel: 0 }));
  out.push(K.slab(box(-124, 34, chuteEnd + 124, 22, 1), LOW - 3, 3, { tone: "hi" }), K.slab(box(-124, 34, PRINT - 17 + 124, 2, 0.5), LOW, 4, { bevel: 0 }));
  // the slide from the printer down to the chute
  const F = G.frameOf([PRINT - 16, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  out.push(S(G.prismOf(F, [[21, 0], [35, 0], [35, LOW], [21, TOP]], 0, 32, P), { tone: "hi" }));
  return out.join("");
})();
const CHUTE_NEAR = K.slab(box(-124, 54, chuteEnd + 124, 2, 0.5), LOW, 4, { bevel: 0 }) + K.slab(box(chuteEnd - 2, 36, 2, 18, 0.5), LOW, 4, { bevel: 0 });
const phone = (on: boolean) => {
  const body = box(-193, 26, 68, 38, 5);
  return K.slab(body, 0, LOW, { tone: "hi", lit: on, bevel: 0.8 }) + L(k.planOutline({ ...k.insetPlan(body, 3), r: 2 }, LOW, P), { tone: "mid" }) + L(k.lineOnTop([-190, 51], [-190, 39], LOW, P), { tone: "mid" });
};
const PHONES = [phone(false), phone(true)];

/* The example is the chapter's own: five pieces in, and the first four pieces of the answer out. */
const WORDS = ["Paris", ".", "It", "is"];
const tile = (w: string) => K.slab(box(-13.5, -6.5, 27, 13, 1), 0, 3, { tone: "hi", hue: "sage", bevel: 0 }) + k.faceTextSvg(k.topMatrix([0, 2.8], 3, P), w, { size: 8.4, tone: "hi", anchor: "middle" });
const TILES = WORDS.map(tile);
const LINES = [[-10, 9], [-10, 6], [-10, 10], [-10, 3], [-10, 8]];
const PIECES = LINES.map(([a, b]) => K.slab(box(-PIECE, -13, PIECE, 26, 0.4), 0, 2.6, { tone: "hi", hue: "blue", bevel: 0 }) + L([-6.4, -2.8].map((x) => k.segment([x, a, 2.6], [x, b, 2.6], P)).join(""), { tone: "hi", free: true }));

/** Right edge of piece i at trip time T. One unit of T is one stage. */
function pieceX(i: number, T: number) {
  const start = -145 - i * PIECE, held = BLADE - 1.5 - i * PIECE, slot = GATE - 6 - i * 11;
  if (T <= 1) return start + (held - start) * stage(T, 0.3, 1);
  if (T <= 2) {
    const u = (T - 1) * CUTS, n = Math.floor(u), fed = PIECE * (n + stage(u - n, 0, 0.45));
    const own = held + Math.min(fed, PIECE * (i + 1)) + (u >= i + 0.45 ? 3 : 0) * stage(u, i + 0.45, i + 0.7);
    return u < i + 0.7 ? own : own + (slot - own) * stage(u, i + 0.7, Math.min(CUTS, i + 1.5));
  }
  if (T <= 3) return slot;
  const pressed = PRESS + 26.5 - i * 11, read = PRINT + 26.5 - i * 11;
  if (T <= 4) return slot + (pressed - slot) * stage(T, 3.12, 3.48);
  return pressed + (read - pressed) * stage(T, 4, 4.16);
}
const STRIKE = [4.24, 4.46, 4.68, 4.9];
function wordAt(i: number, T: number): Point3 | null {
  const u = T - STRIKE[i];
  if (u < 0) return null;
  const down = stage(u, 0.06, 0.24), home = stage(u, 0.2, 0.92), row = stage(u, 0.86, 1.08);
  const rest: Point3 = [-172.5 + (i % 2) * 29, 37.8 + Math.floor(i / 2) * 14.6, LOW];
  return [PRINT + (rest[0] - PRINT) * home, BRIDGE + (HOME - BRIDGE) * down + (rest[1] - HOME) * row, TOP - (TOP - LOW) * stage(u, 0.1, 0.24)];
}

const STAGES: { name: string; at: Point3; dy: number; x?: number; say: string }[] = [
  { name: "Your app", at: [-176, 84, -16], dy: 26, x: 4, say: "You press Enter. The blue letter is your prompt, ready to leave." },
  { name: "Gateway", at: [WALL + 4, -48, 77], dy: -9, say: "The letter crosses the internet, often in 10 to 100 ms. The gateway checks who you are and picks a server with room." },
  { name: "Tokenize", at: [BLADE, LANE, 85], dy: -9, say: "An ordinary processor cuts the text into small pieces called tokens. This letter becomes 5." },
  { name: "Queue", at: [-60, 12, 0], dy: 4, say: "The pieces wait at the gate until the GPU has a free place. A busy server makes this wait longer." },
  { name: "Prefill", at: [12, -60, TOP + 72], dy: -14, say: "The neural network runs for the first time. The press reads all 5 pieces at once." },
  { name: "Decode", at: [PRINT + 54, BRIDGE - 13, TOP + 52], dy: -7, x: W - 4, say: "The network runs again for every new piece of the answer, so the printer makes them one at a time, until the answer is done." },
  { name: "Stream", at: [-60, 84, -16], dy: 30, say: "Each piece goes home as soon as it is ready, so you can start reading before the answer is finished." },
];
const LAST = STAGES.length - 1;

export function RequestTrip() {
  const [run, setRun] = useState({ from: 0, to: 0, go: 0 });
  const whole = run.to - run.from > 1;
  const t = useClip(run.go, whole ? 6600 : run.to === 5 ? 2200 : run.to === 2 ? 1900 : 1400);
  const T = run.from + (run.to - run.from) * t, busy = t < 1;
  const now = Math.min(LAST, Math.ceil(T - 1e-6)), here = STAGES[now];
  const step = (d: number) => setRun((r) => d > 0 ? { from: r.to, to: r.to + 1, go: r.go + 1 } : { from: r.to - 1, to: r.to - 1, go: r.go });
  const gate = shutter(26 * (stage(T, 0.05, 0.35) - stage(T, 1, 1.2)), now === 1);
  const chop = T > 1 && T < 2 ? (() => { const u = (T - 1) * CUTS, n = Math.floor(u); return n < CUTS - 1 ? stage(u - n, 0.42, 0.55) - stage(u - n, 0.6, 0.8) : 0; })() : 0;
  const bz = 30 - 17 * chop, az = 13 * (stage(T, 3, 3.16) - stage(T, 3.45, 3.7));
  const pz = 46 - 31.4 * (stage(T, 3.5, 3.66) - stage(T, 3.76, 3.95));
  const sz = 38 - 23 * STRIKE.reduce((a, s) => a + stage(T, s - 0.07, s) - stage(T, s + 0.01, s + 0.07), 0);
  const xs = PIECES.map((_, i) => pieceX(i, T));
  const pieces = (from: number, to: number) => xs.map((x, i) => x > from && x <= to ? <Art key={i} html={PIECES[i]} transform={k.translateAlong(P, [x, LANE, TOP])} /> : null).reverse();
  const words = WORDS.map((_, i) => wordAt(i, T));
  const show = (near: boolean) => words.map((p, i) => p && (p[1] > 20) === near ? <Art key={i} html={TILES[i]} transform={k.translateAlong(P, p)} /> : null);
  return (
    <Plate title="Six stops, and only two run the network"
      controls={<><Btn main disabled={busy} onClick={() => setRun((r) => ({ from: 0, to: LAST, go: r.go + 1 }))}>Send a request</Btn><Btn disabled={busy || run.to === LAST} onClick={() => step(1)}>Next stop</Btn><Btn disabled={busy || run.to === 0} onClick={() => step(-1)}>Back</Btn></>}
      say={<><b>{now ? `${now}. ` : ""}{here.name}.</b> {here.say}</>}>
      <Scene w={W} h={H} label={`A small sorting office on a bench. Stop ${now} of ${LAST}, ${here.name}. ${here.say}`}>
        {(f) => <>
          <Art html={BACK} />
          {pieces(-999, WALL + 4)}<Art html={gate.low} />{pieces(WALL + 4, BLADE + 1)}
          <Art html={BLADES[+(now === 2)]} transform={k.translateAlong(P, [0, 0, bz])} /><Art html={bladeRod(bz)} />
          <Art html={HATCH} /><Art html={gate.high} />
          {pieces(BLADE + 1, GATE)}
          <Art html={CUTTER} /><Art html={handle(bz - 13)} />
          <Art html={arm(az, now === 3)} /><Art html={GATE_NEAR} /><Art html={hand(1.75 * stage(T, 2.05, 2.95), now === 3)} />
          {pieces(GATE, 999)}
          <Art html={PLATENS[+(now === 4)]} transform={k.translateAlong(P, [0, 0, pz])} /><Art html={ram(pz)} /><Art html={PRESS_NEAR} />
          {show(false)}
          <Art html={STAMPS[+(now === 5)]} transform={k.translateAlong(P, [0, 0, sz])} /><Art html={stampRod(sz)} /><Art html={PRINTER} />
          <Art html={PHONES[+(now === 0 || now === 6)]} /><Art html={CHUTE} />{show(true)}<Art html={CHUTE_NEAR} />
          <Name at={K.at([154, 6, -16])} f={f} dy={24} a="start">GPU</Name>
          <Name at={[here.x ?? K.at(here.at)[0], K.at(here.at)[1]]} f={f} dy={here.dy} a={here.x === undefined ? "middle" : here.x < W / 2 ? "start" : "end"} c="var(--ochre)">{here.name}</Name>
        </>}
      </Scene>
    </Plate>
  );
}
