"use client";
import { useState } from "react";
import {
  Callout, Choice, Code, DataTable, Figure, Slider, Stats, Tex, Term,
  Analogy, Picture, Recap, Quiz, Svg, Label, Arrow, palette, type Tone,
} from "@/components/kit";
import { Picture3D } from "@/components/kit/picture3d";

const EFF = 0.55 * 989e12; // achieved FLOP/s on an H100 for large compute-bound passes (assumption)
const HBM = 3.35e12; // H100 SXM bandwidth
const CPU_BW = 200e9; // a two-socket server CPU's DRAM bandwidth, roughly

/* ----------------------------------------------------------------------------
 * Figure 1: how many tokens is a picture?
 * One visual token per 28 × 28 pixels (Qwen2-VL: 14-px patches merged 2 × 2;
 * Anthropic's documented formula uses the same 28-px blocks).
 * ------------------------------------------------------------------------- */
function ImageTokens() {
  const [w, setW] = useState(1000);
  const [h, setH] = useState(1000);
  const [n, setN] = useState(1);
  const tok = Math.ceil(w / 28) * Math.ceil(h / 28);
  const patches = tok * 4; // 14-px patches the vision encoder sees
  const encFlops = 2 * 675e6 * patches + patches * patches * 32 * 2 * 1280; // 675M-param ViT, 32 layers, width 1280
  const llmFlops = 2 * 7.6e9 * tok; // a 7B-class language model
  const totalMs = ((encFlops + llmFlops) * n) / EFF * 1000;
  const kvMB = (tok * n * 131072) / 1e6; // 128 KiB per token, Llama 3 8B-like
  const words = Math.round(tok * n * 0.75);
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Image width" value={w} min={224} max={3000} step={28} onChange={setW} format={(v) => `${v} px`} />
        <Slider label="Image height" value={h} min={224} max={3000} step={28} onChange={setH} format={(v) => `${v} px`} />
        <Slider label="Images in the prompt" value={n} min={1} max={20} onChange={setN} />
      </div>
      <Stats items={[
        ["Visual tokens per image", tok.toLocaleString("en-US")],
        ["Total prompt tokens from images", (tok * n).toLocaleString("en-US")],
        ["Same as about this many words", words.toLocaleString("en-US")],
      ]} />
      <Stats items={[
        ["Vision encoder work", `${((encFlops * n) / 1e12).toFixed(1)} TFLOP`],
        ["Language-model prefill work", `${((llmFlops * n) / 1e12).toFixed(1)} TFLOP`],
        ["Prefill time / KV memory", `${totalMs.toFixed(0)} ms · ${kvMB >= 1000 ? (kvMB / 1000).toFixed(1) + " GB" : kvMB.toFixed(0) + " MB"}`],
      ]} />
      <p className="mt-2 text-center text-xs text-muted">
        One token per 28 × 28 pixels, no resizing (real APIs cap and downscale large images). Encoder modelled on Qwen2-VL&rsquo;s 675M-parameter ViT with full attention; language model 7B-class with 128 KiB of KV per token; one H100 at 55% of peak. Rough estimates.
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Figure 2: what does a vector index cost?
 * ------------------------------------------------------------------------- */
type Prec = "fp32" | "fp16" | "int8" | "binary";
const BYTES: Record<Prec, number> = { fp32: 4, fp16: 2, int8: 1, binary: 1 / 8 };
function VectorIndex() {
  const [exp, setExp] = useState(7); // 10^exp vectors
  const [dim, setDim] = useState<number>(768);
  const [prec, setPrec] = useState<Prec>("fp16");
  const n = 10 ** exp;
  const bytes = n * dim * BYTES[prec];
  const gpuMs = (bytes / HBM) * 1000;
  const cpuMs = (bytes / CPU_BW) * 1000;
  const fmtB = (b: number) => (b >= 1e12 ? `${(b / 1e12).toFixed(1)} TB` : b >= 1e9 ? `${(b / 1e9).toFixed(1)} GB` : `${(b / 1e6).toFixed(0)} MB`);
  const fmtT = (ms: number) => (ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : ms >= 10 ? `${ms.toFixed(0)} ms` : `${ms.toFixed(2)} ms`);
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Chunks in the corpus" value={exp} min={4} max={10} step={0.5} onChange={setExp}
          format={(v) => { const x = 10 ** v; return x >= 1e9 ? `${(x / 1e9).toFixed(1)} B` : x >= 1e6 ? `${(x / 1e6).toFixed(1)} M` : `${(x / 1e3).toFixed(0)} K`; }} />
      </div>
      <div className="mt-3 space-y-3">
        <Choice label="Embedding size" value={dim} onChange={setDim} options={[{ value: 256, label: "256" }, { value: 768, label: "768" }, { value: 1024, label: "1024" }, { value: 4096, label: "4096" }]} />
        <Choice label="Stored as" value={prec} onChange={setPrec} options={[{ value: "fp32", label: "FP32" }, { value: "fp16", label: "FP16" }, { value: "int8", label: "INT8" }, { value: "binary", label: "1 bit" }]} />
      </div>
      <Stats items={[
        ["Index size", fmtB(bytes)],
        ["Brute-force scan, one H100", fmtT(gpuMs)],
        ["Brute-force scan, server CPU", fmtT(cpuMs)],
      ]} />
      <p className="mt-2 text-center text-xs text-muted">
        A brute-force search reads every stored vector once per query, so its time ≈ index size ÷ memory bandwidth (3.35 TB/s for H100 HBM, about 200 GB/s for a server CPU, both peak). Approximate indexes, below, read only a small fraction.
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Static diagrams. `Chip` draws every labelled box / token in this chapter.
 * ------------------------------------------------------------------------- */
function Chip({ x, y, w, h, tone, lines, size = 12, strong = false, dashed = false }: {
  x: number; y: number; w: number; h: number; tone: Tone; lines: string[]; size?: number; strong?: boolean; dashed?: boolean;
}) {
  const lh = size + 3, top = y + h / 2 - ((lines.length - 1) * lh) / 2 + size * 0.36;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={Math.min(8, h / 3)} fill={palette[tone]} fillOpacity={strong ? 0.32 : 0.14} stroke={palette[tone]} strokeWidth={1.4} strokeDasharray={dashed ? "5 4" : undefined} />
      {lines.map((l, i) => (
        <text key={i} x={+(x + w / 2).toFixed(1)} y={+(top + i * lh).toFixed(1)} textAnchor="middle" fontSize={i === 0 ? size : size - 1}
          fontWeight={i === 0 ? 600 : 400} fill={i === 0 ? palette.ink : palette.muted}>{l}</text>
      ))}
    </g>
  );
}

/** Seeded generator so server and browser draw the same "random" shapes. */
function lcg(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function VlmPipeline() {
  const G = 11, IMG = 110, cell = IMG / G;
  return (
    <Svg w={660} h={330} label="A 1,000 by 1,000 pixel screenshot cut into 14-pixel patches, encoded by a ViT, merged 2 by 2 into about 1,300 tokens, placed between text tokens in the language model's prompt">
      {/* 1. image and patch grid */}
      <rect x={16} y={26} width={IMG} height={IMG} rx={3} fill={palette.blue} fillOpacity={0.08} stroke={palette.blue} strokeWidth={1.4} />
      {Array.from({ length: G - 1 }).map((_, k) => (
        <g key={k} stroke={palette.blue} strokeWidth={0.5} opacity={0.5}>
          <line x1={+(16 + (k + 1) * cell).toFixed(1)} y1={26} x2={+(16 + (k + 1) * cell).toFixed(1)} y2={26 + IMG} />
          <line x1={16} y1={+(26 + (k + 1) * cell).toFixed(1)} x2={16 + IMG} y2={+(26 + (k + 1) * cell).toFixed(1)} />
        </g>
      ))}
      <rect x={+(16 + 7 * cell).toFixed(1)} y={+(26 + 2 * cell).toFixed(1)} width={+cell.toFixed(1)} height={+cell.toFixed(1)} fill={palette.blue} fillOpacity={0.6} />
      <line x1={+(16 + 8 * cell).toFixed(1)} y1={+(26 + 2 * cell).toFixed(1)} x2={140} y2={34} stroke={palette.blue} strokeWidth={0.8} />
      <line x1={+(16 + 8 * cell).toFixed(1)} y1={+(26 + 3 * cell).toFixed(1)} x2={140} y2={74} stroke={palette.blue} strokeWidth={0.8} />
      <rect x={140} y={34} width={40} height={40} rx={3} fill={palette.blue} fillOpacity={0.35} stroke={palette.blue} strokeWidth={1.4} />
      <Label x={160} y={90} size={11}>14 × 14 px</Label>
      <Label x={160} y={104} size={11}>patch</Label>
      <Label x={71} y={152} size={11} tone="ink" bold>1,000 × 1,000 px</Label>
      <Label x={71} y={16} size={11}>screenshot</Label>
      {/* 2. encoder */}
      <Arrow x1={190} y1={81} x2={214} y2={81} />
      <Chip x={218} y={22} w={160} h={118} tone="plum" lines={["vision encoder", "ViT, 675M params", "≈ 5,200 patch tokens", "full attention"]} />
      {/* 3. merge */}
      <Arrow x1={380} y1={81} x2={404} y2={81} />
      <rect x={408} y={22} width={130} height={118} rx={8} fill={palette.plum} fillOpacity={0.06} stroke={palette.plum} strokeWidth={1.4} />
      <Label x={473} y={42} size={12} tone="ink" bold>merge 2 × 2 → 1</Label>
      {[0, 1, 2, 3].map((k) => <rect key={k} x={424 + (k % 2) * 20} y={62 + Math.floor(k / 2) * 20} width={18} height={18} rx={2} fill={palette.plum} fillOpacity={0.3} stroke={palette.plum} />)}
      <Arrow x1={468} y1={81} x2={486} y2={81} />
      <rect x={490} y={63} width={36} height={36} rx={3} fill={palette.plum} fillOpacity={0.55} stroke={palette.plum} />
      <Label x={473} y={128} size={11}>28 × 28 px per token</Label>
      <Label x={560} y={78} anchor="start" size={12} tone="ink" bold>≈ 1,300</Label>
      <Label x={560} y={94} anchor="start" size={11}>visual tokens</Label>
      {/* 4. language model */}
      <rect x={16} y={196} width={510} height={80} rx={10} fill={palette.clay} fillOpacity={0.06} stroke={palette.clay} strokeWidth={1.5} />
      <Label x={28} y={214} anchor="start" size={12} tone="ink" bold>language model (prefill of the whole prompt)</Label>
      <Chip x={28} y={228} w={118} h={30} tone="blue" lines={["What's wrong with"]} size={11} />
      {Array.from({ length: 18 }).map((_, k) => (
        <rect key={k} x={152 + k * 15} y={228} width={12} height={30} rx={2} fill={palette.plum} fillOpacity={0.45} stroke={palette.plum} strokeWidth={0.8} />
      ))}
      <Label x={286} y={273} size={11} tone="plum" bold>≈ 1,300 image tokens</Label>
      <Chip x={428} y={228} w={86} h={30} tone="blue" lines={["this page?"]} size={11} />
      <path d="M598 104 V184 H380 V224" fill="none" stroke={palette.plum} strokeWidth={1.4} strokeDasharray="4 3" markerEnd="url(#arrow)" opacity={0.8} />
      {/* 5. output */}
      <Arrow x1={528} y1={243} x2={552} y2={243} />
      {["The", "logo", "overlaps", "…"].map((t, k) => (
        <Chip key={t} x={556} y={204 + k * 20} w={84} h={17} tone="clay" lines={[t]} size={11} />
      ))}
      <Label x={598} y={300} size={11} tone="ochre" bold>memory-bound</Label>
      <Label x={598} y={314} size={11} tone="ochre" bold>decode</Label>
      <Label x={298} y={162} size={11} tone="clay" bold>compute-bound, prefill-like</Label>
      <Label x={270} y={300} size={11} tone="clay" bold>compute-bound, prefill-like: the picture is now a long stretch of prompt</Label>
    </Svg>
  );
}

function WhisperPipeline() {
  const r = lcg(7);
  const wave = Array.from({ length: 56 }).map((_, k) => {
    const env = 0.25 + 0.75 * Math.abs(Math.sin(k / 6));
    return +(env * (0.3 + 0.7 * r()) * 26).toFixed(1);
  });
  const spec = Array.from({ length: 20 * 12 }).map(() => +(0.1 + 0.8 * r()).toFixed(2));
  return (
    <Svg w={660} h={290} label="Whisper: 30 seconds of audio become a 3,000 by 128 spectrogram, one 32-layer encoder pass over 1,500 positions, cross-attention keys and values computed once, and a decoder that writes text one token per step">
      {/* waveform */}
      <rect x={10} y={56} width={112} height={64} rx={6} fill={palette.blue} fillOpacity={0.06} stroke={palette.blue} strokeWidth={1.2} />
      {wave.map((a, k) => <line key={k} x1={+(14 + k * 1.9).toFixed(1)} y1={+(88 - a).toFixed(1)} x2={+(14 + k * 1.9).toFixed(1)} y2={+(88 + a).toFixed(1)} stroke={palette.blue} strokeWidth={1} />)}
      <Label x={66} y={138} size={11} tone="ink" bold>30 s of audio</Label>
      <Label x={66} y={152} size={11}>16 kHz</Label>
      <Arrow x1={124} y1={88} x2={142} y2={88} />
      {/* spectrogram */}
      {spec.map((v, k) => (
        <rect key={k} x={146 + (k % 20) * 5.5} y={56 + Math.floor(k / 20) * 5.4} width={5.5} height={5.4} fill={palette.blue} fillOpacity={v} />
      ))}
      <rect x={146} y={56} width={110} height={65} fill="none" stroke={palette.blue} strokeWidth={1.2} />
      <Label x={201} y={138} size={11} tone="ink" bold>3,000 frames</Label>
      <Label x={201} y={152} size={11}>× 128 mel bands</Label>
      <Label x={201} y={48} size={11}>time →</Label>
      <Arrow x1={258} y1={88} x2={276} y2={88} />
      {/* encoder */}
      <Chip x={280} y={30} w={118} h={118} tone="plum" lines={["encoder", "32 layers", "1,500 positions", "one pass"]} />
      <Arrow x1={339} y1={150} x2={339} y2={190} />
      <Chip x={280} y={194} w={262} h={40} tone="plum" strong lines={["cross-attention K/V", "computed once per 30 s window"]} />
      {/* decoder */}
      <Chip x={430} y={64} w={112} h={70} tone="clay" lines={["decoder", "≈ 100 steps"]} />
      <path d="M462 64 C462 30 510 30 510 62" fill="none" stroke={palette.clay} strokeWidth={1.6} markerEnd="url(#arrow)" />
      <Label x={486} y={26} size={11}>one token per step</Label>
      <line x1={486} y1={136} x2={486} y2={190} stroke={palette.plum} strokeWidth={1.4} strokeDasharray="4 3" markerStart="url(#arrow)" />
      <Label x={492} y={170} anchor="start" size={11}>reads every step</Label>
      <Arrow x1={544} y1={99} x2={566} y2={99} />
      {["Hello", ",", "thanks", "for", "…"].map((t, k) => <Chip key={k} x={570} y={50 + k * 21} w={78} h={18} tone="clay" lines={[t]} size={11} />)}
      <Label x={339} y={262} size={11} tone="clay" bold>compute-bound:</Label>
      <Label x={339} y={277} size={11}>one fixed-size pass</Label>
      <Label x={560} y={262} size={11} tone="ochre" bold>memory-bound decode:</Label>
      <Label x={560} y={277} size={11}>many small steps</Label>
    </Svg>
  );
}

const VOICE: { name: [string, string]; ms: number; tone: Tone }[] = [
  { name: ["end-of-speech", "detection 200 ms"], ms: 200, tone: "plum" },
  { name: ["final ASR", "100 ms"], ms: 100, tone: "blue" },
  { name: ["LLM to first", "sentence 250 ms"], ms: 250, tone: "clay" },
  { name: ["TTS first", "audio 150 ms"], ms: 150, tone: "teal" },
  { name: ["", ""], ms: 50, tone: "ochre" },
];
function VoiceBudget() {
  const X0 = 24, S = 0.8;
  const x = (ms: number) => +(X0 + ms * S).toFixed(1);
  let t = 0;
  return (
    <Svg w={660} h={262} label="A cascaded voice agent takes about 750 ms from the user stopping to hearing the reply, against a human turn gap of about 200 ms; an end-to-end speech model takes about 200 ms">
      <Label x={X0 + 6} y={18} anchor="start" size={12} tone="ink" bold>typical human turn gap</Label>
      <rect x={x(0)} y={26} width={200 * S} height={16} rx={4} fill={palette.sage} fillOpacity={0.4} stroke={palette.sage} />
      <Label x={x(200) + 8} y={38} anchor="start" size={11} tone="ink">≈ 200 ms</Label>
      <Label x={X0 + 6} y={70} anchor="start" size={12} tone="ink" bold>cascaded voice agent</Label>
      {VOICE.map((v) => {
        const a = t; t += v.ms;
        return <Chip key={v.ms + v.name[0]} x={x(a)} y={78} w={+(v.ms * S - 2).toFixed(1)} h={44} tone={v.tone} lines={v.name[0] ? v.name : []} size={11} />;
      })}
      <Label x={x(725)} y={140} size={11}>network 50 ms</Label>
      <Label x={x(750) - 2} y={70} anchor="end" size={12} tone="clay" bold>≈ 750 ms</Label>
      <line x1={x(0)} y1={156} x2={x(750)} y2={156} stroke={palette.muted} />
      {[0, 100, 200, 300, 400, 500, 600, 700].map((m) => (
        <g key={m}><line x1={x(m)} y1={156} x2={x(m)} y2={161} stroke={palette.muted} /><Label x={x(m)} y={174} size={11}>{m}</Label></g>
      ))}
      <Label x={x(750)} y={174} anchor="end" size={11}>ms</Label>
      <Label x={X0 + 6} y={204} anchor="start" size={12} tone="ink" bold>end-to-end speech model: audio in → audio out</Label>
      <Chip x={x(0)} y={212} w={200 * S} h={26} tone="clay" lines={["≈ 200 ms"]} size={11} />
      <line x1={x(0)} y1={22} x2={x(0)} y2={244} stroke={palette.ink} strokeWidth={1} strokeDasharray="3 3" />
      <Label x={x(0) + 4} y={256} anchor="start" size={11}>t = 0: user stops speaking</Label>
      <Label x={x(750)} y={256} anchor="end" size={11}>user hears the reply</Label>
    </Svg>
  );
}

/* Vector search: one seeded point cloud drawn three ways. */
type P = [number, number];
const VS_PTS: P[] = (() => { const r = lcg(42); return Array.from({ length: 130 }).map(() => [+(0.04 + 0.92 * r()).toFixed(3), +(0.04 + 0.92 * r()).toFixed(3)] as P); })();
const VS_Q: P = [0.6, 0.45];
const VS_C: P[] = [[0.18, 0.2], [0.5, 0.15], [0.84, 0.22], [0.25, 0.55], [0.55, 0.52], [0.85, 0.6], [0.3, 0.86], [0.7, 0.86]];
const d2 = (a: P, b: P) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
const nearestC = (p: P) => VS_C.reduce((bi, c, i) => (d2(p, c) < d2(p, VS_C[bi]) ? i : bi), 0);
/** Voronoi cell of centroid i inside the unit square (clip the square by each bisector half-plane). */
function cell(i: number): P[] {
  let poly: P[] = [[0, 0], [1, 0], [1, 1], [0, 1]];
  VS_C.forEach((c, j) => {
    if (j === i) return;
    const a = VS_C[i], nx = c[0] - a[0], ny = c[1] - a[1], k = (d2(c, [0, 0]) - d2(a, [0, 0])) / 2;
    const inside = (p: P) => p[0] * nx + p[1] * ny <= k;
    const out: P[] = [];
    poly.forEach((p, m) => {
      const q = poly[(m + 1) % poly.length];
      const pi = inside(p), qi = inside(q);
      if (pi) out.push(p);
      if (pi !== qi) {
        const t = (k - (p[0] * nx + p[1] * ny)) / ((q[0] - p[0]) * nx + (q[1] - p[1]) * ny);
        out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
      }
    });
    poly = out;
  });
  return poly;
}
const VS_PROBE = VS_C.map((c, i) => [d2(c, VS_Q), i]).sort((a, b) => a[0] - b[0]).slice(0, 2).map((a) => a[1]);
const VS_NN: number[][] = VS_PTS.map((p, i) => VS_PTS.map((q, j) => [d2(p, q), j]).filter(([, j]) => j !== i).sort((a, b) => a[0] - b[0]).slice(0, 4).map((a) => a[1]));
const VS_PATH: number[] = (() => {
  let cur = VS_PTS.reduce((bi, p, i) => (p[0] + p[1] < VS_PTS[bi][0] + VS_PTS[bi][1] ? i : bi), 0);
  const path = [cur];
  for (let s = 0; s < 12; s++) {
    const nxt = VS_NN[cur].reduce((b, j) => (d2(VS_PTS[j], VS_Q) < d2(VS_PTS[b], VS_Q) ? j : b), cur);
    if (nxt === cur) break;
    path.push(nxt); cur = nxt;
  }
  return path;
})();

function SearchPanel({ ox, kind }: { ox: number; kind: 0 | 1 | 2 }) {
  const S = 196, OY = 34;
  const X = (p: P) => +(ox + p[0] * S).toFixed(1), Y = (p: P) => +(OY + p[1] * S).toFixed(1);
  const titles = ["brute force", "IVF (clusters)", "graph (HNSW)"];
  const notes: [string, string][] = [["read 100% of vectors", "exact"], ["read about 1–5%", "may miss one across a border"], ["touch a few thousand", "of millions"]];
  const onPath = new Set(VS_PATH);
  return (
    <g>
      <Label x={ox + S / 2} y={22} size={12} tone="ink" bold>{titles[kind]}</Label>
      <rect x={ox} y={OY} width={S} height={S} rx={6} fill={palette.sunken} stroke={palette.line} />
      {kind === 0 && VS_PTS.map((p, i) => <line key={i} x1={X(p)} y1={Y(p)} x2={X(VS_Q)} y2={Y(VS_Q)} stroke={palette.clay} strokeWidth={0.6} opacity={0.22} />)}
      {kind === 1 && VS_C.map((_, i) => {
        const pts = cell(i).map((p) => `${X(p)},${Y(p)}`).join(" ");
        const pr = VS_PROBE.includes(i);
        return <polygon key={i} points={pts} fill={pr ? palette.clay : "none"} fillOpacity={pr ? 0.14 : 0} stroke={palette.muted} strokeWidth={1} strokeDasharray={pr ? undefined : "3 3"} />;
      })}
      {kind === 2 && VS_PTS.map((p, i) => VS_NN[i].slice(0, 3).map((j) => j > i && (
        <line key={`${i}-${j}`} x1={X(p)} y1={Y(p)} x2={X(VS_PTS[j])} y2={Y(VS_PTS[j])} stroke={palette.muted} strokeWidth={0.6} opacity={0.5} />
      )))}
      {kind === 2 && VS_PATH.slice(1).map((j, k) => {
        const a = VS_PTS[VS_PATH[k]], b = VS_PTS[j];
        return <line key={k} x1={X(a)} y1={Y(a)} x2={X(b)} y2={Y(b)} stroke={palette.clay} strokeWidth={2.2} />;
      })}
      {VS_PTS.map((p, i) => {
        const hot = kind === 0 || (kind === 1 && VS_PROBE.includes(nearestC(p))) || (kind === 2 && onPath.has(i));
        return <circle key={i} cx={X(p)} cy={Y(p)} r={hot && kind === 2 ? 3.2 : 2.4} fill={hot ? palette.ink : palette.muted} opacity={hot ? 0.85 : 0.35} />;
      })}
      {kind === 2 && <Label x={X(VS_PTS[VS_PATH[0]])} y={Y(VS_PTS[VS_PATH[0]]) - 7} size={11} tone="clay" bold>entry</Label>}
      <path d={`M${X(VS_Q)} ${Y(VS_Q) - 8} L${X(VS_Q) + 2.4} ${Y(VS_Q) - 2.4} L${X(VS_Q) + 8} ${Y(VS_Q) - 1.6} L${X(VS_Q) + 3.6} ${Y(VS_Q) + 2.4} L${X(VS_Q) + 5} ${Y(VS_Q) + 8} L${X(VS_Q)} ${Y(VS_Q) + 4.8} L${X(VS_Q) - 5} ${Y(VS_Q) + 8} L${X(VS_Q) - 3.6} ${Y(VS_Q) + 2.4} L${X(VS_Q) - 8} ${Y(VS_Q) - 1.6} L${X(VS_Q) - 2.4} ${Y(VS_Q) - 2.4} Z`}
        fill={palette.clay} stroke={palette.card} strokeWidth={1} />
      <Label x={ox + S / 2} y={OY + S + 18} size={11} tone="ink" bold>{notes[kind][0]}</Label>
      <Label x={ox + S / 2} y={OY + S + 33} size={11}>{notes[kind][1]}</Label>
    </g>
  );
}
function VectorSearch() {
  return (
    <Svg w={660} h={292} label="The same scatter of vectors searched three ways: brute force compares the query with every vector, IVF scans only the two nearest clusters, and a graph index walks a short path toward the query">
      {[0, 1, 2].map((k) => <SearchPanel key={k} ox={12 + k * 220} kind={k as 0 | 1 | 2} />)}
      <g transform="translate(12 286)">
        <path d="M5 -9 L6.5 -5 L10.5 -4.5 L7.5 -2 L8.5 2 L5 0 L1.5 2 L2.5 -2 L-0.5 -4.5 L3.5 -5 Z" fill={palette.clay} />
        <Label x={16} y={0} anchor="start" size={11}>query</Label>
        <circle cx={70} cy={-4} r={3} fill={palette.ink} opacity={0.85} /><Label x={78} y={0} anchor="start" size={11}>vectors read</Label>
        <circle cx={168} cy={-4} r={3} fill={palette.muted} opacity={0.35} /><Label x={176} y={0} anchor="start" size={11}>skipped</Label>
      </g>
    </Svg>
  );
}

const RAG: { lines: string[]; ms: number; time: string; tone: Tone; tag: string; tagTone: Tone }[] = [
  { lines: ["embed question", "110M model"], ms: 5, time: "≈ 5 ms", tone: "teal", tag: "compute-bound prefill", tagTone: "clay" },
  { lines: ["ANN search", "10 M vectors"], ms: 5, time: "≈ 5 ms", tone: "teal", tag: "memory-bound scan", tagTone: "ochre" },
  { lines: ["rerank 100", "568M cross-encoder", "30,000 tokens"], ms: 60, time: "≈ 60 ms", tone: "teal", tag: "compute-bound prefill", tagTone: "clay" },
  { lines: ["LLM prefill", "2,500 retrieved", "tokens + question"], ms: 90, time: "tens of ms", tone: "clay", tag: "compute-bound prefill", tagTone: "clay" },
  { lines: ["LLM decode", "the answer,", "token by token"], ms: 1500, time: "longest", tone: "clay", tag: "memory-bound decode", tagTone: "ochre" },
];
function RagTimeline() {
  const W = 116, G = 16, X = (i: number) => 8 + i * (W + G);
  const len = (ms: number) => +(8 + ((Math.log10(ms) - Math.log10(2)) / (Math.log10(1500) - Math.log10(2))) * (W - 8)).toFixed(1);
  return (
    <Svg w={660} h={228} label="Five stages of a RAG request: embed, ANN search, rerank, LLM prefill and LLM decode, with time bars that grow toward the decode">
      {RAG.map((s, i) => (
        <g key={i}>
          <Chip x={X(i)} y={14} w={W} h={70} tone={s.tone} lines={s.lines} size={12} />
          {i < 4 && <Arrow x1={X(i) + W + 1} y1={49} x2={X(i + 1) - 2} y2={49} />}
          <rect x={X(i)} y={98} width={W} height={14} rx={3} fill={palette.sunken} />
          <rect x={X(i)} y={98} width={len(s.ms)} height={14} rx={3} fill={palette[s.tone]} fillOpacity={0.6} />
          <Label x={X(i) + W / 2} y={128} size={11} tone="ink" bold>{s.time}</Label>
          <rect x={X(i) + 2} y={138} width={W - 4} height={34} rx={10} fill={palette[s.tagTone]} fillOpacity={0.12} stroke={palette[s.tagTone]} strokeWidth={1} />
          <Label x={X(i) + W / 2} y={152} size={11} tone="ink" bold>{s.tag.split(" ")[0]}</Label>
          <Label x={X(i) + W / 2} y={166} size={11}>{s.tag.split(" ")[1]}</Label>
        </g>
      ))}
      <Label x={8} y={202} anchor="start" size={11}>Time bars use a log scale. Retrieval adds tens of milliseconds;</Label>
      <Label x={8} y={217} anchor="start" size={11}>the LLM&rsquo;s long, ever-changing prompt and its decode are the largest cost.</Label>
    </Svg>
  );
}

/* ----------------------------------------------------------------------------
 * Chapter
 * ------------------------------------------------------------------------- */
export default function Chapter() {
  return (
    <>
      <p>
        Diffusion models draw pictures. This chapter turns to the other jobs around a language model: seeing, hearing, speaking and searching. Plenty of real traffic looks like this.
        A user pastes a screenshot and asks what is wrong with it. A call-centre system transcribes thousands of hours of phone calls a day. A voice assistant must answer before the silence becomes awkward.
        A search system turns every document in a company into a list of numbers so that the right paragraph can be found in milliseconds.
      </p>
      <p>
        These workloads reuse the same building blocks you know (transformers, prefill, decode, the KV cache, the roofline), but in different proportions, so their bottlenecks land in different places.
        This chapter takes three of them in turn: <strong>vision</strong> (images into a language model), <strong>speech</strong> (audio in, audio out) and <strong>embeddings and retrieval</strong> (the engine behind RAG). For each, you will work out where the time goes.
      </p>

      <h2>Pictures become tokens</h2>
      <p>
        A language model only reads tokens. So a <strong>vision-language model</strong> (VLM) needs a translator that turns an image into something that looks like tokens. That translator is a <strong>vision encoder</strong>, almost always a <Term tip="Vision Transformer: a transformer that cuts an image into small square patches and treats each patch as one token.">ViT</Term>.
      </p>

      <Picture3D scene="patches" title="A picture is cut into a row of tokens" caption="Drag the slider to take the picture apart. This one gives 16 tokens. A real photo gives hundreds or more." />
      <p>Follow one 1,000 × 1,000-pixel screenshot through Qwen2-VL, a widely used open VLM:</p>
      <ol>
        <li><strong>Cut into patches.</strong> The image is cut into 14 × 14-pixel squares. 1,000 ÷ 14 ≈ 72 per side, so about 5,200 patches. Each patch&rsquo;s 14 × 14 × 3 colour values are flattened and projected into a vector, like an embedding lookup for a word.</li>
        <li><strong>Encode.</strong> A 675-million-parameter ViT runs over all the patches at once, with full attention between them. This is one big, non-causal pass, a prefill with nothing to decode.</li>
        <li><strong>Merge.</strong> A small MLP merges each 2 × 2 group of neighbouring patches into one token, cutting the count by 4. Each final token now covers 28 × 28 pixels: about <strong>1,300 visual tokens</strong>.</li>
        <li><strong>Hand over.</strong> Those 1,300 vectors are placed into the prompt, between the text tokens, and the language model prefills them like any other tokens. From here on it is ordinary LLM inference.</li>
      </ol>
      <Figure title="A picture becomes a thousand tokens" caption="Notice that one screenshot turns into about 1,300 plum tokens sitting between the text tokens: the picture becomes a long stretch of prompt that the language model must prefill.">
        <VlmPipeline />
      </Figure>
      <p>
        The same arithmetic shows up in commercial APIs. Anthropic documents that an image costs one visual token per 28 × 28-pixel block, so a 1,000 × 1,000 image is 36 × 36 = <strong>1,296 tokens</strong>; larger images are downscaled to a cap.
        A picture really is worth about a thousand words, roughly a page and a half of text.
      </p>
      <Figure title="Cost follows the area of the image" caption="Drag the image size and the number of images. Notice that tokens grow with the area, so doubling the width and height quadruples the cost, and that a handful of screenshots quickly adds up to a long prompt and gigabytes of KV cache.">
        <ImageTokens />
      </Figure>
      <h3>What this does to a serving system</h3>
      <ul>
        <li><strong>Images inflate the prefill.</strong> A chat with five screenshots carries about 6,500 visual tokens before the user types anything. Everything you learned about long prefills applies: <em>Chunked prefill and mixed batches</em> keeps one image-heavy prompt from stalling everyone else&rsquo;s decode.</li>
        <li><strong>The encoder is a second model to schedule.</strong> In the estimate above the vision encoder does roughly a third of the image&rsquo;s compute. It runs before the language model can start, so it adds straight to time to first token. Engines like vLLM batch encoder work separately and keep an <strong>encoder cache</strong> so an image is encoded once even if its prompt is chunked. Some large deployments go further and run encoders on separate GPUs (encode, prefill and decode disaggregation).</li>
        <li><strong>Prefix caching needs to see the pixels.</strong> Two prompts with different images but the same text tokens around them must not share KV. That is why, as you saw in <em>Prefix and radix caching</em>, vLLM folds a hash of each image into the block hash.</li>
        <li><strong>Resolution is a cost knob.</strong> Servers cap pixels per image (Qwen2-VL&rsquo;s processor has <code>min_pixels</code> and <code>max_pixels</code>) and images per prompt, because one 4K image could otherwise cost more than a long document.</li>
      </ul>
      <Code title="capping image cost when serving a VLM with vLLM">{`vllm serve Qwen/Qwen2-VL-7B-Instruct \\
  --limit-mm-per-prompt '{"image": 4}' \\
  --mm-processor-kwargs '{"max_pixels": 1003520}'   # 1280 × 28 × 28: at most 1,280 visual tokens per image`}</Code>
      <p>
        <strong>Video</strong> multiplies all of this by time. Qwen2-VL samples video at 2 frames per second and merges each pair of frames, so a 448 × 448 clip costs (448 ÷ 28)² = 256 tokens for every second. A 10-minute video would be over 150,000 tokens,
        which is why video models sample fewer frames, shrink them, and cap the total (Qwen2-VL caps a video at 16,384 tokens). For video, token count, not FLOPs per token, is the problem to solve.
      </p>
      <Quiz
        q="A product team doubles the resolution of the screenshots they send (from 1,000 × 1,000 to 2,000 × 2,000 pixels, with no downscaling). Roughly how does the vision part of the prompt change?"
        choices={["2× more tokens", "4× more tokens, and somewhat more than 4× more encoder compute", "No change: the encoder always outputs a fixed number of tokens", "16× more tokens"]}
        answer={1}
        explain="Tokens scale with area: 4× the pixels gives 4× the 28 × 28 blocks, about 5,200 instead of 1,300. The encoder's attention grows with the square of its patch count, so its compute grows by more than 4×. (Many APIs cap resolution precisely so this cannot run away.)"
      />

      <h2>Speech in: transcription with an encoder and a decoder</h2>
      <p>
        Automatic speech recognition (ASR) turns audio into text. The best-known open model is OpenAI&rsquo;s <strong>Whisper</strong>, and its design shows the typical shape: an <strong>encoder–decoder</strong> transformer, the original transformer layout from 2017.
      </p>
      <ol>
        <li><strong>Sound to a picture.</strong> Audio is resampled to 16,000 samples per second and turned into a <Term tip="A picture of sound: time runs left to right, pitch bands bottom to top, and each cell says how much energy the sound has in that band at that moment. 'Mel' spacing matches how human hearing spaces pitches.">log-Mel spectrogram</Term>: one column of frequency energies every 10 ms (128 frequency bands in Whisper large-v3). Whisper always works on 30-second windows, so that is 3,000 columns.</li>
        <li><strong>Encode once.</strong> Two convolution layers halve the time axis to 1,500 positions, and a 32-layer transformer encoder processes all of them in one pass. Like the vision encoder, this is a compute-bound, prefill-like pass of fixed size.</li>
        <li><strong>Decode text.</strong> A transformer decoder writes the transcript token by token. Each step attends to its own previous tokens (a normal KV cache) and, through <Term tip="Attention where the queries come from the decoder but the keys and values come from the encoder's output.">cross-attention</Term>, to the 1,500 encoder outputs, whose keys and values are computed once per window and reused at every step.</li>
      </ol>
      <Figure title="Hear once, then write word by word" caption="Notice the contrast between one fixed-size encoder pass, whose cross-attention keys and values are computed once, and the many small decoder steps that reread them.">
        <WhisperPipeline />
      </Figure>
      <p>
        Where does the time go? Whisper large-v3 has about 1.55 billion parameters, split roughly evenly between encoder and decoder. The encoder pass over one 30-second window costs about 2 × 0.64 billion × 1,500 ≈ 2 TFLOP, a few milliseconds on an H100.
        But 30 seconds of speech is about 75–100 words, so the decoder must take on the order of 100 steps, and each one reads all of the decoder&rsquo;s weights for a handful of tokens. Recall from <em>Why decode is memory-bound</em> that such steps are limited by bandwidth and fixed overheads, not FLOPs.
        So the decoder, not the encoder, dominates the time for a single stream. OpenAI&rsquo;s <strong>large-v3-turbo</strong> acted on exactly that: it cut the decoder from 32 layers to 4 (809 million parameters in total) and became several times faster with little loss in accuracy.
      </p>
      <p>
        Batch transcription jobs (call archives, subtitles for a video library) are measured by the <strong>real-time factor</strong>: seconds of compute per second of audio. Because each 30-second window is independent, they batch beautifully: many windows share each encoder pass and each decoder weight read,
        exactly the batching argument from <em>Why batching works</em>, and a single GPU can transcribe hundreds of hours of audio per hour.
      </p>

      <h2>Speech out, and the race against silence</h2>
      <p>
        Speaking back is the reverse problem. Modern text-to-speech (TTS) and speech-to-speech models often <em>are</em> language models: a <strong>neural audio codec</strong> turns sound into a stream of discrete audio tokens, and a transformer generates those tokens autoregressively, like words.
        Kyutai&rsquo;s Moshi, a full-duplex speech model, is a clear example: its Mimi codec describes audio with 12.5 frames per second, each frame made of 8 codebook tokens, and a 7B-parameter transformer generates one frame per step.
      </p>
      <p>That changes what &ldquo;fast enough&rdquo; means. For text, a slow token is an annoyance. For audio, it is a glitch.</p>
      <ul>
        <li><strong>A hard throughput floor per stream.</strong> At 12.5 frames per second, every stream needs a new frame at least every 80 ms, forever. If the server batches too many streams and a step takes 90 ms, every listener hears stutter. Recall the time-per-output-token targets from <em>Scheduling, queues and SLOs</em>: in audio they are deadlines, not averages.</li>
        <li><strong>Time to first audio.</strong> The speech equivalent of TTFT. Moshi reports a theoretical latency of 160 ms and about 200 ms in practice.</li>
      </ul>
      <p>
        That 200 ms is not an arbitrary target. In conversations across many languages, the typical gap between one person finishing and the other starting is around 200 milliseconds. A voice agent built as a chain of separate models must fit everything into a budget not much bigger than that:
      </p>
      <DataTable
        head={["Stage of a cascaded voice agent", "What it waits for", "Typical share of the budget"]}
        rows={[
          ["Voice activity detection", "Deciding the user has stopped talking (a short silence)", "100–300 ms"],
          ["Streaming ASR", "The last words to be transcribed", "tens to a few hundred ms"],
          ["Language model", "Prefill of the conversation, first sentence of decode", "100–500 ms (TTFT plus a few tokens)"],
          ["TTS", "First audio chunk", "100–200 ms"],
          ["Network", "Round trips to the user", "tens of ms each way"],
        ]}
      />
      <Figure title="A voice reply has less than a second" caption="Notice that the LLM is only one slice of the roughly 750 ms, far above the 200 ms humans expect, so every stage has to stream (or the chain collapses into one end-to-end model).">
        <VoiceBudget />
      </Figure>
      <p>
        So voice systems are built to <strong>stream</strong> at every stage: ASR emits partial transcripts while the user is still talking, the language model starts decoding on the partial text, and TTS speaks the first sentence while the rest is still being written.
        End-to-end speech-to-speech models collapse the chain into one model that listens and speaks at the same time, removing most of the hand-off delays.
      </p>
      <Quiz
        q="A TTS model generates 12.5 audio frames per second of speech, one frame per decode step. A server can run a step for a batch of 64 streams in 60 ms, or a batch of 128 streams in 95 ms. Which batch can it use?"
        choices={["128: it doubles throughput", "64: at 128 each step takes longer than the 80 ms a frame lasts, so every stream falls behind real time", "Either, since the average is what matters", "Neither: TTS cannot be batched"]}
        answer={1}
        explain="Each stream needs one frame every 1 ÷ 12.5 = 80 ms. A 95 ms step produces frames more slowly than they play, so every listener hears gaps. The 64-stream batch, at 60 ms, keeps ahead with 20 ms to spare. Real-time audio turns the per-token latency target into a hard deadline."
      />

      <h2>Embeddings: one pass, no decode</h2>
      <p>
        The third workload never generates a word. An <strong>embedding model</strong> reads a piece of text and returns a single vector, perhaps 768 or 1,024 numbers, placed so that texts with similar meaning land close together.
        Under the hood it is a transformer encoder (BERT-style) or a language model whose final hidden states are averaged or pooled into one vector. A widely used small one, BGE-base, has about 110 million parameters and outputs 768 numbers; larger ones built from LLMs reach several billion parameters and 4,096 numbers.
      </p>
      <p>
        For inference the important fact is the shape: <strong>one forward pass, all tokens at once, then done</strong>. No decode, no KV cache kept after the request, nothing autoregressive. An embedding request is a pure prefill, and prefill is compute-bound. That makes embedding servers look more like the diffusion servers of the previous chapter than like chat servers.
      </p>
      <ul>
        <li><strong>Throughput is tokens per second, and batching is easy.</strong> Requests have no &ldquo;decode phase&rdquo; to keep waiting, so the server packs as many tokens as fit into each pass.</li>
        <li><strong>Padding is the main waste.</strong> Texts in a batch have different lengths. Padding them all to the longest one wastes compute; good servers (Hugging Face&rsquo;s Text Embeddings Inference, vLLM) instead concatenate texts into one packed sequence and use variable-length attention kernels, so no FLOP is spent on padding.</li>
      </ul>
      <p>
        <strong>A worked example: indexing a company&rsquo;s documents.</strong> Say the corpus is 10 million chunks of 512 tokens, 5.1 billion tokens in all. With BGE-base, each token costs about 2 × 110 million FLOPs, so the whole job is about 2 × 110 × 10⁶ × 5.1 × 10⁹ ≈ <strong>1.1 × 10¹⁸ FLOP</strong>.
        At 540 TFLOP/s that is about 35 minutes on one H100 in theory; small models rarely reach that efficiency, so a few hours is realistic. The same job with an 8-billion-parameter embedding model costs about 73 times more: days of GPU time.
        Model size is the main cost lever for indexing, and it is paid again every time the corpus is re-embedded with a new model.
      </p>

      <h2>Retrieval: searching millions of vectors</h2>
      <p>
        Embeddings exist to be searched. In <strong>retrieval-augmented generation</strong> (RAG), the user&rsquo;s question is embedded, the closest document chunks are found in a <strong>vector index</strong>, and those chunks are pasted into the language model&rsquo;s prompt.
        &ldquo;Closest&rdquo; usually means the largest dot product, so the simplest search computes the question&rsquo;s dot product with every stored vector and keeps the top few.
      </p>
      <p>
        That brute-force search is a matrix–vector product, and you know what that means from <em>Matrix times vector, or matrix times matrix?</em> and <em>The roofline model</em>: two FLOPs per number read, so it is completely memory-bound.
        Ten million vectors of 768 numbers in FP16 is 15.4 GB. Every query must stream all of it: about 4.6 ms from an H100&rsquo;s HBM, and closer to 80 ms from a server CPU&rsquo;s DRAM.
      </p>
      <Figure title="Smaller vectors, faster search" caption="Drag the corpus size and try the embedding sizes and storage formats. Notice that the scan time tracks the index size exactly, because brute-force search is memory-bound, and how 1-bit storage shrinks a 15 GB index to about 1 GB.">
        <VectorIndex />
      </Figure>
      <p>Three ideas make retrieval cheaper, and each one maps onto something you have already learned:</p>
      <ul>
        <li><strong>Batch the queries.</strong> Search for many questions at once and the matrix–vector product becomes a matrix–matrix product. With a batch of <Tex>{"B"}</Tex> queries, each stored number is used <Tex>{"B"}</Tex> times, so the arithmetic intensity is about <Tex>{"B"}</Tex> FLOP per byte in FP16, the same story as batched decode. Past a few hundred queries an H100 becomes compute-bound.</li>
        <li><strong>Store fewer bits.</strong> Exactly the logic of <em>Quantization basics</em>: INT8 halves the FP16 index, 1-bit (binary) embeddings shrink it 16×, and <Term tip="Product quantization: split each vector into many short pieces and replace each piece with the index of its nearest entry in a small learned codebook, so a 768-number vector can be stored in about 96 bytes.">product quantization</Term> compresses each vector to tens of bytes. Some models are trained so a vector can be truncated to its first 256 numbers with little loss (Matryoshka embeddings). A coarse search on compressed vectors, followed by re-scoring the best few hundred at full precision, recovers most of the accuracy.</li>
        <li><strong>Do not look at everything.</strong> <em>Approximate nearest neighbour</em> (ANN) indexes read only a small fraction of the vectors. An <strong>IVF</strong> index clusters the vectors, say into 4,096 groups, and scans only the few groups nearest the question (probing 32 groups reads less than 1% of the data). A <strong>graph index</strong> such as HNSW links each vector to its near neighbours and walks the graph toward the question, touching a few thousand vectors instead of millions. GPU libraries (FAISS, NVIDIA cuVS with its CAGRA graph index) build and search these in parallel.</li>
      </ul>
      <Figure title="Search fewer vectors, risk missing one" caption="Notice the trade: IVF and the graph read far fewer vectors than brute force, at the cost of sometimes missing the true nearest neighbour (recall below 100%).">
        <VectorSearch />
      </Figure>
      <p>
        The price of approximation is <strong>recall</strong>: the fraction of the true nearest neighbours the index actually returns. Production systems tune the index (how many clusters to probe, how wide to search the graph) until recall is high enough, usually 90–99%, at the latency they can afford.
      </p>

      <h2>The whole RAG request</h2>
      <p>Now put the pieces in order and follow one question through a RAG system to see where its time goes.</p>
      <ol>
        <li><strong>Embed the question</strong>: one short prefill on a small model, a few milliseconds.</li>
        <li><strong>Search the index</strong>: ANN search returns, say, the 100 most similar chunks in a few milliseconds.</li>
        <li><strong>Rerank</strong>: a <Term tip="A model that reads the question and one candidate document together and outputs a relevance score. More accurate than comparing two separate embeddings, but it needs one forward pass per candidate.">cross-encoder reranker</Term> reads the question together with each of the 100 candidates and scores them. With a 568-million-parameter reranker (such as bge-reranker-v2-m3) and about 300 tokens per pair, that is 30,000 tokens of prefill, about 34 TFLOP, tens of milliseconds even on an H100. Often the costliest retrieval step.</li>
        <li><strong>Generate</strong>: the top 5 chunks (about 2,500 tokens) go into the LLM&rsquo;s prompt, and the LLM prefills them and decodes the answer.</li>
      </ol>
      <Figure title="Searching is quick, reading the results is slow" caption="Notice that the three retrieval steps add tens of milliseconds, while the LLM&rsquo;s prefill of the long retrieved prompt and, above all, its decode take the most time.">
        <RagTimeline />
      </Figure>
      <p>
        Two consequences for the LLM server. First, RAG prompts are long and mostly retrieved text, so prefill cost per request goes up. Second, they are hard to cache: the retrieved chunks change from question to question and appear in a different order, so after the system prompt the prefix match from <em>Prefix and radix caching</em> stops.
        Research systems such as CacheBlend reuse the stored KV of each chunk even when it is not at the start of the prompt, recomputing only a small fraction of tokens to repair the cross-chunk attention. The simpler fix is in the prompt: keep the instructions first and the retrieved chunks after them.
      </p>

      <h2>Same blocks, different bottlenecks</h2>
      <p>Here is the whole chapter, and the chat baseline, in one table.</p>
      <DataTable
        head={["Workload", "Input → output", "Main phase", "Bound by", "KV cache", "Metric that matters"]}
        rows={[
          ["Chat LLM", "text → text", "decode", "memory bandwidth", "grows, kept per request", "TTFT, time per output token"],
          ["Vision-language", "image + text → text", "big prefill (encoder + LLM), then decode", "compute, then memory", "large (image tokens)", "TTFT; tokens per image"],
          ["Speech to text (ASR)", "audio → text", "fixed encoder pass, short decode", "compute (encoder), memory and overhead (decoder)", "small; cross-attention K/V fixed", "real-time factor; streaming delay"],
          ["Text to speech", "text → audio tokens", "decode at a fixed rate", "memory, under a hard deadline", "grows per stream", "time to first audio; never miss a frame"],
          ["Embeddings", "text → one vector", "prefill only", "compute", "none kept", "tokens per second, cost per million tokens"],
          ["Vector search", "vector → top-k ids", "scan or graph walk", "memory bandwidth (batch it to become compute-bound)", "n/a", "latency at a target recall"],
        ]}
      />
      <Picture>
        <p>
          Every workload in this chapter is a mix of two kinds of pass you already know. <strong>Encoders</strong> (vision, audio, embedding, reranking) are big, parallel, compute-bound passes that run once per input, like a prefill.{" "}
          <strong>Decoders</strong> (text or audio tokens) are small, sequential, memory-bound steps. Find the mix, and you know where the time goes and which tricks from Parts C–E will help.
        </p>
      </Picture>
      <Analogy title="One kitchen, different menus">
        <p>
          Return to the kitchen from Part A. Chat orders are like a tasting menu served one small course at a time: the chef keeps walking to the pantry (memory) for each course. An embedding job is a catering order: one huge batch of identical work, all prep, no waiting between courses, so the stove (compute) is the limit.
          A voice order is a dish that must leave the pass every 80 ms without fail. Same kitchen, same chef, but a good manager plans each menu differently.
        </p>
      </Analogy>
      <Callout kind="warn" title="Simplifications">
        The FLOP estimates leave out attention in places, layer norms, the audio front end and network time, and assume 55% of an H100&rsquo;s peak, which small models rarely reach. Encoder sizes and token counts vary a lot between models; image token formulas differ between providers and change over time.
        Use the numbers for orders of magnitude and for the shape of the trade-offs, not as benchmarks.
      </Callout>
      <Quiz
        q="Why does an embedding server benefit far less from W4A16 weight-only quantization than a chat server does?"
        choices={[
          "Embedding models cannot be quantized.",
          "Embedding requests are pure prefill, which is compute-bound; shrinking weights mostly helps memory-bound decode.",
          "Embedding vectors must stay in FP32.",
          "Embedding servers have no weights to read.",
        ]}
        answer={1}
        explain="Recall from Running quantized models fast that 4-bit weights with 16-bit math cut the bytes read per step, which helps when weight reads are the bottleneck (decode). An embedding pass processes thousands of tokens per weight read, so it is limited by arithmetic; lower-precision math (FP8 or INT8 activations) or a smaller model help more."
      />
      <Recap items={[
        <>A vision-language model turns an image into tokens with a ViT encoder (about one token per 28 × 28 pixels in Qwen2-VL and Claude), so images make long, compute-heavy prefills; video multiplies that by time.</>,
        <>Whisper-style ASR runs a fixed, compute-bound encoder pass per 30-second window and a memory-bound decoder; the decoder dominates, which is why large-v3-turbo cut it from 32 layers to 4.</>,
        <>Speech output is decoding against a clock: each stream must produce frames in real time (every 80 ms for a 12.5 Hz codec), and voice agents must stream every stage to stay near human turn-taking gaps.</>,
        <>Embedding models are pure prefill: compute-bound, easy to batch, wasteful only through padding; indexing cost scales with model size times corpus tokens.</>,
        <>Brute-force vector search is a memory-bound scan; batching queries, fewer bits and approximate indexes (IVF, HNSW, CAGRA) trade a little recall for large speedups, and rerankers often cost more than the search.</>,
      ]} />
      <p>
        That completes Part E. You can now follow any request, chat or not, from the queue to the last byte, say where its time goes, and plan the machines that serve it. All of it ran on GPUs.
      </p>
      <p>Next: <em>How a systolic array computes</em>, which opens the part on chips built for AI: if every workload here is made of matrix multiplications, why not build a chip around them?</p>
    </>
  );
}
