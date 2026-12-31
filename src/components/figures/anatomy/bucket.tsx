"use client";
/** What one flip costs. A pump lifts water to a spout, the tank fills to that height, and every step of lifting ends as one cube of heat. */
import { useState } from "react";
import { Btn, num, Plate, Range, useEase } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, G, k, kit, L, S } from "@/components/iso/parts";

/* The model. Water in the tank is C x h. The supply lifts every block to the full height V, so one fill costs C x V x V.
   Heat while emptying from V to h: C (V² - h²) / 2. Heat while filling to h from a spout at V: C (V h - h² / 2). */
const drained = (c: number, v: number, h: number) => (c * (v * v - h * h)) / 2;
const filled = (c: number, v: number, h: number) => c * (v * h - (h * h) / 2);
const msOf = (c: number, v: number) => 1500 + 300 * v + 700 * c * v;

const W = 640, H = 372, U = 24, Z0 = 13, TOP = 3;
const BENCH = box(-178, -48, 356, 100, 8);
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-150, 0, 112], [-104, -20, 112], [160, -26, 98]], W, H, { pad: 12, headroom: 20, azimuth: 60 });
const K = kit(P);
const TOWER = box(-122, -22, 38, 44, 2), TX = TOWER.x + TOWER.w, TANK_W = 34, DEEP = 17;
const RACK = box(22, -26, 146, 48, 3), CUBE = 21.6;
const cell = (c: number, i: number) => RACK.x + 1.5 + c * 73 + i * (CUBE + 1.2);
const PUMP = { x: -149, y: 0, r: 13, z: 20, h: 40 };

const BACK = (() => {
  const out = [K.bench(BENCH, { ruler: true })], base = box(-168, -20, 38, 40, 2.5);
  // the supply: a box of water with a window, and the barrel of the pump on its lid
  out.push(K.slab(base, 0, 17, { tone: "hi", bevel: 0.8 }), `<path d="${K.pane("left", 20, -162, -136, 4, 13)}" class="iso-line" data-tone="mid" style="fill:color-mix(in srgb,var(--ink-blue) 62%,var(--card))"/>`);
  out.push(...k.corners(base, 4).map(([x, y]) => K.screw(x, y, 17, 1.3)), K.post(PUMP.x, PUMP.y, PUMP.r + 2.6, 17, 3));
  // pipe from the pump to the tower
  out.push(S(G.disc(-138, TOWER.x, 3.4, G.frameOf([0, 0, 24], [1, 0, 0], [0, 1, 0], [0, 0, 1]), P), { tone: "mid" }));
  return out.join("");
})();
const barrel = (top: boolean) => top
  ? K.post(PUMP.x, PUMP.y, PUMP.r + 1.6, PUMP.z + PUMP.h, 3.4, { tone: "hi" }) + L(k.ring(PUMP.x, PUMP.y, 4, PUMP.z + PUMP.h + 3.4, P, 20), { tone: "mid" })
  : K.post(PUMP.x, PUMP.y, PUMP.r, PUMP.z, PUMP.h, { tone: "hi", crease: "none" }) + L([30, 50].map((z) => k.sideArc(PUMP.x, PUMP.y, PUMP.r, z, P)).join(""), { tone: "faint" });
const BARREL = barrel(false) + barrel(true);
/** Rod and T-handle. `up` is 1 at the top of the stroke. */
const handle = (up: number) => {
  const z = PUMP.z + PUMP.h + 3.4, h = 6 + 18 * up;
  return K.post(PUMP.x, 0, 2.4, z, h, { crease: "none" }) + S(G.disc(-15, 15, 3.4, G.frameOf([PUMP.x, 0, z + h + 2.6], [0, 1, 0], [1, 0, 0], [0, 0, -1]), P, { bevel: 0.5 }), { tone: "hi" });
};

/* The tower carries the water up to the spout. Its front shows the height scale and a sight glass. */
const SLOT = [-97, -89] as const;
const TOWER_ART = (() => {
  const out = [K.slab(k.insetPlan(TOWER, -2), 0, 5), K.slab(TOWER, 5, 86, { tone: "hi", bevel: 0.8 })];
  out.push(L(k.planOutline(k.insetPlan(TOWER, 3), 91, P), { tone: "faint" }), ...k.corners(TOWER, 5).map(([x, y]) => K.screw(x, y, 91, 1.3)));
  out.push(K.knurled(TOWER.x + 19, 0, 9, 91, 6, 28));
  for (const v of [1, 2, 3]) {
    out.push(L(k.segment([SLOT[0] - 5, 22, Z0 + v * U], [SLOT[0], 22, Z0 + v * U], P), { tone: "hi" }));
    out.push(k.faceTextSvg(k.sideMatrix([-110, 22], Z0 + v * U - 5, P, "left"), String(v), { size: 14, tone: "hi", anchor: "middle" }));
  }
  out.push(`<path class="iso-hole" d="${K.pane("left", 22, SLOT[0], SLOT[1], Z0, 88)}"/>`);
  // the slot the spout rides in
  out.push(`<path class="iso-hole" d="${K.pane("right", TX, -4, 4, Z0 + 12, 88)}"/>`);
  return out.join("");
})();
const slug = (z0: number, z1: number) => `<path d="${K.pane("left", 22, SLOT[0], SLOT[1], z0, z1)}" style="fill:var(--ink-blue);opacity:.85"/>`;
const spout = K.slab(box(TX, -8, 3, 16, 1), -4, 13, { tone: "hi", bevel: 0 }) + K.slab(box(TX + 3, -5, 12, 10, 1.4), 0, 6, { tone: "hi", bevel: 0.3 });

/* The tank: a fixed base, a glass front, and an end wall that slides to set the width. */
const END = TX + 2 * TANK_W + 6, FULL = Z0 + 3 * U + TOP;
const glass = (d: string, o = 10) => `<path d="${d}" class="iso-line" data-tone="mid" style="fill:color-mix(in srgb,var(--card-strong) ${o}%,transparent)"/>`;
const TANK_BACK = (() => {
  const base = box(TX, -22, END - TX, 44, 2), out: string[] = [];
  out.push(K.slab(base, 0, Z0, { tone: "mid", bevel: 0.6 }), L([5].map((z) => k.sideSeam(base, z, P, 4)).join(""), { tone: "faint" }));
  out.push(glass(K.pane("left", -DEEP, TX, END, Z0, FULL), 40));
  return out.join("");
})();
const pipe = (wet: boolean) => { const F = G.frameOf([0, 4, 6.8], [1, 0, 0], [0, 1, 0], [0, 0, 1]); return S(G.disc(END, END + 3, 6, F, P), { tone: "mid" }) + S(G.disc(END + 3, RACK.x, 4.2, F, P), wet ? { tone: "hi", hue: "blue" } : { tone: "hi" }); };
const PIPE = { wet: pipe(true), dry: pipe(false) };
const TANK_FRONT = glass(K.pane("left", DEEP, TX, END, Z0, FULL)) + L([1, 2, 3].map((v) => k.segment([TX, DEEP, Z0 + v * U], [END, DEEP, Z0 + v * U], P)).join(""), { tone: "faint" })
  + K.slab(box(TX, DEEP, END - TX, 3, 0.8), Z0, 3, { bevel: 0 });
const WALL = K.slab(box(0, -DEEP, 3, 2 * DEEP, 0.6), Z0, FULL - Z0 + 2, { tone: "hi", bevel: 0 }) + K.slab(box(-2, -5, 7, 10, 1), FULL + 2, 4, { tone: "hi" }) + K.post(1.5, 0, 3, FULL + 6, 4);
const TAP = [-14].map(() => { const x = END - 18, F = G.frameOf([x, 22, 7], [0, 1, 0], [1, 0, 0], [0, 0, -1]); return S(G.disc(0, 4, 2.6, F, P), { tone: "mid" }); }).join("");
const tapWheel = (turn: number) => { const F = G.frameOf([END - 18, 22, 7], [0, 1, 0], [1, 0, 0], [0, 0, -1]); return S(G.disc(4, 7, 6.4, F, P, { bevel: 0.5 }), { tone: "hi" }) + L(G.spokesOf(F, 7, 0, 5, 3, P, { phase: turn }), { tone: "mid", free: true }); };
/** Water in the tank, marked off in blocks: one unit wide and one step high. */
const water = (w: number, h: number) => {
  const p = box(TX, -DEEP + 1, w, 2 * DEEP - 2, 0.3), y = DEEP - 1, seams = [1, 2].filter((v) => v < h - 0.02).map((v) => k.sideSeam(p, Z0 + v * U, P, 4));
  if (w > TANK_W + 4) seams.push(k.segment([TX + TANK_W, y, Z0], [TX + TANK_W, y, Z0 + h * U], P));
  return K.slab(p, Z0, h * U, { tone: "hi", hue: "blue", bevel: 0, inner: L(seams.join(""), { tone: "faint" }) });
};

/* The heat counter: a warm plate with vents, and a board with room for two squares of 3 by 3 cubes. */
const RACK_ART = (() => {
  const out = [K.slab(RACK, 0, Z0, { tone: "hi", bevel: 0.8 })], board = box(RACK.x + 1, -26, RACK.w - 2, 5, 1.5);
  out.push(K.slab(board, Z0, 3 * U + 6, { tone: "hi" }));
  for (const c of [0, 1]) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) out.push(L(K.pane("left", -21, cell(c, i) + 1, cell(c, i) + CUBE - 1, Z0 + j * U + 1, Z0 + j * U + CUBE - 1), { tone: "lo" }));
  for (const c of [0, 1]) out.push(L(k.planOutline(box(cell(c, 0) - 0.6, -19.5, 3 * CUBE + 3.6, CUBE + 1, 1), Z0, P), { tone: "faint" }));
  return out.join("");
})();
const vents = (hot: boolean) => Array.from({ length: 12 }, (_, i) => `<path class="iso-hole" d="${K.pane("left", 22, RACK.x + 10 + i * 11, RACK.x + 15 + i * 11, 3.4, 9.6)}"${hot ? ' style="fill:var(--ochre)"' : ""}/>`).join("");
const VENTS = { on: vents(true), off: vents(false) };
const CUBES = [0, 1].map((c) => [0, 1, 2].map((i) => [0, 1, 2].map((j) => K.slab(box(cell(c, i), -19, CUBE, CUBE, 1), Z0 + j * U, CUBE, { tone: "hi", hue: "ochre", bevel: 0 }))));

const many = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
export function ChargeBucket() {
  const [v, setV] = useState(2), [c, setC] = useState(1), [go, setGo] = useState(0);
  const ms = msOf(c, v), t = useClip(go, ms), busy = t < 1;
  const [sv, sc] = useEase([v, c], 500);
  // one clip: open the tap and empty the tank, then one pump stroke for every block of water
  const DRAIN = (900 + 300 * v) / ms, FILL = 1 - 200 / ms, out = stage(t, 0.04, DRAIN), n = c * v;
  const p = Math.max(0, Math.min(1, (t - DRAIN - 0.02) / (FILL - DRAIN - 0.02))) * n, s = Math.min(n - 1, Math.floor(p)), q = p - s;
  const filling = busy && p > 0 && p < n, level = !busy ? sv : p > 0 ? (s + stage(q, 0.5, 1)) / c : v * (1 - out);
  const heat = !busy ? c * v * v : p > 0 ? drained(c, v, 0) + filled(c, v, level) : drained(c, v, level);
  const cubes = Math.floor(heat + 1e-6), draining = busy && p === 0 && out > 0 && out < 1;
  const spoutZ = Z0 + sv * U + 1, width = sc * TANK_W, lift = stage(q, 0, 0.5), up = filling ? (q < 0.5 ? 1 - lift : stage(q, 0.5, 1)) : 1;
  return (
    <Plate title="Twice the height costs four times the energy"
      controls={<><Btn main disabled={busy} onClick={() => setGo(go + 1)}>Flip once</Btn>
        <Range label="Height (voltage)" value={v} min={1} max={3} onChange={(x) => { if (!busy) setV(x); }} />
        <Range label="Width (capacitance)" value={c} min={1} max={2} onChange={(x) => { if (!busy) setC(x); }} /></>}
      say={busy ? (p === 0 ? <><b>Emptying.</b> The water runs out and is never used again. The energy that lifted it leaves as heat.</> : <><b>Filling.</b> The pump lifts each block all the way to the spout, at height {v}, before it falls into the tank.</>)
        : <><b>One flip lifts {many(n, "block")} of water by {many(v, "step")}{n > 1 ? " each" : ""}. That costs {many(n * v, "cube")} of energy.</b>{" "}
          {v === 1 ? "Try twice the height." : `At height 1 it would be ${many(c, "cube")}. ${v === 2 ? "Twice" : "Three times"} the height is ${v === 2 ? "twice" : "three times"} the water, pushed up ${v === 2 ? "twice" : "three times"} as far, so ${v * v} times the energy.`}{" "}
          All of it ends as heat. {c === 2 ? "Twice the width only doubles the cost." : ""} The sizes are drawn for the idea.</>}>
      <Scene w={W} h={H} label={`A pump, a glass tank and a heat counter. The tank is ${c} wide and the spout is at height ${v}. The water stands at ${num(level, 1)}. The counter holds ${many(cubes, "cube")} of heat.`}>
        {(f) => <>
          <Art html={BACK} /><Art html={BARREL} /><Art html={handle(up)} />
          <Art html={TOWER_ART} />
          {filling && q < 0.95 && <Art html={slug(Z0 + lift * (v * U - 10) + 12 * stage(q, 0.5, 0.95), Z0 + 14 + lift * (v * U - 10))} />}
          <Art html={TANK_BACK} /><Art html={draining ? PIPE.wet : PIPE.dry} />
          {level > 0.01 && <Art html={water(width, level)} />}
          {filling && q > 0.5 && q < 0.97 && spoutZ - Z0 - level * U > 1.5 && <Art html={K.post(TX + 11, 0, 3, Z0 + level * U, spoutZ - Z0 - level * U, { tone: "hi", hue: "blue", crease: "none" })} />}
          <Art html={spout} transform={k.translateAlong(P, [0, 0, spoutZ])} />
          <Art html={WALL} transform={k.translateAlong(P, [TX + width, 0, 0])} />
          <Art html={TANK_FRONT} /><Art html={TAP} /><Art html={tapWheel(busy ? 2.2 * (stage(t, 0, 0.06) - stage(t, DRAIN, DRAIN + 0.06)) : 0)} />
          <Art html={RACK_ART} /><Art html={busy && heat > 0 ? VENTS.on : VENTS.off} />
          {CUBES.map((a, ci) => ci < c && a.map((col, i) => col.map((art, j) => i < v && j < v && ci * v * v + j * v + i < cubes ? <Art key={`${ci}${i}${j}`} html={art} /> : null))) }
          <Name at={K.at([PUMP.x, 0, 104])} f={f} dy={-6}>Pump</Name>
          <Name at={K.at([TX + 37, -DEEP, FULL])} f={f} dy={-10} a="start" c="var(--ink-blue)">Charge</Name>
          <Name at={K.at([RACK.x + 98, -26, 98])} f={f} dy={-24} c="var(--ochre)">{f > 1.3 ? `Heat: ${cubes}` : `Heat: ${many(cubes, "cube")}`}</Name>
        </>}
      </Scene>
    </Plate>
  );
}
