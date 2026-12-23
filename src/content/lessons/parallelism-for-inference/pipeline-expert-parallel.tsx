"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Stepper, Slider, Svg, Label, Box, Tex, Code, DataTable, palette, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Term,
} from "@/components/kit";
import { Picture3D } from "@/components/kit/picture3d";

const STAGE_TONES: Tone[] = ["blue", "clay", "sage", "plum", "ochre", "teal", "blue", "clay"];

/* ----------------------------------------------------------------------------
 * 1. Does the model fit in one server?
 * ------------------------------------------------------------------------- */
const MODELS = [
  { id: "70b", name: "Llama 3 70B", params: 70.6 },
  { id: "405b", name: "Llama 3.1 405B", params: 405 },
  { id: "dsv3", name: "DeepSeek-V3", params: 671 },
];
function FitCalc() {
  const [model, setModel] = useState("405b");
  const [bytes, setBytes] = useState(2);
  const [gpuMem, setGpuMem] = useState(80);
  const m = MODELS.find((x) => x.id === model)!;
  const weights = m.params * bytes; // GB
  const gpus = Math.ceil(weights / gpuMem);
  const nodes = Math.ceil(gpus / 8);
  const W = 640, H = 232, x0 = 92, cw = 66, rh = 64;
  let left = weights;
  return (
    <div>
      <div className="space-y-3">
        <Choice label="Model" value={model} onChange={setModel} options={MODELS.map((x) => ({ value: x.id, label: x.name }))} />
        <Choice label="Weights in" value={bytes} onChange={setBytes} options={[{ value: 2, label: "BF16 (2 bytes)" }, { value: 1, label: "FP8 (1 byte)" }]} />
        <Choice label="GPU" value={gpuMem} onChange={setGpuMem} options={[{ value: 80, label: "H100 (80 GB)" }, { value: 141, label: "H200 (141 GB)" }]} />
      </div>
      <Svg w={W} h={H} label="Three 8-GPU servers; GPUs fill with model weights one after another">
        {[0, 1, 2].map((n) => (
          <g key={n}>
            <rect x={6} y={14 + n * rh} width={W - 12} height={rh - 10} rx={10} fill="none" stroke={n < nodes ? palette.line : palette.line} strokeOpacity={n < nodes ? 1 : 0.35} strokeDasharray={n < nodes ? undefined : "4 4"} />
            <Label x={50} y={14 + n * rh + 32} size={12} tone={n < nodes ? "ink" : "muted"} bold>Server {n + 1}</Label>
            {Array.from({ length: 8 }).map((_, g) => {
              const fill = Math.max(0, Math.min(1, left / gpuMem));
              left -= gpuMem;
              const x = x0 + g * cw, y = 14 + n * rh + 8;
              return (
                <g key={g}>
                  <rect x={x} y={y} width={cw - 8} height={rh - 26} rx={6} fill={palette.sunken} stroke={palette.line} strokeWidth={0.8} />
                  <motion.rect x={x} y={y} height={rh - 26} rx={6} fill={palette.blue} fillOpacity={0.55}
                    initial={false} animate={{ width: Math.max(0, (cw - 8) * fill) }} transition={{ duration: 0.4 }} />
                  <Label x={x + (cw - 8) / 2} y={y + 24} size={11} tone={fill > 0 ? "ink" : "muted"}>GPU {n * 8 + g}</Label>
                </g>
              );
            })}
          </g>
        ))}
        <Label x={W / 2} y={H - 8} size={11}>blue = weights only (the KV cache and activations need room on top)</Label>
      </Svg>
      <Stats items={[["Weights", `${weights.toFixed(0)} GB`], ["One server holds", `${8 * gpuMem} GB`], ["GPUs needed (weights)", gpus], ["Servers", nodes]]} />
      <p className="mt-3 text-center text-sm font-medium" style={{ color: nodes > 1 ? palette.clay : palette.sage }}>
        {nodes > 1 ? `Does not fit in one server: the model must span ${nodes} servers.` : "Fits in one server (if the KV cache also fits in what is left)."}
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. One token walking down the assembly line.
 * ------------------------------------------------------------------------- */
function AssemblyLine() {
  const steps = [
    { title: "Stage 0 works, the rest wait", text: "GPU 0 holds layers 0–19 of an 80-layer model. It runs them on the token and sends a small activation vector to GPU 1. GPUs 1–3 have nothing to do yet." },
    { title: "Hand-off to stage 1", text: "Only a vector of d_model numbers crosses the link (8,192 values, 16 KiB in BF16 for Llama 3 70B). GPU 1 runs layers 20–39 while GPU 0 now sits idle." },
    { title: "Stage 2", text: "The same token moves on. At any moment exactly one GPU is busy." },
    { title: "Stage 3 produces the token", text: "GPU 3 runs the last layers and the output head, and a new token is sampled. One full pass took as long as on one big GPU: no stage could start early." },
    { title: "The next token waits for this one", text: "Decode is autoregressive: token t+1 needs token t as input. So for a single request, stage 0 cannot start the next token until stage 3 finishes. Each GPU is busy one quarter of the time." },
  ];
  const sx = [30, 180, 330, 480];
  return (
    <Stepper steps={steps} render={(s) => {
      const at = Math.min(s, 3);
      const loop = s === 4;
      return (
        <Svg w={640} h={220} label="Four GPUs in a row each hold a quarter of the layers; one token moves through them in turn">
          {sx.map((x, i) => {
            const busy = !loop && i === at;
            return (
              <g key={i}>
                <motion.rect x={x} y={60} width={130} height={80} rx={12} stroke={palette[STAGE_TONES[i]]} strokeWidth={1.8}
                  initial={false} animate={{ fill: busy ? palette[STAGE_TONES[i]] : palette.card, fillOpacity: busy ? 0.28 : 1 }} />
                <Label x={x + 65} y={88} size={13} tone="ink" bold>GPU {i} · stage {i}</Label>
                <Label x={x + 65} y={108} size={11}>layers {i * 20}–{i * 20 + 19}</Label>
                <Label x={x + 65} y={128} size={11} tone={busy ? "clay" : "muted"} bold={busy}>{busy ? "busy" : "idle"}</Label>
                {i < 3 && <line x1={x + 130} y1={100} x2={sx[i + 1]} y2={100} stroke={palette.muted} strokeWidth={1.8} markerEnd="url(#arrow)" />}
              </g>
            );
          })}
          <motion.g initial={false} animate={{ x: loop ? 270 : sx[at] + 65 - 30 - 10, y: loop ? 158 : 0 }} transition={{ duration: 0.5 }}>
            <rect x={30} y={22} width={20} height={20} rx={5} fill={palette.clay} />
            <Label x={40} y={16} size={11} tone="clay" bold>token</Label>
          </motion.g>
          <path d="M 545 140 L 545 190 L 95 190 L 95 144" fill="none" stroke={palette.clay} strokeWidth={1.6} strokeDasharray="5 4" markerEnd="url(#arrow)" opacity={loop ? 1 : 0.25} />
          <Label x={320} y={208} size={11} tone={loop ? "clay" : "muted"}>new token feeds back into stage 0</Label>
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 3. Keep every stage busy with several groups of requests in flight.
 * ------------------------------------------------------------------------- */
const GROUP_TONES: Tone[] = ["blue", "clay", "sage", "plum", "ochre", "teal", "blue", "clay"];
function PipelineSchedule() {
  const [p, setP] = useState(4);
  const [m, setM] = useState(1);
  const slots = 16;
  const inFlight = Math.min(m, p);
  const W = 640, x0 = 70, cw = (W - x0 - 14) / slots, rh = 30, y0 = 26;
  const H = y0 + p * rh + 46;
  return (
    <div>
      <Svg w={W} h={H} label="Pipeline timeline: rows are stages, columns are time slots, coloured cells show which request group each stage is working on">
        {Array.from({ length: slots }).map((_, t) => <Label key={t} x={x0 + t * cw + cw / 2} y={18} size={11}>{t + 1}</Label>)}
        {Array.from({ length: p }).map((_, s) => (
          <g key={s}>
            <Label x={x0 - 10} y={y0 + s * rh + 19} anchor="end" size={11} tone="ink" bold>stage {s}</Label>
            {Array.from({ length: slots }).map((_, t) => {
              // group g enters stage 0 at slot g and loops every p slots; only the first min(m,p) groups can be in flight
              let g = -1;
              for (let k = 0; k < inFlight; k++) if (t >= k + s && (t - k - s) % p === 0) g = k;
              const tok = g >= 0 ? Math.floor((t - g - s) / p) + 1 : 0;
              return (
                <g key={t}>
                  <rect x={x0 + t * cw + 1} y={y0 + s * rh + 2} width={cw - 2} height={rh - 4} rx={4} fill={palette.sunken} />
                  {g >= 0 && (
                    <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25, delay: t * 0.02 }}>
                      <rect x={x0 + t * cw + 1} y={y0 + s * rh + 2} width={cw - 2} height={rh - 4} rx={4} fill={palette[GROUP_TONES[g]]} fillOpacity={0.6} />
                      <text x={x0 + t * cw + cw / 2} y={y0 + s * rh + 19} textAnchor="middle" fontSize={11} fill={palette.ink}>{String.fromCharCode(65 + g)}{tok}</text>
                    </motion.g>
                  )}
                </g>
              );
            })}
          </g>
        ))}
        <Label x={x0} y={y0 + p * rh + 18} anchor="start" size={11}>time slots → (one slot = one stage&apos;s share of a forward pass)</Label>
        <Label x={x0} y={y0 + p * rh + 36} anchor="start" size={11}>cell &quot;B3&quot; = group B, its 3rd token · grey = idle</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Pipeline stages" value={p} min={2} max={8} onChange={setP} />
        <Slider label="Groups in flight" value={m} min={1} max={8} onChange={setM} />
      </div>
      <Stats items={[["Stage utilisation", `${Math.round((inFlight / p) * 100)}%`], ["Tokens per slot (all groups)", (inFlight / p).toFixed(2)], ["Slots between a group's tokens", p], ["Groups waiting", Math.max(0, m - p)]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Stretch TP across two servers, or pipeline between them?
 * ------------------------------------------------------------------------- */
function TpVsPp() {
  const [n, setN] = useState(64);
  // Llama 3.1 405B in BF16 on 16 H100s (two 8-GPU servers). Rough model, assumptions in caption.
  const L = 126, d = 16384, wBytes = 810e9, hbm = 3.35e12;
  const nv = { lat: 4e-6, bw: 450e9 }, ib = { lat: 12e-6, bw: 50e9 };
  const ar = (link: typeof nv, tokens: number) => link.lat + (2 * tokens * d * 2) / link.bw; // ring all-reduce ≈ 2× the data
  const wTP = wBytes / 16 / hbm;
  const commTP = 2 * L * ar(ib, n);
  const tpLat = wTP + commTP;
  const wPP = 2 * (wBytes / 16 / hbm);
  const commPP = 2 * L * ar(nv, n / 2) + 2 * (ib.lat + ((n / 2) * d * 2) / ib.bw);
  const ppLat = wPP + commPP;
  const max = Math.max(tpLat, ppLat) * 1.08;
  const W = 640, x0 = 176, bw = W - x0 - 20;
  const row = (y: number, name: string, sub: string, w: number, c: number, tone: Tone) => (
    <g>
      <Label x={x0 - 10} y={y + 16} anchor="end" size={12} tone="ink" bold>{name}</Label>
      <Label x={x0 - 10} y={y + 32} anchor="end" size={11}>{sub}</Label>
      <rect x={x0} y={y} width={bw} height={36} rx={6} fill={palette.sunken} />
      <motion.rect x={x0} y={y} height={36} rx={6} fill={palette.blue} fillOpacity={0.55} initial={false} animate={{ width: (w / max) * bw }} transition={{ duration: 0.4 }} />
      <motion.rect y={y} height={36} rx={6} fill={palette[tone]} fillOpacity={0.7} initial={false} animate={{ x: x0 + (w / max) * bw, width: Math.max(1, (c / max) * bw) }} transition={{ duration: 0.4 }} />
      <Label x={x0 + 6} y={y + 52} anchor="start" size={11}>{`weights ${(w * 1e3).toFixed(1)} ms + talking ${(c * 1e3).toFixed(1)} ms = ${((w + c) * 1e3).toFixed(1)} ms per token`}</Label>
    </g>
  );
  return (
    <div>
      <Svg w={W} h={190} label="Per-token time for two ways of spreading a 405B model over two servers: time reading weights plus time communicating">
        {row(16, "TP 16", "across both servers", wTP, commTP, "clay")}
        {row(100, "TP 8 × PP 2", "TP inside, PP between", wPP, commPP, "ochre")}
        <rect x={x0} y={172} width={12} height={12} rx={3} fill={palette.blue} fillOpacity={0.55} />
        <Label x={x0 + 18} y={182} anchor="start" size={11}>reading weights from HBM</Label>
        <rect x={x0 + 200} y={172} width={12} height={12} rx={3} fill={palette.clay} fillOpacity={0.7} />
        <Label x={x0 + 218} y={182} anchor="start" size={11}>communication between GPUs</Label>
      </Svg>
      <div className="mt-3"><Slider label="Requests in flight" value={Math.log2(n)} min={0} max={8} onChange={(v) => setN(2 ** v)} format={() => String(n)} /></div>
      <Stats items={[["All-reduces per token (TP 16)", `${2 * L} over InfiniBand`], ["Cross-server hops (TP 8 × PP 2)", "2 per token"], ["Faster per token", tpLat < ppLat ? "TP 16" : "TP 8 × PP 2"]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Expert parallelism: dispatch, compute, combine.
 * ------------------------------------------------------------------------- */
const GPU_TONES: Tone[] = ["blue", "clay", "sage", "plum"];
const TOK_EXPERT = [3, 0, 5, 2, 1, 3, 6, 2]; // token i lives on GPU floor(i/2) and picks this expert (top-1 for clarity)
function ExpertRouting() {
  const steps = [
    { title: "Attention runs where the tokens live", text: "Each GPU holds two of the eight experts and a slice of the batch (two tokens). Attention runs locally. Then each token's router picks its expert; the number on a token is its pick." },
    { title: "Dispatch: an all-to-all", text: "Every token travels to the GPU that hosts its expert. Every GPU sends to and receives from every other GPU at once: this pattern is called all-to-all. Only activations move; expert weights never do." },
    { title: "Experts compute locally", text: "Each GPU runs its own experts on whatever arrived. GPU 1 got four tokens and GPU 2 got one, so the others wait for GPU 1: this is load imbalance." },
    { title: "Combine: a second all-to-all", text: "Results travel back to each token's home GPU, are weighted by the router score and added to the residual stream. Then the next layer starts. Two all-to-alls per MoE layer, every layer, every step." },
  ];
  const gx = [14, 170, 326, 482], gw = 144;
  const arrivedIndex = (i: number) => TOK_EXPERT.slice(0, i).filter((e) => Math.floor(e / 2) === Math.floor(TOK_EXPERT[i] / 2)).length;
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={640} h={250} label="Four GPUs each hold two experts; tokens travel to the GPU of their chosen expert and back">
        {gx.map((x, g) => {
          const load = TOK_EXPERT.filter((e) => Math.floor(e / 2) === g).length;
          return (
            <g key={g}>
              <rect x={x} y={14} width={gw} height={222} rx={12} fill={palette.card} stroke={palette.line} strokeWidth={1.4} />
              <Label x={x + gw / 2} y={34} size={12} tone="ink" bold>GPU {g}</Label>
              <Label x={x + 10} y={58} anchor="start" size={11}>home tokens</Label>
              <Label x={x + 10} y={128} anchor="start" size={11}>arrived</Label>
              {[0, 1].map((k) => (
                <motion.g key={k} initial={false} animate={{ opacity: s === 2 ? (g === 1 ? 1 : 0.75) : 1 }}>
                  <rect x={x + 8 + k * 66} y={172} width={62} height={30} rx={7} fill={palette[GPU_TONES[g]]} fillOpacity={s === 2 ? 0.35 : 0.15} stroke={palette[GPU_TONES[g]]} strokeWidth={1.4} />
                  <Label x={x + 39 + k * 66} y={192} size={12} tone="ink" bold>E{2 * g + k}</Label>
                </motion.g>
              ))}
              <Label x={x + gw / 2} y={224} size={11} tone={s === 2 && load > 2 ? "clay" : "muted"} bold={s === 2 && load > 2}>
                {s === 2 ? `${load} token${load === 1 ? "" : "s"}${load > 2 ? ": slowest" : ""}` : "experts"}
              </Label>
            </g>
          );
        })}
        {TOK_EXPERT.map((e, i) => {
          const home = Math.floor(i / 2), dest = Math.floor(e / 2);
          const away = s === 1 || s === 2;
          const x = away ? gx[dest] + 8 + arrivedIndex(i) * 33 : gx[home] + 10 + (i % 2) * 34;
          const y = away ? 136 : 66;
          return (
            <motion.g key={i} initial={false} animate={{ x, y }} transition={{ duration: 0.7, ease: "easeInOut" }}>
              <rect width={28} height={26} rx={6} fill={palette[GPU_TONES[dest]]} fillOpacity={s === 3 ? 0.85 : 0.55} stroke={palette[GPU_TONES[dest]]} />
              <text x={14} y={17} textAnchor="middle" fontSize={11} fontWeight={600} fill={palette.ink}>{s === 3 ? "✓" : e}</text>
            </motion.g>
          );
        })}
      </Svg>
    )} />
  );
}

/* ----------------------------------------------------------------------------
 * 6. How real deployments combine the splits.
 * ------------------------------------------------------------------------- */
const LAYOUTS = {
  tp8: { label: "TP 8 (one server)", note: "Llama 3 70B in BF16. All 8 GPUs split every layer; all-reduces stay on NVLink.", groups: (g: number) => (g < 8 ? 0 : -1), names: ["one TP group"] },
  pp: { label: "TP 8 × PP 2", note: "Llama 3.1 405B in BF16. Each server is a TP group holding half the layers; only one small activation crosses between servers per token.", groups: (g: number) => (g < 8 ? 0 : 1), names: ["stage 0 (layers 0–62)", "stage 1 (layers 63–125)"] },
  ep: { label: "DP attention + EP 16", note: "A large MoE. Every GPU runs attention for its own requests (data parallel) and holds 1/16 of the routed experts; tokens meet their experts through all-to-alls.", groups: (g: number) => g % 16, names: [] },
} as const;
function Layouts() {
  const [k, setK] = useState<keyof typeof LAYOUTS>("pp");
  const L = LAYOUTS[k];
  const W = 640, cw = 72;
  return (
    <div>
      <Choice value={k} onChange={setK} options={Object.entries(LAYOUTS).map(([v, x]) => ({ value: v as keyof typeof LAYOUTS, label: x.label }))} />
      <Svg w={W} h={196} label="Sixteen GPUs in two servers, coloured by the role each GPU plays in the chosen parallel layout">
        {[0, 1].map((n) => (
          <g key={n}>
            <rect x={6} y={14 + n * 84} width={W - 12} height={74} rx={10} fill="none" stroke={palette.line} />
            <Label x={14} y={30 + n * 84} anchor="start" size={11} bold>server {n + 1} · NVLink inside</Label>
            {Array.from({ length: 8 }).map((_, i) => {
              const g = n * 8 + i;
              const grp = L.groups(g);
              const tone: Tone = grp < 0 ? "line" : k === "ep" ? (["blue", "clay", "sage", "plum"] as Tone[])[g % 4] : grp === 0 ? "blue" : "clay";
              return (
                <g key={i}>
                  <motion.rect x={34 + i * cw} y={38 + n * 84} width={cw - 10} height={42} rx={7} stroke={palette[tone]} strokeWidth={1.4}
                    initial={false} animate={{ fill: grp < 0 ? palette.card : palette[tone], fillOpacity: grp < 0 ? 1 : 0.25 }} />
                  <Label x={34 + i * cw + (cw - 10) / 2} y={56 + n * 84} size={11} tone="ink">GPU {g}</Label>
                  <Label x={34 + i * cw + (cw - 10) / 2} y={72 + n * 84} size={11}>{grp < 0 ? "unused" : k === "ep" ? `E${g * 16}–${g * 16 + 15}` : k === "pp" ? `stage ${n}` : "TP rank"}</Label>
                </g>
              );
            })}
          </g>
        ))}
        {k === "pp" && <Label x={W / 2} y={188} size={11} tone="ochre" bold>↕ one activation per token crosses InfiniBand</Label>}
        {k === "ep" && <Label x={W / 2} y={188} size={11} tone="clay" bold>↕ all-to-all twice per MoE layer, inside and between servers</Label>}
        {k === "tp8" && <Label x={W / 2} y={188} size={11}>server 2 can serve a second copy (a data-parallel replica)</Label>}
      </Svg>
      <p className="mt-2 text-center text-sm text-soft">{L.note}{k === "ep" ? " Labels show which of 256 routed experts each GPU holds." : ""}</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        In the last chapter you split every layer across the GPUs of one server, and paid for it with two all-reduces per layer over NVLink.
        That works beautifully while all the GPUs sit in one box. But some models do not fit in one box, and some models are built from hundreds of small
        experts rather than a few big matrices. This chapter covers the two other ways to divide a model: by <strong>depth</strong> (pipeline parallelism)
        and by <strong>expert</strong> (expert parallelism). By the end you will be able to look at a model and a cluster and say which split goes where, and why.
      </p>

      <h2>When one server is not enough</h2>
      <p>
        An 8-GPU H100 server has 8 × 80 = 640 GB of HBM. Llama 3.1 405B has about 405 billion parameters; at 2 bytes each in BF16 that is 810 GB of weights
        before a single byte of KV cache. It does not fit. Try it:
      </p>
      <Figure title="Will the weights fit?" caption="Pick a model, a number format and a GPU. Watch the weights fill GPUs one by one. Notice that 405B in BF16 spills into a second server, while FP8 or H200s pull it back into one.">
        <FitCalc />
      </Figure>
      <p>
        Quantizing to FP8 is often the first answer (Meta shipped an FP8 version of 405B for exactly this reason). When that is not enough, or not wanted,
        the model must span two or more servers. And between servers the links are much slower than NVLink: an H100 server typically has one 400 Gb/s
        InfiniBand port per GPU, which is about <strong>50 GB/s</strong>, compared with about <strong>450 GB/s</strong> each way over NVLink, and each
        message also pays a higher fixed latency. (Recall these from <em>NVLink, NVSwitch and MIG</em>.)
      </p>
      <p>
        Tensor parallelism across that slower link is painful: Llama 3.1 405B has 126 layers, so every decode step would need 252 all-reduces over
        InfiniBand. We need a split that talks across the slow link rarely.
      </p>

      <h2>Pipeline parallelism: an assembly line of layers</h2>
      <p>
        A transformer is a stack of identical layers, applied one after another. <strong>Pipeline parallelism (PP)</strong> gives each GPU (or each group
        of GPUs) a consecutive slice of that stack, called a <strong>stage</strong>. The token&apos;s activation vector flows from stage to stage. The only thing that
        crosses between stages is that one vector: <Tex>{"d_{\\text{model}}"}</Tex> numbers per token, 16 KiB for Llama 3 70B in BF16.
      </p>
      <Analogy title="A car assembly line">
        <p>
          One station fits the engine, the next the wheels, the next the paint. Each station only needs its own tools (its own layers), and the only thing passed
          along is the car. But a single car still visits every station in order, so it is not finished any faster. The line pays off only when many cars are on it at once.
        </p>
      </Analogy>
      <Figure title="One request keeps only one GPU busy" caption="Step through one token on a 4-stage pipeline. Notice that only one GPU is ever busy, and in step 5 why the next token cannot start early.">
        <AssemblyLine />
      </Figure>
      <p>
        So pipelining <strong>divides the memory</strong> (each GPU holds a quarter of the weights) but, for one request, it does <strong>not</strong>{" "}
        divide the time. Each stage reads a quarter of the weights, in turn, so a full pass still reads all of them one after another. Compare tensor
        parallelism, where all GPUs read their share <em>at the same time</em> and the pass gets roughly 4× shorter.
      </p>

      <h2>Filling the pipeline</h2>
      <p>
        The fix is the one the assembly line already suggests: put several cars on the line. A serving engine splits its running requests into
        several <strong>groups</strong> (often called microbatches) and starts group B in stage 0 while group A moves to stage 1. In decode each group loops back to stage 0 after every token.
      </p>

      <Picture3D scene="stages" title="Four batches on one assembly line" caption="Drag from step 0 to 6. In the middle, all four GPUs are busy." />
      <Figure title="More requests fill the pipeline" caption="Start with 1 group: each stage is busy 1/p of the time. Raise the groups to match the stages and the grid fills. Notice that the gap between one group's tokens stays p slots no matter what.">
        <PipelineSchedule />
      </Figure>
      <p>
        Two rules fall out of this picture. First, you need at least as many request groups in flight as there are stages, or GPUs sit idle (the
        idle cells are called <strong>pipeline bubbles</strong>). Second, filling the bubbles raises <strong>throughput</strong>, never per-token latency:
        each group still waits <Tex>{"p"}</Tex> slots for its next token. vLLM, for example, keeps this many batches in flight when you set{" "}
        <code>--pipeline-parallel-size</code>.
      </p>
      <Callout kind="warn" title="Pipeline bubbles are worse when stages are uneven">
        The slowest stage sets the pace for the whole line. If one stage also holds the 128K-entry output head or gets requests with longer contexts, the
        others wait for it. Engines balance stages by moving layers, but the split is never perfectly even.
      </Callout>

      <h2>Which split goes on which link</h2>
      <p>
        Now the trade becomes clear. Tensor parallelism makes one token faster but talks on every layer. Pipeline parallelism talks once per stage
        boundary but does not make one token faster. So the standard recipe for a model that spans servers is: <strong>tensor parallelism inside
        a server, pipeline parallelism between servers</strong>. Here is a rough comparison for Llama 3.1 405B in BF16 on two 8-GPU H100 servers.
      </p>
      <Figure title="Few requests or many, different split" caption="Drag the number of requests decoding together. At 1 request, stretching TP across both servers still wins: 252 small messages are cheap. As the batch grows, every all-reduce carries more data over 50 GB/s InfiniBand and TP 16 falls behind. Rough model: HBM 3.35 TB/s; NVLink 450 GB/s + 4 µs, InfiniBand 50 GB/s + 12 µs per collective (assumed); KV reads ignored.">
        <TpVsPp />
      </Figure>
      <p>Most engines expose this directly. In vLLM, the TP-inside, PP-between layout for two servers is one line:</p>
      <Code title="vLLM: Llama 3.1 405B over two 8-GPU servers">{`vllm serve meta-llama/Llama-3.1-405B-Instruct \\
    --tensor-parallel-size 8 \\
    --pipeline-parallel-size 2`}</Code>
      <Picture>
        <p>
          Picture each server as a team that works on every layer together, shouting to each other constantly over a fast intercom (NVLink).
          Two teams stand in a line; the first hands a short note through a window to the second (InfiniBand) once per token. Shout inside the room; pass notes between rooms.
        </p>
      </Picture>

      <h2>Expert parallelism: give each GPU its own experts</h2>
      <p>
        Recall from <em>Mixture of experts</em>: a mixture-of-experts (MoE) layer replaces one big feed-forward block with many smaller
        &ldquo;experts&rdquo;, and a small router sends each token to only a few of them (its top-<Tex>{"k"}</Tex>). DeepSeek-V3 has 256 routed experts per layer and
        picks 8 per token.
      </p>
      <p>
        You could tensor-split every expert like a dense layer, but there is a more natural cut: <strong>expert parallelism (EP)</strong> places{" "}
        <em>whole experts</em> on different GPUs. Weights stay put; tokens travel to wherever their chosen experts live, using an{" "}
        <Term tip="A collective in which every GPU sends a different piece of data to every other GPU at the same time. Each piece is small, but there are many destinations.">all-to-all</Term>.
      </p>
      <Figure title="Each token visits its expert's GPU" caption="Step through one MoE layer with 4 GPUs, 8 experts and 8 tokens (top-1 routing to keep it readable). Watch each token travel to its expert's GPU, and notice which GPU ends up with the most work.">
        <ExpertRouting />
      </Figure>
      <p>
        Two costs come with EP, and both get a full treatment in the next chapter. The all-to-all happens twice per MoE layer, so its latency lands on every
        decode step. And routing is not even: whichever GPU receives the most tokens sets the pace, exactly like the slowest stage of a pipeline.
        The benefit is large: each GPU stores and reads only its own experts, and no expert weight ever crosses a link.
      </p>
      <Callout>
        Every way of splitting a model trades memory for communication. Tensor parallelism talks on every layer and cuts latency; pipeline parallelism
        talks once per stage and cuts only memory; expert parallelism talks twice per MoE layer and cuts the expert weights each GPU must hold and read.
        Put the chatty split on the fastest link.
      </Callout>

      <h2>Putting the splits together</h2>
      <p>
        Real deployments mix these. A very common layout for big MoE models runs attention <strong>data parallel</strong> (each GPU has a full copy of the small
        attention weights and serves its own requests) and the experts <strong>expert parallel</strong>, so the huge expert weights are divided and the small
        attention weights are not. vLLM calls this <code>--data-parallel-size N --enable-expert-parallel</code>.
      </p>
      <Figure title="Keep the chatty part on fast links" caption="Switch between three layouts on the same 16 GPUs. Notice where each one's communication crosses the slow link between servers.">
        <Layouts />
      </Figure>
      <DataTable
        head={["", "Tensor (TP)", "Pipeline (PP)", "Expert (EP)"]}
        rows={[
          ["What is split", "every weight matrix", "the stack of layers", "the set of experts"],
          ["Talks", "2 all-reduces per layer", "1 send per stage boundary", "2 all-to-alls per MoE layer"],
          ["Cuts per-token latency?", "yes", "no", "yes (each GPU reads fewer experts)"],
          ["Needs", "fastest link (NVLink)", "enough request groups in flight", "even routing, low-latency all-to-all"],
          ["Typical place", "inside a server", "between servers", "inside and across servers, for MoE"],
        ]}
      />

      <Quiz
        q="You serve a model with 4 pipeline stages but only ever have 2 request groups in flight. Roughly what fraction of the time is each GPU busy?"
        choices={["100%", "50%", "25%", "It depends on the link speed"]}
        answer={1}
        explain="Each group occupies one stage at a time, so at most 2 of the 4 stages are busy in any slot: about 50%. You need at least as many groups in flight as stages to fill the bubbles."
      />
      <Quiz
        q="A model fits in one 8-GPU server either way. Why would you still choose TP 8 over PP 8 for an interactive chatbot?"
        choices={[
          "PP uses more memory",
          "TP has all 8 GPUs read their weight slices at the same time, so each token is about 8× faster; PP reads the slices one after another",
          "PP cannot run on NVLink",
          "TP needs no communication",
        ]}
        answer={1}
        explain="Decode time is set by reading weights. TP divides that reading across GPUs working in parallel; PP only divides memory, so a token still waits for all stages in turn. PP's advantage, talking rarely, matters only on slow links."
      />

      <Recap items={[
        <>Pipeline parallelism gives each GPU a slice of consecutive layers; only one activation vector per token crosses between stages.</>,
        <>For one request a pipeline divides memory but not time; you need at least as many request groups in flight as stages to avoid bubbles.</>,
        <>Tensor parallelism inside a server and pipeline parallelism between servers puts the chatty split on NVLink and the quiet one on InfiniBand.</>,
        <>Expert parallelism places whole experts on different GPUs and moves tokens to them with two all-to-alls per MoE layer.</>,
        <>Every split trades memory for communication; the slowest stage or busiest expert GPU sets the pace.</>,
      ]} />
      <p>Next: <em>Serving a mixture of experts</em>, where expert parallelism meets the roofline, and you will see why DeepSeek spreads one model over more than a hundred GPUs.</p>
    </>
  );
}
