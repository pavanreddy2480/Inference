"use client";
/** Small drawings for the first half of the course: foundations, the language model, and CPUs and GPUs. */
import { useState } from "react";
import { Arrow, Bars, Box, Choice, fmt, Label, palette, Slider, Stats, Stepper, Svg, type Tone } from "@/components/kit";

const seq = (n: number) => Array.from({ length: n }, (_, i) => i);
const soft = (t: Tone, on = true, strong = 0.6) => ({ fill: on ? palette[t] : palette.sunken, fillOpacity: on ? strong : 1 });

/** One decode step of an 8B model on an H100: 16 GB to read, 16 GFLOP to compute. */
export function TwoCosts() {
  return <Bars format={(v) => `${v < 0.1 ? v.toFixed(3) : v.toFixed(1)} ms`} items={[
    { label: "Fetching the 16 GB of weights from memory", value: 4.8, tone: "teal", note: "16 GB ÷ 3.35 TB per second" },
    { label: "Doing the multiply-adds", value: 0.016, tone: "clay", note: "16 billion operations ÷ 989 trillion per second" },
  ]} />;
}

const BILLS = {
  add: { name: "Add two lists", flops: 1e6, bytes: 12e6, say: "1 million numbers in each list" },
  mv: { name: "Matrix × list", flops: 2 * 4096 ** 2, bytes: 4 * (4096 ** 2 + 2 * 4096), say: "a 4,096 × 4,096 matrix" },
  mm: { name: "Matrix × matrix", flops: 2 * 4096 ** 3, bytes: 4 * 3 * 4096 ** 2, say: "both 4,096 × 4,096" },
};
export function TwoBills() {
  const [k, setK] = useState<keyof typeof BILLS>("mv");
  const b = BILLS[k], r = b.flops / b.bytes, w = (v: number) => Math.max(4, ((Math.log10(v) - 5) / 6.5) * 440);
  return (
    <>
      <Choice value={k} onChange={setK} options={(Object.keys(BILLS) as (keyof typeof BILLS)[]).map((v) => ({ value: v, label: BILLS[v].name }))} />
      <Svg w={640} h={150} label={`${b.name}: ${fmt(b.flops)} FLOPs and ${fmt(b.bytes)} bytes`}>
        {([["Cooking (FLOPs)", b.flops, "clay"], ["Deliveries (bytes)", b.bytes, "teal"]] as const).map(([t, v, c], i) => (
          <g key={t}>
            <Label x={0} y={38 + i * 56} anchor="start" size={13} tone="ink" bold>{t}</Label>
            <rect x={140} y={18 + i * 56} height={32} rx={3} width={w(v)} {...soft(c)} style={{ transition: "width .4s" }} />
            <Label x={150 + w(v)} y={39 + i * 56} anchor="start" size={13} tone="ink">{fmt(v)}</Label>
          </g>
        ))}
        <Label x={140} y={138} anchor="start" size={11}>log scale; {b.say}, 4 bytes per number</Label>
      </Svg>
      <Stats items={[["FLOPs for every byte", r < 1 ? r.toFixed(2) : r.toFixed(1)], ["Who waits?", r < 10 ? "The cook" : "The driver"]]} />
    </>
  );
}

export function PairsGrow() {
  const [n, setN] = useState(6);
  const c = Math.min(20, 220 / n);
  return (
    <>
      <Svg w={600} h={250} label={`${n} by ${n} grid of token pairs`}>
        {seq(n * n).map((i) => <rect key={i} x={40 + (i % n) * c} y={16 + Math.floor(i / n) * c} width={c - 1.5} height={c - 1.5} rx={2} {...soft("clay", true, i >= n * (n - 1) ? 0.95 : 0.4)} />)}
        <Label x={320} y={50} anchor="start" size={14} tone="ink" bold>Every square is one pair of tokens</Label>
        <rect x={320} y={74} width={14} height={14} rx={2} {...soft("clay", true, 0.4)} /><Label x={342} y={86} anchor="start" size={13}>pairs for reading the whole text</Label>
        <rect x={320} y={100} width={14} height={14} rx={2} {...soft("clay", true, 0.95)} /><Label x={342} y={112} anchor="start" size={13}>pairs for the newest token alone</Label>
      </Svg>
      <Slider label="Tokens" value={n} min={2} max={24} onChange={setN} />
      <Stats items={[["Pairs", n * n], ["FLOPs for the whole text (d = 8)", (n * n * 32).toLocaleString("en-US")], ["FLOPs for one new token", (n * 32).toLocaleString("en-US")]]} />
    </>
  );
}

export function ManyCores() {
  const [n, setN] = useState(8);
  const cols = n === 1 ? 1 : n === 8 ? 4 : n === 24 ? 8 : 24, rows = n / cols, s = Math.min(150, 560 / cols, 190 / rows);
  const X = 320 - (cols * s) / 2, Y = 110 - (rows * s) / 2, T: Tone[] = ["clay", "blue", "sage", "ochre", "plum", "teal"];
  return (
    <>
      <Choice value={n} onChange={setN} options={[{ value: 1, label: "1 core" }, { value: 8, label: "Desktop: 8" }, { value: 24, label: "Desktop: 24" }, { value: 192, label: "Server: 192" }]} />
      <Svg w={640} h={222} label={`A chip with ${n} cores, each running its own program`}>
        <rect x={X - 8} y={Y - 8} width={cols * s + 16} height={rows * s + 16} rx={8} fill={palette.sunken} />
        {seq(n).map((i) => {
          const x = X + (i % cols) * s, y = Y + Math.floor(i / cols) * s, g = s * 0.06, t = T[(i * 7) % 6];
          return (
            <g key={i}>
              <rect x={x + g} y={y + g} width={s - 2 * g} height={s - 2 * g} rx={s * 0.08} {...soft(t, true, 0.3)} />
              {n < 100 && <><rect x={x + s * 0.16} y={y + s * 0.16} width={s * 0.68} height={s * 0.16} rx={2} {...soft(t, true, 0.9)} /><rect x={x + s * 0.16} y={y + s * 0.4} width={s * 0.3} height={s * 0.42} rx={2} {...soft(t)} /><rect x={x + s * 0.54} y={y + s * 0.4} width={s * 0.3} height={s * 0.42} rx={2} {...soft(t)} /></>}
              {n === 1 && <><Label x={x + 75} y={y + 40} size={11} tone="card" bold>control</Label><Label x={x + 47} y={y + 95} size={11} tone="ink">registers</Label><Label x={x + 104} y={y + 95} size={11} tone="ink">ALUs</Label></>}
            </g>
          );
        })}
      </Svg>
    </>
  );
}

/** Transistor counts and top clock speeds of well-known chips. */
const CHIPS: [string, number, number, number][] = [["Pentium", 1993, 3.1e6, 0.066], ["Pentium III", 1999, 9.5e6, 0.6], ["Pentium 4", 2004, 125e6, 3.8], ["Core i7-3770K", 2012, 1.4e9, 3.9], ["Apple M1", 2020, 16e9, 3.2], ["Apple M2 Ultra", 2023, 134e9, 3.5]];
export function TwoLaws() {
  const x = (y: number) => 60 + ((y - 1992) / 32) * 540, f = (v: number, lo: number, hi: number) => 230 - ((Math.log10(v) - lo) / (hi - lo)) * 200;
  const line = (k: 2 | 3) => CHIPS.map((c) => `${x(c[1])},${k === 2 ? f(c[2], 6, 11.5) : f(c[3], -1.6, 3.9)}`).join(" ");
  return (
    <Svg w={680} h={280} label="Transistor counts keep rising after 2004 while clock speed stays flat">
      <rect x={x(2004)} y={20} width={600 - x(2004) + 10} height={215} fill={palette.sunken} />
      <Label x={x(2004) + 10} y={224} anchor="start" size={12}>after the power wall</Label>
      {([2, 3] as const).map((k) => <polyline key={k} points={line(k)} fill="none" stroke={k === 2 ? palette.blue : palette.clay} strokeWidth={3} strokeLinejoin="round" />)}
      {CHIPS.map((c) => <g key={c[0]}><circle cx={x(c[1])} cy={f(c[2], 6, 11.5)} r={5} fill={palette.blue} /><circle cx={x(c[1])} cy={f(c[3], -1.6, 3.9)} r={5} fill={palette.clay} /><Label x={x(c[1])} y={254} size={11} tone="ink">{c[1]}</Label></g>)}
      <Label x={x(2009)} y={52} anchor="end" size={13} tone="blue" bold>transistors: 3 million to 134 billion</Label>
      <Label x={x(2014)} y={184} size={13} tone="clay" bold>clock speed: stuck near 3 to 4 GHz</Label>
      <Label x={60} y={274} anchor="start" size={11}>Pentium, Pentium III, Pentium 4, Core i7-3770K, Apple M1, Apple M2 Ultra. Both lines use a log scale.</Label>
    </Svg>
  );
}

export function DarkSilicon() {
  const [gen, setGen] = useState(0);
  const n = [8, 11, 16, 22][gen], c = 224 / n, total = n * n, lit = Math.round(64 * [1, 1.35, 1.8, 2.4][gen]);
  return (
    <>
      <Svg w={600} h={250} label={`${lit} of ${total} blocks can be on at once`}>
        {seq(total).map((i) => { const r = Math.floor(i / n), k = i % n, on = (Math.imul(r * 31 + k + 7, 2654435761) >>> 0) / 2 ** 32 < lit / total; return <rect key={i} x={30 + k * c} y={12 + r * c} width={c - 1.6} height={c - 1.6} rx={2} fill={on ? palette.clay : palette.ink} fillOpacity={on ? 0.75 : 0.16} />; })}
        <rect x={300} y={60} width={16} height={16} rx={2} {...soft("clay", true, 0.75)} /><Label x={326} y={73} anchor="start" size={13} tone="ink">switched on</Label>
        <rect x={300} y={90} width={16} height={16} rx={2} fill={palette.ink} fillOpacity={0.16} /><Label x={326} y={103} anchor="start" size={13} tone="ink">must stay dark, or the chip overheats</Label>
        <Label x={300} y={150} anchor="start" size={12}>Same chip area and same heat limit every time.</Label>
        <Label x={300} y={168} anchor="start" size={12}>The numbers are made up to show the trend.</Label>
      </Svg>
      <Slider label="Chip generation" value={gen} min={0} max={3} onChange={setGen} format={(v) => `${v + 1} of 4`} />
      <Stats items={[["Blocks on the chip", total], ["Can be on together", lit], ["Dark", `${Math.round(100 - (lit / total) * 100)}%`]]} />
    </>
  );
}

export function DecodeOnRoofline() {
  const [e, setE] = useState(0);
  const b = 2 ** e, lx = (v: number) => 60 + (Math.log10(v) + 0.3) / 3.8 * 520, ly = (v: number) => 210 - (Math.log10(v) - 0) / 3.2 * 180, t = Math.min(989, 3.35 * b);
  return (
    <>
      <Svg w={640} h={256} label={`At batch ${b} decode reaches ${t.toFixed(1)} teraFLOPs per second of 989`}>
        <polyline points={`${lx(0.5)},${ly(1.675)} ${lx(295)},${ly(989)} ${lx(3000)},${ly(989)}`} fill="none" stroke={palette.ink} strokeWidth={2.5} />
        <line x1={lx(295)} x2={lx(295)} y1={ly(989)} y2={210} stroke={palette.plum} strokeDasharray="4 4" /><line x1={60} x2={580} y1={210} y2={210} stroke={palette.line} />
        <Label x={lx(295) + 8} y={202} anchor="start" size={12} tone="plum">ridge: 295</Label><Label x={lx(900)} y={ly(989) - 10} size={12}>compute limit: 989 TFLOP/s</Label><Label x={lx(6)} y={ly(120)} size={12} anchor="end">memory limit</Label>
        <line x1={lx(b)} x2={lx(b)} y1={ly(t)} y2={210} stroke={palette.ochre} strokeOpacity={0.5} strokeWidth={2} />
        <circle cx={lx(b)} cy={ly(t)} r={8} fill={palette.ochre} />
        {[1, 10, 100, 1000].map((v) => <Label key={v} x={lx(v)} y={228} size={11}>{v.toLocaleString("en-US")}</Label>)}
        <Label x={320} y={248} size={12}>FLOPs for every byte read (log scale)</Label>
      </Svg>
      <Slider label="Batch size" value={e} min={0} max={9} onChange={setE} format={(v) => String(2 ** v)} />
      <Stats items={[["FLOPs per byte", b], ["Speed reached", `${t.toFixed(t < 100 ? 1 : 0)} TFLOP/s`], ["Share of the chip's math", `${((t / 989) * 100).toFixed(1)}%`]]} />
    </>
  );
}

export function SharedHeads() {
  const [e, setE] = useState(3);
  const g = 2 ** e, per = Math.max(1, 8 / g), cw = 600 / Math.min(g, 8), T: Tone[] = ["clay", "ochre", "sage", "teal", "blue", "plum", "clay", "sage"];
  return (
    <>
      <Svg w={640} h={g > 8 ? 226 : 130} label={`${g} GPUs share 8 key-value heads`}>
        {seq(g).map((i) => {
          const x = 20 + (i % 8) * cw, y = 14 + Math.floor(i / 8) * 104;
          return (
            <g key={i}>
              <rect x={x + 3} y={y} width={cw - 6} height={90} rx={8} fill={palette.sunken} /><Label x={x + cw / 2} y={y + 82} size={11}>GPU {i + 1}</Label>
              {seq(per).map((k) => { const h = g > 8 ? Math.floor(i / 2) : i * per + k, w = Math.min(44, (cw - 22) / per); return <g key={k}><rect x={x + cw / 2 - (per * w) / 2 + k * w + 2} y={y + 14} width={w - 4} height={44} rx={5} {...soft(T[h], true, h > 5 ? 0.35 : 0.65)} strokeDasharray="4 3" stroke={g > 8 && i % 2 ? palette.ink : "none"} /><Label x={x + cw / 2 - (per * w) / 2 + k * w + w / 2} y={y + 41} size={12} tone="ink" bold>{h + 1}</Label></g>; })}
            </g>
          );
        })}
      </Svg>
      <Slider label="GPUs per layer" value={e} min={0} max={4} onChange={setE} format={(v) => String(2 ** v)} />
      <Stats items={[["KV heads on each GPU", per], ["Cache on each GPU", `${((per / 8) * 100).toFixed(1).replace(".0", "")}%`], ["Copies of every head", g > 8 ? 2 : 1]]} />
    </>
  );
}

const PICK = [0.1, 0.8, 0.2, 0.15, 0.9, 0.1, 0.3, 0.7, 0.2, 0.1, 0.6, 0.25];
export function TeachThePicker() {
  return <Stepper steps={[
    { title: "Warm-up", text: "Full attention keeps running and stays frozen. The indexer only learns to copy its scores: 1,000 steps, about 2 billion tokens." },
    { title: "Compare", text: "Wherever the indexer's bar misses the teacher's bar, it gets a small push in the right direction." },
    { title: "Go sparse", text: "Now only the best scores are read, and the whole model adapts to that: 15,000 steps, about 944 billion tokens." },
  ]} render={(s) => (
    <Svg w={640} h={236} label="The indexer learns to match the scores of full attention">
      {([["Teacher: full attention", 0], ["Student: the indexer", 1]] as const).map(([t, r]) => (
        <g key={t}>
          <Label x={20} y={22 + r * 112} anchor="start" size={13} tone="ink" bold>{t}</Label>
          {PICK.map((v, i) => {
            const h = 74 * (r === 0 ? v : s === 0 ? 0.35 + ((i * 5) % 7) / 14 : v * 0.93 + 0.03), kept = v >= 0.6;
            return <rect key={i} x={20 + i * 50} y={106 + r * 112 - h} width={40} height={h} rx={3} {...soft(r ? "ochre" : "plum", s < 2 || kept, 0.65)} style={{ transition: "all .5s" }} />;
          })}
        </g>
      ))}
    </Svg>
  )} />;
}

export function ScatteredReads() {
  const [m, setM] = useState<"run" | "pick">("pick");
  const hit = (i: number) => (m === "run" ? i >= 40 && i < 56 : [3, 9, 14, 22, 29, 33, 41, 46, 52, 60, 67, 71, 78, 84, 90, 94].includes(i)), rows = new Set(seq(96).filter(hit).map((i) => Math.floor(i / 8)));
  return (
    <>
      <Choice value={m} onChange={setM} options={[{ value: "run", label: "One long run" }, { value: "pick", label: "Picked tokens" }]} />
      <Svg w={640} h={150} label={`16 tokens touch ${rows.size} memory blocks`}>
        {seq(12).map((b) => <g key={b}><rect x={14 + (b % 6) * 104} y={14 + Math.floor(b / 6) * 62} width={98} height={52} rx={7} {...soft("teal", rows.has(b), 0.18)} />
          {seq(8).map((k) => <rect key={k} x={20 + (b % 6) * 104 + (k % 4) * 22} y={20 + Math.floor(b / 6) * 62 + Math.floor(k / 4) * 21} width={19} height={18} rx={3} fill={hit(b * 8 + k) ? palette.clay : palette.ink} fillOpacity={hit(b * 8 + k) ? 0.8 : 0.08} />)}</g>)}
      </Svg>
      <Stats items={[["Tokens needed", 16], ["Blocks fetched", rows.size], ["Of the fetched data, used", `${Math.round((16 / (rows.size * 8)) * 100)}%`]]} />
    </>
  );
}

export function LanesAndRow() {
  const [s, setS] = useState(0);
  return (
    <>
      <Svg w={660} h={210} label="A warp of 32 lanes multiplies one row of weights, then adds its 32 partial sums">
        <Label x={10} y={18} anchor="start" size={13} tone="ink" bold>One row of weights, cut into 32 slices</Label>
        {seq(32).map((i) => <g key={i}>
          <rect x={10 + i * 20} y={28} width={18} height={26} rx={3} {...soft("teal", true, 0.6)} />
          <line x1={19 + i * 20} x2={19 + i * 20} y1={56} y2={74} stroke={palette.line} />
          <rect x={10 + i * 20} y={76} width={18} height={26} rx={3} {...soft("clay", s === 0, 0.75)} />
        </g>)}
        <Label x={10} y={122} anchor="start" size={12}>32 lanes, one per slice. Each multiplies its slice by the matching part of the input.</Label>
        {seq(32 >> s).map((i) => { const w = 640 / (32 >> s); return <rect key={`${s}-${i}`} x={10 + i * w} y={138} width={w - 2} height={28} rx={3} {...soft("ochre", s > 0, 0.7)} />; })}
        <Label x={330} y={156} size={12} tone={s === 5 ? "ink" : "muted"} bold>{s === 0 ? "32 partial sums" : s === 5 ? "one answer" : ""}</Label>
        <Label x={10} y={188} anchor="start" size={12}>The lanes then add up in pairs until one number is left.</Label>
      </Svg>
      <Slider label="Adding round" value={s} min={0} max={5} onChange={setS} format={(v) => (v ? `${v}: ${32 >> v} left` : "not yet")} />
    </>
  );
}

export function BlockSizes() {
  const [n, setN] = useState(100);
  const w = Math.ceil(n / 32), waste = w * 32 - n;
  return (
    <>
      <Svg w={640} h={222} label={`${n} threads fill ${w} warps with ${waste} empty lanes`}>
        {seq(8).map((r) => <g key={r} opacity={r < w ? 1 : 0.25}><Label x={56} y={28 + r * 26} anchor="end" size={12}>warp {r + 1}</Label>
          {seq(32).map((c) => { const on = r * 32 + c < n; return <rect key={c} x={66 + c * 17.6} y={14 + r * 26} width={15.6} height={20} rx={3} fill={r >= w ? palette.sunken : on ? palette.blue : palette.clay} fillOpacity={r >= w ? 1 : on ? 0.65 : 0.4} />; })}</g>)}
      </Svg>
      <Slider label="Threads in a block" value={n} min={4} max={256} step={4} onChange={setN} />
      <Stats items={[["Warps used", w], ["Empty lanes", waste], ["Lanes doing work", `${Math.round((n / (w * 32)) * 100)}%`]]} />
    </>
  );
}

const OPS = ["matmul", "scale", "mask", "softmax", "matmul"];
export function OneFusedKernel() {
  const [f, setF] = useState(false);
  return (
    <>
      <Choice value={String(f)} onChange={(v) => setF(v === "true")} options={[{ value: "false", label: "Five kernels" }, { value: "true", label: "One fused kernel" }]} />
      <Svg w={660} h={176} label={f ? "One kernel runs the whole pattern" : "Five kernels pass their results through memory"}>
        <rect x={16} y={128} width={628} height={36} rx={8} {...soft("teal", true, 0.2)} /><Label x={330} y={151} size={13} tone="ink">GPU memory (HBM)</Label>
        {f && <rect x={16} y={16} width={628} height={74} rx={12} {...soft("clay", true, 0.18)} />}
        {OPS.map((o, i) => <g key={i}><Box x={28 + i * 124} y={28} w={108} h={50} label={o} tone="clay" fill size={14} />
          {i < 4 && (f ? <Arrow x1={138 + i * 124} x2={150 + i * 124} y1={53} y2={53} /> : <><Arrow x1={104 + i * 124} x2={104 + i * 124} y1={80} y2={126} /><Arrow x1={180 + i * 124} x2={180 + i * 124} y1={128} y2={82} /></>)}</g>)}
        {f && <><Arrow x1={60} x2={60} y1={128} y2={92} /><Arrow x1={600} x2={600} y1={92} y2={126} /></>}
      </Svg>
      <Stats items={[["Launches", f ? 1 : 5], ["Trips through memory between steps", f ? 0 : 4]]} />
    </>
  );
}

const WAYS = [["cuBLAS, cuDNN", "call one function", 1, 5], ["Triton", "write what one tile does", 3, 4], ["CUTLASS", "choose and join ready parts", 4, 2], ["Raw CUDA", "write what one thread does", 5, 1]] as const;
export function FourWays() {
  return (
    <Svg w={680} h={226} label="Libraries, Triton, CUTLASS and raw CUDA compared by control and ease">
      <Label x={14} y={20} anchor="start" size={12}>You write</Label><Label x={440} y={20} size={12}>Control</Label><Label x={594} y={20} size={12}>Speed of writing</Label>
      {WAYS.map(([n, d, c, e], i) => <g key={n}><rect x={6} y={32 + i * 48} width={668} height={42} rx={8} fill={palette.sunken} />
        <Label x={18} y={50 + i * 48} anchor="start" size={14} tone="ink" bold>{n}</Label><Label x={18} y={66 + i * 48} anchor="start" size={12}>{d}</Label>
        {seq(5).map((k) => <g key={k}><circle cx={400 + k * 20} cy={53 + i * 48} r={7} fill={k < c ? palette.clay : palette.ink} fillOpacity={k < c ? 0.8 : 0.1} /><circle cx={554 + k * 20} cy={53 + i * 48} r={7} fill={k < e ? palette.sage : palette.ink} fillOpacity={k < e ? 0.8 : 0.1} /></g>)}</g>)}
    </Svg>
  );
}

export function FewerLaunches() {
  const [f, setF] = useState(false);
  const work = [70, 26, 90, 22, 60], gap = 26; let x = 20;
  const parts = (f ? [work[0] + work[1], work[2] + work[3], work[4]] : work).map((w, i) => { const p = { x: x + gap, w: f && i < 2 ? w - 8 : w }; x = p.x + p.w; return p; });
  return (
    <>
      <Choice value={String(f)} onChange={(v) => setF(v === "true")} options={[{ value: "false", label: "Five small kernels" }, { value: "true", label: "Fused into three" }]} />
      <Svg w={460} h={112} label={`Timeline with ${parts.length} launches`}>
        <rect x={20} y={24} width={420} height={44} rx={4} fill={palette.sunken} />
        {parts.map((p, i) => <g key={i}><rect x={p.x - gap} y={24} width={gap - 1} height={44} {...soft("ochre", true, 0.45)} /><rect x={p.x} y={24} width={p.w} height={44} rx={3} {...soft(f && i < 2 ? "sage" : "clay", true, 0.7)} style={{ transition: "all .4s" }} /></g>)}
        <Label x={x + 6} y={84} anchor="end" size={12} tone="ink" bold>done</Label><rect x={20} y={90} width={12} height={12} rx={2} {...soft("ochre", true, 0.45)} /><Label x={38} y={100} anchor="start" size={11}>launch cost</Label><rect x={120} y={90} width={12} height={12} rx={2} {...soft("clay", true, 0.7)} /><Label x={138} y={100} anchor="start" size={11}>real work (illustrative lengths)</Label>
      </Svg>
    </>
  );
}
