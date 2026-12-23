"use client";
import { useState, type ReactNode } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Svg, Label, Tex, Code, DataTable, palette, fmt, type Tone,
  Picture, Analogy, Recap, Quiz, Stats, Choice,
} from "@/components/kit";

/* DeepSeek-V3 (from its config): 61 layers, first 3 dense, 58 MoE layers; 256 routed experts + 1 shared, top-8;
 * hidden 7168, expert intermediate 2048 → one routed expert = 3 × 7168 × 2048 ≈ 44.0M parameters. */
const DS = { E: 256, k: 8, moeLayers: 58, expertParams: 3 * 7168 * 2048 };
const ROUTED_GB = (DS.E * DS.moeLayers * DS.expertParams) / 1e9; // ≈ 654 GB in FP8
const REPLICATED_GB = 671 - ROUTED_GB; // attention, shared experts, dense layers, embeddings ≈ 17 GB in FP8
const touched = (E: number, k: number, B: number) => E * (1 - (1 - k / E) ** B);

/* ----------------------------------------------------------------------------
 * 1. What you must hold vs what each token uses.
 * ------------------------------------------------------------------------- */
const CMP = [
  { name: "Llama 3 70B (dense)", total: 70.6, active: 70.6 },
  { name: "Mixtral 8x7B (8 experts, top-2)", total: 46.7, active: 12.9 },
  { name: "DeepSeek-V3 (256 experts, top-8)", total: 671, active: 37 },
];
function HoldVsUse() {
  const [bytes, setBytes] = useState(1);
  const W = 640, x0 = 18, bw = W - 36, max = 671 * 2;
  return (
    <div>
      <Choice label="Weights in" value={bytes} onChange={setBytes} options={[{ value: 2, label: "BF16" }, { value: 1, label: "FP8" }]} />
      <Svg w={W} h={286} label="For three models, a long bar for the weights you must store and a short bar for the weights each token actually uses">
        {CMP.map((m, i) => {
          const y = 16 + i * 88;
          const tw = (m.total * bytes / max) * bw, aw = (m.active * bytes / max) * bw;
          return (
            <g key={m.name}>
              <Label x={x0} y={y + 12} anchor="start" size={12} tone="ink" bold>{m.name}</Label>
              <rect x={x0} y={y + 20} width={bw} height={20} rx={5} fill={palette.sunken} />
              <motion.rect x={x0} y={y + 20} height={20} rx={5} fill={palette.blue} fillOpacity={0.6} initial={false} animate={{ width: Math.max(2, tw) }} transition={{ duration: 0.5 }} />
              <rect x={x0} y={y + 44} width={bw} height={20} rx={5} fill={palette.sunken} />
              <motion.rect x={x0} y={y + 44} height={20} rx={5} fill={palette.clay} fillOpacity={0.7} initial={false} animate={{ width: Math.max(2, aw) }} transition={{ duration: 0.5 }} />
              <Label x={x0 + Math.max(tw, 2) + 8} y={y + 35} anchor="start" size={11}>{`store ${(m.total * bytes).toFixed(0)} GB`}</Label>
              <Label x={x0 + Math.max(aw, 2) + 8} y={y + 59} anchor="start" size={11}>{`read per token ${(m.active * bytes).toFixed(0)} GB · ${(m.total / m.active).toFixed(1)}× less than stored`}</Label>
            </g>
          );
        })}
        <rect x={x0} y={276 - 6} width={12} height={12} rx={3} fill={palette.blue} fillOpacity={0.6} />
        <Label x={x0 + 18} y={280} anchor="start" size={11}>weights that must sit in GPU memory</Label>
        <rect x={x0 + 260} y={276 - 6} width={12} height={12} rx={3} fill={palette.clay} fillOpacity={0.7} />
        <Label x={x0 + 278} y={280} anchor="start" size={11}>weights one token reads (≈ FLOPs / 2)</Label>
      </Svg>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. How many experts a decode step touches as the batch grows.
 * ------------------------------------------------------------------------- */
function Coverage() {
  const [batch, setBatch] = useState(1);
  const cfgs = [
    { name: "8 experts, top-2 (Mixtral)", E: 8, k: 2, tone: "clay" as Tone },
    { name: "256 experts, top-8 (DeepSeek-V3)", E: 256, k: 8, tone: "blue" as Tone },
  ];
  const W = 640, H = 250, L = 56, R = 20, T = 16, B = 44;
  const X = (b: number) => +(L + (Math.log2(b) / 10) * (W - L - R)).toFixed(1);
  const Y = (f: number) => +(T + (1 - f) * (H - T - B)).toFixed(1);
  const bs = Array.from({ length: 41 }, (_, i) => 2 ** (i / 4));
  const dsTouched = touched(DS.E, DS.k, batch);
  const readGB = (dsTouched * DS.moeLayers * DS.expertParams) / 1e9;
  return (
    <div>
      <Svg w={W} h={H} label="Share of experts whose weights a decode step must read, as the batch grows, for two MoE designs">
        {[0, 0.25, 0.5, 0.75, 1].map((f) => <g key={f}><line x1={L} x2={W - R} y1={Y(f)} y2={Y(f)} stroke={palette.line} strokeOpacity={0.35} /><Label x={L - 8} y={Y(f) + 4} anchor="end" size={11}>{f * 100}%</Label></g>)}
        {[1, 4, 16, 64, 256, 1024].map((b) => <Label key={b} x={X(b)} y={H - B + 18} size={11}>{b}</Label>)}
        <Label x={(L + W - R) / 2} y={H - 6} size={12} bold>Tokens in one decode step (log scale)</Label>
        {cfgs.map((c) => (
          <path key={c.name} d={bs.map((b, i) => `${i ? "L" : "M"} ${X(b)} ${Y(touched(c.E, c.k, b) / c.E)}`).join(" ")} fill="none" stroke={palette[c.tone]} strokeWidth={2.5} />
        ))}
        <Label x={X(5)} y={Y(0.93)} anchor="start" size={11} tone="clay" bold>8 experts, top-2</Label>
        <Label x={X(90)} y={Y(0.3)} anchor="start" size={11} tone="blue" bold>256 experts, top-8</Label>
        <motion.line initial={false} animate={{ x1: X(batch), x2: X(batch) }} y1={T} y2={H - B} stroke={palette.ink} strokeDasharray="4 4" />
        {cfgs.map((c) => <motion.circle key={c.name} initial={false} animate={{ cx: X(batch), cy: Y(touched(c.E, c.k, batch) / c.E) }} r={6} fill={palette[c.tone]} stroke="var(--card-strong)" strokeWidth={2} />)}
      </Svg>
      <div className="mt-3"><Slider label="Tokens in the step" value={Math.log2(batch)} min={0} max={10} onChange={(v) => setBatch(2 ** v)} format={() => String(batch)} /></div>
      <Stats items={[
        ["Mixtral experts read", `${touched(8, 2, batch).toFixed(1)} of 8`],
        ["DeepSeek-V3 experts read", `${dsTouched.toFixed(0)} of 256 per layer`],
        ["DeepSeek-V3 expert bytes / step", `${readGB.toFixed(0)} GB`],
        ["…per token", `${(readGB / batch).toFixed(1)} GB`],
      ]} />
      <p className="mt-2 text-center text-xs text-muted">Expected values if each token picks its k experts at random (FP8 weights, routed experts only). Real routing is skewed, so slightly fewer experts are touched.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Tokens per expert on the roofline.
 * ------------------------------------------------------------------------- */
function ExpertRoofline() {
  const [batch, setBatch] = useState(64);
  const peak = 1979e12, bw = 3.35e12, ridge = peak / bw; // H100 SXM, dense FP8
  const W = 640, H = 300, L = 62, R = 18, T = 18, B = 48;
  const xr = [0, Math.log10(20000)], yr = [12, 15.5];
  const X = (v: number) => +(L + ((Math.log10(v) - xr[0]) / (xr[1] - xr[0])) * (W - L - R)).toFixed(1);
  const Y = (v: number) => +(T + (1 - (Math.log10(v) - yr[0]) / (yr[1] - yr[0])) * (H - T - B)).toFixed(1);
  const att = (i: number) => Math.min(peak, bw * i);
  const denseI = 2 * batch; // FP8: 2 FLOPs per weight per token, 1 byte per weight
  const perExpert = (batch * DS.k) / touched(DS.E, DS.k, batch);
  const moeI = 2 * perExpert;
  const roof = `M ${X(1)} ${Y(bw)} L ${X(ridge)} ${Y(peak)} L ${X(20000)} ${Y(peak)}`;
  const dot = (i: number, tone: Tone, text: string, dy: number) => (
    <g>
      <motion.circle initial={false} animate={{ cx: X(i), cy: Y(att(i)) }} r={7} fill={palette[tone]} stroke="var(--card-strong)" strokeWidth={2} />
      <motion.text initial={false} animate={{ x: X(i) + (i > 3000 ? -10 : 10), y: Y(att(i)) + dy }} textAnchor={i > 3000 ? "end" : "start"} fontSize={11} fontWeight={600} fill={palette[tone]}>{text}</motion.text>
    </g>
  );
  return (
    <div>
      <Svg w={W} h={H} label="H100 FP8 roofline with a dense model and an MoE expert; both move right as the batch grows but the expert moves much slower">
        {[1, 10, 100, 1000, 10000].map((v) => <g key={v}><line x1={X(v)} x2={X(v)} y1={T} y2={H - B} stroke={palette.line} strokeOpacity={0.3} /><Label x={X(v)} y={H - B + 16} size={11}>{fmt(v)}</Label></g>)}
        {[1e12, 1e13, 1e14, 1e15].map((v) => <g key={v}><line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke={palette.line} strokeOpacity={0.3} /><Label x={L - 8} y={Y(v) + 4} anchor="end" size={11}>{fmt(v)}</Label></g>)}
        <Label x={(L + W - R) / 2} y={H - 10} size={12} bold>Arithmetic intensity (FLOP per byte of weights)</Label>
        <text transform={`translate(14 ${(T + H - B) / 2}) rotate(-90)`} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.muted}>attainable FLOP/s</text>
        <path d={roof} fill="none" stroke={palette.ink} strokeWidth={2.2} />
        <Label x={X(ridge)} y={Y(peak) - 10} size={11} tone="plum" bold>ridge ≈ {ridge.toFixed(0)}</Label>
        {dot(denseI, "sage", "dense model", -12)}
        {dot(moeI, "clay", "one MoE expert", 18)}
      </Svg>
      <div className="mt-3"><Slider label="Tokens in the step" value={Math.log2(batch)} min={0} max={14} onChange={(v) => setBatch(2 ** v)} format={() => String(batch)} /></div>
      <Stats items={[
        ["Tokens per weight (dense)", batch],
        ["Tokens per expert (MoE)", perExpert.toFixed(1)],
        ["Dense: share of peak", `${((att(denseI) / peak) * 100).toFixed(0)}%`],
        ["Expert: share of peak", `${((att(moeI) / peak) * 100).toFixed(1)}%`],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Why the expert-parallel group must be wide: memory per GPU.
 * ------------------------------------------------------------------------- */
const EP_SIZES = [8, 16, 32, 64, 144, 256];
function WideEP() {
  const [ep, setEp] = useState(32);
  const [ctx, setCtx] = useState(4096);
  const targetBatch = Math.round((295 * DS.E) / DS.k); // tokens per step so each expert sees ≈ 295 tokens (FP8 ridge on H100 ≈ 591 FLOP/B)
  const reqPerGpu = Math.ceil(targetBatch / ep);
  const kvPerTok = (512 + 64) * 61 * 2; // MLA latent + RoPE key, 61 layers, BF16 ≈ 70 KB
  const kvGB = (reqPerGpu * ctx * kvPerTok) / 1e9;
  const expGB = ROUTED_GB / ep;
  const total = REPLICATED_GB + expGB + kvGB;
  const W = 640, x0 = 20, bw = W - 40, scale = 200;
  const px = (gb: number) => Math.min(bw, (gb / scale) * bw);
  const parts: [string, number, Tone][] = [["attention + shared (copy on every GPU)", REPLICATED_GB, "plum"], ["this GPU's routed experts", expGB, "blue"], ["KV cache for its requests", kvGB, "ochre"]];
  let acc = 0;
  const segs: ReactNode[] = parts.map(([name, gb, tone]) => {
    const x = x0 + px(acc); acc += gb;
    const w = Math.max(0, x0 + px(acc) - x);
    return <motion.rect key={name} y={40} height={44} fill={palette[tone]} fillOpacity={0.6} initial={false} animate={{ x, width: w }} transition={{ duration: 0.4 }} />;
  });
  const over = total > 80;
  return (
    <div>
      <Choice label="Expert-parallel GPUs" value={ep} onChange={setEp} options={EP_SIZES.map((v) => ({ value: v, label: String(v) }))} />
      <Svg w={W} h={178} label="Memory needed on one GPU: replicated weights, its share of the experts, and the KV cache for the requests it must hold, against an 80 GB line">
        <rect x={x0} y={40} width={bw} height={44} rx={6} fill={palette.sunken} />
        {segs}
        <line x1={x0 + px(80)} x2={x0 + px(80)} y1={26} y2={96} stroke={palette.clay} strokeWidth={2} strokeDasharray="5 3" />
        <Label x={x0 + px(80)} y={20} size={11} tone="clay" bold>80 GB of HBM</Label>
        {total > scale && <Label x={W - 24} y={67} anchor="end" size={12} tone="ink" bold>{`${total.toFixed(0)} GB →`}</Label>}
        {[0, 50, 100, 150, 200].map((g) => <Label key={g} x={x0 + px(g)} y={110} size={11}>{g} GB</Label>)}
        {parts.map(([name, gb, tone], i) => (
          <g key={name}>
            <rect x={x0 + i * 206} y={130} width={12} height={12} rx={3} fill={palette[tone]} fillOpacity={0.6} />
            <Label x={x0 + i * 206 + 18} y={140} anchor="start" size={11}>{`${name.split(" (")[0]}: ${gb.toFixed(1)} GB`}</Label>
          </g>
        ))}
        <Label x={W / 2} y={168} size={12} tone={over ? "clay" : "sage"} bold>{over ? `Needs ${total.toFixed(0)} GB per GPU: does not fit` : `Needs ${total.toFixed(0)} GB per GPU: fits`}</Label>
      </Svg>
      <div className="mt-3"><Slider label="Context per request" value={Math.log2(ctx)} min={10} max={15} onChange={(v) => setCtx(2 ** v)} format={() => `${ctx / 1024}K tok`} /></div>
      <Stats items={[["Batch for full experts", `${targetBatch.toLocaleString("en-US")} tokens`], ["Requests per GPU", reqPerGpu], ["Experts per GPU per layer", (DS.E / ep).toFixed(ep > DS.E / 2 && DS.E % ep ? 1 : 0)], ["KV per token (MLA)", `${(kvPerTok / 1024).toFixed(0)} KiB`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Hiding the all-to-all: two-batch overlap.
 * ------------------------------------------------------------------------- */
type Op = { mb: number; kind: "attn" | "disp" | "exp" | "comb"; res: 0 | 1; dur: number; start: number; layer: number };
function schedule(mbs: number, layers: number): Op[] {
  const base = { attn: 3, disp: 2, exp: 3, comb: 2 };
  const seq: Op["kind"][] = ["attn", "disp", "exp", "comb"];
  const queues = Array.from({ length: mbs }, (_, mb) =>
    Array.from({ length: layers }).flatMap((_, layer) => seq.map((kind) => ({ mb, kind, layer, res: (kind === "attn" || kind === "exp" ? 0 : 1) as 0 | 1, dur: base[kind] / mbs, start: 0 }))));
  const free = [0, 0];
  const ready = Array(mbs).fill(0);
  const out: Op[] = [];
  while (queues.some((q) => q.length)) {
    let best = -1, bestT = Infinity;
    queues.forEach((q, mb) => {
      if (!q.length) return;
      const t = Math.max(free[q[0].res], ready[mb]);
      if (t < bestT - 1e-9) { bestT = t; best = mb; }
    });
    const op = queues[best].shift()!;
    op.start = bestT;
    free[op.res] = bestT + op.dur;
    ready[best] = bestT + op.dur;
    out.push(op);
  }
  return out;
}
function Overlap() {
  const [mode, setMode] = useState<1 | 2>(1);
  const layers = 3;
  const ops = schedule(mode, layers);
  const end = Math.max(...ops.map((o) => o.start + o.dur));
  const busy = ops.filter((o) => o.res === 0).reduce((a, o) => a + o.dur, 0);
  const W = 640, x0 = 110, tw = W - x0 - 16, scale = tw / 30;
  const fill: Record<Op["kind"], Tone> = { attn: "clay", exp: "clay", disp: "ochre", comb: "ochre" };
  return (
    <div>
      <Choice value={mode} onChange={setMode} options={[{ value: 1, label: "One batch" }, { value: 2, label: "Two-batch overlap" }]} />
      <Svg w={W} h={168} label="Timeline of three MoE layers on one GPU: compute row and network row; with two micro-batches the network work hides under compute">
        {["compute (SMs)", "network"].map((r, i) => (
          <g key={r}>
            <Label x={x0 - 10} y={40 + i * 50} anchor="end" size={12} tone="ink" bold>{r}</Label>
            <rect x={x0} y={20 + i * 50} width={tw} height={34} rx={6} fill={palette.sunken} />
          </g>
        ))}
        {ops.map((o, i) => (
          <motion.g key={`${mode}-${i}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25, delay: (o.start / end) * 0.8 }}>
            <rect x={+(x0 + o.start * scale).toFixed(1)} y={22 + o.res * 50} width={+Math.max(1, o.dur * scale - 2).toFixed(1)} height={30} rx={4}
              fill={palette[fill[o.kind]]} fillOpacity={o.mb === 0 ? 0.7 : 0.4} stroke={palette[fill[o.kind]]} />
            {o.dur * scale > 24 && <text x={+(x0 + o.start * scale + (o.dur * scale - 2) / 2).toFixed(1)} y={41 + o.res * 50} textAnchor="middle" fontSize={11} fill={palette.ink}>{mode === 2 ? (o.mb === 0 ? "A" : "B") : o.kind === "attn" ? "attn" : o.kind === "exp" ? "experts" : o.kind === "disp" ? "dispatch" : "combine"}</text>}
          </motion.g>
        ))}
        <line x1={+(x0 + end * scale).toFixed(1)} x2={+(x0 + end * scale).toFixed(1)} y1={14} y2={120} stroke={palette.ink} strokeDasharray="4 3" />
        <Label x={+Math.min(x0 + end * scale, W - 36).toFixed(1)} y={136} size={11} tone="ink" bold>{`done at ${end.toFixed(1)}`}</Label>
        <Label x={x0} y={160} anchor="start" size={11}>{mode === 2 ? "A and B are two halves of the batch; darker = A" : "attention → dispatch → experts → combine, three layers in a row"}</Label>
      </Svg>
      <Stats items={[["Time for 3 layers", `${end.toFixed(1)} units`], ["Compute busy", `${Math.round((busy / end) * 100)}%`], ["Speed-up", `${(30 / end).toFixed(2)}×`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Hot experts and the load balancer.
 * ------------------------------------------------------------------------- */
const PERM = [5, 17, 2, 28, 11, 23, 8, 30, 14, 0, 26, 19, 3, 21, 9, 31, 6, 15, 24, 1, 12, 29, 18, 7, 27, 4, 20, 10, 25, 13, 22, 16];
function LoadBalance() {
  const [skew, setSkew] = useState(0.8);
  const [eplb, setEplb] = useState(false);
  const G = 8, E = 32;
  // expert popularity: Zipf-like by rank; rank r is expert PERM[r]
  const pop = Array(E).fill(0);
  PERM.forEach((e, r) => { pop[e] = 1 / (r + 1) ** skew; });
  const sum = pop.reduce((a, b) => a + b, 0);
  const share = pop.map((p) => p / sum);
  let load: number[];
  if (!eplb) {
    load = Array.from({ length: G }, (_, g) => share.slice(g * 4, g * 4 + 4).reduce((a, b) => a + b, 0));
  } else {
    // replicate the 8 hottest experts (one extra slot per GPU), split their load, then pack greedily (largest first, 5 slots per GPU)
    const items: number[] = [];
    const order = [...share.keys()].sort((a, b) => share[b] - share[a]);
    order.forEach((e, i) => { if (i < 8) items.push(share[e] / 2, share[e] / 2); else items.push(share[e]); });
    items.sort((a, b) => b - a);
    load = Array(G).fill(0);
    const slots = Array(G).fill(0);
    items.forEach((v) => {
      let best = -1;
      for (let g = 0; g < G; g++) if (slots[g] < 5 && (best < 0 || load[g] < load[best])) best = g;
      load[best] += v; slots[best] += 1;
    });
  }
  const mean = 1 / G, mx = Math.max(...load);
  const W = 640, H = 220, x0 = 50, bw = 64, base = 180, scaleY = 140 / 0.45;
  return (
    <div>
      <Svg w={W} h={H} label="Bars show each GPU's share of the tokens in an MoE layer; the tallest bar sets the step time">
        <line x1={x0 - 6} x2={W - 16} y1={base} y2={base} stroke={palette.line} />
        <motion.line x1={x0 - 6} x2={W - 16} stroke={palette.sage} strokeDasharray="5 4" strokeWidth={1.5} initial={false} animate={{ y1: base - mean * scaleY, y2: base - mean * scaleY }} />
        <Label x={W - 16} y={base - mean * scaleY - 6} anchor="end" size={11} tone="sage" bold>perfect balance</Label>
        <motion.line x1={x0 - 6} x2={W - 16} stroke={palette.clay} strokeDasharray="5 4" strokeWidth={1.5} initial={false} animate={{ y1: +(base - mx * scaleY).toFixed(1), y2: +(base - mx * scaleY).toFixed(1) }} />
        <motion.text x={W - 16} textAnchor="end" fontSize={11} fontWeight={600} fill={palette.clay} initial={false} animate={{ y: +Math.max(14, base - mx * scaleY - 6).toFixed(1) }}>everyone waits for this GPU</motion.text>
        {load.map((l, g) => {
          const h = +Math.min(170, l * scaleY).toFixed(1);
          const hot = l === mx;
          return (
            <g key={g}>
              <motion.rect x={x0 + g * (bw + 8)} width={bw} rx={5} fill={hot ? palette.clay : palette.blue} fillOpacity={0.6}
                initial={false} animate={{ y: base - h, height: h }} transition={{ duration: 0.45 }} />
              <Label x={x0 + g * (bw + 8) + bw / 2} y={base + 16} size={11} tone="ink">GPU {g}</Label>
              <Label x={x0 + g * (bw + 8) + bw / 2} y={base + 31} size={11}>{(l * 100).toFixed(0)}%</Label>
            </g>
          );
        })}
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Routing skew" value={skew} min={0} max={1.5} step={0.05} onChange={setSkew} format={(v) => v.toFixed(2)} />
        <Choice label="Placement" value={eplb ? 1 : 0} onChange={(v) => setEplb(v === 1)} options={[{ value: 0, label: "4 fixed experts per GPU" }, { value: 1, label: "Balancer: copy 8 hot experts, repack" }]} />
      </div>
      <Stats items={[["Busiest GPU", `${(mx * 100).toFixed(1)}% of tokens`], ["Ideal", `${(mean * 100).toFixed(1)}%`], ["Step slowdown vs ideal", `${(mx / mean).toFixed(2)}×`]]} />
      <p className="mt-2 text-center text-xs text-muted">Illustrative: 32 experts on 8 GPUs, expert popularity follows a power law whose steepness is the skew slider.</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        The last chapter showed how expert parallelism puts different experts on different GPUs. This one asks how many GPUs you need, and why the answer is so large. DeepSeek-V3 does about as much arithmetic per token as a 37-billion-parameter dense model, yet nobody serves it on one GPU. The smallest unit DeepSeek
        itself deploys for decoding spans 18 servers. Why would a model that is cheap per token need so much hardware? This chapter answers that question
        with tools you already have: the roofline, the size of the KV cache, and the all-to-all. The short
        version: a mixture-of-experts model is <strong>compute-light</strong>, <strong>memory-heavy</strong> and, once spread out,{" "}
        <strong>communication-heavy</strong>, and serving it well means fixing all three at once.
      </p>

      <h2>Store everything, use a little</h2>
      <p>
        Recall from <em>Mixture of experts</em>: every MoE layer holds many experts, and each token uses only its top-<Tex>{"k"}</Tex>. Any token
        might pick any expert, so <strong>every expert must sit in GPU memory</strong>, ready. The FLOPs follow the experts a token uses; the memory follows
        the experts that exist.
      </p>
      <Figure title="Holding is far more than using" caption="Compare what each model must store with what one token reads. Switch between BF16 and FP8. Notice that DeepSeek-V3 stores 18× more than it uses per token, so it needs a multi-GPU deployment for memory alone.">
        <HoldVsUse />
      </Figure>
      <p>
        In FP8, DeepSeek-V3&apos;s 671 billion parameters take about 671 GB: more than an 8 × 80 GB H100 server holds, before any KV cache. Of that, about
        654 GB are the routed experts (256 experts × 58 MoE layers × 44 million parameters each) and only about 17 GB are attention, the shared expert
        and everything else.
      </p>

      <h2>One user: an MoE is fast</h2>
      <p>
        Now remember why decode is slow: each step must read the weights it uses from HBM, and that reading, not the arithmetic, sets the time (from <em>Why decode
        is memory-bound</em>). With one user, a DeepSeek-V3 step reads only 8 of the 256 experts in each layer, about 20 GB of expert weights in FP8. That is
        like a 20B dense model, and a big part of why MoE models feel fast at low load.
      </p>
      <p>
        But a server never has just one user. Dense models get cheaper with batching because all users share the same weights: one read, many tokens
        (<em>Why batching works</em>). In an MoE, each extra token brings its own choice of experts, so a bigger batch <strong>reads more of the model</strong>.
        With <Tex>{"B"}</Tex> tokens each picking <Tex>{"k"}</Tex> of <Tex>{"E"}</Tex> experts at random, the expected number of experts touched in a layer is
      </p>
      <Tex block>{"E\\left[1 - \\left(1 - \\tfrac{k}{E}\\right)^{B}\\right]"}</Tex>
      <Figure title="A batch soon needs every expert" caption="Drag the number of tokens in one decode step. Mixtral reads all of its experts by about 16 tokens. DeepSeek-V3 reads nearly all 256 by about 128 tokens, so the bytes per step jump from about 20 GB to over 600 GB.">
        <Coverage />
      </Figure>
      <p>
        At 64 tokens the step already reads about 570 GB of expert weights, nearly the whole model, while each token only does the arithmetic of 37B
        parameters. You pay for the bytes of a 671B model and use the compute of a 37B one.
      </p>

      <h2>Many users: count tokens per expert</h2>
      <p>
        The roofline tells you what to measure. For a dense model, arithmetic intensity in decode is set by how many tokens share each weight: the batch size.
        For an MoE, each expert is a small dense layer, and its intensity is set by <strong>how many tokens reach that expert</strong>:
      </p>
      <Tex block>{"\\text{tokens per expert} \\approx \\frac{B \\times k}{E} \\qquad\\text{(once all experts are touched)}"}</Tex>
      <p>
        For DeepSeek-V3, <Tex>{"k/E = 8/256 = 1/32"}</Tex>: every expert sees only one thirty-second of the batch. In FP8 each weight byte gives 2 FLOPs per
        token, and an H100&apos;s FP8 ridge is about 1,979 TFLOP/s ÷ 3.35 TB/s ≈ 590 FLOP/byte, so an expert needs about 295 tokens to stop being memory-bound.
      </p>
      <Figure title="Experts need a much bigger batch" caption="Drag the batch. The green dense model reaches the ridge at about 295 tokens. The red expert crawls: it needs about 32× more tokens, around 9,400 in one step, to get there. Dense FP8 peak of an H100 SXM; expert weights only.">
        <ExpertRoofline />
      </Figure>
      <Callout>
        A mixture of experts divides the batch among its experts. To keep each expert as busy as a dense layer, the engine must gather{" "}
        <Tex>{"E/k "}</Tex> times more tokens into each step: roughly 9,400 decode tokens per step for DeepSeek-V3 on H100s.
      </Callout>

      <h2>Why the expert group must be wide</h2>
      <p>
        Nine thousand requests decoding at once is a lot of KV cache. This is where expert parallelism stops being a convenience and becomes the whole design.
        Spread the experts over <Tex>{"N"}</Tex> GPUs, and run attention <strong>data parallel</strong> (each GPU owns its own requests and their KV cache).
        Then each GPU stores <Tex>{"1/N"}</Tex> of the experts and serves <Tex>{"1/N"}</Tex> of the 9,400 requests. Both shrink as <Tex>{"N"}</Tex> grows.
      </p>
      <Figure title="Spread the experts over more GPUs" caption="Pick how many GPUs share the experts, then drag the context length. With 8 or 32 GPUs, each would have to hold hundreds of requests' KV cache and does not fit; around 64–144 it does. DeepSeek-V3 MLA cache: (512 + 64) values × 61 layers × 2 bytes ≈ 69 KiB per token. Rough sizing, ignoring activations and buffers.">
        <WideEP />
      </Figure>
      <p>
        This is why DeepSeek&apos;s published decode deployment unit is <strong>18 servers (144 H800 GPUs, an H100 with slower links) with EP 144</strong>, meaning expert parallelism over 144 GPUs: each GPU keeps about two routed
        experts per layer and a modest number of requests, and together they form one huge batch for the experts. DeepSeek reads prompts on a separate group of machines (the next chapter explains why). Prefill, which has thousands of
        tokens per request already, uses a smaller unit of 4 servers with EP 32.
      </p>
      <Analogy title="A food court with 256 stalls">
        <p>
          Each customer orders from 8 of 256 stalls. With 50 customers, most stalls cook one dish at a time, and a cook making one dish is mostly waiting
          for the oven to heat (the weight read). Only when thousands of customers order at once does each stall get a batch worth cooking. To get thousands
          of customers you need a big hall with many entrances (many GPUs doing attention), all feeding the same stalls.
          The analogy breaks in one place: in a real food court customers walk; here every order crosses the network, twice.
        </p>
      </Analogy>
      <p>In vLLM, the layout is a flag on top of data parallelism, and the same engine scales it across servers:</p>
      <Code title="vLLM: DeepSeek-V3 with data-parallel attention and expert-parallel MoE on 8 GPUs">{`vllm serve deepseek-ai/DeepSeek-V3-0324 \\
    --tensor-parallel-size 1 \\
    --data-parallel-size 8 \\
    --enable-expert-parallel \\
    --enable-eplb      # expert-parallel load balancer, see below`}</Code>

      <h2>Hiding two all-to-alls per layer</h2>
      <p>
        Wide EP pays in communication. DeepSeek-V3 has 58 MoE layers, so each decode step performs 116 all-to-alls, and each token&apos;s hidden vector
        (7,168 values) is sent to up to 8 experts and gathered back. Two tricks keep this affordable. DeepSeek-V3 limits each token to experts on at most
        4 servers, and sends the dispatch in FP8 to halve its bytes. And engines <strong>overlap</strong> communication with computation by splitting the
        batch in two: while one half is in flight on the network, the other half uses the GPU&apos;s compute.
      </p>
      <Figure title="Hide the network behind the math" caption="Switch between one batch and two-batch overlap. Notice the network bars slide under the compute bars, and the total shrinks. Durations are illustrative; in reality half-batches run slightly less efficiently than a full batch.">
        <Overlap />
      </Figure>
      <p>
        DeepSeek uses this two-micro-batch overlap in prefill and a finer five-stage version in decode; SGLang ships it as <strong>two-batch overlap
        (TBO)</strong> and reports 27–35% higher prefill throughput from it. The communication itself runs through specialised kernels such as DeepSeek&apos;s
        open-source <strong>DeepEP</strong> library, which has a high-throughput mode for prefill and a low-latency mode for decode.
      </p>

      <h2>Hot experts</h2>
      <p>
        Routing is not uniform. Some experts are popular, often depending on the topic or language of the traffic. The GPU holding the popular experts
        gets more tokens, and because every GPU must finish a layer before the next all-to-all, everyone waits for it, exactly like the slowest stage of a pipeline.
      </p>
      <Figure title="One popular expert holds up everyone" caption="Raise the skew and watch the busiest GPU pull away from the line of perfect balance. Then switch on the balancer, which copies the 8 hottest experts and repacks experts onto GPUs by load.">
        <LoadBalance />
      </Figure>
      <p>
        This is what DeepSeek&apos;s <strong>expert-parallel load balancer (EPLB)</strong> does: it measures expert popularity over a window of traffic, keeps{" "}
        <em>redundant copies</em> of the hottest experts (DeepSeek&apos;s prefill unit carries 32 extra expert copies), and rearranges experts so each GPU gets
        about the same load. SGLang reports EPLB speed-ups of 1.49× in prefill and 2.54× in decode on its DeepSeek deployment. The cost is memory for the copies,
        and occasional reshuffles as traffic shifts.
      </p>
      <Callout kind="warn" title="Training tricks do not carry over">
        During training, MoE models often drop tokens that exceed an expert&apos;s capacity. Inference engines avoid dropping (it would change the model&apos;s
        output) and accept imbalance instead, which is why balancing placement matters so much at serving time.
      </Callout>

      <h2>What it adds up to</h2>
      <p>Both DeepSeek and the SGLang team have published per-server throughput for DeepSeek-V3/R1 served this way, with prefill and decode on separate GPUs:</p>
      <DataTable
        head={["Deployment", "Prefill", "Decode", "Reported throughput per 8-GPU server"]}
        rows={[
          ["DeepSeek production (H800), Feb 2025", "units of 4 servers, EP 32", "units of 18 servers, EP 144", "≈ 73.7k input tok/s (incl. cache hits), ≈ 14.8k output tok/s"],
          ["SGLang on 96 H100s, May 2025", "4 servers, EP 32", "9 servers, EP 72", "≈ 52.3k input tok/s, ≈ 22.3k output tok/s (2,000-token inputs)"],
        ]}
      />
      <p>
        Compare that with one user getting perhaps 20–50 tokens per second: the server is producing output for hundreds of users at once, which is exactly
        what the roofline asked for. Every piece in this chapter, wide EP, data-parallel attention, overlap and balancing, exists to make that giant batch possible.
      </p>
      <Picture>
        <p>
          Picture a ring of many GPUs. Each one owns its own users and their KV cache, and a thin slice of the experts. Every layer, all of them throw their
          tokens into the middle (dispatch), each picks up the tokens meant for its experts, works on them as one big batch, and throws the results back
          (combine). The ring has to be wide enough that, together, it has enough tokens to keep every expert busy.
        </p>
      </Picture>

      <Quiz
        q="A dense model and an MoE with 64 experts and top-2 routing both run a decode step with 256 tokens. Roughly how many tokens does each MoE expert process?"
        choices={["256", "128", "8", "2"]}
        answer={2}
        explain="Each token picks 2 of 64 experts, so each expert sees about 256 × 2 / 64 = 8 tokens. Its arithmetic intensity is like a dense layer at batch 8, far left of the ridge, even though the dense model's layers see all 256."
      />
      <Quiz
        q="Why does DeepSeek-V3 use expert parallelism across 144 GPUs for decode rather than, say, 16?"
        choices={[
          "The experts alone would not fit in 16 GPUs",
          "Each expert needs thousands of tokens per step to be efficient, and only a wide group can hold enough requests' KV cache to supply them",
          "All-to-all is faster with more GPUs",
          "Attention cannot run on fewer than 144 GPUs",
        ]}
        answer={1}
        explain="654 GB of experts would fit in 16 × 80 GB with room to spare, but the batch needed to keep 256 experts busy (≈ 9,400 tokens) means hundreds of requests per GPU at 16 GPUs: far too much KV cache. Spreading over 144 GPUs makes both the experts and the requests per GPU small."
      />

      <Recap items={[
        <>An MoE must store every expert but each token reads only <Tex>{"k"}</Tex> of them: memory follows total parameters, FLOPs follow active ones.</>,
        <>At batch 1 an MoE reads few weights and is fast; a modest batch already touches nearly every expert, so bytes per step approach the full model.</>,
        <>Each expert sees only about <Tex>{"Bk/E"}</Tex> tokens, so an MoE needs <Tex>{"E/k"}</Tex> times the batch of a dense model to reach the ridge.</>,
        <>Wide expert parallelism with data-parallel attention divides both the experts and the requests&apos; KV cache across many GPUs, making that batch possible.</>,
        <>Two all-to-alls per MoE layer are hidden by overlapping two half-batches, and hot experts are handled by copying and repacking them (EPLB).</>,
      ]} />
      <p>Next: <em>Disaggregated prefill and decode</em>, because the deployments above read prompts and write answers on different GPUs, and we have not yet said why.</p>
    </>
  );
}
