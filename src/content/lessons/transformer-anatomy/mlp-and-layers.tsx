"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Box, Arrow, Label, Tex, palette, fmt, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Term, usePlay,
} from "@/components/kit";
import { Picture3D } from "@/components/kit/picture3d";

const silu = (z: number) => z / (1 + Math.exp(-z));

/* ----------------------------------------------------------------------------
 * 1. Attention talks between tokens; the MLP works on each token alone.
 * ------------------------------------------------------------------------- */
const WORDS = ["The", "cat", "sat", "on", "the", "mat"];
function TalkVsThink() {
  const [mode, setMode] = useState<"attn" | "mlp">("attn");
  const xs = WORDS.map((_, i) => 60 + i * 108);
  return (
    <div>
      <Choice value={mode} onChange={setMode} options={[{ value: "attn", label: "Attention: tokens talk" }, { value: "mlp", label: "MLP: each token thinks alone" }]} />
      <Svg w={680} h={230} label="Attention connects tokens with each other; the MLP processes each token separately with the same weights">
        {mode === "attn" && WORDS.map((_, i) => WORDS.map((__, j) => j < i && (
          <motion.path key={`${i}-${j}`} initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 0.55 }} transition={{ duration: 0.6, delay: i * 0.08 }}
            d={`M ${xs[j]} 70 Q ${((xs[i] + xs[j]) / 2).toFixed(1)} ${(70 - 18 - (i - j) * 9).toFixed(1)} ${xs[i]} 70`} fill="none" stroke={palette.clay} strokeWidth={1.6} />
        )))}
        {WORDS.map((w, i) => (
          <g key={w + i}>
            <rect x={xs[i] - 40} y={74} width={80} height={36} rx={8} fill={palette.card} stroke={palette.teal} strokeWidth={1.5} />
            <text x={xs[i]} y={97} textAnchor="middle" fontSize={14} fontWeight={600} fill={palette.ink}>{w}</text>
            {mode === "mlp" && (
              <motion.g initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}>
                <line x1={xs[i]} y1={112} x2={xs[i]} y2={136} stroke={palette.muted} strokeWidth={1.5} markerEnd="url(#arrow)" />
                <rect x={xs[i] - 40} y={140} width={80} height={40} rx={8} fill={palette.blue} fillOpacity={0.18} stroke={palette.blue} strokeWidth={1.5} />
                <text x={xs[i]} y={165} textAnchor="middle" fontSize={13} fontWeight={600} fill={palette.ink}>MLP</text>
              </motion.g>
            )}
          </g>
        ))}
        <Label x={340} y={218} size={12}>
          {mode === "attn" ? "Each word reads from the words before it. This is the only place words exchange information." : "Same MLP weights, applied to each word separately. No word sees any other word here."}
        </Label>
      </Svg>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Expand → activate → shrink, as a bank of pattern detectors.
 * ------------------------------------------------------------------------- */
const DET = [
  { n: "is a place", w: "→ “location” direction" },
  { n: "in France", w: "→ French, Europe" },
  { n: "is food", w: "→ edible, tasty" },
  { n: "is yellow", w: "→ colour: yellow" },
  { n: "is a number", w: "→ counting, digits" },
  { n: "is a capital", w: "→ government, big city" },
];
const PRE: Record<string, number[]> = {
  Paris: [2.1, 2.6, -1.5, -0.8, -2.0, 1.8],
  banana: [-1.2, -0.9, 2.4, 1.9, -1.6, -1.4],
  seven: [-1.0, -1.3, -1.1, -0.6, 2.7, -0.9],
};
const INV: Record<string, number[]> = { Paris: [0.9, -0.4, 0.7, 0.2], banana: [-0.6, 0.8, -0.2, 0.5], seven: [0.1, 0.3, -0.9, -0.7] };
const WRITE = [[0.5, 0.1, 0.2, -0.1], [0.3, -0.2, 0.4, 0.2], [-0.3, 0.5, 0.0, 0.2], [-0.1, 0.3, -0.1, 0.4], [0.0, -0.1, -0.5, -0.3], [0.4, 0.0, 0.3, -0.2]];

function ExpandShrink() {
  const [tok, setTok] = useState<"Paris" | "banana" | "seven">("Paris");
  const pre = PRE[tok], act = pre.map(silu);
  const out = [0, 1, 2, 3].map((c) => act.reduce((a, v, k) => a + v * WRITE[k][c], 0));
  const steps = [
    { title: "One token's vector arrives", text: <>After attention, the vector for <strong>{tok}</strong> already holds what it gathered from other words. Here we draw it with 4 numbers; in Llama 3 8B it has 4,096.</> },
    { title: "Expand: score many pattern detectors", text: <>The first matrix compares the vector with many learned patterns at once, one dot product each. The hidden layer is <em>wider</em> than the input: here 6 detectors for 4 inputs; in Llama 3 8B, 14,336 for 4,096 (3.5×).</> },
    { title: "Activate: keep only the detectors that fire", text: <>A bend (here SiLU, close to ReLU) squashes negative scores to almost zero. Only detectors that really match stay on. For <strong>{tok}</strong> that is: {DET.filter((_, k) => act[k] > 0.5).map((d) => d.n).join(", ")}.</> },
    { title: "Shrink: each active detector writes its note", text: <>The second matrix maps back to the original width. Each detector owns one column of it: a little vector it adds in proportion to how strongly it fired. The sum is the MLP&apos;s output, added back onto the token&apos;s vector.</> },
  ];
  const dy = (k: number) => 38 + k * 38;
  return (
    <div>
      <Choice label="Token" value={tok} onChange={setTok} options={[{ value: "Paris", label: "Paris" }, { value: "banana", label: "banana" }, { value: "seven", label: "seven" }]} />
      <Stepper steps={steps} render={(s) => (
        <Svg w={680} h={280} label="An MLP as a bank of pattern detectors: expand to many detectors, keep those that fire, write their notes back">
          <Label x={50} y={22} size={12} tone="ink" bold>input (d)</Label>
          {INV[tok].map((v, i) => (
            <g key={i}>
              <rect x={30} y={70 + i * 40} width={40} height={34} rx={5} fill={palette.teal} fillOpacity={0.1 + Math.abs(v) * 0.5} stroke={palette.line} />
              <text x={50} y={92 + i * 40} textAnchor="middle" fontSize={12} fill={palette.ink}>{v.toFixed(1)}</text>
            </g>
          ))}
          {s >= 1 && INV[tok].map((_, i) => DET.map((__, k) => (
            <motion.line key={`a${i}${k}`} x1={72} y1={87 + i * 40} x2={178} y2={dy(k) + 15} stroke={palette.clay} strokeWidth={0.8}
              initial={{ opacity: 0 }} animate={{ opacity: s === 1 ? 0.5 : 0.15 }} />
          )))}
          <Label x={250} y={22} size={12} tone="ink" bold>hidden (wider)</Label>
          {DET.map((d, k) => {
            const on = s >= 2 ? act[k] > 0.5 : true;
            const v = s >= 2 ? act[k] : pre[k];
            return (
              <motion.g key={k} animate={{ opacity: s >= 1 ? (on ? 1 : 0.35) : 0.2 }}>
                <motion.rect x={180} y={dy(k)} width={60} height={30} rx={5} stroke={palette.line}
                  animate={{ fill: v > 0.5 ? palette.clay : palette.sunken, fillOpacity: v > 0.5 ? Math.min(0.85, 0.2 + v * 0.22) : 1 }} />
                <text x={210} y={dy(k) + 20} textAnchor="middle" fontSize={12} fill={palette.ink}>{s >= 1 ? v.toFixed(1) : "?"}</text>
                <text x={248} y={dy(k) + 20} fontSize={12} fill={palette.ink}>{d.n}</text>
              </motion.g>
            );
          })}
          {s >= 3 && DET.map((d, k) => act[k] > 0.5 && (
            <motion.g key={`w${k}`} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: k * 0.1 }}>
              <line x1={340} y1={dy(k) + 15} x2={520} y2={170} stroke={palette.blue} strokeWidth={1.4} opacity={0.6} />
              <text x={350} y={dy(k) + 12} fontSize={11} fill={palette.blue}>{d.w}</text>
            </motion.g>
          ))}
          <Label x={590} y={22} size={12} tone="ink" bold>output (d)</Label>
          {out.map((v, i) => (
            <motion.g key={i} animate={{ opacity: s >= 3 ? 1 : 0.2 }}>
              <rect x={570} y={90 + i * 40} width={40} height={34} rx={5} fill={palette.blue} fillOpacity={s >= 3 ? 0.1 + Math.min(0.7, Math.abs(v) * 0.4) : 0.05} stroke={palette.line} />
              <text x={590} y={112 + i * 40} textAnchor="middle" fontSize={12} fill={palette.ink}>{s >= 3 ? v.toFixed(1) : "?"}</text>
            </motion.g>
          ))}
          {s >= 3 && <Label x={590} y={268} size={11}>added to the stream</Label>}
        </Svg>
      )} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. SwiGLU: three matrices.
 * ------------------------------------------------------------------------- */
function SwiGLUDiagram() {
  const [n, btn] = usePlay();
  const play = n > 0;
  return (
    <div>
      <Svg w={680} h={230} label="SwiGLU: gate and up projections widen to 14336, multiply elementwise, then the down projection shrinks back to 4096">
        <Box x={10} y={90} w={70} h={50} label="x" sub="4,096" tone="teal" fill />
        <Arrow x1={82} y1={105} x2={140} y2={55} /><Arrow x1={82} y1={125} x2={140} y2={175} />
        <Box x={145} y={30} w={150} h={50} label="W_gate" sub="4,096 → 14,336" tone="clay" fill size={13} />
        <Box x={145} y={150} w={150} h={50} label="W_up" sub="4,096 → 14,336" tone="blue" fill size={13} />
        <Arrow x1={297} y1={55} x2={325} y2={55} />
        <Box x={330} y={35} w={70} h={40} label="SiLU" tone="plum" fill size={12} />
        <Arrow x1={402} y1={58} x2={437} y2={103} /><Arrow x1={297} y1={175} x2={437} y2={125} />
        <circle cx={452} cy={115} r={16} fill={palette.card} stroke={palette.ink} strokeWidth={1.5} />
        <Label x={452} y={121} size={17} tone="ink">×</Label>
        <Label x={452} y={152} size={11}>14,336</Label>
        <Arrow x1={469} y1={115} x2={500} y2={115} />
        <Box x={505} y={90} w={110} h={50} label="W_down" sub="14,336 → 4,096" tone="sage" fill size={13} />
        <Arrow x1={617} y1={115} x2={640} y2={115} />
        <Label x={658} y={120} size={13} tone="ink" bold>out</Label>
        <Label x={340} y={222} size={11}>Three matrices of 4,096 × 14,336 each ≈ 58.7M numbers apiece, 176M per layer.</Label>
        <motion.g key={`g${n}`}>
          <Packet2 play={play} pts={[[80, 115], [220, 55], [365, 55], [452, 115], [560, 115], [650, 115]]} tone="clay" />
          <Packet2 play={play} pts={[[80, 115], [220, 175], [330, 160], [452, 115], [560, 115], [650, 115]]} tone="blue" />
        </motion.g>
      </Svg>
      <div className="mt-2">{btn}</div>
    </div>
  );
}
function Packet2({ pts, play, tone }: { pts: [number, number][]; play: boolean; tone: Tone }) {
  return (
    <motion.circle r={6} fill={palette[tone]} stroke="var(--card-strong)" strokeWidth={1.5} initial={{ cx: pts[0][0], cy: pts[0][1], opacity: 0 }}
      animate={play ? { cx: pts.map((p) => p[0]), cy: pts.map((p) => p[1]), opacity: [1, 1, 1, 1, 1, 0] } : { opacity: 0 }}
      transition={{ duration: 2.2, ease: "easeInOut" }} />
  );
}

function GateDemo() {
  const [z, setZ] = useState(1.5);
  const [u, setU] = useState(2);
  const W = 640, H = 210, L = 40, R = 300, T0 = 20, B = 180;
  const X = (v: number) => L + ((v + 4) / 8) * (R - L), Y = (v: number) => B - ((v + 1) / 5) * (B - T0);
  const path = Array.from({ length: 81 }, (_, i) => -4 + i * 0.1).map((v, i) => `${i ? "L" : "M"} ${X(v).toFixed(1)} ${Y(silu(v)).toFixed(1)}`).join(" ");
  const relu = Array.from({ length: 81 }, (_, i) => -4 + i * 0.1).map((v, i) => `${i ? "L" : "M"} ${X(v).toFixed(1)} ${Y(Math.max(0, v)).toFixed(1)}`).join(" ");
  const g = silu(z), out = g * u;
  return (
    <div>
      <Svg w={W} h={H} label="The SiLU curve and how the gate value scales the up value">
        <line x1={L} y1={Y(0)} x2={R} y2={Y(0)} stroke={palette.line} />
        <line x1={X(0)} y1={T0} x2={X(0)} y2={B} stroke={palette.line} />
        <path d={relu} fill="none" stroke={palette.muted} strokeDasharray="4 4" strokeWidth={1.5} />
        <path d={path} fill="none" stroke={palette.plum} strokeWidth={2.5} />
        <circle cx={X(z)} cy={Y(g)} r={6} fill={palette.clay} />
        <Label x={L + 4} y={T0 + 10} anchor="start" size={11} tone="plum" bold>solid: SiLU(z)</Label>
        <Label x={L + 4} y={T0 + 26} anchor="start" size={11}>dashed: ReLU</Label>
        <Label x={(L + R) / 2} y={B + 22} size={11}>gate score z (from W_gate)</Label>
        <Label x={480} y={40} size={13} tone="ink" bold>one hidden channel</Label>
        <Label x={480} y={74} size={13} tone="ink">gate = SiLU({z.toFixed(1)}) = {g.toFixed(2)}</Label>
        <Label x={480} y={100} size={13} tone="ink">up value u = {u.toFixed(1)}</Label>
        <motion.rect x={380} y={120} height={30} rx={6} fill={palette.sage} fillOpacity={0.5} animate={{ width: Math.min(200, Math.abs(out) * 25) }} />
        <Label x={480} y={175} size={14} tone="ink" bold>passes on: {g.toFixed(2)} × {u.toFixed(1)} = {out.toFixed(2)}</Label>
        <Label x={480} y={197} size={11}>{g < 0.1 ? "gate nearly shut: this channel is silenced" : g > 0.9 * Math.max(z, 0.01) ? "gate open: the up value flows through" : "gate half open"}</Label>
      </Svg>
      <div className="space-y-2">
        <Slider label="Gate score z" value={z} min={-4} max={4} step={0.1} onChange={setZ} format={(v) => v.toFixed(1)} />
        <Slider label="Up value u" value={u} min={-4} max={4} step={0.1} onChange={setU} format={(v) => v.toFixed(1)} />
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. RMSNorm, interactive.
 * ------------------------------------------------------------------------- */
const V0 = [0.8, -1.2, 0.5, 2.0, -0.3, 1.1, -0.7, 0.4];
const GAIN = [1.0, 1.2, 0.6, 1.0, 1.4, 0.9, 1.0, 0.8];
function RMSNormDemo() {
  const [scale, setScale] = useState(1);
  const [spike, setSpike] = useState(0);
  const [gain, setGain] = useState<"off" | "on">("off");
  const v = V0.map((x, i) => x * scale + (i === 3 ? spike : 0));
  const rms = Math.sqrt(v.reduce((a, x) => a + x * x, 0) / v.length + 1e-5);
  const n = v.map((x, i) => (x / rms) * (gain === "on" ? GAIN[i] : 1));
  const bars = (x0: number, vals: number[], lim: number, tone: Tone, title: string) => {
    const mid = 120, k = 80 / lim;
    return (
      <g>
        <Label x={x0 + 140} y={24} size={12} tone="ink" bold>{title}</Label>
        <line x1={x0} y1={mid} x2={x0 + 280} y2={mid} stroke={palette.line} />
        {vals.map((x, i) => {
          const hgt = Math.min(Math.abs(x) * k, 84), clipped = Math.abs(x) * k > 84;
          return (
            <g key={i}>
              <motion.rect x={x0 + 8 + i * 34} width={24} rx={3} fill={palette[tone]} fillOpacity={0.6}
                animate={{ y: x >= 0 ? mid - hgt : mid, height: Math.max(hgt, 1) }} transition={{ duration: 0.25 }} />
              {clipped && <Label x={x0 + 20 + i * 34} y={x >= 0 ? 32 : 220} size={11} tone="clay" bold>{x >= 0 ? "▲" : "▼"}</Label>}
              <text x={x0 + 20 + i * 34} y={x >= 0 ? Math.min(mid + 16, 222) : mid - 6} textAnchor="middle" fontSize={11} fill={palette.muted}>{x.toFixed(1)}</text>
            </g>
          );
        })}
      </g>
    );
  };
  return (
    <div>
      <Svg w={640} h={230} label="A vector before and after RMSNorm. Scaling the input changes the left bars but not the right ones">
        {bars(10, v, 3, "ochre", "before: the token's vector")}
        {bars(350, n, 3, "sage", "after RMSNorm")}
        <Label x={320} y={125} size={18} tone="ink">→</Label>
      </Svg>
      <div className="space-y-2">
        <Slider label="Scale whole vector" value={scale} min={0.1} max={20} step={0.1} onChange={setScale} format={(v) => `×${v.toFixed(1)}`} />
        <Slider label="Spike one number" value={spike} min={-10} max={30} step={0.5} onChange={setSpike} format={(v) => (v >= 0 ? "+" : "") + v.toFixed(1)} />
        <Choice label="Learned gain g" value={gain} onChange={setGain} options={[{ value: "off", label: "all 1s" }, { value: "on", label: "trained values" }]} />
      </div>
      <Stats items={[["RMS before", rms.toFixed(2)], ["RMS after", Math.sqrt(n.reduce((a, x) => a + x * x, 0) / n.length).toFixed(2)], ["Extra weights", "one gain per dimension"]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. The residual stream as a running ledger.
 * ------------------------------------------------------------------------- */
const LEDGER: { n: string; tone: Tone; v: number[] }[] = [
  { n: "embedding of “bank”", tone: "teal", v: [0.9, -0.4, 0.6, 0.0, 0.3, -0.2] },
  { n: "+ attention, layer 1", tone: "clay", v: [0.0, 0.3, 0.0, 0.5, 0.0, 0.1] },
  { n: "+ MLP, layer 1", tone: "blue", v: [0.2, 0.0, -0.3, 0.0, 0.4, 0.0] },
  { n: "+ attention, layer 2", tone: "clay", v: [0.0, 0.0, 0.1, 0.6, 0.0, -0.3] },
  { n: "+ MLP, layer 2", tone: "blue", v: [-0.1, 0.5, 0.0, 0.2, 0.0, 0.4] },
];
function ResidualLedger() {
  const steps = [
    { title: "Start: the token's embedding", text: <>The stream starts as the embedding of the word <strong>bank</strong>. It could mean a river bank or a money bank; nothing has been decided yet.</> },
    { title: "Attention adds a note", text: <>Attention in layer 1 notices the word <em>river</em> earlier in the sentence and <strong>adds</strong> a small vector. It does not overwrite anything: the original embedding is still in there.</> },
    { title: "The MLP adds a note", text: <>The MLP reads the stream (embedding + attention note) and adds its own: facts it associates with a river bank.</> },
    { title: "Layer 2 adds more", text: <>The next layer&apos;s attention reads the <em>sum so far</em> and adds again. Each sublayer writes only a small change.</> },
    { title: "The stream is the sum of every note", text: <>After all layers, the token&apos;s vector is literally the embedding plus every sublayer&apos;s contribution. The last row is what the next layer (or the output head) sees.</> },
  ];
  return (
    <Stepper steps={steps} render={(s) => {
      const sum = [0, 1, 2, 3, 4, 5].map((c) => LEDGER.slice(0, s + 1).reduce((a, r) => a + r.v[c], 0));
      const cell = 52, x0 = 220;
      return (
        <Svg w={600} h={330} label="A ledger: each sublayer adds a row of small changes; the stream is the running sum">
          {[0, 1, 2, 3, 4, 5].map((c) => <Label key={c} x={x0 + c * cell + cell / 2} y={24} size={11}>dim {c + 1}</Label>)}
          {LEDGER.map((r, i) => (
            <motion.g key={i} animate={{ opacity: i <= s ? 1 : 0.12 }} transition={{ duration: 0.35 }}>
              <Label x={x0 - 10} y={58 + i * 44} anchor="end" size={12} tone={i === s ? "ink" : "muted"} bold={i === s}>{r.n}</Label>
              {r.v.map((v, c) => (
                <g key={c}>
                  <rect x={x0 + c * cell} y={36 + i * 44} width={cell - 4} height={36} rx={5} fill={palette[r.tone]} fillOpacity={v === 0 ? 0.04 : 0.12 + Math.abs(v) * 0.5}
                    stroke={i === s ? palette[r.tone] : palette.line} strokeWidth={i === s ? 1.6 : 0.6} />
                  <text x={x0 + c * cell + (cell - 4) / 2} y={59 + i * 44} textAnchor="middle" fontSize={12} fill={palette.ink}>{v === 0 ? "·" : (v > 0 ? "+" : "") + v.toFixed(1)}</text>
                </g>
              ))}
            </motion.g>
          ))}
          <line x1={x0} y1={260} x2={x0 + 6 * cell - 4} y2={260} stroke={palette.ink} strokeWidth={1.5} />
          <Label x={x0 - 10} y={292} anchor="end" size={12} tone="ink" bold>residual stream</Label>
          {sum.map((v, c) => (
            <g key={c}>
              <motion.rect x={x0 + c * cell} y={270} width={cell - 4} height={36} rx={5} stroke={palette.ink} strokeWidth={1.2}
                animate={{ fill: palette.plum, fillOpacity: 0.1 + Math.min(0.7, Math.abs(v) * 0.45) }} />
              <text x={x0 + c * cell + (cell - 4) / 2} y={293} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.ink}>{v.toFixed(1)}</text>
            </g>
          ))}
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 6. One full decoder layer, step through.
 * ------------------------------------------------------------------------- */
function DecoderLayer() {
  const P: [number, number][] = [[110, 30], [260, 80], [460, 80], [110, 160], [260, 230], [460, 230], [110, 310], [110, 372]];
  const steps = [
    { title: "In: the residual stream", text: <>A batch of <Tex>{"T"}</Tex> token vectors, shape <Tex>{"[T, 4096]"}</Tex> in Llama 3 8B, enters from the layer below.</> },
    { title: "RMSNorm (a copy)", text: <>A <em>copy</em> of the stream is normalised so the next step sees numbers of a steady size. The stream itself is untouched. 4,096 weights (the gain).</> },
    { title: "Multi-head attention", text: <>What you built earlier in this lesson: project to Q, K, V; rotate Q and K for position; 32 heads attend; <Tex>{"W_O"}</Tex> mixes. Output shape <Tex>{"[T, 4096]"}</Tex>. 41.9M weights. Tokens exchange information here, and only here.</> },
    { title: "Add #1", text: <>The attention output is <strong>added</strong> to the stream: <Tex>{"x \\leftarrow x + \\text{Attn}(\\text{Norm}(x))"}</Tex>.</> },
    { title: "RMSNorm again", text: <>A second normaliser (another 4,096 gains) prepares a fresh copy for the MLP.</> },
    { title: "SwiGLU MLP", text: <>Each token alone: widen to 14,336, gate, shrink back to 4,096. 176.2M weights, the biggest piece of the layer.</> },
    { title: "Add #2", text: <><Tex>{"x \\leftarrow x + \\text{MLP}(\\text{Norm}(x))"}</Tex>. Shape still <Tex>{"[T, 4096]"}</Tex>, exactly as it came in.</> },
    { title: "Out: to the next layer", text: <>Same shape in, same shape out. That is what lets us stack the identical block 32 times (8B), 80 times (70B) or 126 times (405B).</> },
  ];
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={640} h={400} label="One pre-norm decoder layer: residual stream on the left, norm, attention, add, norm, MLP, add">
        <motion.line x1={110} y1={20} x2={110} y2={384} stroke={palette.ink} strokeWidth={3} animate={{ opacity: s === 0 || s === 7 ? 1 : 0.5 }} />
        <Label x={96} y={200} anchor="end" size={11}>residual</Label>
        <Label x={96} y={215} anchor="end" size={11}>stream</Label>
        <path d="M 110 80 H 200" stroke={palette.muted} strokeWidth={1.6} fill="none" markerEnd="url(#arrow)" />
        <Box x={200} y={60} w={120} h={40} label="RMSNorm" tone="sage" fill active={s === 1} size={12} />
        <Arrow x1={320} y1={80} x2={378} y2={80} />
        <Box x={380} y={56} w={160} h={48} label="Multi-head attention" sub="41.9M weights" tone="clay" fill active={s === 2} size={12} />
        <path d="M 540 80 H 580 V 160 H 126" stroke={palette.clay} strokeWidth={1.6} fill="none" markerEnd="url(#arrow)" opacity={s >= 2 && s <= 3 ? 1 : 0.4} />
        <motion.circle cx={110} cy={160} r={14} fill={palette.card} stroke={palette.ink} strokeWidth={2} animate={{ scale: s === 3 ? 1.25 : 1 }} />
        <Label x={110} y={166} size={18} tone="ink" bold>+</Label>
        <path d="M 110 230 H 200" stroke={palette.muted} strokeWidth={1.6} fill="none" markerEnd="url(#arrow)" />
        <Box x={200} y={210} w={120} h={40} label="RMSNorm" tone="sage" fill active={s === 4} size={12} />
        <Arrow x1={320} y1={230} x2={378} y2={230} />
        <Box x={380} y={206} w={160} h={48} label="SwiGLU MLP" sub="176.2M weights" tone="blue" fill active={s === 5} size={12} />
        <path d="M 540 230 H 580 V 310 H 126" stroke={palette.blue} strokeWidth={1.6} fill="none" markerEnd="url(#arrow)" opacity={s >= 5 && s <= 6 ? 1 : 0.4} />
        <motion.circle cx={110} cy={310} r={14} fill={palette.card} stroke={palette.ink} strokeWidth={2} animate={{ scale: s === 6 ? 1.25 : 1 }} />
        <Label x={110} y={316} size={18} tone="ink" bold>+</Label>
        <Label x={130} y={30} anchor="start" size={11}>in: [T, 4096]</Label>
        <Label x={130} y={380} anchor="start" size={11}>out: [T, 4096] → next layer</Label>
        <Label x={572} y={125} anchor="end" size={11}>adds back</Label>
        <Label x={572} y={275} anchor="end" size={11}>adds back</Label>
        <motion.circle r={8} fill={palette.ochre} stroke="var(--card-strong)" strokeWidth={2} initial={false}
          animate={{ cx: P[s][0], cy: P[s][1] }} transition={{ duration: 0.5, ease: "easeInOut" }} />
      </Svg>
    )} />
  );
}

/* ----------------------------------------------------------------------------
 * 7. Stacking N layers into a model.
 * ------------------------------------------------------------------------- */
const MODELS = {
  "8B": { L: 32, d: 4096 },
  "70B": { L: 80, d: 8192 },
  "405B": { L: 126, d: 16384 },
} as const;
function Stack() {
  const [m, setM] = useState<keyof typeof MODELS>("8B");
  const [n, btn] = usePlay();
  const { L } = MODELS[m];
  const top = 60, bot = 330, hh = (bot - top) / L;
  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <Choice label="Llama 3" value={m} onChange={setM} options={[{ value: "8B", label: "8B" }, { value: "70B", label: "70B" }, { value: "405B", label: "405B" }]} />
        {btn}
      </div>
      <Svg w={640} h={420} label="The whole model: embedding at the bottom, a stack of identical layers, final norm and output head on top">
        <Box x={200} y={360} w={240} h={40} label="Embedding lookup" sub="token id → vector" tone="teal" fill size={12} />
        {Array.from({ length: L }).map((_, i) => (
          <motion.rect key={`${m}-${i}`} x={200} width={240} rx={Math.min(4, hh / 3)} fill={i % 2 ? palette.blue : palette.clay} fillOpacity={0.35}
            initial={{ opacity: 0 }} animate={{ opacity: 1, y: bot - (i + 1) * hh + 0.5, height: Math.max(hh - 1, 0.8) }} transition={{ delay: i * 0.006 }} />
        ))}
        <Box x={200} y={22} w={240} h={34} label="Final RMSNorm → output head" tone="plum" fill size={12} />
        <Label x={460} y={200} anchor="start" size={13} tone="ink" bold>{L} identical layers</Label>
        <Label x={460} y={218} anchor="start" size={11}>(each: norm, attention, add,</Label>
        <Label x={460} y={234} anchor="start" size={11}>norm, MLP, add)</Label>
        <Label x={180} y={344} anchor="end" size={11}>layer 1</Label>
        <Label x={180} y={70} anchor="end" size={11}>layer {L}</Label>
        <Label x={460} y={44} anchor="start" size={11}>→ 128,256 scores</Label>
        <motion.circle key={`p${n}-${m}`} cx={320} r={7} fill={palette.ochre} stroke="var(--card-strong)" strokeWidth={2}
          initial={{ cy: 380, opacity: 0 }} animate={n > 0 ? { cy: [380, bot, top, 39], opacity: [1, 1, 1, 0] } : { opacity: 0 }}
          transition={{ duration: 3, times: [0, 0.1, 0.9, 1], ease: "linear" }} />
      </Svg>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 8. Where the parameters sit inside one layer.
 * ------------------------------------------------------------------------- */
const LAYERS = {
  gpt3: { name: "GPT-3 175B", attn: 4 * 12288 * 12288, mlp: 2 * 12288 * 4 * 12288, note: "classic: 4 full d×d attention matrices, 2-matrix MLP with d_ff = 4d" },
  l8: { name: "Llama 3 8B", attn: 2 * 4096 * 4096 + 2 * 4096 * 1024, mlp: 3 * 4096 * 14336, note: "GQA shrinks W_K, W_V; SwiGLU MLP with d_ff = 14,336" },
  l70: { name: "Llama 3 70B", attn: 2 * 8192 * 8192 + 2 * 8192 * 1024, mlp: 3 * 8192 * 28672, note: "GQA with 8 KV heads; SwiGLU MLP with d_ff = 28,672" },
};
function WhereParams() {
  const [k, setK] = useState<keyof typeof LAYERS>("gpt3");
  const c = LAYERS[k], tot = c.attn + c.mlp;
  return (
    <div>
      <Choice value={k} onChange={setK} options={[{ value: "gpt3", label: "GPT-3" }, { value: "l8", label: "Llama 3 8B" }, { value: "l70", label: "Llama 3 70B" }]} />
      <Svg w={640} h={120} label="Share of one layer's parameters in attention versus MLP">
        <motion.rect x={20} y={30} height={44} rx={6} fill={palette.blue} fillOpacity={0.5} animate={{ width: (600 * c.mlp) / tot }} />
        <motion.rect y={30} height={44} rx={6} fill={palette.clay} fillOpacity={0.5} animate={{ x: 20 + (600 * c.mlp) / tot, width: (600 * c.attn) / tot }} />
        <Label x={30} y={57} anchor="start" size={13} tone="ink" bold>MLP {((100 * c.mlp) / tot).toFixed(0)}% · {fmt(c.mlp)}</Label>
        <Label x={612} y={57} anchor="end" size={12} tone="ink" bold>attn {((100 * c.attn) / tot).toFixed(0)}%</Label>
        <Label x={320} y={102} size={11}>{c.note}</Label>
      </Svg>
      <Stats items={[["Attention per layer", fmt(c.attn)], ["MLP per layer", fmt(c.mlp)], ["Norms per layer", "2 × d (tiny)"]]} />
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
        Attention is now complete: many heads, and a sense of position. After it, each word&apos;s vector has gathered information from the words before it. The word <em>it</em> now
        &quot;knows&quot; that it refers to <em>the cat</em>. But gathering is not the same as thinking. Nothing has yet <em>used</em> that
        information: looked up what a cat is, or decided what usually comes next. That is the job of the other half of the layer. This chapter
        builds it piece by piece, then stacks the pieces into a whole model and counts where the weights live.
      </p>

      <h2>Two halves: talk, then think</h2>
      <p>
        A transformer layer has a simple division of labour. <strong>Attention</strong> moves information <em>between</em> tokens. The
        <strong> feed-forward block</strong>, usually called the <strong>MLP</strong> (multi-layer perceptron, the plain network from <em>A neural network from zero</em>), then works on <em>each token by itself</em>, with the same weights for every token.
      </p>
      <Figure title="Attention talks, the MLP thinks" caption="Toggle between the two halves. In attention, arrows connect words. In the MLP, each word goes through its own copy of the same little network, and no arrows cross.">
        <TalkVsThink />
      </Figure>
      <p>
        Because the MLP treats each token separately, all tokens in a batch can be stacked into one tall matrix and pushed through together: one big
        matrix multiply, the friendliest possible shape for a GPU.
      </p>

      <h2>Inside the MLP: expand, bend, shrink</h2>
      <p>
        The MLP is three moves. First, a matrix <strong>expands</strong> the vector to a much wider hidden layer. Each hidden number is one dot
        product between the token vector and a learned pattern, so you can think of each one as a <strong>detector</strong> asking &quot;does this
        token look like my pattern?&quot;. Second, an activation function <strong>bends</strong>: detectors with a negative score are switched (almost)
        off. Third, another matrix <strong>shrinks</strong> back to the original width. Each detector owns one column of that matrix, a small vector
        it writes into the output whenever it fires.
      </p>
      <Figure title="Widen, pick, shrink" caption="Pick a token, then step through. Watch which detectors light up for each word and which notes they write back. (Labels are illustrative: real detectors are rarely this tidy.)">
        <ExpandShrink />
      </Figure>
      <Analogy title="Think of it like a wall of sticky notes">
        <p>
          Imagine a wall of thousands of sticky notes. Each note has a question on the front (&quot;is this a capital city?&quot;) and an answer on the back
          (&quot;add: government, big city&quot;). A token walks past; every note whose question matches flips over, and the answers on the backs are added
          together. Researchers have found that MLP layers behave a lot like this kind of{" "}
          <Term tip="Geva et al., 2021, 'Transformer Feed-Forward Layers Are Key-Value Memories'. The first matrix acts like keys, the second like values.">key–value memory</Term>,
          which is why much of a model&apos;s stored knowledge is thought to live in its MLPs. Where it breaks: real detectors overlap and
          fire partially, and one fact is usually spread over many of them.
        </p>
      </Analogy>
      <p>
        Why widen first? More detectors means more patterns the layer can recognise. In Llama 3 8B the token vector has 4,096 numbers and the hidden
        layer has <strong>14,336</strong>, 3.5 times wider. Each of those 14,336 detectors is checked for every token, every layer.
      </p>

      <h2>SwiGLU: a gate on every detector</h2>
      <p>
        Modern models, including Llama, use a slightly richer MLP called <strong>SwiGLU</strong>. Instead of one expanding matrix, there are two that run
        side by side on the same input:
      </p>
      <ul>
        <li><Tex>{"W_{gate}"}</Tex> computes a score per hidden channel and passes it through <strong>SiLU</strong>, a smooth bend: <Tex>{"\\text{SiLU}(z) = z \\cdot \\sigma(z)"}</Tex>, where <Tex>{"\\sigma"}</Tex> squeezes any number to between 0 and 1.</li>
        <li><Tex>{"W_{up}"}</Tex> computes a second value per hidden channel, with no bend.</li>
        <li>The two are multiplied channel by channel, and <Tex>{"W_{down}"}</Tex> shrinks the result back.</li>
      </ul>
      <Tex block>{"\\text{MLP}(x) = W_{down}\\,\\bigl(\\text{SiLU}(W_{gate}\\,x) \\odot W_{up}\\,x\\bigr)"}</Tex>
      <Figure title="Two paths meet at a multiply" caption="Press Play to send one token through. The gate path (clay) and the up path (blue) run in parallel and meet at the ×; only then does W_down shrink the result.">
        <SwiGLUDiagram />
      </Figure>
      <p>
        The gate decides <em>how much</em> of each up value gets through, like a dimmer switch per channel. Training found this works better than a plain
        bend for the same number of weights, so it is now standard. The cost: <strong>three</strong> big matrices instead of two.
      </p>
      <Figure title="One value decides how much passes" caption="Drag the gate score. Strongly negative: SiLU is near 0 and the channel is silenced no matter how big the up value is. Strongly positive: SiLU ≈ z, and the up value is passed on, scaled.">
        <GateDemo />
      </Figure>

      <Quiz
        q="In Llama 3 8B, how many numbers are in one SwiGLU MLP's weights (one layer)?"
        choices={["2 × 4,096 × 14,336 ≈ 117M", "3 × 4,096 × 14,336 ≈ 176M", "4,096 × 4,096 ≈ 17M", "14,336 × 14,336 ≈ 206M"]}
        answer={1}
        explain="Three matrices (gate, up, down), each connecting 4,096 to 14,336: 3 × 58.7M ≈ 176.2M."
      />

      <h2>The residual stream: a running notebook</h2>
      <p>
        You now have both halves, attention and the MLP. What glues them together? They do <em>not</em> replace the token&apos;s vector with their output. They <strong>add</strong> their output to it:
      </p>
      <Tex block>{"x \\leftarrow x + \\text{Attn}(x) \\qquad x \\leftarrow x + \\text{MLP}(x)"}</Tex>
      <p>
        So the token&apos;s vector is a <strong>running total</strong> that flows from the bottom of the model to the top. Each half (called a <strong>sublayer</strong>) reads the current total and writes back a small correction. This flowing vector is called the <strong>residual stream</strong>.
      </p>
      <Figure title="Every layer adds a note" caption="Step through. Each sublayer adds one row of small changes; the stream (bottom row) is always the sum of everything above it. Nothing written earlier is ever erased.">
        <ResidualLedger />
      </Figure>
      <Picture title="Mental picture: a shared notebook">
        <p>
          The residual stream is a notebook passed up a line of specialists. Each one reads the notebook, writes a short note at the bottom, and passes it on.
          Nobody tears out pages, so the original word is still there at the top, and a late specialist can use a note written by an early one. This picture is
          apt because the maths really is just addition: the final vector is the embedding plus every sublayer&apos;s note.
        </p>
      </Picture>
      <p>
        Why build it this way? Two reasons. Information is never lost: if a sublayer has nothing useful to say, it can output nearly zero and the stream passes
        through unchanged. And during training, the error signal can flow straight down the stream through dozens of layers; that is what made very deep
        stacks trainable at all. For inference, the residual adds are cheap (one addition per number), but they mean the stream for each token must be kept
        around while each sublayer runs.
      </p>

      <h2>Keeping numbers in range: RMSNorm</h2>
      <p>
        All that adding causes a practical problem. Dozens of layers each add to the same vector, and over many layers some vectors grow large while others stay small. A matrix tuned for inputs of size 1 behaves badly if the input is suddenly size 50.
        So before each attention and each MLP, the model <strong>normalises</strong> a copy of the vector to a standard size. The notebook itself stays as it was:
      </p>
      <Tex block>{"x \\leftarrow x + \\text{Attn}(\\text{Norm}(x)) \\qquad x \\leftarrow x + \\text{MLP}(\\text{Norm}(x))"}</Tex>
      <p>
        A small example. The vector (3, 4) has entries of typical size <Tex>{"\\sqrt{(9 + 16)/2} \\approx 3.54"}</Tex>, so it becomes (0.85, 1.13).
        The vector (30, 40) is ten times bigger, and it becomes (0.85, 1.13) too.
      </p>
      <p>
        Llama uses <strong>RMSNorm</strong>: divide the vector by its root-mean-square (the typical size of its entries), then multiply each entry by a learned
        gain <Tex>{"g_i"}</Tex>:
      </p>
      <Tex block>{"\\text{RMSNorm}(x)_i = \\frac{x_i}{\\sqrt{\\tfrac{1}{d}\\sum_j x_j^2 + \\epsilon}} \\cdot g_i"}</Tex>
      <Figure title="Only the shape of the vector matters" caption="Scale the whole vector up or down: the right side does not change at all, because only the shape of the vector matters after normalising. Spike one number and watch the others shrink to make room. Turn on the gain to see the learned per-dimension stretch.">
        <RMSNormDemo />
      </Figure>
      <p>
        The tiny <Tex>{"\\epsilon"}</Tex> (about <Tex>{"10^{-5}"}</Tex> in Llama 3) just avoids dividing by zero. RMSNorm is a cheaper cousin of the older
        <em> LayerNorm</em>, which also subtracts the mean and adds a bias; dropping those turned out not to hurt. Its cost is tiny: one gain per dimension
        (4,096 numbers) and a few operations per entry, so it is a rounding error in the parameter count. It does, however, need to read the whole vector
        before it can output anything, which matters for kernel fusion later in the course.
      </p>

      <h2>One whole decoder layer</h2>
      <p>
        We now have every piece. One layer of a Llama-style model (this arrangement, with the norm <em>before</em> each sublayer, is called
        <strong> pre-norm</strong>) does exactly this, in this order:
      </p>
      <Figure title="One full layer, step by step" caption="Step through one decoder layer and follow the yellow dot. Notice it always returns to the stream on the left, and the shape coming out is exactly the shape going in.">
        <DecoderLayer />
      </Figure>
      <Callout>
        One layer = norm → attention → add → norm → MLP → add. Attention lets tokens share information; the MLP processes each token alone; the norms keep
        numbers in range; the adds keep a running total. The shape in equals the shape out, so the same block can be stacked as many times as you like.
      </Callout>

      <h2>Stacking layers into a model</h2>
      <p>
        A whole model is: look up each token&apos;s embedding, run it through <Tex>{"N"}</Tex> identical layers (each with its own weights), apply one final
        RMSNorm, and multiply by the <strong>output head</strong>, a matrix that turns the 4,096-number vector into one score per vocabulary token. The next
        lesson turns those scores into an actual word.
      </p>
      <Figure title="Same layer, stacked many times" caption="Choose a model size and press Play to send a token from the embedding to the output head. Bigger models are mostly taller (more layers) and wider (bigger d), not different in kind.">
        <Stack />
      </Figure>
      <p>
        Put the pieces together and the whole model is a tower:
      </p>
      <Picture3D scene="layers" title="Five words climb through the layers" caption="Four of the many layers are drawn. Follow the bright column from the bottom to the top." />
      <p>
        One property matters enormously for inference: <strong>layers run strictly one after another</strong>. Layer 20 cannot start until layer 19 has
        finished, because it needs layer 19&apos;s output. So generating one token on Llama 3 70B means 80 rounds of &quot;attention then MLP&quot;, in sequence,
        each reading its own slice of the weights. That sequential chain is a big part of why a single token takes milliseconds rather than microseconds.
      </p>

      <h2>Where the parameters sit</h2>
      <p>
        Count one layer. Attention has four matrices; the MLP has two (classic) or three (SwiGLU), and they are wider. In the classic design, used by GPT-3,
        attention has <Tex>{"4d^2"}</Tex> weights and the MLP has <Tex>{"2 \\times d \\times 4d = 8d^2"}</Tex>: the MLP is exactly <strong>two thirds</strong> of
        the layer. Llama shifts the balance further towards the MLP, because GQA shrinks two of attention&apos;s four matrices.
      </p>
      <Figure title="Most weights are in the MLP" caption="Switch between models. The MLP is two thirds of a classic layer and about four fifths of a Llama 3 layer; the norms barely register.">
        <WhereParams />
      </Figure>
      <p>
        This has a direct consequence for inference: when the model generates a token and must read every weight from memory, most of those bytes are MLP
        weights. Any trick that shrinks or skips MLP weights (quantization, or the mixture-of-experts idea in the next chapter) attacks the biggest pile.
      </p>

      <Quiz
        q="A colleague removes the residual adds, so each sublayer's output replaces the vector instead of being added to it. What is the most direct problem?"
        choices={[
          "The model gets more parameters",
          "Information from earlier (even the original word) can be lost at every sublayer",
          "Tokens can no longer see each other",
          "The MLP becomes narrower",
        ]}
        answer={1}
        explain="With adds, each sublayer writes a note into a running total, and nothing is erased. Without them, every sublayer must reproduce everything it wants to keep, and deep stacks become very hard to train."
      />

      <Recap items={[
        <>Attention moves information <strong>between</strong> tokens; the <strong>MLP</strong> processes each token alone with shared weights.</>,
        <>The MLP expands (4,096 → 14,336 in Llama 3 8B), bends, and shrinks back: a big bank of pattern detectors that each write a note when they fire.</>,
        <><strong>SwiGLU</strong> adds a gate: <Tex>{"W_{down}(\\text{SiLU}(W_{gate}x) \\odot W_{up}x)"}</Tex>. Three matrices, 176M weights per Llama 3 8B layer.</>,
        <><strong>RMSNorm</strong> rescales a copy of the vector to a standard size before each sublayer; it costs only one gain per dimension.</>,
        <>The <strong>residual stream</strong> is a running total: each sublayer adds its output, nothing is overwritten.</>,
        <>One layer = norm → attention → add → norm → MLP → add; stack 32 (8B), 80 (70B) or 126 (405B) of them, in strict sequence.</>,
        <>The MLP holds about 2/3 of a classic layer&apos;s weights and about 4/5 of a Llama 3 layer&apos;s.</>,
      ]} />
      <p>Next: <em>Parameter and FLOP budget</em>, because with every piece of the layer in hand you can now count a whole real model yourself.</p>
    </>
  );
}
