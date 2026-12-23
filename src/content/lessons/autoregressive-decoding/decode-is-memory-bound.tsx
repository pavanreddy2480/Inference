"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Svg, Label, Tex, DataTable, palette, fmt, usePlay, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice,
} from "@/components/kit";
import { DecodeOnRoofline } from "@/components/figures/basics";

/* ----------------------------------------------------------------------------
 * Numbers (approximate). H100 SXM: ~989 TFLOP/s dense BF16, ~3.35 TB/s, 80 GB.
 * Llama 3 8B: ~8.03B params, 32 layers, d = 4096, 8 KV heads × 128 dims.
 * ------------------------------------------------------------------------- */
const PEAK = 989e12, BW = 3.35e12, MEM = 80e9;
const P = 8.03e9, L = 32, D = 4096;
const KV_TOK = 2 * L * 8 * 128 * 2; // bytes per token of cache in BF16 = 128 KiB
const r1 = (v: number) => Math.round(v * 10) / 10;

/** One decode step for `b` users, each with `ctx` tokens of context. */
function step(b: number, ctx: number, wBytesPerParam = 2, kvBytes = 2, tokensPerUser = 1) {
  const wBytes = P * wBytesPerParam;
  const kv = b * ctx * KV_TOK * (kvBytes / 2);
  const flops = b * tokensPerUser * (2 * P + 4 * L * D * ctx);
  const tMem = (wBytes + kv) / BW, tMath = flops / PEAK;
  return { wBytes, kv, bytes: wBytes + kv, flops, tMem, tMath, t: Math.max(tMem, tMath), intensity: flops / (wBytes + kv) };
}
const ms = (s: number) => `${(s * 1000).toFixed(s < 0.001 ? 3 : s < 0.01 ? 2 : 1)} ms`;

/* ----------------------------------------------------------------------------
 * Figure 1: the race. Math finishes almost instantly; reading takes ages.
 * ------------------------------------------------------------------------- */
function Race() {
  const [n, btn] = usePlay();
  const s = step(1, 0);
  const W = 520, x0 = 130;
  const slow = 3 / s.tMem; // the memory bar takes 3 s on screen
  return (
    <div>
      <Svg w={680} h={170} label="Two bars on the same time axis: doing the math takes about 0.016 ms, reading the weights takes about 4.8 ms">
        <Label x={x0 - 10} y={48} anchor="end" size={12} tone="ink" bold>do the math</Label>
        <Label x={x0 - 10} y={64} anchor="end" size={11}>16 GFLOP</Label>
        <rect x={x0} y={34} width={W} height={30} rx={6} fill={palette.sunken} />
        <motion.rect key={`m${n}`} x={x0} y={34} height={30} rx={6} fill={palette.ochre} fillOpacity={0.7}
          initial={{ width: n ? 0 : (s.tMath / s.tMem) * W }} animate={{ width: r1(Math.max(2, (s.tMath / s.tMem) * W)) }}
          transition={{ duration: n ? s.tMath * slow : 0, ease: "linear" }} />
        <motion.text key={`mt${n}`} x={x0 + 10} y={54} fontSize={12} fill={palette.ink} initial={{ opacity: n ? 0 : 1 }} animate={{ opacity: 1 }} transition={{ delay: n ? 0.2 : 0 }}>
          {`done in ${ms(s.tMath)} … then waits`}
        </motion.text>
        <Label x={x0 - 10} y={108} anchor="end" size={12} tone="ink" bold>read weights</Label>
        <Label x={x0 - 10} y={124} anchor="end" size={11}>16 GB</Label>
        <rect x={x0} y={94} width={W} height={30} rx={6} fill={palette.sunken} />
        <motion.rect key={`b${n}`} x={x0} y={94} height={30} rx={6} fill={palette.blue} fillOpacity={0.6}
          initial={{ width: n ? 0 : W }} animate={{ width: W }} transition={{ duration: n ? 3 : 0, ease: "linear" }} />
        <motion.text key={`bt${n}`} x={x0 + W - 10} y={114} textAnchor="end" fontSize={12} fontWeight={600} fill={palette.ink}
          initial={{ opacity: n ? 0 : 1 }} animate={{ opacity: 1 }} transition={{ delay: n ? 3 : 0 }}>{`done in ${ms(s.tMem)}`}</motion.text>
        <Label x={x0} y={150} anchor="start" size={11}>0 ms</Label>
        <Label x={x0 + W} y={150} anchor="end" size={11}>{ms(s.tMem)}</Label>
        <Label x={x0 + W / 2} y={150} size={11}>one decode step, Llama 3 8B, BF16, one H100, one user</Label>
      </Svg>
      <div className="mt-2 flex justify-center">{btn}</div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Figure 2: the speed limit for one user = bytes / bandwidth.
 * ------------------------------------------------------------------------- */
const GPUS = {
  a100: { name: "A100 80GB", bw: 2.04e12, mem: 80e9 },
  h100: { name: "H100", bw: 3.35e12, mem: 80e9 },
  h200: { name: "H200", bw: 4.8e12, mem: 141e9 },
  b200: { name: "B200", bw: 8e12, mem: 180e9 },
};
type GpuKey = keyof typeof GPUS;
function SpeedLimit() {
  const [gpu, setGpu] = useState<GpuKey>("h100");
  const [model, setModel] = useState<"8" | "70">("8");
  const [bits, setBits] = useState<16 | 8 | 4>(16);
  const params = model === "8" ? 8.03e9 : 70.6e9;
  const bytes = (params * bits) / 8;
  const g = GPUS[gpu];
  const nGpu = Math.max(1, Math.ceil(bytes / (g.mem * 0.85)));
  const t = bytes / (g.bw * nGpu);
  const tps = 1 / t;
  const bars: [string, number, Tone][] = [
    ["A100 80GB · 2.0 TB/s", 2.04e12, "muted"], ["H100 · 3.35 TB/s", 3.35e12, "blue"], ["H200 · 4.8 TB/s", 4.8e12, "teal"], ["B200 · ~8 TB/s", 8e12, "sage"],
  ];
  return (
    <div>
      <div className="space-y-3">
        <Choice label="Model" value={model} onChange={setModel} options={[{ value: "8", label: "Llama 3 8B" }, { value: "70", label: "Llama 3 70B" }]} />
        <Choice label="Weight precision" value={bits} onChange={setBits} options={[{ value: 16, label: "BF16" }, { value: 8, label: "8-bit" }, { value: 4, label: "4-bit" }]} />
        <Choice label="GPU" value={gpu} onChange={setGpu} options={(Object.keys(GPUS) as GpuKey[]).map((k) => ({ value: k, label: GPUS[k].name }))} />
      </div>
      <Svg w={660} h={150} label="Upper bound on tokens per second for one user on each GPU">
        {bars.map(([name, bw, tone], i) => {
          const gk = (Object.keys(GPUS) as GpuKey[])[i];
          const ng = Math.max(1, Math.ceil(bytes / (GPUS[gk].mem * 0.85)));
          const v = (bw * ng) / bytes;
          const maxV = Math.max(...bars.map(([, bw2], k) => (bw2 * Math.max(1, Math.ceil(bytes / (GPUS[(Object.keys(GPUS) as GpuKey[])[k]].mem * 0.85)))) / bytes));
          const w = Math.max(2, (v / maxV) * 360);
          const sel = gk === gpu;
          return (
            <g key={name}>
              <Label x={170} y={28 + i * 32} anchor="end" size={11} tone={sel ? "ink" : "muted"} bold={sel}>{name}</Label>
              <motion.rect x={180} y={14 + i * 32} height={22} rx={4} fill={palette[tone]} fillOpacity={sel ? 0.75 : 0.35} initial={false}
                animate={{ width: r1(w) }} transition={{ duration: 0.25 }} />
              <motion.text y={30 + i * 32} fontSize={11} fill={palette.ink} initial={false} animate={{ x: r1(186 + w) }} transition={{ duration: 0.25 }}>
                {`${v.toFixed(0)} tok/s${ng > 1 ? ` (${ng} GPUs)` : ""}`}
              </motion.text>
            </g>
          );
        })}
      </Svg>
      <Stats items={[["weights to read per token", fmt(bytes, "B")], ["GPUs needed to hold them", String(nGpu)], ["time per token (at least)", ms(t)], ["max speed for one user", `${tps.toFixed(0)} tok/s`]]} />
      <p className="mt-2 text-center text-xs text-muted">Ceiling from bandwidth alone, one user, short context. When the model spans several GPUs, each reads its share in parallel, so their bandwidths add (communication ignored). Real kernels reach roughly 70–90% of peak bandwidth.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Figure 3: batching reuses each fetched weight for every user.
 * ------------------------------------------------------------------------- */
function BatchReuse() {
  const [b, setB] = useState(4);
  const [n, btn] = usePlay();
  const users = Array.from({ length: b });
  const rowH = b <= 4 ? 34 : 13;
  const top = 40;
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Choice label="Batch" value={b} onChange={setB} options={[1, 4, 16].map((v) => ({ value: v, label: `${v} user${v > 1 ? "s" : ""}` }))} />
        {btn}
      </div>
      <Svg w={660} h={280} label="One weight tile travels from memory to the chip once, then is used for every user's token in the batch">
        <rect x={20} y={40} width={140} height={200} rx={12} fill={palette.blue} fillOpacity={0.1} stroke={palette.blue} strokeWidth={1.5} />
        <Label x={90} y={30} size={12} tone="ink" bold>HBM memory</Label>
        {Array.from({ length: 6 }).map((_, i) => (
          <rect key={i} x={40} y={56 + i * 29} width={100} height={22} rx={4} fill={palette.blue} fillOpacity={i === 0 ? 0.7 : 0.3} />
        ))}
        <Label x={90} y={258} size={11}>weights (16 GB)</Label>
        <line x1={164} x2={262} y1={67} y2={67} stroke={palette.muted} strokeDasharray="4 4" />
        <motion.rect key={`w${n}`} y={56} width={60} height={22} rx={4} fill={palette.ochre} fillOpacity={0.8}
          initial={{ x: n ? 60 : 270 }} animate={{ x: 270 }} transition={{ duration: n ? 0.9 : 0 }} />
        <Label x={213} y={95} size={11}>fetched once</Label>
        <rect x={262} y={40} width={378} height={200} rx={12} fill={palette.card} stroke={palette.line} />
        <Label x={451} y={30} size={12} tone="ink" bold>GPU chip</Label>
        {users.map((_, i) => {
          const y = top + 16 + i * rowH + (b <= 4 ? 30 : 0);
          return (
            <g key={`${b}-${i}`}>
              <motion.line x1={332} y1={67} x2={440} y2={r1(y + rowH / 2 - 2)} stroke={palette.ochre} strokeWidth={1.2}
                initial={{ opacity: n ? 0 : 0.6 }} animate={{ opacity: 0.6 }} transition={{ delay: n ? 1 + i * (0.6 / b) : 0 }} />
              <motion.rect x={440} y={r1(y)} width={150} height={rowH - 4} rx={3} fill={palette.clay}
                initial={{ fillOpacity: n ? 0.08 : 0.45 }} animate={{ fillOpacity: 0.45 }} transition={{ delay: n ? 1 + i * (0.6 / b) : 0 }} />
              {b <= 4 && <Label x={515} y={r1(y + rowH / 2 + 2)} size={11} tone="ink">{`user ${i + 1}'s token`}</Label>}
            </g>
          );
        })}
        {b > 4 && <Label x={515} y={top + 16 + b * rowH + 16} size={11} tone="ink">{`${b} users' tokens`}</Label>}
      </Svg>
      <Stats items={[["weight bytes read", "16 GB (same)"], ["tokens produced this step", String(b)], ["FLOPs per byte ≈", String(b)]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Figure 4: roofline with the decode point moving as the batch grows.
 * ------------------------------------------------------------------------- */
function Roofline() {
  const [lb, setLb] = useState(0);
  const b = 2 ** lb;
  const s = step(b, 0);
  const W = 660, H = 290, l = 64, r = 20, t = 20, b0 = 50;
  const xmin = -0.15, xmax = 3.6, ymin = 0.3, ymax = 3.3;
  const X = (i: number) => l + ((Math.log10(i) - xmin) / (xmax - xmin)) * (W - l - r);
  const Y = (tf: number) => H - b0 - ((Math.log10(tf) - ymin) / (ymax - ymin)) * (H - t - b0);
  const roof = (i: number) => Math.min(PEAK, BW * i) / 1e12;
  const pts = Array.from({ length: 80 }, (_, k) => 10 ** (xmin + (k / 79) * (xmax - xmin)));
  const path = pts.map((i, k) => `${k ? "L" : "M"} ${X(i).toFixed(1)} ${Y(roof(i)).toFixed(1)}`).join(" ");
  const ridge = PEAK / BW;
  const I = s.intensity;
  const achieved = roof(I);
  return (
    <div>
      <Svg w={W} h={H} label="H100 roofline with the decode point; the point moves right as batch size grows">
        {[1, 10, 100, 1000].map((i) => (
          <g key={i}>
            <line x1={X(i)} x2={X(i)} y1={t} y2={H - b0} stroke={palette.line} strokeOpacity={0.4} />
            <Label x={X(i)} y={H - b0 + 16} size={11}>{fmt(i)}</Label>
          </g>
        ))}
        {[10, 100, 1000].map((v) => (
          <g key={v}>
            <line x1={l} x2={W - r} y1={Y(v)} y2={Y(v)} stroke={palette.line} strokeOpacity={0.4} />
            <Label x={l - 6} y={Y(v) + 4} anchor="end" size={11}>{v}</Label>
          </g>
        ))}
        <Label x={(l + W - r) / 2} y={H - 10} size={12} tone="ink">FLOPs per byte (log)</Label>
        <text x={14} y={(t + H - b0) / 2} transform={`rotate(-90 14 ${(t + H - b0) / 2})`} textAnchor="middle" fontSize={12} fill={palette.ink}>TFLOP/s (log)</text>
        <path d={path} fill="none" stroke={palette.ink} strokeWidth={2.2} />
        <line x1={X(ridge)} x2={X(ridge)} y1={Y(989)} y2={H - b0} stroke={palette.muted} strokeDasharray="4 4" />
        <Label x={X(ridge) + 6} y={H - b0 - 8} anchor="start" size={11}>ridge ≈ 295</Label>
        <motion.circle r={8} fill={palette.clay} stroke={palette.card} strokeWidth={1.5} initial={false}
          animate={{ cx: r1(X(I)), cy: r1(Y(achieved)) }} transition={{ duration: 0.25 }} />
        <motion.text fontSize={12} fontWeight={600} fill={palette.clay} initial={false} textAnchor={X(I) > 420 ? "end" : "start"}
          animate={{ x: r1(X(I) > 420 ? X(I) - 12 : X(I) + 12), y: r1(Y(achieved) + (X(I) > 420 ? -14 : 20)) }} transition={{ duration: 0.25 }}>
          {`decode, batch ${b}`}
        </motion.text>
      </Svg>
      <Slider label="Batch size" value={lb} min={0} max={10} onChange={setLb} format={() => `${b} user${b > 1 ? "s" : ""}`} />
      <Stats items={[["intensity", `≈ ${I.toFixed(0)} FLOP/B`], ["math used", `${(100 * achieved / 989).toFixed(1)}% of peak`], ["step time", ms(s.t)], ["total tokens/s", fmt(b / s.t)]]} />
      <p className="mt-2 text-center text-xs text-muted">Weights only (very short contexts). Ideal roofline; real kernels bend below the corner.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Figure 5: the KV cache does not batch away.
 * ------------------------------------------------------------------------- */
function KvBytes() {
  const [b, setB] = useState(32);
  const [ctx, setCtx] = useState(8192);
  const s = step(b, ctx);
  const fits = s.wBytes + s.kv <= MEM;
  const scale = 600 / Math.max(s.bytes, 80e9);
  return (
    <div>
      <Svg w={660} h={120} label="Bytes read per decode step: the shared weights plus every user's own KV cache">
        <Label x={20} y={20} anchor="start" size={12} tone="ink" bold>bytes read in one decode step</Label>
        <motion.rect x={20} y={32} height={40} rx={4} fill={palette.blue} fillOpacity={0.5} initial={false} animate={{ width: r1(s.wBytes * scale) }} transition={{ duration: 0.2 }} />
        <motion.rect y={32} height={40} rx={4} fill={palette.plum} fillOpacity={0.5} initial={false} animate={{ x: r1(20 + s.wBytes * scale), width: r1(Math.max(1, s.kv * scale)) }} transition={{ duration: 0.2 }} />
        <Label x={20} y={92} anchor="start" size={12} tone="blue" bold>{`weights ${fmt(s.wBytes, "B")} (shared by all ${b})`}</Label>
        <Label x={640} y={92} anchor="end" size={12} tone="plum" bold>{`KV caches ${fmt(s.kv, "B")} (${b} × ${fmt(ctx * KV_TOK, "B")}, not shared)`}</Label>
        <Label x={20} y={112} anchor="start" size={11} tone={fits ? "muted" : "clay"} bold={!fits}>{fits ? "fits in one 80 GB H100" : "does not fit in one 80 GB H100: this batch is impossible here"}</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Batch size" value={b} min={1} max={256} onChange={setB} format={(v) => `${v} user${v > 1 ? "s" : ""}`} />
        <Slider label="Context per user" value={ctx} min={256} max={65536} step={256} onChange={setCtx} format={(v) => `${(v / 1024).toFixed(v < 10240 ? 1 : 0)}K tok`} />
      </div>
      <Stats items={[["intensity", `≈ ${s.intensity.toFixed(0)} FLOP/B`], ["step time", ms(s.t)], ["tokens/s per user", (1 / s.t).toFixed(0)], ["tokens/s total", fmt(b / s.t)]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Figure 6: per-user vs total throughput as the batch grows.
 * ------------------------------------------------------------------------- */
function Curves() {
  const [ctx, setCtx] = useState(4096);
  const W = 660, H = 280, l = 60, r = 60, t = 20, b0 = 46;
  const bs = Array.from({ length: 41 }, (_, i) => 2 ** (i / 4)); // 1 .. 1024
  const maxFit = Math.floor((MEM - 2 * P) / (ctx * KV_TOK));
  const X = (b: number) => l + (Math.log2(b) / 10) * (W - l - r);
  const totMax = 1024 / step(1024, ctx).t;
  const userMax = 1 / step(1, ctx).t;
  const Yt = (v: number) => H - b0 - (v / totMax) * (H - t - b0);
  const Yu = (v: number) => H - b0 - (v / userMax) * (H - t - b0);
  const pathT = bs.map((b, i) => `${i ? "L" : "M"} ${X(b).toFixed(1)} ${Yt(b / step(b, ctx).t).toFixed(1)}`).join(" ");
  const pathU = bs.map((b, i) => `${i ? "L" : "M"} ${X(b).toFixed(1)} ${Yu(1 / step(b, ctx).t).toFixed(1)}`).join(" ");
  return (
    <div>
      <div className="mb-2 flex flex-wrap justify-center gap-5 text-sm">
        <span style={{ color: palette.sage }}>━ total tokens/s (left scale)</span>
        <span style={{ color: palette.clay }}>━ tokens/s per user (right scale)</span>
      </div>
      <Svg w={W} h={H} label="Total tokens per second rises with batch size while each user's tokens per second falls">
        {[1, 4, 16, 64, 256, 1024].map((b) => (
          <g key={b}>
            <line x1={X(b)} x2={X(b)} y1={t} y2={H - b0} stroke={palette.line} strokeOpacity={0.4} />
            <Label x={X(b)} y={H - b0 + 16} size={11}>{b}</Label>
          </g>
        ))}
        <Label x={(l + W - r) / 2} y={H - 8} size={12} tone="ink">batch size (users decoding together, log scale)</Label>
        <motion.path initial={false} animate={{ d: pathT }} fill="none" stroke={palette.sage} strokeWidth={2.5} />
        <motion.path initial={false} animate={{ d: pathU }} fill="none" stroke={palette.clay} strokeWidth={2.5} />
        <Label x={l - 6} y={t + 10} anchor="end" size={11} tone="sage" bold>{fmt(totMax)}</Label>
        <Label x={l - 6} y={H - b0} anchor="end" size={11} tone="sage">0</Label>
        <Label x={W - r + 6} y={t + 10} anchor="start" size={11} tone="clay" bold>{userMax.toFixed(0)}</Label>
        <Label x={W - r + 6} y={H - b0} anchor="start" size={11} tone="clay">0</Label>
        {maxFit >= 1 && maxFit <= 1024 && (
          <g>
            <rect x={r1(X(maxFit))} y={t} width={r1(Math.max(0, W - r - X(maxFit)))} height={H - t - b0} fill={palette.muted} fillOpacity={0.12} />
            <line x1={r1(X(maxFit))} x2={r1(X(maxFit))} y1={t} y2={H - b0} stroke={palette.ink} strokeDasharray="5 3" />
            <Label x={r1(X(maxFit) + (X(maxFit) > 480 ? -6 : 6))} y={(t + H - b0) / 2} anchor={X(maxFit) > 480 ? "end" : "start"} size={11} tone="ink" bold>{`${maxFit} users fill 80 GB`}</Label>
          </g>
        )}
      </Svg>
      <Choice label="Context per user" value={ctx} onChange={setCtx} options={[512, 4096, 16384, 65536].map((v) => ({ value: v, label: `${v / 1024 >= 1 ? `${v / 1024}K` : v} tokens` }))} />
      <p className="mt-2 text-center text-xs text-muted">Llama 3 8B, BF16, ideal H100 (989 TFLOP/s, 3.35 TB/s). Shaded: batches whose KV caches don&apos;t fit in 80 GB.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Figure 7: pull the levers.
 * ------------------------------------------------------------------------- */
function Levers() {
  const [wb, setWb] = useState<2 | 1 | 0.5>(2);
  const [kb, setKb] = useState<2 | 1>(2);
  const [batch, setBatch] = useState(1);
  const [spec, setSpec] = useState<"off" | "on">("off");
  const ctx = 4096;
  const tokensPerPass = spec === "on" ? 2.5 : 1; // illustrative average accepted tokens per verify pass
  const s = step(batch, ctx, wb, kb, spec === "on" ? 5 : 1);
  const perUser = tokensPerPass / s.t;
  const total = perUser * batch;
  const mem = P * wb + batch * ctx * KV_TOK * (kb / 2);
  const base = 1 / step(1, ctx).t;
  return (
    <div>
      <div className="space-y-3">
        <Choice label="Weights" value={wb} onChange={setWb} options={[{ value: 2, label: "BF16" }, { value: 1, label: "8-bit" }, { value: 0.5, label: "4-bit" }]} />
        <Choice label="KV cache" value={kb} onChange={setKb} options={[{ value: 2, label: "BF16" }, { value: 1, label: "8-bit" }]} />
        <Choice label="Speculative decoding" value={spec} onChange={setSpec} options={[{ value: "off", label: "off" }, { value: "on", label: "on (≈2.5 tokens/pass)" }]} />
        <Slider label="Batch size" value={batch} min={1} max={256} onChange={setBatch} format={(v) => `${v} user${v > 1 ? "s" : ""}`} />
      </div>
      <Stats items={[
        ["tokens/s per user", `${perUser.toFixed(0)} (${(perUser / base).toFixed(1)}×)`],
        ["tokens/s total", `${fmt(total)} (${(total / base).toFixed(0)}×)`],
        ["memory needed", `${fmt(mem, "B")}${mem > MEM ? " ✕ too big" : ""}`],
        ["step is", s.tMem >= s.tMath ? "memory-bound" : "compute-bound"],
      ]} />
      <p className="mt-2 text-center text-xs text-muted">Llama 3 8B, 4K tokens of context per user, ideal H100. Multipliers are relative to BF16, batch 1, no speculation. Speculative decoding numbers are illustrative: it verifies 4 guessed tokens per pass and keeps about 2.5 on average; the cost of the draft model is ignored.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * The chapter
 * ------------------------------------------------------------------------- */
export default function Chapter() {
  return (
    <>
      <p>
        We now know the shape of decoding: one token per step, each step a full pass through the model, with a KV cache that grows
        as it goes. The previous chapters claimed that a decode step is <em>memory-bound</em>. This chapter makes that claim
        concrete with real numbers, turns it into a formula that predicts decode speed, and then shows the one big trick (batching)
        that rescues the economics, and the one thing (the KV cache) that it cannot rescue.
      </p>

      <h2>Count one step</h2>
      <p>
        Take Llama 3 8B in BF16 on an H100, generating one token for one user. To make that token, the GPU must:
      </p>
      <ul>
        <li><strong>Read</strong> every weight once: about 8 billion × 2 bytes = <strong>16 GB</strong>. (Plus the user&apos;s KV cache; we will add that later.)</li>
        <li><strong>Compute</strong> one multiply-add per weight: about 2 × 8 billion = <strong>16 GFLOP</strong>.</li>
      </ul>
      <p>The H100 can do about 989 trillion FLOP/s and read about 3.35 trillion bytes/s. So:</p>
      <Tex block>{"t_{\\text{math}} = \\frac{16 \\times 10^9}{989 \\times 10^{12}} \\approx 0.016\\ \\text{ms} \\qquad t_{\\text{read}} = \\frac{16 \\times 10^9}{3.35 \\times 10^{12}} \\approx 4.8\\ \\text{ms}"}</Tex>
      <p>The reading takes about 300 times longer than the math. Both happen at once, so the step takes as long as the slower one.</p>
      <Figure title="The math ends early and the chip waits" caption="Press Play. Both jobs start together; the math is done in a blink and then the chip sits idle, waiting for the last bytes to arrive.">
        <Race />
      </Figure>
      <Analogy>
        <p>
          A world-class chef who can chop a whole onion in a millisecond, but whose ingredients arrive on a single slow conveyor
          belt. Making one dish requires every ingredient in the pantry to pass by on the belt once. The chef&apos;s speed barely matters;
          the belt sets the pace.
        </p>
      </Analogy>

      <h2>The decode speed limit</h2>
      <p>
        That gives a simple rule. When a step is memory-bound, its time is just the bytes it must read divided by the memory
        bandwidth:
      </p>
      <Tex block>{"t_{\\text{token}} \\approx \\frac{\\text{weight bytes} + \\text{KV cache bytes}}{\\text{memory bandwidth}}"}</Tex>
      <p>
        For Llama 3 8B on an H100: 16 GB / 3.35 TB/s ≈ 4.8 ms per token, so at most about 210 tokens per second for one user, no
        matter how fast the math units are. In practice kernels reach perhaps 70–90% of peak bandwidth, so real single-user speeds
        land somewhat lower.
      </p>
      <p>
        The rule says what helps: fewer bytes (smaller numbers, smaller model) or more bandwidth (a newer GPU, or several GPUs each
        reading their share). Compute speed does not appear at all.
      </p>
      <Figure title="Memory speed sets the top decode speed" caption="Change the model, precision and GPU. Halving the bytes (8-bit, then 4-bit) doubles the speed limit; a faster-memory GPU raises it in proportion to its bandwidth.">
        <SpeedLimit />
      </Figure>

      <h2>Where this sits on the roofline</h2>
      <p>
        In roofline terms, decode at batch 1 has an arithmetic intensity of about 16 GFLOP / 16 GB = <strong>1 FLOP per byte</strong>.
        The H100&apos;s ridge point is about 295. Decode sits at the far bottom-left of the roofline, using about 0.3% of the chip&apos;s
        math. This is not a software bug; it is the arithmetic of one token per pass.
      </p>

      <Figure title="Decode starts at the far left" caption="Raise the batch size and watch the dot climb. The time for reading the KV cache is left out."><DecodeOnRoofline /></Figure>

      <h2>Batching: share the read</h2>
      <p>
        Here is the escape. The weights are the same for every user. If 16 users are each waiting for their next token, we can
        stack their 16 token vectors into one small matrix and push them through the model <em>together</em>. Every weight is
        fetched from memory once and then used 16 times, once per user.
      </p>
      <Figure title="One read of the weights serves everyone" caption="Pick a batch size and press Play. The weight tile makes one trip from memory, then fans out to every user's token. Same bytes, more useful work.">
        <BatchReuse />
      </Figure>
      <p>
        With batch <Tex>{"B"}</Tex>, the FLOPs grow to <Tex>{"B \\times 16"}</Tex> GFLOP, but the weight bytes stay at 16 GB. So the
        intensity is roughly <Tex>{"B"}</Tex> FLOP per byte. Each doubling of the batch moves the decode point one notch right along
        the slanted memory roof: twice the tokens for the same step time. This keeps working until the point reaches the ridge
        near <Tex>{"B \\approx 300"}</Tex>, where the step finally becomes compute-bound.
      </p>
      <Figure title="Batching climbs the slope for free" caption="Drag the batch size and watch the point climb the slanted roof. Up to the ridge, the step time stays near 4.8 ms while total tokens per second grows almost in proportion to the batch.">
        <Roofline />
      </Figure>
      <Picture>
        <p>
          A bus instead of a taxi. The trip (reading 16 GB) costs the same whether one passenger rides or a hundred. Batching fills
          the seats. The trip only gets longer once the bus is so full that boarding (the math) becomes the slow part.
        </p>
      </Picture>

      <h2>The catch: the KV cache does not batch away</h2>
      <p>
        So far we ignored the KV cache. But every user&apos;s step also reads <em>their own</em> cache: all the keys and values of
        their conversation. Unlike weights, those bytes are not shared: user 7&apos;s cache is useless to user 8. So the bytes per
        step are:
      </p>
      <Tex block>{"\\text{bytes per step} = \\underbrace{16\\ \\text{GB}}_{\\text{weights, shared}} + B \\times \\underbrace{\\text{context} \\times 128\\ \\text{KiB}}_{\\text{each user's own cache}}"}</Tex>
      <p>
        The weight read is split across all <Tex>{"B"}</Tex> users, but the cache read grows with <Tex>{"B"}</Tex> just as fast as the
        FLOPs do. Each cached number is used for only a handful of FLOPs (a dot product with the query, a weighted sum into the
        output), so attention over the cache stays at low intensity however many users you batch.
      </p>
      <p>
        Worked example: 32 users with 8K tokens each. Each cache is about 1.07 GB, so the step reads 16 GB of weights plus 34 GB of
        cache, about 50 GB, and takes about 15 ms instead of 4.8. The cache is now two-thirds of the traffic, and the intensity is
        only about 13 FLOP/byte, still far below the ridge.
      </p>
      <Figure title="Each user's cache is a cost that batching cannot share" caption="Drag the context length up with a large batch: the purple (per-user cache) part takes over, the intensity stalls, and memory soon runs out.">
        <KvBytes />
      </Figure>
      <Callout kind="warn" title="Long contexts stay memory-bound">
        With long conversations, the KV cache dominates the bytes and batching stops helping much. Worse, the cache also has to{" "}
        <em>fit</em>: on one 80 GB H100 with 8K-token contexts, only about 59 users fit next to the weights, far short of the ~300
        needed to reach the ridge. For most real workloads, decode stays memory-bound.
      </Callout>

      <h2>Two kinds of speed</h2>
      <p>
        Batching changes two numbers in opposite directions. <strong>Tokens per second per user</strong> is what one person sees as
        streaming speed. <strong>Total tokens per second</strong> is what the operator pays for. A bigger batch makes each step a bit
        slower (more cache to read, eventually more math), so each user gets slightly fewer tokens per second, but many more users
        are served at once, so the total climbs steeply.
      </p>
      <Figure title="More users, less speed for each" caption="Switch the context length. Total throughput (green) climbs with batch size while per-user speed (red) falls, gently at first and steeply once the step turns compute-bound. The shaded region is out of reach: the caches don't fit.">
        <Curves />
      </Figure>
      <p>
        That is the central trade-off of serving: a provider picks a batch size to balance cost (total tokens/s) against the speed
        each user feels (tokens/s per user). You will see it again in Part E.
      </p>

      <h2>The levers, all aimed at bytes</h2>
      <p>
        Everything that speeds up decode attacks the same ratio, bytes per useful token. Here is the map. The levers that shrink the model or its cache come in Part D, and batching in Part E.
      </p>
      <DataTable
        head={["Lever", "What it changes", "Effect on decode"]}
        rows={[
          ["Batching", "Shares each weight read across many users", "Total tokens/s up almost linearly while memory-bound; per-user speed slightly down"],
          ["Weight quantization (8-bit, 4-bit)", "Fewer bytes per weight", "Up to 2× or 4× faster per step, and room for more KV cache"],
          ["KV cache quantization", "Fewer bytes per cached number", "Cheaper long-context reads; more users fit"],
          ["GQA / MLA", "Fewer cached numbers per token", "Smaller cache reads and footprint (Llama 3 already uses GQA)"],
          ["Speculative decoding", "Guess several tokens, verify them in one pass", "Several tokens per weight read; faster for each user"],
          ["Faster memory (a newer GPU, or more GPUs)", "More bytes per second", "Directly proportional while memory-bound"],
        ]}
      />
      <Figure title="Every lever cuts bytes" caption="Combine the levers. Try 4-bit weights alone, then add a batch of 64, then turn on speculative decoding and watch which number each one moves.">
        <Levers />
      </Figure>
      <p>
        Notice the pattern: quantization and speculative decoding make <em>each user</em> faster, because they cut the bytes per
        token or squeeze more tokens out of each read. Batching makes the <em>whole GPU</em> more productive. Real systems use all
        of them at once.
      </p>

      <Quiz
        q="One user, Llama 3 8B in BF16 on an H100, ~5 ms per token. You switch to a GPU with 2× the FLOP/s but the same memory bandwidth. Roughly how long per token now?"
        choices={["About 2.5 ms", "About 5 ms", "About 10 ms", "About 1 ms"]}
        answer={1}
        explain="The step is memory-bound: its time is bytes ÷ bandwidth. Extra compute only shortens the tiny math part, which was already hidden behind the memory read."
      />
      <Quiz
        q="Why does batching help the weight reads but not the KV cache reads?"
        choices={[
          "The KV cache is stored on the CPU",
          "All users share the same weights, but each user's KV cache belongs to that user alone",
          "The KV cache is compressed",
          "Attention is skipped in batched decode",
        ]}
        answer={1}
        explain="One read of a weight can serve every user in the batch. A user's keys and values are only useful for that user's own attention, so B users means B separate cache reads."
      />

      <Recap items={[
        <>A decode step reads all the weights (16 GB for Llama 3 8B in BF16) plus the KV cache to produce one token per user. The math takes ~0.016 ms; the reading takes ~4.8 ms on an H100.</>,
        <>Rule of thumb: <strong>time per token ≈ bytes ÷ bandwidth</strong>. About 210 tokens/s is the single-user ceiling for 8B on an H100, whatever its FLOP/s.</>,
        <>Batch-1 decode sits at about 1 FLOP/byte on the roofline. <strong>Batching</strong> shares each weight read, so intensity ≈ batch size, and total throughput rises almost linearly up to the ridge (~300).</>,
        <>The <strong>KV cache does not batch away</strong>: each user&apos;s cache is read separately and must fit in memory, so long-context decode stays memory-bound.</>,
        <>Per-user speed and total throughput trade off. The levers (batching, quantization, GQA/MLA, speculative decoding, faster memory) all reduce bytes per useful token.</>,
      ]} />

      <p>
        That closes Part B. You can now follow a question from text to tokens, through attention and the MLP, to a picked word and round the loop
        again, and you know what sets the speed: how fast the weights and the cache can be read. So far the hardware has been two numbers, FLOP/s
        and bytes per second. Part C opens the chips up to see where those numbers come from, starting with the processor in every computer.
      </p>
      <p>Next: <em>SIMD: one instruction, many numbers</em>, because it is the first trick a CPU uses to do more than one sum at a time.</p>
    </>
  );
}
