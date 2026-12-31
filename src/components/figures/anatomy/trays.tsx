"use client";
/** Tensors as egg packing: one egg, a row, a tray, a stack of trays, a pallet of stacks. An arm builds each from copies of the one before. */
import { useState } from "react";
import { Btn, fmt, Plate } from "@/components/kit";
import { Art, Name, Scene, useClip } from "@/components/iso/scene";
import { box, k, kit, L, type Hue } from "@/components/iso/parts";
import type { Plane, Point3 } from "@/components/iso/iso-kit";

/* The shapes are real. The drawing keeps `drawn` copies of the size before it. */
const RANKS = [
  { name: "Scalar", thing: "one egg", shape: [], drawn: 1, ex: "a temperature or a loss value", note: "Nothing is shrunk here." },
  { name: "Vector", thing: "a row of eggs", shape: [4096], drawn: 4, ex: "one token's embedding in Llama 3 8B", note: "Drawing shrunk to 4 eggs; the shape is real." },
  { name: "Matrix", thing: "an egg tray", shape: [28, 28], drawn: 4, ex: "a small grayscale image, or a weight matrix", note: "Drawing shrunk to 4 rows of 4; the shape is real." },
  { name: "3D tensor", thing: "a stack of trays", shape: [3, 224, 224], drawn: 3, ex: "a colour photo with a red, a green and a blue layer", note: "All 3 trays are drawn, each shrunk to 4 × 4. The shape is real." },
  { name: "4D tensor", thing: "a pallet of stacks", shape: [32, 3, 224, 224], drawn: 4, ex: "a batch of 32 colour photos", note: "Drawing shrunk to 4 of the 32 stacks; the shape is real." },
];
const count = (r: number) => RANKS[r].shape.reduce((a, b) => a * b, 1), shapeOf = (r: number) => (r ? `[${RANKS[r].shape.join(", ")}]` : "[ ]");

const W = 640, H = 388;
const BENCH = box(-166, -66, 332, 136, 8);
const BASE: Plane = [37, -54], ARM_Z = 92;
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [BASE[0], BASE[1], ARM_Z + 16], [-146, -36, ARM_Z + 4]], W, H, { pad: 9, headroom: 6, azimuth: 57 });
const K = kit(P);
const E = 10.5, TRAY = 4 * E + 3, LAYER = 11, CUP = 4; // egg spacing, tray side, height of one tray in a stack, and how deep an egg's cup is
const LAYERS: Hue[] = ["blue", "sage", "clay"];

/** An egg standing in its cup: an outline, a shaded side and a small shine. */
const EGG = { r: 4.5, up: 6.6 };
function egg(x: number, y: number, z: number, hue?: Hue) {
  const [cx, cy] = K.at([x, y, z + 4.6]), w = EGG.r * P.scale * Math.SQRT2 * 0.72, h = w * 1.2, n = (v: number) => v.toFixed(1);
  const body = `M${n(cx - w)} ${n(cy + h * 0.18)}C${n(cx - w)} ${n(cy - h * 0.5)} ${n(cx - w * 0.52)} ${n(cy - h)} ${n(cx)} ${n(cy - h)}S${n(cx + w)} ${n(cy - h * 0.5)} ${n(cx + w)} ${n(cy + h * 0.18)}S${n(cx + w * 0.6)} ${n(cy + h * 0.86)} ${n(cx)} ${n(cy + h * 0.86)}S${n(cx - w)} ${n(cy + h * 0.7)} ${n(cx - w)} ${n(cy + h * 0.18)}Z`;
  const shade = `M${n(cx + w * 0.42)} ${n(cy - h * 0.72)}C${n(cx + w * 0.8)} ${n(cy - h * 0.4)} ${n(cx + w)} ${n(cy - h * 0.1)} ${n(cx + w)} ${n(cy + h * 0.18)}S${n(cx + w * 0.6)} ${n(cy + h * 0.86)} ${n(cx)} ${n(cy + h * 0.86)}C${n(cx + w * 0.7)} ${n(cy + h * 0.5)} ${n(cx + w * 0.72)} ${n(cy - h * 0.2)} ${n(cx + w * 0.42)} ${n(cy - h * 0.72)}Z`;
  return `<g class="iso-solid${hue ? ` hue-${hue}` : ""}"><path d="${body}" style="fill:var(--anatomy-top);stroke:var(--anatomy-hi);stroke-width:.85"/><path d="${shade}" style="fill:var(--anatomy-shade-2)"/></g>`;
}
/** Things are built from their own corner at height 0. A row runs along y, so rows sit side by side to fill a tray. */
const cupStrip = (x: number, hue?: Hue) => K.slab(box(x + 0.6, 0, E - 1.2, TRAY, 1.2), 0, CUP, { tone: "hi", hue, bevel: 0 }) + L([0, 1, 2, 3].map((i) => k.ring(x + E / 2, 1.5 + E * (i + 0.5), 4, CUP, P, 20)).join(""), { tone: "lo" });
const rowAt = (x: number, hue?: Hue) => cupStrip(x, hue) + [0, 1, 2, 3].map((i) => egg(x + E / 2, 1.5 + E * (i + 0.5), CUP - 1.6, hue)).join("");
const trayArt = (hue?: Hue, covered = false) => K.slab(box(0, 0, TRAY, TRAY, 2), 0, CUP, { tone: "hi", bevel: 0 }) + L(Array.from({ length: 16 }, (_, i) => k.ring(1.5 + E * (Math.floor(i / 4) + 0.5), 1.5 + E * ((i % 4) + 0.5), 4, CUP, P, 20)).join(""), { tone: "lo" })
  + Array.from({ length: 16 }, (_, i) => [Math.floor(i / 4), i % 4]).filter(([a, b]) => !covered || a === 3 || b === 3).map(([a, b]) => egg(1.5 + E * (a + 0.5), 1.5 + E * (b + 0.5), CUP - 1.6, hue)).join("");
const lift = (html: string, by: Point3) => `<g transform="${k.translateAlong(P, by)}">${html}</g>`;
const stackArt = LAYERS.map((h, i) => lift(trayArt(h, i < 2), [0, 0, i * LAYER])).join("");

/* the five places on the bench: corner, height, and where each copy lands */
const SPOT: Point3[] = [[-150, -22, 8], [-122, -40, 5], [-90, -40, 5], [-24, -40, 5], [56, -27, 10]];
const GAP = 4, THING = [egg(E / 2, E / 2, 0), rowAt(0), trayArt(), stackArt];
/** Copy `j` of the thing one size down, as it looks when it belongs to thing `r`. */
const partOf = (r: number, j: number) => (r === 3 ? trayArt(LAYERS[j]) : r === 2 ? rowAt(1.5) : r === 1 ? egg(E / 2, E / 2, CUP - 1.6) : THING[r - 1]);
const PARTS = [1, 2, 3, 4].map((r) => Array.from({ length: RANKS[r].drawn }, (_, j) => partOf(r, j)));
const COVERED = LAYERS.map((h) => trayArt(h, true));
const land = (r: number, j: number): Point3 => { const [x, y, z] = SPOT[r]; return r === 1 ? [x, y + 1.5 + j * E, z] : r === 2 ? [x + j * E, y, z] : r === 3 ? [x, y, z + j * LAYER] : [x + Math.floor(j / 2) * (TRAY + GAP), y + (j % 2) * (TRAY + GAP), z]; };
const SIZE: Point3[] = [[E, E, 10], [E, TRAY, 12.4], [TRAY, TRAY, 12.4], [TRAY, TRAY, 12.4 + 2 * LAYER]];

const EMPTY = [
  "",
  lift(cupStrip(0), SPOT[1]),
  lift(K.slab(box(0, 0, TRAY, TRAY, 2), 0, 1.2, { bevel: 0 }) + L(k.planOutline(box(3, 3, TRAY - 6, TRAY - 6, 1), 1.2, P), { tone: "faint" }), [SPOT[2][0], SPOT[2][1], SPOT[2][2] - 1.2]),
  "", "",
];
const pad = (r: number, on: boolean) => {
  const [x, y, z] = SPOT[r];
  if (r === 0) return K.post(x + E / 2, y + E / 2, 9, 0, 2.6, { lit: on }) + K.post(x + E / 2, y + E / 2, 2.6, 2.6, 2.4) + K.post(x + E / 2, y + E / 2, 5.6, 5, 3, { tone: "hi" });
  if (r === 4) { // a wooden pallet: three runners, then boards across
    const side = 2 * TRAY + GAP + 4, out = [0, 1, 2].map((i) => K.slab(box(x - 2, y - 2 + i * (side - 8) / 2, side, 8, 0.6), 0, 6, { tone: "mid", bevel: 0, lit: on }));
    for (let i = 0; i < 8; i++) out.push(K.slab(box(x - 2 + i * (side - 9) / 7, y - 2, 9, side, 0.6), 6, 4, { tone: "hi", bevel: 0, lit: on }));
    return out.join("");
  }
  const plan = r === 1 ? box(x - 3, y - 3, E + 6, TRAY + 6, 2.5) : box(x - 4, y - 4, TRAY + 8, TRAY + 8, 3);
  return K.slab(plan, 0, z, { tone: "mid", lit: on, bevel: 0.6 });
};
const PADS = SPOT.map((_, r) => [pad(r, false), pad(r, true)]);
const SIGN = box(-126, 53, 190, 7, 1.5);
const BACK = (() => {
  const out = [K.bench(BENCH)], [x, y] = BASE;
  // packing gear along the back: spare trays, a roll of labels, and the arm's column
  for (let i = 0; i < 4; i++) out.push(K.slab(box(76, -62, 50, 24, 1.5), i * 4, 3.4, { bevel: 0 }));
  out.push(K.slab(box(x - 17, y - 9, 34, 24, 3), 0, 6), ...k.corners(box(x - 17, y - 9, 34, 24, 3), 4.5).map(([a, b]) => K.screw(a, b, 6, 1.4)));
  out.push(K.post(x, y, 7.4, 6, 5), K.post(x, y, 5.6, 11, ARM_Z - 17, { crease: "none" }), L([30, 52].map((z) => k.sideArc(x, y, 5.6, z, P, 24)).join(""), { tone: "faint" }), K.post(x, y, 8.4, ARM_Z - 6, 6, { tone: "hi" }));
  return out.join("");
})();
const FRONT = K.slab(k.insetPlan(SIGN, -2.5), 0, 3) + K.slab(SIGN, 3, 21, { tone: "hi" }) + `<path d="${K.pane("left", 60, -121, 59, 5.5, 21.5)}" class="iso-line" data-tone="mid" style="fill:var(--card)"/>`;
const WORDS = RANKS.map((_, r) => k.faceTextSvg(k.sideMatrix([-31, 60], 8.4, P, "left"), `shape ${shapeOf(r)}`, { size: 14.5, tone: "hi", anchor: "middle" }));

/* the arm: two links that turn on the column, and a rod with a suction cup */
const UP1 = 96, UP2 = 96, HOME: Point3 = [85, 30, ARM_Z - 12];
const link = (a: Plane, b: Plane, r: number, z: number, h: number) => { const q = Math.atan2(b[1] - a[1], b[0] - a[0]), n = 14, end = ([x, y]: Plane, from: number, rr: number): Plane[] => Array.from({ length: n + 1 }, (_, i) => [x + rr * Math.cos(from + (Math.PI * i) / n), y + rr * Math.sin(from + (Math.PI * i) / n)]); return k.solidSvg(k.extrude([...end(b, q - Math.PI / 2, r * 0.8), ...end(a, q + Math.PI / 2, r)], z, h, P, { bevel: 0.6 }), { tone: "hi" }); };
function arm([x, y, z]: Point3) {
  const dx = x - BASE[0], dy = y - BASE[1], far = Math.min(UP1 + UP2 - 0.5, Math.hypot(dx, dy)), q = Math.atan2(dy, dx), bend = Math.acos((UP1 ** 2 + far ** 2 - UP2 ** 2) / (2 * UP1 * far)), side = q - bend;
  const elbow: Plane = [BASE[0] + UP1 * Math.cos(side), BASE[1] + UP1 * Math.sin(side)];
  return link([...BASE], elbow, 7, ARM_Z, 6) + K.post(...BASE, 4.4, ARM_Z + 6, 3) + K.post(...elbow, 4, ARM_Z + 6, 1.5)
    + K.post(x, y, 4.6, z, 1.8, { tone: "lo" }) + K.post(x, y, 3, z + 1.8, 2.4) + K.post(x, y, 1.7, z + 4.2, ARM_Z + 3.3 - z, { crease: "none" }) + link(elbow, [x, y], 6, ARM_Z + 7.5, 5) + K.post(...elbow, 4, ARM_Z + 12.5, 2.4) + K.post(x, y, 3.4, ARM_Z + 12.5, 3);
}
const ease = (p: number) => { const q = Math.max(0, Math.min(1, p)); return q * q * (3 - 2 * q); };
const mix = (a: Point3, b: Point3, q: number) => a.map((v, i) => v + (b[i] - v) * q) as Point3;
/** Building thing `r`: at `u` (0 to 1) copy `j` is on its way from the place before. */
function build(r: number, u: number, last: boolean) {
  const n = RANKS[r].drawn, v = Math.min(n - 1e-6, u * n), j = Math.floor(v), q = v - j, size = SIZE[r - 1], cup = (p: Point3): Point3 => [p[0] + size[0] / 2, p[1] + size[1] / 2, p[2] + size[2]];
  const top = ARM_Z - 14, high = (p: Point3): Point3 => [cup(p)[0], cup(p)[1], top], src = SPOT[r - 1], to = land(r, j), was = j ? high(land(r, j - 1)) : HOME;
  const at = q < 0.26 ? mix(was, high(src), ease(q / 0.26)) : q < 0.35 ? mix(high(src), cup(src), ease((q - 0.26) / 0.09)) : q < 0.46 ? mix(cup(src), high(src), ease((q - 0.35) / 0.11)) : q < 0.76 ? mix(high(src), high(to), ease((q - 0.46) / 0.3)) : q < 0.88 ? mix(high(to), cup(to), ease((q - 0.76) / 0.12)) : mix(cup(to), last && j === n - 1 ? HOME : high(to), ease((q - 0.88) / 0.12));
  return { at, held: q >= 0.35 && q < 0.88 ? ([at[0] - size[0] / 2, at[1] - size[1] / 2, at[2] - size[2]] as Point3) : null, j, placed: j + (q >= 0.88 ? 1 : 0) };
}

export function TensorTrays() {
  const [run, setRun] = useState({ from: 2, to: 2, key: 0 });
  const steps = run.to - run.from, t = useClip(run.key, steps ? Math.min(6000, 3400 * steps) : 0), busy = t < 1;
  const v = run.from + steps * t, r = busy ? Math.floor(v) + 1 : run.to, b = busy ? build(r, v - Math.floor(v), r === run.to) : null;
  const go = (to: number) => setRun({ from: to > run.to ? run.to : Math.max(0, to - 1), to, key: run.key + 1 });
  const g = RANKS[r], full = r < 1 || !b, made = b ? b.placed : g.drawn, d = RANKS[Math.max(0, r - 1)];
  const top = r === 0 ? 20 : SPOT[r][2] + 14 + (r > 2 ? 2 * LAYER : 0), deep = r === 4 ? 2 * TRAY + GAP : r > 1 ? TRAY : r ? E : 0;
  return (
    <Plate title="Each new dimension is a row of copies"
      controls={<><Btn main disabled={busy || r === 4} onClick={() => go(r + 1)}>Add a dimension</Btn>{RANKS.map((_, i) => <Btn key={i} on={i === run.to} disabled={busy} label={`${i}D, ${RANKS[i].name}`} onClick={() => go(i)}>{i}D</Btn>)}</>}
      say={b ? <><b>Building {g.thing}.</b> The arm lines up copies of {d.thing}. Copy {Math.min(g.drawn, b.j + 1)} of the {g.drawn} drawn here.</>
        : <><b>{g.name}: {r > 1 && `${g.shape.join(" × ")} = `}{count(r).toLocaleString("en-US")} number{r ? "s" : ""}, {fmt(count(r) * 2, "B").replace(".00B", " bytes").replace(/([\d.])([KM]?B)$/, "$1 $2")} in FP16.</b> {g.thing[0].toUpperCase() + g.thing.slice(1)}, for example {g.ex}. ({g.note})</>}>
      <Scene w={W} h={H} label={`An egg packing bench with an arm. ${b ? "Building" : "Built"}: ${g.name}, ${g.thing}, shape ${shapeOf(r)}, ${count(r).toLocaleString("en-US")} numbers.`}>
        {(f) => <>
          <Art html={BACK} />
          {SPOT.map((at, i) => <g key={i}>
            <Art html={PADS[i][i === r ? 1 : 0]} />
            {i <= 2 && i >= r && !(i === r && full) && <Art html={EMPTY[i]} />}
            {(i < r || (i === r && full)) && <Art html={THING[i] ?? ""} transform={k.translateAlong(P, at)} />}
            {i === r && i > 0 && (b || i === 4) && PARTS[i - 1].slice(0, made).map((html, j) => <Art key={j} html={i === 3 && j < made - 1 ? COVERED[j] : html} transform={k.translateAlong(P, land(i, j))} />)}
          </g>)}
          <Art html={FRONT} /><Art html={WORDS[r]} />
          {!b && <Name at={K.at([SPOT[r][0] + deep / 2, SPOT[r][1], top])} f={f} dy={-9} a={r === 3 ? "end" : r === 4 ? "start" : "middle"}>{g.name}</Name>}
          {b?.held && <Art html={PARTS[r - 1][b.j]} transform={k.translateAlong(P, b.held)} />}
          <Art html={arm(b ? b.at : HOME)} />
        </>}
      </Scene>
    </Plate>
  );
}
