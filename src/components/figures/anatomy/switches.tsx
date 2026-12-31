"use client";
/** Reading binary: eight levers, each lowering a weight of 128, 64 ... 1 small cubes onto one platform. The scale adds up what lies on it. */
import { useState } from "react";
import { Btn, Plate, Range, useEase } from "@/components/kit";
import { Art, Name, Scene, stage } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S } from "@/components/iso/parts";
import type { Point3 } from "@/components/iso/iso-kit";

const WORTH = [128, 64, 32, 16, 8, 4, 2, 1], PRESETS = [0, 1, 2, 7, 42, 128, 255];
const bitsOf = (v: number) => WORTH.map((w) => (v & w ? 1 : 0));
/** Each weight as a block of unit cubes, [across, deep, high]. The product is its worth, so the volumes are true. */
const CUBES = [[4, 4, 8], [4, 4, 4], [4, 4, 2], [4, 4, 1], [4, 2, 1], [2, 2, 1], [2, 1, 1], [1, 1, 1]], U = 6;

const W = 640, H = 404;
const BENCH = box(-172, -46, 346, 92, 8);
const TOP = 25, DROP = 11, ROD_Y = 0, BEAM = { z: TOP + DROP + 8 * U + 4, h: 27 }, LID = BEAM.z + BEAM.h;
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-160, 14, LID + 27], [90, 14, LID + 27]], W, H, { pad: 10, headroom: 12, azimuth: 66 });
const K = kit(P);
const colX = (i: number) => -131 + 31 * i;
const BASE = box(-150, -20, 254, 42, 3), BASE_Z = 18;
const HEAD = box(120, -16, 48, 38, 3), HEAD_Z = 32;
const DIAL = { x: 144, y: 4, z: HEAD_Z + 30, r: 25 };
const FACE = G.frameOf([DIAL.x, DIAL.y, DIAL.z], [0, 1, 0], [1, 0, 0], [0, 0, -1]);
const FULL = 255, SWEEP = 4.6;

const postAt = (x: number) => K.post(x, 0, 9, 0, 3) + K.post(x, 0, 6.4, 3, 5) + K.post(x, 0, 4.2, 8, BEAM.z - 12, { crease: "none" }) + K.post(x, 0, 6.4, BEAM.z - 5, 5);
const BACK = (() => {
  const out = [K.bench(BENCH, { ruler: true }), postAt(-159)];
  // the scale: a long case with a window for every lever, and one platform on short plungers
  out.push(K.slab(k.insetPlan(BASE, -2.5), 0, 3), K.slab(BASE, 3, BASE_Z - 3, { tone: "hi", bevel: 0.8 }), L(k.planOutline(k.insetPlan(BASE, 3), BASE_Z, P), { tone: "faint" }));
  WORTH.forEach((_, i) => out.push(`<path d="${K.pane("left", 22, colX(i) - 8, colX(i) + 8, 4.4, 16.6)}" class="iso-line" data-tone="mid" style="fill:var(--card)"/>`));
  out.push(D([0, 1, 2, 3, 4, 5, 6].map((i) => K.at([colX(i) + 15.5, 22, 10.5])), { size: 0.7 }));
  for (const x of [-130, -23, 84]) out.push(K.post(x, 0, 7, BASE_Z, 1.6), K.post(x, 0, 4.6, BASE_Z + 1.6, 2));
  const deck = box(-149, -17, 252, 34, 3);
  out.push(K.slab(deck, TOP - 4, 4, { tone: "hi" }), L(k.planOutline(k.insetPlan(deck, 1.8), TOP, P), { tone: "faint" }));
  for (let i = 0; i < 8; i++) { const [a, b] = CUBES[i], q = box(colX(i) - (a * U) / 2, ROD_Y - (b * U) / 2, a * U, b * U, 0.4); out.push(L(k.planOutline(k.insetPlan(q, -1.4), TOP, P), { tone: "lo" })); }
  return out.join("");
})();

/** One weight on its rod, built resting on the platform. The scored lines show the cubes it is made of. */
const weight = (i: number, on: boolean) => {
  const [a, b, c] = CUBES[i], x0 = colX(i) - (a * U) / 2, y0 = ROD_Y - (b * U) / 2, x1 = x0 + a * U, y1 = y0 + b * U, z1 = TOP + c * U, cuts: string[] = [];
  const line = (p: Point3, q: Point3) => cuts.push(k.segment(p, q, P));
  for (let q = 1; q < a; q++) { line([x0 + q * U, y1, TOP], [x0 + q * U, y1, z1]); line([x0 + q * U, y0, z1], [x0 + q * U, y1, z1]); }
  for (let q = 1; q < b; q++) { line([x1, y0 + q * U, TOP], [x1, y0 + q * U, z1]); line([x0, y0 + q * U, z1], [x1, y0 + q * U, z1]); }
  for (let q = 1; q < c; q++) { line([x0, y1, TOP + q * U], [x1, y1, TOP + q * U]); line([x1, y0, TOP + q * U], [x1, y1, TOP + q * U]); }
  return K.slab(box(x0, y0, a * U, b * U, 0.01), TOP, c * U, { tone: "hi", hue: on ? "ochre" : undefined, bevel: 0, inner: L(cuts.join(""), { tone: "faint" }) });
};
const WEIGHTS = WORTH.map((_, i) => [weight(i, false), weight(i, true)]);
const rod = (i: number, up: number) => { const z = TOP + CUBES[i][2] * U + up; return K.post(colX(i), ROD_Y, 1.5, z + 1.6, BEAM.z - z, { crease: "none" }) + K.post(colX(i), ROD_Y, 2.8, z, 2); };

const BEAM_ART = (() => {
  const b = box(-167, -13, 285, 27, 3), out = [postAt(111), K.slab(b, BEAM.z, BEAM.h, { tone: "hi", bevel: 0.9 }), L(k.planOutline(k.insetPlan(b, 2.6), LID, P), { tone: "faint" })];
  for (const x of [-159, 111]) out.push(K.post(x, 0, 6, LID, 2), K.post(x, 0, 3.6, LID + 2, 3));
  WORTH.forEach((w, i) => out.push(k.faceTextSvg(k.sideMatrix([colX(i) + 2, 14], BEAM.z + 3.6, P, "left"), `${w}`, { size: 12.5, tone: "hi", anchor: "middle" }), K.post(colX(i), ROD_Y, 4, LID, 1.6)));
  return out.join("");
})();
const HEAD_ART = (() => {
  const { x, z, r } = DIAL, out: string[] = [], from = -SWEEP / 2 - Math.PI / 2, to = SWEEP / 2 - Math.PI / 2;
  // the duct from the scale, the counter case, and the dial on top
  out.push(K.slab(box(104, 8, 16, 11, 1), 0, 11), D([K.at([112, 13.5, 11])], { size: 0.7 }));
  out.push(K.slab(k.insetPlan(HEAD, -2.5), 0, 3), K.slab(HEAD, 3, HEAD_Z - 3, { tone: "hi", bevel: 0.8 }), L([10, 14, 18, 22].map((q) => K.pane("right", 168, -10, 14, q, q + 1.8)).join(""), { tone: "lo" }));
  out.push(`<path d="${K.pane("left", 22, x - 21, x + 21, 6, 27)}" class="iso-line" data-tone="hi" style="fill:var(--card)"/>`, L(K.pane("left", 22, x - 22.6, x + 22.6, 4.4, 28.6), { tone: "lo" }));
  out.push(K.slab(box(x - 8, -5, 16, 11, 1.5), HEAD_Z, 9), S(G.disc(-3, 6, r, FACE, P, { bevel: 0.8 }), { tone: "hi", crease: "lo" }), L(G.circleOf(FACE, 6, r - 3, P), { tone: "mid" }));
  out.push(L(G.spokesOf(FACE, 6, r - 5.4, r - 3, 32, P, { from, to }), { tone: "lo" }), L(G.spokesOf(FACE, 6, r - 7.6, r - 3, 4, P, { from, to }) + G.spokesOf(FACE, 6, r - 7.6, r - 3, 1, P, { from: to, to }), { tone: "hi", free: "start" }));
  out.push(K.post(x, 4, 3, z + r - 0.6, 3.4), K.post(x, 4, 4.8, z + r + 2.4, 2.6));
  return out.join("");
})();
const needle = (v: number) => {
  const a = -SWEEP / 2 + (SWEEP * v) / FULL, pt = (q: number): Point3 => [DIAL.x + q * Math.sin(a), DIAL.y + 6.4, DIAL.z + q * Math.cos(a)];
  return `<path class="iso-line" data-tone="lit" data-free="both" d="${k.segment(pt(-5), pt(DIAL.r - 7.4), P)}" style="stroke-width:2.4"/>` + S(G.disc(6, 7.6, 2.6, FACE, P), { tone: "hi" });
};

/** A lever on its pivot. Its short back arm carries the rod, so handle up means weight down. `on` runs 0 to 1. */
const PIVOT = { y: 11, z: LID + 7 }, ARM = 13;
/** The handle is bent up a little from the back arm. */
const BEND = 0.36, BC = Math.cos(BEND), BS = Math.sin(BEND);
const angleOf = (on: number) => Math.asin((DROP * on - 2.6) / ARM);
function lever(i: number, on: number) {
  const x = colX(i), a = angleOf(on), F = G.frameOf([x, PIVOT.y, PIVOT.z], [1, 0, 0], [0, Math.cos(a), Math.sin(a)], [0, -Math.sin(a), Math.cos(a)]);
  const back = PIVOT.z - ARM * Math.sin(a), lit = on > 0.97, out: string[] = [];
  out.push(K.post(x, ROD_Y, 1.5, LID + 1.6, Math.max(0.2, back - LID - 1.6), { crease: "none" }));
  out.push(S(G.prismOf(G.frameOf([x, PIVOT.y, LID], [1, 0, 0], [0, 1, 0], [0, 0, 1]), [[-4, 0], [3, 0], [2, 9], [-2, 9]], -4.4, -2.6, P), { tone: "mid" }));
  out.push(S(G.prismOf(F, [[-ARM - 1.6, -1.5], [0, -1.7], [19 * BC, 19 * BS - 1.4], [19 * BC - 1.4 * BS, 19 * BS + 1.4], [0, 1.7], [-ARM - 1.6, 1.5]], -1.8, 1.8, P), { tone: "hi", crease: "lo", hue: lit ? "ochre" : undefined }));
  out.push(S(G.prismOf(G.frameOf([x, PIVOT.y, LID], [1, 0, 0], [0, 1, 0], [0, 0, 1]), [[-4, 0], [3, 0], [2, 9], [-2, 9]], 2.6, 4.4, P), { tone: "mid" }));
  const E = G.frameOf(G.pointOf(F, 0, 18, BEND), [0, Math.cos(a + BEND), Math.sin(a + BEND)], [1, 0, 0], [0, Math.sin(a + BEND), -Math.cos(a + BEND)]);
  out.push(S(G.disc(0, 8, 4, E, P, { bevel: 0.8 }), { tone: "hi", hue: lit ? "ochre" : undefined }));
  return out.join("");
}
const TOUCH = WORTH.map((_, i) => k.pathOf(([[-15.5, BASE_Z], [15.5, BASE_Z], [15.5, LID + 26], [-15.5, LID + 26]] as [number, number][]).map(([x, z]) => K.at([colX(i) + x, 17, z])), true));

export function SwitchScale() {
  const [value, setValue] = useState(42);
  const [focus, setFocus] = useState<number | null>(null);
  const bits = bitsOf(value), e = useEase(bits, 700);
  const landed = e.map((v) => v > 0.97), busy = e.some((v, i) => Math.abs(v - bits[i]) > 0.03);
  const reads = landed.reduce((a, on, i) => a + (on ? WORTH[i] : 0), 0), hand = e.reduce((a, v, i) => a + WORTH[i] * stage(v, 0.8, 1), 0);
  const on = WORTH.filter((_, i) => bits[i]);
  return (
    <Plate title="A number is the sum of its switches"
      controls={<><Range label="Pick a number" value={value} min={0} max={FULL} onChange={setValue} />{PRESETS.map((v) => <Btn key={v} on={value === v} label={`Show ${v}`} onClick={() => setValue(v)}>{v}</Btn>)}</>}
      say={<><b>{on.length > 1 ? `${on.join(" + ")} = ${busy ? "?" : value}` : on.length ? `Only ${value} is on, so the total is ${busy ? "?" : value}` : `Nothing is on, so the total is ${busy ? "?" : 0}`}.</b> In binary, with 1 for on and 0 for off: <b>{bits.join("")}</b>. {value === 0 ? "Press a lever to lower its weight."
        : value === FULL ? "All eight levers are on. This is the largest number that eight switches can add up to."
        : value === 128 ? "This one weight is more than the other seven together, which make 127."
        : value === 1 ? "The smallest weight is a single cube. Each weight to its left has twice as many cubes."
        : on.length === 1 ? `This weight is made of ${value} cubes, twice as many as the next one to its right.`
        : "Each weight has twice as many cubes as the one to its right. Press a lever to flip it."}</>}>
      <Scene w={W} h={H} label={`Eight levers worth 128 down to 1 hold weights over one platform. Levers on: ${on.length ? on.join(", ") : "none"}. The scale reads ${reads}.`}>
        {(f) => <>
          <Art html={BACK} />
          {WORTH.map((_, i) => { const up = DROP * (1 - e[i]); return <g key={i}>
            <text transform={k.sideMatrix([colX(i), 22], 6, P, "left")} fontSize={12.5} fontWeight={650} textAnchor="middle" fill={landed[i] ? "var(--ink)" : "var(--muted)"}>{landed[i] ? 1 : 0}</text>
            <Art html={WEIGHTS[i][landed[i] ? 1 : 0]} transform={k.translateAlong(P, [0, 0, up])} /><Art html={rod(i, up)} /></g>; })}
          <Art html={BEAM_ART} />
          {WORTH.map((_, i) => <Art key={i} html={lever(i, e[i])} />)}
          <Art html={HEAD_ART} /><Art html={needle(hand)} />
          <text transform={k.sideMatrix([DIAL.x, 22], 9.4, P, "left")} fontSize={20} fontWeight={650} textAnchor="middle" fill="var(--ink)">{reads}</text>
          {WORTH.map((w, i) => <path key={i} d={TOUCH[i]} fill="transparent" stroke={focus === i ? "var(--focus)" : "none"} strokeWidth={2} role="switch" tabIndex={0} aria-checked={bits[i] === 1} aria-label={`Lever worth ${w}`}
            style={{ cursor: "pointer", outline: "none" }} onClick={() => setValue(value ^ w)} onFocus={(ev) => { if (ev.currentTarget.matches(":focus-visible")) setFocus(i); }} onBlur={() => setFocus(null)}
            onKeyDown={(ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); setValue(value ^ w); } }} />)}
          <Name at={K.at([-20, 14, LID + 24])} f={f} dy={-16}>Eight levers</Name>
          <Name at={[K.at([DIAL.x, 4, 0])[0] + 14 * Math.max(0, f - 1), K.at([DIAL.x, 4, DIAL.z + DIAL.r + 5])[1]]} f={f} dy={-8}>Total</Name>
          <Name at={K.at([-90, 46, -16])} f={f} dy={32}>1 is on, 0 is off</Name>
        </>}
      </Scene>
    </Plate>
  );
}
