"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Label, Tex, Code, DataTable, palette, type Tone,
  Picture, Recap, Quiz, Stats, Choice, Term,
} from "@/components/kit";

/* Llama 3 8B: 32 layers, 8 KV heads, head dim 128 → 2·32·8·128 = 65,536 numbers per token, 128 KiB in BF16. */
const KV_ELEMS = 2 * 32 * 8 * 128;
const KV_BYTES_BF16 = KV_ELEMS * 2; // 131,072 B
const W_GB = 16.06; // 8.03B params × 2 bytes
const HBM = 80; // GB, H100 SXM
const BW = 3.35e12; // B/s
const ms = (s: number) => `${(s * 1e3).toFixed(1)} ms`;

/* ----------------------------------------------------------------------------
 * 1. The KV cache outgrows the weights.
 * ------------------------------------------------------------------------- */
function KvGrowth() {
  const [ctx, setCtx] = useState(8);
  const [users, setUsers] = useState(16);
  const kvGB = (users * ctx * 1024 * KV_BYTES_BF16) / 1e9;
  const total = W_GB + kvGB;
  const scaleMax = Math.max(100, total * 1.05);
  const X0 = 40, WID = 570;
  const px = (gb: number) => +((gb / scaleMax) * WID).toFixed(1);
  const capX = X0 + px(HBM);
  const tstep = scaleMax <= 120 ? 20 : scaleMax <= 300 ? 50 : scaleMax <= 600 ? 100 : 200;
  const ticks = Array.from({ length: Math.floor(scaleMax / tstep) + 1 }, (_, i) => i * tstep);
  return (
    <div>
      <Svg w={640} h={170} label="Stacked bar: Llama 3 8B weights plus the KV cache for all requests, against the 80 GB of one H100">
        <Label x={X0} y={26} anchor="start" size={12} tone="ink" bold>Bytes in HBM = bytes read every decode step</Label>
        <motion.rect x={X0} y={44} height={44} rx={6} fill={palette.blue} fillOpacity={0.5} initial={false} animate={{ width: px(W_GB) }} />
        <motion.rect y={44} height={44} rx={6} fill={palette.clay} fillOpacity={0.55} initial={false}
          animate={{ x: X0 + px(W_GB) + 2, width: +Math.max(1, px(kvGB) - 2).toFixed(1) }} transition={{ duration: 0.3 }} />
        {px(W_GB) > 70 && <Label x={X0 + px(W_GB) / 2} y={71} size={12} tone="ink" bold>weights 16 GB</Label>}
        {px(kvGB) > 90 && <Label x={X0 + px(W_GB) + px(kvGB) / 2} y={71} size={12} tone="ink" bold>KV cache {kvGB.toFixed(0)} GB</Label>}
        <line x1={capX} x2={capX} y1={36} y2={100} stroke={palette.plum} strokeWidth={2} strokeDasharray="5 4" />
        <Label x={capX} y={114} size={11} tone="plum">80 GB (one H100)</Label>
        <line x1={X0} x2={X0 + WID} y1={134} y2={134} stroke={palette.line} />
        {ticks.map((t) => (
          <g key={t}>
            <line x1={X0 + px(t)} x2={X0 + px(t)} y1={134} y2={139} stroke={palette.line} />
            <Label x={X0 + px(t)} y={154} size={11}>{t} GB</Label>
          </g>
        ))}
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Context per request" value={ctx} min={1} max={128} onChange={setCtx} format={(v) => `${v}K tokens`} />
        <Slider label="Concurrent requests" value={users} min={1} max={64} onChange={setUsers} />
      </div>
      <Stats items={[
        ["KV cache", `${kvGB.toFixed(1)} GB`],
        ["KV share of bytes", `${((kvGB / total) * 100).toFixed(0)}%`],
        ["Decode step (ideal)", ms((total * 1e9) / BW)],
        ["Fits one H100?", total <= HBM - 4 ? "yes" : "no"],
      ]} />
      <p className="mt-2 text-center text-xs text-muted">Llama 3 8B in BF16 (128 KiB of KV per token), H100 SXM at 3.35 TB/s. Step time = bytes ÷ bandwidth; about 4 GB is kept free for activations and the runtime.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Quantize four keys by hand, two ways.
 * ------------------------------------------------------------------------- */
const K4 = [[0.4, -0.3, 9.0, 0.2], [-0.2, 0.5, 8.5, -0.4], [0.6, 0.1, 9.5, 0.3], [-0.5, -0.6, 8.0, 0.5]];
const Q4 = [2, -1.5, 0.3, 1.5];
type HMode = "exact" | "tok" | "ch";
function softmax(a: number[]) {
  const m = Math.max(...a);
  const e = a.map((v) => Math.exp(v - m));
  const s = e.reduce((x, y) => x + y, 0);
  return e.map((v) => v / s);
}
function quantHand(mode: HMode): { K: number[][]; scales: number[] } {
  if (mode === "exact") return { K: K4, scales: [] };
  if (mode === "tok") {
    const scales = K4.map((r) => Math.max(...r.map(Math.abs)) / 7);
    return { K: K4.map((r, i) => r.map((v) => Math.round(v / scales[i]) * scales[i])), scales };
  }
  const scales = [0, 1, 2, 3].map((c) => Math.max(...K4.map((r) => Math.abs(r[c]))) / 7);
  return { K: K4.map((r) => r.map((v, c) => Math.round(v / scales[c]) * scales[c])), scales };
}
const dot = (a: number[], b: number[]) => a.reduce((s, v, i) => s + v * b[i], 0);
function HandKV() {
  const [mode, setMode] = useState<HMode>("tok");
  const { K, scales } = quantHand(mode);
  const scoresX = K4.map((k) => dot(k, Q4));
  const pX = softmax(scoresX);
  const scores = K.map((k) => dot(k, Q4));
  const p = softmax(scores);
  const GX = 64, GY = 70, CW = 60, CH = 36;
  const BX = 430, BWID = 170;
  return (
    <div>
      <Choice value={mode} onChange={setMode} options={[
        { value: "exact", label: "Exact (BF16)" },
        { value: "tok", label: "INT4, one scale per token" },
        { value: "ch", label: "INT4, one scale per channel" },
      ]} />
      <Svg w={660} h={262} label="Four cached keys of four channels, their INT4 reconstruction, and the attention weights a query gives them">
        <Label x={GX} y={22} anchor="start" size={12} tone="ink" bold>query q = [2, −1.5, 0.3, 1.5]</Label>
        {[0, 1, 2, 3].map((c) => <Label key={c} x={GX + c * CW + CW / 2 - 1} y={GY - 10} size={11} tone={c === 2 ? "plum" : "muted"} bold={c === 2}>{c === 2 ? "ch 3 (outlier)" : `ch ${c + 1}`}</Label>)}
        {K.map((row, r) => (
          <g key={r}>
            <Label x={GX - 10} y={GY + r * CH + 23} anchor="end" size={12} tone="ink" bold>t{r + 1}</Label>
            {row.map((v, c) => {
              const err = Math.abs(v - K4[r][c]);
              const tone: Tone | null = mode === "exact" ? null : err > 0.15 ? "clay" : "sage";
              return (
                <g key={c}>
                  <motion.rect x={GX + c * CW} y={GY + r * CH} width={CW - 3} height={CH - 3} rx={5} initial={false}
                    animate={{ fill: tone ? palette[tone] : palette.sunken, fillOpacity: tone ? 0.3 : 1 }} stroke={palette.line} strokeWidth={0.8} />
                  <text x={GX + c * CW + (CW - 3) / 2} y={GY + r * CH + 22} textAnchor="middle" fontSize={13} fill={palette.ink}>{v.toFixed(2)}</text>
                </g>
              );
            })}
            {mode === "tok" && <Label x={GX + 4 * CW + 8} y={GY + r * CH + 23} anchor="start" size={11} tone="blue">s = {scales[r].toFixed(2)}</Label>}
          </g>
        ))}
        {mode === "ch" && [0, 1, 2, 3].map((c) => <Label key={c} x={GX + c * CW + CW / 2 - 1} y={GY + 4 * CH + 16} size={11} tone="blue">s = {scales[c].toFixed(2)}</Label>)}
        <Label x={GX + 2 * CW} y={GY + 4 * CH + 40} size={11}>{mode === "exact" ? "the keys as stored in BF16" : "values read back; red = error above 0.15"}</Label>

        <Label x={BX} y={GY - 10} anchor="start" size={12} tone="ink" bold>attention weight</Label>
        {p.map((v, r) => (
          <g key={r}>
            <rect x={BX} y={GY + r * CH + 4} width={BWID} height={CH - 11} rx={4} fill={palette.sunken} />
            <motion.rect x={BX} y={GY + r * CH + 4} height={CH - 11} rx={4} fill={palette.clay} fillOpacity={0.6} initial={false} animate={{ width: +Math.max(2, v * BWID).toFixed(1) }} />
            <rect x={BX} y={GY + r * CH + 4} width={+Math.max(2, pX[r] * BWID).toFixed(1)} height={CH - 11} rx={4} fill="none" stroke={palette.ink} strokeWidth={1.2} strokeDasharray="3 3" />
            <Label x={BX + BWID + 8} y={GY + r * CH + 22} anchor="start" size={12} tone="ink">{(v * 100).toFixed(0)}%</Label>
          </g>
        ))}
        <Label x={BX} y={GY + 4 * CH + 16} anchor="start" size={11}>dashed outline = exact weights</Label>
      </Svg>
      <Stats items={[
        ["Scores q·k", scores.map((s) => s.toFixed(2)).join("  ")],
        ["Most attended", `t${p.indexOf(Math.max(...p)) + 1} (exact: t${pX.indexOf(Math.max(...pX)) + 1})`],
      ]} />
      <p className="mt-2 text-center text-xs text-muted">Symmetric INT4: scale = largest magnitude in the group ÷ 7, then round. Keys and query are made up but shaped like real ones.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Keys have outlier channels, values do not (synthetic heat map).
 * ------------------------------------------------------------------------- */
function lcg(seed: number) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}
function gauss(r: () => number) { return Math.round(Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(2 * Math.PI * r()) * 1000) / 1000; }
const r3 = (v: number) => Math.round(v * 1000) / 1000;
const NT = 24, ND = 32, OUTL = [5, 17, 26];
const [KEYS, QUERY]: [number[][], number[]] = (() => {
  const r = lcg(7);
  const K = Array.from({ length: NT }, () => Array.from({ length: ND }, (_, c) => (OUTL.includes(c) ? r3((c === 17 ? -1 : 1) * (9 + gauss(r) * 0.8)) : gauss(r))));
  const q = Array.from({ length: ND }, (_, c) => r3((OUTL.includes(c) ? 0.3 : 1.2) * gauss(r)));
  return [K, q];
})();
const VALS: number[][] = (() => {
  const r = lcg(31);
  const tokScale = Array.from({ length: NT }, () => 0.5 + 3.5 * r() * r());
  return tokScale.map((s) => Array.from({ length: ND }, () => r3(gauss(r) * s)));
})();
function KvHeat() {
  const [which, setWhich] = useState<"k" | "v">("k");
  const M = which === "k" ? KEYS : VALS;
  const rows = 16, cell = 15, X = 60, Y = 40;
  const vmax = 10;
  return (
    <div>
      <Choice value={which} onChange={setWhich} options={[{ value: "k", label: "Keys" }, { value: "v", label: "Values" }]} />
      <Svg w={640} h={350} label={`Magnitude of ${which === "k" ? "key" : "value"} entries: 16 tokens by 32 channels`}>
        <Label x={X + (ND * cell) / 2} y={26} size={12} tone="ink" bold>channels (32 of 128 shown) →</Label>
        <text x={X - 14} y={Y + (rows * cell) / 2} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.ink}
          transform={`rotate(-90 ${X - 14} ${Y + (rows * cell) / 2})`}>tokens →</text>
        {M.slice(0, rows).map((row, r) => row.map((v, c) => (
          <motion.rect key={`${r}-${c}`} x={X + c * cell} y={Y + r * cell} width={cell - 1.5} height={cell - 1.5} rx={2}
            initial={false} animate={{ fillOpacity: +Math.min(1, 0.06 + Math.abs(v) / vmax).toFixed(2) }} fill={palette.clay} />
        )))}
        {which === "k" && OUTL.map((c) => <Label key={c} x={X + c * cell + cell / 2} y={Y + rows * cell + 16} size={11} tone="plum" bold>↑</Label>)}
        <Label x={X + (ND * cell) / 2} y={Y + rows * cell + 42} size={12} tone="ink">
          {which === "k" ? "A few channels are large for every token: vertical stripes" : "No stripes: some tokens are louder overall (horizontal bands)"}
        </Label>
        <Label x={X + (ND * cell) / 2} y={Y + rows * cell + 62} size={11}>
          {which === "k" ? "→ give each channel its own scale" : "→ give each token its own scale"}
        </Label>
        <rect x={X + ND * cell + 20} y={Y} width={14} height={rows * cell} rx={3} fill={palette.sunken} />
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <rect key={f} x={X + ND * cell + 20} y={Y + (1 - f) * (rows * cell - 24)} width={14} height={24} rx={2} fill={palette.clay} fillOpacity={Math.min(1, 0.06 + f)} />
        ))}
        <Label x={X + ND * cell + 40} y={Y + 12} anchor="start" size={11}>|x| ≥ 10</Label>
        <Label x={X + ND * cell + 40} y={Y + rows * cell} anchor="start" size={11}>0</Label>
      </Svg>
      <p className="mt-1 text-center text-xs text-muted">Synthetic data with the structure KIVI and KVQuant measured in Llama-family models: outlier channels in keys, per-token variation in values.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. A growing cache: quantized groups plus a full-precision window.
 * ------------------------------------------------------------------------- */
const STREAM = [
  { nQ: 8, nW: 2, nu: -1, flash: [] as number[], read: false },
  { nQ: 8, nW: 3, nu: 10, flash: [], read: false },
  { nQ: 8, nW: 4, nu: 11, flash: [], read: false },
  { nQ: 12, nW: 0, nu: -1, flash: [8, 9, 10, 11], read: false },
  { nQ: 12, nW: 1, nu: 12, flash: [], read: true },
];
function StreamStepper() {
  const steps = [
    { title: "Prefill: the prompt's 10 tokens arrive at once", text: <>The first 8 tokens form two complete groups of 4 and are quantized right away: keys get one scale per channel <em>within each group</em>, values one scale per token. Tokens 9 and 10 cannot form a group yet, so they wait in a small full-precision window.</> },
    { title: "Decode: token 11 lands in the window", text: <>Each decode step adds one key and one value per layer and head. The new token is stored in BF16, untouched. That is also the token the next few queries are most likely to look at.</> },
    { title: "Token 12: the window is full", text: <>The window now holds a complete group of 4 tokens, enough to compute a per-channel scale for the keys.</> },
    { title: "Quantize the window as one group and append it", text: <>Find each channel&apos;s range over these 4 keys, round to 2 or 4 bits, append the codes and the small scales to the quantized store, and empty the window. A per-channel scale needs several tokens, which is the whole reason the window exists. Real systems use groups of 32 and a window of 128 (KIVI&apos;s settings).</> },
    { title: "Attention reads both parts", text: <>The next query attends over the quantized store (unpacked to BF16 in registers, inside the attention kernel) and over the BF16 window, and combines the two partial results with the online softmax from <em>FlashAttention</em>. HBM only ever sees the packed codes.</> },
  ];
  const SX = 96, SW = 32;
  const row = (y: number, name: string, st: typeof STREAM[number], kind: "k" | "v") => (
    <g>
      <Label x={SX - 12} y={y + 21} anchor="end" size={12} tone="ink" bold>{name}</Label>
      {Array.from({ length: 16 }, (_, i) => {
        const q = i < st.nQ, w = !q && i < st.nQ + st.nW;
        const tone: Tone = q ? "plum" : w ? "blue" : "muted";
        const isNew = i === st.nu;
        return (
          <g key={i}>
            <motion.rect x={SX + i * SW} y={y} width={SW - 3} height={32} rx={5} initial={false}
              animate={{ fill: q || w ? palette[tone] : palette.sunken, fillOpacity: q ? 0.35 : w ? 0.3 : 1 }}
              stroke={isNew ? palette.clay : st.flash.includes(i) ? palette.plum : palette.line} strokeWidth={isNew || st.flash.includes(i) ? 2.4 : 0.8} />
            {(q || w) && <text x={SX + i * SW + (SW - 3) / 2} y={y + 20} textAnchor="middle" fontSize={11} fill={palette.ink}>{q ? "2b" : "16"}</text>}
          </g>
        );
      })}
    </g>
  );
  return (
    <Stepper steps={steps} render={(s) => {
      const st = STREAM[s];
      return (
        <Svg w={640} h={230} label="Token slots for keys and values: quantized groups in purple, the full-precision window in blue">
          {Array.from({ length: 16 }, (_, i) => <Label key={i} x={SX + i * SW + 14} y={34} size={11}>{i + 1}</Label>)}
          <Label x={SX - 12} y={34} anchor="end" size={11}>token</Label>
          {row(46, "keys", st, "k")}
          {row(92, "values", st, "v")}
          {[0, 4, 8].filter((g) => g + 4 <= st.nQ).map((g) => (
            <g key={g}>
              <line x1={SX + g * SW} x2={SX + (g + 4) * SW - 3} y1={136} y2={136} stroke={palette.plum} strokeWidth={1.5} />
              <Label x={SX + (g + 2) * SW - 2} y={152} size={11} tone="plum">group</Label>
            </g>
          ))}
          {st.nW > 0 && (
            <g>
              <line x1={SX + st.nQ * SW} x2={SX + (st.nQ + st.nW) * SW - 3} y1={136} y2={136} stroke={palette.blue} strokeWidth={1.5} />
              <Label x={SX + (st.nQ + st.nW / 2) * SW - 2} y={152} size={11} tone="blue">window</Label>
            </g>
          )}
          {st.read && (
            <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <path d={`M ${SX + 13 * SW + 14} 200 Q ${SX + 9 * SW} 190 ${SX + 6 * SW} 162`} fill="none" stroke={palette.clay} strokeWidth={1.6} markerEnd="url(#arrow)" />
              <path d={`M ${SX + 13 * SW + 14} 200 L ${SX + 12 * SW + 14} 162`} fill="none" stroke={palette.clay} strokeWidth={1.6} markerEnd="url(#arrow)" />
              <Label x={SX + 13 * SW + 14} y={218} size={11} tone="clay">new query (token 13)</Label>
            </motion.g>
          )}
          <rect x={SX} y={186} width={14} height={14} rx={3} fill={palette.plum} fillOpacity={0.35} />
          <Label x={SX + 20} y={197} anchor="start" size={11}>2-bit codes + scales</Label>
          <rect x={SX + 170} y={186} width={14} height={14} rx={3} fill={palette.blue} fillOpacity={0.3} />
          <Label x={SX + 190} y={197} anchor="start" size={11}>BF16</Label>
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 5. Capacity and throughput by KV format.
 * ------------------------------------------------------------------------- */
const KVFMT = [
  { id: "bf16", label: "BF16", bits: 16 },
  { id: "fp8", label: "FP8", bits: 8 },
  { id: "int4", label: "INT4", bits: 4.5 },
  { id: "int2", label: "INT2", bits: 2.5 },
] as const;
type KvId = typeof KVFMT[number]["id"];
function Capacity() {
  const [f, setF] = useState<KvId>("fp8");
  const [ctx, setCtx] = useState(32);
  const bits = KVFMT.find((x) => x.id === f)!.bits;
  const room = HBM - W_GB - 4;
  const perSeq = (n: number) => (ctx * 1024 * KV_ELEMS * n) / 8 / 1e9;
  const seqs = Math.floor(room / perSeq(bits));
  const seqs16 = Math.floor(room / perSeq(16));
  const used = seqs * perSeq(bits);
  const step = ((W_GB + used) * 1e9) / BW;
  const step16sameB = ((W_GB + seqs16 * perSeq(bits)) * 1e9) / BW;
  const step16 = ((W_GB + seqs16 * perSeq(16)) * 1e9) / BW;
  const X0 = 30, WID = 580, px = (gb: number) => +((gb / HBM) * WID).toFixed(1);
  const draw = Math.min(seqs, 96);
  return (
    <div>
      <div className="space-y-3">
        <Choice label="KV format" value={f} onChange={setF} options={KVFMT.map((x) => ({ value: x.id, label: `${x.label} (${x.bits} bits)` }))} />
        <Slider label="Context per request" value={ctx} min={4} max={128} step={4} onChange={setCtx} format={(v) => `${v}K tokens`} />
      </div>
      <Svg w={640} h={150} label="One 80 GB H100: weights, reserve and as many request caches as fit">
        <rect x={X0} y={40} width={WID} height={50} rx={8} fill={palette.sunken} />
        <rect x={X0} y={40} width={px(W_GB)} height={50} rx={8} fill={palette.blue} fillOpacity={0.5} />
        <Label x={X0 + px(W_GB) / 2} y={70} size={12} tone="ink" bold>weights</Label>
        <rect x={X0 + px(W_GB) + 2} y={40} width={px(4) - 2} height={50} rx={4} fill={palette.muted} fillOpacity={0.3} />
        {Array.from({ length: draw }, (_, i) => (
          <motion.rect key={`${f}-${ctx}-${i}`} x={+(X0 + px(W_GB + 4 + i * perSeq(bits)) + 1).toFixed(1)} y={44} height={42} rx={2}
            width={+Math.max(0.8, px(perSeq(bits)) - 1.5).toFixed(1)} fill={palette.clay} fillOpacity={0.6}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: Math.min(0.6, i * 0.01) }} />
        ))}
        <Label x={X0} y={28} anchor="start" size={12} tone="ink" bold>{seqs} requests of {ctx}K tokens fit ({seqs >= 1 ? `${perSeq(bits).toFixed(2)} GB each` : "none"})</Label>
        <Label x={X0 + px(W_GB + 2)} y={110} size={11}>reserve</Label>
        <Label x={X0 + WID} y={110} anchor="end" size={11}>80 GB</Label>
        <Label x={X0 + px(W_GB + 4)} y={130} anchor="start" size={11} tone="clay">each red block is one request&apos;s KV cache</Label>
      </Svg>
      <Stats items={[
        ["Requests that fit", `${seqs} (BF16: ${seqs16})`],
        ["Step at BF16's batch", `${ms(step16sameB)} vs ${ms(step16)}`],
        ["Step at full batch", ms(step)],
        ["Throughput, full batch", `${Math.round(seqs / step).toLocaleString("en-US")} tok/s`],
      ]} />
      <p className="mt-2 text-center text-xs text-muted">Llama 3 8B BF16 weights on one H100 (80 GB, 3.35 TB/s), 4 GB reserved. INT4/INT2 include a 16-bit scale and zero point per 64 values. Ideal memory-bound times; attention math and kernel overheads ignored.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. How much attention moves, by bits and grouping.
 * ------------------------------------------------------------------------- */
function quantKeys(mode: "tok" | "ch", bits: number): number[][] {
  const L = 2 ** bits - 1;
  if (mode === "tok") return KEYS.map((r) => {
    const lo = Math.min(...r), s = (Math.max(...r) - lo) / L;
    return r.map((v) => lo + Math.round((v - lo) / s) * s);
  });
  const out = KEYS.map((r) => r.slice());
  for (let c = 0; c < ND; c++) {
    const col = KEYS.map((r) => r[c]);
    const lo = Math.min(...col), s = (Math.max(...col) - lo) / L;
    KEYS.forEach((r, i) => { out[i][c] = lo + Math.round((r[c] - lo) / s) * s; });
  }
  return out;
}
const attn = (M: number[][]) => softmax(M.map((k) => (dot(k, QUERY) / Math.sqrt(ND)) * 1.2));
const P_EXACT = attn(KEYS);
function AttnError() {
  const [bits, setBits] = useState(4);
  const [mode, setMode] = useState<"tok" | "ch">("tok");
  const p = attn(quantKeys(mode, bits));
  const tv = 0.5 * p.reduce((a, v, i) => a + Math.abs(v - P_EXACT[i]), 0);
  const top = (x: number[]) => x.indexOf(Math.max(...x));
  const X0 = 40, SW = 24, H = 150, Y0 = 186;
  const pmax = 0.6;
  return (
    <div>
      <Choice label="Key scales" value={mode} onChange={setMode} options={[{ value: "tok", label: "one per token" }, { value: "ch", label: "one per channel" }]} />
      <Svg w={640} h={226} label="Attention weights over 24 cached tokens: exact (outline) versus with quantized keys (filled)">
        <Label x={X0} y={20} anchor="start" size={12} tone="ink" bold>Attention of one query over 24 cached tokens</Label>
        <line x1={X0 - 4} x2={X0 + NT * SW} y1={Y0} y2={Y0} stroke={palette.line} />
        {p.map((v, i) => (
          <g key={i}>
            <motion.rect x={X0 + i * SW + 3} width={SW - 6} rx={3} fill={palette.clay} fillOpacity={0.6} initial={false}
              animate={{ y: +(Y0 - (Math.min(v, pmax) / pmax) * H).toFixed(1), height: +Math.max(1, (Math.min(v, pmax) / pmax) * H).toFixed(1) }} transition={{ duration: 0.35 }} />
            <rect x={X0 + i * SW + 3} y={+(Y0 - (P_EXACT[i] / pmax) * H).toFixed(1)} width={SW - 6} height={+Math.max(1, (P_EXACT[i] / pmax) * H).toFixed(1)} rx={3}
              fill="none" stroke={palette.ink} strokeWidth={1.2} strokeDasharray="3 2" />
            {i % 4 === 0 && <Label x={X0 + i * SW + SW / 2} y={Y0 + 16} size={11}>{i + 1}</Label>}
          </g>
        ))}
        <Label x={630} y={20} anchor="end" size={11} tone="ink">dashed = exact, filled = quantized</Label>
        <Label x={X0 + (NT * SW) / 2} y={Y0 + 34} size={11}>cached token</Label>
      </Svg>
      <div className="mt-2"><Slider label="Bits per key value" value={bits} min={2} max={8} onChange={setBits} /></div>
      <Stats items={[
        ["Attention moved", `${(tv * 100).toFixed(1)}%`],
        ["Top token", top(p) === top(P_EXACT) ? `token ${top(p) + 1}, unchanged` : `token ${top(p) + 1}, was ${top(P_EXACT) + 1}`],
        ["Weight on true top token", `${(p[top(P_EXACT)] * 100).toFixed(0)}% (exact ${(P_EXACT[top(P_EXACT)] * 100).toFixed(0)}%)`],
      ]} />
      <p className="mt-2 text-center text-xs text-muted">&quot;Attention moved&quot; is the share of attention weight that ends up on different tokens (total variation distance). Synthetic keys with three outlier channels; min–max (asymmetric) rounding as in KIVI.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Chapter
 * ------------------------------------------------------------------------- */
export default function Chapter() {
  return (
    <>
      <p>
        The last five chapters were mostly about the <em>weights</em>. But look at what a busy server actually keeps in memory. Llama 3 8B holds 128 KiB of keys and values
        for every token it has seen (recall <em>The KV cache</em>). One conversation of 128,000 tokens therefore carries a 16 GiB cache, as large as the entire model,
        and a server running dozens of conversations carries dozens of those. Every decode step reads all of it.
      </p>
      <p>
        GQA and MLA, from the start of this part, make the cache smaller by storing <em>fewer numbers</em> per token, but that choice is made when the
        model is trained. Storing each number with <em>fewer bits</em> works on a model you already have, and the two savings multiply.

      </p>
      <p>
        This chapter applies quantization to that second tenant. You will see when the KV cache becomes the larger cost, quantize a tiny cache by hand to discover
        why keys and values need different treatment, follow how a cache that grows by one token per step gets quantized on the fly, and measure what it buys in
        users served and tokens per second.
      </p>

      <h2>The other big tenant of GPU memory</h2>
      <p>
        Quick reminder of the size. Every layer stores one key vector and one value vector per KV head for every token. For Llama 3 8B that is
      </p>
      <Tex block>{"2 \\times \\underbrace{32}_{\\text{layers}} \\times \\underbrace{8}_{\\text{KV heads}} \\times \\underbrace{128}_{\\text{head dim}} = 65{,}536 \\text{ numbers} \\;\\Rightarrow\\; 128 \\text{ KiB per token in BF16}"}</Tex>
      <p>
        The weights are a fixed 16 GB, shared by every request. The cache is per request, and it grows with every token. In <em>Why decode is memory-bound</em> you saw
        that a decode step costs roughly the bytes it reads divided by the bandwidth. Those bytes are the weights <em>plus every cached key and value</em> of every
        request in the batch, because each new query attends over its whole history.
      </p>
      <Figure title="The cache soon outgrows the weights" caption="Start at 8K tokens and 16 requests, then drag either slider up. Notice how soon the red KV cache overtakes the blue weights, and that the step time grows with it: past the purple line it no longer fits at all.">
        <KvGrowth />
      </Figure>
      <p>
        At short contexts and a handful of users the weights dominate, and the KV cache is a rounding error. At 32K tokens and 16 users the cache is already 69 GB and
        the server no longer fits on one GPU. In that regime weight quantization barely helps: the cache is what fills the memory, limits the batch and sets the step
        time. Shrinking it gives two separate wins, exactly as for weights: <strong>capacity</strong> (more requests or longer contexts in the same memory) and
        <strong> speed</strong> (fewer bytes to read per step).
      </p>

      <h2>Quantizing a tiny cache by hand</h2>
      <p>
        The recipe is the one from <em>Quantization basics</em>: pick a group of numbers that will share a scale, divide by the scale, round, and multiply back when reading.
        The only real question is <em>which</em> numbers share a scale. A cache is a table with one row per token and one column per channel (one dimension of the head),
        so there are two natural choices: one scale per <strong>token</strong> (a row) or one scale per <strong>channel</strong> (a column).
      </p>
      <p>
        Below are four cached keys with four channels each. They look like real keys in one important way: channel 3 is large, around 9, for <em>every</em> token,
        while the other channels are small. A query arrives, computes a score <Tex>{"q \\cdot k"}</Tex> with each key, and turns the scores into attention weights with
        a softmax (from <em>Self-attention step by step</em>).
      </p>
      <Figure title="One scale per channel saves the small ones" caption="Start with Exact and note that tokens 1 and 3 get most of the attention. Switch to one scale per token: the small channels round to zero and token 4 wins instead. Switch to one scale per channel: only the outlier channel keeps a coarse step, the small channels are nearly exact, and the attention matches.">
        <HandKV />
      </Figure>
      <p>
        Work through the per-token row for token 1 by hand. Its largest value is 9.0, so the INT4 scale is <Tex>{"9.0 / 7 \\approx 1.29"}</Tex>. Then
        <Tex>{"0.4 / 1.29 \\approx 0.31"}</Tex>, which rounds to 0; so do <Tex>{"-0.3"}</Tex> and 0.2. Only the 9.0 survives. The same happens to every token, and what is
        left is mostly channel 3. Now notice something about channel 3: it is almost the same for every token, so it adds almost the same amount to every score. Softmax
        ignores anything added equally to all scores; only the <em>differences</em> matter. The differences came from the small channels, and those are exactly what
        per-token scaling destroyed.
      </p>
      <p>
        With one scale per channel, the small channels get their own fine rulers (a step of about 0.09 instead of 1.29), and the outlier channel gets its own coarse one.
        The scores move by at most 0.16 and the attention barely changes.
      </p>
      <Callout title="The rule for keys">
        Keys have a few outlier channels that are large for every token. Give them one scale per channel, so the outliers cannot coarsen the small channels that
        actually decide where attention goes.
      </Callout>

      <h2>Keys and values have different shapes</h2>
      <p>
        Is the made-up example realistic? Two papers measured real caches in Llama-family models and found the same thing. Keys have a few fixed channels with very
        large magnitudes; values have no channel pattern, but their overall size varies from token to token (KIVI, Liu et al., ICML 2024; KVQuant, Hooper et al., NeurIPS 2024).
      </p>
      <Figure title="Keys have stripes, values have bands" caption="Switch between keys and values. Keys show vertical stripes (outlier channels, marked with arrows); values show horizontal bands (loud and quiet tokens). The stripes say: scale keys per channel. The bands say: scale values per token.">
        <KvHeat />
      </Figure>
      <p>
        The key stripes are no surprise once you remember where keys come from. A key is a matrix multiply of the layer&apos;s input activations, and in
        <em> Quantization basics</em> you met the activation outlier channels that appear in every token of a large model. Those channels flow straight into the keys.
        Values also come from the activations, but what matters for them is different: the attention output is a <em>weighted average</em> of value vectors, so a
        rounding error in one value is diluted by the attention weights, and an error in a loud token is best controlled by that token&apos;s own scale.
      </p>
      <p>
        One more complication is <Term tip="Rotary position embedding: each pair of key channels is rotated by an angle that depends on the token's position (from Part B).">RoPE</Term>.
        Keys are rotated by a position-dependent angle before they are cached, which smears an outlier channel into its rotation partner with a different mix at every
        position. KVQuant therefore quantizes keys <em>before</em> the rotation and applies RoPE again after reading them back, which keeps the stripes clean.
      </p>
      <Picture>
        <p>
          Picture each layer&apos;s cache as two tall tables with one row per token. The key table has a few bright vertical stripes running all the way down; the value
          table has bright horizontal rows scattered through it. Quantizing well means laying your rulers along the stripes: down the columns for keys, across the rows for
          values.
        </p>
      </Picture>

      <h2>Quantizing a cache that grows one token at a time</h2>
      <p>
        Weights are quantized once, offline. The cache is written during inference: the prompt&apos;s keys and values during prefill, then one new token per layer
        per step during decode. Per-token scaling for values is easy, because each new value vector carries its own scale. Per-channel scaling for keys is awkward:
        a channel&apos;s scale needs to see that channel across <em>several</em> tokens, and the tokens arrive one by one.
      </p>
      <p>
        KIVI&apos;s answer is a small full-precision <strong>window</strong>. New tokens wait in BF16 until there are enough of them to form a group; then the group is
        quantized and appended to the compressed store. As a bonus, the most recent tokens, which queries tend to attend to strongly, are always exact.
      </p>
      <Figure title="Fresh tokens stay exact, old ones are packed" caption="Step through prefill and four decode steps. Watch tokens pile up in the blue window, then get packed into a purple 2-bit group as soon as there are enough of them for per-channel key scales.">
        <StreamStepper />
      </Figure>
      <Code title="KIVI-style append, one layer and head (sketch)">{`G, R = 32, 128                      # group size, window length (KIVI's defaults)

def append(cache, k_new, v_new):
    cache.k_win.append(k_new)           # newest tokens stay in BF16
    cache.v_win.append(v_new)
    if len(cache.k_win) == R:           # window full
        K = stack(cache.k_win)          # [R, d]
        for g in range(0, R, G):        # keys: one scale per channel per group
            blk = K[g:g+G]
            lo, hi = blk.min(dim=0), blk.max(dim=0)
            cache.k_q.append(round_to_bits(blk, lo, hi, bits=2))
        cache.k_win.clear()
    if len(cache.v_win) > R:            # values: one scale per token
        v_old = cache.v_win.pop(0)
        cache.v_q.append(round_to_bits(v_old, v_old.min(), v_old.max(), bits=2))

def attend(q, cache):
    # one fused kernel: unpack k_q / v_q in registers, then combine with the
    # BF16 window using the online softmax from FlashAttention
    return flash_decode(q, cache.k_q, cache.v_q, cache.k_win, cache.v_win)`}</Code>
      <p>
        Two refinements show up in most systems. Remember the <strong>attention sinks</strong> from <em>Long context techniques</em>: the first few tokens
        attract a large share of attention, whatever they say. Keeping those few tokens in full precision costs almost nothing and protects them. And some methods
        store the rare individual outlier values separately in a sparse list (KVQuant&apos;s &quot;dense-and-sparse&quot; scheme), so they do not stretch any scale.
      </p>

      <h2>What it buys: capacity and speed</h2>
      <p>
        Now the payoff. The simplest and most widely deployed option is an <strong>FP8 KV cache</strong>: each key and value stored as an FP8 E4M3 number (from
        <em> Low-bit number formats: FP8, MXFP4, NVFP4</em>) with one scale per tensor. vLLM and TensorRT-LLM both support it, and it is close to free in accuracy for most models.
        Going to 4 or 2 bits needs the per-channel and per-token groups above, and each group&apos;s scale and zero point add a fraction of a bit per value.
      </p>
      <Figure title="Fewer bits, more users" caption="Set 32K-token requests and step the format from BF16 down to INT2. Notice that the number of requests that fit grows almost in proportion to the bits saved, while the step time at full batch stays about the same: the GPU reads a full memory's worth either way, but serves many more users with it.">
        <Capacity />
      </Figure>
      <p>
        Read the tiles carefully, because there are two different stories in them. At a <strong>fixed batch</strong>, a smaller cache means fewer bytes per step, so each
        step is faster (second tile). At a <strong>full memory</strong>, the step time barely changes, because the GPU still reads nearly 80 GB per step; instead, the batch
        and the total throughput grow (last tile). Which story you live in depends on whether your server is limited by latency or by memory. Either way, the
        mechanism is the one from <em>Running quantized models fast</em>: decode attention is deeply memory-bound, so time follows bytes.
      </p>
      <p>
        How memory-bound? In Llama 3 8B, each KV head is shared by 4 query heads (GQA, from <em>MHA, MQA and GQA</em>). Each cached BF16 number (2 bytes) is used in
        one multiply-add per query head: 4 × 2 = 8 FLOPs per 2 bytes, about 4 FLOP/byte, against the H100&apos;s ridge of about 295. Attention would have to do 70 times
        more math per byte before the tensor cores became the limit, so every byte saved is time saved.
      </p>
      <Callout kind="warn" title="Only if the kernel reads the small format">
        The speed win requires an attention kernel that reads the packed cache and unpacks it in registers, the same lesson as for weights. Early FP8 KV support in vLLM
        dequantized outside attention, and its documentation said so plainly: the cache got smaller and the batch could grow, but individual steps were not faster.
        Check that your engine has a fused path for your GPU and format.
      </Callout>

      <h2>How low can you go?</h2>
      <p>
        Unlike a weight error, a KV error is read again by every later token. So the honest test is not how far each number moved but how far the
        <em> attention</em> moved. The figure below runs the hand experiment at scale: 24 cached keys of 32 channels, three of them outlier channels, and one query.
      </p>
      <Figure title="The wrong scale moves the attention" caption="Start at 4 bits with one scale per token: about a quarter of the attention lands on the wrong tokens. Switch to one scale per channel: almost nothing moves. Then drag down to 2 bits: per-channel still keeps the right top token, per-token has lost it.">
        <AttnError />
      </Figure>
      <p>Published results tell the same story on real models and real tasks:</p>
      <DataTable
        head={["Method", "Bits", "Key idea", "Reported result"]}
        rows={[
          ["FP8 KV cache (vLLM, TensorRT-LLM)", "8", "FP8 E4M3, one scale per tensor", "About 2× KV capacity; vLLM's docs describe the accuracy loss as minimal for typical models"],
          ["KIVI (Liu et al., ICML 2024)", "2", "Keys per channel, values per token, BF16 window of 128 recent tokens", "Llama, Falcon and Mistral keep almost the same quality; 2.6× less peak memory (weights included), up to 4× larger batch, 2.35–3.47× throughput"],
          ["KVQuant (Hooper et al., NeurIPS 2024)", "3 (and 2)", "Per-channel keys before RoPE, non-uniform levels, sparse outliers", "Under 0.1 perplexity increase at 3 bits on WikiText-2 and C4; LLaMA-7B with a 1M-token context on one A100-80GB, 10M on 8 GPUs"],
          ["QServe (Lin et al., 2024)", "4", "4-bit KV with SmoothAttention, together with W4A8 weights", "1.2–1.4× (Llama 3 8B) and 2.4–3.5× (Qwen1.5-72B) serving throughput over TensorRT-LLM"],
        ]}
      />
      <Callout kind="warn" title="What this picture leaves out">
        Perplexity on short text is a weak test for a KV cache. Errors compound over long sequences, and the tasks that use long contexts (retrieving one fact from a long
        document, multi-step reasoning, long code edits) are the most sensitive. Evaluate on your own long-context workload before shipping 4-bit or 2-bit KV. Also note
        that some layers and heads are far more sensitive than others; several methods keep them at higher precision.
      </Callout>

      <Quiz
        q="A chatbot serves one user at a time with Llama 3 8B, and conversations are about 2,000 tokens long. Would a 4-bit KV cache noticeably speed up decoding?"
        choices={[
          "Yes, about 4× faster, because the cache is 4× smaller",
          "Barely: the cache is about 0.26 GB against 16 GB of weights, so the step reads almost the same number of bytes",
          "Yes, because attention becomes compute-bound",
          "No, because a KV cache cannot be quantized during decode",
        ]}
        answer={1}
        explain="2,000 tokens × 128 KiB ≈ 0.26 GB. A decode step reads about 16.3 GB, of which the cache is under 2%. Shrinking it 4× saves about 0.2 GB, roughly 1% of the step. KV quantization pays when contexts are long or batches are large, so that the cache rivals or exceeds the weights. Here weight quantization is what helps."
      />
      <Quiz
        q="Why do keys get one scale per channel while values get one scale per token?"
        choices={[
          "Keys are larger tensors than values",
          "Keys have a few channels that are large for every token; per-channel scales keep those outliers from coarsening the small channels that decide attention. Values vary token by token and are averaged by attention, so per-token scales fit them",
          "Per-channel scales are cheaper to compute",
          "Values are never quantized",
        ]}
        answer={1}
        explain="The grouping should follow the structure. Key outliers live in fixed columns, so a column scale isolates them; a row scale would be stretched by the outlier in every row. Values have no column pattern but some tokens are louder, so a row scale fits. A practical bonus: per-token value scales can be computed the moment a token arrives, while per-channel key scales need a window of tokens."
      />

      <Recap items={[
        <>The KV cache is 128 KiB per token for Llama 3 8B; at long contexts or large batches it outgrows the weights and sets both memory use and decode step time.</>,
        <>Keys have outlier channels shared by all tokens; values vary by token. So scale keys per channel and values per token (KIVI), and quantize keys before RoPE where possible (KVQuant).</>,
        <>A growing cache is quantized on the fly: new tokens wait in a small BF16 window until a group is complete; attention sinks and the most recent tokens stay exact.</>,
        <>FP8 KV is the safe default (about 2× capacity); 4-bit and 2-bit work with fine groups and windows, reaching 2.6× less peak memory and up to 4× larger batches in KIVI.</>,
        <>Decode attention is about 4 FLOP/byte with GQA, far below the ridge, so fewer KV bytes mean faster steps, but only when the attention kernel unpacks the cache in registers.</>,
      ]} />
      <p>
        That ends the lesson on fewer bits. You now know how to round weights, activations and the cache onto a small grid, how to keep the answers good,
        and when the smaller numbers really make a model faster.
      </p>
      <p>Next: <em>Pruning: removing weights</em>, because the cheapest weight of all is one you do not have to store.</p>
    </>
  );
}
