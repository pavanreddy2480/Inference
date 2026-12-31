"use client";
/** The belt from memory to the chip: it always moves the same number of bytes, so smaller boxes bring more weights past the counter. */
import { useState } from "react";
import { Btn, num, Plate } from "@/components/kit";
import { Art, Name, Scene, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S } from "@/components/iso/parts";
import type { Flat } from "@/components/iso/iso-kit";

/* One run is 16 bytes of belt, whatever the boxes hold. The chapter's 70B model on an H100 gives the real times. */
const RUN = 16, READ = 3.35e12, MODEL = 70e9;
type Bits = 16 | 8 | 4;
const countOf = (bits: Bits) => (RUN * 8) / bits;
const gb = (bits: Bits) => (MODEL * bits) / 8 / 1e9, ms = (bits: Bits) => ((MODEL * bits) / 8 / READ) * 1000;

const W = 640, H = 392;
const BENCH = box(-170, -56, 340, 112, 8);
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-156, -20, 122], [-90, -20, 122]], W, H, { pad: 12, headroom: 4, azimuth: 60 });
const K = kit(P);
/* U is the length of belt that carries 2 bytes: one 16-bit box, two 8-bit boxes, or four 4-bit boxes in two rows. */
const U = 21.5, LONG = U * (RUN / 2), START = -90, GATE = START + LONG, CHIP = 109, TOP = 40, TALL = 15, R = 9, HALF = 17;
const layout = (bits: Bits) => ({ pitch: bits === 16 ? U : U / 2, rows: bits === 4 ? 2 : 1 });

const MEM = box(-160, -30, START + 160, 60, 3), CASE = box(CHIP, -32, 52, 64, 4), HEAD = box(GATE - 24, -25, 48, 50, 3), HZ = 71;
const side = (x: number, z: number) => G.frameOf([x, 0, z], [0, 1, 0], [1, 0, 0], [0, 0, -1]);
const FLAT = G.frameOf([0, 0, 0], [0, 1, 0], [0, 0, 1], [1, 0, 0]); // polygons in (height, x), pushed along y
const post = (x: number, y: number) => K.post(x, y, 5, 0, 3) + K.post(x, y, 2.8, 3, HZ - 3, { crease: "none" });
const LEGS = [-66, -14, 38, 88], ROLLS = [-62, -40, -18, 4, 26, 48, 70], ENDS = [START + 13, CHIP - 13];

const BACK = (() => {
  const out = [K.bench(BENCH)], front = MEM.y + MEM.d;
  // memory: a store of weights with a hopper on top and a mouth in the wall that faces the belt
  out.push(K.slab(k.insetPlan(MEM, -2.4), 0, 5), K.slab(MEM, 5, 71, { tone: "hi", bevel: 0.6, inner: L(k.sideSeam(MEM, 12, P, 4), { tone: "faint" }) }));
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const x = MEM.x + 5 + c * 20.6, z = 17 + r * 18.4;
    out.push(K.slab(box(x, front, 19, 2, 0.6), z, 16.4), L(K.pane("left", front + 2, x + 4, x + 15, z + 9, z + 13), { tone: "lo" }), K.slab(box(x + 6, front + 2, 7, 2, 0.8), z + 3.4, 2, { crease: "none", bevel: 0 }));
  }
  out.push(L(K.pane("right", START, -16, 16, TOP - 3, TOP + 21), { tone: "mid" }), `<path class="iso-hole" d="${K.pane("right", START, -13.4, 13.4, TOP - 1, TOP + 18)}"/>`);
  out.push(S(G.prismOf(FLAT, [[76, -154], [76, START - 6], [96, START + 1], [96, -161]], -31, 31, P), { tone: "hi", crease: "lo" }));
  const rim = box(-163, -33, START + 166, 66, 1.5);
  out.push(K.slab(rim, 96, 4, { tone: "hi" }), `<path class="iso-hole" d="${k.planOutline(k.insetPlan(rim, 4.5), 100, P)}"/>`);
  // the far posts of the gate, the far legs, the belt itself, and the near frame with its rollers
  for (const x of LEGS) out.push(K.post(x, -14, 2.6, 0, TOP - 2 * R));
  out.push(post(HEAD.x + 5, -22), post(HEAD.x + 43, -22));
  const loop: Flat[] = Array.from({ length: 26 }, (_, i) => { const a = (Math.PI * (i % 13)) / 12 + (i < 13 ? 0 : Math.PI), x = i < 13 ? ENDS[1] : ENDS[0]; return [TOP - R + R * Math.cos(a), x + R * Math.sin(a)]; });
  out.push(S(G.prismOf(FLAT, loop, -HALF, HALF, P), { tone: "hi", crease: "lo" }));
  for (const x of LEGS) out.push(K.slab(box(x - 6, HALF - 2, 12, 9, 1.4), 0, 3), K.slab(box(x - 2.5, HALF, 5, 5, 0.8), 3, TOP - R - 5, { crease: "none" }), D([K.at([x - 4, HALF + 4, 3]), K.at([x + 4, HALF + 4, 3])], { size: 0.5 }));
  out.push(K.slab(box(ENDS[0], HALF, ENDS[1] - ENDS[0], 3, 0.6), TOP - R - 4.4, 8.8, { tone: "mid" }));
  // the plates that lead the boxes out of memory and into the chip
  out.push(K.slab(box(START, -13, 14, 26, 0.6), TOP - 1.4, 1.4, { bevel: 0 }), K.slab(box(CHIP - 13, -13, 13, 26, 0.6), TOP - 1.4, 1.4, { bevel: 0 }));
  return out.join("");
})();
const RAIL_Y = 44;
const RAIL = (() => {
  const rail = box(START - 6, RAIL_Y - 5, LONG + 12, 10, 1), t = k.topTicks(START, GATE, U / 2, 4, RAIL_Y + 5, 3, [-2, -3.6], P);
  return K.slab(rail, 0, 3) + L(k.planOutline(box(START, RAIL_Y - 3, LONG, 3, 1), 3, P), { tone: "lo" }) + L(t.minor) + L(t.major, { tone: "mid" })
    + [START - 10, GATE + 5].map((x) => K.slab(box(x, RAIL_Y - 6.5, 5, 13, 1), 0, 7) + K.screw(x + 2.5, RAIL_Y, 7, 1.3)).join("");
})();
const MARK = K.slab(box(-4.5, RAIL_Y - 6, 9, 12, 1), 3, 6, { tone: "hi", hue: "ochre" }) + K.post(0, RAIL_Y, 3, 9, 3, { tone: "hi", hue: "ochre" });

const NEAR = (() => {
  const out = [post(HEAD.x + 5, 22), post(HEAD.x + 43, 22), K.slab(HEAD, HZ, 30, { tone: "hi", bevel: 0.8 })], top = HZ + 30;
  out.push(L(k.planOutline(k.insetPlan(HEAD, 4), top, P), { tone: "faint" }), ...k.corners(HEAD, 7).map(([x, y]) => K.screw(x, y, top, 1.4)));
  out.push(L(K.pane("left", 25, HEAD.x + 6, HEAD.x + 42, HZ + 4, HZ + 26), { tone: "mid" }), `<path d="${K.pane("left", 25, HEAD.x + 8, HEAD.x + 40, HZ + 6, HZ + 24)}" class="iso-line" data-tone="lo" style="fill:var(--card)"/>`);
  out.push(L([8, 13, 18].map((z) => K.pane("right", HEAD.x + 48, -16, 16, HZ + z, HZ + z + 2)).join(""), { tone: "lo" }));
  // the chip: a case whose lid carries a field of small arithmetic units
  out.push(K.slab(k.insetPlan(CASE, -2.4), 0, 4), K.slab(CASE, 4, 62, { tone: "hi", bevel: 0.8, inner: L(k.sideSeam(CASE, 10, P, 4), { tone: "faint" }) }), L(k.planOutline(k.insetPlan(CASE, 4), 66, P), { tone: "faint" }), ...k.corners(CASE, 7).map(([x, y]) => K.screw(x, y, 66, 1.3)));
  for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) out.push(K.slab(box(CHIP + 9.6 + c * 8.6, -22 + r * 9.2, 6.4, 6.8, 0.8), 66, 2.4, { bevel: 0 }));
  out.push(L([18, 24, 30, 36].map((z) => K.pane("left", 32, CHIP + 10, CHIP + 42, z, z + 2.4)).join("") + [18, 24, 30, 36].map((z) => K.pane("right", CHIP + 52, -20, 20, z, z + 2.4)).join(""), { tone: "lo" }));
  return out.join("");
})();
const lamp = (lit: boolean) => K.post(GATE, 0, 5, HZ + 30, 2) + K.post(GATE, 0, 3.6, HZ + 32, 5, { tone: "hi", lit });
const LAMP = { on: lamp(true), off: lamp(false) };

/** One column of boxes with its left end at `e`, cut by the two walls it passes through. */
const column = (bits: Bits, e: number) => {
  const { pitch, rows } = layout(bits), air = pitch * 0.05, a = Math.max(START, e + air), b = Math.min(CHIP, e + pitch - air), d = U / rows;
  if (b - a < 0.3) return "";
  return Array.from({ length: rows }, (_, r) => K.slab(box(a, -U / 2 + r * d + d * 0.05, b - a, d * 0.9, 0.5), TOP, TALL, { tone: "hi", hue: "clay", bevel: 0 })).join("");
};
/** The columns that are never cut, built once and slid along. The two end columns are drawn afresh each frame. */
const spanOf = (bits: Bits) => { const { pitch } = layout(bits); return { first: Math.ceil((START - GATE) / pitch - 1e-9), last: Math.floor((CHIP - GATE) / pitch) - 2 }; };
const MIDDLE = Object.fromEntries(([16, 8, 4] as Bits[]).map((b) => { const { first, last } = spanOf(b), { pitch } = layout(b); return [b, Array.from({ length: last - first + 1 }, (_, i) => column(b, GATE + (first + i) * pitch)).join("")]; })) as Record<Bits, string>;
/** What waits in the hopper: the same boxes, in a heap one layer deep. */
const HEAP = Object.fromEntries(([16, 8, 4] as Bits[]).map((bits) => { const { pitch, rows } = layout(bits), d = U / rows, nx = Math.floor(66 / pitch), out: string[] = [];
  for (let r = 0; r < 2 * rows; r++) for (let c = 0; c < nx; c++) out.push(K.slab(box(-126.5 - (nx * pitch) / 2 + (c + 0.05) * pitch, -U + (r + 0.05) * d, pitch * 0.9, d * 0.9, 0.5), 100, TALL * 0.6, { tone: "hi", hue: "clay", bevel: 0 }));
  return [bits, out.join("")]; })) as Record<Bits, string>;
/** The moving parts of the belt: seams on its top, and spokes on the rollers. */
const moving = (s: number) => {
  const seams: string[] = [], step = U / 2, off = s % step;
  for (let x = ENDS[0] + off; x <= ENDS[1]; x += step) seams.push(k.segment([x, -HALF, TOP], [x, HALF, TOP], P));
  const rolls = [...ROLLS.map((x) => ({ x, r: 5 })), ...ENDS.map((x) => ({ x, r: 7 }))].sort((a, b) => a.x - b.x);
  return L(seams.join(""), { tone: "lo" }) + rolls.map(({ x, r }) => { const F = side(x, TOP - R); return S(G.disc(HALF + 3, HALF + 5, r, F, P), { tone: "hi" }) + L(G.spokesOf(F, HALF + 5, 0, r - 1, 3, P, { phase: s / r }), { tone: "lo", free: true }); }).join("");
};

export function WeightBelt() {
  const [bits, setBits] = useState<Bits>(16);
  const [go, setGo] = useState(0);
  const t = useClip(go, 4600), busy = t < 1;
  const at = go ? Math.min(1, t / 0.96) : 0, s = at * LONG, { pitch, rows } = layout(bits), { first, last } = spanOf(bits);
  const passed = Math.floor(s / pitch + 1e-6) * rows, bytes = Math.floor(at * RUN + 1e-6), off = busy ? s % pitch : 0;
  const run = (b: Bits) => { setBits(b); setGo(go + 1); };
  const chip = K.at([CASE.x + CASE.w, CASE.y, 68]);
  return (
    <Plate title="Same belt, smaller boxes, more weights"
      controls={([16, 8, 4] as Bits[]).map((b) => <Btn key={b} on={bits === b} disabled={busy} onClick={() => run(b)}>{b} bits</Btn>)}
      say={!go ? <>Each box is one weight. The belt never speeds up: on an H100 it brings <b>3.35 TB every second</b>. Pick a box size to run the belt, and watch the counter.</>
        : busy ? <>The belt carries <b>{RUN} bytes</b> past the counter in every run, always in the same time. This replay is about a trillion times slower than real life.</>
        : <><b>{bits} bits: {countOf(bits)} weights in {RUN} bytes.</b> {bits === 16 ? "" : `That is ${16 / bits} times as many as with 16 bits, in the same time. `}A 70-billion-weight model is now {num(gb(bits), 0)} GB, so reading it once for each word takes about <b>{num(ms(bits), 0)} ms</b>. {bits === 16 ? "Now try a smaller box." : `But a smaller box holds a less exact number: ${bits} bits can only tell ${2 ** bits} values apart.`}</>}>
      <Scene w={W} h={H} label={`A conveyor belt runs from a memory store to a chip, under a counting gate. Each box is a weight of ${bits} bits. ${bytes} bytes and ${passed} weights have passed the gate.`}>
        {(f) => <>
          <Art html={BACK} /><Art html={HEAP[bits]} />
          <Art html={moving(s)} />
          <Art html={column(bits, GATE + (first - 1) * pitch + off)} />
          <Art html={MIDDLE[bits]} transform={k.translateAlong(P, [off, 0, 0])} />
          <Art html={column(bits, GATE + (last + 1) * pitch + off) + column(bits, GATE + (last + 2) * pitch + off)} />
          <Art html={NEAR} />
          <Art html={k.faceTextSvg(k.sideMatrix([GATE, 25], HZ + 9.4, P, "left"), String(passed), { size: 16, tone: "hi", anchor: "middle" })} />
          <Art html={busy && (s / pitch) % 1 < 0.5 ? LAMP.on : LAMP.off} />
          <Art html={RAIL} /><Art html={MARK} transform={k.translateAlong(P, [START + s, 0, 0])} />
          <Name at={K.at([-126, -33, 109])} f={f} dy={-10}>Memory</Name>
          <Name at={K.at([GATE, -25, HZ + 37])} f={f} dy={-10} c="var(--clay)">{passed} weights</Name>
          <Name at={[Math.min(chip[0], W - 4), chip[1]]} f={f} dy={-10} a="end">Chip</Name>
          <Name at={K.at([-10, 56, -16])} f={f} dy={30} c="var(--ochre)">{bytes} bytes of belt</Name>
        </>}
      </Scene>
    </Plate>
  );
}
