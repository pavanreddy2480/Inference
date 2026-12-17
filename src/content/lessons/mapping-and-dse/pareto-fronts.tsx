"use client";
import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Slider, Svg, Label, Tex, DataTable, palette } from "@/components/kit";

type Pt = { lat: number; e: number; P: number; buf: number; bw: number; T: number; mem: boolean };
const DR: Record<number, number> = { 16: 250, 32: 200, 64: 160, 128: 120, 256: 90, 512: 60 }; // DRAM energy/word, relative units (faster memory is more efficient per access)

/** Toy analytical model of one FFN GEMM (K=4096, N=11008, FP16) on a P×P array at 1 GHz. */
function evaluate(P: number, buf: number, bw: number, M: number): Pt {
  const K = 4096, N = 11008, B = 2;
  let T = 4;
  while (3 * (T * 2) ** 2 * B <= buf * 1024 && T * 2 <= 1024) T *= 2;
  const Tm = Math.min(T, M), Tn = Math.min(T, N);
  const macs = M * K * N;
  const dram = M * K * Math.ceil(N / Tn) + K * N * Math.ceil(M / Tm) + M * N;
  const comp = Math.ceil(M / P) * Math.ceil(N / P) * K;
  const memc = (dram * B) / bw;
  const lat = Math.max(comp, memc) / 1e9;
  const eBuf = 4.5 * Math.sqrt(buf / 64);
  const units = macs * (4 + 0.06 * P) + ((2 * macs) / P) * eBuf + dram * DR[bw];
  const stat = (P * P * 3e-3 + buf * 0.1e-3 + bw * 8e-3) * lat;
  return { lat: lat * 1e3, e: (units * 0.25e-12 + stat) * 1e3, P, buf, bw, T, mem: memc > comp };
}

function space(M: number) {
  const pts: Pt[] = [];
  for (const P of [8, 16, 32, 64, 128, 256]) for (const b of [32, 64, 128, 256, 512, 1024, 2048, 4096]) for (const bw of [16, 32, 64, 128, 256, 512]) pts.push(evaluate(P, b, bw, M));
  const front = pts.filter((p) => !pts.some((q) => q !== p && q.lat <= p.lat && q.e <= p.e && (q.lat < p.lat || q.e < p.e))).sort((a, b) => a.lat - b.lat);
  return { pts, front };
}

function ticks(lo: number, hi: number) {
  const out: number[] = [];
  for (let e = Math.floor(Math.log10(lo)); e <= Math.ceil(Math.log10(hi)); e++) for (const m of [1, 2, 5]) { const v = m * 10 ** e; if (v >= lo * 0.999 && v <= hi * 1.001) out.push(v); }
  return out;
}

function Explorer() {
  const [M, setM] = useState(512);
  const [pos, setPos] = useState(100);
  const { pts, front } = useMemo(() => space(M), [M]);
  const W = 620, H = 330, L = 56, R = 14, T = 14, Bm = 46;
  const lo = Math.min(...pts.map((p) => p.lat)), hi = Math.max(...pts.map((p) => p.lat));
  const elo = Math.min(...pts.map((p) => p.e)), ehi = Math.max(...pts.map((p) => p.e));
  const X = (v: number) => L + ((Math.log10(v) - Math.log10(lo)) / (Math.log10(hi) - Math.log10(lo))) * (W - L - R);
  const Y = (v: number) => T + (1 - (Math.log10(v) - Math.log10(elo)) / (Math.log10(ehi) - Math.log10(elo))) * (H - T - Bm);
  const budget = lo * (hi / lo) ** (pos / 100);
  const ok = front.filter((p) => p.lat <= budget);
  const pick = ok.length ? ok.reduce((a, b) => (b.e < a.e ? b : a)) : front[0];
  const line = front.map((p, i) => `${i ? "L" : "M"} ${X(p.lat)} ${Y(p.e)}`).join(" ");
  const btn = (v: number, l: string) => (
    <button key={v} onClick={() => setM(v)} className={`rounded-full px-3 py-1 ${M === v ? "bg-[var(--card-strong)] text-ink shadow-sm" : "text-muted"}`}>{l}</button>
  );
  return (
    <div>
      <div className="mb-3 inline-flex rounded-full border border-line bg-sunken p-1 text-sm">{btn(512, "Prefill (512 tokens)")}{btn(1, "Decode (1 token)")}</div>
      <Svg w={W} h={H} label="Scatter of design points: latency versus energy, with the Pareto front highlighted">
        {ticks(lo, hi).map((v) => (<g key={`x${v}`}><line x1={X(v)} x2={X(v)} y1={T} y2={H - Bm} stroke={palette.line} strokeOpacity={0.3} /><Label x={X(v)} y={H - Bm + 16} size={11}>{v < 1 ? v.toFixed(2) : v}</Label></g>))}
        {ticks(elo, ehi).map((v) => (<g key={`y${v}`}><line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke={palette.line} strokeOpacity={0.3} /><Label x={L - 6} y={Y(v) + 4} anchor="end" size={11}>{v}</Label></g>))}
        <Label x={(L + W - R) / 2} y={H - 8} size={12} bold>Latency (ms, log)</Label>
        <text transform={`translate(13 ${(T + H - Bm) / 2}) rotate(-90)`} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.muted}>Energy (mJ, log)</text>
        <motion.rect animate={{ width: Math.max(0, X(budget) - L) }} x={L} y={T} height={H - T - Bm} fill={palette.sage} fillOpacity={0.08} />
        {pts.map((p, i) => <circle key={i} cx={X(p.lat)} cy={Y(p.e)} r={3} fill={p.mem ? palette.blue : palette.clay} fillOpacity={0.35} />)}
        <path d={line} fill="none" stroke={palette.ink} strokeWidth={2} />
        {front.map((p, i) => <circle key={i} cx={X(p.lat)} cy={Y(p.e)} r={4.5} fill={palette.card} stroke={palette.ink} strokeWidth={1.8} />)}
        <motion.circle animate={{ cx: X(pick.lat), cy: Y(pick.e) }} r={8} fill={palette.sage} fillOpacity={0.5} stroke={palette.sage} strokeWidth={2.5} />
      </Svg>
      <div className="mt-1 flex justify-center gap-5 text-xs text-muted">
        <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-full" style={{ background: palette.clay }} />compute-bound design</span>
        <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-full" style={{ background: palette.blue }} />memory-bound design</span>
      </div>
      <div className="mt-3"><Slider label="Latency budget" value={pos} min={0} max={100} onChange={setPos} format={() => `${budget.toFixed(budget < 1 ? 2 : 1)} ms`} /></div>
      <div className="mt-3 grid grid-cols-2 gap-3 text-center sm:grid-cols-5">
        {[["Array", `${pick.P}×${pick.P}`], ["Buffer", `${pick.buf} KiB`], ["DRAM BW", `${pick.bw} GB/s`], ["Latency", `${pick.lat.toFixed(2)} ms`], ["Energy", `${pick.e.toFixed(1)} mJ`]].map(([a, b]) => (
          <div key={a} className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">{a}</div><div className="font-mono text-sm text-ink">{b}</div></div>
        ))}
      </div>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Design-space exploration (DSE) is the loop around a cost model: pick a hardware configuration and a mapping, evaluate, repeat. Because latency and energy pull in
        different directions, the answer is rarely one design but a <strong>frontier</strong> of good ones.
      </p>

      <h2>Pareto optimality</h2>
      <p>
        Design A <em>dominates</em> B if A is at least as good on every objective and strictly better on one. Designs that nothing dominates form the
        <strong> Pareto front</strong>. Everything off the front can be discarded; choosing among those on it is a product decision, such as an energy budget or a latency target.
      </p>
      <Tex block>{"\\text{front}=\\{x:\\ \\nexists\\, y\\ \\text{with}\\ L(y)\\le L(x),\\ E(y)\\le E(x),\\ \\text{one strictly}\\}"}</Tex>

      <h2>A transformer layer, 288 designs</h2>
      <p>
        The plot evaluates one feed-forward GEMM (4096 → 11008, FP16, Llama-7B-like) across array sizes (8² to 256²), buffer sizes (32 KiB to 4 MiB) and DRAM bandwidths (16 to 512 GB/s),
        each with the best tile that fits, using the kind of model from the last chapter. Every dot is a design; the line is the front. Drag the budget to see the cheapest design that meets it.
      </p>
      <Figure caption="Toy analytical model with made-up but plausible constants. The shape of the results matters, not the exact values.">
        <Explorer />
      </Figure>

      <h2>What to notice</h2>
      <ul>
        <li><strong>Latency costs energy.</strong> Faster designs have bigger arrays and faster memory, which cost static power and longer wires. Going from the lowest-energy point to the fastest multiplies energy several times.</li>
        <li><strong>Prefill and decode have different fronts.</strong> Prefill has enough tokens to feed large arrays; decode is memory-bound, so beyond a point more compute buys nothing and bandwidth is the knob. The best chip for one is not the best for the other.</li>
        <li><strong>Many points cluster.</strong> Buffer size past what the tile needs gives little, so most of the space is wasted. A search should discover this rather than sweep every grid point.</li>
        <li><strong>The knee.</strong> Fronts usually have a bend where small latency gains start costing large energy. Designs near it are the sensible default.</li>
      </ul>

      <h2>How the search is done</h2>
      <DataTable
        head={["Method", "Idea", "Good for"]}
        rows={[
          ["Exhaustive / grid", "Evaluate every combination", "Small spaces, like the one above"],
          ["Random / pruned search", "Sample mappings, discard those that do not fit buffers", "Mapping search; a few thousand samples find near-best"],
          ["Evolutionary (e.g. NSGA-II)", "Mutate and recombine good designs, keep the front", "Multi-objective hardware parameters"],
          ["Bayesian / learned surrogates", "Fit a cheap model of the cost model, then sample where promising", "Expensive simulators, large spaces"],
        ]}
      />
      <Callout>
        A single "best chip" does not exist. A Pareto front turns an argument about what to build into a quantified trade-off against a workload mix and a budget.
      </Callout>
      <Callout kind="warn">
        The front is only as good as its model and its workload. Optimise for one layer shape and you may pick a chip that is poor on the rest of the network, so evaluate across the
        whole model, including prefill and decode phases, before committing.
      </Callout>
      <p>The next lesson goes one step further: choosing the algorithm (formats, sparsity) together with the hardware.</p>
    </>
  );
}
