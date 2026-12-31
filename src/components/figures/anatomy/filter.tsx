"use client";
/** Convolution as a gantry: a head with nine feeler pins (the weights) stops 16 times over a bed of pixels, and each stop sets one output block. */
import { useState } from "react";
import { Btn, Plate, Range } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, k, kit, L } from "@/components/iso/parts";

const IMG = [
  [0, 0, 1, 1, 0, 0],
  [0, 1, 2, 2, 1, 0],
  [1, 2, 3, 3, 2, 1],
  [1, 2, 3, 3, 2, 1],
  [0, 1, 2, 2, 1, 0],
  [0, 0, 1, 1, 0, 0],
];
const FILT = [[1, 0, -1], [1, 0, -1], [1, 0, -1]]; // vertical-edge detector
const CONV = Array.from({ length: 4 }, (_, r) => Array.from({ length: 4 }, (_, c) =>
  FILT.reduce((a, fr, i) => a + fr.reduce((b, w, j) => b + w * IMG[r + i][c + j], 0), 0)));
const range = (n: number) => Array.from({ length: n }, (_, i) => i), NINE = range(9), STOPS = 16;
const minus = (v: number) => String(v).replace("-", "−");

const W = 640, H = 396, U = 20;
const BENCH = box(-166, -82, 326, 160, 8);
const BED = { x: -146, y: -56, z: 3 }, OUT = { x: 37, y: -48, z: 3, gap: 25 };
const STEP = 4.6, BASE = 3; // one level of brightness, and the height of a black pixel
const ZERO = 24, RISE = 2.6; // the zero bar, and one unit of output
const PLATE = 22, ROD = 26; // underside of the head, and the length of a pin
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-150, -72, 40]], W, H, { pad: 10, headroom: 0, azimuth: 62, elevation: 42 });
const K = kit(P);

const digit = (x: number, y: number, z: number, text: string, size = 12.5) => k.faceTextSvg(k.topMatrix([x, y + size * 0.36], z, P), text, { size, tone: "hi", anchor: "middle" });
const pixelTop = (b: number) => BED.z + BASE + b * STEP;
const PIXEL = range(4).map((b) => K.slab(box(0.7, 0.7, U - 1.4, U - 1.4, 0.8), BED.z, BASE + b * STEP, { tone: "hi", hue: b ? "blue" : undefined, bevel: 0 }) + digit(U / 2, U / 2, pixelTop(b), String(b)));

const BACK = (() => {
  const out = [K.bench(BENCH)], tray = box(BED.x - 5, BED.y - 5, 6 * U + 10, 6 * U + 10, 3);
  // the output's cable runs along the bench from the gantry to the output stand
  out.push(K.slab(box(BED.x + 6 * U + 10, 14, 35, 7, 1), 0, 2.4), L(k.lineOnTop([BED.x + 6 * U + 10, 17.5], [BED.x + 6 * U + 45, 17.5], 2.4, P), { tone: "lo" }));
  out.push(K.slab(tray, 0, BED.z), ...[BED.x - 14, BED.x + 6 * U + 7].map((x) => K.slab(box(x, -78, 7, 146, 1), 0, 4, { tone: "hi" }) + D(range(6).map((i) => K.at([x + 3.5, -70 + i * 26, 4])), { size: 0.7 })));
  return out.join("");
})();
/* The gantry is drawn at stop 1 and moved. The bridge carries the head along x and itself rolls along y. */
const BEAM_Y = BED.y - 13;
const leg = (x: number) => K.slab(box(x - 6, BEAM_Y - 9, 12, 20, 1.6), 4, 5, { tone: "hi" }) + K.slab(box(x - 3.6, BEAM_Y - 3, 7.2, 8, 1), 9, PLATE - 7) + [-6, 8].map((y) => K.screw(x, BEAM_Y + y, 9, 1.2)).join("");
const LEG_L = leg(BED.x - 10.5), LEG_R = leg(BED.x + 6 * U + 10.5);
const BEAM = K.slab(box(BED.x - 16, BEAM_Y - 3, 6 * U + 32, 8, 1.4), PLATE + 2, 6, { tone: "hi" }) + L(k.lineOnTop([BED.x - 16, BEAM_Y + 1], [BED.x + 6 * U + 16, BEAM_Y + 1], PLATE + 8, P), { tone: "lo" });
const HEAD = K.slab(box(BED.x + 18, BEAM_Y - 5, 24, 17, 1.6), PLATE + 1, 11, { tone: "hi" }) + [24, 36].map((x) => K.screw(BED.x + x, BEAM_Y, PLATE + 12, 1.4)).join("") + K.slab(box(BED.x - 1, BED.y - 1, 3 * U + 2, 3 * U + 2, 2), PLATE, 4, { tone: "hi" });
const rod = K.post(U / 2, U / 2, 2.2, 0, ROD - 3, { crease: "none" }) + K.post(U / 2, U / 2, 3.4, 0, 1.6);
/** A dark rim on each pixel that the head is reading. */
const RIM = range(4).map((b) => `<path class="iso-line" data-tone="hi" d="${k.planOutline(box(1.4, 1.4, U - 2.8, U - 2.8, 0.6), pixelTop(b), P)}" style="stroke-width:2"/>`);
/** The key on top of a pin carries the weight. It stands higher when the pixel under the pin is brighter. */
const key = (w: number) => K.slab(box(1.6, 1.6, U - 3.2, U - 3.2, 1.2), ROD - 3, 5, { tone: "hi", hue: w > 0 ? "clay" : w < 0 ? "ochre" : undefined, bevel: 0 }) + digit(U / 2 - (w < 0 ? 1 : 0), U / 2, ROD + 2, minus(w));
const KEY = NINE.map((i) => key(FILT[Math.floor(i / 3)][i % 3]));
const collar = K.post(U / 2, U / 2, 4, PLATE + 4, 1.4);

/* The output stand: 16 blocks, and a bar at the height of zero carried by four posts. */
const SIDE = 4 * OUT.gap - 7, near = 13;
const corner = (x: number, y: number) => K.post(x, y, 4, OUT.z, 2) + K.post(x, y, 2.2, OUT.z + 2, ZERO - 3, { crease: "none" }) + K.post(x, y, 3.6, ZERO + OUT.z - 2, 4.4);
const bar = (x: number, y: number, w: number, d: number) => K.slab(box(x, y, w, d, 0.5), ZERO + OUT.z - 1, 2.2, { tone: "hi", bevel: 0 });
const STAND = K.slab(box(OUT.x - 19, OUT.y - 19, SIDE + 38, SIDE + 38, 4), 0, OUT.z) + L(range(STOPS).map((i) => k.planOutline(box(OUT.x + (i % 4) * OUT.gap, OUT.y + Math.floor(i / 4) * OUT.gap, 18, 18, 0.8), OUT.z, P)).join(""), { tone: "lo" })
  + bar(OUT.x - near, OUT.y - near - 1, SIDE + 2 * near, 2) + bar(OUT.x - near - 1, OUT.y - near, 2, SIDE + 2 * near)
  + corner(OUT.x - near, OUT.y - near) + corner(OUT.x + SIDE + near, OUT.y - near) + corner(OUT.x - near, OUT.y + SIDE + near);
const FENCE = bar(OUT.x + SIDE + near - 1, OUT.y - near, 2, SIDE + 2 * near) + bar(OUT.x - near, OUT.y + SIDE + near - 1, SIDE + 2 * near, 2) + corner(OUT.x + SIDE + near, OUT.y + SIDE + near)
  + K.slab(box(OUT.x - near - 7, OUT.y + SIDE + near + 3, 14, 2, 0.4), ZERO - 5, 15, { tone: "hi", bevel: 0 }) + k.faceTextSvg(k.sideMatrix([OUT.x - near, OUT.y + SIDE + near + 5], ZERO - 2.2, P, "left"), "0", { size: 13, tone: "hi", anchor: "middle" });
/** An output block rises out of its place in the stand and stops above or below the bar. */
const result = (v: number, share: number, here: boolean) => { const h = (ZERO + v * RISE) * share;
  return h < 0.4 ? "" : K.slab(box(0, 0, 18, 18, 0.8), OUT.z, h, { tone: "hi", hue: v > 0 ? "sage" : "ochre", bevel: 0 }) + (share > 0.6 ? digit(9 - (v < 0 ? 1 : 0), 9, OUT.z + h, minus(v)) : "")
    + (here && share > 0.6 ? `<path class="iso-line" data-tone="hi" d="${k.planOutline(box(1, 1, 16, 16, 0.8), OUT.z + h, P)}" style="stroke-width:2"/>` : ""); };

/** Where everything is: the head's column and row, the nine pin levels, and how far each output block has moved. */
type Pose = { c: number; r: number; pins: number[]; outs: number[] };
const under = (s: number) => NINE.map((i) => IMG[Math.floor(s / 4) + Math.floor(i / 3)][(s % 4) + (i % 3)]);
const restAt = (s: number): Pose => ({ c: s % 4, r: Math.floor(s / 4), pins: under(s), outs: range(STOPS).map((i) => (i <= s ? 1 : 0)) });
/** One visit: pins up, head across, pins down on the new pixels, then the output block moves. */
const visit = (a: Pose, b: Pose, q: number): Pose => {
  const up = stage(q, 0, 0.16), go = stage(q, 0.14, 0.46), down = stage(q, 0.46, 0.62), set = stage(q, 0.64, 0.92), mix = (x: number, y: number, p: number) => +(x + (y - x) * p).toFixed(3);
  return { c: mix(a.c, b.c, go), r: mix(a.r, b.r, go), pins: b.pins.map((v, i) => (down > 0 ? mix(3.4, v, down) : mix(a.pins[i], 3.4, up))), outs: b.outs.map((v, i) => mix(a.outs[i], v, set)) };
};
export function SlidingFilter() {
  const [move, setMove] = useState({ from: restAt(0), to: 0, all: false, ms: 0, key: 0 });
  const t = useClip(move.key, move.ms), busy = t < 1;
  const u = move.all && busy ? t * STOPS : move.to, stop = Math.min(STOPS - 1, Math.floor(u)), q = !busy ? 1 : move.all ? u - stop : t;
  const pose = visit(move.all && stop > 0 ? restAt(stop - 1) : move.from, restAt(stop), q), told = q > 0.9;
  const go = (to: number, all = false) => setMove({ from: pose, to, all, ms: all ? 6000 : 1300, key: move.key + 1 });
  const r = Math.floor(stop / 4), c = stop % 4, v = CONV[r][c], col = (j: number) => [0, 1, 2].map((i) => IMG[r + i][c + j]).join(" + "), still = Number.isInteger(pose.c) && Number.isInteger(pose.r);
  const shift = k.translateAlong(P, [pose.c * U, pose.r * U, 0]), roll = k.translateAlong(P, [0, pose.r * U, 0]);
  const pin = (i: number, html: string, z?: number, set = 0) => <Art key={i + set} html={html} transform={k.translateAlong(P, [BED.x + (pose.c + (i % 3)) * U, BED.y + (pose.r + Math.floor(i / 3)) * U, z ?? pixelTop(pose.pins[i])])} />;
  return (
    <Plate title="Nine weights, sixteen stops, sixteen numbers"
      controls={<><Btn main disabled={busy || move.to === STOPS - 1} onClick={() => go(move.to + 1)}>Next stop</Btn><Btn disabled={busy} onClick={() => go(STOPS - 1, true)}>Run all 16 stops</Btn>
        <Range label="Position" min={1} max={STOPS} value={stop + 1} show={`${stop + 1} of 16`} onChange={(p) => go(p - 1)} /></>}
      say={<><b>Stop {stop + 1}: ({col(0)}) × 1 + ({col(1)}) × 0 + ({col(2)}) × (−1) = {told ? minus(v) : "?"}.</b> {!told ? "Each pin feels how bright its pixel is. Then the nine products are added."
        : !busy && stop === STOPS - 1 ? "The same nine weights found every edge: below the bar the picture gets brighter to the right, above the bar it gets darker."
        : v > 0 ? "The left column is brighter than the right one, so the block rises above the zero bar." : "The right column is brighter than the left one, so the block stops below the zero bar."}</>}>
      <Scene w={W} h={H} label={`A gantry over a bed of 6 by 6 pixel blocks. Taller blocks are brighter. Its head holds a 3 by 3 filter with the weights 1, 0 and −1 in every row. It is at stop ${stop + 1} of 16, row ${r + 1}, column ${c + 1}.${told ? ` The output there is ${minus(v)}.` : ""} Output blocks above the bar are positive, blocks below it are negative.`}>
        {(f) => <>
          <Art html={BACK} /><Art html={LEG_L} transform={roll} />
          {IMG.flatMap((row, i) => row.map((b, j) => {
            const a = i - Math.round(pose.r), e = j - Math.round(pose.c), n = a * 3 + e, hit = still && a >= 0 && a < 3 && e >= 0 && e < 3;
            return <g key={i * 6 + j}><Art html={PIXEL[b]} transform={k.translateAlong(P, [BED.x + j * U, BED.y + i * U, 0])} />{hit && told && <Art html={RIM[b]} transform={k.translateAlong(P, [BED.x + j * U, BED.y + i * U, 0])} />}{hit && pin(n, rod)}</g>; }))}
          {!still && NINE.map((i) => pin(i, rod))}
          <Art html={LEG_R} transform={roll} /><Art html={BEAM} transform={roll} /><Art html={HEAD} transform={shift} />
          {NINE.map((i) => <g key={i}>{pin(i, collar, 0, 9)}{pin(i, KEY[i])}</g>)}
          <Art html={STAND} />
          {range(STOPS).map((i) => <Art key={i} html={result(CONV[Math.floor(i / 4)][i % 4], pose.outs[i], i === stop && told)} transform={k.translateAlong(P, [OUT.x + (i % 4) * OUT.gap, OUT.y + Math.floor(i / 4) * OUT.gap, 0])} />)}
          <Art html={FENCE} />
          <Name at={[K.at([-60, -82, 0])[0], K.at([-60, -82, 40])[1]]} f={f} dy={-6} a="start" c="var(--clay)">Filter: 9 weights</Name>
          <Name at={[14, K.at([-120, 78, -16])[1]]} f={f} dy={32} a="start" c="var(--ink-blue)">6 × 6 pixels</Name>
          <Name at={K.at([OUT.x + 60, -64, 44])} f={f} dy={-4}>Output: {told ? minus(v) : "…"}</Name>
          <Name at={K.at([70, 78, -16])} f={f} dy={30}>Bar 0: zero</Name>
        </>}
      </Scene>
    </Plate>
  );
}
