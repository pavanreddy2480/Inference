"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Box, Arrow, Label, Tex, DataTable, palette, fmt, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Term,
} from "@/components/kit";
import { Picture3D } from "@/components/kit/picture3d";

/* ----------------------------------------------------------------------------
 * Shared helpers
 * ------------------------------------------------------------------------- */
const HEAD_TONES: Tone[] = ["clay", "blue", "sage", "plum", "ochre", "teal", "clay", "blue"];
const norm = (r: number[]) => { const s = r.reduce((a, b) => a + b, 0); return r.map((v) => v / s); };

/** A heatmap of attention weights with token labels on rows (queries) and columns (keys). */
function Heat({ x, y, m, toks, cell = 40, tone = "clay", hlRow }: {
  x: number; y: number; m: number[][]; toks: string[]; cell?: number; tone?: Tone; hlRow?: number;
}) {
  return (
    <g>
      {toks.map((t, j) => <Label key={"c" + j} x={x + j * cell + cell / 2} y={y - 8} size={11}>{t}</Label>)}
      {toks.map((t, i) => <Label key={"r" + i} x={x - 8} y={y + i * cell + cell / 2 + 4} anchor="end" size={11} tone={hlRow === i ? "ink" : "muted"} bold={hlRow === i}>{t}</Label>)}
      {m.map((row, i) => row.map((v, j) => {
        const masked = j > i;
        return (
          <g key={`${i}-${j}`}>
            <motion.rect x={x + j * cell} y={y + i * cell} width={cell - 3} height={cell - 3} rx={5}
              stroke={hlRow === i ? palette.ink : palette.line} strokeWidth={hlRow === i ? 1.6 : 0.6}
              animate={{ fill: masked ? palette.sunken : palette[tone], fillOpacity: masked ? 1 : 0.06 + 0.9 * v }} transition={{ duration: 0.35 }} />
            {!masked && v >= 0.15 && (
              <text x={x + j * cell + (cell - 3) / 2} y={y + i * cell + cell / 2 + 3} textAnchor="middle" fontSize={11} fill={palette.ink}>{v.toFixed(2).replace(/^0/, "")}</text>
            )}
          </g>
        );
      }))}
    </g>
  );
}

/* ----------------------------------------------------------------------------
 * 1. Three heads, three different jobs.
 * ------------------------------------------------------------------------- */
const SENT = ["The", "small", "cat", "chased", "the", "red", "ball"];
const N = SENT.length;
function pattern(f: (i: number, j: number) => number) {
  return Array.from({ length: N }, (_, i) => norm(Array.from({ length: N }, (_, j) => (j > i ? 0 : f(i, j)))));
}
// Head A: look at the previous word.
const HA = pattern((i, j) => (i === 0 ? 1 : j === i - 1 ? 8 : j === i ? 1 : 0.15));
// Head B: look at the subject of the sentence ("cat").
const HB = pattern((i, j) => (i < 2 ? (j === i ? 3 : 0.5) : j === 2 ? 7 : 0.4));
// Head C: nouns look at the word describing them.
const HC = pattern((i, j) => (i === 2 && j === 1 ? 8 : i === 6 && j === 5 ? 8 : j === i ? 2 : 0.3));
const HAVG = HA.map((r, i) => r.map((v, j) => (v + HB[i][j] + HC[i][j]) / 3));

function ThreeHeads() {
  const [h, setH] = useState<"A" | "B" | "C" | "one">("A");
  const [row, setRow] = useState(6);
  const m = h === "A" ? HA : h === "B" ? HB : h === "C" ? HC : HAVG;
  const tone: Tone = h === "A" ? "clay" : h === "B" ? "blue" : h === "C" ? "sage" : "plum";
  const job = {
    A: "Head 1 · \"what word came just before me?\"",
    B: "Head 2 · \"who is doing the action?\"",
    C: "Head 3 · \"which word describes me?\"",
    one: "One head forced to do all three jobs",
  }[h];
  const r = m[row];
  const top = r.map((v, j) => [v, j] as const).filter(([, j]) => j <= row).sort((a, b) => b[0] - a[0]).slice(0, 3);
  return (
    <div>
      <Choice value={h} onChange={setH} options={[
        { value: "A", label: "Head 1" }, { value: "B", label: "Head 2" }, { value: "C", label: "Head 3" }, { value: "one", label: "Only one head" },
      ]} />
      <Svg w={660} h={350} label="Attention heatmaps for three heads over the sentence 'The small cat chased the red ball'">
        <Label x={190} y={20} size={12} tone="ink" bold>{job}</Label>
        <Heat x={60} y={52} m={m} toks={SENT} cell={38} tone={tone} hlRow={row} />
        <Label x={190} y={344} size={11}>rows: the word asking · columns: the words it looks at</Label>
        <Label x={510} y={52} size={12} tone="ink" bold>&quot;{SENT[row]}&quot; mostly reads:</Label>
        {top.map(([v, j], k) => (
          <g key={`${h}-${row}-${j}`}>
            <motion.rect x={410} y={70 + k * 46} height={30} rx={6} fill={palette[tone]} fillOpacity={0.5}
              initial={{ width: 0 }} animate={{ width: Math.max(4, v * 200) }} transition={{ duration: 0.4, delay: k * 0.08 }} />
            <text x={418} y={90 + k * 46} fontSize={13} fontWeight={600} fill={palette.ink}>{SENT[j]}</text>
            <text x={650} y={90 + k * 46} textAnchor="end" fontSize={12} fontFamily="var(--font-code)" fill={palette.ink}>{(v * 100).toFixed(0)}%</text>
          </g>
        ))}
        {h === "one" && (
          <g>
            <Label x={510} y={228} size={11} tone="plum" bold>Weights are smeared across</Label>
            <Label x={510} y={244} size={11} tone="plum" bold>several words: the output is</Label>
            <Label x={510} y={260} size={11} tone="plum" bold>a muddy blend of all three.</Label>
          </g>
        )}
      </Svg>
      <Slider label="Word asking" value={row} min={0} max={N - 1} onChange={setRow} format={(v) => SENT[v]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Splitting d into h heads.
 * ------------------------------------------------------------------------- */
function SplitHeads() {
  const [h, setH] = useState(4);
  const d = 16, dh = d / h;
  const cell = 30, gap = 10;
  const x0 = (650 - (d * cell + (h - 1) * gap)) / 2;
  const cx = (i: number) => x0 + i * cell + Math.floor(i / dh) * gap;
  return (
    <div>
      <Choice label="Number of heads h" value={h} onChange={setH} options={[1, 2, 4, 8].map((v) => ({ value: v, label: String(v) }))} />
      <Svg w={650} h={220} label="A query vector of 16 numbers cut into h equal slices, one per head">
        <Label x={325} y={24} size={12} tone="ink" bold>One token&apos;s query vector: d = 16 numbers</Label>
        {Array.from({ length: d }).map((_, i) => {
          const head = Math.floor(i / dh);
          return (
            <motion.rect key={i} y={44} width={cell - 3} height={cell - 3} rx={4} stroke={palette.line} strokeWidth={0.8}
              animate={{ x: cx(i), fill: palette[HEAD_TONES[head]], fillOpacity: 0.55 }} transition={{ duration: 0.45 }} />
          );
        })}
        {Array.from({ length: h }).map((_, k) => {
          const a = cx(k * dh), b = cx(k * dh + dh - 1) + cell - 3;
          return (
            <motion.g key={`${h}-${k}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}>
              <path d={`M ${a.toFixed(1)} 82 V 90 H ${b.toFixed(1)} V 82`} fill="none" stroke={palette[HEAD_TONES[k]]} strokeWidth={1.5} />
              {(h <= 4 || k % 2 === 0) && <Label x={(a + b) / 2} y={108} size={11} tone={HEAD_TONES[k]} bold>{h === 1 ? "the only head" : h >= 8 ? `h${k + 1}` : `head ${k + 1}`}</Label>}
            </motion.g>
          );
        })}
        <Label x={325} y={146} size={13} tone="ink">{h} head{h > 1 ? "s" : ""} × {dh} numbers each = {d} numbers</Label>
        <Label x={325} y={172} size={12}>Each head compares only its own slice: dot products of length {dh}.</Label>
        <Label x={325} y={194} size={12}>Total multiplies per query–key pair: {h} × {dh} = {d}. The same work, cut into {h} independent pieces.</Label>
      </Svg>
      <Stats items={[["Llama 3 8B: d", "4,096"], ["heads h", "32"], ["head size d/h", "128"], ["32 × 128", "= 4,096 ✓"]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Full multi-head attention, step by step.
 * ------------------------------------------------------------------------- */
const H4: Tone[] = ["clay", "blue", "sage", "plum"];
const miniPat = (k: number) => Array.from({ length: 4 }, (_, i) => norm(Array.from({ length: 4 }, (_, j) => (j > i ? 0 : 1 + ((i * 3 + j * 5 + k * 7) % 5) * (k === 0 && j === i - 1 ? 3 : 1)))));

function Slices({ x, y, w, h, label, split, on, tone = "ink" }: { x: number; y: number; w: number; h: number; label: string; split: boolean; on: boolean; tone?: Tone }) {
  return (
    <motion.g animate={{ opacity: on ? 1 : 0.25 }} transition={{ duration: 0.3 }}>
      {H4.map((t, k) => (
        <motion.rect key={k} y={y} height={h} rx={3} stroke={palette.line} strokeWidth={0.8}
          animate={{ x: x + k * (w / 4) + (split ? k * 4 - 6 : 0), width: w / 4 - (split ? 1 : 0), fill: split ? palette[t] : palette[tone], fillOpacity: split ? 0.5 : 0.14 }}
          transition={{ duration: 0.45 }} />
      ))}
      <Label x={x + w / 2} y={y + h + 15} size={12} tone="ink" bold>{label}</Label>
    </motion.g>
  );
}

function MHAPipeline() {
  const steps = [
    { title: "Start: one vector per token", text: <>The input <Tex>{"X"}</Tex> has one row per token (here 4 tokens) and <Tex>{"d"}</Tex> columns. This is exactly what single-head attention started from.</> },
    { title: "Project into Q, K and V (as before)", text: <>Three weight matrices turn <Tex>{"X"}</Tex> into <Tex>{"Q"}</Tex>, <Tex>{"K"}</Tex> and <Tex>{"V"}</Tex>, each still <Tex>{"n \\times d"}</Tex>. Nothing new yet: these are three ordinary matrix multiplies.</> },
    { title: "Cut each of them into h slices", text: <>No new arithmetic: we simply <em>reinterpret</em> the columns. Columns 1–128 belong to head 1, 129–256 to head 2, and so on. Here, 4 heads in 4 colours. (RoPE now rotates each head&apos;s Q and K slice, as in the position chapter.)</> },
    { title: "Each head runs attention on its own slice", text: <>Head 1 uses only the clay columns of Q, K and V; head 2 only the blue ones. Each computes its own <Tex>{"n\\times n"}</Tex> score grid, its own softmax and its own weighted mix of values. The heads never talk to each other here, so all of them run at the same time.</> },
    { title: "Concatenate the head outputs", text: <>Each head produces an <Tex>{"n \\times d/h"}</Tex> result. Lay them side by side again and you are back to <Tex>{"n \\times d"}</Tex>. But each slice was made in isolation: head 1&apos;s findings sit in columns 1–128 and nowhere else.</> },
    { title: "Mix with the output projection W_O", text: <>One last <Tex>{"d\\times d"}</Tex> matrix, <Tex>{"W_O"}</Tex>, lets every output number combine findings from all heads. The result has the same shape as the input, ready to be added back to the token&apos;s vector (next chapter).</> },
  ];
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={680} h={270} label="Multi-head attention: project, split into heads, attend per head, concatenate, output projection">
        <Box x={8} y={105} w={62} h={60} label="X" sub="n × d" tone="teal" fill />
        <Arrow x1={72} y1={135} x2={98} y2={135} active={s >= 1} />
        <Slices x={104} y={30} w={96} h={46} label="Q" split={s >= 2} on={s >= 1} tone="clay" />
        <Slices x={104} y={112} w={96} h={46} label="K" split={s >= 2} on={s >= 1} tone="blue" />
        <Slices x={104} y={194} w={96} h={46} label="V" split={s >= 2} on={s >= 1} tone="sage" />
        {s >= 1 && s <= 1 && <Label x={152} y={262} size={11}>Q = X·W_Q, K = X·W_K, V = X·W_V</Label>}
        {H4.map((t, k) => {
          const y = 22 + k * 60;
          const m = miniPat(k);
          return (
            <motion.g key={k} animate={{ opacity: s >= 3 ? 1 : 0.15 }} transition={{ duration: 0.4, delay: s === 3 ? k * 0.12 : 0 }}>
              {m.map((row, i) => row.map((v, j) => (
                <rect key={`${i}${j}`} x={262 + j * 12} y={y + i * 12} width={11} height={11} rx={2}
                  fill={j > i ? palette.sunken : palette[t]} fillOpacity={j > i ? 1 : 0.1 + 0.85 * v} stroke={palette.line} strokeWidth={0.5} />
              )))}
              <Label x={318} y={y + 28} anchor="start" size={11} tone={t} bold>head {k + 1}</Label>
              <line x1={212} y1={y + 24} x2={256} y2={y + 24} stroke={palette[t]} strokeWidth={1.4} strokeDasharray="3 3" opacity={s >= 3 ? 0.8 : 0} />
            </motion.g>
          );
        })}
        <Arrow x1={372} y1={135} x2={404} y2={135} active={s >= 4} />
        <Slices x={410} y={110} w={96} h={50} label="concat: n × d" split={s === 4} on={s >= 4} tone="ink" />
        <Arrow x1={510} y1={135} x2={536} y2={135} active={s >= 5} />
        <Box x={540} y={110} w={56} h={50} label="W_O" sub="d × d" tone="ochre" fill active={s >= 5} size={12} />
        <Arrow x1={598} y1={135} x2={616} y2={135} active={s >= 5} />
        <motion.rect x={620} y={110} width={52} height={50} rx={6} stroke={palette.ink} strokeWidth={1}
          animate={{ fill: s >= 5 ? palette.teal : palette.sunken, fillOpacity: s >= 5 ? 0.35 : 1, opacity: s >= 5 ? 1 : 0.25 }} />
        <Label x={646} y={180} size={11} tone="ink" bold>out: n × d</Label>
      </Svg>
    )} />
  );
}

/* ----------------------------------------------------------------------------
 * 4. The four weight matrices of Llama 3 8B, drawn to scale.
 * ------------------------------------------------------------------------- */
function WeightMatrices() {
  const [kv, setKv] = useState<32 | 8>(8);
  const d = 4096, dh = 128;
  const mats = [
    { n: "W_Q", cols: 32 * dh, tone: "clay" as Tone, what: "token → 32 queries" },
    { n: "W_K", cols: kv * dh, tone: "blue" as Tone, what: `token → ${kv} keys` },
    { n: "W_V", cols: kv * dh, tone: "sage" as Tone, what: `token → ${kv} values` },
    { n: "W_O", cols: 32 * dh, tone: "ochre" as Tone, what: "32 head outputs → token" },
  ];
  const S = 130 / 4096; // pixels per row/col
  const per = mats.reduce((a, m) => a + d * m.cols, 0);
  let xx = 20;
  return (
    <div>
      <Choice label="Key/value heads" value={kv} onChange={setKv} options={[
        { value: 32, label: "32 (classic multi-head)" }, { value: 8, label: "8 (what Llama 3 8B ships)" },
      ]} />
      <Svg w={660} h={230} label="The four attention weight matrices of one Llama 3 8B layer, drawn to scale">
        {mats.map((m) => {
          const w = m.cols * S, x = xx;
          xx += Math.max(w, 110) + 40;
          return (
            <g key={m.n}>
              <motion.rect x={x} y={40} height={d * S} rx={4} fill={palette[m.tone]} fillOpacity={0.3} stroke={palette[m.tone]} strokeWidth={1.5}
                animate={{ width: w }} transition={{ duration: 0.5 }} />
              <Label x={x} y={30} anchor="start" size={13} tone="ink" bold>{m.n}</Label>
              <Label x={x} y={190} anchor="start" size={11} tone="ink">{d.toLocaleString("en-US")} × {m.cols.toLocaleString("en-US")}</Label>
              <Label x={x} y={206} anchor="start" size={11}>{fmt(d * m.cols)} numbers</Label>
              <Label x={x} y={222} anchor="start" size={11}>{m.what}</Label>
            </g>
          );
        })}
      </Svg>
      <Stats items={[["Attention weights per layer", fmt(per)], ["× 32 layers", fmt(per * 32)], ["Bytes per layer (BF16)", fmt(per * 2, "B")], ["All layers (BF16)", fmt(per * 64, "B")]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. The shapes the GPU actually sees.
 * ------------------------------------------------------------------------- */
function GpuShapes() {
  const [phase, setPhase] = useState<"prefill" | "decode">("prefill");
  const [B, setB] = useState(4);
  const [T, setT] = useState(1024);
  const d = 4096, hq = 32, hkv = 8, dh = 128;
  const q = phase === "prefill" ? T : 1; // new tokens per sequence this step
  const S = T; // keys each new token can see (context)
  const M = B * q;
  const n = (v: number) => String(v);
  const ops: { name: string; a: string; b: string; out: string; fl: number; kind: "proj" | "attn" }[] = [
    { name: "Q projection", a: `[${n(M)}, 4096]`, b: "[4096, 4096]", out: `[${n(M)}, 4096]`, fl: 2 * M * d * hq * dh, kind: "proj" },
    { name: "K projection", a: `[${n(M)}, 4096]`, b: "[4096, 1024]", out: `[${n(M)}, 1024]`, fl: 2 * M * d * hkv * dh, kind: "proj" },
    { name: "V projection", a: `[${n(M)}, 4096]`, b: "[4096, 1024]", out: `[${n(M)}, 1024]`, fl: 2 * M * d * hkv * dh, kind: "proj" },
    { name: "Scores Q·Kᵀ", a: `[${B}, 32, ${n(q)}, 128]`, b: `[${B}, 32, 128, ${n(S)}]`, out: `[${B}, 32, ${n(q)}, ${n(S)}]`, fl: 2 * B * hq * q * S * dh, kind: "attn" },
    { name: "Weights · V", a: `[${B}, 32, ${n(q)}, ${n(S)}]`, b: `[${B}, 32, ${n(S)}, 128]`, out: `[${B}, 32, ${n(q)}, 128]`, fl: 2 * B * hq * q * S * dh, kind: "attn" },
    { name: "Output projection", a: `[${n(M)}, 4096]`, b: "[4096, 4096]", out: `[${n(M)}, 4096]`, fl: 2 * M * d * d, kind: "proj" },
  ];
  const tot = ops.reduce((a, o) => a + o.fl, 0);
  const att = ops.filter((o) => o.kind === "attn").reduce((a, o) => a + o.fl, 0);
  return (
    <div>
      <div className="space-y-2">
        <Choice value={phase} onChange={setPhase} options={[{ value: "prefill", label: "Prefill (read the prompt)" }, { value: "decode", label: "Decode (one new token)" }]} />
        <Slider label="Batch: sequences" value={B} min={1} max={64} onChange={setB} />
        <Slider label={phase === "prefill" ? "Prompt length" : "Context so far"} value={T} min={128} max={8192} step={128} onChange={setT} format={(v) => `${v} tok`} />
      </div>
      <DataTable head={["Step", "Left matrix", "Right matrix", "Result", "FLOPs"]} rows={ops.map((o) => [
        <span key="n" style={{ color: o.kind === "attn" ? palette.ochre : palette.clay }} className="font-semibold">{o.name}</span>,
        <code key="a" className="text-xs">{o.a}</code>, <code key="b" className="text-xs">{o.b}</code>, <code key="o" className="text-xs">{o.out}</code>, fmt(o.fl),
      ])} />
      <Stats items={[["Rows in each projection (M)", n(M)], ["FLOPs, one layer", fmt(tot)], ["… of which attention scores", `${((100 * att) / tot).toFixed(0)}%`], ["× 32 layers", fmt(tot * 32)]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Projections vs attention scores: FLOPs per token per layer.
 * ------------------------------------------------------------------------- */
function FlopCrossover() {
  const [S, setS] = useState(2048);
  const proj = 2 * (2 * 4096 * 4096 + 2 * 4096 * 1024); // 83.9M
  const att = (s: number) => 4 * 4096 * s;
  const W = 640, H = 260, L = 60, R = 620, T0 = 30, Bt = 210, maxS = 16384, maxF = att(maxS);
  const X = (s: number) => L + (s / maxS) * (R - L), Y = (f: number) => Bt - (f / maxF) * (Bt - T0);
  const cross = proj / (4 * 4096);
  return (
    <div>
      <Svg w={W} h={H} label="FLOPs per token for one layer: flat projection cost versus attention score cost growing with context">
        <line x1={L} y1={Bt} x2={R} y2={Bt} stroke={palette.line} />
        <line x1={L} y1={T0} x2={L} y2={Bt} stroke={palette.line} />
        {[0, 4096, 8192, 12288, 16384].map((s) => <Label key={s} x={X(s)} y={Bt + 18} size={11}>{s === 0 ? "0" : `${s / 1024}K`}</Label>)}
        <Label x={(L + R) / 2} y={Bt + 38} size={11}>tokens of context the new token looks at</Label>
        {[0, 100e6, 200e6].map((f) => <Label key={f} x={L - 8} y={Y(f) + 4} anchor="end" size={11}>{f === 0 ? "0" : fmt(f)}</Label>)}
        <line x1={X(0)} y1={Y(proj)} x2={X(maxS)} y2={Y(proj)} stroke={palette.clay} strokeWidth={2.5} />
        <Label x={R} y={Y(proj) - 8} anchor="end" size={12} tone="clay" bold>projections W_Q, W_K, W_V, W_O: {fmt(proj)}</Label>
        <line x1={X(0)} y1={Y(0)} x2={X(maxS)} y2={Y(att(maxS))} stroke={palette.ochre} strokeWidth={2.5} />
        <Label x={X(11000)} y={Y(att(11000)) - 10} anchor="end" size={12} tone="ochre" bold>scores + mixing: 4·d·S</Label>
        <line x1={X(cross)} y1={Bt} x2={X(cross)} y2={Y(proj)} stroke={palette.muted} strokeDasharray="4 4" />
        <Label x={X(cross) + 6} y={Bt - 8} anchor="start" size={11}>equal at about {Math.round(cross).toLocaleString("en-US")} tokens</Label>
        <motion.line x1={X(S)} x2={X(S)} y1={T0} y2={Bt} stroke={palette.ink} strokeWidth={1} animate={{ x1: X(S), x2: X(S) }} />
        <circle cx={X(S)} cy={Y(att(S))} r={5} fill={palette.ochre} />
        <circle cx={X(S)} cy={Y(proj)} r={5} fill={palette.clay} />
      </Svg>
      <Slider label="Context length S" value={S} min={0} max={16384} step={256} onChange={setS} format={(v) => `${v} tok`} />
      <Stats items={[["Projections", fmt(proj)], ["Attention scores + mix", fmt(att(S))], ["Attention share", `${((100 * att(S)) / (att(S) + proj)).toFixed(0)}%`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 7. K and V per head become the KV cache.
 * ------------------------------------------------------------------------- */
const GEN = ["Once", "upon", "a", "time", "there", "lived", "a", "fox"];
function KVPreview() {
  const [n, setN] = useState(1);
  const cell = 20;
  const grid = (x0: number, label: string, tone: Tone) => (
    <g>
      <Label x={x0 + 4 * cell} y={36} size={12} tone="ink" bold>{label}</Label>
      {Array.from({ length: 8 }).map((_, k) => <Label key={k} x={x0 + k * cell + cell / 2} y={54} size={11}>{k + 1}</Label>)}
      {Array.from({ length: n }).map((_, t) => (
        <motion.g key={t} initial={{ opacity: 0, x: -40 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4 }}>
          {Array.from({ length: 8 }).map((_, k) => (
            <rect key={k} x={x0 + k * cell} y={62 + t * 22} width={cell - 3} height={18} rx={3}
              fill={palette[tone]} fillOpacity={t === n - 1 ? 0.7 : 0.3} stroke={palette.line} strokeWidth={0.6} />
          ))}
        </motion.g>
      ))}
    </g>
  );
  return (
    <div>
      <Svg w={600} h={250} label="Keys and values for each generated token are appended to a growing cache, one block per key/value head">
        {Array.from({ length: n }).map((_, t) => (
          <Label key={t} x={110} y={76 + t * 22} anchor="end" size={11} tone={t === n - 1 ? "ink" : "muted"} bold={t === n - 1}>{GEN[t]}</Label>
        ))}
        {grid(130, "K cache (8 KV heads)", "blue")}
        {grid(330, "V cache (8 KV heads)", "sage")}
        <motion.g key={n} initial={{ opacity: 1 }} animate={{ opacity: 0.25 }} transition={{ duration: 1.6 }}>
          <rect x={520} y={62 + (n - 1) * 22} width={60} height={18} rx={3} fill={palette.clay} fillOpacity={0.6} />
          <Label x={550} y={75 + (n - 1) * 22} size={11} tone="ink">Q: used</Label>
        </motion.g>
        <Label x={550} y={36} size={12} tone="ink" bold>this token&apos;s Q</Label>
        <Label x={550} y={54} size={11}>(then thrown away)</Label>
        <Label x={300} y={245} size={11}>head columns 1–8 · one row per token generated so far</Label>
      </Svg>
      <div className="mt-2 flex gap-2">
        <button disabled={n >= GEN.length} onClick={() => setN(n + 1)} className="min-h-9 cursor-pointer rounded-full bg-sunken px-4 py-1.5 font-sans text-[0.92rem] font-medium text-ink transition hover:bg-hover disabled:opacity-40">+ Generate next token</button>
        <button onClick={() => setN(1)} className="min-h-9 cursor-pointer rounded-full bg-sunken px-4 py-1.5 font-sans text-[0.92rem] font-medium text-ink transition hover:bg-hover">↺ Reset</button>
      </div>
      <Stats items={[["Numbers kept per token, per layer", "2 × 8 × 128 = 2,048"], ["Bytes per token, all 32 layers (BF16)", "128 KiB"], [`Cache after ${n} token${n > 1 ? "s" : ""}`, `${n * 128} KiB`], ["After 8,192 tokens", "1 GiB"]]} />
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
        In the last chapter, every word asked one question (its query), compared it with every other word&apos;s key, and pulled in a
        weighted blend of their values. That works. But it leaves a problem hiding in plain sight: each word gets to ask <em>only one
        question</em>, and gets back <em>one</em> blend. This chapter shows why that is not enough, how real models fix it by running many
        small attentions side by side, and what that looks like as matrix shapes on a GPU.
      </p>

      <h2>One question per word is not enough</h2>
      <p>
        Take the sentence <em>&quot;The small cat chased the red ball.&quot;</em> To understand the word <strong>ball</strong>, the model wants
        to know several different things at the same time:
      </p>

      <Picture3D scene="heads" title="Four heads, four ways to look" caption="Each row is a word that looks, and each column is a word it can look at. Taller means more attention. The patterns are simplified." />
      <ul>
        <li>Which word came just before it? (<em>red</em>: useful for grammar. To answer this one the model must also know where each word sits, which the next chapter adds.)</li>
        <li>What is it describing or being described by? (<em>red</em> again, as a property of the ball.)</li>
        <li>Who is doing the action in this sentence? (<em>cat</em>: the ball is what the cat chased.)</li>
      </ul>
      <p>
        One attention pattern is a single set of percentages that must add up to 100%. If &quot;ball&quot; spends 50% on <em>red</em> and 50% on <em>cat</em>,
        it gets back the <em>average</em> of their two value vectors. The two pieces of information are blended into one, and later layers
        cannot easily pull them apart again.
      </p>
      <p>
        The fix is simple: let each word ask <strong>several questions at once</strong>, each with its own attention pattern. Each of these is called
        an <strong>attention head</strong>. Below are three toy heads, each specialised in one job. (Their patterns are made up for illustration, but
        researchers really do find heads like a &quot;previous-word head&quot; in trained models.)
      </p>
      <Figure title="Several heads can each do one job" caption="Switch between heads and slide the asking word. Each head has a crisp pattern for its own job. Then pick “Only one head”: the same word must spread its attention over all three targets, and the result is a smear.">
        <ThreeHeads />
      </Figure>
      <Analogy title="Think of it like a research team">
        <p>
          You hand a document to a team of readers. One only tracks who did what; one only tracks descriptions; one only checks which word came
          before. Each writes a short note. Then an editor reads all the notes together and writes one combined summary. The readers are the
          heads; the editor is the output projection you will meet below. Where it breaks: nobody <em>assigns</em> the jobs. Training finds them,
          and many real heads do jobs that are hard to name.
        </p>
      </Analogy>

      <h2>Many heads, but not more work: split the vector</h2>
      <p>
        If one head costs a certain amount, do 32 heads cost 32 times as much? No, and this is the neat trick. Instead of giving each head a full-size
        query, we <strong>cut</strong> the vector into <Tex>{"h"}</Tex> equal slices. With model width <Tex>{"d"}</Tex> and <Tex>{"h"}</Tex> heads, each head works
        with slices of size
      </p>
      <Tex block>{"d_{head} = \\frac{d}{h}"}</Tex>
      <p>
        Head 1 compares only the first slice of the query with the first slice of each key; head 2 the second slice; and so on. Each head&apos;s dot
        products are shorter, so the total number of multiplies stays the same. You get many small, independent questions for the price of one big one.
      </p>
      <Figure title="Cut the vector into groups" caption="Change the number of heads. The 16 numbers never change; only how they are grouped. Notice the total work per query–key pair stays at 16 multiplies.">
        <SplitHeads />
      </Figure>
      <p>
        Real numbers: Llama 3 8B has <Tex>{"d = 4096"}</Tex> and <Tex>{"h = 32"}</Tex> query heads, so each head works with 128 numbers. Llama 3 70B has{" "}
        <Tex>{"d = 8192"}</Tex> and 64 heads, again 128 per head. A head size of 128 is a very common choice.
      </p>

      <h2>The whole recipe, step by step</h2>
      <p>
        Now put it together. Almost everything is the single-head recipe you already know; the only new parts are the &quot;cut into slices&quot; step
        (which is free) and one extra matrix at the end.
      </p>
      <Figure title="Split, work apart, join" caption="Step through multi-head attention with 4 heads. Watch Q, K and V get cut into coloured slices, each head work alone, and W_O mix the results back together.">
        <MHAPipeline />
      </Figure>
      <p>Written as math, for each head <Tex>{"i"}</Tex>:</p>
      <Tex block>{"\\text{head}_i = \\operatorname{softmax}\\!\\left(\\frac{Q_i K_i^{\\top}}{\\sqrt{d_{head}}} + \\text{mask}\\right) V_i \\qquad \\text{out} = \\bigl[\\text{head}_1, \\dots, \\text{head}_h\\bigr]\\, W_O"}</Tex>
      <p>
        Why is <Tex>{"W_O"}</Tex> needed at all? After concatenation, head 3&apos;s finding lives only in head 3&apos;s columns. The rest of the network
        wants each output number to be able to use <em>any</em> head&apos;s finding: &quot;the subject is <em>cat</em>&quot; combined with &quot;the describing word
        is <em>red</em>&quot;. <Tex>{"W_O"}</Tex> is a full <Tex>{"d \\times d"}</Tex> matrix, so every output number reads every head. It is the editor reading all the notes.
      </p>
      <Picture>
        <p>
          Multi-head attention is a fan-out and a fan-in. Fan out: one token vector becomes <Tex>{"h"}</Tex> small queries, each searching the
          sentence in its own way. Fan in: the <Tex>{"h"}</Tex> small answers are laid side by side and mixed back into one vector of the original size.
        </p>
      </Picture>

      <h2>Where the weights are: four matrices</h2>
      <p>
        All of attention&apos;s learned numbers live in four matrices per layer: <Tex>{"W_Q"}</Tex>, <Tex>{"W_K"}</Tex>, <Tex>{"W_V"}</Tex> and <Tex>{"W_O"}</Tex>.
        (The softmax and the slicing have no weights.) In classic multi-head attention, all four are <Tex>{"d \\times d"}</Tex>.
      </p>
      <p>
        Llama 3 8B makes one change you should know about now: it has 32 query heads but only <strong>8 key/value heads</strong>. Each group of 4 query
        heads shares one key head and one value head. This is called <Term tip="Grouped-query attention: several query heads share one key/value head. Covered in the 'MHA, MQA and GQA' chapter.">grouped-query attention</Term> (GQA),
        and it shrinks <Tex>{"W_K"}</Tex> and <Tex>{"W_V"}</Tex> to <Tex>{"4096 \\times 1024"}</Tex>. The reason it exists is the KV cache, as the next section shows; the details get their own chapter in Part D.
      </p>
      <Figure title="Four matrices, and two can shrink" caption="The four attention matrices of one Llama 3 8B layer, drawn to the same scale. Toggle to classic multi-head attention and watch W_K and W_V grow fourfold.">
        <WeightMatrices />
      </Figure>
      <DataTable head={["Matrix", "Shape (Llama 3 8B)", "Numbers", "Job"]} rows={[
        [<Tex key="q">{"W_Q"}</Tex>, "4096 × 4096", "16.8M", "make 32 queries of 128"],
        [<Tex key="k">{"W_K"}</Tex>, "4096 × 1024", "4.2M", "make 8 keys of 128"],
        [<Tex key="v">{"W_V"}</Tex>, "4096 × 1024", "4.2M", "make 8 values of 128"],
        [<Tex key="o">{"W_O"}</Tex>, "4096 × 4096", "16.8M", "mix 32 head outputs into one vector"],
        ["Total per layer", "", "41.9M", "× 32 layers ≈ 1.34B"],
      ]} />

      <h2>Why share K and V? Because they get remembered</h2>
      <p>
        Think of the model writing its answer one token at a time, the phase called <strong>decode</strong>. When a new token arrives, it needs the keys and values of <em>every earlier token</em>, for every key/value head, in every
        layer. As you saw in the last chapter, those earlier keys and values never change, so the model <strong>stores</strong> them. A token&apos;s query, on the other hand, is only used once, for its own row of scores.
      </p>
      <Figure title="Every token leaves a row behind" caption="Press “Generate next token” a few times. Each new token adds one row of keys and one row of values (8 heads each); its query is used and discarded. That growing store is the KV cache.">
        <KVPreview />
      </Figure>
      <p>
        For Llama 3 8B that is <Tex>{"2 \\times 8 \\times 128"}</Tex> numbers per token per layer: at 2 bytes each over 32 layers, 128 KiB for every token of
        context. With classic 32 key/value heads it would be four times more, which is exactly why GQA exists. The KV cache gets a full chapter of its own.
      </p>

      <h2>What the GPU actually sees</h2>
      <p>
        A GPU does not run &quot;heads&quot;. It runs matrix multiplications, and the cutting into heads is just a change of shape. Two kinds of matmul appear:
      </p>
      <ul>
        <li>
          <strong>Projections</strong> (<Tex>{"W_Q, W_K, W_V, W_O"}</Tex>): every token in the batch is stacked into one tall matrix with{" "}
          <Tex>{"M"}</Tex> rows, then multiplied by a weight matrix. These are big, ordinary GEMMs (matrix times matrix, from <em>Matrix times vector, or matrix times matrix?</em>).
        </li>
        <li>
          <strong>Attention itself</strong> (<Tex>{"QK^\\top"}</Tex> and weights × <Tex>{"V"}</Tex>): a <em>batched</em> matmul. For every sequence
          and every head there is one small, independent matrix multiply, so the GPU runs a stack of <Tex>{"B \\times 32"}</Tex> of them at once.
          With GQA, the 4 query heads in a group read the same K and V.
        </li>
      </ul>
      <p>
        The phase matters a lot. In <strong>prefill</strong> the whole prompt arrives together, so <Tex>{"M = B \\times T"}</Tex> can be thousands of rows:
        fat matrices, lots of arithmetic per byte of weight. In <strong>decode</strong> each sequence adds just one token, so <Tex>{"M = B"}</Tex> and the
        projections become thin. This shape difference is the seed of the &quot;decode is memory-bound&quot; story in the next lesson.
      </p>
      <Figure title="Decode shrinks the job to one row" caption="Pick a phase and move the sliders. Watch the projection row count M collapse from B × T in prefill to just B in decode, while the attention matmuls keep growing with the context.">
        <GpuShapes />
      </Figure>
      <Callout kind="warn">
        In prefill the causal mask means token <Tex>{"t"}</Tex> only needs the first <Tex>{"t"}</Tex> keys, so a smart kernel does about half the attention
        work shown in the table. The table counts the full square to keep the shapes simple.
      </Callout>

      <h2>Counting FLOPs: projections vs attention scores</h2>
      <p>
        Let us count the work for <strong>one new token</strong> in one layer, using the rule from the FLOP-counting chapter: a multiply-add is 2 FLOPs.
      </p>
      <ul>
        <li>
          <strong>Projections:</strong> each weight is used once, so 2 FLOPs per weight: <Tex>{"2 \\times 41.9\\text{M} \\approx 84"}</Tex> MFLOP.
          This does <em>not</em> depend on how long the context is.
        </li>
        <li>
          <strong>Attention scores and mixing:</strong> the token&apos;s query (32 heads × 128) is dotted with <Tex>{"S"}</Tex> keys, then <Tex>{"S"}</Tex> values
          are mixed. That is <Tex>{"2 \\cdot d \\cdot S"}</Tex> for each, so <Tex>{"4 \\cdot d \\cdot S"}</Tex> in total. This <em>grows</em> with every
          token of context.
        </li>
      </ul>
      <Tex block>{"\\underbrace{2 \\times 41.9\\text{M}}_{\\text{projections}} \\;=\\; \\underbrace{4 \\times 4096 \\times S}_{\\text{attention}} \\quad\\Longrightarrow\\quad S \\approx 5{,}120 \\text{ tokens}"}</Tex>
      <Figure title="Long texts make attention the larger cost" caption="Slide the context length. Below about 5K tokens the weight matrices dominate this layer's attention work; beyond it, comparing against all past tokens takes over.">
        <FlopCrossover />
      </Figure>
      <p>
        Keep this in proportion: the projections are only part of the layer. The other part, the MLP (two chapters from now), is about four times bigger again, so
        for the whole layer the crossover happens at a much longer context. We will do that full count in <em>Parameter and FLOP budget</em>.
      </p>

      <Quiz
        q="A model has d = 4096 and 32 heads. Someone proposes 64 heads instead, keeping d the same. Roughly what happens to the FLOPs of the attention scores?"
        choices={["They double: twice as many heads", "They stay about the same: each head's slice halves to 64", "They halve", "They grow 4× because of the n × n grids"]}
        answer={1}
        explain="Heads split d; they do not add to it. 64 heads × 64 numbers = 4096, the same multiplies per query–key pair. You get more, smaller patterns for the same arithmetic (though there are now twice as many n × n weight grids to store and softmax)."
      />

      <Quiz
        q="During decode, which of these does the model keep from earlier tokens?"
        choices={["Their queries", "Their keys and values", "Their attention weights", "Their output after W_O"]}
        answer={1}
        explain="Future tokens need to compare against old keys and mix old values. Old queries are never used again: each query only scores its own row."
      />

      <Recap items={[
        <>One attention pattern blends everything a word looks at into one average. <strong>Multiple heads</strong> let each word ask several separate questions at once.</>,
        <>Heads <strong>split</strong> the vector: <Tex>{"d_{head} = d / h"}</Tex> (Llama 3 8B: 4096 = 32 × 128). More heads does not mean more arithmetic.</>,
        <>Recipe: project to Q, K, V → cut into heads → attend per head in parallel → concatenate → mix with <Tex>{"W_O"}</Tex>.</>,
        <>Four weight matrices per layer. Llama 3 8B: <Tex>{"W_Q, W_O"}</Tex> are 4096 × 4096, <Tex>{"W_K, W_V"}</Tex> 4096 × 1024 (8 KV heads, GQA): 41.9M numbers per layer.</>,
        <>On a GPU: projections are big GEMMs with <Tex>{"M = B \\times T"}</Tex> rows (prefill) or <Tex>{"M = B"}</Tex> (decode); attention is a batched matmul over sequences × heads.</>,
        <>Per token per layer: projections cost a fixed ~84 MFLOP; scores cost <Tex>{"4dS"}</Tex>, growing with context (equal near 5K tokens for Llama 3 8B).</>,
        <>Keys and values of past tokens are stored and reused: the <strong>KV cache</strong>, 128 KiB per token for Llama 3 8B.</>,
      ]} />
      <p>Next: <em>Position: telling the model where each word is</em>, because every head you just built compares words without knowing their order.</p>
    </>
  );
}
