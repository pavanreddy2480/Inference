"use client";
/** A computer as two rooms: a small kitchen (the processor) and a big pantry (memory), joined by one narrow door. */
import { useState } from "react";
import { Btn, Plate } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S, type Hue } from "@/components/iso/parts";
import type { Flat, Point3, Projection, SolidPaths } from "@/components/iso/iso-kit";

const sphereOf = (G as unknown as { sphereOf: (c: Point3, r: number, P: Projection, o: { steps: number }) => SolidPaths }).sphereOf;

type Id = "alu" | "reg" | "recipe" | "clock" | "door" | "mem";
const PARTS: { id: Id; name: string; short: string; real: string; what: string }[] = [
  { id: "alu", name: "Chef", short: "ALU", real: "the ALU (arithmetic logic unit)", what: "It does the actual work: add, multiply, compare. It is fast, but it can only touch what is on the counter." },
  { id: "reg", name: "Counter", short: "registers", real: "the registers", what: "A handful of places right next to the chef. They hold only a few dozen numbers, but the chef reaches them instantly." },
  { id: "recipe", name: "Recipe card", short: "program", real: "the program (a list of instructions)", what: "It is a list of tiny steps: fetch this, multiply those, store that. The chef follows it one line at a time." },
  { id: "clock", name: "Metronome", short: "clock", real: "the clock", what: "It ticks billions of times a second. Every step happens in time with a tick." },
  { id: "door", name: "Door", short: "bus", real: "the bus (the memory interface)", what: "It is the only way in or out of the pantry. Everything the chef uses has to come through it." },
  { id: "mem", name: "Pantry", short: "memory", real: "memory (DRAM)", what: "Huge storage for ingredients (data) and recipes (programs). It holds billions of numbers, but it is a walk away." },
];
/** One step takes six ticks here. Each tick moves one thing. */
const BEATS: { part: Id; line: 0 | 1; say: string }[] = [
  { part: "mem", line: 0, say: "The card says: fetch. An ingredient comes off its shelf." },
  { part: "door", line: 0, say: "It rides to the door, the only way into the kitchen." },
  { part: "reg", line: 0, say: "It comes through the door and lands on the counter." },
  { part: "alu", line: 1, say: "The card says: cook. Now the chef can reach it." },
  { part: "alu", line: 1, say: "It goes into the pan." },
  { part: "alu", line: 1, say: "The chef cooks. This is the actual work." },
];
const TICKS = BEATS.length;

const W = 640, H = 412;
const BENCH = box(-182, -68, 364, 122, 8), FL = 2, WALL = 98;
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-176, -62, WALL], [174, -56, 104]], W, H, { pad: 8, headroom: 14, azimuth: 61 });
const K = kit(P);
const FRONT = G.frameOf([0, 0, 0], [0, 1, 0], [1, 0, 0], [0, 0, -1]);
const flat = (poly: Flat[], y0: number, y1: number) => G.prismOf(FRONT, poly.map(([x, z]): Flat => [x, -z]), y0, y1, P);
const knob = (x: number, z: number, y0: number, y1: number, r: number, o: { lit?: boolean; hue?: Hue } = {}) => S(G.disc(y0, y1, r, G.frameOf([x, 0, z], [0, 1, 0], [1, 0, 0], [0, 0, -1]), P), { tone: "hi", ...o });
const win = (side: "left" | "right", wall: number, a: number, b: number, z0: number, z1: number, fill = "var(--card)") => `<path d="${K.pane(side, wall, a, b, z0, z1)}" class="iso-line" data-tone="mid" style="fill:${fill}"/>`;

const CT = 30, SLOT = [-23, -3, 17], PAN = { x: -84, y: 2 }, CHEF = { x: -60, y: -38 };
/* the room: floors, back wall, and what hangs on it */
const ROOM = (() => {
  const out = [K.bench(BENCH)], tiles: string[] = [], planks: string[] = [], tall: string[] = [];
  const kit1 = box(-174, -56, 214, 100, 1), store = box(44, -56, 130, 100, 1);
  out.push(K.slab(kit1, 0, FL, { bevel: 0 }), K.slab(store, 0, FL, { bevel: 0 }));
  for (let x = -154; x < 38; x += 20) tiles.push(k.lineOnTop([x, -56], [x, 44], FL, P));
  for (let y = -36; y < 44; y += 20) tiles.push(k.lineOnTop([-174, y], [40, y], FL, P));
  for (let y = -46; y < 44; y += 10) planks.push(k.lineOnTop([44, y], [174, y], FL, P));
  out.push(L(tiles.join("") + planks.join(""), { tone: "faint" }));
  out.push(K.slab(box(-176, -62, 352, 6, 1), 0, WALL, { tone: "hi", bevel: 0 }));
  for (let x = -154; x < 38; x += 20) tall.push(k.segment([x, -56, 40], [x, -56, 76], P));
  for (const z of [40, 52, 64, 76]) tall.push(k.segment([-176, -56, z], [40, -56, z], P));
  out.push(L(tall.join(""), { tone: "faint" }));
  // a rail with a ladle, a sieve and a turner
  out.push(knob(-28, 84, -56, -51, 2), knob(26, 84, -56, -51, 2), K.slab(box(-32, -51, 62, 2, 0.6), 83, 2, { bevel: 0 }));
  for (const [x, len, r] of [[-20, 20, 5], [-2, 16, 6.5]] as const) out.push(K.slab(box(x - 0.8, -49, 1.6, 1.4, 0.2), 83 - len, len + 1, { bevel: 0 }), knob(x, 83 - len - r + 1, -50, -47, r), L(G.circleOf(G.frameOf([x, 0, 83 - len - r + 1], [0, 1, 0], [1, 0, 0], [0, 0, -1]), -47, r - 1.8, P), { tone: "lo" }));
  out.push(K.slab(box(15.2, -49, 1.6, 1.4, 0.2), 66, 18, { bevel: 0 }), S(flat([[11, 54], [21, 54], [20, 67], [12, 67]], -49, -47.6), { tone: "hi" }), L([13.7, 16, 18.3].map((x) => k.segment([x, -47.6, 56.5], [x, -47.6, 64], P)).join(""), { tone: "mid", free: true }));
  return out.join("");
})();

/* the metronome, on its own bracket */
const MET = { x: -142, z: 46, y: -42 };
const metronome = (lit: boolean) => {
  const { x, z } = MET, ticks = [10, 15, 20, 25, 30].map((q) => k.segment([x - 2.6, MET.y, z + 4 + q], [x + 2.6, MET.y, z + 4 + q], P)).join("");
  return K.slab(box(x - 22, -56, 44, 20, 1.5), z - 4, 3, { tone: "hi" }) + S(flat([[x - 16, z - 14], [x - 13, z - 14], [x - 13, z - 4], [x - 16, z - 4]], -56, -42), { tone: "mid" }) + S(flat([[x + 13, z - 14], [x + 16, z - 14], [x + 16, z - 4], [x + 13, z - 4]], -56, -42), { tone: "mid" })
    + K.slab(box(x - 15, -55, 30, 16, 1), z - 1, 4, { lit, tone: "hi" }) + S(flat([[x - 13, z + 3], [x + 13, z + 3], [x + 6, z + 42], [x - 6, z + 42]], -54, MET.y), { lit, tone: "hi" })
    + S(flat([[x - 5, z + 42], [x + 5, z + 42], [x, z + 48]], -52, -44), { lit, tone: "hi" }) + win("left", MET.y, x - 3.6, x + 3.6, z + 9, z + 38) + L(ticks, { tone: "lo" });
};
const pendulum = (a: number, lit: boolean) => {
  const { x, z } = MET, y = MET.y, s = Math.sin(a), c = Math.cos(a), q = (r: number, w: number): Flat => [x + r * s + w * c, z + 6 + r * c - w * s];
  return S(flat([q(0, -0.9), q(41, -0.9), q(41, 0.9), q(0, 0.9)], y + 0.6, y + 2), { tone: "hi", crease: "lo" }) + S(flat([q(24, -4.4), q(32, -3.4), q(32, 3.4), q(24, 4.4)], y + 0.4, y + 4), { tone: "hi", hue: lit ? "ochre" : undefined }) + knob(x, z + 6, y, y + 3, 2.4);
};

/* the chef: a turned body behind the counter, a round head, and a tall hat */
const chef = (lit: boolean) => {
  const { x, y } = CHEF, face = (q: number, z: number) => { const a = 0.38 + q, r = Math.sqrt(146 - (z - 66) ** 2); return K.at([x + r * Math.sin(a), y + r * Math.cos(a), z]); }, o = { lit, tone: "hi" as const }, out = [K.post(x, y, 17, FL, 3), K.post(x, y, 14, FL + 3, 46, { ...o, crease: "none" }), K.post(x, y, 16.5, 44, 9, o)];
  out.push(D([36, 41].flatMap((z) => [-4, 4].map((q) => K.at([x + q, y + 14, z]))), { size: 1 }));
  out.push(K.post(x, y, 5, 53, 5, { lit, tone: "hi" }), S(sphereOf([x, y, 66], 12, P, { steps: 40 }), o));
  out.push(D([-0.42, 0.42].map((q) => face(q, 67)), { size: 1.7, tone: "hi" }), L(k.pathOf([-0.34, -0.17, 0, 0.17, 0.34].map((q) => face(q, 60.6 + q * q * 14))), { tone: "hi", free: true }));
  out.push(K.post(x, y, 11, 73, 7, o), K.post(x, y, 14.5, 80, 9, o), L(k.knurl(x, y, 14.5, 80, 89, 22, P), { tone: "faint" }), S(sphereOf([x, y, 90], 9, P, { steps: 32 }), o));
  return out.join("");
};
/** A round limb: a dark stroke with a pale one on it. Widths are in drawing units, so it shrinks with the figure. */
const limb = (pts: Point3[], r: number, lit: boolean) => {
  const d = k.pathOf(pts.map(K.at)), w = 2 * r * P.scale, line = (c: string, q: number) => `<path d="${d}" style="fill:none;vector-effect:none;stroke-linecap:round;stroke-linejoin:round;stroke:${c};stroke-width:${q.toFixed(2)}"/>`;
  return line(lit ? "var(--anatomy-lit)" : "var(--anatomy-hi)", w + 1.7) + line(lit ? "var(--anatomy-lit-shade)" : "var(--anatomy-shade-2)", w) + `<g transform="translate(0 ${(-w * 0.14).toFixed(2)})">${line(lit ? "var(--anatomy-lit-top)" : "var(--anatomy-face)", w * 0.5)}</g>`;
};
const SHOULDER: Point3 = [CHEF.x + 16, CHEF.y + 4, 50], LINK = 37;
const arm = (hand: Point3, lit: boolean) => {
  const d = Math.hypot(...hand.map((v, i) => v - SHOULDER[i])), h = Math.sqrt(Math.max(0, LINK * LINK - (d * d) / 4)), wrist: Point3 = [hand[0], hand[1], hand[2] + 5];
  const elbow: Point3 = [(SHOULDER[0] + wrist[0]) / 2 + h * 0.42, (SHOULDER[1] + wrist[1]) / 2 - h * 0.1, (SHOULDER[2] + wrist[2]) / 2 + h * 0.6];
  return limb([SHOULDER, elbow, wrist], 3.4, lit) + S(sphereOf(SHOULDER, 5.4, P, { steps: 24 }), { tone: "hi", lit }) + S(sphereOf(elbow, 4.2, P, { steps: 24 }), { tone: "hi", lit }) + K.slab(box(hand[0] - 7, hand[1] - 3, 14, 6, 1), hand[2] + 1, 3, { tone: "hi", lit, bevel: 0 }) + K.slab(box(hand[0] - 7, hand[1] - 3, 1.6, 6, 0.3), hand[2] - 5, 6, { tone: "hi", lit, bevel: 0 }) + K.slab(box(hand[0] + 5.4, hand[1] - 3, 1.6, 6, 0.3), hand[2] - 5, 6, { tone: "hi", lit, bevel: 0 });
};

/* the worktop: a stove on the left, and the few places (registers) on the right */
const COUNTER = (() => {
  const c = box(-142, -15, 176, 32, 2), out: string[] = [];
  out.push(K.slab(k.insetPlan(c, 4), FL, 4, { tone: "lo" }), K.slab(k.insetPlan(c, 1.5), FL + 4, CT - 9, { tone: "hi", bevel: 0 }));
  const y = 15.5;
  out.push(win("left", y, -112, -56, 7, 25, "var(--anatomy-shade-3)"), `<path class="iso-hole" d="${K.pane("left", y, -106, -62, 9.5, 18)}"/>`, K.slab(box(-104, y, 40, 2.4, 0.8), 20, 1.8, { bevel: 0, tone: "hi" }));
  for (const [a, b] of [[-138, -116], [-52, -26], [-22, 4], [8, 30]]) out.push(L(K.pane("left", y, a, b, 7, 25), { tone: "mid" }), L(K.pane("left", y, a + 2.4, b - 2.4, 9.4, 22.6), { tone: "faint" }), knob((a + b) / 2, 20, y, y + 2, 1.7));
  out.push(K.slab(c, CT - 3, 3, { tone: "hi", bevel: 0.7 }));
  out.push(K.slab(box(-112, -12, 56, 27, 2), CT, 1.2, { tone: "mid", bevel: 0 }), L([19, 15, 10].map((r) => k.ring(PAN.x, PAN.y, r > 18 ? 12.5 : r, CT + 1.2, P, 40)).join(""), { tone: "lo" }));
  // a board, a bowl
  out.push(K.slab(box(-138, -11, 22, 23, 2), CT, 2, { tone: "hi" }), K.post(-127, 0, 5, CT + 2, 1.4), K.post(-127, 0, 8, CT + 3.4, 5, { tone: "hi" }), `<path class="iso-hole" d="${k.ring(-127, 0, 6.6, CT + 8.4, P, 32)}"/>`);
  return out.join("");
})();
const TRAY_Z = CT + 3;
const tray = (lit: boolean) => K.slab(box(-34, -11, 62, 23, 2), CT, 3, { tone: "hi", lit, bevel: 0 }) + SLOT.map((x) => `<path d="${k.planOutline(box(x - 8, -7.5, 16, 16, 1), TRAY_Z, P, 4)}" class="iso-line" data-tone="mid" style="fill:var(--anatomy-shade-1)"/>`).join("");
const cube = (hue?: Hue) => K.slab(box(-5.5, -5.5, 11, 11, 0.8), 0, 10, { tone: "hi", hue, bevel: 0 });
const CUBE = cube("blue");
const PAN_ART = K.slab(box(PAN.x + 5, PAN.y - 36, 5, 22, 1.4), CT + 5, 3, { tone: "hi" }) + K.post(PAN.x, PAN.y, 15, CT + 1.4, 2) + K.post(PAN.x, PAN.y, 17.5, CT + 3.4, 6, { tone: "hi" }) + `<path class="iso-hole" d="${k.ring(PAN.x, PAN.y, 15.6, CT + 9.4, P, 48)}"/>`;
const FOOD = K.post(PAN.x, PAN.y, 12.5, CT + 6.4, 5, { tone: "hi", hue: "sage" }) + D([[-5, -3], [3, 4], [5, -4], [-3, 5]].map(([a, b]) => K.at([PAN.x + a, PAN.y + b, CT + 11.4])), { size: 1 });

/* the recipe card on its stand: four lines, in pairs of "fetch" and "cook" */
const CARD = { x0: -176, x1: -130, y: 30, z0: 26, z1: 74 };
const recipe = (row: number, lit: boolean) => {
  const { x0, x1, y, z0, z1 } = CARD, x = (x0 + x1) / 2, out = [K.post(x, y, 11, FL, 2.4), K.post(x, y, 2.2, FL + 2.4, z0 - 4, { crease: "none" }), K.slab(box(x0 - 2, y - 3, x1 - x0 + 4, 8, 1), z0 - 4, 3, { tone: "hi", lit })];
  out.push(K.slab(box(x0, y - 2, x1 - x0, 3, 0.4), z0 - 1, z1 - z0 + 1, { tone: "hi", lit, bevel: 0 }));
  const f = y + 1, rows: string[] = [];
  for (let i = 0; i < 4; i++) {
    const z = z1 - 11 - i * 10.5;
    if (i === row) out.push(win("left", f, x0 + 2.5, x1 - 2.5, z - 4.4, z + 4.6, "color-mix(in srgb,var(--ochre) 45%,var(--card))"));
    rows.push(k.segment([x0 + 18, f, z + 1.4], [x0 + 38 - (i % 2) * 5, f, z + 1.4], P), k.segment([x0 + 18, f, z - 1.8], [x0 + 31 + (i % 2) * 5, f, z - 1.8], P));
    out.push(i % 2 ? `<path class="iso-line" data-tone="hi" d="${G.circleOf(G.frameOf([x0 + 10, 0, z], [0, 1, 0], [1, 0, 0], [0, 0, -1]), f, 3, P)}" style="fill:color-mix(in srgb,var(--sage) 65%,var(--card))"/>` : `<path class="iso-line" data-tone="hi" d="${K.pane("left", f, x0 + 7, x0 + 13, z - 3, z + 3)}" style="fill:color-mix(in srgb,var(--ink-blue) 60%,var(--card))"/>`);
  }
  return out.join("") + L(rows.join(""), { tone: "hi", free: true }) + K.slab(box(x - 6, y - 3, 12, 6, 0.8), z1 - 2, 4, { tone: "hi" });
};

/* the dividing wall with the one door in it */
const DOOR = { a: -17, b: 17, top: 76 };
const doorway = (lit: boolean) => {
  const out = [K.slab(box(39, -56, 5, DOOR.a + 56, 0.4), FL, WALL - FL, { tone: "hi", bevel: 0 }), K.slab(box(39, DOOR.a - 1, 5, DOOR.b - DOOR.a + 10, 0.4), DOOR.top, WALL - DOOR.top, { tone: "hi", bevel: 0 })];
  out.push(K.slab(box(38, DOOR.a - 3, 7.4, 3, 0.3), FL, DOOR.top - FL, { tone: "hi", lit, bevel: 0 }), K.slab(box(38, DOOR.a - 3, 7.4, DOOR.b - DOOR.a + 6, 0.3), DOOR.top, 3.4, { tone: "hi", lit, bevel: 0 }));
  // the leaf, swung open into the pantry
  const y = DOOR.a - 3, f = y + 2.6;
  out.push(K.slab(box(45.6, y, 29, 2.6, 0.4), FL + 1, DOOR.top - FL - 1, { tone: "hi", lit, bevel: 0 }), L(K.pane("left", f, 50, 70, 9, 33) + K.pane("left", f, 50, 70, 44, 70), { tone: "mid" }), L(K.pane("left", f, 52.4, 67.6, 11.4, 30.6) + K.pane("left", f, 52.4, 67.6, 46.4, 67.6), { tone: "faint" }), knob(71, 39, f, f + 3, 2.6, { lit }));
  return out.join("");
};
const jamb = (lit: boolean) => K.slab(box(39, DOOR.b + 3, 5, 6, 0.4), FL, WALL - FL, { tone: "hi", bevel: 0 }) + K.slab(box(38, DOOR.b, 7.4, 3, 0.3), FL, DOOR.top - FL, { tone: "hi", lit, bevel: 0 });

/* the pantry: five shelves. Ingredients stand on four, recipe cards on the top one. */
const COLS = [0, 1, 2, 3, 4], LEVELS = [11, 30, 49, 68, 87], colX = (c: number) => 87 + 18 * c, SHELF_Y = -26.5;
const pantry = (lit: boolean) => {
  const out = [K.slab(box(77, -55, 97, 36, 0.6), FL, 6, { tone: "mid" }), K.slab(box(77, -55, 3, 36, 0.4), 8, 92, { tone: "hi", lit, bevel: 0 })];
  out.push(`<path d="${K.pane("left", -54, 80, 171, 8, 99)}" style="fill:var(--anatomy-shade-2)"/>`);
  LEVELS.forEach((z, i) => {
    out.push(K.slab(box(79, -55, 93, 36, 0.4), z - 2.4, 2.4, { tone: "hi", lit, bevel: 0 }));
    for (const c of COLS) {
      const x = colX(c);
      if (i < 4) out.push(`<g transform="${k.translateAlong(P, [x, SHELF_Y - 14, z])}">${CUBE}</g><g transform="${k.translateAlong(P, [x, SHELF_Y, z])}">${CUBE}</g>`);
      else for (const q of [-5, -1.5, 2, 5.5]) out.push(K.slab(box(x + q - 1.2, SHELF_Y - 12, 2.4, 17, 0.2), z, 12 + ((c + Math.round(q)) % 2 ? 0 : 1.6), { tone: "hi", bevel: 0 }));
      out.push(win("left", -19, x - 5, x + 5, z - 2.2, z - 0.2));
    }
  });
  return out.join("") + K.slab(box(171, -55, 3, 36, 0.4), 8, 92, { tone: "hi", lit, bevel: 0 });
};
/* the narrow roller belt through the door, and crates on the pantry floor */
const BELT = (() => {
  const out: string[] = [];
  for (const x of [52, 88, 126]) for (const y of [-9, 9]) out.push(K.post(x, y, 1.7, FL, CT - 5, { crease: "none" }), K.post(x, y, 3, FL, 1.6));
  out.push(K.slab(box(34, -11, 100, 2.4, 0.5), CT - 4, 4, { tone: "hi", bevel: 0 }));
  for (let x = 38; x <= 131; x += 5.8) out.push(S(G.disc(-8.6, 8.6, 2, G.frameOf([x, 0, CT - 2.2], [0, 1, 0], [1, 0, 0], [0, 0, -1]), P), { tone: "mid" }));
  out.push(K.slab(box(34, 8.6, 100, 2.4, 0.5), CT - 4, 4, { tone: "hi", bevel: 0 }), D([44, 62, 80, 98, 116, 128].map((x) => K.at([x, 11, CT - 2])), { size: 0.6 }));
  return out.join("");
})();
const crate = (x: number, y: number, z: number, w: number, d: number, h: number) => K.slab(box(x, y, w, d, 0.6), z, h, { tone: "hi", bevel: 0 }) + L([1, 2].map((q) => k.segment([x, y + d, z + (h * q) / 3], [x + w, y + d, z + (h * q) / 3], P) + k.segment([x + w, y, z + (h * q) / 3], [x + w, y + d, z + (h * q) / 3], P)).join(""), { tone: "lo" }) + L(k.planOutline(box(x + 2, y + 2, w - 4, d - 4, 0.4), z + h, P, 3), { tone: "faint" });
const CRATES = crate(142, -4, FL, 26, 20, 17) + crate(145, -1, FL + 17, 19, 15, 13) + crate(136, 21, FL, 24, 18, 14);

const pair = (fn: (lit: boolean) => string) => [fn(false), fn(true)];
const CHEF_ART = pair(chef), MET_ART = pair(metronome), TRAY = pair(tray), DOORWAY = pair(doorway), JAMB = pair(jamb), PANTRY = pair(pantry), CARDS = [0, 1, 2, 3].map((r) => pair((lit) => recipe(r, lit)));
const LEFT_ARM = pair((lit) => limb([[CHEF.x - 16, CHEF.y + 4, 49], [CHEF.x - 25, CHEF.y + 10, 40], [PAN.x + 7.5, PAN.y - 28, CT + 8]], 3.4, lit) + S(sphereOf([CHEF.x - 16, CHEF.y + 4, 50], 5.4, P, { steps: 24 }), { tone: "hi", lit }) + S(sphereOf([PAN.x + 7.5, PAN.y - 28, CT + 8.4], 4, P, { steps: 24 }), { tone: "hi", lit }));
const HIT: [Id, string][] = [
  ["mem", k.pathOf([K.at([77, -19, 6]), K.at([174, -19, 6]), K.at([174, -19, 102]), K.at([77, -19, 102])], true)], ["clock", k.pathOf([K.at([-166, -40, 40]), K.at([-118, -40, 40]), K.at([-122, -40, 98]), K.at([-162, -40, 98])], true)],
  ["alu", k.pathOf([K.at([-82, -26, 34]), K.at([-40, -26, 34]), K.at([-40, -26, 96]), K.at([-82, -26, 96])], true)], ["reg", k.pathOf([K.at([-36, 17, 14]), K.at([34, 17, 14]), K.at([30, -11, 46]), K.at([-34, -11, 46])], true)],
  ["recipe", k.pathOf([K.at([-180, 31, 4]), K.at([-126, 31, 4]), K.at([-126, 31, 80]), K.at([-180, 31, 80])], true)], ["door", k.pathOf([K.at([42, 24, 4]), K.at([75, -17, 4]), K.at([75, -17, 80]), K.at([42, 24, 98])], true)],
];

export function KitchenComputer() {
  const [sel, setSel] = useState<Id>("alu"), [steps, setSteps] = useState(0), [told, setTold] = useState(false);
  const t = useClip(steps, TICKS * 950), busy = t < 1, beat = Math.min(TICKS - 1, Math.floor(t * TICKS)), now = BEATS[beat];
  const on = busy ? now.part : sel, lit = (id: Id) => (on === id ? 1 : 0), part = PARTS.find((p) => p.id === sel)!;
  const move = (i: number) => stage(t * TICKS, i, i + 0.82);
  const swing = busy ? 0.42 * Math.sin(Math.PI * t * TICKS) : 0;
  const from = colX((steps + 2) % 3), row = steps ? ((steps - 1) % 2) * 2 + (busy ? now.line : 1) : 0;
  // where the ingredient is: shelf, belt, door, counter, hand, pan
  const out = move(0), ride = move(1), through = move(2), pick = move(3), over = move(4), cook = move(5);
  const lift = 14 * Math.sin(Math.PI * over), x = from + (62 - from) * ride + (SLOT[2] - 62) * through, z = CT + 0.4 + 2.8 * stage(through, 0.45, 0.7);
  const pos: Point3 = [x + (PAN.x - SLOT[2]) * over, SHELF_Y * (1 - out) + PAN.y * over, z + 4 * over + lift];
  const rest: Point3 = [-3, -4, 52], hold: Point3 = [SLOT[2], 0, TRAY_Z + 10], back = stage(cook, 0, 0.6);
  const mix = (a: Point3, b: Point3, q: number): Point3 => [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q];
  const hand = !busy ? rest : over > 0 ? mix([pos[0], pos[1], pos[2] + 10], rest, back) : mix(rest, hold, pick);
  const shake = busy && cook > 0 ? 3 * Math.sin(cook * Math.PI * 4) * (1 - cook) : 0, item = busy && cook < 0.5 && <Art html={CUBE} transform={k.translateAlong(P, [pos[0] + shake, pos[1], pos[2]])} />;
  const place = !busy ? "" : over > 0 ? "hand" : pos[0] < 36 ? "tray" : "belt", food = steps > 1 || (steps === 1 && cook >= 0.5);
  const label = (id: Id, f: number) => { const p = PARTS.find((q) => q.id === id)!; return on !== id ? p.name : f > 1.3 ? p.short[0].toUpperCase() + p.short.slice(1) : `${p.name} = ${p.short}`; }, tint = (id: Id) => (on === id ? "var(--ochre)" : undefined);
  const hit = (id: Id) => { if (!busy) { setSel(id); setTold(false); } };
  return (
    <Plate title="A computer is a kitchen"
      controls={<>
        <Btn main disabled={busy} onClick={() => { setSteps(steps + 1); setSel("alu"); setTold(true); }}>Cook one step</Btn>
        {PARTS.map((p) => <Btn key={p.id} disabled={busy} on={on === p.id} onClick={() => hit(p.id)}>{p.name}</Btn>)}
      </>}
      say={busy ? <><b>Tick {beat + 1} of {TICKS}.</b> {now.say}</>
        : told ? <><b>Six ticks, and only the last one was cooking.</b> The rest went on bringing the ingredient to the pan. (The count of six is made up for this small kitchen. In a real computer a copy makes the trip, and the original stays in memory.)</>
        : <><b>{part.name} = {part.real}.</b> {part.what}{sel === "alu" && " The whole kitchen together is the processor."}</>}>
      <Scene w={W} h={H} label={`Two rooms joined by one narrow door. In the kitchen: a chef at a stove, a counter with three places, a recipe card and a metronome. In the pantry: five full shelves. ${busy ? now.say : `Lit now: the ${part.name.toLowerCase()}, which stands for ${part.real}.`}`}>
        {(f) => <>
          <Art html={ROOM} />
          <Art html={MET_ART[lit("clock")]} /><Art html={pendulum(swing, on === "clock")} />
          <Art html={CHEF_ART[lit("alu")]} /><Art html={COUNTER} /><Art html={TRAY[lit("reg")]} />
          {place === "tray" && item}
          <g transform={k.translateAlong(P, [shake, 0, 0])}><Art html={PAN_ART} />{food && <Art html={FOOD} />}</g>
          <Art html={LEFT_ARM[lit("alu")]} />
          {place === "hand" && item}
          <Art html={arm(hand, on === "alu")} />
          <Art html={CARDS[row][lit("recipe")]} />
          <Art html={DOORWAY[lit("door")]} /><Art html={PANTRY[lit("mem")]} /><Art html={BELT} />
          {place === "belt" && item}
          <Art html={JAMB[lit("door")]} /><Art html={CRATES} />
          {HIT.map(([id, d]) => <path key={id} d={d} fill="transparent" onClick={() => hit(id)} style={{ cursor: busy ? "default" : "pointer" }} />)}
          <Name at={K.at([-176, -56, WALL])} f={f} dy={-12} a="start" c={tint("clock")}>{label("clock", f)}</Name>
          <Name at={K.at([CHEF.x + 22, -62, WALL])} f={f} dy={-12} c={tint("alu")}>{label("alu", f)}</Name>
          <Name at={K.at([54, -62, WALL])} f={f} dy={-12} c={tint("door")}>{label("door", f)}</Name>
          <Name at={[634, K.at([140, -62, WALL])[1]]} f={f} dy={-14} a="end" c={tint("mem")}>{label("mem", f)}</Name>
          <Name at={[14, K.at([-150, 54, -16])[1]]} f={f} dy={22} a="start" c={tint("recipe")}>{label("recipe", f)}</Name>
          <Name at={K.at([6, 54, -16])} f={f} dy={26} c={tint("reg")}>{label("reg", f)}</Name>
        </>}
      </Scene>
    </Plate>
  );
}
