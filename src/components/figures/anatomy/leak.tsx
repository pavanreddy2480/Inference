"use client";
/** Why "off" stops meaning off. Balls jiggle on a shaking plate behind a gate. The shake never changes, only the height of the gate. */
import { useState } from "react";
import { Btn, num, Plate, Range, useEase } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, G, k, kit, L, S } from "@/components/iso/parts";
import type { Point3 } from "@/components/iso/iso-kit";

/* The model: ten times more leakage per 90 mV, counted against a 0.40 V gate, where one ball gets over. */
const PER = 90, HIGH = 400, LOW = 220;
const leakAt = (mv: number) => 10 ** ((HIGH - mv) / PER);
const countAt = (mv: number) => Math.round(leakAt(mv));
/** The same balls every time. The i-th most lively one can hop this high, in mV, so exactly countAt(mv) of them clear a gate of mv. */
const HOP = Array.from({ length: 100 }, (_, i) => HIGH - PER * Math.log10(i + 0.5));
const rand = (() => { let s = 11; return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; }; })();

const W = 640, H = 400, PLATE_Z = 17, STEP = 0.18, R = 3.3;
const BENCH = box(-166, -60, 334, 122, 8);
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [8, -54, 122], [-120, -40, 60]], W, H, { pad: 12, headroom: 26, azimuth: 57 });
const K = kit(P);
const zOf = (mv: number) => PLATE_Z + mv * STEP;
const TRAY = box(-116, -42, 106, 84, 3), GX = 2, FIXED = PLATE_Z + 37, BAR = 104;
const RACK = box(38, -42, 88, 84, 3), RACK_Z = 9;
const slot = (i: number): Point3 => [RACK.x + 8 + (i % 10) * 8, RACK.y + 6.4 + Math.floor(i / 10) * 7.9, RACK_Z];

/* Eighty balls of the crowd, each with its own liveliness (an exponential spread, like heat gives), and the places the leakers start from. */
const CROWD = Array.from({ length: 80 }, (_, i) => ({ x: TRAY.x + 9 + (i % 10) * 9.7 + (rand() - 0.5) * 3, y: TRAY.y + 8 + Math.floor(i / 10) * 9.7 + (rand() - 0.5) * 3, hop: Math.min(190, (-Math.log(1 - rand()) * PER) / Math.LN10), rate: 9 + rand() * 6, phase: rand() }))
  .sort((a, b) => k.depthOf([a.x, a.y, 0], P) - k.depthOf([b.x, b.y, 0], P));
const START = HOP.map(() => ({ x: TRAY.x + 30 + rand() * 66, y: TRAY.y + 10 + rand() * 64, late: rand() }));

const springs = [[-12, 10], [-12, 74], [94, 10], [94, 74]];
const BACK = (() => {
  const out = [K.bench(BENCH, { ruler: true })];
  // the motor: always the same shake
  const m = box(-156, -20, 28, 40, 3);
  out.push(K.slab(k.insetPlan(m, -2), 0, 4), K.slab(m, 4, 24, { tone: "hi", bevel: 0.8 }), ...k.corners(m, 5).map(([x, y]) => K.screw(x, y, 28, 1.3)));
  out.push(L([9, 13, 17, 21].map((z) => K.pane("left", 20, m.x + 5, m.x + 23, z, z + 1.8)).join(""), { tone: "lo" }));
  // springs under the plate
  for (const [x, y] of springs) { const X = TRAY.x + 6 + (x < 0 ? 0 : 94), Y = TRAY.y + y; out.push(K.post(X, Y, 6, 0, 2.4), K.post(X, Y, 2, 2.4, 9, { crease: "none" }), L([4, 6.2, 8.4, 10.4].map((z) => k.ring(X, Y, 4.4, z, P, 20)).join(""), { tone: "mid" })); }
  return out.join("");
})();
/** The far post of the gate frame and the scale behind it. */
const RULE = box(12, -57, 40, 5, 1.4);
const FAR = (() => {
  const out = [K.slab(box(GX - 9, -58, 74, 14, 2), 0, 5), K.slab(RULE, 5, zOf(430) - 5, { tone: "hi" })], face = RULE.y + RULE.d, minor: string[] = [], major: string[] = [];
  for (let mv = 0; mv <= 400; mv += 20) (mv % 100 ? minor : major).push(k.segment([RULE.x + 0.4, face, zOf(mv)], [RULE.x + (mv % 100 ? 4 : 8), face, zOf(mv)], P));
  out.push(L(minor.join("")), L(major.join(""), { tone: "hi" }));
  for (const mv of [100, 200, 300, 400]) out.push(k.faceTextSvg(k.sideMatrix([RULE.x + 25, face], zOf(mv) - 4.8, P, "left"), (mv / 1000).toFixed(1), { size: 13.5, tone: "hi", anchor: "middle" }));
  out.push(K.post(GX, -50, 3, 5, BAR - 5, { crease: "none" }));
  return out.join("");
})();
/** The plate the balls sit on, with a low rim on the far sides. */
const PAN = (() => {
  const out = [K.slab(TRAY, PLATE_Z - 5, 5, { tone: "hi", bevel: 0.6 })];
  out.push(K.slab(box(TRAY.x, TRAY.y, TRAY.w, 3, 1), PLATE_Z, 7, { bevel: 0 }), K.slab(box(TRAY.x, TRAY.y, 3, TRAY.d, 1), PLATE_Z, 7, { bevel: 0 }));
  return out.join("");
})();
const RIM = K.slab(box(TRAY.x, TRAY.y + TRAY.d - 3, TRAY.w, 3, 1), PLATE_Z, 7, { bevel: 0 });
const LINK = (() => { const F = G.frameOf([0, 8, 14.5], [1, 0, 0], [0, 1, 0], [0, 0, 1]); return S(G.disc(-128, -124, 9, F, P, { bevel: 0.5 }), { tone: "hi" }) + S(G.disc(-124, TRAY.x, 2.4, F, P), { tone: "mid" }); })();

/* The gate: a tall leaf that slides behind a fixed one, hung from a screw on the bar above. */
const LEAF = K.slab(box(GX - 3, -46, 3, 92, 0.6), -39, 39, { tone: "hi", hue: "ochre", bevel: 0 });
const POINTER = K.slab(box(GX - 1, -50, 12, 4, 0.6), -3, 3, { tone: "hi", hue: "ochre", bevel: 0 });
const SCREW = (z: number) => K.post(GX - 1.5, 0, 1.6, z, BAR - z, { crease: "none" }) + L(k.knurl(GX - 1.5, 0, 1.6, z, BAR, 6, P), { tone: "faint" });
const NEAR = (() => {
  const out = [K.slab(box(GX, -46, 4, 92, 0.8), 0, FIXED, { tone: "hi", bevel: 0.4 })], x = GX + 4;
  for (const y of [-38, 0, 38]) out.push(k.dotsSvg([K.at([x, y, 8]), K.at([x, y, FIXED - 6])], { size: 0.9 }));
  out.push(L(K.pane("right", x, -42, 42, 12, FIXED - 10), { tone: "faint" }));
  return out.join("");
})();
const POST = K.slab(box(GX - 9, 45, 18, 13, 2), 0, 5) + K.post(GX, 50, 3, 5, BAR - 5, { crease: "none" }) + K.slab(box(GX - 6, -56, 12, 112, 2), BAR, 7, { tone: "hi", bevel: 0.5 }) + [-50, 50].map((y) => K.post(GX, y, 3.6, BAR + 7, 2)).join("") + K.post(GX, 0, 3, BAR + 7, 4);
const wheel = (a: number) => K.knurled(GX, 0, 12, BAR + 11, 4, 30) + L(k.lineOnTop([GX, 0], [GX + 9 * Math.cos(a), 9 * Math.sin(a)], BAR + 15, P), { tone: "hi", free: true });

/* The counting board: ten rows of ten holes. */
const BOARD = (() => {
  const out = [K.slab(box(GX + 8, -38, RACK.x - GX - 8, 76, 1), 0, 4, { tone: "lo", bevel: 0 }), K.slab(RACK, 0, RACK_Z, { tone: "hi", bevel: 0.8 })];
  out.push(`<path class="iso-hole" style="stroke:none" d="${HOP.map((_, i) => { const [x, y] = slot(i); return k.ring(x, y, 2.6, RACK_Z, P, 14); }).join("")}"/>`);
  return out.join("");
})();

const RP = (() => { const a = K.at([0, 0, 0]), b = K.at([0, 0, R]); return (a[1] - b[1]) / Math.cos(Math.PI / 6); })();
function Ball({ at }: { at: Point3 }) {
  const [x, y] = K.at([at[0], at[1], at[2] + R]);
  return <g><circle cx={x.toFixed(1)} cy={y.toFixed(1)} r={RP.toFixed(2)} fill="color-mix(in srgb,var(--ink-blue) 78%,var(--card))" stroke="color-mix(in srgb,var(--ink-blue) 55%,var(--ink))" strokeWidth={0.8} /><circle cx={(x - RP * 0.3).toFixed(1)} cy={(y - RP * 0.35).toFixed(1)} r={(RP * 0.3).toFixed(2)} fill="var(--card-strong)" opacity={0.75} /></g>;
}
const FLY = 0.2, volts = (mv: number) => `${(mv / 1000).toFixed(2)} V`;
/** Where leaker `i` is at clip time `t`: a hop whose top is over the gate, then down into its hole. */
function leaker(i: number, n: number, t: number): { at: Point3; over: boolean; done: boolean } | null {
  const go = n === 1 ? 0.45 : 0.06 + (0.7 * (i + START[i].late * 0.8)) / n, q = (t - go) / FLY;
  if (q <= 0) return null;
  const a = START[i], b = slot(i), top = zOf(HOP[i]) + 1;
  if (q >= 1) return { at: [b[0], b[1], RACK_Z - 2.6], over: true, done: true };
  const y = a.y + (b[1] - a.y) * q, half = 0.45;
  if (q < half) { const u = q / half; return { at: [a.x + (GX - a.x) * u, y, top - (top - PLATE_Z) * (1 - u) ** 2], over: false, done: false }; }
  const u = (q - half) / (1 - half);
  return { at: [GX + (b[0] - GX) * u, y, top - (top - RACK_Z + 2.6) * u * u], over: true, done: false };
}

export function LeakyGate() {
  const [mv, setMv] = useState(HIGH), [go, setGo] = useState(0), [seen, setSeen] = useState(false);
  const t = useClip(go, 4600), busy = t < 1, [g] = useEase([mv], 600);
  const n = countAt(mv), move = (x: number) => { if (busy || x === mv) return; setMv(Math.max(LOW, x)); setSeen(false); };
  const env = busy ? stage(t, 0, 0.05) - stage(t, 0.9, 1) : 0, shake = env * 1.3 * Math.sin(t * 2 * Math.PI * 46);
  const flying = seen || busy ? Array.from({ length: n }, (_, i) => leaker(i, n, t)) : [];
  const here = flying.filter((b) => b && !b.over), gone = flying.filter((b) => b && b.over), count = flying.filter((b) => b?.done).length;
  const ratio = leakAt(mv);
  return (
    <Plate title="Lower the gate a little, leak far more"
      controls={<><Btn main disabled={busy} onClick={() => { setSeen(true); setGo(go + 1); }}>Shake for a moment</Btn><Btn disabled={busy || mv - PER < LOW} onClick={() => move(mv - PER)}>Lower it 0.09 V</Btn><Btn disabled={busy || mv === HIGH} onClick={() => move(HIGH)}>Back to 0.40 V</Btn>
        <Range label="Gate height" value={mv} min={LOW} max={HIGH} step={10} show={volts(mv)} onChange={move} /></>}
      say={busy ? <><b>Shaking.</b> Heat makes every ball jiggle. Most hop low and a few hop high. Watch which ones clear the gate at {volts(mv)}.</>
        : !seen ? <><b>The gate is the threshold, now {volts(mv)}.</b> The switch is off, so every ball should stay on the left. Shake the plate and count what gets over. The shake stands for room temperature, so it is always the same.</>
        : <><b>Off, yet {n === 1 ? "1 ball" : `${n} balls`} got over a gate of {volts(mv)}.</b> {mv === HIGH ? "Lower the gate by 0.09 V and shake again." : <>That is {ratio < 10 && mv !== 310 ? "about " : ""}{ratio < 9.95 ? num(ratio, 1) : Math.round(ratio)} times the leak at 0.40 V, with the same shake. Every 0.09 V lower lets ten times more over.</>}{" "}
          The plate stands for about 28,000 balls, and only 80 are drawn. Every ball that gets over is drawn.</>}>
      <Scene w={W} h={H} label={`Balls on a shaking plate behind a gate set to ${volts(mv)}. The counting board holds ${count} ${count === 1 ? "ball" : "balls"}.`}>
        {(f) => <>
          <Art html={BACK} /><Art html={LINK} /><Art html={FAR} />
          <Art html={PAN} transform={shake ? k.translateAlong(P, [0, 0, shake]) : undefined} />
          {CROWD.map((b, i) => <Ball key={i} at={[b.x, b.y, PLATE_Z + shake + (busy ? env * b.hop * STEP * Math.abs(Math.sin((t * b.rate + b.phase) * 2 * Math.PI)) : 0)]} />)}
          <Art html={RIM} transform={shake ? k.translateAlong(P, [0, 0, shake]) : undefined} />
          {here.map((b, i) => <Ball key={i} at={b!.at} />)}
          <Art html={POINTER} transform={k.translateAlong(P, [0, 0, zOf(g)])} />
          <Art html={LEAF} transform={k.translateAlong(P, [0, 0, zOf(g)])} />
          <Art html={SCREW(zOf(g))} />
          <Art html={NEAR} /><Art html={BOARD} />
          {gone.map((b, i) => <Ball key={i} at={b!.at} />)}
          <Art html={POST} /><Art html={wheel((g / 90) * 2 * Math.PI)} />
          <Name at={K.at([-112, 62, -16])} f={f} dy={24}>Same shake</Name>
          <Name at={K.at([GX, -50, BAR + 9])} f={f} dy={-7} c="var(--ochre)">{`Gate ${volts(mv)}`}</Name>
          <Name at={K.at([52, 62, -16])} f={f} dy={24} c="var(--ink-blue)">{`Leaked: ${count}`}</Name>
        </>}
      </Scene>
    </Plate>
  );
}
