"use client";
/** Symmetric INT4 on a ruler with 16 notches. A screw stretches the notches, a press bar pushes eight pegs into the nearest ones, and the plumb lines keep the old places. */
import { useState } from "react";
import { Btn, num, Plate, Range, useEase } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S } from "@/components/iso/parts";
import type { Flat } from "@/components/iso/iso-kit";

/* The chapter's eight weights and its rule: scale = biggest size / 7, integer = round(weight / scale), kept between -8 and 7. */
const WTS = [-0.92, -0.41, -0.07, 0.18, 0.33, 0.6, 0.85, 1.31], BIG = 1.31, FIT = BIG / 7, LOOSE = 0.14;
const notchOf = (w: number, s: number) => Math.max(-8, Math.min(7, Math.round(w / s)));
const missOf = (w: number, s: number) => Math.abs(notchOf(w, s) * s - w);
const NOTCHES = Array.from({ length: 16 }, (_, i) => i - 8);

const W = 640, H = 416, U = 112, X = (v: number) => 8 + v * U;
const BENCH = box(-246, -34, 492, 92, 8);
const BEAM = { z: 122, h: 25, y: 5 };
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-232, -6, BEAM.z + BEAM.h], [222, -6, BEAM.z + BEAM.h]], W, H - 26, { pad: 9, headroom: 22, azimuth: 66 });
const K = kit(P);
const TOP = 54, LONG = 33, AXIS = 21, TIP = 46, TRAVEL = 18, PEG = 34; // top of the notch blocks, length of a scissor link, height of the scissors, and the pegs' heights

const ENDS = [-238, 214];
const foot = (x: number) => {
  const b = box(x, -12, 16, 20, 2);
  return K.slab(k.insetPlan(b, -2.5), 0, 4) + K.slab(b, 4, 56, { tone: "hi", bevel: 0.7, inner: L(k.sideSeam(b, 10, P, 4), { tone: "faint" }) }) + K.screw(x + 3.6, -8.4, 60, 1.1) + K.screw(x + 12.4, 4.4, 60, 1.1);
};
const TRAY = box(-230, 34, 460, 14, 2), CELL = 56, cellX = (i: number) => (i - 3.5) * CELL;
const BACK = [K.bench(BENCH), foot(ENDS[0]),
  // two rails that carry the notch blocks
  ...[-10, 3].map((y) => K.slab(box(-222, y, 436, 3, 0.6), 35, 5, { bevel: 0.3 }))].join("");
const RIGHT = foot(ENDS[1]);
const TRAY_ART = K.slab(TRAY, 0, 5, { tone: "hi" }) + WTS.map((_, i) => `<path class="iso-hole" d="${k.planOutline(box(cellX(i) - 23.5, 38.6, 47, 3.8, 1), 5, P)}"/>`).join("") + D([-226, 226].map((x) => K.at([x, 41, 5])), { size: 0.7 });
const BEAM_ART = (() => {
  const b = box(-240, -6, 470, BEAM.y + 6, 2), z = BEAM.z, marks = (big: boolean) => Array.from({ length: 40 }, (_, i) => i - 20).filter((i) => (i % 5 === 0) === big).map((i) => k.segment([X(i / 10), BEAM.y, z + 6], [X(i / 10), BEAM.y, z + (big ? 0 : 2.6)], P)).join("");
  return K.slab(b, z, BEAM.h, { tone: "hi", bevel: 0.8 }) + L(k.sideSeam(b, z + 6, P, 4), { tone: "faint" }) + L(marks(false)) + L(marks(true), { tone: "mid" })
    + ENDS.map((x) => K.post(x + 8, -1, 4.4, z + BEAM.h, 3)).join("");
})();
const digits = (size: number) => [-2, -1, 0, 1].map((v) => k.faceTextSvg(k.sideMatrix([X(v), BEAM.y], BEAM.z + 8.4, P, "left"), num(v, 0), { size, tone: "hi", anchor: "middle" })).join("");

/** One notch: a block that rides the rails, with a slot on top and a leg down to the scissors. */
const BLOCK = K.slab(box(-5, -13, 10, 21, 1), 40, TOP - 40, { tone: "hi", bevel: 0.4 }) + `<path class="iso-hole" d="${k.planOutline(box(-3.6, -11.6, 7.2, 16.4, 1.6), TOP, P)}"/>`
  + K.slab(box(-2.4, 8, 4.8, 1.8, 0.4), AXIS - 4, TOP - AXIS - 1, { bevel: 0 });
const ZERO = K.slab(box(-5, 8, 10, 2, 0.4), 0, TOP - 3, { bevel: 0, tone: "hi" }) + D([K.at([0, 10, 46])], { size: 0.9 });
const FRONT = (y: number) => G.frameOf([0, y, AXIS], [0, 1, 0], [1, 0, 0], [0, 0, -1]);
const [NEAR, NEARER] = [FRONT(10), FRONT(11.4)];
/** Scissor links between the notches. They keep every gap the same, however far the screw pulls. */
function scissors(s: number) {
  const step = s * U, up = Math.sqrt(LONG * LONG - step * step) / 2, out: string[] = [];
  for (const [F, sign] of [[NEAR, 1], [NEARER, -1]] as const) for (const i of NOTCHES) {
    const a: Flat = [X(i * s) - step / 2, -up * sign], b: Flat = [X(i * s) + step / 2, up * sign], ux = (b[0] - a[0]) / LONG, uz = (b[1] - a[1]) / LONG, q = 1.5;
    out.push(S(G.prismOf(F, [[a[0] - ux * q + uz * q, a[1] - uz * q - ux * q], [b[0] + ux * q + uz * q, b[1] + uz * q - ux * q], [b[0] + ux * q - uz * q, b[1] + uz * q + ux * q], [a[0] - ux * q - uz * q, a[1] - uz * q + ux * q]], 0, 1.2, P), { tone: "hi", crease: "lo" }));
  }
  out.push(D(NOTCHES.flatMap((i) => [K.at([X(i * s), 12.6, AXIS]), K.at([X((i + 0.5) * s), 12.6, AXIS + up]), K.at([X((i + 0.5) * s), 12.6, AXIS - up])]), { size: 0.75 }));
  return out.join("");
}
/** The screw that pulls the last notch, and its knob, which turns with the scale. */
const AXLE = G.frameOf([0, -2, 47], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
const thread = (s: number) => { const a = X(7 * s) + 5, F = AXLE; return S(G.disc(a, ENDS[1], 2.4, F, P), { tone: "mid" }) + L(Array.from({ length: Math.floor((ENDS[1] - a) / 3) }, (_, i) => k.segment([ENDS[1] - 3 * i - 1.2, 0.4, 48], [ENDS[1] - 3 * i - 2.4, 0.4, 45.6], P)).join(""), { tone: "lo", free: true }); };
const knob = (s: number) => S(G.disc(230, 233, 4, AXLE, P), { tone: "mid" }) + S(G.disc(233, 242, 11, AXLE, P, { bevel: 0.6 }), { tone: "hi", crease: "lo" }) + L(G.ribsOf(AXLE, 233, 242, 11, 30, P, { phase: s * 60 }), { tone: "lo" })
  + L(G.circleOf(AXLE, 242, 7.6, P), { tone: "faint" }) + L(G.spokesOf(AXLE, 242, 2.4, 7.6, 3, P, { phase: s * 60 }), { tone: "mid" });

/** The press bar slides on two posts. The pegs hang in it and can slide sideways. */
const POSTS = [-230, 222];
const post = (x: number, z0: number, z1: number) => K.post(x, -1, 3, z0, z1 - z0, { crease: "none" });
const press = (z: number) => POSTS.map((x) => post(x, 60, z)).join("") + K.slab(box(-224, -5, 440, 8, 1.4), z + 1, 8, { tone: "hi", bevel: 0.5 })
  + POSTS.map((x) => K.slab(box(x - 7, -8, 14, 14, 2), z, 10, { tone: "hi" }) + D([K.at([x, 6, z + 5])], { size: 0.8 }) + post(x, z + 10, BEAM.z)).join("");
const peg = (x: number, y: number, tip: number, free: boolean) => { const z = free ? tip : Math.max(TOP, tip), top = tip + PEG; return K.post(x, y, 3.3, z, top - z, { tone: "hi", hue: "clay", crease: "none" }) + K.post(x, y, 4.4, top - 5, 5, { tone: "hi", hue: "clay" }); };
const plumb = (w: number, on: boolean) => `<path class="iso-line" data-tone="hi" d="${k.segment([X(w), BEAM.y, BEAM.z], [X(w), BEAM.y, 60], P)}" style="stroke-width:${on ? 1.7 : 0.9}"/>` + K.post(X(w), BEAM.y, on ? 1.9 : 1.4, 61, 5, { tone: on ? "lo" : "mid" });
const tag = (i: number, q: number, up: number, size: number) => up < 0.03 ? "" : K.slab(box(cellX(i) - 21, 39.6, 42, 1.8, 0.4), 5, 27 * up, { tone: "hi", hue: "sage", bevel: 0 })
  + (up > 0.75 ? k.faceTextSvg(k.sideMatrix([cellX(i), 41.4], 5 + 27 * up - 20, P, "left"), num(q, 0), { size, tone: "hi", anchor: "middle" }) : "");

const NEXT = ["Choose the scale", "Push the pegs in", "Store the integers", "Read back and measure"];
export function SnapToRuler() {
  const [at, setAt] = useState(0); // 0 real weights, 1 scale chosen, 2 snapped, 3 stored, 4 read back
  const [s, setS] = useState(LOOSE);
  const [held, setHeld] = useState(LOOSE); // the scale the pegs were last snapped with
  const [pick, setPick] = useState(6);
  const [go, setGo] = useState(0);
  const [turned, setTurned] = useState(false); // did the reader turn the screw?
  const t = useClip(go, turned ? 1500 : 1300), busy = t < 1;
  const lifted = at < 2 || (turned && t < 0.5);
  const [scale, up] = useEase([s, lifted ? 1 : 0], 900), [tags] = useEase([at >= 3 && !lifted ? 1 : 0], 700), [bars] = useEase([at >= 4 && !lifted ? 1 : 0], 700);
  const fit = Math.abs(s - FIT) < 1e-6, q = WTS.map((w) => notchOf(w, lifted ? held : s)), slide = 1 - stage(up, 0.5, 0.95), tip = TIP + TRAVEL * up;
  const step = (n: number) => { setTurned(false); setAt(n); setS(n ? FIT : LOOSE); setHeld(FIT); setGo(go + 1); };
  const turn = (v: number) => { if (!busy) setHeld(s); setTurned(true); setS(v); setGo(go + 1); };
  const pegs = WTS.map((w, i) => ({ i, x: X(w) + (X(q[i] * scale) - X(w)) * slide, y: i && q[i] === q[i - 1] ? -1 - 7.6 * slide : -1 })).sort((a, b) => a.y - b.y || a.x - b.x);
  const w = WTS[pick], n = notchOf(w, s), miss = missOf(w, s), clamped = w > 7.5 * s || w < -8.5 * s, mean = WTS.reduce((a, v) => a + missOf(v, s), 0) / 8, lost = WTS.filter((v) => v > 7.5 * s || v < -8.5 * s).length;
  const S3 = num(s, 3), list = WTS.map((v) => num(notchOf(v, s), 0)).join(", ");
  const say = at === 0 ? <><b>Eight real weights hang at their true places.</b> Below them is a ruler with only 16 notches, numbered −8 to 7. That is all 4 bits can name. A screw sets how far apart the notches are.</>
    : at === 1 ? (busy ? <><b>The screw stretches the ruler.</b> Watch the last notch, number 7.</> : <><b>The scale is {S3}.</b> The biggest weight is {num(BIG, 2)}, and it should land in notch 7. So one notch is {num(BIG, 2)} ÷ 7 = {S3} wide.</>)
    : at === 2 ? (busy ? <><b>The bar comes down.</b> Each peg slides to the nearest notch.</> : <><b>Every peg sits in a notch.</b> Weight {num(w, 2)} ÷ {S3} = {num(w / s, 2)}, and the nearest whole number is <b>{num(n, 0)}</b>. The threads still hang at the true places.</>)
    : at === 3 ? <><b>Only these eight small integers are stored</b>, plus the one scale {S3}: {list}. Each integer takes 4 bits.</>
    : busy && turned ? <><b>The bar lifts and the notches move.</b> One notch is now {S3} wide. Then the pegs go back in.</>
    : <><b>{num(w, 2)} reads back as {num(n, 0)} × {S3} = {num(n * s, 3)}.</b> {clamped ? <>The ruler ends at {num((n * s), 2)}, so this peg was stopped at the last notch. That is <b>clamping</b>, and the error is <b>{num(miss, 3)}</b>.</> : <>The rounding error is <b>{num(miss, 3)}</b>. {lost ? `But peg ${num(BIG, 2)} was stopped at the last notch.` : ""} A peg that finds its notch never moves more than half a notch, here {num(s / 2, 3)}.</>} Average error of the eight: {num(mean, 3)}.{fit ? "" : lost ? " The ruler is too short." : s > FIT ? " The ruler is longer than it needs to be, so its notches are coarse." : ""}</>;
  return (
    <Plate title="Sixteen notches for every weight"
      controls={<>
        {at < 4 ? <Btn main disabled={busy} onClick={() => step(at + 1)}>{NEXT[at]}</Btn> : <Btn disabled={fit || busy} onClick={() => turn(FIT)}>Fit the biggest weight</Btn>}
        <Btn disabled={busy || at === 0} onClick={() => step(at - 1)}>Back</Btn>{at > 1 && <Btn disabled={busy} onClick={() => step(0)}>Start over</Btn>}
        {at === 4 && <Range label="Turn the screw" value={s} min={0.12} max={0.25} step={0.01} onChange={turn} show={S3} />}
        <Range label="Look at weight" value={pick} min={0} max={7} onChange={setPick} show={num(w, 2)} />
      </>} say={say}>
      <Scene w={W} h={H} label={`A ruler with 16 notches, ${S3} apart, under eight pegs. ${at < 2 ? "The pegs hang at their true places." : `The pegs sit in notches ${list}.`}${at === 4 ? ` The chosen weight ${num(w, 2)} has an error of ${num(miss, 3)}.` : ""}`}>
        {(f) => <>
          <Art html={BACK} />
          {NOTCHES.map((i) => <Art key={i} html={BLOCK} transform={k.translateAlong(P, [X(i * scale), 0, 0])} />)}
          <Art html={thread(scale)} />
          <Art html={RIGHT} /><Art html={knob(scale)} />
          <Art html={ZERO} transform={k.translateAlong(P, [X(0), 0, 0])} /><Art html={scissors(scale)} />
          <Art html={pegs.map((p) => peg(p.x, p.y, tip, tip > TOP)).join("")} />
          <Art html={press(tip + PEG)} />
          <Art html={BEAM_ART} /><Art html={digits(+Math.min(20, 12.5 * f).toFixed(1))} />
          <Art html={WTS.map((v, i) => plumb(v, i === pick)).join("")} />
          {bars > 0.02 && <Art html={WTS.map((v, i) => { const a = X(v), b = X(q[i] * scale), d = Math.abs(b - a) * bars; return d < 0.3 ? "" : K.slab(box(b > a ? a : a - d, BEAM.y - 0.4, d, 3.4, 0), TOP + 0.2, 6, { tone: "hi", hue: "ochre", bevel: 0 }); }).join("")} />}
          <Art html={TRAY_ART} /><Art html={WTS.map((_, i) => tag(i, q[i], tags * (i === pick ? 1.22 : 1), +Math.min(23, 15 * f).toFixed(1))).join("")} />
          <Name at={K.at([X(w), -6, BEAM.z + BEAM.h])} f={f} dy={-20} c="var(--clay)">Weight {num(w, 2)}</Name>
          <Name at={[W - 4, H - 8]} f={f} a="end">Scale {num(scale, 3)}</Name>
          {at < 4 && <Name at={[4, H - 8]} f={f} a="start">{at === 3 ? "Stored integers" : "16 notches"}</Name>}
          {at === 4 && !busy && <Name at={[4, H - 8]} f={f} a="start" c="var(--ochre)">{num(w, 2)} is off by {num(miss, 3)}</Name>}
        </>}
      </Scene>
    </Plate>
  );
}
