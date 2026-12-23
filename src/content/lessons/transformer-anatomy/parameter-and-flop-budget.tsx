"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Code, Figure, Slider, Stepper, Svg, Box, Arrow, Label, Tex, DataTable, palette, fmt, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice,
} from "@/components/kit";
import { FitsInside } from "@/components/figures/solids";

/* ----------------------------------------------------------------------------
 * Counting helpers
 * ------------------------------------------------------------------------- */
type Cfg = { L: number; d: number; hq: number; hkv: number; dff: number; V: number; tied: boolean };
const PRESETS: Record<"8B" | "70B" | "405B", Cfg> = {
  "8B": { L: 32, d: 4096, hq: 32, hkv: 8, dff: 14336, V: 128256, tied: false },
  "70B": { L: 80, d: 8192, hq: 64, hkv: 8, dff: 28672, V: 128256, tied: false },
  "405B": { L: 126, d: 16384, hq: 128, hkv: 8, dff: 53248, V: 128256, tied: false },
};
function count(c: Cfg) {
  const dh = c.d / c.hq;
  const attn = 2 * c.d * c.hq * dh + 2 * c.d * c.hkv * dh;
  const mlp = 3 * c.d * c.dff;
  const norms = 2 * c.d;
  const layer = attn + mlp + norms;
  const emb = c.V * c.d;
  const head = c.tied ? 0 : c.V * c.d;
  const total = c.L * layer + emb + head + c.d;
  // weights that take part in a matmul for each token (input embedding is a lookup; norms are negligible)
  const matmul = c.L * (attn + mlp) + c.V * c.d;
  return { dh, attn, mlp, norms, layer, emb, head, total, matmul };
}
const n0 = (v: number) => Math.round(v).toLocaleString("en-US");

/* ----------------------------------------------------------------------------
 * 1. Count Llama 3 8B by hand, step by step.
 * ------------------------------------------------------------------------- */
const C8 = count(PRESETS["8B"]);
function CountSteps() {
  const steps = [
    { title: "The embedding table", text: <>One row of 4,096 numbers for each of the 128,256 tokens in the vocabulary: <Tex>{"128{,}256 \\times 4{,}096"}</Tex> = <strong>525,336,576</strong>.</> },
    { title: "One layer: attention", text: <><Tex>{"W_Q"}</Tex> and <Tex>{"W_O"}</Tex>: 4,096 × 4,096 = 16,777,216 each. <Tex>{"W_K"}</Tex> and <Tex>{"W_V"}</Tex>: 4,096 × 1,024 = 4,194,304 each (8 KV heads × 128). Sum: <strong>41,943,040</strong>.</> },
    { title: "One layer: the SwiGLU MLP", text: <>Gate, up and down: 3 × 4,096 × 14,336 = <strong>176,160,768</strong>. Already four times attention.</> },
    { title: "One layer: two RMSNorms", text: <>Two gain vectors of 4,096: <strong>8,192</strong>. One full layer: 41,943,040 + 176,160,768 + 8,192 = <strong>218,112,000</strong>.</> },
    { title: "Stack 32 layers", text: <>32 × 218,112,000 = <strong>6,979,584,000</strong>. The layers are now 87% of the model.</> },
    { title: "Final norm and output head", text: <>One last RMSNorm (4,096) and the output head, a separate 4,096 × 128,256 matrix (Llama 3 does not reuse the embedding table here): <strong>525,336,576</strong>.</> },
    { title: "Total", text: <>525,336,576 + 6,979,584,000 + 4,096 + 525,336,576 = <strong>8,030,261,248</strong>. That is the &quot;8B&quot; in Llama 3 8B.</> },
  ];
  const T = C8.total, W = 620, x0 = 10;
  const segs: { n: string; v: number; tone: Tone; from: number }[] = [
    { n: "embedding", v: C8.emb, tone: "teal", from: 0 },
    { n: "32 × attention", v: 32 * C8.attn, tone: "clay", from: 4 },
    { n: "32 × MLP", v: 32 * C8.mlp, tone: "blue", from: 4 },
    { n: "output head", v: C8.head, tone: "plum", from: 5 },
  ];
  const running = [C8.emb, C8.emb + C8.attn, C8.emb + C8.attn + C8.mlp, C8.emb + C8.layer, C8.emb + 32 * C8.layer, C8.total, C8.total];
  return (
    <Stepper steps={steps} render={(s) => {
      let acc = 0;
      const L1 = C8.layer;
      return (
        <Svg w={640} h={250} label="Llama 3 8B parameters added up piece by piece">
          <Label x={x0} y={22} anchor="start" size={12} tone="ink" bold>One layer ({fmt(L1)} when complete)</Label>
          {[["attention", C8.attn, "clay", 1], ["MLP", C8.mlp, "blue", 2], ["norms", C8.norms, "sage", 3]].map(([nm, v, t, from], k) => {
            const x = x0 + (k === 0 ? 0 : k === 1 ? (C8.attn / L1) * W : ((C8.attn + C8.mlp) / L1) * W);
            const w = ((v as number) / L1) * W;
            return (
              <motion.g key={nm as string} animate={{ opacity: s >= (from as number) && s <= 4 ? 1 : s > 4 ? 0.35 : 0.08 }}>
                <rect x={x} y={32} width={Math.max(w, 2)} height={36} rx={4} fill={palette[t as Tone]} fillOpacity={0.5} />
                {w > 60 && <Label x={x + w / 2} y={55} size={12} tone="ink">{nm as string} {fmt(v as number)}</Label>}
              </motion.g>
            );
          })}
          <Label x={x0} y={104} anchor="start" size={12} tone="ink" bold>Whole model</Label>
          <rect x={x0} y={114} width={W} height={40} rx={6} fill={palette.sunken} />
          {segs.map((g) => {
            const x = x0 + (acc / T) * W, w = (g.v / T) * W;
            acc += g.v;
            const on = s >= g.from;
            return (
              <motion.g key={g.n} initial={false} animate={{ opacity: on ? 1 : 0 }} transition={{ duration: 0.4 }}>
                <rect x={x} y={114} width={w} height={40} fill={palette[g.tone]} fillOpacity={0.55} />
                <Label x={x + w / 2} y={174} size={11} tone="ink">{g.n}</Label>
                <Label x={x + w / 2} y={189} size={11}>{fmt(g.v)}</Label>
              </motion.g>
            );
          })}
          <Label x={320} y={232} size={18} tone="ink" bold>running total: {n0(running[s])}</Label>
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 2. Interactive calculator.
 * ------------------------------------------------------------------------- */
function Calculator() {
  const [c, setC] = useState<Cfg>(PRESETS["8B"]);
  const [preset, setPreset] = useState<string>("8B");
  const set = (k: keyof Cfg) => (v: number) => { setPreset("custom"); setC({ ...c, [k]: v }); };
  const r = count(c);
  const parts = [
    { n: "attention", v: c.L * r.attn, t: "clay" as Tone },
    { n: "MLP", v: c.L * r.mlp, t: "blue" as Tone },
    { n: "embedding + head", v: r.emb + r.head, t: "teal" as Tone },
  ];
  let acc = 0;
  return (
    <div>
      <Choice label="Start from" value={preset} onChange={(p) => { setPreset(p); if (p !== "custom") setC(PRESETS[p as "8B"]); }}
        options={[{ value: "8B", label: "Llama 3 8B" }, { value: "70B", label: "Llama 3 70B" }, { value: "405B", label: "Llama 3.1 405B" }, { value: "custom", label: "custom" }]} />
      <div className="mt-3 space-y-2">
        <Slider label="Layers L" value={c.L} min={1} max={128} onChange={set("L")} />
        <Slider label="Width d" value={c.d} min={1024} max={16384} step={1024} onChange={set("d")} />
        <Slider label="Query heads" value={c.hq} min={8} max={128} step={8} onChange={set("hq")} />
        <Slider label="KV heads" value={c.hkv} min={1} max={c.hq} onChange={set("hkv")} />
        <Slider label="MLP width d_ff" value={c.dff} min={1024} max={57344} step={512} onChange={set("dff")} />
        <Slider label="Vocabulary V" value={c.V} min={32000} max={256000} step={64} onChange={set("V")} />
        <Choice label="Output head" value={c.tied ? "tied" : "separate"} onChange={(v) => { setPreset("custom"); setC({ ...c, tied: v === "tied" }); }}
          options={[{ value: "separate", label: "separate matrix" }, { value: "tied", label: "reuses embedding" }]} />
      </div>
      <Svg w={640} h={80} label="Breakdown of the total parameters">
        {parts.map((p) => {
          const x = 10 + (acc / r.total) * 620, w = (p.v / r.total) * 620;
          acc += p.v;
          return (
            <g key={p.n}>
              <motion.rect y={14} height={34} fill={palette[p.t]} fillOpacity={0.55} animate={{ x, width: w }} transition={{ duration: 0.3 }} />
              {w > 90 && <motion.text animate={{ x: x + w / 2 }} transition={{ duration: 0.3 }} y={36} textAnchor="middle" fontSize={12} fill={palette.ink}>{p.n} {((100 * p.v) / r.total).toFixed(0)}%</motion.text>}
            </g>
          );
        })}
        <Label x={320} y={70} size={11}>head size d / heads = {Number.isInteger(r.dh) ? r.dh : r.dh.toFixed(1)} · per layer: {fmt(r.layer)}</Label>
      </Svg>
      <Stats items={[["Total parameters", fmt(r.total)], ["Exact", n0(r.total)], ["Per layer", fmt(r.layer)], ["BF16 weights", fmt(r.total * 2, "B")]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. FLOPs per token vs context.
 * ------------------------------------------------------------------------- */
function FlopsPerToken() {
  const [m, setM] = useState<"8B" | "70B">("8B");
  const [S, setS] = useState(8192);
  const c = PRESETS[m], r = count(c);
  const wf = 2 * r.matmul;
  const af = (s: number) => 4 * c.L * c.hq * r.dh * s;
  const maxS = 131072, maxF = wf + af(maxS);
  const W = 640, H = 250, L = 60, R = 620, T0 = 20, B = 200;
  const X = (s: number) => L + (s / maxS) * (R - L), Y = (f: number) => B - (f / maxF) * (B - T0);
  const cross = wf / af(1);
  const ticks = [0, 32768, 65536, 98304, 131072];
  return (
    <div>
      <Choice value={m} onChange={setM} options={[{ value: "8B", label: "Llama 3 8B" }, { value: "70B", label: "Llama 3 70B" }]} />
      <Svg w={W} h={H} label="FLOPs per generated token: a flat part from the weights plus a part that grows with context">
        <line x1={L} y1={B} x2={R} y2={B} stroke={palette.line} />
        <line x1={L} y1={T0} x2={L} y2={B} stroke={palette.line} />
        {ticks.map((t) => <Label key={t} x={X(t)} y={B + 16} size={11}>{t === 0 ? "0" : `${t / 1024}K`}</Label>)}
        <Label x={(L + R) / 2} y={B + 36} size={11}>context length (tokens already in the conversation)</Label>
        {[0, 0.5, 1].map((f) => <Label key={f} x={L - 6} y={Y(f * maxF) + 4} anchor="end" size={11}>{f === 0 ? "0" : fmt(f * maxF)}</Label>)}
        <path d={`M ${X(0)} ${Y(0).toFixed(1)} L ${X(maxS).toFixed(1)} ${Y(0).toFixed(1)} L ${X(maxS).toFixed(1)} ${Y(wf).toFixed(1)} L ${X(0)} ${Y(wf).toFixed(1)} Z`} fill={palette.clay} fillOpacity={0.25} />
        <path d={`M ${X(0)} ${Y(wf).toFixed(1)} L ${X(maxS).toFixed(1)} ${Y(wf + af(maxS)).toFixed(1)} L ${X(maxS).toFixed(1)} ${Y(wf).toFixed(1)} Z`} fill={palette.ochre} fillOpacity={0.35} />
        <Label x={X(60000)} y={Y(wf / 2) + 4} anchor="middle" size={12} tone="clay" bold>2 × weights = {fmt(wf)}</Label>
        <Label x={X(124000)} y={Y(wf) - 8} anchor="end" size={12} tone="ochre" bold>attention over the context</Label>
        <motion.line y1={T0} y2={B} stroke={palette.ink} strokeWidth={1} animate={{ x1: X(S), x2: X(S) }} transition={{ duration: 0.15 }} />
        <motion.circle r={5} fill={palette.ochre} animate={{ cx: X(S), cy: Y(wf + af(S)) }} transition={{ duration: 0.15 }} />
      </Svg>
      <Slider label="Context length" value={S} min={0} max={131072} step={1024} onChange={setS} format={(v) => `${(v / 1024).toFixed(0)}K tok`} />
      <Stats items={[["FLOPs per token", fmt(wf + af(S))], ["Attention share", `${((100 * af(S)) / (wf + af(S))).toFixed(0)}%`], ["Attention = weights at", `~${(cross / 1000).toFixed(0)}K tok`], ["H100 time at peak", `${(((wf + af(S)) / 989e12) * 1e6).toFixed(0)} µs`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Bytes per format.
 * ------------------------------------------------------------------------- */
const FORMATS = [
  { n: "FP32", b: 4, t: "plum" as Tone },
  { n: "BF16 / FP16", b: 2, t: "blue" as Tone },
  { n: "FP8 / INT8", b: 1, t: "sage" as Tone },
  { n: "INT4", b: 0.5, t: "ochre" as Tone },
];
function MemoryFormats() {
  const [m, setM] = useState<"8B" | "70B" | "405B">("70B");
  const P = count(PRESETS[m]).total;
  const max = P * 4, scale = 330 / max, gx = 150;
  const gpuX = gx + 80e9 * scale;
  return (
    <div>
      <Choice label="Model" value={m} onChange={setM} options={[{ value: "8B", label: "Llama 3 8B" }, { value: "70B", label: "Llama 3 70B" }, { value: "405B", label: "Llama 3.1 405B" }]} />
      <Svg w={660} h={230} label="Memory needed for the weights in each number format, compared with one 80 GB GPU">
        {gpuX < 640 && (
          <g>
            <line x1={gpuX} y1={20} x2={gpuX} y2={208} stroke={palette.clay} strokeDasharray="5 4" strokeWidth={1.5} />
            <Label x={gpuX} y={222} size={11} tone="clay" bold>80 GB: one H100</Label>
          </g>
        )}
        {FORMATS.map((f, i) => {
          const gb = (P * f.b) / 1e9;
          return (
            <g key={f.n}>
              <Label x={gx - 10} y={44 + i * 44} anchor="end" size={12} tone="ink">{f.n}</Label>
              <Label x={gx - 10} y={58 + i * 44} anchor="end" size={11}>{f.b} byte{f.b === 1 ? "" : "s"} each</Label>
              <motion.rect x={gx} y={30 + i * 44} height={30} rx={5} fill={palette[f.t]} fillOpacity={0.55} animate={{ width: P * f.b * scale }} transition={{ duration: 0.5 }} />
              <motion.text y={50 + i * 44} fontSize={12} fontWeight={600} fill={palette.ink} animate={{ x: gx + P * f.b * scale + 8 }} transition={{ duration: 0.5 }}>
                {gb >= 100 ? gb.toFixed(0) : gb.toFixed(1)} GB · {gb <= 80 ? "fits one H100" : `needs ${Math.ceil(gb / 80)}+ H100s`}
              </motion.text>
            </g>
          );
        })}
        {gpuX >= 640 && <Label x={330} y={222} size={11} tone="clay" bold>Every bar fits in one 80 GB H100 (line is off the right edge)</Label>}
      </Svg>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Mixture of experts: the router picks top-k experts per token.
 * ------------------------------------------------------------------------- */
const MOE_TOKS = ["The", "cat", "ate", "7", "fish"];
const LOGITS = [
  [1.8, 0.2, 0.5, 2.2, 0.1, 0.4, 0.3, 0.9],
  [0.3, 2.4, 0.6, 0.2, 0.4, 1.9, 0.1, 0.5],
  [0.4, 1.2, 2.1, 0.3, 0.2, 0.6, 1.7, 0.4],
  [0.2, 0.1, 0.5, 0.6, 2.6, 0.3, 0.4, 2.0],
  [0.5, 2.0, 0.4, 0.2, 0.3, 2.2, 0.6, 0.1],
];
const softmax = (v: number[]) => { const m = Math.max(...v); const e = v.map((x) => Math.exp(x - m)); const z = e.reduce((a, b) => a + b, 0); return e.map((x) => x / z); };
function MoERouter() {
  const steps = MOE_TOKS.map((t, i) => {
    const p = softmax(LOGITS[i]);
    const top = p.map((v, k) => [v, k] as const).sort((a, b) => b[0] - a[0]).slice(0, 2);
    const z = top[0][0] + top[1][0];
    return {
      title: `Token “${t}”`,
      text: <>The router gives each of the 8 experts a score. The top two are expert {top[0][1] + 1} ({(100 * top[0][0]).toFixed(0)}%) and expert {top[1][1] + 1} ({(100 * top[1][0]).toFixed(0)}%). Only they run; their outputs are blended {(100 * top[0][0] / z).toFixed(0)} : {(100 * top[1][0] / z).toFixed(0)}. The other six do no work for this token.</>,
    };
  });
  return (
    <Stepper steps={steps} render={(s) => {
      const p = softmax(LOGITS[s]);
      const top = p.map((v, k) => [v, k] as const).sort((a, b) => b[0] - a[0]).slice(0, 2).map((x) => x[1]);
      const used = new Set<number>();
      for (let i = 0; i <= s; i++) softmax(LOGITS[i]).map((v, k) => [v, k] as const).sort((a, b) => b[0] - a[0]).slice(0, 2).forEach(([, k]) => used.add(k));
      const ey = (k: number) => 22 + k * 32;
      return (
        <Svg w={660} h={290} label="A router scores eight experts for each token and sends it to the top two">
          <Box x={10} y={118} w={80} h={44} label={MOE_TOKS[s]} sub="token" tone="teal" fill />
          <Arrow x1={92} y1={140} x2={128} y2={140} />
          <Box x={130} y={112} w={84} h={56} label="Router" sub="4,096 × 8" tone="ochre" fill size={13} />
          {p.map((v, k) => {
            const on = top.includes(k);
            return (
              <g key={k}>
                <motion.line x1={216} y1={140} x2={330} y2={ey(k) + 13} stroke={on ? palette.clay : palette.line} initial={false}
                  animate={{ strokeWidth: on ? 2.4 : 0.8, opacity: on ? 1 : 0.4 }} />
                <motion.rect x={330} y={ey(k)} width={150} height={26} rx={6} stroke={on ? palette.clay : palette.line} strokeWidth={on ? 2 : 1} initial={false}
                  animate={{ fill: on ? palette.clay : palette.card, fillOpacity: on ? 0.3 : 1 }} />
                <text x={405} y={ey(k) + 18} textAnchor="middle" fontSize={12} fontWeight={on ? 700 : 400} fill={palette.ink}>expert {k + 1} · {(100 * v).toFixed(0)}%</text>
                {on && <motion.line initial={{ opacity: 0 }} animate={{ opacity: 1 }} x1={482} y1={ey(k) + 13} x2={536} y2={140} stroke={palette.clay} strokeWidth={2} />}
                <circle cx={640} cy={ey(k) + 13} r={7} fill={used.has(k) ? palette.sage : palette.sunken} stroke={palette.line} />
              </g>
            );
          })}
          <circle cx={550} cy={140} r={14} fill={palette.card} stroke={palette.ink} strokeWidth={1.5} />
          <Label x={550} y={146} size={16} tone="ink">+</Label>
          <Label x={550} y={176} size={11}>weighted</Label>
          <Label x={550} y={190} size={11}>blend</Label>
          <Label x={652} y={286} anchor="end" size={11}>green = used so far: {used.size}/8</Label>
          <Label x={330} y={286} anchor="start" size={11}>% = router probability</Label>
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 6. Total vs active parameters.
 * ------------------------------------------------------------------------- */
const MIX = (() => {
  const d = 4096, L = 32, attn = 2 * d * d + 2 * d * 1024, exp = 3 * d * 14336, router = d * 8, norms = 2 * d, V = 32000;
  const emb = 2 * V * d;
  return {
    attn: L * attn, experts: L * 8 * exp, router: L * router, norms: L * norms + d, emb,
    total: L * (attn + 8 * exp + router + norms) + d + emb,
    active: L * (attn + 2 * exp + router + norms) + d + emb,
    activeExperts: L * 2 * exp,
  };
})();
function TotalVsActive() {
  const [m, setM] = useState<"mix" | "ds">("mix");
  const rows = m === "mix"
    ? { total: MIX.total, active: MIX.active, label: "Mixtral 8x7B", note: "8 experts per layer, top-2 · counted from its config" }
    : { total: 671e9, active: 37e9, label: "DeepSeek-V3", note: "256 routed + 1 shared expert per MoE layer, 8 routed active · published figures" };
  const scale = 470 / rows.total;
  const bars = [
    { n: "must be stored", v: rows.total, t: "plum" as Tone },
    { n: "used per token", v: rows.active, t: "clay" as Tone },
  ];
  return (
    <div>
      <Choice value={m} onChange={setM} options={[{ value: "mix", label: "Mixtral 8x7B" }, { value: "ds", label: "DeepSeek-V3" }]} />
      <Svg w={660} h={150} label="Total parameters that must be stored versus active parameters used for each token">
        {bars.map((b, i) => (
          <g key={b.n}>
            <Label x={130} y={44 + i * 50} anchor="end" size={12} tone="ink">{b.n}</Label>
            <motion.rect x={140} y={26 + i * 50} height={30} rx={5} fill={palette[b.t]} fillOpacity={0.55} animate={{ width: Math.max(2, b.v * scale) }} transition={{ duration: 0.6 }} />
            <motion.text y={46 + i * 50} fontSize={13} fontWeight={600} fill={palette.ink} animate={{ x: 148 + b.v * scale }} transition={{ duration: 0.6 }}>{fmt(b.v)}</motion.text>
          </g>
        ))}
        <Label x={330} y={136} size={11}>{rows.label}: {rows.note} · active = {((100 * rows.active) / rows.total).toFixed(1)}% of total</Label>
      </Svg>
      {m === "mix" ? (
        <DataTable head={["Piece", "Count", "Stored", "Used per token"]} rows={[
          ["Attention, 32 layers", "32 × 41.9M", fmt(MIX.attn), fmt(MIX.attn)],
          ["Experts, 32 layers", "32 × 8 × 176.2M", fmt(MIX.experts), `${fmt(MIX.activeExperts)} (2 of 8)`],
          ["Routers", "32 × 4,096 × 8", fmt(MIX.router), fmt(MIX.router)],
          ["Embedding + head", "2 × 32,000 × 4,096", fmt(MIX.emb), fmt(MIX.emb)],
          [<strong key="t">Total</strong>, "", <strong key="a">{fmt(MIX.total)}</strong>, <strong key="b">{fmt(MIX.active)}</strong>],
        ]} />
      ) : (
        <p className="mt-3 text-sm text-soft">
          DeepSeek-V3 has 61 layers; most of its MLPs are MoE layers with many small experts. Its attention is a different design (multi-head latent
          attention, a later chapter), so we take the published totals rather than recount it here. Only about 5.5% of its weights touch any one token.
        </p>
      )}
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 7. Why MoE saves FLOPs but not memory: batching touches most experts.
 * ------------------------------------------------------------------------- */
function ExpertsTouched() {
  const [m, setM] = useState<"mix" | "ds">("mix");
  const [B, setB] = useState(1);
  const E = m === "mix" ? 8 : 256, k = m === "mix" ? 2 : 8;
  const frac = 1 - Math.pow(1 - k / E, B);
  const lit = Math.round(frac * E);
  // deterministic shuffle of expert order
  const order = Array.from({ length: E }, (_, i) => i).sort((a, b) => ((a * 37 + 11) % 97) - ((b * 37 + 11) % 97));
  const rank = new Map(order.map((e, i) => [e, i]));
  const cols = m === "mix" ? 8 : 32, cell = m === "mix" ? 60 : 18;
  const rowsN = Math.ceil(E / cols);
  const x0 = (640 - cols * cell) / 2;
  return (
    <div>
      <Choice value={m} onChange={(v) => { setM(v); setB(1); }} options={[{ value: "mix", label: "Mixtral (8 experts, top-2)" }, { value: "ds", label: "DeepSeek-V3 (256 experts, top-8)" }]} />
      <Svg w={640} h={m === "mix" ? 120 : 200} label="Experts in one layer that at least one token in the batch needs">
        {Array.from({ length: E }).map((_, e) => {
          const on = (rank.get(e) ?? 0) < lit;
          return (
            <motion.rect key={`${m}-${e}`} x={x0 + (e % cols) * cell} y={20 + Math.floor(e / cols) * cell} width={cell - 3} height={cell - 3} rx={3}
              stroke={palette.line} strokeWidth={0.6} initial={false} animate={{ fill: on ? palette.clay : palette.sunken, fillOpacity: on ? 0.6 : 1 }} transition={{ duration: 0.25 }} />
          );
        })}
        <Label x={320} y={20 + rowsN * cell + 18} size={11}>each square is one expert in one layer · lit = needed by at least one token in the batch (random routing assumed)</Label>
      </Svg>
      <Slider label="Tokens in the batch" value={B} min={1} max={m === "mix" ? 32 : 256} onChange={setB} />
      <Stats items={[["Compute per token", `${k} of ${E} experts`], ["Experts that must be read", `${lit} of ${E}`], ["Share of expert weights read", `${(100 * frac).toFixed(0)}%`]]} />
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
        You now know every part of a transformer layer. That means you can do something that sounds hard but is really just careful counting:
        take a model&apos;s settings, and work out how many parameters it has, how much arithmetic one token costs, and how much memory it needs.
        These three numbers decide which GPU a model needs, how fast it can possibly run and what it costs to serve, so every later chapter leans on them.
        We will count Llama 3 8B by hand, scale up to 70B, and then meet a model that breaks the usual rules: the mixture of experts.
      </p>

      <h2>The recipe card</h2>
      <p>
        Every open model ships with a small settings file, usually <code>config.json</code>. Here are the lines that matter for Llama 3 8B. Everything
        in this chapter follows from these few numbers.
      </p>
      <Code title="config.json (Llama 3 8B, relevant lines)">{`
"hidden_size": 4096,            // d: numbers per token vector
"num_hidden_layers": 32,        // L
"num_attention_heads": 32,      // query heads (128 numbers each)
"num_key_value_heads": 8,       // KV heads (grouped-query attention)
"intermediate_size": 14336,     // d_ff: MLP hidden width
"vocab_size": 128256,           // V
"tie_word_embeddings": false    // output head is its own matrix
`}</Code>

      <h2>Counting Llama 3 8B by hand</h2>
      <p>
        A parameter is one learned number. Every weight matrix with shape <Tex>{"a \\times b"}</Tex> holds <Tex>{"a \\cdot b"}</Tex> of them. So we just
        walk through the model you built in this lesson and multiply.
      </p>
      <Figure title="Count one layer, then all 32" caption="Step through the count. The top bar fills in one layer; the bottom bar shows the whole model. Notice how the 32 layers (mostly MLP) swamp everything else.">
        <CountSteps />
      </Figure>
      <p>As one formula, with <Tex>{"d_h = d / h_q"}</Tex> the head size:</p>
      <Tex block>{"N = \\underbrace{V d}_{\\text{embedding}} + L\\Bigl(\\underbrace{2 d \\cdot h_q d_h + 2 d \\cdot h_{kv} d_h}_{\\text{attention}} + \\underbrace{3\\,d\\,d_{ff}}_{\\text{MLP}} + 2d\\Bigr) + d + \\underbrace{V d}_{\\text{output head}}"}</Tex>
      <p>
        Our count gives 8,030,261,248, which matches the roughly 8.0B that Meta reports. Now try it yourself: move any slider and the total updates.
      </p>
      <Figure title="Build a model and count its weights" caption="The calculator reproduces the official sizes for all three presets. Try: halve the KV heads (tiny change), or double d_ff (big change). Which settings move the total most?">
        <Calculator />
      </Figure>

      <h3>Scaling up: Llama 3 70B</h3>
      <p>
        Pick the 70B preset above. The recipe is identical; only the numbers change: width doubles to 8,192, layers go from 32 to 80, and the MLP width
        doubles to 28,672. Because each matrix grows with <Tex>{"d \\times d"}</Tex> (or <Tex>{"d \\times d_{ff}"}</Tex>), doubling the width roughly
        <em> quadruples</em> each layer: 218M per layer becomes 856M. Times 80 layers, plus about 2.1B for embedding and head, gives about <strong>70.6B</strong>.
      </p>
      <DataTable head={["", "Llama 3 8B", "Llama 3 70B"]} rows={[
        ["Layers × width", "32 × 4,096", "80 × 8,192"],
        ["Attention per layer", "41.9M", "151.0M"],
        ["MLP per layer", "176.2M", "704.6M"],
        ["Embedding + head", "1.05B (13%)", "2.10B (3%)"],
        ["Total", "≈ 8.03B", "≈ 70.6B"],
      ]} />
      <p>
        Notice the embedding share shrinks as models grow: the vocabulary is the same 128,256 tokens, but the layers multiply. In big models, almost every
        parameter lives in the layers, and most of those in the MLPs.
      </p>

      <Quiz
        q="You double the number of layers in Llama 3 8B and change nothing else. Roughly how many parameters does it have now?"
        choices={["About 16B", "About 15B", "About 32B", "About 9B"]}
        answer={1}
        explain="Only the layers double: 6.98B becomes 13.96B. The embedding and output head (1.05B) stay the same, so the total is about 15.0B, not 16B."
      />

      <h2>FLOPs per token: about two per parameter</h2>
      <p>
        Now the arithmetic. From <em>Counting FLOPs and bytes</em>: when a token&apos;s vector goes through a weight matrix, each weight is used in exactly one
        multiply and one add. That is 2 FLOPs per weight. So for one token:
      </p>
      <Tex block>{"\\text{FLOPs per token} \\approx 2 \\times N_{\\text{matmul}} \\;+\\; \\underbrace{4 \\cdot L \\cdot d \\cdot S}_{\\text{attention over } S \\text{ past tokens}}"}</Tex>
      <p>
        <Tex>{"N_{\\text{matmul}}"}</Tex> is every weight that takes part in a matrix multiply. That excludes the embedding table: looking up a row is a copy,
        not arithmetic. For Llama 3 8B that is 7.5B weights, so about <strong>15 GFLOP per token</strong>. The second term is the one you met in the
        multi-head attention chapter: comparing the new token&apos;s query with every past key and mixing every past value, in every layer. It has no weights
        at all, and it grows with the context length <Tex>{"S"}</Tex>.
      </p>
      <Figure title="Twice the parameters is a good estimate" caption="Drag the context length. For short chats the weights dominate and “2 × parameters” is a fine estimate. For very long contexts the attention term catches up: around 29K tokens for 8B, 53K for 70B.">
        <FlopsPerToken />
      </Figure>
      <p>
        A worked example. Reading a 1,000-token prompt (prefill) on Llama 3 8B costs about <Tex>{"1{,}000 \\times 15"}</Tex> GFLOP = 15 TFLOP (attention adds
        only a few percent at this length). An H100 does about 989 TFLOP/s of dense BF16 at best, so the floor is about 15 ms. Real kernels reach some fraction
        of peak, so expect more. During decode, each new token costs only 15 GFLOP, about 15 µs of arithmetic, yet in practice it takes milliseconds. The
        next lesson explains why: the bytes, not the FLOPs, set the pace.
      </p>
      <Callout kind="warn">
        The 2-FLOPs-per-parameter rule is for running the model (a forward pass). Training also runs a backward pass and costs roughly 3 times as much per
        token. And all these numbers are lower bounds on time: no real kernel reaches peak throughput.
      </Callout>

      <h2>Memory: parameters × bytes per parameter</h2>
      <p>
        To run a model, every weight must sit in GPU memory. The size is simply parameters × bytes per number, using the formats from the
        <em> Numbers inside the machine</em> lesson. Llama 3 8B in BF16 is 8.03B × 2 bytes ≈ <strong>16 GB</strong>. Llama 3 70B in BF16 is about
        <strong> 141 GB</strong>: too big for one 80 GB H100.
      </p>

      <Figure title="Will the model fit inside the GPU?" caption="Drag to turn. The grey cube is the 80 GB memory of one H100. All volumes are to scale."><FitsInside /></Figure>
      <Figure title="Halve the bits, halve the memory" caption="Pick a model and compare formats. The dashed line is one 80 GB H100. Each halving of bytes per number halves the memory, which is the whole appeal of quantization (Part D).">
        <MemoryFormats />
      </Figure>
      <p>
        Two cautions. First, this is weights only. The KV cache (128 KiB per token for Llama 3 8B) and working buffers come on top, and for long contexts
        and big batches they can rival the weights. Second, 4-bit formats store a few extra scale numbers alongside the weights, so real INT4 files are a
        little bigger than half a byte per parameter.
      </p>
      <Picture>
        <p>
          Keep three numbers per model in your head: <strong>N</strong> parameters; <strong>2N</strong> FLOPs per token (plus attention for long contexts);
          and <strong>N × bytes</strong> of memory, which must also be <em>read</em> for each decode step. For Llama 3 70B in BF16: 70B, 140 GFLOP, 141 GB.
        </p>
      </Picture>

      <h2>Mixture of experts: a bigger model that does less work</h2>
      <p>
        Here is a tempting idea. Most of the parameters are in the MLPs, and every token runs through all of them. But does a token about cooking really
        need the same detectors as a token of Python code? What if we had <em>many</em> MLPs, and each token used only a few of them?
      </p>
      <p>
        That is a <strong>mixture of experts</strong> (MoE). In each layer, the single MLP is replaced by <Tex>{"E"}</Tex> smaller or equal-sized MLPs called
        <strong> experts</strong>, plus a tiny <strong>router</strong>: a <Tex>{"d \\times E"}</Tex> matrix that scores each expert for the current token.
        The token goes to the top <Tex>{"k"}</Tex> scorers only, and their outputs are blended using the router&apos;s scores. Attention is unchanged. (This is a first look, to see what it does to the count. Part D has a whole chapter on how it works inside.)
      </p>
      <Figure title="Each token wakes two experts" caption="Step through a short sentence. Each token lights up a different pair of experts. Watch the dots on the right: after only five tokens, most experts have been used by someone.">
        <MoERouter />
      </Figure>
      <Analogy title="Think of it like a hospital">
        <p>
          A hospital has many specialists, but each patient sees only one or two of them, chosen at the front desk (the router). The hospital must pay
          to keep every specialist on staff (memory), but each visit only takes two specialists&apos; time (compute). Where it breaks: the experts are not
          neat medical specialities. Training decides what each one handles, and the split is often about word patterns more than topics.
        </p>
      </Analogy>

      <h3>Total vs active parameters</h3>
      <p>
        An MoE model has two sizes. <strong>Total</strong> parameters are everything that must be stored. <strong>Active</strong> parameters are what one
        token actually computes with. Let us count Mixtral 8x7B, which uses the same layer shapes as our 8B model (d = 4,096, 32 layers, 8 KV heads,{" "}
        <Tex>{"d_{ff}"}</Tex> = 14,336), a 32,000-token vocabulary, and <strong>8 experts per layer with top-2 routing</strong>.
      </p>
      <Figure title="Large on disk, small per token" caption="Toggle between the two models. Mixtral stores 46.7B parameters but uses about 12.9B per token, matching Mistral's published figures. DeepSeek-V3 goes much further: 671B stored, 37B used.">
        <TotalVsActive />
      </Figure>
      <p>
        So Mixtral computes like a 13B model (about 2 × 12.75B ≈ 25.5 GFLOP per token, leaving out the embedding lookup) while having the capacity of a
        47B model. Note the name: &quot;8x7B&quot; is not 56B, because the 8 experts share the attention, embedding and head; only the MLPs are copied.
      </p>

      <h3>Why MoE saves FLOPs but not memory</h3>
      <p>
        Two reasons, one obvious and one subtle. The obvious one: you do not know in advance which experts the next token will need, so <em>all</em> of
        them must sit in GPU memory. Mixtral in BF16 is about 93 GB, more than one H100, even though each token only touches a quarter of its experts.
      </p>
      <p>
        The subtle one is batching. A server processes many users&apos; tokens at once, and each picks its own experts. Even if one token touches 2 of 8,
        a batch of a few dozen tokens almost certainly touches every expert, so every expert&apos;s weights are read from memory in that step anyway.
      </p>
      <Figure title="A few users wake nearly all experts" caption="Increase the batch. For Mixtral, just 8 tokens already need about 90% of the experts. DeepSeek-V3's many small experts hold out longer, but by a couple of hundred tokens nearly all of them are needed too.">
        <ExpertsTouched />
      </Figure>
      <Callout>
        A mixture-of-experts model cuts <strong>FLOPs per token</strong> to its active parameters, but its <strong>memory</strong> is set by its total
        parameters, and at realistic batch sizes it reads most of those bytes every step. MoE trades memory for compute.
      </Callout>

      <Quiz
        q="DeepSeek-V3 has 671B total and 37B active parameters. Stored in FP8 (1 byte each), roughly how much memory do its weights need, and how many FLOPs does one token cost (ignoring attention over the context)?"
        choices={["37 GB and about 1.3 TFLOP", "671 GB and about 74 GFLOP", "37 GB and about 74 GFLOP", "671 GB and about 1.3 TFLOP"]}
        answer={1}
        explain="Memory follows the total: 671B × 1 byte ≈ 671 GB, several GPUs' worth. Compute follows the active parameters: about 2 × 37B ≈ 74 GFLOP per token, like a mid-sized dense model."
      />

      <Recap items={[
        <>A model&apos;s size follows from a handful of config numbers: <Tex>{"N = 2Vd + L(\\text{attn} + 3 d\\, d_{ff} + 2d)"}</Tex> (untied head).</>,
        <>Llama 3 8B: 525M embedding + 32 × 218M layers + 525M head ≈ <strong>8.03B</strong>. Llama 3 70B ≈ <strong>70.6B</strong>. Most of it is MLP.</>,
        <>FLOPs per token ≈ <strong>2 × parameters</strong> used in matmuls (about 15 GFLOP for 8B), plus <Tex>{"4LdS"}</Tex> for attention, which matters at long context.</>,
        <>Memory = parameters × bytes: 8B is 16 GB in BF16, 70B is 141 GB (more than one H100). KV cache comes on top.</>,
        <><strong>Mixture of experts</strong>: a router sends each token to the top-k of E expert MLPs. Mixtral 8x7B: 46.7B total, 12.9B active. DeepSeek-V3: 671B total, 37B active.</>,
        <>MoE saves FLOPs, not memory: all experts must be stored, and a batch quickly touches nearly all of them.</>,
      ]} />
      <p>
        That completes the picture of what is inside a transformer: you can now follow a sentence from text to tokens, through every layer, to a
        score for each possible next token, and count what the trip costs.
      </p>
      <p>Next: <em>From scores to the next word</em>, because a list of scores is not an answer until something picks a token from it.</p>
    </>
  );
}
