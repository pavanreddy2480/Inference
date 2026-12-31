"use client";
/** A chart recorder: one pen per token. An RNN's pens write one after another, a transformer reading a prompt writes with all of them at once. */
import { useState } from "react";
import { Btn, Plate, Range } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S } from "@/components/iso/parts";

type Mode = "rnn" | "tf";
type Job = { mode: Mode; n: number };
/* One step of the RNN is one ruler mark. The transformer's step is drawn 1.4 marks long: longer, but only once. Both lengths are for the idea. */
const MOST = 12, WIDE_STEP = 1.4;
const lengthOf = (j: Job) => (j.mode === "rnn" ? j.n : WIDE_STEP);
const stepsOf = (j: Job) => (j.mode === "rnn" ? j.n : 1);

const W = 640, H = 396;
const BENCH = box(-152, -86, 352, 178, 8);
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [136, -66, 82]], W, H, { pad: 12, headroom: 14, azimuth: 60 });
const K = kit(P);
const U = 17.5, X0 = -106, TOP = 18, LANE = 8.6, Y0 = -52, PX0 = -118, PX1 = 130, PARK = 134;
const laneY = (i: number) => Y0 + (i + 0.5) * LANE, xAt = (step: number) => X0 + step * U;
const ROLL = 8.5, ROLL_Z = TOP - ROLL, roll = (x: number) => G.frameOf([x, 0, ROLL_Z], [0, 1, 0], [1, 0, 0], [0, 0, -1]);
const LEFT = PX0 - 2, RIGHT = PX1 + 2;

const bracket = (x: number, y: number) => K.slab(box(x - 7, y, 14, 5, 1), 0, ROLL_Z + 5, { tone: "hi" }) + S(G.disc(y + 5, y + 7, 3.4, roll(x), P), { tone: "mid" });
const rail = (y: number) => K.slab(box(-140, y, 288, 5, 1), 0, 4, { bevel: 0.4 }) + [-140, 143].map((x) => K.slab(box(x, y - 2, 5, 9, 1), 0, 9) + K.screw(x + 2.5, y + 2.5, 9, 1.2)).join("");
/** A paper roll lying between its two brackets. The holes in its end turn with it. */
const rollOf = (x: number, turn: number) => {
  const F = roll(x), holes = Array.from({ length: 5 }, (_, i) => G.circleOf(G.frameOf(G.pointOf(F, 57, 5.4, turn + (i / 5) * 2 * Math.PI), [0, 1, 0], [1, 0, 0], [0, 0, -1]), 0, 1.3, P)).join("");
  return S(G.disc(-54, 54, ROLL, F, P), { tone: "hi", crease: "lo" }) + S(G.disc(54, 57, ROLL + 1, F, P, { bevel: 0.4 }), { tone: "mid" }) + `<path class="iso-hole" d="${holes}"/>`;
};
const BACK = K.bench(BENCH, { ruler: true }) + rail(-76) + bracket(LEFT, -62);
const TABLE = (() => {
  const t = box(PX0, -60, PX1 - PX0, 132, 1.5), out = [K.slab(k.insetPlan(t, -2), 0, 4), K.slab(t, 4, TOP - 4.6, { tone: "hi", bevel: 0.6 })];
  // vents and a drawer on the front, and the ruler that counts RNN steps
  for (let i = 0; i < 9; i++) out.push(L(K.pane("left", 72, -106 + i * 6, -103 + i * 6, 7, 14), { tone: "lo" }));
  out.push(L(K.pane("left", 72, 20, 116, 6, 15), { tone: "mid" }), K.slab(box(60, 72, 16, 3, 1), 9, 3));
  const strip = box(X0 - 4, 55, MOST * U + 8, 15, 1);
  out.push(K.slab(strip, TOP - 0.6, 1, { tone: "mid", bevel: 0 }));
  for (let i = 0; i <= MOST; i++) out.push(L(k.lineOnTop([xAt(i), 55.4], [xAt(i), 60], TOP + 0.4, P), { tone: "mid" }));
  for (let i = 1; i <= MOST; i++) out.push(k.faceTextSvg(k.topMatrix([xAt(i - 0.5), 68.4], TOP + 0.4, P), String(i), { size: 13, tone: "hi", anchor: "middle" }));
  return out.join("");
})();
const NEAR = bracket(LEFT, 57) + bracket(RIGHT, 57);
/** The paper: a printed grid, one lane per token, that travels when the paper is wound on. */
const paper = (shift: number) => {
  const out = [K.slab(box(PX0, Y0 - 2, PX1 - PX0, MOST * LANE + 4, 0.2), TOP - 0.6, 0.6, { tone: "hi", bevel: 0 })], lines: string[] = [];
  for (let i = 0; i <= MOST; i++) lines.push(k.lineOnTop([PX0, Y0 + i * LANE], [PX1, Y0 + i * LANE], TOP, P));
  for (let x = X0 - (shift % U); x < PX1; x += U) if (x > PX0) lines.push(k.lineOnTop([x, Y0 - 2], [x, Y0 + MOST * LANE + 2], TOP, P));
  return out.join("") + L(lines.join(""), { tone: "faint" });
};
/** Ink on the paper after `done` steps of writing, wound on by `shift`. */
const ink = (j: Job, done: number, shift: number) => Array.from({ length: j.n }, (_, i) => {
  const from = j.mode === "rnn" ? i : 0, long = Math.min(j.mode === "rnn" ? 1 : WIDE_STEP, done - from), a = Math.max(PX0, xAt(from) - shift), b = xAt(from + long) - shift;
  return long <= 0 || b - a < 0.6 ? "" : K.slab(box(a, laneY(i) - 3.7, +(b - a).toFixed(2), 7.4, 0.6), TOP, 1, { tone: "hi", hue: "clay", bevel: 0 });
}).join("");
const MARKER = K.slab(box(-2, 53, 4, 21, 0.8), TOP + 0.6, 3, { tone: "hi", hue: "clay", bevel: 0 }) + K.post(0, 76, 3.4, TOP - 1, 5);

/* The gantry, built with its pen tips at x = 0. The beam lies behind the pens. */
const BEAM = 44;
const foot = (y: number) => K.slab(box(-16, y - 5, 20, 10, 1.5), 4, 5, { tone: "hi" }) + K.screw(0, y, 9, 1.2) + K.slab(box(-13, y - 2.5, 8, 5, 1), 9, BEAM - 9, { crease: "none" });
const G_BACK = foot(-73.5);
const G_BEAM = (() => {
  const b = box(-14, -80, 10, 166, 1.6), out = [K.slab(b, BEAM, 10, { tone: "hi", bevel: 0.6 })];
  out.push(L(Array.from({ length: 13 }, (_, i) => k.lineOnTop([-14, Y0 + i * LANE], [-10.5, Y0 + i * LANE], BEAM + 10, P)).join(""), { tone: "lo" }), K.screw(-9, -73.5, BEAM + 10, 1.8), K.screw(-9, 66, BEAM + 10, 1.8));
  return out.join("");
})();
const CUP = K.post(-9, 79.5, 4.6, BEAM + 10, 2.4), G_FOOT = foot(79.5);
const UP = 8, PEN_TOP = 40;
const pen = (used: boolean) => { const hue = used ? "clay" as const : undefined;
  return K.slab(box(-4, -2.4, 3, 4.8, 0.4), 28, 5, { bevel: 0 }) + K.post(0, 0, 0.8, 0, 5) + K.post(0, 0, 1.6, 5, 5) + K.post(0, 0, 2.7, 10, PEN_TOP - 13, { tone: "hi", hue }) + K.post(0, 0, 3.2, PEN_TOP - 3, 3, { tone: "hi", hue }); };
const PEN = { on: pen(true), off: pen(false) };
const BEAD = S(k.cylinder(0, 0, 3.9, 0, 4.4, P, 28, 0.8), { tone: "hi", hue: "ochre" });
const COUNTER = (() => {
  const b = box(156, 28, 38, 32, 3), out = [K.slab(k.insetPlan(b, -3), 0, 4), K.slab(b, 4, 38, { tone: "hi", bevel: 1 })];
  out.push(...k.corners(b, 5).map(([x, y]) => K.screw(x, y, 42, 1.2)), K.post(175, 44, 6, 42, 3), L(k.knurl(175, 44, 6, 42, 45, 24, P), { tone: "lo" }));
  out.push(`<path d="${K.pane("left", 60, 160, 190, 11, 36)}" class="iso-line" data-tone="mid" style="fill:var(--card)"/>`, D([[162, 8], [188, 8]].map(([x, z]) => K.at([x, 60, z])), { size: 0.6 }));
  out.push(L([12, 17, 22, 27].map((z) => K.pane("right", 194, 35, 53, z, z + 2)).join(""), { tone: "lo" }));
  return out.join("");
})();

const STEP_MS = 380, LEAD = 900, TAIL = 540;
const msOf = (j: Job) => LEAD + lengthOf(j) * STEP_MS + TAIL;
export function LineOrBlock() {
  const [job, setJob] = useState<Job>({ mode: "rnn", n: 6 });
  const [old, setOld] = useState<Job>(job);
  const [go, setGo] = useState(0);
  const ms = msOf(job), t = useClip(go, ms), busy = t < 1, at = t * ms, long = lengthOf(job), rnn = job.mode === "rnn";
  const run = (next: Job) => { setOld(job); setJob(next); setGo(go + 1); };
  // wind the old chart away and bring the pens back, write, then park the pens at the end
  const lead = stage(at, 0, LEAD - 160), wound = (Math.ceil(lengthOf(old)) + 1) * U * lead, done = busy ? Math.max(0, Math.min(long, (at - LEAD) / STEP_MS)) : long;
  const off = stage(at, LEAD + long * STEP_MS + 60, ms), end = xAt(long);
  const gx = +(!busy ? PARK : at < LEAD ? PARK + (X0 - PARK) * lead : xAt(done) + (PARK - end) * off).toFixed(2);
  const down = (i: number) => (!busy ? 0 : rnn ? stage(at, LEAD + i * STEP_MS - 70, LEAD + i * STEP_MS) - stage(at, LEAD + (i + 1) * STEP_MS, LEAD + (i + 1) * STEP_MS + 70) : stage(at, LEAD - 120, LEAD) - stage(at, LEAD + long * STEP_MS, LEAD + long * STEP_MS + 100));
  // the hidden state rides on the pen that writes, and is handed to the next one
  const turn = Math.min(job.n - 1, Math.floor(done)), hop = rnn && turn > 0 && busy ? stage(done - turn, 0, 0.35) : 1;
  const holder = busy && at < LEAD ? 0 : turn, beadY = laneY(holder) - LANE * (1 - hop), beadZ = TOP + 1 + PEN_TOP + UP * (1 - (rnn ? down(holder) : 0)) * hop + UP * (1 - hop) * 0.6 + 7 * Math.sin(Math.PI * hop);
  const count = !busy ? stepsOf(job) : at < LEAD ? 0 : rnn ? Math.min(job.n, Math.floor(done) + 1) : 1;
  const marker = busy && at < LEAD ? xAt(lengthOf(old)) + (X0 - xAt(lengthOf(old))) * lead : xAt(done);
  return (
    <Plate title="One long line, or one wide block"
      controls={<><Btn on={rnn} disabled={busy} onClick={() => run({ ...job, mode: "rnn" })}>RNN</Btn><Btn on={!rnn} disabled={busy} onClick={() => run({ ...job, mode: "tf" })}>Transformer</Btn><Btn disabled={busy} onClick={() => run(job)}>Run again</Btn>
        <Range label="Tokens" min={2} max={MOST} value={job.n} onChange={(n) => { setOld({ ...job, n }); setJob({ ...job, n }); if (busy) setGo(go + 1); }} /></>}
      say={busy
        ? rnn ? <><b>RNN.</b> One pen writes while the others wait. The next pen needs the hidden state, the gold bead, before it can start.</> : <><b>Transformer reading a prompt.</b> No pen waits for a hidden state, so the gold bead stays parked. Watch all the pens.</>
        : rnn ? <><b>{job.n} tokens, {job.n} steps, one after another.</b> The work is one long thin line, and every extra token makes it longer. This is one layer. The lengths are drawn for the idea.</>
        : <><b>{job.n} tokens, 1 step.</b> The work is one wide block. This step takes a bit longer than an RNN step, but it happens only once. This is one layer, reading a prompt. The lengths are drawn for the idea.</>}>
      <Scene w={W} h={H} label={`A chart recorder with twelve pens over a strip of paper, ${job.n} of them in use, one for each token. ${busy ? "It is writing." : rnn ? `The marks form a staircase: ${job.n} steps, one after another.` : `The marks form one block: all ${job.n} tokens in one step.`}`}>
        {(f) => <>
          <Art html={BACK} /><Art html={rollOf(LEFT, -(busy ? wound : 0) / ROLL)} /><Art html={TABLE} /><Art html={rollOf(RIGHT, -(busy ? wound : 0) / ROLL)} />
          <Art html={paper(busy ? wound : 0)} />
          {busy && lead < 1 && <Art html={ink(old, lengthOf(old), wound)} />}
          <Art html={ink(job, done, 0)} />
          <Art html={MARKER} transform={k.translateAlong(P, [marker, 0, 0])} />
          <Art html={NEAR} /><Art html={RAIL_NEAR} />
          <g transform={k.translateAlong(P, [gx, 0, 0])}>
            <Art html={G_BACK} /><Art html={G_FOOT} /><Art html={G_BEAM} />
            {Array.from({ length: MOST }, (_, i) => <Art key={i} html={i < job.n ? PEN.on : PEN.off} transform={k.translateAlong(P, [0, laneY(i), TOP + 1 + UP * (1 - down(i))])} />)}
            <Art html={CUP} />
            <Art html={BEAD} transform={k.translateAlong(P, rnn ? [0, beadY, beadZ] : [-9, 79.5, BEAM + 12.4])} />
          </g>
          <Art html={COUNTER} />
          <text transform={k.sideMatrix([175, 60], 16, P, "left")} fontSize={21} fontWeight={700} textAnchor="middle" fill="var(--ink)">{count}</text>
          <Name at={K.at([200, 40, -16])} f={f} dy={24}>Steps: {count}</Name>
          {!busy && <Name at={[505, K.at([PARK, -66, 82])[1]]} f={f} dy={-8}>One pen per token</Name>}
          {!busy && <Name at={[14, K.at([-90, 92, -16])[1]]} f={f} dy={24} a="start" c="var(--clay)">{rnn ? "One long line" : "One wide block"}</Name>}
        </>}
      </Scene>
    </Plate>
  );
}
const RAIL_NEAR = rail(77);
