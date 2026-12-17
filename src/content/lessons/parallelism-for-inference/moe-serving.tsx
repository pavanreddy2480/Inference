"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Slider, Stepper, Svg, Box, Arrow, Label, DataTable, Tex, palette } from "@/components/kit";

const touched = (E: number, k: number, B: number) => E * (1 - (1 - k / E) ** B);

function Coverage() {
  const [batch, setBatch] = useState(1);
  const cfgs = [
    { name: "8 experts, top-2 (Mixtral-like)", E: 8, k: 2, tone: palette.clay },
    { name: "256 experts, top-8 (DeepSeek-V3-like)", E: 256, k: 8, tone: palette.blue },
  ];
  const W = 640, H = 250, L = 56, R = 20, T = 16, B = 44;
  const X = (b: number) => L + (Math.log2(b) / 10) * (W - L - R);
  const Y = (f: number) => T + (1 - f) * (H - T - B);
  const bs = Array.from({ length: 41 }, (_, i) => 2 ** (i / 4));
  return (
    <div>
      <Svg w={W} h={H} label="Fraction of experts whose weights must be read, as batch size grows">
        {[0, 0.25, 0.5, 0.75, 1].map((f) => <g key={f}><line x1={L} x2={W - R} y1={Y(f)} y2={Y(f)} stroke={palette.line} strokeOpacity={0.35} /><Label x={L - 8} y={Y(f) + 4} anchor="end" size={11}>{f * 100}%</Label></g>)}
        {[1, 4, 16, 64, 256, 1024].map((b) => <Label key={b} x={X(b)} y={H - B + 18} size={11}>{b}</Label>)}
        <Label x={(L + W - R) / 2} y={H - 6} size={12} bold>Tokens in the batch (one decode step)</Label>
        {cfgs.map((c) => (
          <path key={c.name} d={bs.map((b, i) => `${i ? "L" : "M"} ${X(b)} ${Y(touched(c.E, c.k, b) / c.E)}`).join(" ")} fill="none" stroke={c.tone} strokeWidth={2.5} />
        ))}
        <motion.line animate={{ x1: X(batch), x2: X(batch) }} y1={T} y2={H - B} stroke={palette.ink} strokeDasharray="4 4" />
        {cfgs.map((c) => <motion.circle key={c.name} animate={{ cx: X(batch), cy: Y(touched(c.E, c.k, batch) / c.E) }} r={6} fill={c.tone} stroke="var(--card-strong)" strokeWidth={2} />)}
      </Svg>
      <div className="mt-3"><Slider label="Batch tokens" value={Math.log2(batch)} min={0} max={10} onChange={(v) => setBatch(2 ** v)} format={() => String(batch)} /></div>
      <div className="mt-3 grid gap-3 text-center sm:grid-cols-2">
        {cfgs.map((c) => (
          <div key={c.name} className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">{c.name}</div>
            <div className="font-mono text-sm text-ink">{touched(c.E, c.k, batch).toFixed(0)} of {c.E} experts read ({((touched(c.E, c.k, batch) / c.E) * 100).toFixed(0)}%)</div></div>
        ))}
      </div>
      <p className="mt-2 text-center text-xs text-muted">Expected value assuming each token picks k experts uniformly at random. Real routing is skewed, so fewer experts are touched than shown.</p>
    </div>
  );
}

function AllToAll() {
  const steps = [
    { title: "Tokens start on their own GPU", text: "In expert parallelism each GPU holds a subset of experts (here 2 of 8) and a slice of the batch. Attention runs locally." },
    { title: "Dispatch: all-to-all", text: "The router picks experts; each token is sent over the interconnect to the GPU(s) hosting its chosen experts. Every GPU sends to and receives from every other GPU." },
    { title: "Experts compute locally", text: "Each GPU runs its experts on whichever tokens arrived. If one expert is popular, its GPU does more work and the rest wait: load imbalance." },
    { title: "Combine: all-to-all again", text: "Results travel back to the tokens' home GPUs, are weighted and summed, and the next layer starts. This happens twice per MoE layer." },
  ];
  const gx = [30, 190, 350, 510];
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={640} h={250} label="Expert parallelism: tokens are dispatched to GPUs holding their experts and combined back">
        {gx.map((x, i) => (
          <g key={i}>
            <rect x={x} y={20} width={100} height={200} rx={12} fill={palette.card} stroke={palette.line} strokeWidth={1.5} />
            <Label x={x + 50} y={40} size={12} tone="ink" bold>GPU {i}</Label>
            <Box x={x + 10} y={52} w={80} h={26} label={`Experts ${2 * i + 1},${2 * i + 2}`} tone={s === 2 ? (i === 1 ? "clay" : "sage") : "plum"} fill size={11} />
            {[0, 1, 2].map((t) => <motion.rect key={t} width={22} height={22} rx={5} fill={palette[(["blue", "clay", "teal"] as const)[t]]} fillOpacity={0.6}
              animate={{ x: x + 12 + t * 28 + (s === 2 ? 0 : 0), y: s === 0 || s === 3 ? 170 : s === 2 ? 110 : 140 }} transition={{ duration: 0.4 }} />)}
            <Label x={x + 50} y={207} size={11}>{s === 0 || s === 3 ? "home tokens" : s === 1 ? "tokens in flight" : i === 1 ? "overloaded" : "tokens for my experts"}</Label>
          </g>
        ))}
        {(s === 1 || s === 3) && gx.slice(0, 3).map((x, i) => <Arrow key={i} x1={x + 100} y1={228} x2={gx[i + 1]} y2={228} tone="clay" />)}
        {(s === 1 || s === 3) && <Label x={320} y={246} size={11} tone="clay">all-to-all over NVLink / network</Label>}
      </Svg>
    )} />
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        MoE lowers FLOPs per token, but serving cost is not just FLOPs. Decode is memory-bound, so what matters is how many bytes must be read, and an MoE
        has far more bytes than its compute suggests. The result: memory-heavy, compute-light, and, once split across GPUs, communication-heavy.
      </p>

      <h2>You must hold every expert</h2>
      <p>
        Any token might route to any expert, so all experts must be resident in fast memory. DeepSeek-V3-class models have ~671B parameters but activate ~37B per token;
        in FP8 that is ~670 GB of weights, a multi-GPU deployment, even though per-token math resembles a ~37B dense model.
      </p>

      <h2>Batching touches more experts</h2>
      <p>
        At batch 1, a decode step reads only the <Tex>{"k"}</Tex> chosen experts per layer, so it is fast, like a small dense model. But dense models gain from batching because the weights are read
        once for many tokens. In an MoE, as the batch grows each token brings its own experts, so more of the weights must be read.
        With <Tex>{"B"}</Tex> tokens, each picking <Tex>{"k"}</Tex> of <Tex>{"E"}</Tex> experts at random, the expected number of experts touched is
      </p>
      <Tex block>{"E\\left[1 - \\left(1 - \\tfrac{k}{E}\\right)^{B}\\right]"}</Tex>
      <Figure caption="With few experts (top-2 of 8) a batch of ~16 already reads nearly every expert; with 256 fine-grained experts it takes hundreds of tokens.">
        <Coverage />
      </Figure>
      <p>
        So an MoE needs a much larger batch than a dense model before each expert read is amortized over many tokens. At small batches it is cheap per token; at large batches it behaves like a dense model with
        its full weight set streaming from memory, but with sparse compute that leaves the GPU less loaded than a dense model of equal quality would.
      </p>

      <h2>Expert parallelism and all-to-all</h2>
      <p>
        When experts do not fit on one GPU, <strong>expert parallelism</strong> places different experts on different GPUs and moves tokens to them.
      </p>
      <Figure caption="Step through one MoE layer. The all-to-all happens before and after every MoE layer, so interconnect bandwidth and latency directly add to token time.">
        <AllToAll />
      </Figure>

      <DataTable
        head={["Concern", "Why it arises", "Typical response"]}
        rows={[
          ["Memory footprint", "All experts resident", "Shard experts across GPUs; quantize weights"],
          ["Communication", "Two all-to-alls per MoE layer", "Fast scale-up links (NVLink), overlap comms with compute"],
          ["Load imbalance", "Popular experts, skewed routing", "Balanced training, expert replication, capacity limits"],
          ["Small-batch efficiency", "Few tokens per expert", "Large batches; combine with data parallel attention"],
        ]}
      />

      <Callout>
        An MoE is cheap in FLOPs but expensive in bytes and bandwidth: it trades compute for memory capacity and network traffic. Whether that trade wins depends on the batch size and the interconnect.
      </Callout>
      <Callout kind="warn">
        If tokens exceed an expert's capacity some systems drop or reroute them, which can slightly change outputs. Inference engines usually avoid dropping, accepting imbalance instead.
      </Callout>
    </>
  );
}
