"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Stepper, Slider, Svg, Label, Tex, palette, type Tone } from "@/components/kit";

const tones: Tone[] = ["blue", "clay", "sage", "plum", "ochre", "teal"];

function PipelineSchedule() {
  const [m, setM] = useState(4);
  const p = 4;
  const cols = m + p - 1;
  const cw = Math.min(40, 560 / cols);
  const x0 = 70, y0 = 20, rh = 38;
  const bubble = (p - 1) / (m + p - 1);
  return (
    <div>
      <Svg w={680} h={200} label="Pipeline schedule across four stages with microbatches and idle bubbles">
        {Array.from({ length: p }).map((_, s) => (
          <g key={s}>
            <Label x={x0 - 10} y={y0 + s * rh + 24} anchor="end" size={12} bold>Stage {s}</Label>
            <rect x={x0} y={y0 + s * rh} width={cols * cw} height={rh - 4} rx={6} fill={palette.sunken} />
            {Array.from({ length: m }).map((_, b) => (
              <motion.rect key={b} animate={{ x: x0 + (b + s) * cw + 1, width: cw - 2 }} y={y0 + s * rh + 2} height={rh - 8} rx={5}
                fill={palette[tones[b % tones.length]]} fillOpacity={0.6} />
            ))}
          </g>
        ))}
        <Label x={x0} y={y0 + p * rh + 14} anchor="start" size={12}>time →  (each block = one microbatch through one stage; empty space = idle “bubble”)</Label>
      </Svg>
      <div className="mt-3"><Slider label="Microbatches in flight" value={m} min={1} max={16} onChange={setM} /></div>
      <p className="mt-3 text-center text-sm text-soft">
        Idle fraction with 4 stages: <span className="font-mono text-ink">(p−1)/(m+p−1) = {(bubble * 100).toFixed(0)}%</span>
      </p>
    </div>
  );
}

function ExpertRouting() {
  const steps = [
    { title: "Router picks experts", text: "A small router scores each token and chooses its top-k experts (k is often 2, up to 8 in some models). Different tokens go to different experts." },
    { title: "All-to-all dispatch", text: "Experts live on different GPUs, so every GPU sends each token to the GPU holding its chosen expert. This is an all-to-all exchange." },
    { title: "Experts compute locally", text: "Each GPU runs only its own experts, on whichever tokens arrived. Weights are never moved, only activations." },
    { title: "All-to-all combine", text: "Results travel back to the tokens' home GPUs and are mixed using the router weights." },
  ];
  const gx = [40, 200, 360, 520];
  const toks = [[0, 2], [1, 3], [2, 0], [3, 1]]; // [tokenGpu, expertGpu]
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={680} h={230} label="Expert parallelism: tokens are routed to GPUs holding their experts">
        {gx.map((x, g) => (
          <g key={g}>
            <rect x={x} y={20} width={120} height={50} rx={10} fill={palette.card} stroke={palette.line} strokeWidth={1.5} />
            <Label x={x + 60} y={42} size={12} bold tone="ink">GPU {g}</Label>
            <Label x={x + 60} y={60} size={11}>tokens {g * 2}–{g * 2 + 1}</Label>
            <motion.rect x={x} y={160} width={120} height={50} rx={10} fill={palette[tones[g]]} animate={{ fillOpacity: s === 2 ? 0.5 : 0.18 }} stroke={palette[tones[g]]} strokeWidth={1.5} />
            <Label x={x + 60} y={190} size={12} bold tone="ink">Expert {g}</Label>
          </g>
        ))}
        {toks.map(([from, to], i) => {
          const a = gx[from] + 60 + (i - 1.5) * 8, b = gx[to] + 60 + (i - 1.5) * 8;
          const show = s >= 1 && s <= 3;
          const back = s === 3;
          return (
            <motion.line key={i} x1={back ? b : a} y1={back ? 160 : 70} x2={back ? a : b} y2={back ? 70 : 160}
              stroke={palette[tones[to]]} strokeWidth={2.2} markerEnd="url(#arrow)" animate={{ opacity: show ? (s === 2 ? 0.3 : 1) : 0 }} />
          );
        })}
        {s === 0 && <Label x={340} y={125} size={12} tone="clay" bold>router: token → expert (colours show the chosen expert)</Label>}
        {s === 0 && toks.map(([from, to], i) => (
          <circle key={i} cx={gx[from] + 30 + i * 16} cy={85} r={6} fill={palette[tones[to]]} />
        ))}
      </Svg>
    )} />
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Tensor parallelism cuts every layer. Two other ways of dividing a model communicate far less often, which makes them
        suitable for slower links between nodes, and each introduces its own inefficiency.
      </p>

      <h2>Pipeline parallelism: split by depth</h2>
      <p>
        Give GPU 0 the first quarter of the layers, GPU 1 the next, and so on. Activations are handed from stage to stage, a
        small point-to-point message once per stage rather than two all-reduces per layer. Weight memory divides by the
        number of stages.
      </p>
      <p>
        The catch is idleness. One request can only be in one stage at a time, so the other stages wait. Splitting the batch into
        <strong> microbatches</strong> lets different stages work on different microbatches at once, but the first and last
        steps still leave <strong>bubbles</strong>.
      </p>
      <Figure caption="Four pipeline stages. More microbatches in flight shrink the bubble, but each token still passes through every stage in sequence.">
        <PipelineSchedule />
      </Figure>
      <Callout kind="warn" title="Latency does not improve">
        Pipelining raises throughput and capacity, not single-request speed: a token still traverses all layers one after another,
        and every stage-to-stage hop adds latency. For interactive decode, TP is usually the better first choice inside a node.
      </Callout>

      <h2>Expert parallelism: split mixture-of-experts</h2>
      <p>
        A mixture-of-experts (MoE) layer holds many feed-forward “experts” but each token uses only a few. Models such as
        Mixtral or DeepSeek-V3 therefore store far more parameters than they use per token. <strong>Expert parallelism (EP)</strong>
        places different experts on different GPUs and sends tokens to where their experts live.
      </p>
      <Figure caption="Each MoE layer needs two all-to-all exchanges: dispatch tokens out, combine results back.">
        <ExpertRouting />
      </Figure>
      <p>
        EP keeps each GPU's weight reads small, since it holds only a few experts. But the router can send many tokens to a
        popular expert, leaving its GPU as the straggler, and all-to-all traffic is sensitive to network latency. Serving stacks
        mitigate this with load-balanced routing, replicated hot experts, and by combining EP with data-parallel attention.
      </p>

      <Callout>
        Rule of thumb: TP within a node for latency, pipeline or expert parallelism across nodes where bandwidth is lower,
        and combine them when a model needs it. The cost of all of them is paid in communication, which a later lesson models
        in detail with <Tex>{"\\alpha"}</Tex>–<Tex>{"\\beta"}</Tex> costs.
      </Callout>
      <p>Next: instead of splitting a model, split the two phases of a request.</p>
    </>
  );
}
