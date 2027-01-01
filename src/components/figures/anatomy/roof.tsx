"use client";
/** The roofline as a real roof: a slanted memory beam meets a flat compute beam, and a ball on a lifting post rises until it touches. */
import { useState } from "react";
import { Btn, Plate, Range, useEase } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S } from "@/components/iso/parts";
import type { Flat, Point3, Projection, SolidPaths } from "@/components/iso/iso-kit";

/* The chapter's toy chip: P = 100 FLOP/s, B = 10 bytes/s. Attainable speed = min(P, B × I). Both axes are linear. */
type Chip = { P: number; B: number };
const TOY: Chip = { P: 100, B: 10 }, LAST = 24;
const speedOf = ({ P, B }: Chip, i: number) => Math.min(P, B * i);

const sphereOf = (G as unknown as { sphereOf: (c: Point3, r: number, P: Projection, o: { steps: number }) => SolidPaths }).sphereOf;
const W = 640, H = 412;
const BENCH = box(-178, -54, 356, 100, 8);
const X0 = -148, SX = 10.6, ZERO = 36, SZ = 0.5; // world units for one FLOP/byte and for one FLOP/s
const BACK_Y = -36, FRONT_Y = 6, BALL_Y = 2, R = 8.5, THICK = 7, SILL = 22, XE = X0 + LAST * SX;
const PJ = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [XE, BACK_Y, ZERO + 200 * SZ + THICK]], W, H, { pad: 12, headroom: 22, azimuth: 68 });
const K = kit(PJ);
const xOf = (i: number) => X0 + i * SX, zOf = (v: number) => ZERO + v * SZ;
/** Something cut out of a board that faces the reader: points are [x, z]. */
const cut = (shape: Flat[], y0: number, y1: number) => G.prismOf(G.frameOf([0, 0, 0], [0, 1, 0], [1, 0, 0], [0, 0, -1]), shape.map(([x, z]) => [x, -z] as Flat), y0, y1, PJ);
const front = (x: number, y: number, z: number) => G.frameOf([x, y, z], [0, 1, 0], [1, 0, 0], [0, 0, -1]);

const TOWER = box(XE + 2, -12, 42, 18, 1.6), SILLBOX = box(X0 - 14, -9, LAST * SX + 16, 22, 2);
const BACK = (() => {
  const out = [K.bench(BENCH)];
  out.push(K.slab(box(X0 - 6, BACK_Y - 4, LAST * SX + 8, 12, 1.5), 0, 8), ...[2, 9, 16, 22].map((i) => K.screw(xOf(i), BACK_Y + 5.4, 8, 1.3)));
  return out.join("");
})();
const SILL_ART = (() => {
  const out = [K.slab(k.insetPlan(SILLBOX, -3), 0, 4), K.slab(SILLBOX, 4, SILL - 4, { tone: "hi", bevel: 0.6 })];
  out.push(`<path class="iso-hole" d="${k.planOutline(box(xOf(0.3), BALL_Y - 1.6, 20.6 * SX, 3.2, 1.5), SILL, PJ, 4)}"/>`);
  const t = k.topTicks(xOf(0), xOf(20), SX, 5, 13, SILL, [-2.6, -4.6], PJ);
  out.push(L(t.minor, { tone: "mid" }), L(t.major, { tone: "hi" }));
  for (const i of [0, 5, 10, 15, 20]) out.push(k.faceTextSvg(k.sideMatrix([xOf(i), 13], 7, PJ, "left"), `${i}`, { size: 13.5, tone: "hi", anchor: "middle" }));
  // the block that carries the foot of the slanted beam
  out.push(K.slab(box(X0 - 11, -6, 13, 11, 1.4), SILL, ZERO - SILL - 3, { tone: "hi" }));
  return out.join("");
})();
const TOWER_ART = (() => {
  const top = zOf(200) + 14, out = [K.slab(k.insetPlan(TOWER, -4), 0, 5), ...k.corners(k.insetPlan(TOWER, -4), 2.4).map(([x, y]) => K.screw(x, y, 5, 1)), K.slab(TOWER, 5, top - 5, { tone: "hi", bevel: 0.6 })];
  const y = TOWER.y + TOWER.d, x = TOWER.x;
  out.push(L(Array.from({ length: 21 }, (_, n) => k.segment([x, y, zOf(n * 10)], [x + (n % 5 ? 4 : 9), y, zOf(n * 10)], PJ)).join(""), { tone: "mid" }));
  for (const v of [0, 100, 200]) out.push(k.faceTextSvg(k.sideMatrix([x + 25.5, y], zOf(v) - 4.6, PJ, "left"), `${v}`, { size: 13.5, tone: "hi", anchor: "middle" }));
  out.push(K.post(x + 21, -3, 5, top, 4), K.post(x + 21, -3, 7, top + 4, 3));
  return out.join("");
})();
const BALL = S(sphereOf([0, 0, 0], R, PJ, { steps: 40 }), { tone: "hi", hue: "blue" });
const SHOE = K.slab(box(-9, BALL_Y - 5, 18, 10, 2), SILL, 3, { tone: "hi" }) + D([K.at([-5.5, BALL_Y + 3, SILL + 3]), K.at([5.5, BALL_Y + 3, SILL + 3])], { size: 0.7 });

/** The wall behind, in upright boards, cut to the line of the roof. */
function wall(c: Chip) {
  const ridge = c.P / c.B, top = (i: number) => zOf(speedOf(c, i)) + 1;
  const shape: Flat[] = [[X0, 8], [XE, 8], [XE, top(LAST)], ...(ridge < LAST ? [[xOf(ridge), top(ridge)] as Flat] : []), [X0, top(0)]];
  const seams = Array.from({ length: 11 }, (_, n) => (n + 1) * 2).map((i) => k.segment([xOf(i), BACK_Y + 4, 8], [xOf(i), BACK_Y + 4, top(i)], PJ)).join("");
  return S(cut(shape, BACK_Y, BACK_Y + 4), { tone: "mid" }) + L(seams, { tone: "faint" });
}
/** Both beams. Their undersides are the two limits, so the ball touches exactly at min(P, B × I). */
function roof(c: Chip) {
  const ridge = c.P / c.B, slope = (c.B * SZ) / SX, cos = 1 / Math.hypot(1, slope), up = THICK / cos, xr = xOf(ridge), zr = zOf(c.P), xm = xr - (up - THICK) / slope;
  const lid = (x: number) => (x < xm ? ZERO + (x - X0) * slope + up : zr + THICK), out: string[] = [];
  const memory = S(cut([[X0, ZERO], [xr, zr], [xm, zr + THICK], [X0, ZERO + up]], BACK_Y - 3, FRONT_Y), { tone: "hi", hue: "ochre", crease: "lo" });
  const compute = S(cut([[xr, zr], [XE, zr], [XE, zr + THICK], [xm, zr + THICK]], BACK_Y - 3, FRONT_Y), { tone: "hi", hue: "clay", crease: "lo" });
  out.push(memory, compute);
  const laps = Array.from({ length: 11 }, (_, n) => xOf(2 * (n + 1))).filter((x) => Math.abs(x - xm) > 5);
  out.push(L(laps.map((x) => k.segment([x, BACK_Y - 3, lid(x)], [x, FRONT_Y, lid(x)], PJ)).join(""), { tone: "faint" }));
  out.push(D(laps.map((x) => K.at([x, FRONT_Y, lid(x) - up / 2])), { size: 0.8 }));
  // hinge at the foot, pin at the ridge, clamp on the scale
  out.push(S(G.disc(0, 3, 5, front(X0 + 1, FRONT_Y, ZERO + 2), PJ), { tone: "hi" }), S(G.disc(3, 4.4, 2, front(X0 + 1, FRONT_Y, ZERO + 2), PJ), { tone: "mid" }));
  out.push(S(G.disc(0, 3.4, 4.6, front((xr + xm) / 2, FRONT_Y, zr + THICK / 2), PJ), { tone: "hi" }));
  return out.join("");
}
/** The clamp that holds the flat beam to the scale: its lower edge reads the speed. */
const CLAMP = K.slab(box(XE - 9, FRONT_Y, 15, 4, 1), 0, THICK, { tone: "hi", hue: "clay", bevel: 0 }) + D([K.at([XE - 5, FRONT_Y + 4, THICK / 2]), K.at([XE + 2, FRONT_Y + 4, THICK / 2])], { size: 0.8 });
/** A plumb line from the ridge to the intensity scale: it points at P ÷ B. */
function plumb(c: Chip) {
  const x = xOf(c.P / c.B), y = 15.4, z = zOf(c.P) + THICK / 2;
  return S(G.disc(3.4, y - FRONT_Y + 1, 1.5, front(x, FRONT_Y, z), PJ), { tone: "mid" }) + L(k.segment([x, y, z], [x, y, SILL + 11], PJ), { tone: "hi" })
    + K.post(x, y, 2.6, SILL + 4, 7, { tone: "hi" }) + S(cut([[x - 2.4, SILL + 4], [x + 2.4, SILL + 4], [x, SILL - 2]], y - 1, y + 1), { tone: "hi" });
}

export function BallUnderRoof() {
  const [at, setAt] = useState(2);
  const [chip, setChip] = useState<Chip>(TOY);
  const [was, setWas] = useState<Chip | null>(null);
  const [go, setGo] = useState(0);
  const t = useClip(go, 2400), busy = t < 1;
  const [i] = useEase([at], 350);
  const from = was ?? chip, m = was ? stage(t, 0, 0.42) : 1;
  const c: Chip = { P: from.P + (chip.P - from.P) * m, B: from.B + (chip.B - from.B) * m };
  // first the roof moves, then the post lifts the ball until it touches
  const limit = speedOf(c, i), held = speedOf(from, i), v = Math.min(limit, held + (speedOf(chip, i) - held) * (was ? stage(t, 0.52, 0.95) : 1));
  const slope = (c.B * SZ) / SX, x = xOf(i), z = Math.min(zOf(v) - R, zOf(Math.min(v, c.B * i)) - R * (c.B * i <= c.P * 1.35 ? Math.hypot(1, slope) : 1), ZERO + i * SX * slope - R * Math.hypot(1, slope));
  const change = (next: Chip) => { setWas({ ...c }); setChip(next); setGo(go + 1); };
  const slide = (n: number) => { setAt(n); if (!busy) setWas(null); };
  const now = speedOf(chip, at), before = was ? Math.round(speedOf(was, at)) : now, ridge = chip.P / chip.B, feed = chip.B * at;
  const what = was && was.B !== chip.B ? (chip.B > was.B ? "Twice the bandwidth" : "The old bandwidth") : was && chip.P > was.P ? "Twice the compute" : "The old compute";
  const r = c.P / c.B, mid = Math.min(r, LAST) / 2, label = K.at([xOf(mid), BACK_Y, zOf(c.B * mid) + 12]);
  const peak = K.at([xOf(r), BACK_Y, zOf(c.P) + THICK]);
  return (
    <Plate title="The ball stops at the lower roof"
      controls={<>
        <Btn on={chip.B === 20} disabled={busy} onClick={() => change({ ...chip, B: chip.B === 20 ? 10 : 20 })}>Twice the bandwidth</Btn>
        <Btn on={chip.P === 200} disabled={busy} onClick={() => change({ ...chip, P: chip.P === 200 ? 100 : 200 })}>Twice the compute</Btn>
        <Range label="Intensity" min={1} max={20} value={at} show={`${at} FLOP/byte`} onChange={slide} /></>}
      say={busy ? <><b>{what}.</b> One half of the roof moves. Watch if the ball can follow.</>
        : <>{was && <><b>{what}{now === before ? ` did nothing. The speed is still ${now}.` : ` ${now > before ? "lifts" : "lowers"} the ball from ${before} to ${now}.`}</b> </>}
          Memory can feed {chip.B} × {at} = {feed} FLOP/s. Compute can do {chip.P}. {feed === chip.P ? <>They are equal, so the ball sits <b>at the ridge: {now} FLOP/s</b>.</> : <>The smaller one wins: <b>{now} FLOP/s</b>.</>}
          {at > ridge && " An operation at 50 is off the drawing to the right, under the flat part too."}</>}>
      <Scene w={W} h={H} label={`A roof with a slanted memory beam and a flat compute beam at ${chip.P} FLOP per second. They meet at ${ridge} FLOP per byte. A ball on a post at intensity ${at} touches the roof at ${now} FLOP per second.`}>
        {(f) => { const left = Math.max(4 + 88 * f, label[0] - 8); return <>
          <Art html={BACK} /><Art html={wall(c)} /><Art html={SILL_ART} />
          <Art html={SHOE} transform={k.translateAlong(PJ, [x, 0, 0])} />
          <Art html={K.post(x, BALL_Y, 3.4, SILL + 3, Math.max(0.4, Math.min(16, z - R - SILL - 2)), { tone: "hi" }) + (z - R > SILL + 18 ? K.post(x, BALL_Y, 2.2, SILL + 19, z - R - SILL - 18, { tone: "mid", crease: "none" }) : "")} />
          <Art html={BALL} transform={k.translateAlong(PJ, [x, BALL_Y, z])} />
          <Art html={roof(c)} /><Art html={TOWER_ART} /><Art html={CLAMP} transform={k.translateAlong(PJ, [0, 0, zOf(c.P)])} /><Art html={plumb(c)} />
          <Name at={[left, label[1]]} f={f} dy={-13} a="end" c="var(--ochre)">Memory roof</Name>
          <Name at={[r < 15 ? Math.max(peak[0], left + 9 * f) : peak[0], peak[1]]} f={f} dy={-12} a={r < 15 ? "start" : "middle"} c="var(--clay)">Compute roof</Name>
          <Name at={[14, H - 14]} f={f} dy={-22} a="start" c="var(--ink-blue)">Ball: {Math.round(v)} FLOP/s</Name>
          <Name at={[14, H - 14]} f={f} a="start">Ridge: {busy ? "…" : `${ridge} FLOP/byte`}</Name>
        </>; }}
      </Scene>
    </Plate>
  );
}
