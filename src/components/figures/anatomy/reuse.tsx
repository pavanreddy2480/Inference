"use client";
/** One fetch from memory is a big block of energy. Wires slice it into equal parts, one for each use, and one part is set beside the math. */
import { useState } from "react";
import { Btn, num, Plate, Range } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, k, kit, L } from "@/components/iso/parts";

/* The chapter's rough 45 nm model: 1,300 pJ for 64 bits from DRAM, 1.5 pJ for one FP16 multiply-add. */
const MATH = 1.5, SIDE = 64;
const fetchOf = (bits: number) => (1300 / 64) * bits;
const VOLUME = SIDE ** 3 / fetchOf(16); // every solid is drawn with this much volume for each picojoule
const CUBE = Math.cbrt(MATH * VOLUME);
/** Parts along x, y and z after `lg` halvings, always across the longest side. */
const cutsOf = (bits: number, lg: number) => {
  const size = [SIDE, SIDE, (SIDE * bits) / 16], n = [1, 1, 1];
  for (let i = 0; i < lg; i++) { const a = size.indexOf(Math.max(...size)); size[a] /= 2; n[a] *= 2; }
  return { size, n };
};

const W = 640, H = 396;
const BENCH = box(-170, -58, 340, 116, 8);
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-150, -40, 106], [126, -20, 116]], W, H, { pad: 12, headroom: 20, azimuth: 60 });
const K = kit(P);
const Z = 9, X0 = -146, X1 = X0 + SIDE, Y1 = SIDE / 2, POSTS = [X0 - 7, X1 + 7], PY = Y1 + 7, LIFT = 84, LOW = 3;
const REST = 34, PLAT = box(-38, -38, 98, 76, 3), TRAVEL = REST - X1; // where the near right corner of the part comes to rest
const MATH_X = REST + 6, TUBE = box(114, -9, 18, 18, 1), TZ = 12, FULL = 96;

/** A block standing in the cutter's grid, with the cuts that show on its three visible faces. */
function brick(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, size: number[], lines = true) {
  if (x1 - x0 < 0.01 || y1 - y0 < 0.01 || z1 - z0 < 0.01) return "";
  const inside = (from: number, step: number, a: number, b: number) => Array.from({ length: Math.round(SIDE / step) + 1 }, (_, i) => from + i * step).filter((v) => v > a + 0.01 && v < b - 0.01);
  const xs = inside(X0, size[0], x0, x1), ys = inside(-Y1, size[1], y0, y1), zs = inside(Z, size[2], z0, z1), cut: string[] = [];
  for (const x of xs) cut.push(k.pathOf([K.at([x, y0, z1]), K.at([x, y1, z1]), K.at([x, y1, z0])]));
  for (const y of ys) cut.push(k.pathOf([K.at([x0, y, z1]), K.at([x1, y, z1]), K.at([x1, y, z0])]));
  for (const z of zs) cut.push(k.pathOf([K.at([x0, y1, z]), K.at([x1, y1, z]), K.at([x1, y0, z])]));
  return K.slab(box(x0, y0, x1 - x0, y1 - y0, 0.01), z0, z1 - z0, { tone: "hi", hue: "ochre", bevel: 0, inner: lines && cut.length ? L(cut.join(""), { tone: "hi" }) : "" });
}
/** The block without the part that was taken from its near top corner. */
const restOf = (bits: number, lg: number) => {
  const { size: [w, d, h] } = cutsOf(bits, lg), top = Z + (SIDE * bits) / 16, s = [w, d, h];
  return brick(X0, X1, -Y1, Y1 - d, Z, top, s) + brick(X0, X1 - w, Y1 - d, Y1, Z, top, s) + brick(X1 - w, X1, Y1 - d, Y1, Z, top - h, s);
};
const part = (bits: number, lg: number, dx: number, down: number) => {
  const { size: [w, d, h] } = cutsOf(bits, lg), z = Z + ((SIDE * bits) / 16 - h) * (1 - down);
  return K.slab(box(X1 - w + dx, Y1 - d, w, d, 0.01), z, h, { tone: "hi", hue: "ochre", bevel: 0 });
};

const BACK = (() => {
  const out = [K.bench(BENCH, { ruler: true })];
  const bed = box(X0 - 14, -Y1 - 14, SIDE + 28, SIDE + 28, 4);
  out.push(K.slab(k.insetPlan(bed, 3), 0, 2.4, { tone: "lo" }), K.slab(bed, 2.4, Z - 2.4, { tone: "hi", bevel: 0.8 }), L(k.planOutline(box(X0 - 2, -Y1 - 2, SIDE + 4, SIDE + 4, 1), Z, P), { tone: "faint" }));
  out.push(D(k.dotGrid(X0 + 8, -Y1 + 8, 7, 7, 8, Z, P), { size: 0.5, tone: "lo" }));
  // the bridge the part slides over, and the platform for one use
  out.push(K.slab(box(X1 + 14, 4, PLAT.x - X1 - 14, 30, 1), 0, Z - 1));
  for (const [x, y] of K.depth(k.corners(PLAT, 12))) out.push(K.post(x, y, 6, 0, 1.6), K.post(x, y, 4, 1.6, 2.4));
  out.push(K.slab(PLAT, 4, Z - 4, { tone: "hi", bevel: 0.8 }), L(k.planOutline(k.insetPlan(PLAT, 3), Z, P), { tone: "faint" }), ...k.corners(PLAT, 6).map(([x, y]) => K.screw(x, y, Z, 1.3)));
  // the far posts of the cutter
  for (const x of POSTS) out.push(K.post(x, -PY, 4.6, Z, 3), K.post(x, -PY, 2.2, Z + 3, 92, { crease: "none" }), K.post(x, -PY, 3.6, Z + 95, 2.4));
  return out.join("");
})();
const NEAR_POSTS = POSTS.map((x) => K.post(x, PY, 4.6, Z, 3) + K.post(x, PY, 2.2, Z + 3, 92, { crease: "none" }) + K.post(x, PY, 3.6, Z + 95, 2.4)).join("");
/** The cutter's frame, in two halves around the block. Built at height 0. */
const bar = (x: number, y: number, w: number, d: number) => K.slab(box(x, y, w, d, 1), 0, 6, { tone: "hi" });
const collar = (x: number, y: number) => K.post(x, y, 5, -1.5, 9);
const FRAME_BACK = collar(POSTS[0], -PY) + bar(POSTS[0], -PY - 2.5, SIDE + 14, 5) + bar(POSTS[0] - 2.5, -PY, 5, 2 * PY);
const FRAME_NEAR = collar(POSTS[1], -PY) + bar(POSTS[1] - 2.5, -PY, 5, 2 * PY) + collar(POSTS[0], PY) + bar(POSTS[0], PY - 2.5, SIDE + 14, 5) + collar(POSTS[1], PY)
  + K.slab(box((X0 + X1) / 2 - 13, PY + 2.5, 26, 4, 1), 1.6, 3) + K.slab(box((X0 + X1) / 2 - 15, PY + 6.5, 30, 6, 2), 0.4, 5.4, { tone: "hi" });
const wires = (n: number[]) => {
  const list = [...Array.from({ length: n[0] - 1 }, (_, i) => { const x = X0 + ((i + 1) * SIDE) / n[0]; return k.segment([x, -PY + 2.5, 3], [x, PY - 2.5, 3], P); }), ...Array.from({ length: n[1] - 1 }, (_, i) => { const y = -Y1 + ((i + 1) * SIDE) / n[1]; return k.segment([POSTS[0] + 2.5, y, 3], [POSTS[1] - 2.5, y, 3], P); })];
  return L(list.join(""), { tone: "mid" });
};
const MATH_CUBE = L(k.planOutline(box(MATH_X - 2.4, Y1 - CUBE - 2.4, CUBE + 4.8, CUBE + 4.8, 1), Z, P), { tone: "mid" }) + K.slab(box(MATH_X, Y1 - CUBE, CUBE, CUBE, 0.01), Z, CUBE, { tone: "hi", hue: "clay", bevel: 0 });

/** The gauge: a column that is always full. Clay is the math's share of the energy, ochre is the share spent on moving data. */
const GAUGE = (() => {
  const b = box(96, -24, 50, 46, 3), back = box(100, -19, 44, 6, 1), out = [K.slab(b, 0, TZ - 3), ...k.corners(b, 5).map(([x, y]) => K.screw(x, y, TZ - 3, 1.4)), K.slab(back, TZ - 3, FULL + 13, { tone: "hi" })];
  const tick = (z: number, long: number) => k.segment([100, -13, z], [100 + long, -13, z], P);
  out.push(L(Array.from({ length: 19 }, (_, i) => tick(TZ + ((i + 1) * FULL) / 20, 4)).join("")), L([0, 1, 2, 3, 4].map((i) => tick(TZ + (i * FULL) / 4, 9)).join(""), { tone: "hi" }));
  return out.concat(K.slab(k.insetPlan(TUBE, -3), TZ - 3, 3)).join("");
})();
const CAP = K.slab(k.insetPlan(TUBE, -2), TZ + FULL, 4, { tone: "hi" }) + K.post(123, 0, 3, TZ + FULL + 4, 4);
const column = (share: number) => K.slab(TUBE, TZ, FULL * (1 - share), { tone: "hi", hue: "clay", bevel: 0 }) + K.slab(TUBE, TZ + FULL * (1 - share), FULL * share, { tone: "hi", hue: "ochre", bevel: 0 });

const pj = (v: number) => (v < 1 ? num(v, 2) : num(v, 1).replace(".0", "")), count = (n: number) => n.toLocaleString("en-US");
export function OneFetchManyUses() {
  const [bits, setBits] = useState(16);
  const [lg, setLg] = useState(0);
  const [go, setGo] = useState(0);
  const uses = 2 ** lg, fetch = fetchOf(bits), each = fetch / uses, share = each / (each + MATH);
  const [from, setFrom] = useState(share);
  const t = useClip(go, 2400), busy = t < 1;
  const shown = from + (share - from) * stage(t, 0.84, 1);
  const set = (b: number, l: number) => { if (b === bits && l === lg) return; setFrom(shown); setBits(b); setLg(l); setGo(go + 1); };
  const { size, n } = cutsOf(bits, lg), top = Z + (SIDE * bits) / 16;
  const drop = lg ? stage(t, 0.02, 0.32) - stage(t, 0.34, 0.54) : 0, z = LIFT + LOW - (LIFT - Z) * drop, cut = !lg || t > 0.32;
  const slide = stage(t, lg ? 0.52 : 0.1, 0.8), down = stage(t, 0.78, 0.88);
  const percent = (v: number) => num(v * 100, v > 0.99 ? 1 : 0), pct = percent(share);
  const landed = K.at([REST - size[0] / 2, Y1 - size[1], Z + size[2]]);
  return (
    <Plate title="Many uses share one costly fetch"
      controls={<><Range label="Uses of one fetch" value={lg} min={0} max={10} onChange={(v) => set(bits, v)} show={count(uses)} />
        {[16, 8, 4].map((b) => <Btn key={b} on={bits === b} onClick={() => set(b, lg)}>{b} bits</Btn>)}</>}
      say={busy ? <>The ochre block is the energy of one fetch from DRAM: {pj(fetch)} pJ for a {bits}-bit weight. {lg ? <>The wires cut it into <b>{count(uses)} equal parts</b>, one for each use.</> : <>With one use, nobody shares it.</>}</>
        : <><b>{lg ? `Used ${count(uses)} times` : "Used once, then thrown away"}:</b> each multiply-add pays {pj(each)} pJ for the fetch and {MATH} pJ for the math, <b>{pj(each + MATH)} pJ</b> in all. Moving data is <b>{pct}%</b> of it. {lg === 0 ? "Slide to use the same weight again while it is nearby." : lg === 10 && each < MATH ? "Now the math costs more than the trip." : ""} Blocks are true to scale. The numbers are rough, for an older 45 nm chip.</>}>
      <Scene w={W} h={H} label={`A wire cutter over a block that stands for one fetch, ${pj(fetch)} picojoules, cut into ${count(uses)} parts. One part, ${pj(each)} picojoules, stands beside a small cube for the math, ${MATH} picojoules. A column shows that moving data is ${pct}% of the energy of each use.`}>
        {(f) => <>
          <Art html={BACK} />
          <Art html={FRAME_BACK} transform={k.translateAlong(P, [0, 0, z])} />
          <Art html={cut ? restOf(bits, lg) : brick(X0, X1, -Y1, Y1, Z, top, [SIDE, SIDE, SIDE])} />
          {cut && slide < 0.45 && <Art html={part(bits, lg, TRAVEL * slide, down)} />}
          {(z > top || !lg) && <Art html={wires(n)} transform={k.translateAlong(P, [0, 0, z])} />}
          <Art html={FRAME_NEAR} transform={k.translateAlong(P, [0, 0, z])} /><Art html={NEAR_POSTS} />
          <Art html={GAUGE} />
          {cut && slide >= 0.45 && <Art html={part(bits, lg, TRAVEL * slide, down)} />}
          <Art html={MATH_CUBE} />
          <Art html={column(shown) + CAP} />
          <Name at={[K.at([-114, -PY, 0])[0], K.at([POSTS[0], -PY, 107])[1]]} f={f} dy={-8}>One fetch: {pj(fetch)} pJ</Name>
          {!busy && lg > 0 && <Name at={landed} f={f} dy={-12} c="var(--ochre)">{pj(each)} pJ</Name>}
          <Name at={K.at([MATH_X + 6, 58, -16])} f={f} dy={30} c="var(--clay)">Math: {MATH} pJ</Name>
          <Name at={[W - 4, K.at([100, -19, 122])[1]]} f={f} dy={f > 1.5 ? -28 : -12} a="end">Moving data {percent(shown)}%</Name>
        </>}
      </Scene>
    </Plate>
  );
}
