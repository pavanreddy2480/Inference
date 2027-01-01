"use client";
/** Which fix helps? A water channel with two gates in a row, memory then math. The narrower gate sets how fast the mill wheel turns. */
import { useRef, useState, type ReactNode } from "react";
import { Btn, Plate } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S } from "@/components/iso/parts";
import type { Flat, Point3 } from "@/components/iso/iso-kit";

/* The roofline of an H100, for one 4,096 × 4,096 table of weights, the same operation as the dots on the roofline above. */
const P0 = 989e12, B0 = 3.35e12, N = 4096, RIDGE = P0 / B0;
type Job = "decode" | "prefill";
type Fix = "none" | "batch" | "bytes" | "h200" | "skip" | "fp8";
const TOKENS = { decode: 1, prefill: 2048 };
/** Jobs per second that the memory and the math could each do. The slower of the two is the real speed. */
function limits(job: Job, fix: Fix) {
  const many = fix === "batch" ? 64 : 1, T = TOKENS[job] * many;
  const weight = fix === "bytes" || fix === "fp8" ? 1 : 2, value = fix === "fp8" ? 1 : 2;
  const flops = 2 * N * N * T * (fix === "skip" ? 0.5 : 1), bytes = N * N * weight + 2 * N * T * value;
  return { memory: (many * (fix === "h200" ? 4.8e12 : B0)) / bytes, math: (many * (fix === "fp8" ? 1979e12 : P0)) / flops };
}
const speedOf = (job: Job, fix: Fix) => { const l = limits(job, fix); return Math.min(l.memory, l.math); };
const gain = (job: Job, fix: Fix) => speedOf(job, fix) / speedOf(job, "none");
const times = (v: number) => `${v >= 9.995 ? v.toFixed(0) : v.toFixed(2)}×`;

/* Gate openings. The ruler beside each gate has one notch for every doubling, and the first notch is the job's speed with no fix. */
const NOTCH = 4.2, FIRST = 6, HEAD = 48;
const open = (times: number) => FIRST + NOTCH * Math.log2(times);
/** [memory gate, math gate, water between them, water after them, multiple] at rest. */
const restOf = (job: Job, fix: Fix) => {
  const l = limits(job, fix), base = speedOf(job, "none"), a = open(l.memory / base), b = open(l.math / base);
  return [a, b, a <= b ? a : HEAD - 1, Math.min(a, b), gain(job, fix)];
};

const W = 640, H = 420;
const BENCH = box(-190, -46, 388, 100, 8);
const FL = 24, Y0 = -20, YF = 12, X0 = -140, X1 = 64, GATES = [-88, -8], GT = 7, TOP = 124;
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-166, -4, 104], [GATES[0], 0, TOP + 20]], W, H, { pad: 12, headroom: 16, azimuth: 60 });
const K = kit(P);
const hole = (d: string) => `<path class="iso-hole" d="${d}"/>`;
const faceY = (x: number, z: number, y = 0) => G.frameOf([x, y, z], [0, 1, 0], [1, 0, 0], [0, 0, -1]);

const TANK = { x: -164, y: -4, r: 25 };
const BACK = (() => {
  const out = [K.bench(BENCH, { ruler: true })];
  // tail tray under the wheel
  const tray = box(62, -28, 72, 48, 3);
  out.push(K.slab(tray, 0, 5), S(k.slabOf(k.insetPlan(tray, 4), 5, 0.4, P, 4), { tone: "hi", hue: "blue" }));
  // trestles that carry the channel
  for (const x of [-122, -66, -30, 30]) {
    for (const y of [-17, 9]) out.push(K.slab(box(x - 6, y - 5, 12, 10, 1.5), 0, 2.4, { tone: "lo" }), K.post(x, y, 3, 2.4, FL - 7));
    out.push(K.slab(box(x - 3.5, -23, 7, 38, 1), FL - 8, 4));
  }
  // the water tank: staves, two hoops, a lid, a level glass
  const { x, y, r } = TANK;
  out.push(K.post(x, y, r + 3, 0, 5), K.post(x, y, r, 5, 90, { tone: "hi" }), L(k.knurl(x, y, r, 5, 95, 34, P), { tone: "faint" }));
  for (const z of [16, 50, 82]) out.push(L(k.sideArc(x, y, r, z, P, 36) + k.sideArc(x, y, r, z + 3.4, P, 36), { tone: "mid" }));
  out.push(K.post(x, y, r + 2, 95, 3.4, { tone: "hi" }), L(k.ring(x, y, r - 4, 98.4, P, 48), { tone: "faint" }), K.post(x, y, 6, 98.4, 3), K.knurled(x, y, 4, 101.4, 4, 18));
  out.push(D([0, 1, 2, 3, 4, 5].map((i) => K.at([x + (r - 1.6) * Math.cos(i * 1.047), y + (r - 1.6) * Math.sin(i * 1.047), 98.4])), { size: 0.7 }));
  // a glass tube that shows how full the tank is
  out.push(K.post(x + 3, y + r + 3, 3.2, 20, 3), K.post(x + 3, y + r + 3, 2, 23, 48, { tone: "hi", hue: "blue" }), K.post(x + 3, y + r + 3, 2, 71, 6, { tone: "hi" }), K.post(x + 3, y + r + 3, 3.2, 77, 3));
  // channel: floor and far wall
  out.push(K.slab(box(X0, Y0 - 3, X1 - X0, YF - Y0 + 6, 0.5), FL - 4, 4, { tone: "hi" }), K.slab(box(X0, Y0 - 3, X1 - X0, 3, 0.4), FL, HEAD + 4, { bevel: 0 }));
  return out.join("");
})();
/** Near side of the channel: a sill, a rail and uprights, open between them so the water shows. */
const FRONT = (() => {
  const out = [K.slab(box(X0, YF, X1 - X0, 3, 0.3), FL - 4, 5, { bevel: 0 })];
  out.push(K.slab(box(X0, YF, 4, 3, 0.3), FL + 1, HEAD - 1, { bevel: 0 }));
  for (const x of [...GATES.map((g) => g - 10), X1 - 9]) {
    out.push(K.slab(box(x, YF, 9, 3, 0.3), FL + 1, HEAD - 1, { tone: "hi", bevel: 0 }));
    for (let i = 0; i <= 9; i++) { const z = FL + FIRST + NOTCH * i; out.push(L(k.segment([x + 9, YF + 3, z], [x + (i ? 4.6 : 0.4), YF + 3, z], P), { tone: i ? "mid" : "hi", free: true })); }
  }
  out.push(K.slab(box(X0, YF - 0.5, X1 - X0, 4, 0.4), FL + HEAD, 4, { tone: "hi", bevel: 0 }), D([-128, -60, -34, 24, 50].map((x) => K.at([x, YF + 3.5, FL + HEAD + 2])), { size: 0.7 }));
  return out.join("");
})();
const SHUTTER = 50;
const plate = (g: number, hue: "ochre" | "clay") => {
  const out = [K.slab(box(g, Y0, GT, YF - Y0, 0.3), 0, SHUTTER, { tone: "hi", hue, bevel: 0 })];
  out.push(L([10, 40].map((z) => k.segment([g + GT, Y0, z], [g + GT, YF, z], P)).join(""), { tone: "mid" }));
  out.push(D([-14, -4, 6].flatMap((y) => [5, 45].map((z) => K.at([g + GT, y, z]))), { size: 0.8 }));
  return out.join("");
};
const PLATES = [plate(GATES[0], "ochre"), plate(GATES[1], "clay")];
const RAIL = FL + HEAD + 4, MIDG = (g: number) => g + GT / 2, LUGS = [-12, 4];
const FAR_POST = GATES.map((g) => K.slab(box(MIDG(g) - 3, Y0 - 5, 6, 5, 0.6), FL - 4, TOP - FL + 4, { bevel: 0 }));
/** Head of a gate: the near post, a beam, two bearings and the drum that winds the chains. */
const HEADS = GATES.map((g) => {
  const x = MIDG(g), out = [K.slab(box(x - 3, YF - 1, 6, 5, 0.6), RAIL, TOP - RAIL, { bevel: 0 }), K.slab(box(x - 5, Y0 - 8, 10, YF - Y0 + 15, 1), TOP, 4, { tone: "hi" })];
  out.push(K.slab(box(x - 3, Y0 - 5, 6, 4, 0.5), TOP + 4, 10), S(G.disc(Y0 - 1, YF, 4, faceY(x, TOP + 10), P), { tone: "hi" }));
  out.push(K.slab(box(x - 3, YF, 6, 4, 0.5), TOP + 4, 10), S(G.disc(YF + 4, YF + 8, 2, faceY(x, TOP + 10), P), { tone: "mid" }));
  return out.join("");
});
const handwheel = (g: number, a: number) => {
  const F = faceY(MIDG(g), TOP + 10);
  return S(G.disc(YF + 8, YF + 11, 10, F, P), { tone: "hi" }) + L(G.circleOf(F, YF + 11, 7.6, P), { tone: "mid" }) + L(G.spokesOf(F, YF + 11, 2.4, 7.6, 5, P, { phase: a }), { tone: "mid" }) + S(G.disc(YF + 11, YF + 13, 2.4, F, P), { tone: "hi" });
};
const chains = (g: number, z: number) => LUGS.map((y) => {
  const x = g + GT + 0.8, top = TOP + 10, low = FL + z + SHUTTER - 3;
  return `<path d="${k.segment([x, y, low], [x, y, top], P)}" class="iso-line" data-tone="hi" style="stroke-width:2;stroke-dasharray:3 1.6"/>` + K.slab(box(g + GT, y - 2.5, 2, 5, 0.3), low - 3, 4, { tone: "hi", bevel: 0 });
}).join("");

/* Water. Each stretch is one block, and the lines in it drift while the machine runs. */
const pond = (x: number, w: number, h: number) => (h > 0.4 ? K.slab(box(x, Y0, w, YF - Y0, 0.2), FL, h, { tone: "hi", hue: "blue", bevel: 0, crease: "lo" }) : "");
const drift = (x0: number, x1: number, h: number, go: number) => [0.3, 0.68].map((q, i) => (h < 8 && i ? "" : `<path class="iso-line" data-tone="mid" data-free="true" d="${k.segment([x0 + 3, YF, FL + h * (h < 8 ? 0.5 : q)], [x1 - 3, YF, FL + h * (h < 8 ? 0.5 : q)], P)}" style="stroke-dasharray:9 13;stroke-dashoffset:${(i * 8 - go).toFixed(1)}"/>`)).join("");

/** Water going over the lip: a rounded sheet that gets thicker with the flow. */
const fall = (h: number) => {
  const w = 3 + h * 0.16, z = FL + h, c = Math.min(w, h), F = faceY(X1, 0);
  const poly: Flat[] = [[0, -5], [0, -z], ...[0, 1, 2, 3, 4, 5, 6].map((i) => { const q = (i * Math.PI) / 12; return [w - c + c * Math.sin(q), -(z - c + c * Math.cos(q))] as Flat; }), [w, -5]];
  return S(G.prismOf(F, poly, Y0 + 1, YF - 1, P), { tone: "hi", hue: "blue", crease: "lo" }) + L([-12, -4, 4].map((y) => k.segment([X1 + w, y, 5.4], [X1 + w, y, z - c], P)).join(""), { tone: "lo" });
};
/* The mill wheel: eight paddles between two discs. */
const MILL = { x: 97, z: 28, r: 15, y0: -16, y1: 6 }, HUB = faceY(MILL.x, MILL.z), PADS = 8;
const stand = (y: number) => K.slab(box(MILL.x - 8, y - 4, 16, 8, 1), 5, 3) + K.slab(box(MILL.x - 3, y - 2.5, 6, 5, 0.6), 8, MILL.z - 4, { bevel: 0 });
const mill = (a: number) => {
  const pt = (r: number, q: number, y: number): Point3 => [MILL.x + r * Math.sin(q), y, MILL.z + r * Math.cos(q)];
  const pads = Array.from({ length: PADS }, (_, i) => a + (i * 2 * Math.PI) / PADS).sort((p, q) => Math.sin(p) * 0.75 + Math.cos(p) * 0.5 - Math.sin(q) * 0.75 - Math.cos(q) * 0.5);
  const blade = (q: number) => { const c = Math.cos(q), s = Math.sin(q), t = 0.9, poly: Flat[] = [[12, -t], [22.4, -t], [22.4, t], [12, t]]; return S(G.prismOf(HUB, poly.map(([r, e]) => [r * s + e * c, -(r * c - e * s)] as Flat), MILL.y0 + 2, MILL.y1 - 2, P), { tone: "hi" }); };
  return S(G.disc(MILL.y0, MILL.y0 + 2, MILL.r, HUB, P), { tone: "mid" }) + pads.map(blade).join("") + S(G.disc(MILL.y1 - 2, MILL.y1, MILL.r, HUB, P), { tone: "hi" })
    + L(G.circleOf(HUB, MILL.y1, MILL.r - 3, P) + G.circleOf(HUB, MILL.y1, 5, P), { tone: "lo" }) + L(k.pathOf([K.at(pt(5, a, MILL.y1)), K.at(pt(MILL.r - 3, a, MILL.y1))]) + Array.from({ length: 5 }, (_, i) => k.segment(pt(5, a + ((i + 1) * Math.PI) / 3, MILL.y1), pt(MILL.r - 3, a + ((i + 1) * Math.PI) / 3, MILL.y1), P)).join(""), { tone: "mid" });
};
/* The speed meter, driven by a belt from the wheel's axle. */
const MET = box(130, -20, 62, 34, 3), SMALL = faceY(144, 16), YB = 15;
const METER = (() => {
  const out = [K.slab(k.insetPlan(MET, -3), 0, 4), K.slab(MET, 4, 62, { tone: "hi", bevel: 1 }), L(k.planOutline(k.insetPlan(MET, 4), 66, P), { tone: "faint" })];
  for (const [x, y] of k.corners(MET, 7)) out.push(K.screw(x, y, 66, 1.5));
  out.push(K.post(161, -3, 7, 66, 3), K.knurled(161, -3, 5, 69, 5, 22));
  out.push(L(K.pane("left", 14, 132.5, 189.5, 31, 61), { tone: "mid" }), L(K.pane("left", 14, 135.5, 186.5, 33.5, 58.5), { tone: "faint" }));
  out.push(hole([10, 14, 18, 22].map((z) => K.pane("left", 14, 162, 184, z, z + 1.8)).join("")), L([14, 22, 30, 38].map((z) => K.pane("right", 192, -14, 8, z, z + 2.4)).join(""), { tone: "lo" }));
  return out.join("");
})();
const pulleys = (a: number) => {
  const A = { x: MILL.x, z: MILL.z, r: 8 }, B = { x: 144, z: 16, r: 5 }, dx = B.x - A.x, dz = B.z - A.z, len = Math.hypot(dx, dz), base = Math.atan2(dz, dx), turn = Math.acos((A.r - B.r) / len);
  const tip = (c: typeof A, s: number): Point3 => [c.x + c.r * Math.cos(base + s * turn), YB + 3, c.z + c.r * Math.sin(base + s * turn)];
  const one = (F: typeof HUB, r: number, from: number, w: number) => S(G.disc(from, YB, 2, F, P), { tone: "mid" }) + S(G.disc(YB, YB + 4, r, F, P), { tone: "hi" }) + L(G.circleOf(F, YB + 4, r - 1.8, P), { tone: "lo" }) + L(G.spokesOf(F, YB + 4, 0, r - 1.8, 3, P, { phase: w }), { tone: "mid" });
  return one(HUB, A.r, 6, a) + one(SMALL, B.r, 14, (a * A.r) / B.r) + [1, -1].map((s) => `<path class="iso-line" data-tone="hi" d="${k.segment(tip(A, s), tip(B, s), P)}" style="stroke-width:2"/>`).join("");
};
const NEAR_STAND = stand(11), FAR_STAND = stand(-21);

const JOBS: Record<Job, string> = { decode: "Decode", prefill: "Prefill" };
const FIXES: [Fix, string][] = [["none", "No fix"], ["batch", "Batch 64"], ["bytes", "1-byte weights"], ["h200", "H200 memory"], ["skip", "Half the math"], ["fp8", "FP8 units"]];
const SAY: Record<Job, Record<Fix, ReactNode>> = {
  decode: {
    none: <><b>Decode for 1 user is memory-bound.</b> It does 1 FLOP per byte, far below the ridge of {RIDGE.toFixed(0)}. The memory gate lets little through, and the math gate has room for {RIDGE.toFixed(0)} times more. Each notch on a ruler is twice the flow, at peak speeds.</>,
    batch: <><b>{times(gain("decode", "batch"))} the tokens per second, for all 64 users together.</b> One read of the weights now serves everyone. Each user is no faster than before. (62, not 64, because every user also moves a few numbers of their own.)</>,
    bytes: <><b>2.00× the speed.</b> Each weight is 1 byte, not 2, so the same memory brings twice as many. This is quantization. Fusing operations also helps here, because it skips trips to memory.</>,
    h200: <><b>1.43× the speed.</b> 4.8 ÷ 3.35 = 1.43. The H200 has the same math units as the H100. Only its memory is faster, and that was the narrow gate.</>,
    skip: <><b>Still 1.00×.</b> Skipping half the math opens the math gate, but every weight is still read. That gate was never the narrow one.</>,
    fp8: <><b>2.00× the speed, but thanks to the bytes.</b> FP8 on the Tensor Cores opens both gates: 1 byte per number, not 2, and a peak of 1,979 TFLOP/s, not 989. Here only the memory gate mattered.</>,
  },
  prefill: {
    none: <><b>Prefill of 2,048 tokens is compute-bound.</b> It does about 1,000 FLOPs per byte, above the ridge of {RIDGE.toFixed(0)}. The math gate is the narrow one, so the water piles up behind it. Each notch on a ruler is twice the flow, at peak speeds.</>,
    batch: <><b>Still 1.00×.</b> Sixty-four prompts share one read of the weights, but they bring 64 times the math. The math gate was already full.</>,
    bytes: <><b>Still 1.00×.</b> The weights arrive sooner and then wait. We kept the math in BF16 here, so its gate did not move.</>,
    h200: <><b>Still 1.00×.</b> The H200 brings bytes 1.43 times as fast, but it has the same 989 TFLOP/s. For this job you would pay for nothing.</>,
    skip: <><b>2.00× the speed.</b> Half the FLOPs take half the time. A shorter prompt or a smaller model also means less math.</>,
    fp8: <><b>2.00× the speed, this time thanks to the math.</b> FP8 opens both gates, and 1,979 ÷ 989 = 2. The smaller bytes alone would have gained nothing.</>,
  },
};

export function WhichFix() {
  const [job, setJob] = useState<Job>("decode");
  const [fix, setFix] = useState<Fix>("none");
  const [run, setRun] = useState(0);
  const from = useRef(restOf("decode", "none"));
  const t = useClip(run, 3000);
  const goal = restOf(job, fix), a = from.current, mix = (i: number, p: number) => a[i] + (goal[i] - a[i]) * p;
  // gates first, then the water, then the wheel and its meter
  const g1 = mix(0, stage(t, 0, 0.35)), g2 = mix(1, stage(t, 0, 0.35)), mid = mix(2, stage(t, 0.2, 0.55)), end = Math.min(mix(3, stage(t, 0.25, 0.6)), g2), speed = 2 ** ((end - FIRST) / NOTCH);
  const now = [g1, g2, mid, end];
  const pick = (j: Job, x: Fix) => { from.current = now; setJob(j); setFix(x); setRun(run + 1); };
  const turns = Math.round(6 * (1 + Math.log2(Math.max(1, goal[4])))) / 6, spin = t < 1 ? 2 * Math.PI * turns * (t * 0.5 + 0.5 * t * t) : 0, flow = t * 150;
  const name = (g: number): [number, number] => K.at([MIDG(g), Y0 - 3, TOP + 14]);
  return (
    <Plate title="Only the narrow gate is worth opening"
      controls={<>
        <div className="flex w-full flex-wrap items-center gap-2"><span className="mr-1 text-[0.95rem] text-soft">Job:</span>{(Object.keys(JOBS) as Job[]).map((j) => <Btn key={j} on={j === job} onClick={() => pick(j, "none")}>{JOBS[j]}</Btn>)}</div>
        <div className="flex w-full flex-wrap items-center gap-2"><span className="mr-1 text-[0.95rem] text-soft">Fix:</span>{FIXES.map(([id, label]) => <Btn key={id} on={id === fix} onClick={() => pick(job, id)}>{label}</Btn>)}</div>
      </>}
      say={<div className="min-h-[6.5em] sm:min-h-[4.9em]">{t < 1 ? <><b>{JOBS[job]}{fix === "none" ? "." : `: ${FIXES.find(([id]) => id === fix)![1]}.`}</b> Watch which gate moves, and then watch the wheel.</> : SAY[job][fix]}</div>}>
      <Scene w={W} h={H} label={`A water channel with a memory gate, then a math gate, then a mill wheel. ${JOBS[job]}, ${FIXES.find(([id]) => id === fix)![1]}. The ${goal[0] <= goal[1] ? "memory" : "math"} gate is the narrow one. Speed ${times(goal[4])}.`}>
        {(f) => <>
          <Art html={BACK} />
          <Art html={pond(X0, GATES[0] - X0, HEAD - 1) + drift(X0, GATES[0] - 10, HEAD - 1, flow)} />
          <Art html={FAR_POST[0] + pond(GATES[0], GT, Math.min(g1, mid))} />
          <Art html={PLATES[0]} transform={k.translateAlong(P, [0, 0, FL + g1])} />
          <Art html={pond(GATES[0] + GT, GATES[1] - GATES[0] - GT, mid) + drift(GATES[0] + GT, GATES[1] - 10, mid, flow)} />
          <Art html={FAR_POST[1] + pond(GATES[1], GT, Math.min(g2, mid))} />
          <Art html={PLATES[1]} transform={k.translateAlong(P, [0, 0, FL + g2])} />
          <Art html={pond(GATES[1] + GT, X1 - GATES[1] - GT, end) + drift(GATES[1] + GT, X1 - 4, end, flow)} />
          <Art html={FRONT} />
          <Art html={fall(end)} />
          <Art html={FAR_STAND} /><Art html={mill(spin)} /><Art html={NEAR_STAND + METER} /><Art html={pulleys(spin)} />
          <Art html={k.faceTextSvg(k.sideMatrix([161, 14], 40.5, P, "left"), times(speed), { size: 18.5, tone: "hi", anchor: "middle" })} />
          {GATES.map((g, i) => <g key={g}><Art html={HEADS[i]} /><Art html={chains(g, i ? g2 : g1)} /><Art html={handwheel(g, (i ? g2 : g1) / 4)} /></g>)}
          <Name at={name(GATES[0])} f={f} dy={-9} c="var(--ochre)">Memory gate</Name>
          <Name at={[name(GATES[1])[0] + 14, name(GATES[1])[1]]} f={f} a="start" dy={6} c="var(--clay)">Math gate</Name>
          <Name at={[W - 6, K.at([161, -3, 76])[1]]} f={f} a="end" dy={-12}>Speed: {times(speed)}</Name>
          <Name at={K.at([-120, 54, -12])} f={f} dy={30} c="var(--ink-blue)">Water = work</Name>
        </>}
      </Scene>
    </Plate>
  );
}
