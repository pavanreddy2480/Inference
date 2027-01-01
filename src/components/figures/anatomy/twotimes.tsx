"use client";
/** Arithmetic and data movement start together and run side by side. A gate with two bolts opens only when both have arrived. */
import { useState } from "react";
import { Btn, fmt, Plate } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, k, kit, L, type Hue } from "@/components/iso/parts";

/* Peak dense FP16/BF16 tensor throughput and HBM bandwidth, from vendor datasheets (the chapter's own table). */
const CHIPS = [
  { id: "A100", peak: 312e12, bw: 2.039e12 }, { id: "H100", peak: 989e12, bw: 3.35e12 }, { id: "H200", peak: 989e12, bw: 4.8e12 },
  { id: "MI300X", peak: 1307e12, bw: 5.3e12 }, { id: "B200", peak: 2250e12, bw: 8e12 },
];
const JOBS = [
  { name: "Add tensors", long: "Add two tensors of 100M numbers", flops: 1e8, bytes: 6e8 },
  { name: "Decode, 1 user", long: "8B model, decode, 1 user", flops: 16e9, bytes: 16e9 },
  { name: "Decode, 64 users", long: "8B model, decode, 64 users", flops: 64 * 16e9, bytes: 16e9 + 64 * 2 * 4096 * 2 * 32 },
  { name: "Prefill", long: "8B model, prefill, 2,048 tokens", flops: 2048 * 16e9, bytes: 16e9 + 2048 * 4096 * 2 * 32 * 2 },
];
const big = (v: number, unit: string) => `${fmt(v).replace(/([A-Z])$/, " $1")}${unit}`;
const fmtTime = (s: number) => (s >= 1e-3 ? `${(s * 1e3).toFixed(s >= 1e-2 ? 1 : 2)} ms` : `${(s * 1e6).toFixed(s >= 1e-5 ? 1 : 2)} µs`);

const W = 640, H = 340;
const BENCH = box(-194, -64, 396, 128, 8);
const X0 = -98, LEN = 200, LEAST = 2, GATE = 134, KICK = 14; // the longer time always fills the 200 units of track
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [GATE, -58, 68], [-186, -56, 58]], W, H, { pad: 12, headroom: 10, azimuth: 62 });
const K = kit(P);
const LANES: { y: number; hue: Hue }[] = [{ y: -36, hue: "clay" }, { y: 36, hue: "ochre" }];
const TIMER = box(-188, -56, 57, 42, 3), TH = 46;

const lane = (y: number) => {
  const out = [K.slab(box(X0 - 30, y - 15, LEN + 36, 30, 2), 0, 4, { tone: "mid" })];
  for (const q of [-11, 8]) out.push(K.slab(box(X0 - 27, y + q, LEN + 28, 3, 0.8), 4, 3, { bevel: 0.3 }));
  out.push(K.slab(box(X0 - 30, y - 12, 4, 24, 1), 4, 9), D([K.at([X0 - 28, y - 7, 13]), K.at([X0 - 28, y + 7, 13])], { size: 0.6 }));
  // one mark on the near edge of the track for each tenth of the longer time
  const t = k.sideTicks(X0, X0 + LEN, LEN / 20, 2, y + 15, 4, [1.8, 4], P);
  return out.concat(L(t.minor, { tone: "mid" }), L(t.major, { tone: "hi" })).join("");
};
const BACK = (() => {
  const out = [K.bench(BENCH)];
  out.push(K.slab(k.insetPlan(TIMER, -3), 0, 4), K.slab(TIMER, 4, TH - 4, { tone: "hi", bevel: 0.8 }), L(k.planOutline(k.insetPlan(TIMER, 4), TH, P), { tone: "faint" }), ...k.corners(TIMER, 7).map(([x, y]) => K.screw(x, y, TH, 1.3)));
  out.push(`<path d="${K.pane("left", -14, -186, -133, 20, 39)}" class="iso-line" data-tone="mid" style="fill:var(--card)"/>`, L([9, 13].map((z) => K.pane("left", -14, -181, -157, z, z + 1.8)).join(""), { tone: "lo" }), K.post(-159.5, -35, 9, TH, 3));
  // rollers for the finished job, in the middle, through the gate
  out.push(K.slab(box(88, -15, 106, 30, 2), 0, 3));
  for (let x = 94; x < 190; x += 9) out.push(K.slab(box(x, -12, 5, 24, 1.4), 3, 3, { bevel: 0.3 }));
  return out.join("");
})();
const TRACK = LANES.map(({ y }) => lane(y));
const PLUNGER = K.post(-159.5, -35, 6, TH + 3, 7, { tone: "hi" });

/** The arithmetic truck carries a small press, the memory truck carries crates of numbers. */
const truck = (i: number) => {
  const { y, hue } = LANES[i], out = [K.slab(box(-25, y - 12, 25, 24, 2), 8, 4, { tone: "hi" })];
  for (const x of [-21, -8]) out.push(K.slab(box(x, y + 10, 6, 3, 1.4), 6.4, 4));
  if (!i) out.push(K.slab(box(-22, y - 9, 18, 18, 2), 12, 12, { tone: "hi", hue, bevel: 0.5 }), K.post(-13, y, 5, 24, 4), K.post(-13, y, 7, 28, 3, { tone: "hi" }));
  else for (const [x, d, z] of [[-22, -9, 12], [-12.5, -9, 12], [-22, 0.5, 12], [-12.5, 0.5, 12], [-17, -4, 20]]) out.push(K.slab(box(x, y + d, 8.5, 8.5, 0.8), z, 8, { tone: "hi", hue, bevel: 0 }));
  return out.join("") + K.post(-1.5, y, 2.4, 12, 6);
};
const TRUCKS = [truck(0), truck(1)];
const tape = (i: number, len: number) => (len > 9 ? K.slab(box(X0, LANES[i].y - 6, len - 8, 12, 0.3), 4, 1.6, { tone: "hi", hue: LANES[i].hue, bevel: 0 }) : "");
/** The stop sits where this track's time ends. A rod runs from it to the bolt on the gate. */
function rod(i: number, stop: number, kick: number) {
  const { y } = LANES[i], out: string[] = [], from = stop + 4 + kick;
  out.push(K.slab(box(stop, y - 7, 4, 14, 1), 4, 20, { tone: "hi" }));
  for (const x of [-60, -20, 20, 60]) if (x > stop + 12) out.push(K.slab(box(x, y - 4, 4, 8, 1), 4, 11));
  out.push(K.slab(box(from, y - 2.2, GATE - 5 + kick - from, 4.4, 1), 15, 4, { tone: "hi", bevel: 0.4 }), K.slab(box(112, y - 7, 8, 14, 1), 4, 11));
  return out.join("");
}
const BOLT = LANES.map(({ y, hue }) => K.slab(box(GATE - 6, y - 8, 15, 16, 1.4), 16, 6, { tone: "hi", hue, bevel: 0.5 }) + D([K.at([GATE - 2, y + 4, 22]), K.at([GATE + 5, y + 4, 22])], { size: 0.8 }));
const SEAT = LANES.map(({ y }) => K.slab(box(GATE + 8, y - 9, 18, 18, 1.4), 0, 15, { tone: "mid" }));
const BOOM = K.slab(box(GATE, -53, 6, 106, 1), 9, 6.6, { tone: "hi", bevel: 0.4 }) + D([-20, 0, 20].map((y) => K.at([GATE + 6, y, 12.4])), { size: 0.9 });
const upright = (y: number) => K.slab(box(GATE - 6, y - 6, 18, 12, 1.5), 0, 4) + K.slab(box(GATE - 1.5, y - 3, 9, 6, 1), 4, 56, { tone: "hi" });
const POSTS = [upright(-56), upright(56)];
const BEAM = K.slab(box(GATE - 3, -61, 12, 122, 2), 60, 7, { tone: "hi", bevel: 0.6 }) + [-56, 56].map((y) => K.screw(GATE + 3, y, 67, 1.5)).join("");
const CRATE = K.slab(box(-11, -11, 22, 22, 1.4), 6, 18, { tone: "hi", hue: "sage", bevel: 0.5 }) + L(K.pane("left", 11, -8, 8, 9, 21) + K.pane("right", 11, -8, 8, 9, 21), { tone: "mid" });

const RUN = 0.7;
export function LongerTime() {
  const [job, setJob] = useState(1), [chip, setChip] = useState(1), [half, setHalf] = useState(false), [go, setGo] = useState(0);
  const t = useClip(go, 5200), busy = t < 1, j = JOBS[job], c = CHIPS[chip];
  const real = [j.flops / c.peak, j.bytes / c.bw], slow = real[1] > real[0] ? 1 : 0, total = real[slow];
  const times = real.map((s, i) => (half && i !== slow ? s / 2 : s));
  const ran = LEN * Math.min(1, t / RUN), stops = times.map((s) => Math.max(LEAST, (s / total) * LEN)), tiny = (times[1 - slow] / total) * LEN < LEAST;
  const kick = stops.map((s) => stage(t, (s / LEN) * RUN, (s / LEN) * RUN + 0.04)), rise = stage(t, RUN + 0.05, RUN + 0.15), out = stage(t, RUN + 0.15, 1);
  const pick = (a: number, b: number, h: boolean) => { setJob(a); setChip(b); setHalf(h); setGo(go + 1); };
  const ratio = times[slow] / times[1 - slow], sums = [`${big(j.flops, "FLOP")} ÷ ${big(c.peak, "FLOP/s")}`, `${big(j.bytes, "B")} ÷ ${big(c.bw, "B/s")}`], names = ["Arithmetic", "Memory"];
  const clock = fmtTime(total * Math.min(1, t / RUN)), crate = <Art html={CRATE} transform={k.translateAlong(P, [115 + 62 * out, 0, 0])} />, waits = busy && ran >= stops[1 - slow] && ran < LEN;
  const side = (i: number) => <>
    <Art html={TRACK[i]} /><Art html={tape(i, Math.min(ran, stops[i]))} />
    <Art html={TRUCKS[i]} transform={k.translateAlong(P, [X0 + Math.min(ran, stops[i]), 0, 0])} /><Art html={rod(i, X0 + stops[i], KICK * kick[i])} /></>;
  return (
    <Plate title="The gate waits for the slower one"
      controls={<>
        <div className="flex w-full flex-wrap items-center gap-2" role="group" aria-label="Job">{JOBS.map((q, i) => <Btn key={q.name} on={job === i} onClick={() => pick(i, chip, false)}>{q.name}</Btn>)}</div>
        <div className="flex w-full flex-wrap items-center gap-2" role="group" aria-label="Chip">{CHIPS.map((q, i) => <Btn key={q.id} on={chip === i} onClick={() => pick(job, i, false)}>{q.id}</Btn>)}</div>
        <Btn main onClick={() => pick(job, chip, half)}>{busy ? "Start over" : "Run again"}</Btn><Btn on={half} onClick={() => pick(job, chip, !half)}>Halve the shorter time</Btn></>}
      say={busy
        ? <><b>{j.long}, on {/^[AHM]/.test(c.id) ? "an" : "a"} {c.id}.</b> {ran >= LEN ? "Both have arrived, so the gate can open." : waits ? `${names[1 - slow]} has arrived and its bolt is open. Now it waits.` : "Both trucks start together and run at the same speed."}</>
        : <>{half ? <><b>Halving the {slow ? "arithmetic" : "memory"} time gained nothing.</b> It fell from {fmtTime(real[1 - slow])} to {fmtTime(times[1 - slow])}, and the job still ends at {fmtTime(total)}.</>
          : <><b>{names[slow]} sets the time: {fmtTime(total)}.</b> That is {sums[slow]}. {names[1 - slow]} needs {sums[1 - slow]} = {fmtTime(times[1 - slow])}. {names[slow]} takes <b>{ratio < 10 ? ratio.toFixed(1) : Math.round(ratio).toLocaleString("en-US")} times longer</b>.</>}
          {tiny && ` At true scale the ${slow ? "arithmetic" : "memory"} truck would move only ${((100 * times[1 - slow]) / total).toFixed(2)}% of the way. It is drawn moving ${(100 * LEAST) / LEN}%.`}
          <span className="mt-2 block text-sm text-muted">{j.long}, {c.id}. {job ? "FP16 weights, and FLOPs ≈ 2 × 8B per token. " : ""}Track length is time. Best possible times, from datasheet peaks.</span></>}>
      <Scene w={W} h={H} label={`Two trucks on parallel tracks and a gate with two bolts. ${j.long} on ${c.id}: arithmetic takes ${fmtTime(times[0])}, memory takes ${fmtTime(times[1])}. The gate opens at ${fmtTime(total)}.`}>
        {(f) => <>
          <Art html={BACK} /><Art html={PLUNGER} transform={k.translateAlong(P, [0, 0, busy && t < RUN ? -4 : 0])} />
          <text transform={k.sideMatrix([-159.5, -14], 25, P, "left")} fontSize={clock.length > 7 ? 10.8 : 12.4} fontWeight={700} textAnchor="middle" fill="var(--ink)">{clock}</text>
          <Art html={POSTS[0]} />{side(0)}{rise < 1 && crate}{side(1)}
          <Art html={SEAT.join("")} /><Art html={BOOM} transform={k.translateAlong(P, [0, 0, 32 * rise])} /><Art html={BOLT[0]} transform={k.translateAlong(P, [KICK * kick[0], 0, 0])} />
          {rise >= 1 && crate}<Art html={BOLT[1]} transform={k.translateAlong(P, [KICK * kick[1], 0, 0])} />
          <Art html={POSTS[1]} /><Art html={BEAM} />
          <Name at={K.at([0, -50, 0])} f={f} dy={-40} c="var(--clay)">Arithmetic: {fmtTime(times[0])}</Name>
          <Name at={K.at([-90, 66, -16])} f={f} dy={26} c="var(--ochre)">Memory: {fmtTime(times[1])}</Name>
          <Name at={K.at([GATE, -60, 67])} f={f} dy={-10} a="start">Gate</Name>
          <Name at={[W - 6, K.at([196, -64, 0])[1]]} f={f} dy={-16} a="end" c="var(--sage)">{out > 0 ? "Done" : ""}</Name>
        </>}
      </Scene>
    </Plate>
  );
}
