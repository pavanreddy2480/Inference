"use client";
import { useState } from "react";
import {
  Callout, Figure, Slider, Tex, Code, DataTable, Term, Analogy, Picture, Recap, Quiz, Stats, Choice, Svg, Box, Arrow,
  Label, palette, type Tone,
} from "@/components/kit";
import { Picture3D } from "@/components/kit/picture3d";
import { SplitLimits } from "@/components/figures/serving";

/* ----------------------------------------------------------------------------
 * The one widget: decode step time of Llama 3 70B (BF16) on H100s under TP.
 * Bandwidth-bound estimate: (weights + KV read per GPU) / HBM bandwidth,
 * plus 160 all-reduces of (assumed latency + ring bandwidth term).
 * ------------------------------------------------------------------------- */
const W_GB = 141.2;          // 70.6B params × 2 bytes
const HBM = 3.35e12;         // B/s
const NVL = 450e9;           // B/s per direction
const KV_TOK = 327680;       // bytes per token, all 8 KV heads, BF16
const RESERVE = 8;           // GB per GPU kept for activations, CUDA graphs, buffers (assumed)

function TpCalc() {
  const [tp, setTp] = useState<1 | 2 | 4 | 8>(4);
  const [batch, setBatch] = useState(16);
  const [ctx, setCtx] = useState(4096);
  const [arUs, setArUs] = useState(10);
  const wPer = W_GB / tp;
  const kvPerTokGpu = KV_TOK / tp; // 8 KV heads divide evenly up to TP 8
  const kvGb = (batch * ctx * kvPerTokGpu) / 1e9;
  const used = wPer + kvGb + RESERVE;
  const fits = used <= 80;
  const readMs = ((wPer + kvGb) * 1e9) / HBM * 1e3;
  const msg = batch * 8192 * 2;
  const oneAr = tp === 1 ? 0 : arUs * 1e-6 + ((2 * (tp - 1)) / tp) * msg / NVL;
  const commMs = oneAr * 160 * 1e3;
  const step = readMs + commMs;
  return (
    <div>
      <Choice label="Tensor-parallel degree" value={tp} onChange={setTp} options={[1, 2, 4, 8].map((v) => ({ value: v as 1 | 2 | 4 | 8, label: `TP ${v}` }))} />
      <div className="mt-3 space-y-2">
        <Slider label="Requests decoding together (batch)" value={batch} min={1} max={256} onChange={setBatch} />
        <Slider label="Average context per request" value={ctx} min={256} max={32768} step={256} onChange={setCtx} format={(v) => `${v.toLocaleString("en-US")} tokens`} />
        <Slider label="Fixed cost per all-reduce (assumed)" value={arUs} min={2} max={40} onChange={setArUs} format={(v) => `${v} µs`} />
      </div>
      <Stats items={[
        ["Weights per GPU", `${wPer.toFixed(1)} GB`],
        ["Memory per GPU", fits ? `${used.toFixed(0)} of 80 GB` : `${used.toFixed(0)} GB: does not fit`],
        ["HBM reads per step", fits ? `${readMs.toFixed(2)} ms` : "n/a"],
        ["160 all-reduces", fits ? `${commMs.toFixed(2)} ms` : "n/a"],
        ["Step time", fits ? `${step.toFixed(2)} ms` : "n/a"],
        ["Each user sees", fits ? `${(1000 / step).toFixed(0)} tok/s` : "n/a"],
        ["Server output", fits ? `${((1000 / step) * batch).toFixed(0)} tok/s` : "n/a"],
      ]} />
      <p className="mt-2 font-sans text-xs text-muted">
        Rough model: H100 SXM, 3.35 TB/s HBM, 450 GB/s NVLink each way, BF16 weights and KV cache, {RESERVE} GB per GPU reserved for everything else.
        Ignores compute time, which is small in decode at these batch sizes, and assumes reads reach peak bandwidth.
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Figures. Shared toy example: x = [1,2,3,4], W below, y = xW = [12,5,8,8].
 * Clay = GPU 0's share, blue = GPU 1's share, sage = the finished sum.
 * ------------------------------------------------------------------------- */
const XV = [1, 2, 3, 4];
const WM = [[1, 0, 2, 1], [0, 1, 1, 2], [1, 1, 0, 1], [2, 0, 1, 0]];

/** A row (or column) of numbered cells. */
function Cells({ x, y, vals, tones, c = 28, vertical = false }: { x: number; y: number; vals: (number | string)[]; tones: (Tone | undefined)[]; c?: number; vertical?: boolean }) {
  return (
    <g>
      {vals.map((v, i) => {
        const cx = vertical ? x : x + i * c, cy = vertical ? y + i * c : y, t = tones[i];
        return (
          <g key={i}>
            <rect x={cx} y={cy} width={c - 3} height={c - 3} rx={4} fill={t ? palette[t] : palette.sunken} fillOpacity={t ? 0.28 : 1} stroke={t ? palette[t] : palette.line} strokeWidth={1} />
            <text x={cx + (c - 3) / 2} y={cy + c / 2 + 3} textAnchor="middle" fontSize={12} fill={palette.ink}>{v}</text>
          </g>
        );
      })}
    </g>
  );
}

function SplitPanel({ ox, mode }: { ox: number; mode: "col" | "row" }) {
  const C = 28, WX = ox + 80, WY = 66;
  const wTone = (r: number, c: number): Tone => (mode === "col" ? (c < 2 ? "clay" : "blue") : r < 2 ? "clay" : "blue");
  return (
    <g>
      <Label x={ox + 150} y={22} size={13} tone="ink" bold>{mode === "col" ? "Column split" : "Row split"}</Label>
      <Label x={ox + 150} y={40} size={11}>{mode === "col" ? "each GPU gets two columns of W" : "each GPU gets two rows of W"}</Label>
      {/* x drawn as a column so that x_i lines up with row i of W */}
      <Label x={ox + 38} y={WY - 8} size={12} tone="ink" bold>x</Label>
      <Cells x={ox + 26} y={WY} vals={XV} tones={mode === "col" ? [undefined, undefined, undefined, undefined] : ["clay", "clay", "blue", "blue"]} vertical />
      <Label x={ox + 64} y={WY + 60} size={14} tone="ink">×</Label>
      <Label x={WX + 2 * C} y={WY - 8} size={12} tone="ink" bold>W</Label>
      {WM.map((row, r) => <Cells key={r} x={WX} y={WY + r * C} vals={row} tones={row.map((_, c) => wTone(r, c))} />)}
      {mode === "col" ? (
        <g>
          <Label x={ox + 26} y={WY + 4 * C + 14} size={11}>x goes</Label>
          <Label x={ox + 26} y={WY + 4 * C + 28} size={11}>to both</Label>
          <Label x={WX - 6} y={WY + 4 * C + 32} anchor="end" size={11} tone="ink">y =</Label>
          <Cells x={WX} y={WY + 4 * C + 14} vals={[12, 5, 8, 8]} tones={["clay", "clay", "blue", "blue"]} />
          <Label x={WX + C - 1} y={WY + 5 * C + 30} size={11} tone="clay" bold>GPU 0</Label>
          <Label x={WX + 3 * C - 1} y={WY + 5 * C + 30} size={11} tone="blue" bold>GPU 1</Label>
          <Label x={WX + 4 * C + 8} y={WY + 4 * C + 32} anchor="start" size={11}>finished halves:</Label>
          <Label x={WX + 4 * C + 8} y={WY + 4 * C + 47} anchor="start" size={11}>concatenate</Label>
        </g>
      ) : (
        <g>
          <Label x={WX - 6} y={WY + 4 * C + 32} anchor="end" size={11} tone="clay" bold>GPU 0</Label>
          <Cells x={WX} y={WY + 4 * C + 14} vals={[1, 2, 4, 5]} tones={["clay", "clay", "clay", "clay"]} />
          <Label x={WX - 6} y={WY + 5 * C + 32} anchor="end" size={11} tone="blue" bold>GPU 1</Label>
          <Cells x={WX} y={WY + 5 * C + 14} vals={[11, 3, 4, 3]} tones={["blue", "blue", "blue", "blue"]} />
          <Label x={WX + 4 * C + 10} y={WY + 5 * C + 4} anchor="start" size={16} tone="ink" bold>+</Label>
          <line x1={WX} x2={WX + 4 * C - 3} y1={WY + 6 * C + 18} y2={WY + 6 * C + 18} stroke={palette.ink} strokeWidth={1} />
          <Cells x={WX} y={WY + 6 * C + 24} vals={[12, 5, 8, 8]} tones={["sage", "sage", "sage", "sage"]} />
          <Label x={WX - 6} y={WY + 6 * C + 42} anchor="end" size={11} tone="sage" bold>y</Label>
          <Label x={WX + 4 * C + 8} y={WY + 6 * C + 36} anchor="start" size={11} tone="sage" bold>all-reduce</Label>
          <Label x={WX + 4 * C + 8} y={WY + 6 * C + 51} anchor="start" size={11}>(add partial sums)</Label>
        </g>
      )}
    </g>
  );
}

function ColumnVsRow() {
  return (
    <Svg w={660} h={330} label="y = xW split across two GPUs by columns, giving finished halves, and by rows, giving partial sums that are added">
      <SplitPanel ox={10} mode="col" />
      <line x1={330} x2={330} y1={14} y2={316} stroke={palette.line} strokeWidth={1} />
      <SplitPanel ox={340} mode="row" />
    </Svg>
  );
}

/* ---------------------------- Megatron MLP ---------------------------- */
function MlpLane({ y, gpu, half }: { y: number; gpu: string; half: [string, string] }) {
  const H = 52;
  return (
    <g>
      <Label x={8} y={y + H / 2 + 4} anchor="start" size={12} tone="ink" bold>{gpu}</Label>
      <Box x={58} y={y} w={44} h={H} label="X" sub="full" tone="blue" fill />
      <Arrow x1={104} y1={y + H / 2} x2={120} y2={y + H / 2} />
      <Box x={122} y={y} w={122} h={H} label="× W_gate, W_up" sub={`${half[0]} columns`} tone="clay" fill size={12} />
      <Arrow x1={246} y1={y + H / 2} x2={262} y2={y + H / 2} />
      <Box x={264} y={y} w={92} h={H} label="SiLU · mul" sub="local" tone="ochre" fill size={12} />
      <Arrow x1={358} y1={y + H / 2} x2={374} y2={y + H / 2} />
      <Box x={376} y={y} w={112} h={H} label="× W_down" sub={`${half[1]} rows`} tone="plum" fill size={12} />
      <Arrow x1={490} y1={y + H / 2} x2={506} y2={y + H / 2} />
      <Box x={508} y={y} w={64} h={H} label="partial" sub="Y" />
    </g>
  );
}

function MegatronMlp() {
  return (
    <Svg w={700} h={262} label="A tensor-parallel MLP on two GPUs: three local steps on each GPU, then one all-reduce">
      <MlpLane y={36} gpu="GPU 0" half={["left half of", "top half of"]} />
      <MlpLane y={166} gpu="GPU 1" half={["right half of", "bottom half of"]} />
      {[254, 366, 498].map((x) => <Label key={x} x={x} y={132} size={11} tone="sage" bold>no comm.</Label>)}
      <Label x={183} y={26} size={11}>8192 × 14336 each, per GPU</Label>
      <Label x={432} y={26} size={11}>14336 × 8192 per GPU</Label>
      <line x1={584} y1={70} x2={584} y2={184} stroke={palette.clay} strokeWidth={2.4} markerEnd="url(#arrow)" markerStart="url(#arrow)" />
      <line x1={572} y1={62} x2={584} y2={62} stroke={palette.clay} strokeWidth={2.4} />
      <line x1={572} y1={192} x2={584} y2={192} stroke={palette.clay} strokeWidth={2.4} />
      <Label x={590} y={104} anchor="start" size={11} tone="clay" bold>all-reduce</Label>
      <Label x={590} y={118} anchor="start" size={11} tone="clay" bold>(add)</Label>
      <Box x={594} y={128} w={100} h={46} label="Y, full" sub="on both GPUs" tone="sage" fill size={12} />
      <Label x={350} y={250} size={11}>Llama 3 70B at TP 2: the only exchange is the one at the very end.</Label>
    </Svg>
  );
}

/* ---------------------------- attention heads ---------------------------- */
/** One GPU's column: 8 query tiles, 1 KV tile, the KV cache cylinder. */
function HeadColumn({ x, g, kvLabel = "40 KiB", qn = 8, copy = false }: { x: number; g: string; kvLabel?: string; qn?: number; copy?: boolean }) {
  const tw = 20, th = 11;
  const tiles = Array.from({ length: qn }, (_, i) => [x + (i % 2) * (tw + 4), 44 + Math.floor(i / 2) * (th + 4)] as const);
  const kvX = x + 4, kvY = 124;
  return (
    <g>
      <Label x={x + tw + 2} y={30} size={11} tone="ink" bold>{g}</Label>
      {tiles.map(([tx, ty], i) => (
        <line key={`l${i}`} x1={tx + tw / 2} y1={ty + th} x2={kvX + 18} y2={kvY} stroke={palette.blue} strokeWidth={0.6} strokeOpacity={0.6} />
      ))}
      {tiles.map(([tx, ty], i) => <rect key={i} x={tx} y={ty} width={tw} height={th} rx={2} fill={palette.clay} fillOpacity={0.35} stroke={palette.clay} strokeWidth={0.8} />)}
      <rect x={kvX} y={kvY} width={36} height={16} rx={3} fill={palette.blue} fillOpacity={0.35} stroke={palette.blue} strokeWidth={1} strokeDasharray={copy ? "3 2" : undefined} />
      <text x={kvX + 18} y={kvY + 12} textAnchor="middle" fontSize={11} fill={palette.ink}>{copy ? "copy" : "KV"}</text>
      {/* cylinder */}
      <path d={`M${x + 6} 156 v20 a16 4 0 0 0 32 0 v-20`} fill={palette.blue} fillOpacity={0.12} stroke={palette.blue} strokeWidth={1} />
      <ellipse cx={x + 22} cy={156} rx={16} ry={4} fill={palette.card} stroke={palette.blue} strokeWidth={1} />
      <Label x={x + 22} y={196} size={11} tone="blue">{kvLabel}</Label>
    </g>
  );
}

function AttentionHeads() {
  const CW = 58;
  return (
    <Svg w={680} h={300} label="Llama 3 70B attention at TP 8: each of eight GPUs holds 8 query heads and the 1 KV head they share">
      {Array.from({ length: 8 }).map((_, g) => <HeadColumn key={g} x={14 + g * CW} g={`GPU ${g}`} />)}
      <Label x={8} y={214} anchor="start" size={11}>KV cache per token on each GPU (320 KiB ÷ 8)</Label>
      {Array.from({ length: 8 }).map((_, g) => <line key={g} x1={36 + g * CW} y1={220} x2={36 + g * CW} y2={232} stroke={palette.muted} strokeWidth={1.2} />)}
      <rect x={14} y={234} width={8 * CW - 14} height={22} rx={5} fill={palette.plum} fillOpacity={0.15} stroke={palette.plum} />
      <Label x={14 + (8 * CW - 14) / 2} y={249} size={11} tone="ink">W_O, split by rows → partial sums</Label>
      <Arrow x1={14 + (8 * CW - 14) / 2} y1={257} x2={14 + (8 * CW - 14) / 2} y2={268} />
      <rect x={14} y={270} width={8 * CW - 14} height={22} rx={5} fill={palette.clay} fillOpacity={0.25} stroke={palette.clay} />
      <Label x={14 + (8 * CW - 14) / 2} y={285} size={11} tone="ink" bold>one all-reduce</Label>
      {/* inset: TP 16 */}
      <g transform="translate(494 0)">
        <rect x={0} y={10} width={180} height={226} rx={10} fill={palette.sunken} stroke={palette.line} />
        <Label x={90} y={30} size={12} tone="ink" bold>Inset: TP 16</Label>
        <g transform="translate(10 0)"><HeadColumn x={30} g="" qn={4} kvLabel="40 KiB" /></g>
        <g transform="translate(80 0)"><HeadColumn x={30} g="" qn={4} kvLabel="40 KiB" copy /></g>
        <Label x={62} y={42} size={11}>GPU 0</Label>
        <Label x={132} y={42} size={11}>GPU 1</Label>
        <Label x={90} y={214} size={11}>8 KV heads, 16 GPUs:</Label>
        <Label x={90} y={228} size={11}>each KV head is duplicated</Label>
      </g>
      <Label x={584} y={258} size={11}>one GQA group = 8 query</Label>
      <Label x={584} y={272} size={11}>heads (clay) sharing</Label>
      <Label x={584} y={286} size={11}>1 KV head (blue)</Label>
    </Svg>
  );
}

/* ---------------------------- decode step timeline ---------------------------- */
function DecodeTimeline() {
  // per layer, per GPU at TP 8: attention weights ≈ 38 MB (≈ 11 µs), MLP ≈ 176 MB (≈ 53 µs), each all-reduce ≈ 10 µs
  const X0 = 30, S = 3.5; // px per µs in the zoom
  const parts: [string, number, Tone, string][] = [["attn", 11, "blue", "11 µs"], ["ar", 10, "clay", ""], ["mlp", 53, "blue", "MLP 53 µs"], ["ar", 10, "clay", ""]];
  let x = X0;
  const blocks: { x: number; w: number; t: Tone; l: string; k: string; ar: boolean }[] = [];
  for (let L = 0; L < 2; L++) for (const [k, us, t, l] of parts) { blocks.push({ x, w: us * S, t, l, k: `${L}${k}${x}`, ar: k === "ar" }); x += us * S; }
  const B = 600 / 6.9; // px per ms for the whole-step bar
  return (
    <Svg w={660} h={290} label="One decode step at TP 8 for Llama 3 70B: 80 layers of compute, each followed by two short all-reduces">
      <Label x={X0} y={20} anchor="start" size={12} tone="ink" bold>The whole step: 80 identical layers</Label>
      {Array.from({ length: 80 }).map((_, i) => (
        <g key={i}>
          <rect x={+(X0 + i * 7.5).toFixed(1)} y={30} width={5.6} height={16} fill={palette.blue} fillOpacity={0.55} />
          <rect x={+(X0 + i * 7.5 + 5.6).toFixed(1)} y={30} width={1.6} height={16} fill={palette.clay} />
        </g>
      ))}
      <path d={`M${X0} 50 L${X0} 56 L${X0 + 15} 56 L${X0 + 15} 50`} fill="none" stroke={palette.muted} />
      <line x1={X0 + 7} y1={56} x2={X0 + 7} y2={72} stroke={palette.muted} strokeDasharray="3 3" />
      <Label x={X0 + 22} y={68} anchor="start" size={11}>zoom into the first two layers</Label>
      <Label x={X0 + 84 * S / 2} y={92} size={11} tone="blue">read 214 MB of weights / layer ≈ 64 µs</Label>
      <Label x={X0 + 84 * S * 1.5} y={92} size={11} tone="muted">layer 2</Label>
      {blocks.map((b) => (
        <g key={b.k}>
          <rect x={+b.x.toFixed(1)} y={100} width={+(b.w - 1).toFixed(1)} height={34} rx={3} fill={palette[b.t]} fillOpacity={b.ar ? 0.7 : 0.3} stroke={palette[b.t]} strokeWidth={1} />
          {b.l && <Label x={+(b.x + b.w / 2).toFixed(1)} y={121} size={11} tone="ink">{b.l}</Label>}
        </g>
      ))}
      <Label x={X0 + (11 + 5) * S} y={152} size={11} tone="clay">all-reduce ≈ 10 µs</Label>
      <Label x={X0 + (74 + 5) * S} y={152} size={11} tone="clay">≈ 10 µs</Label>
      <line x1={X0 + 84 * S} x2={X0 + 84 * S} y1={96} y2={138} stroke={palette.ink} strokeWidth={1} strokeDasharray="2 2" />
      <Label x={X0} y={196} anchor="start" size={12} tone="ink" bold>Add it up over the step (≈ 6.9 ms)</Label>
      <rect x={X0} y={206} width={+(5.3 * B).toFixed(1)} height={30} rx={4} fill={palette.blue} fillOpacity={0.35} stroke={palette.blue} />
      <rect x={+(X0 + 5.3 * B).toFixed(1)} y={206} width={+(1.6 * B).toFixed(1)} height={30} rx={4} fill={palette.clay} fillOpacity={0.45} stroke={palette.clay} />
      <Label x={X0 + 5.3 * B / 2} y={226} size={12} tone="ink">weight reads ≈ 5.3 ms</Label>
      <Label x={X0 + 5.3 * B + 0.8 * B} y={226} size={11} tone="ink">160 ARs ≈ 1.6 ms</Label>
      {[0, 1, 2, 3, 4, 5, 6].map((t) => <Label key={t} x={+(X0 + t * B).toFixed(1)} y={254} size={11}>{t} ms</Label>)}
      <Label x={X0} y={278} anchor="start" size={11}>Add GPUs and the blue part shrinks; the 160 clay slivers stay.</Label>
    </Svg>
  );
}

/* ---------------------------- scaling bars ---------------------------- */
function ScalingBars() {
  const X0 = 70, S = 440 / 23; // px per ms
  const rows: { tp: string; w?: number; tok?: number }[] = [{ tp: "TP 1" }, { tp: "TP 2", w: 21.1, tok: 44 }, { tp: "TP 4", w: 10.5, tok: 83 }, { tp: "TP 8", w: 5.3, tok: 145 }];
  return (
    <Svg w={660} h={268} label="Decode step time of Llama 3 70B at TP 2, 4 and 8: weight time shrinks, communication stays at 1.6 ms">
      <Label x={X0 + 440} y={20} anchor="end" size={11}>step time, batch 1, H100</Label>
      <Label x={640} y={20} anchor="end" size={11}>tok/s per user</Label>
      {rows.map((r, i) => {
        const y = 34 + i * 46;
        return (
          <g key={r.tp}>
            <Label x={X0 - 10} y={y + 19} anchor="end" size={12} tone="ink" bold>{r.tp}</Label>
            {r.w === undefined ? (
              <g>
                <rect x={X0} y={y} width={440} height={28} rx={4} fill="none" stroke={palette.line} strokeDasharray="4 3" />
                <line x1={X0} y1={y} x2={X0 + 440} y2={y + 28} stroke={palette.clay} strokeWidth={1} />
                <rect x={X0 + 140} y={y + 5} width={160} height={18} rx={4} fill={palette.card} />
                <Label x={X0 + 220} y={y + 18} size={12} tone="clay" bold>does not fit: 141 GB</Label>
              </g>
            ) : (
              <g>
                <rect x={X0} y={y} width={+(r.w * S).toFixed(1)} height={28} rx={4} fill={palette.blue} fillOpacity={0.35} stroke={palette.blue} />
                <rect x={+(X0 + r.w * S).toFixed(1)} y={y} width={+(1.6 * S).toFixed(1)} height={28} rx={4} fill={palette.clay} fillOpacity={0.5} stroke={palette.clay} />
                <Label x={X0 + 6} y={y + 18} anchor="start" size={11} tone="ink">{`${r.w} ms`}</Label>
                <Label x={+(X0 + (r.w + 1.6) * S + 6).toFixed(1)} y={y + 18} anchor="start" size={11} tone="clay">{`+ 1.6 ms (${Math.round((1.6 / (r.w + 1.6)) * 100)}%)`}</Label>
                <Label x={640} y={y + 18} anchor="end" size={13} tone="ink" bold>{`≈ ${r.tok}`}</Label>
              </g>
            )}
          </g>
        );
      })}
      {/* perfect scaling from TP 2: 22.7 ms ÷ 4 */}
      <line x1={+(X0 + 5.7 * S).toFixed(1)} x2={+(X0 + 5.7 * S).toFixed(1)} y1={164} y2={226} stroke={palette.sage} strokeWidth={1.6} strokeDasharray="4 3" />
      <Label x={+(X0 + 5.7 * S - 4).toFixed(1)} y={236} anchor="start" size={11} tone="sage">perfect scaling from TP 2: 22.7 ÷ 4 ≈ 5.7 ms</Label>
      {[0, 5, 10, 15, 20].map((t) => <Label key={t} x={+(X0 + t * S).toFixed(1)} y={256} size={11}>{t} ms</Label>)}
      <g transform="translate(462 214)">
        <rect width={12} height={12} rx={2} fill={palette.blue} fillOpacity={0.35} stroke={palette.blue} /><Label x={18} y={10} anchor="start" size={11}>weight reads</Label>
        <rect x={100} width={12} height={12} rx={2} fill={palette.clay} fillOpacity={0.5} stroke={palette.clay} /><Label x={118} y={10} anchor="start" size={11}>160 ARs</Label>
      </g>
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        You have the wires and the group conversations. Now use them to cut up a model. Remember the problem: Llama 3 70B in BF16 is about 141 GB of weights and an H100 holds 80 GB. And even on a GPU big
        enough to hold it, the model would be slow: recall from <em>Why decode is memory-bound</em> that each decode step reads every weight once, and 141 GB at
        3.35 TB/s takes about 42 ms. That caps one user at roughly 24 tokens per second, no matter how fast the arithmetic is.
      </p>
      <p>
        <strong>Tensor parallelism</strong> (TP) attacks both problems at once. It cuts every weight matrix of every layer into slices and gives each GPU
        one slice. With eight GPUs, each stores and reads only 17.6 GB, and all eight read <em>at the same time</em>, so a step takes closer to 5 ms than 42.
        The price is that the GPUs must combine their partial results on every layer, using the all-reduce from <em>Collectives and NCCL</em>.
      </p>
      <p>
        By the end of this chapter you will be able to split a matrix multiply by hand, explain why a transformer layer needs exactly two all-reduces,
        work out what each GPU holds for a real model, estimate how fast a TP deployment decodes, and say when adding more GPUs stops helping.
      </p>

      <h2>Splitting one matrix multiply</h2>
      <p>
        Everything in a transformer layer is a matrix multiply, so start with one. Take a row vector <Tex>{"x"}</Tex> with four numbers (one token’s
        activations) and a 4 × 4 weight matrix <Tex>{"W"}</Tex>:
      </p>

      <Picture3D scene="split" title="One matrix, four GPUs" caption="Follow one colour from the strip, through its GPU, to its piece of the answer." />
      <Tex block>{"x = [1,\\;2,\\;3,\\;4], \\qquad W = \\begin{bmatrix} 1 & 0 & 2 & 1 \\\\ 0 & 1 & 1 & 2 \\\\ 1 & 1 & 0 & 1 \\\\ 2 & 0 & 1 & 0 \\end{bmatrix}"}</Tex>
      <p>
        Each output number is <Tex>{"x"}</Tex> dotted with one column of <Tex>{"W"}</Tex>. The first column gives 1·1 + 2·0 + 3·1 + 4·2 = 12, and
        altogether <Tex>{"y = xW = [12,\\;5,\\;8,\\;8]"}</Tex>. Now share the work between two GPUs. There are exactly two natural ways to cut{" "}
        <Tex>{"W"}</Tex>, and they behave very differently.
      </p>
      <h3>Cut by columns</h3>
      <p>
        Give GPU 0 the first two columns and GPU 1 the last two. Both GPUs need the whole of <Tex>{"x"}</Tex>. GPU 0 computes the first two outputs,{" "}
        <Tex>{"[12, 5]"}</Tex>; GPU 1 computes the last two, <Tex>{"[8, 8]"}</Tex>. Each GPU ends up with a different, <em>finished</em> part of the answer.
        If someone needs the whole <Tex>{"y"}</Tex>, the GPUs glue their parts together with an all-gather, but often nobody needs it yet. This is a{" "}
        <strong>column-parallel</strong> layer.
      </p>
      <h3>Cut by rows</h3>
      <p>
        Now give GPU 0 the first two <em>rows</em> of <Tex>{"W"}</Tex> and GPU 1 the last two. Row <Tex>{"i"}</Tex> of <Tex>{"W"}</Tex> is only ever multiplied by{" "}
        <Tex>{"x_i"}</Tex>, so GPU 0 needs only <Tex>{"[1, 2]"}</Tex> and GPU 1 only <Tex>{"[3, 4]"}</Tex>. Each computes a full-length vector:
      </p>
      <Tex block>{"\\text{GPU 0: } 1\\cdot[1,0,2,1] + 2\\cdot[0,1,1,2] = [1,2,4,5] \\qquad \\text{GPU 1: } 3\\cdot[1,1,0,1] + 4\\cdot[2,0,1,0] = [11,3,4,3]"}</Tex>
      <p>
        Neither is the answer, but their sum is: <Tex>{"[1,2,4,5] + [11,3,4,3] = [12,5,8,8]"}</Tex>. Each GPU holds a full-size <em>partial sum</em>, and
        the GPUs must add them with an all-reduce. This is a <strong>row-parallel</strong> layer.
      </p>
      <Figure title="Split by columns or by rows" caption={<>Notice that the column split leaves each GPU with a finished half of y, while the row split leaves each GPU with a full-size partial sum that must be added by an all-reduce.</>}>
        <ColumnVsRow />
      </Figure>
      <p>
        Notice the neat fit between the two. A column-parallel layer leaves each GPU with a slice of the output; a row-parallel layer wants each GPU to
        start with a slice of the input. Put a column-parallel layer first and a row-parallel layer right after it, and the slices line up with no
        communication in between.
      </p>

      <h2>The Megatron trick: one MLP, one all-reduce</h2>
      <p>
        That observation is the whole idea behind <strong>Megatron-LM</strong> (Shoeybi et al., 2019), the paper that made tensor parallelism standard.
        Recall from <em>MLP blocks, norms and residuals</em> that a transformer MLP is two matrix multiplies with a non-linear function between them:{" "}
        <Tex>{"Y = \\sigma(XW_1)\\,W_2"}</Tex>. Megatron splits <Tex>{"W_1"}</Tex> by columns and <Tex>{"W_2"}</Tex> by rows:
      </p>
      <ol>
        <li>Every GPU has the full input <Tex>{"X"}</Tex> (one row per token in the batch).</li>
        <li>Each GPU multiplies by its column slice of <Tex>{"W_1"}</Tex> and gets its own slice of the hidden features. No communication.</li>
        <li>
          Each GPU applies the activation <Tex>{"\\sigma"}</Tex> to its own slice. This works because the activation acts on each number separately.
          No communication.
        </li>
        <li>Each GPU multiplies its hidden slice by its row slice of <Tex>{"W_2"}</Tex> and gets a full-size partial output. No communication.</li>
        <li>One all-reduce adds the partial outputs. Every GPU now holds the full <Tex>{"Y"}</Tex>, ready for the next block.</li>
      </ol>
      <p>
        Why not the other order, rows first? Then step 2 would produce partial sums, and the activation would have to be applied to partial sums. That is
        wrong: <Tex>{"\\sigma(a+b) \\neq \\sigma(a) + \\sigma(b)"}</Tex> for any non-linear <Tex>{"\\sigma"}</Tex>. You would need an extra all-reduce
        before the activation. Columns first is what makes the middle of the block free.
      </p>
      <p>
        Llama-style models use a gated MLP (SwiGLU) with three matrices: <code>gate</code> and <code>up</code> both read the input, and <code>down</code>{" "}
        produces the output. The rule is the same: <code>gate</code> and <code>up</code> are split by columns (the same columns, so each GPU can multiply its
        slices together), <code>down</code> by rows.
      </p>
      <Figure title="Two GPUs work alone and meet once" caption={<>Notice that both GPUs run gate/up, the activation and down without talking to each other; the only exchange is the single all-reduce at the very end.</>}>
        <MegatronMlp />
      </Figure>

      <h2>Attention splits by heads</h2>
      <p>
        Attention is even more natural to split. Recall from <em>Multi-head attention</em> that the heads work independently: each head has its own slice
        of the query, key and value projections, and the heads only meet in the output projection <Tex>{"W_O"}</Tex>, which mixes their results. So:
      </p>
      <ul>
        <li>The Q, K and V projections are <strong>column-parallel</strong>: each GPU’s columns are exactly the columns of its own heads.</li>
        <li>Each GPU runs attention for its heads only, on its own part of the KV cache. No communication.</li>
        <li>The output projection <Tex>{"W_O"}</Tex> is <strong>row-parallel</strong>, producing partial sums, followed by one all-reduce.</li>
      </ul>
      <p>
        Take Llama 3 70B with TP 8, short for tensor parallelism over 8 GPUs (the number is called the <strong>TP degree</strong>). It has 64 query heads and, because it uses grouped-query attention (recall <em>MHA, MQA and GQA</em>), only 8 key-value
        heads, each shared by a group of 8 query heads. TP 8 gives each GPU 8 query heads and the 1 KV head they share. The groups line up perfectly.
      </p>
      <p>
        This has a bonus that is easy to miss: <strong>the KV cache is split too</strong>. Each GPU stores keys and values only for its own KV head. Llama 3
        70B needs about 320 KiB of KV cache per token in BF16 (recall <em>The KV cache</em>); with TP 8, each GPU stores 40 KiB of it. The catch comes when TP
        is larger than the number of KV heads. At TP 16 there are only 8 KV heads for 16 GPUs, so each KV head must be copied onto two GPUs, and the KV
        cache per GPU stops shrinking. The TP degree should divide the number of KV heads (or be a multiple that you are willing to pay for with copies).
      </p>
      <Figure title="Heads divide neatly, up to eight GPUs" caption={<>Notice that the 64 query heads, the 8 KV heads and the KV cache all divide evenly across 8 GPUs; at TP 16 the KV heads have to be copied instead.</>}>
        <AttentionHeads />
      </Figure>

      <h2>What each GPU holds, and what it says</h2>
      <p>
        Now put a whole layer together. Each transformer layer has an attention block and an MLP block, and each block ends in a row-parallel matrix and
        one all-reduce. So a layer costs <strong>two all-reduces</strong>, and Llama 3 70B with 80 layers needs <strong>160 per decode step</strong>, plus one or
        two around the embedding table and the output layer (which are split by vocabulary). Here is what one of the eight GPUs holds in each layer at TP 8:
      </p>
      <DataTable
        head={["Matrix", "Full shape", "Split", "Shape on each GPU (TP 8)"]}
        rows={[
          ["W_Q", "8192 × 8192", "columns (heads)", "8192 × 1024 (8 query heads × 128)"],
          ["W_K, W_V", "8192 × 1024 each", "columns (heads)", "8192 × 128 each (1 KV head)"],
          ["W_O", "8192 × 8192", "rows", "1024 × 8192 → all-reduce"],
          ["W_gate, W_up", "8192 × 28672 each", "columns", "8192 × 3584 each"],
          ["W_down", "28672 × 8192", "rows", "3584 × 8192 → all-reduce"],
          [<strong key="t">Per layer</strong>, "≈ 856 M parameters", "", <strong key="t2">≈ 107 M parameters (≈ 214 MB in BF16)</strong>],
        ]}
      />
      <p>
        Each all-reduce carries one 8,192-value activation vector per token in the batch: 16 KiB per token in BF16. At batch 8 that is 128 KiB, exactly the
        decode-sized message from <em>Collectives and NCCL</em>, which sits on the latency-bound part of the curve.
      </p>
      <p>
        This is not pseudocode invented for teaching; it is how real engines are written. vLLM’s Llama model is built from parallel layer classes that
        hide the split and the all-reduce:
      </p>
      <Code title="the MLP of a Llama model in vLLM (simplified)">{`class LlamaMLP(nn.Module):
    def __init__(self, hidden_size, intermediate_size):
        super().__init__()
        # gate and up, split by columns: each GPU gets 1/TP of the 28,672 features
        self.gate_up_proj = MergedColumnParallelLinear(
            hidden_size, [intermediate_size] * 2, bias=False)
        # down, split by rows; it all-reduces its output before returning
        self.down_proj = RowParallelLinear(
            intermediate_size, hidden_size, bias=False)
        self.act_fn = SiluAndMul()          # silu(gate) * up, on the local slice

    def forward(self, x):
        gate_up, _ = self.gate_up_proj(x)   # no communication
        x = self.act_fn(gate_up)            # no communication
        x, _ = self.down_proj(x)            # one all-reduce
        return x`}</Code>
      <p>
        The attention block uses <code>QKVParallelLinear</code> (column-parallel, cut along head boundaries) and a <code>RowParallelLinear</code> for the output
        projection; the embedding and output layers use <code>VocabParallelEmbedding</code> and <code>ParallelLMHead</code>. Starting such a server takes one flag:
      </p>
      <Code title="serving Llama 3.1 70B with tensor parallelism on 4 GPUs">{`vllm serve meta-llama/Llama-3.1-70B-Instruct --tensor-parallel-size 4

# SGLang equivalent
python -m sglang.launch_server --model-path meta-llama/Llama-3.1-70B-Instruct --tp 4`}</Code>

      <h2>How fast does it go?</h2>
      <p>
        Now estimate a decode step. Each GPU reads its share of the weights (and of the KV cache) from its own HBM, all GPUs in parallel. Then there are the 160
        all-reduces, which happen one after another because each layer needs the previous one’s result. Assuming each all-reduce costs about 10 µs on
        NVLink with NCCL (a round, assumed number for small messages):
      </p>
      <Tex block>{"T_{\\text{step}} \\approx \\frac{\\text{weights} / N + \\text{KV read per GPU}}{\\text{HBM bandwidth}} + 160 \\times t_{\\text{all-reduce}}"}</Tex>
      <p>For one user with a short context, the KV term is small. Work it out on H100s:</p>
      <DataTable
        head={["", "Weights per GPU", "Weight read", "All-reduces", "Step", "Tokens/s for one user"]}
        rows={[
          ["TP 1", "141 GB", "does not fit", "", "", ""],
          ["TP 2", "70.6 GB", "21.1 ms", "1.6 ms", "22.7 ms", "≈ 44"],
          ["TP 4", "35.3 GB", "10.5 ms", "1.6 ms", "12.1 ms", "≈ 83"],
          ["TP 8", "17.6 GB", "5.3 ms", "1.6 ms", "6.9 ms", "≈ 145"],
        ]}
      />
      <p>
        Going from TP 4 to TP 8 doubles the GPUs but speeds a token up by only 1.75×, because the weight read halves and the all-reduces do not. The
        communication slice is a fixed tax per token: 160 small messages, each paying the latency you met in the last chapter.
      </p>
      <Figure title="Every layer ends with a short chat" caption={<>Notice that every layer ends its attention and its MLP with a clay all-reduce; over 80 layers those slivers add up to about 1.6 ms of the 6.9 ms step.</>}>
        <DecodeTimeline />
      </Figure>
      <Figure title="Twice the GPUs, less than twice the speed" caption="Start at TP 4, batch 16. Switch to TP 8 and notice the step time drops less than half. Raise the all-reduce cost to 30 µs and watch TP 8’s advantage shrink. Then try TP 2 with a long context: it runs out of memory almost immediately.">
        <TpCalc />
      </Figure>
      <h3>The hidden win: room for the KV cache</h3>
      <p>
        The calculator shows something the speed table does not. TP 2 barely fits the weights: 70.6 GB on an 80 GB GPU leaves almost nothing for the KV cache.
        Take each GPU, subtract the weights and about 8 GB for activations and buffers (an assumed figure), and see how many tokens of KV cache the whole group can hold:
      </p>
      <DataTable
        head={["", "GPUs", "Free per GPU", "Free in total", "KV cache capacity (320 KiB / token)"]}
        rows={[
          ["TP 2", "2", "≈ 1.4 GB", "≈ 2.8 GB", "≈ 8,500 tokens: one or two conversations"],
          ["TP 4", "4", "≈ 36.7 GB", "≈ 147 GB", "≈ 450,000 tokens"],
          ["TP 8", "8", "≈ 54.4 GB", "≈ 435 GB", "≈ 1.3 million tokens"],
        ]}
      />
      <p>
        Doubling from two to four GPUs multiplies the KV capacity by about fifty. That decides how many requests can decode together, and recall from <em>Why
        batching works</em> that the batch size is what turns an expensive weight read into many tokens. In practice, the TP degree is often chosen as much for
        memory as for speed.
      </p>
      <Callout>
        Tensor parallelism divides the weights, the weight-read time and the KV cache by the number of GPUs, so each token gets faster and more requests fit.
        It pays with two all-reduces per layer on the critical path of every token, a cost that does not shrink as you add GPUs.
      </Callout>

      <h2>Where tensor parallelism stops paying</h2>
      <p>Four limits decide how far you can push TP.</p>

      <Figure title="The talking does not shrink" caption="Llama 3 70B in FP16, one user. One GPU could not hold it, so the first bar is only for comparison. Times are estimates."><SplitLimits /></Figure>
      <ul>
        <li>
          <strong>Communication does not shrink.</strong> Weight time falls as <Tex>{"1/N"}</Tex>; the all-reduce count stays at 160 and each one gets a bit slower
          as <Tex>{"N"}</Tex> grows. Eventually the fixed tax dominates.
        </li>
        <li>
          <strong>Matrices get skinny.</strong> At TP 8, Llama 3 8B’s <code>down</code> slice is only 1,792 × 4,096. Small matrices make small kernels, and in prefill
          (where you are compute-bound) a GPU runs thin GEMMs less efficiently than fat ones (recall <em>Making a matrix multiply fast</em>).
        </li>
        <li>
          <strong>Heads must divide.</strong> The TP degree has to split the attention heads evenly, and beyond the number of KV heads the KV cache is copied rather than split.
        </li>
        <li>
          <strong>It needs NVLink.</strong> 160 latency-bound messages per token are tolerable at a few microseconds each inside one server. Across servers,
          over InfiniBand at about 50 GB/s and several times the latency, they are not. TP stays inside the NVLink domain from <em>NVLink, NVSwitch and MIG</em>: eight
          GPUs in an HGX server, or up to 72 in an NVL72 rack.
        </li>
      </ul>
      <p>
        Prefill shows the bandwidth side of the same story. A 2,000-token prompt makes each all-reduce carry 2,000 × 16 KiB ≈ 33 MB. On a TP 8 ring that is
        about 1.75 × 33 MB ÷ 450 GB/s ≈ 127 µs, times 160 ≈ 20 ms, against roughly 70 ms of arithmetic for the prompt (2 × 70.6 B × 2,000 FLOPs on eight H100s
        at about half their dense BF16 peak). Left unhidden, communication adds almost a third to prefill.
      </p>
      <Analogy title="A team proofreading one long document">
        <p>
          Eight editors each take one-eighth of every page, so the document is read eight times faster. But after every page they have to stop and merge their
          corrections before anyone can turn to the next page. Small pages (decode) are mostly merging; huge pages (prefill) are mostly reading, but the merge
          is a bigger pile of paper. And the editors must sit in the same room: if half of them were across town, every merge would be a phone call.
        </p>
      </Analogy>
      <h3>Tensor parallelism or more copies?</h3>
      <p>
        For a model that fits on one GPU, TP is a latency tool, not a throughput tool. Llama 3 8B in BF16 is about 16 GB. On one H100 a batch-1 step reads it in
        about 4.8 ms. At TP 8 each GPU reads 2 GB in 0.6 ms, plus 64 all-reduces (32 layers × 2) at about 10 µs each, about 1.2 ms in total: each user sees tokens
        about four times faster, using eight times the GPUs. Eight independent copies (<strong>data parallelism</strong>, eight replicas each serving its own
        requests) would serve far more users in total, because no time goes to communication. Choose TP when each user must get tokens faster, or when the
        model or its KV cache does not fit; choose replicas when you need more total throughput.
      </p>
      <Quiz
        q="A 70B model runs at TP 4 on H100s. You move to TP 8. Which of these does NOT get divided by two?"
        choices={["Weight bytes each GPU reads per step", "KV cache each GPU stores per token", "The number of all-reduces per decode step", "Weight memory per GPU"]}
        answer={2}
        explain="Weights, weight reads and the (head-split) KV cache all halve per GPU. The number of all-reduces is fixed by the model: two per layer, 160 for 80 layers, at any TP degree. That is why the speed-up from TP 4 to TP 8 is less than 2×."
      />

      <h2>Making the communication cheaper</h2>
      <p>Because TP communication sits on the critical path, engines attack it from several sides:</p>
      <ul>
        <li>
          <strong>Faster small all-reduces.</strong> Custom one-shot and two-shot kernels inside an NVLink server, and NVLink SHARP on NVSwitch systems, cut the
          per-call latency (see <em>Collectives and NCCL</em>).
        </li>
        <li>
          <strong>Fusion.</strong> The all-reduce, the residual add and the next RMSNorm become one kernel, saving launches and HBM round-trips.
        </li>
        <li>
          <strong>Sequence parallelism.</strong> Megatron’s follow-up work replaces each all-reduce with its two halves, a reduce-scatter and an all-gather.
          Between them, each GPU holds only its share of the <em>tokens</em>, so the norms and residual adds run on <Tex>{"1/N"}</Tex> of the data. The bytes moved
          are the same; the work in between shrinks. It helps most in prefill, where there are many tokens.
        </li>
        <li>
          <strong>Overlap.</strong> Split the matrix multiply into pieces and send the first piece’s result while computing the next. PyTorch calls a version of this{" "}
          <Term tip="Splits a matrix multiply into chunks so that the collective for one chunk runs while the next chunk computes.">async TP</Term>; it helps prefill much more
          than decode, where there is little compute to hide behind.
        </li>
      </ul>
      <Figure title="The math shrinks, the talking stays" caption={<>Notice that the blue weight time halves with each doubling while the clay 1.6 ms stays put, so its share grows from 7% to 23%.</>}>
        <ScalingBars />
      </Figure>
      <Picture>
        <p>
          Picture eight GPUs standing in a row, each holding one vertical strip of every weight matrix. A token’s activation vector is handed to all of them;
          each multiplies by its strip, and twice per layer they huddle for an instant to add up what they found. The strips make each GPU’s reading eight times
          shorter; the huddles are the fixed price of working as one.
        </p>
      </Picture>
      <Quiz
        q="Why does Megatron split the first MLP matrix by columns and the second by rows, rather than the other way round?"
        choices={[
          "Column splits use less memory",
          "Columns first leaves each GPU with finished hidden features, so the non-linear activation can run locally; rows first would leave partial sums, which need an all-reduce before the activation",
          "Rows first would need no communication at all",
          "GPUs can only multiply column slices",
        ]}
        answer={1}
        explain="An activation applied to a partial sum is not the activation of the full sum: σ(a+b) ≠ σ(a)+σ(b). Columns first gives each GPU complete hidden features to activate on its own, and the row-split second matrix then consumes exactly those features, leaving one all-reduce at the end."
      />

      <Recap items={[
        <>A column-split matrix gives each GPU finished slices of the output; a row-split matrix gives full-size partial sums that need an all-reduce.</>,
        <>Megatron pairs column-then-row in the MLP and splits attention by heads, so each transformer layer needs exactly two all-reduces: 160 per token for Llama 3 70B.</>,
        <>TP divides weights, weight-read time and the head-split KV cache by the number of GPUs; the extra room for KV cache often matters as much as the speed.</>,
        <>The all-reduces are small, latency-bound and do not shrink with more GPUs, so returns diminish and TP stays inside one NVLink domain.</>,
        <>For a model that fits on one GPU, TP buys lower latency per user; independent replicas buy more total throughput.</>,
      ]} />
      <p>Next: <em>Pipeline and expert parallelism</em>, the splits you use when a model outgrows one NVLink domain or is built from many experts.</p>
    </>
  );
}
