"use client";
import { useState, type ReactNode } from "react";
import {
  Callout, Figure, Slider, Tex, Code, DataTable, Term,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Svg, Box, Arrow, Label, palette, type Tone,
} from "@/components/kit";
import { Picture3D } from "@/components/kit/picture3d";

/* ----------------------------------------------------------------------------
 * Shared assumptions. Prefill runs at about half of an H100's dense BF16 peak.
 * Prefill FLOPs ≈ 2 × active parameters × prompt tokens (attention term ignored).
 * ------------------------------------------------------------------------- */
const PREFILL_FLOPS_PER_GPU = 0.5 * 989e12;

const MODELS = {
  l70: { label: "Llama 3 70B", kv: 327680, active: 70.6e9, note: "80 layers × 8 KV heads × 128 × 2 (K and V) × 2 bytes" },
  l8: { label: "Llama 3 8B", kv: 131072, active: 8.03e9, note: "32 layers × 8 KV heads × 128 × 2 × 2 bytes" },
  ds: { label: "DeepSeek-V3 (MLA)", kv: 70272, active: 37e9, note: "61 layers × (512 + 64) values × 2 bytes" },
} as const;
type ModelId = keyof typeof MODELS;

const LINKS = {
  nvl: { label: "NVLink, same domain (450 GB/s)", gbs: 450 },
  ib: { label: "InfiniBand 400 Gb/s (≈ 50 GB/s)", gbs: 50 },
  e100: { label: "100 Gb Ethernet (≈ 12.5 GB/s)", gbs: 12.5 },
  e25: { label: "25 Gb Ethernet (≈ 3.1 GB/s)", gbs: 3.125 },
} as const;
type LinkId = keyof typeof LINKS;

function ms(s: number) {
  return s >= 1 ? `${s.toFixed(2)} s` : `${(s * 1000).toFixed(s < 0.01 ? 1 : 0)} ms`;
}

/* Widget 1: how big is the KV cache to move, and how long does it take? */
function TransferCalc() {
  const [model, setModel] = useState<ModelId>("l70");
  const [link, setLink] = useState<LinkId>("ib");
  const [prompt, setPrompt] = useState(8192);
  const M = MODELS[model];
  const gpus = 8; // prefill instance; each GPU has its own link
  const kvBytes = M.kv * prompt;
  const prefill = (2 * M.active * prompt) / (gpus * PREFILL_FLOPS_PER_GPU);
  const transfer = kvBytes / (gpus * LINKS[link].gbs * 1e9);
  const producedPerGpu = (PREFILL_FLOPS_PER_GPU / (2 * M.active)) * M.kv / 1e9; // GB/s of KV each prefill GPU creates
  return (
    <div>
      <div className="space-y-2">
        <Choice label="Model" value={model} onChange={setModel} options={(Object.keys(MODELS) as ModelId[]).map((k) => ({ value: k, label: MODELS[k].label }))} />
        <Choice label="Link per prefill GPU" value={link} onChange={setLink} options={(Object.keys(LINKS) as LinkId[]).map((k) => ({ value: k, label: LINKS[k].label }))} />
        <Slider label="Prompt length" value={prompt} min={256} max={131072} step={256} onChange={setPrompt} format={(v) => `${v.toLocaleString("en-US")} tokens`} />
      </div>
      <Stats items={[
        ["KV cache per token", `${(M.kv / 1024).toFixed(0)} KiB`],
        ["KV cache for this prompt", kvBytes >= 1e9 ? `${(kvBytes / 1e9).toFixed(2)} GB` : `${(kvBytes / 1e6).toFixed(0)} MB`],
        ["Prefill on 8 H100s", ms(prefill)],
        ["Transfer, 8 links in parallel", ms(transfer)],
        ["Transfer ÷ prefill", `${((transfer / prefill) * 100).toFixed(1)}%`],
        ["KV each prefill GPU produces", `${producedPerGpu.toFixed(2)} GB/s`],
      ]} />
      <p className="mt-2 font-sans text-xs text-muted">
        KV size: {M.note}, BF16. Prefill estimate: 2 × active parameters × tokens at about half of an H100&apos;s dense BF16 peak, ignoring the attention term
        (which makes long prompts slower, so the transfer share is even smaller). If the transfer is sent layer by layer during prefill, most of it is hidden.
      </p>
    </div>
  );
}

/* Widget 2: how many prefill instances does one decode instance need? */
function RatioCalc() {
  const [prompt, setPrompt] = useState(2000);
  const [out, setOut] = useState(200);
  // One instance = 8 H100s at TP 8, Llama 3 70B BF16.
  const prefillTokS = (8 * PREFILL_FLOPS_PER_GPU) / (2 * 70.6e9);
  const prefillReqS = prefillTokS / prompt;
  const freeBytes = 435e9; // 8 × (80 − 17.6 − 8) GB
  const batch = Math.max(1, Math.min(128, Math.floor(freeBytes / ((prompt + out) * 327680))));
  const kvRead = (batch * (prompt + out / 2) * 327680) / 8; // per GPU per step
  const step = 5.3e-3 + kvRead / 3.35e12 + 1.6e-3;
  const decodeTokS = batch / step;
  const decodeReqS = decodeTokS / out;
  const ratio = decodeReqS / prefillReqS;
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Prompt length" value={prompt} min={100} max={32000} step={100} onChange={setPrompt} format={(v) => `${v.toLocaleString("en-US")} tokens`} />
        <Slider label="Output length" value={out} min={20} max={4000} step={20} onChange={setOut} format={(v) => `${v.toLocaleString("en-US")} tokens`} />
      </div>
      <Stats items={[
        ["One prefill instance", `${prefillReqS.toFixed(1)} requests/s`],
        ["Decode batch that fits", `${batch} requests`],
        ["Decode step (TPOT)", `${(step * 1000).toFixed(1)} ms`],
        ["One decode instance", `${decodeReqS.toFixed(1)} requests/s`],
        ["Prefill instances per decode instance", ratio >= 1 ? `≈ ${ratio.toFixed(1)} : 1` : `≈ 1 : ${(1 / ratio).toFixed(1)}`],
      ]} />
      <p className="mt-2 font-sans text-xs text-muted">
        Rough model, Llama 3 70B in BF16, every instance 8 H100s at TP 8. Prefill at about half of peak; decode step = 5.3 ms of weight reads + KV reads at
        3.35 TB/s + 1.6 ms of all-reduces (from <em>Tensor parallelism</em>), batch capped at 128 or by free memory. Real systems also leave headroom for bursts.
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Static figures. One helper for repeated shapes: a labelled bar on a lane.
 * ------------------------------------------------------------------------- */
const r1 = (v: number) => +v.toFixed(1);

function LaneBar({ x, y, w, h = 14, tone, label, dashed = false, opacity = 0.55 }: {
  x: number; y: number; w: number; h?: number; tone: Tone; label?: string; dashed?: boolean; opacity?: number;
}) {
  return (
    <g>
      <rect x={r1(x)} y={y} width={r1(Math.max(1, w))} height={h} rx={3} fill={palette[tone]} fillOpacity={opacity}
        stroke={palette[tone]} strokeWidth={1} strokeDasharray={dashed ? "4 3" : undefined} />
      {label && <text x={r1(x + w / 2)} y={y + h / 2 + 4} textAnchor="middle" fontSize={11} fontWeight={600} fill={palette.ink}>{label}</text>}
    </g>
  );
}

/* Figure: prefill and decode on the H100 roofline. */
function RooflineTwoDots() {
  const X0 = 80, X1 = 600, Y0 = 240, Y1 = 30;
  const lx = (ai: number) => r1(X0 + (Math.log10(ai) / 4) * (X1 - X0));
  const ly = (t: number) => r1(Y0 - ((Math.log10(t) - 1) / (Math.log10(2000) - 1)) * (Y0 - Y1));
  const ridge = 989 / 3.35;
  const dec = { x: lx(32), y: ly(3.35 * 32) };
  const pre = { x: lx(2000), y: ly(989) };
  return (
    <Svg w={640} h={322} label="Log-log roofline for an H100 in BF16 with decode on the memory slope and prefill on the compute roof">
      {[10, 100, 1000].map((t) => (
        <g key={t}>
          <line x1={X0} x2={X1} y1={ly(t)} y2={ly(t)} stroke={palette.line} strokeOpacity={0.35} />
          <Label x={X0 - 8} y={ly(t) + 4} anchor="end" size={11}>{t.toLocaleString("en-US")}</Label>
        </g>
      ))}
      {[1, 10, 100, 1000, 10000].map((a) => (
        <g key={a}>
          <line x1={lx(a)} x2={lx(a)} y1={Y0} y2={Y0 + 5} stroke={palette.line} />
          <Label x={lx(a)} y={Y0 + 18} size={11}>{a.toLocaleString("en-US")}</Label>
        </g>
      ))}
      <line x1={X0} x2={X1} y1={Y0} y2={Y0} stroke={palette.line} />
      <line x1={X0} x2={X0} y1={Y1} y2={Y0} stroke={palette.line} />
      <Label x={(X0 + X1) / 2} y={Y0 + 36} size={12}>arithmetic intensity (FLOP per byte, log scale)</Label>
      <text x={22} y={(Y0 + Y1) / 2} transform={`rotate(-90 22 ${(Y0 + Y1) / 2})`} textAnchor="middle" fontSize={12} fill={palette.muted}>TFLOP/s (log scale)</text>
      {/* roofs */}
      <polyline points={`${lx(3)},${ly(3.35 * 3)} ${lx(ridge)},${ly(989)} ${lx(10000)},${ly(989)}`} fill="none" stroke={palette.ink} strokeWidth={2.2} />
      <text x={230} y={198} transform="rotate(-35 230 198)" fontSize={11} fill={palette.muted}>memory roof 3.35 TB/s</text>
      <Label x={X1} y={ly(989) - 8} anchor="end" size={11}>compute roof 989 TFLOP/s</Label>
      <line x1={lx(ridge)} x2={lx(ridge)} y1={ly(989)} y2={Y0} stroke={palette.plum} strokeDasharray="4 3" />
      <Label x={lx(ridge) + 6} y={Y0 - 8} anchor="start" size={11} tone="plum">ridge ≈ 295 FLOP/B</Label>
      {/* decode */}
      <circle cx={dec.x} cy={dec.y} r={7} fill={palette.ochre} stroke={palette.card} strokeWidth={1.5} />
      <Label x={dec.x - 12} y={dec.y - 40} anchor="end" size={12} tone="ochre" bold>decode, batch 32</Label>
      <Label x={dec.x - 12} y={dec.y - 26} anchor="end" size={11}>≈ 32 FLOP/B</Label>
      <Label x={dec.x - 12} y={dec.y - 12} anchor="end" size={11} tone="ochre">memory-bound: wants bandwidth</Label>
      {/* prefill */}
      <circle cx={pre.x} cy={pre.y} r={7} fill={palette.clay} stroke={palette.card} strokeWidth={1.5} />
      <Label x={pre.x} y={pre.y + 26} size={12} tone="clay" bold>prefill, 2,000-token prompt</Label>
      <Label x={pre.x} y={pre.y + 40} size={11}>≈ 2,000 FLOP/B</Label>
      <Label x={pre.x} y={pre.y + 54} size={11} tone="clay">compute-bound: wants FLOPs</Label>
      {/* clocks */}
      {([[200, "clay", "TTFT ← prefill"], [400, "ochre", "TPOT ← decode"]] as [number, Tone, string][]).map(([x, t, s]) => (
        <g key={s}>
          <circle cx={x - 58} cy={305} r={8} fill="none" stroke={palette[t]} strokeWidth={1.5} />
          <path d={`M${x - 58} 305 V300 M${x - 58} 305 H${x - 54}`} stroke={palette[t]} strokeWidth={1.5} />
          <Label x={x - 44} y={309} anchor="start" size={12} tone={t} bold>{s}</Label>
        </g>
      ))}
    </Svg>
  );
}

/* Figure: three ways to schedule R1, R2 (decoding) and R3 (8,000-token prompt). */
function ThreeTimelines() {
  const tx = (ms: number) => r1(90 + ms * 1.04);
  const every = (a: number, b: number, p = 7) => { const o: number[] = []; for (let t = a; t < b; t += p) o.push(t); return o; };
  const ticks = (ts: number[], y: number, k: string) => ts.map((t) => <LaneBar key={k + t} x={tx(t)} y={y} w={4.5} h={13} tone="blue" opacity={0.85} />);
  const chunks = Array.from({ length: 16 }, (_, k) => 50 + 20 * k);
  const panels: { title: string; note: string; rows: ReactNode[] }[] = [
    {
      title: "1 · Colocated, whole prompt at once", note: "R1 and R2 freeze for ≈ 290 ms",
      rows: [
        <g key="a">{ticks([...every(0, 50), ...every(340, 500)], 0, "a")}<Label x={tx(195)} y={11} size={11}>stream frozen ≈ 290 ms</Label></g>,
        <g key="b">{ticks([...every(0, 50), ...every(340, 500)], 0, "b")}</g>,
        <g key="c"><LaneBar x={tx(50)} y={0} w={290 * 1.04} h={13} tone="clay" label="prefill R3 (290 ms)" />{ticks(every(340, 500), 0, "c")}</g>,
      ],
    },
    {
      title: "2 · Colocated, chunked prefill", note: "steps stretch to ≈ 20 ms",
      rows: [
        <g key="a">{ticks([...every(0, 50), ...chunks, ...every(370, 500)], 0, "a")}</g>,
        <g key="b">{ticks([...every(0, 50), ...chunks, ...every(370, 500)], 0, "b")}</g>,
        <g key="c">{chunks.map((t) => <LaneBar key={t} x={tx(t + 6)} y={0} w={13 * 1.04} h={13} tone="clay" />)}{ticks(every(370, 500), 0, "c")}</g>,
      ],
    },
    {
      title: "3 · Disaggregated", note: "R1 and R2 on the decode GPUs: a steady 7 ms",
      rows: [
        <g key="a">{ticks(every(0, 500), 0, "a")}</g>,
        <g key="b">{ticks(every(0, 500), 0, "b")}</g>,
        <g key="c">
          <LaneBar x={tx(50)} y={0} w={290 * 1.04} h={13} tone="clay" label="prefill R3 on the prefill GPUs" />
          <LaneBar x={tx(341)} y={0} w={7} h={13} tone="ochre" opacity={0.9} />
          {ticks(every(351, 500), 0, "c")}
        </g>,
      ],
    },
  ];
  return (
    <Svg w={640} h={352} label="Three timelines from 0 to 500 ms showing how R1 and R2's decode steps are affected by R3's prefill under colocated, chunked and disaggregated scheduling">
      {panels.map((p, i) => {
        const top = 8 + i * 92;
        return (
          <g key={p.title}>
            <Label x={14} y={top + 12} anchor="start" size={12} tone="ink" bold>{p.title}</Label>
            <Label x={tx(500)} y={top + 12} anchor="end" size={11}>{p.note}</Label>
            {p.rows.map((row, k) => {
              const y = top + 20 + k * 20 + (i === 2 && k === 2 ? 8 : 0);
              return (
                <g key={k}>
                  <Label x={60} y={y + 11} anchor="end" size={11} tone="ink">{`R${k + 1}`}</Label>
                  <line x1={tx(0)} x2={tx(500)} y1={y + 6.5} y2={y + 6.5} stroke={palette.line} strokeOpacity={0.3} />
                  <g transform={`translate(0 ${y})`}>{row}</g>
                </g>
              );
            })}
            {i === 2 && (
              <g>
                <line x1={tx(0)} x2={tx(500)} y1={top + 63} y2={top + 63} stroke={palette.line} strokeDasharray="3 3" />
                <line x1={tx(344)} x2={tx(344)} y1={top + 84} y2={top + 94} stroke={palette.ochre} strokeWidth={1.5} />
                <Label x={tx(344) + 6} y={top + 105} anchor="end" size={11} tone="ochre">KV transfer (a few ms), then R3 decodes on the decode GPUs</Label>
              </g>
            )}
          </g>
        );
      })}
      <line x1={tx(0)} x2={tx(500)} y1={312} y2={312} stroke={palette.line} />
      {[0, 100, 200, 300, 400, 500].map((t) => (
        <g key={t}>
          <line x1={tx(t)} x2={tx(t)} y1={312} y2={317} stroke={palette.line} />
          <Label x={tx(t)} y={329} size={11}>{`${t} ms`}</Label>
        </g>
      ))}
      <g transform="translate(150 340)">
        <rect width={5} height={11} y={-9} fill={palette.blue} fillOpacity={0.85} /><Label x={10} y={0} anchor="start" size={11}>decode step (≈ 7 ms)</Label>
        <rect x={150} width={12} height={11} y={-9} rx={2} fill={palette.clay} fillOpacity={0.55} /><Label x={168} y={0} anchor="start" size={11}>R3 prefill</Label>
        <rect x={250} width={12} height={11} y={-9} rx={2} fill={palette.ochre} fillOpacity={0.9} /><Label x={268} y={0} anchor="start" size={11}>KV transfer</Label>
      </g>
    </Svg>
  );
}

/* Figure: the disaggregated architecture. */
function GpuInstance({ x, y, tone }: { x: number; y: number; tone: Tone }) {
  return (
    <g>
      <rect x={x} y={y} width={136} height={44} rx={8} fill={palette.card} stroke={palette[tone]} strokeOpacity={0.6} />
      {Array.from({ length: 8 }).map((_, i) => (
        <rect key={i} x={x + 8 + (i % 4) * 17} y={y + 7 + Math.floor(i / 4) * 16} width={13} height={13} rx={2} fill={palette[tone]} fillOpacity={0.45} />
      ))}
      <Label x={x + 82} y={y + 26} anchor="start" size={11} tone="ink">8 GPUs</Label>
    </g>
  );
}
function StepDot({ x, y, n }: { x: number; y: number; n: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={9} fill={palette.ink} />
      <text x={x} y={y + 4} textAnchor="middle" fontSize={11} fontWeight={700} fill={palette.card}>{n}</text>
    </g>
  );
}
function Architecture() {
  return (
    <Svg w={680} h={318} label="A router sends prompts to a prefill pool of two 8-GPU instances; KV caches move over RDMA to a decode pool of three instances, which streams tokens">
      <Label x={50} y={96} size={12}>requests</Label>
      <Arrow x1={50} y1={102} x2={50} y2={128} />
      <Box x={10} y={130} w={80} h={44} label="router" tone="ink" />
      <Arrow x1={90} y1={146} x2={137} y2={146} />
      <Label x={114} y={138} size={11}>prompt</Label>
      <StepDot x={114} y={166} n={1} />
      {/* prefill pool */}
      <rect x={140} y={34} width={160} height={216} rx={14} fill={palette.clay} fillOpacity={0.06} stroke={palette.clay} strokeWidth={1.5} />
      <StepDot x={158} y={52} n={2} />
      <Label x={230} y={56} size={13} tone="clay" bold>prefill pool</Label>
      <GpuInstance x={152} y={72} tone="clay" />
      <GpuInstance x={152} y={128} tone="clay" />
      <Label x={220} y={208} size={11}>compute-bound,</Label>
      <Label x={220} y={222} size={11}>big GEMMs,</Label>
      <Label x={220} y={236} size={11} tone="clay" bold>sized for TTFT</Label>
      {/* KV hand-over */}
      {[0, 1, 2, 3, 4].map((i) => (
        <rect key={i} x={336 + i * 10} y={118 - i * 3} width={22} height={8} rx={2} fill={palette.ochre} fillOpacity={0.35 + i * 0.1} stroke={palette.ochre} strokeWidth={0.8} />
      ))}
      <polygon points="304,140 398,140 398,133 416,146 398,159 398,152 304,152" fill={palette.ochre} fillOpacity={0.8} />
      <Label x={360} y={84} size={11} tone="ochre" bold>KV cache over RDMA</Label>
      <Label x={360} y={98} size={11}>(NIXL / Mooncake)</Label>
      <Label x={360} y={180} size={11}>one block per layer</Label>
      <StepDot x={360} y={200} n={3} />
      {/* decode pool */}
      <rect x={420} y={24} width={180} height={226} rx={14} fill={palette.blue} fillOpacity={0.06} stroke={palette.blue} strokeWidth={1.5} />
      <StepDot x={440} y={42} n={4} />
      <Label x={518} y={46} size={13} tone="blue" bold>decode pool</Label>
      <GpuInstance x={442} y={58} tone="blue" />
      <GpuInstance x={442} y={108} tone="blue" />
      <GpuInstance x={442} y={158} tone="blue" />
      <Label x={510} y={222} size={11}>memory-bound, big batches,</Label>
      <Label x={510} y={238} size={11} tone="blue" bold>sized for TPOT</Label>
      <Arrow x1={602} y1={140} x2={668} y2={140} />
      <Label x={635} y={118} size={11}>streamed</Label>
      <Label x={635} y={131} size={11}>tokens</Label>
      {/* conditional path */}
      <path d="M50 174 V284 H510 V254" fill="none" stroke={palette.muted} strokeWidth={1.6} strokeDasharray="5 4" markerEnd="url(#arrow)" />
      <Label x={280} y={302} size={11}>short prompt: send straight to decode and prefill locally</Label>
    </Svg>
  );
}

/* Figure: layer-by-layer KV sending versus sending after prefill. */
function LayerwiseOverlap() {
  const X0 = 100, S = 50, BW = 46, SW = 30;
  const names = ["L1", "L2", "L3", "L4", "…", "L78", "L79", "L80"];
  const compute = (y: number) => names.map((n, i) => n === "…"
    ? <Label key={i} x={X0 + i * S + BW / 2} y={y + 16} size={13} tone="muted" bold>…</Label>
    : <LaneBar key={i} x={X0 + i * S} y={y} w={BW} h={24} tone="clay" label={n} />);
  const end = X0 + 8 * S - 4;
  const bracket = (x1: number, x2: number, y: number, text: string) => (
    <g>
      <path d={`M${x1} ${y - 5} V${y} H${x2} V${y - 5}`} fill="none" stroke={palette.ochre} strokeWidth={1.5} />
      <Label x={(x1 + x2) / 2} y={y + 15} size={11} tone="ochre" bold>{text}</Label>
    </g>
  );
  return (
    <Svg w={660} h={262} label="Two timelines: sending each layer's KV cache as soon as it is computed hides almost all of the transfer; sending everything after prefill exposes all of it">
      <Label x={14} y={18} anchor="start" size={12} tone="ink" bold>Send layer by layer</Label>
      <Label x={14} y={46} anchor="start" size={11}>compute</Label>
      <Label x={14} y={78} anchor="start" size={11}>network</Label>
      {compute(30)}
      {names.map((n, i) => n === "…" ? null : <LaneBar key={i} x={X0 + (i + 1) * S - 4} y={64} w={SW} h={22} tone="ochre" label={n} />)}
      <line x1={end} x2={end} y1={26} y2={92} stroke={palette.muted} strokeDasharray="3 3" />
      <Label x={end} y={22} size={11}>prefill ends</Label>
      {bracket(end, end + SW, 100, "the only exposed transfer time")}
      <Label x={14} y={150} anchor="start" size={12} tone="ink" bold>Send everything after prefill</Label>
      <Label x={14} y={178} anchor="start" size={11}>compute</Label>
      <Label x={14} y={210} anchor="start" size={11}>network</Label>
      {compute(162)}
      <LaneBar x={end} y={196} w={140} h={22} tone="ochre" label="send KV of all 80 layers" />
      <line x1={end} x2={end} y1={158} y2={224} stroke={palette.muted} strokeDasharray="3 3" />
      {bracket(end, end + 140, 232, "all of it is exposed")}
    </Svg>
  );
}

/* Figure: when disaggregation pays. */
function WhenItPays() {
  const X = 120, Y = 24, CW = 250, CH = 110;
  const cell = (c: number, r: number, tone: Tone, lines: string[], bold = false, fill = true) => (
    <g>
      <rect x={X + c * CW} y={Y + r * CH} width={CW - 4} height={CH - 4} rx={10} fill={fill ? palette[tone] : palette.card} fillOpacity={fill ? 0.14 : 1} stroke={palette[tone]} strokeWidth={1.5} />
      {lines.map((l, k) => (
        <Label key={k} x={X + c * CW + CW / 2 - 2} y={Y + r * CH + CH / 2 - (lines.length - 1) * 8 + k * 16 + 2} size={bold && k === 0 ? 14 : 12} tone={bold && k === 0 ? tone : "ink"} bold={bold && k === 0}>{l}</Label>
      ))}
    </g>
  );
  return (
    <Svg w={640} h={316} label="A two-by-two decision map of prompt length against traffic size; only long prompts at large scale clearly favour disaggregation">
      {cell(0, 0, "line", ["colocate, or", "conditional disaggregation"], false, false)}
      {cell(1, 0, "clay", ["disaggregate", "clear win"], true)}
      {cell(0, 1, "sage", ["colocate,", "chunked prefill"], true)}
      {cell(1, 1, "line", ["chunked prefill;", "disaggregate only if", "TPOT targets are missed"], false, false)}
      <Label x={X + CW * 0.5} y={Y + 2 * CH + 16} size={11}>short</Label>
      <Label x={X + CW * 1.5} y={Y + 2 * CH + 16} size={11}>long</Label>
      <Label x={X + CW} y={Y + 2 * CH + 34} size={12} tone="ink" bold>prompt length →</Label>
      <Label x={X - 10} y={Y + CH * 0.5 + 4} anchor="end" size={11}>large</Label>
      <Label x={X - 10} y={Y + CH * 1.5 + 4} anchor="end" size={11}>small</Label>
      <text x={34} y={Y + CH} transform={`rotate(-90 34 ${Y + CH})`} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.ink}>traffic / cluster size →</text>
      <Label x={X + CW} y={Y + 2 * CH + 60} size={11} tone="ochre">Slow network + large KV per FLOP pushes every cell toward colocation.</Label>
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        So far you have split a model by slices, by layers and by experts. There is one more way to divide the work: by <em>phase</em>. This chapter asks whether reading the prompt and writing the answer should happen on the same GPUs at all.
      </p>
      <p>
        Two people use the same chatbot. Ana is in the middle of a conversation and her answer is streaming in smoothly, word after word. Ben pastes a
        30,000-token contract and asks for a summary. Both requests land on the same GPUs. For the next second or so, Ana’s answer freezes mid-sentence
        while the GPUs read Ben’s contract. Nothing is broken; the server is doing exactly what it was built to do. The two requests want
        opposite things from the hardware.
      </p>
      <p>
        You have met both halves already. <strong>Prefill</strong> reads the whole prompt in one go and is limited by arithmetic. <strong>Decode</strong> writes
        one token at a time and is limited by memory bandwidth (recall <em>Prefill vs decode</em> and <em>Why decode is memory-bound</em>).{" "}
        <strong>Disaggregated serving</strong> stops making them share: one set of GPUs does only prefill, another does only decode, and the KV cache is passed
        from the first to the second. Every large deployment you saw in <em>Serving a mixture of experts</em> works this way.
      </p>
      <p>
        By the end of this chapter you will be able to explain why mixing the two phases hurts, follow one request through a disaggregated system, work out
        how big the KV hand-over is and whether your network can carry it, size the two pools against each other, and say when splitting is not worth it.
      </p>

      <h2>Two phases, two appetites, two clocks</h2>
      <p>
        Start with the roofline from <em>The roofline model</em>. An H100’s ridge point is about 295 FLOPs per byte in BF16. Prefill of a 2,000-token prompt
        does about 2,000 FLOPs for every weight byte it reads (each weight is used once per token), far right of the ridge: <strong>compute-bound</strong>.
        A decode step with 32 requests does about 32 FLOPs per weight byte, far left: <strong>memory-bound</strong>. The same GPU is the wrong shape for one of them
        at any given moment.
      </p>
      <p>Users feel the two phases through the two clocks you know from <em>Scheduling, queues and SLOs</em>:</p>
      <ul>
        <li>
          <strong>TTFT</strong>, time to first token: set by queueing plus prefill.
        </li>
        <li>
          <strong>TPOT</strong>, time per output token: set by the decode step.
        </li>
      </ul>
      <p>
        What we want is <strong>goodput</strong>: the rate of requests that meet <em>both</em> targets. So a trick that helps one clock by hurting the other gains nothing.
      </p>
      <Figure title="Two jobs on opposite sides of the ridge" caption="Notice that decode (32 FLOP per byte) sits on the memory slope and prefill (2,000 FLOP per byte) sits on the flat compute roof, on opposite sides of the ridge at about 295. Prefill sets TTFT; decode sets TPOT.">
        <RooflineTwoDots />
      </Figure>

      <h2>How the phases get in each other’s way</h2>
      <p>
        Here is a tiny scenario with real-ish numbers: Llama 3 70B on one server of eight H100s at TP 8. From <em>Tensor parallelism</em>, a decode step for a
        small batch takes about 7 ms. Two requests, R1 and R2, are decoding. Then R3 arrives with an 8,000-token prompt, whose prefill takes roughly 290 ms
        (2 × 70.6 billion × 8,000 FLOPs at about half the GPUs’ peak). Three ways to handle it:
      </p>
      <DataTable
        head={["", "R1 and R2 (decoding)", "R3 (new prompt)"]}
        rows={[
          [<strong key="a">Colocated, whole prompt at once</strong>, "Stream freezes for about 290 ms: 40 tokens’ worth of silence", "TTFT ≈ 290 ms"],
          [<strong key="b">Colocated, chunked prefill</strong>, "No freeze, but each step carries a slice of R3’s prompt: steps grow from 7 ms to roughly 20 ms for about a third of a second", "TTFT ≈ 300+ ms, spread over many mixed steps"],
          [<strong key="c">Disaggregated</strong>, "Steady 7 ms steps; R3 never touches their GPUs", "TTFT ≈ 290 ms + KV transfer (a few ms) + one decode step"],
        ]}
      />
      <p>
        Chunked prefill (from <em>Chunked prefill and mixed batches</em>) is the colocated answer, and a good one: it turns a long freeze into a stretch of slower
        steps. But it cannot make the interference vanish, because every chunk still runs on the GPUs that are decoding. And the scheduler must keep trading
        one clock against the other: bigger chunks help TTFT and hurt TPOT; smaller chunks the reverse.
      </p>
      <Figure title="Separate machines keep the ticks steady" caption="Notice the blue ticks of R1 and R2: they stop for 290 ms when the whole prompt runs at once, spread out to about 20 ms with chunked prefill, and only stay 7 ms apart when R3 is prefilled on other GPUs. Times are rough, from the scenario in the text.">
        <ThreeTimelines />
      </Figure>
      <p>
        There is a second, quieter problem with sharing. One pool means one configuration: the same parallelism, the same batch size limits, the same GPU type
        for both phases. Prefill would like enough compute to keep TTFT low; decode would like enough memory to hold a big batch of KV caches. A colocated
        deployment has to pick one compromise.
      </p>

      <h2>Splitting the work: one request’s journey</h2>
      <p>A disaggregated system has four parts: a router, a prefill pool, a decode pool, and a way to move KV caches between them. Follow one request:</p>

      <Picture3D scene="handover" title="Readers on the left, writers on the right" caption="Tap 1 to 5 to follow one request." />
      <ol>
        <li>
          <strong>Route.</strong> The request arrives at a router, which picks a prefill worker (ideally one that already holds part of this prompt in its
          prefix cache, as in <em>Prefix and radix caching</em>) and a decode worker with room for one more sequence.
        </li>
        <li>
          <strong>Prefill.</strong> The prefill worker runs the prompt through the model in big, efficient matrix multiplies. This fills the KV cache for every
          layer and produces the first output token.
        </li>
        <li>
          <strong>Hand over.</strong> The KV cache moves to the decode worker, usually GPU to GPU over RDMA, without passing through either CPU. The decode worker
          has already set aside free KV blocks (recall <em>Fragmentation and PagedAttention</em>), and the bytes land straight in them.
        </li>
        <li>
          <strong>Decode.</strong> The decode worker adds the sequence to its running batch at the next step and streams tokens until the answer is done. It
          never stops to read anybody’s prompt.
        </li>
      </ol>
      <p>
        Some systems turn step 1 around: the request goes to a decode worker first, which decides whether the prompt is long enough to be worth sending to
        the prefill pool, or short enough to prefill locally. NVIDIA Dynamo calls this <em>conditional disaggregation</em>; a three-token “thanks!” does not need
        a trip across the network.
      </p>
      <Figure title="Two pools joined by a cache transfer" caption="Follow steps 1–4 from the text. Notice that the two pools are separate machines, each sized and tuned for its own job, joined only by the KV hand-over.">
        <Architecture />
      </Figure>
      <Analogy title="A restaurant with a prep kitchen and a line">
        <p>
          In a busy restaurant the prep kitchen does the heavy, batchable work (chopping forty onions, making stock) and the line cooks do the fast,
          per-plate work during service. If the line cooks also had to chop onions whenever a big order arrived, every table would wait. Prep hands its work
          to the line in containers. Here the prep kitchen is the prefill pool, the line is the decode pool, and the containers are KV caches. The analogy
          breaks in one place: in a kitchen the containers are cheap to carry, while a KV cache can weigh gigabytes, which is the next section.
        </p>
      </Analogy>

      <h2>The price: moving the KV cache</h2>
      <p>
        The new cost of disaggregation is the hand-over. Recall from <em>The KV cache</em> that every token stores a key and a value vector for every layer
        and every KV head:
      </p>
      <Tex block>{"\\text{KV bytes per token} = 2 \\times \\text{layers} \\times \\text{KV heads} \\times \\text{head dim} \\times \\text{bytes per value}"}</Tex>
      <p>
        For Llama 3 70B that is 2 × 80 × 8 × 128 × 2 = 327,680 bytes, 320 KiB per token. An 8,000-token prompt has a 2.6 GB KV cache. That sounds alarming
        until you compare it with the links:
      </p>
      <ul>
        <li>Over one 400 Gb/s InfiniBand card (about 50 GB/s): about 52 ms.</li>
        <li>
          Over eight such cards, one per GPU, each sending its own GPU’s share (with TP 8, each GPU holds one KV head, so the cache is already in eight pieces):
          about 6.5 ms.
        </li>
        <li>Inside one NVLink domain at 450 GB/s per GPU: well under a millisecond per GPU’s share.</li>
      </ul>
      <p>
        Against a prefill of about 290 ms, even the single-card case adds under a fifth, and the eight-card case adds a couple of percent. Now notice something neat.
        Both the prefill time and the KV size grow in proportion to the prompt length (ignoring attention’s extra cost for long prompts). So their ratio is a
        property of the model, not the prompt. Each H100 prefilling Llama 3 70B at half its peak processes about 3,500 tokens per second, and so produces only about{" "}
        <strong>1.1 GB/s of KV cache</strong>. A 50 GB/s network card per GPU has room to spare, more than forty times over.
      </p>
      <Figure title="Moving the cache is usually cheap" caption="Start with Llama 3 70B on InfiniBand: the transfer is about 2% of the prefill time, at any prompt length. Switch to 25 Gb Ethernet and watch it grow. Then pick DeepSeek-V3: its compressed MLA cache makes the hand-over about five times lighter per token.">
        <TransferCalc />
      </Figure>
      <p>
        Two engineering tricks make the hand-over even cheaper in practice. First, <strong>send layer by layer</strong>: as soon as layer 1’s KV cache is
        written, it can leave while layer 2 is still computing, so most of the transfer hides under the prefill. Second, models with grouped-query attention or
        MLA have small caches to begin with (recall <em>MHA, MQA and GQA</em> and <em>Multi-head latent attention (MLA)</em>), and KV cache quantization (from <em>KV
        cache quantization</em>) halves it again.
      </p>
      <Figure title="Send each layer as soon as it is ready" caption="Notice that when each layer's KV cache leaves as soon as it is written, only the last layer's send sticks out past the end of prefill. Sending everything afterwards exposes the whole transfer. Block widths are schematic.">
        <LayerwiseOverlap />
      </Figure>
      <p>
        One complication is shape. The prefill and decode pools may use different parallelism (say TP 8 for prefill, TP 4 for decode), so the KV heads must be
        regrouped on the way, and the block layout on each side must match. This plumbing is what transfer libraries handle: NVIDIA’s <strong>NIXL</strong>{" "}
        (a point-to-point library that moves data across NVLink, InfiniBand, RoCE or Ethernet behind one interface), Moonshot AI’s <strong>Mooncake</strong>{" "}
        transfer engine, and connectors such as LMCache.
      </p>
      <Quiz
        q="A team runs Llama 3 70B with prefill on one 8-GPU server and decode on another, connected by one 100 Gb Ethernet card per GPU. For 4,000-token prompts, roughly how does the KV transfer compare with prefill?"
        choices={[
          "Transfer takes several times longer than prefill",
          "Transfer is roughly a tenth of the prefill time, and mostly hidden if sent layer by layer",
          "Transfer is free because the KV cache is tiny",
          "It depends only on the prompt length, not the link",
        ]}
        answer={1}
        explain="KV cache: 4,000 × 320 KiB ≈ 1.3 GB, about 13 ms over eight 12.5 GB/s links. Prefill: about 145 ms. So roughly 9%, and layer-by-layer sending hides most of it. The ratio does not depend on prompt length; it depends on the model (KV bytes per FLOP) and the link."
      />

      <h2>Sizing the two pools</h2>
      <p>
        Once the phases are separate, you decide how many GPUs each gets, and the right answer depends on the traffic. Long prompts with short answers (summarising
        documents, retrieval-augmented chat) load the prefill pool. Short prompts with long answers (writing, reasoning) load the decode pool. Work one case by hand.
      </p>
      <p>
        One 8-GPU prefill instance for Llama 3 70B handles about 28,000 prompt tokens per second, so with 2,000-token prompts about 14 requests per second. One 8-GPU
        decode instance with 128 requests in its batch takes about 10 ms per step (5.3 ms for weights, about 3 ms for the KV cache, 1.6 ms for all-reduces), so about
        12,500 tokens per second; at 200 output tokens per request, about 63 requests per second. To keep the decode instance fed you need about <strong>4.5 prefill
        instances per decode instance</strong>. Change the answers to 1,000 tokens and the balance flips to slightly more decode than prefill.
      </p>
      <Figure title="How many of each kind?" caption="Start at 2,000-token prompts and 200-token answers: prefill is the bottleneck, about 4–5 prefill instances per decode instance. Drag the output length up to 1,000 and watch the ratio fall below 1:1. Then make prompts very long and notice the decode batch shrinking as each request’s KV cache grows.">
        <RatioCalc />
      </Figure>
      <p>
        Engines describe a layout by its counts, for example “2P1D” for two prefill instances feeding one decode instance. Because the right ratio drifts with
        the traffic mix during the day, production systems rebalance automatically: Dynamo has a planner that watches TTFT and TPOT and moves GPUs between the
        pools, and the llm-d project builds similar scheduling on Kubernetes. The same logic produced the DeepSeek layout from <em>Serving a mixture of experts</em>: a prefill unit
        of 4 servers and a decode unit of 18, each with its own expert-parallel width.
      </p>
      <p>
        Separate pools also allow <strong>different hardware</strong>. Splitwise (Microsoft, ISCA 2024) explored running prefill on newer, compute-rich GPUs and decode
        on older ones whose memory bandwidth is still good. NVIDIA’s Rubin CPX, announced in 2025 for long-context work, takes the idea into silicon: up to 30 PFLOP/s
        of NVFP4 with 128 GB of cheaper GDDR7 memory instead of HBM, a chip shaped for the compute-heavy side.
      </p>
      <Callout>
        Disaggregation trades interference for a data transfer. The transfer is usually cheap, because a prefill GPU produces KV cache at only a few GB/s; the
        prize is that each phase gets its own GPUs, its own parallelism, its own batch policy and its own latency target.
      </Callout>

      <h2>Real systems and their numbers</h2>
      <p>The idea arrived in several research systems at once in 2024, and is now built into the main engines:</p>
      <DataTable
        head={["System", "What it showed", "Headline result (as reported)"]}
        rows={[
          ["DistServe (OSDI 2024)", "Separate prefill and decode GPUs, each with its own parallelism, chosen to maximise goodput", "7.4× more requests, or 12.6× tighter latency targets, than the systems it compared against"],
          ["Splitwise (Microsoft, ISCA 2024)", "Phase splitting, including different GPU types per phase", "1.4× throughput at 20% lower cost, or 2.35× throughput at the same cost and power"],
          ["Mooncake (Moonshot AI / Kimi, FAST 2025)", "A cluster-wide KV cache pool in CPU memory and SSD, with disaggregated prefill and decode around it", "Up to 5.25× throughput in simulated scenarios; 75% more requests on Kimi’s real workload"],
          ["NVIDIA Dynamo (2025)", "Open-source framework: disaggregated serving, KV-aware routing, NIXL transfers, a planner", "Up to 30× more requests for DeepSeek-R1 on GB200 NVL72; more than 2× throughput for Llama 70B on Hopper (NVIDIA’s figures)"],
        ]}
      />
      <p>
        Read these as “under the right conditions” numbers: each compares against a particular baseline under particular latency targets, and the big
        multipliers come from workloads where interference was hurting badly. In vLLM, a minimal prefill-decode pair on one machine looks like this (from its
        NixlConnector guide; the model is tiny so it runs anywhere):
      </p>
      <Code title="vLLM: one prefill instance, one decode instance, and a proxy in front">{`# prefill worker on GPU 0
CUDA_VISIBLE_DEVICES=0 VLLM_NIXL_SIDE_CHANNEL_PORT=5600 \\
vllm serve Qwen/Qwen3-0.6B --port 8100 \\
  --kv-transfer-config '{"kv_connector":"NixlConnector","kv_role":"kv_producer"}'

# decode worker on GPU 1
CUDA_VISIBLE_DEVICES=1 VLLM_NIXL_SIDE_CHANNEL_PORT=5601 \\
vllm serve Qwen/Qwen3-0.6B --port 8200 \\
  --kv-transfer-config '{"kv_connector":"NixlConnector","kv_role":"kv_consumer"}'

# a small proxy sends each request to prefill first, then to decode
python tests/v1/kv_connector/nixl_integration/toy_proxy_server.py --port 8192 \\
  --prefiller-hosts localhost --prefiller-ports 8100 \\
  --decoder-hosts localhost --decoder-ports 8200`}</Code>
      <p>
        SGLang offers the same split with a prefill/decode mode flag on each server and Mooncake or NIXL as the transfer backend, and TensorRT-LLM supports it
        under Dynamo. The step after this, already in research and early production, splits even further: running attention and the MoE experts on different
        GPUs, for the reasons you saw in <em>Serving a mixture of experts</em>.
      </p>

      <h2>When not to split</h2>
      <p>Disaggregation is a tool for scale, not a default. It tends not to pay off when:</p>
      <ul>
        <li>
          <strong>Traffic is low or the cluster is small.</strong> Two pools need enough load to keep both busy. With one or two servers, one of them will often sit idle
          while the other is overloaded, and colocated chunked prefill uses the hardware better.
        </li>
        <li>
          <strong>Prompts are short.</strong> If prefill is a few milliseconds, there is little interference to remove, and the hand-over and extra hop eat the gain.
        </li>
        <li>
          <strong>The network is slow and the model’s KV cache is large</strong> per unit of compute, so the transfer stops hiding.
        </li>
        <li>
          <strong>Simplicity matters.</strong> Two pools, a router, a transfer library, separate scaling and new failure modes (what happens when a decode worker dies
          holding a KV cache that took a second to build?) are real operating costs.
        </li>
      </ul>
      <Figure title="It pays only for long prompts and heavy traffic" caption="Notice that only one corner is a clear win: disaggregation needs both long prompts and enough traffic to keep two pools busy.">
        <WhenItPays />
      </Figure>
      <Picture>
        <p>
          Picture two rooms of GPUs. In the first, every GPU is crunching through long prompts with its compute units glowing; in the second, every GPU is
          streaming answers for hundreds of users, its memory bus humming. Between the rooms runs a conveyor belt of KV caches, one per request, each sent layer
          by layer while it is still being written. Each room is sized, configured and scaled for its own job, and neither ever waits for the other’s kind of work.
        </p>
      </Picture>
      <Quiz
        q="Your service mostly handles 300-token prompts with 1,500-token answers, on two 8-GPU servers, and users complain about TTFT spikes during busy periods. Is disaggregation the first thing to try?"
        choices={[
          "Yes: disaggregation always improves TTFT",
          "Probably not: prompts are short and the cluster is small, so prefill interference is modest; look at queueing, batch limits and chunked prefill settings first",
          "Yes, because long answers mean heavy prefill",
          "No, because disaggregation only works for MoE models",
        ]}
        answer={1}
        explain="With 300-token prompts each prefill is short, so it barely disturbs decode, and splitting two servers into pools leaves little room to balance. TTFT spikes under load usually come from queueing; scheduling and chunked-prefill settings are cheaper fixes. Disaggregation shines with long prompts and many GPUs."
      />

      <Recap items={[
        <>Prefill is compute-bound and sets TTFT; decode is memory-bound and sets TPOT. Sharing GPUs makes long prompts stall or slow everyone’s streams.</>,
        <>Disaggregated serving runs prefill and decode on separate pools, with a router in front and a KV cache hand-over between them.</>,
        <>The hand-over is usually cheap: KV bytes and prefill time both grow with prompt length, and a prefill GPU produces only about 1 GB/s of KV for Llama 3 70B, so it can be sent layer by layer and hidden.</>,
        <>Separate pools are sized from the traffic mix (long prompts need more prefill, long answers more decode), can use different parallelism and even different hardware, and are rebalanced as traffic shifts.</>,
        <>It pays at scale with long prompts and strict latency targets; for small clusters, short prompts or modest traffic, colocated chunked prefill is simpler and often better.</>,
      ]} />
      <p>
        You can now take a model of any size and decide how to spread it: slices inside a server, layers between servers, experts across many GPUs, and prompts apart from answers.
      </p>
      <p>Next: <em>Choosing a serving engine</em>, because you will not write all this yourself: ready-made engines do it, and each is best at something different.</p>
    </>
  );
}
