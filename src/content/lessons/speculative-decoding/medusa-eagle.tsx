"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Choice, Stats, Svg, Box, Arrow, Label, Tex, Code, DataTable, Bars, palette, type Tone,
  Analogy, Picture, Recap, Quiz, Term,
} from "@/components/kit";

const r1 = (v: number) => +v.toFixed(1);
const expTokens = (a: number, k: number) => (a >= 0.9999 ? k + 1 : (1 - a ** (k + 1)) / (1 - a));

/* ----------------------------------------------------------------------------
 * 1. What each drafter reads per draft step (BF16, 2 bytes per parameter).
 * Llama 2 7B: 6.74B params, d = 4096, vocab 32,000, one layer ≈ 202M params.
 * Llama 3.1 8B: 8.03B params, d = 4096, vocab 128,256, one layer ≈ 218M params.
 * ------------------------------------------------------------------------- */
type Target = "l2" | "l3";
const TGT = {
  l2: { name: "Llama 2 7B", gb: 13.5, vocab: 32000, layer: 0.2024 },
  l3: { name: "Llama 3.1 8B", gb: 16.06, vocab: 128256, layer: 0.2181 },
};
function drafters(t: Target) {
  const T = TGT[t];
  const head = (4096 * T.vocab) / 1e9; // B params in one output matrix
  return [
    { name: t === "l2" ? "Separate model (TinyLlama 1.1B)" : "Separate model (Llama 3.2 1B)", step: t === "l2" ? 2.2 : 2.47, mem: t === "l2" ? 2.2 : 2.47, seq: true, tone: "blue" as Tone, note: "own weights + own KV cache" },
    { name: "Medusa, 5 heads", step: 2 * 5 * (0.0168 + head), mem: 2 * 5 * (0.0168 + head), seq: false, tone: "teal" as Tone, note: "read once per round, inside the verify pass" },
    { name: "EAGLE (1 layer, target's LM head)", step: 2 * (T.layer + 0.0336 + head), mem: 2 * (T.layer + 0.0336), seq: true, tone: "clay" as Tone, note: "LM head is shared, but read every step" },
    { name: "EAGLE-3 (1 layer, 32k-token head)", step: 2 * (T.layer + 0.0503 + 0.131), mem: 2 * (T.layer + 0.0503 + 0.131), seq: true, tone: "clay" as Tone, note: "smaller draft vocabulary" },
    { name: "Layer skip (exit after 8 of 32 layers)", step: 2 * (8 * T.layer + head), mem: 0, seq: true, tone: "plum" as Tone, note: "same weights, needs special training" },
    { name: "Prompt lookup (n-gram)", step: 0, mem: 0, seq: true, tone: "sage" as Tone, note: "a string search on the CPU" },
  ];
}
function DraftCost() {
  const [t, setT] = useState<Target>("l3");
  const rows = drafters(t), T = TGT[t];
  const W = 640, rh = 44, x0 = 250, bwMax = 250, H = 40 + rows.length * rh + 10;
  const sc = bwMax / 5.5;
  return (
    <div>
      <Choice label="Target model" value={t} onChange={setT}
        options={[{ value: "l2", label: "Llama 2 7B (32k vocab)" }, { value: "l3", label: "Llama 3.1 8B (128k vocab)" }]} />
      <Svg w={W} h={H} label="Gigabytes each drafting method reads per draft step, and the resulting cost relative to one target step">
        <Label x={x0} y={22} anchor="start" size={11} tone="ink" bold>GB read per draft step</Label>
        <Label x={W - 8} y={22} anchor="end" size={11} tone="ink" bold>c = vs target step</Label>
        {rows.map((r, i) => {
          const y = 34 + i * rh;
          return (
            <g key={r.name}>
              <Label x={x0 - 10} y={y + 16} anchor="end" size={11} tone="ink" bold>{r.name}</Label>
              <Label x={x0 - 10} y={y + 31} anchor="end" size={11}>{r.note}</Label>
              <rect x={x0} y={y + 6} width={bwMax} height={18} rx={4} fill={palette.sunken} />
              <motion.rect x={x0} y={y + 6} height={18} rx={4} fill={palette[r.tone]} fillOpacity={0.6} initial={false} animate={{ width: r1(Math.min(bwMax, r.step * sc)) }} />
              <Label x={x0 + Math.min(bwMax, r.step * sc) + 6} y={y + 19} anchor="start" size={11} tone="ink">{r.step === 0 ? "≈ 0" : `${r.step.toFixed(2)} GB`}</Label>
              <Label x={W - 8} y={y + 19} anchor="end" size={12} tone={r.seq ? "ink" : "teal"} bold>{r.step === 0 ? "≈ 0" : r.seq ? (r.step / T.gb).toFixed(3) : `+${Math.round((r.step / T.gb) * 100)}% to verify`}</Label>
            </g>
          );
        })}
      </Svg>
      <Stats items={[["Target reads per step", `${T.gb} GB`], ["One vocab-sized matrix", `${((4096 * T.vocab * 2) / 1e9).toFixed(2)} GB`], ["Separate model's extra memory", `${rows[0].mem} GB + KV`]]} />
      <p className="mt-2 text-center text-xs text-muted">BF16 weights, bytes only (no KV cache, no launch overhead), computed from the published layer shapes. Real costs are higher, especially for many small kernels.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Medusa heads, step by step.
 * ------------------------------------------------------------------------- */
const HEADS = [
  { title: "LM head → t+1", toks: [["Paris", 0.92]], tone: "sage" as Tone },
  { title: "Head 1 → t+2", toks: [[",", 0.46], [".", 0.3], ["and", 0.08]], tone: "clay" as Tone },
  { title: "Head 2 → t+3", toks: [["the", 0.31], ["a", 0.22], ["which", 0.1]], tone: "clay" as Tone },
  { title: "Head 3 → t+4", toks: [["city", 0.18], ["capital", 0.15], ["is", 0.09]], tone: "clay" as Tone },
] as const;
function MedusaSteps() {
  const steps = [
    { title: "One normal forward pass", text: "The target reads “The capital of France is” and its last layer produces a hidden state h, a vector of 4,096 numbers that summarises everything so far. Normally only the LM head looks at h, to pick the next token." },
    { title: "The LM head predicts the next token", text: "As usual: “Paris”, with high confidence. This is the token plain decoding would emit." },
    { title: "Extra heads guess further ahead, from the same h", text: "Medusa adds small heads that also read h. Head 1 is trained to predict the token after next, head 2 the one after that, and so on. They all run in the same pass, side by side, so they add no extra sequential steps." },
    { title: "Guesses get vaguer with distance", text: "Each head must guess without knowing what the earlier heads picked: head 2 does not know whether head 1's token was “,” or “.”. So confidence drops with distance. Medusa keeps the top few guesses of each head and verifies their combinations next round." },
  ];
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={640} h={250} label="Medusa: the target's last hidden state feeds the normal LM head and several extra heads that each predict a token further ahead">
        <Box x={8} y={92} w={130} h={56} label="Target model" sub="32 layers" tone="plum" fill />
        <Label x={73} y={176} size={11}>“The capital of France is”</Label>
        <Arrow x1={138} y1={120} x2={176} y2={120} />
        <motion.g initial={false} animate={{ opacity: 1 }}>
          <circle cx={194} cy={120} r={18} fill={palette.plum} fillOpacity={0.2} stroke={palette.plum} strokeWidth={1.5} />
          <Label x={194} y={125} size={13} tone="ink" bold>h</Label>
        </motion.g>
        {HEADS.map((hd, i) => {
          const y = 14 + i * 58, on = s >= 1 && (i === 0 || s >= 2);
          return (
            <g key={hd.title}>
              <motion.line x1={212} y1={120} x2={262} y2={y + 22} stroke={palette.muted} strokeWidth={1.5} initial={false} animate={{ opacity: on ? 1 : 0.15 }} />
              <Box x={262} y={y} w={120} h={44} label={hd.title} sub={i === 0 ? "the usual head" : "small MLP + head"} tone={hd.tone} fill active={on} size={12} />
              {hd.toks.map(([w, p], j) => (
                <motion.g key={w} initial={false} animate={{ opacity: on ? 1 : 0 }}>
                  <rect x={396 + j * 80} y={y + 5} width={74} height={34} rx={6} fill={palette[hd.tone]} fillOpacity={s >= 3 ? Math.min(0.5, Math.max(0.08, p)) : 0.25} stroke={palette[hd.tone]} />
                  <Label x={433 + j * 80} y={y + 20} size={12} tone="ink" bold>{w}</Label>
                  <Label x={433 + j * 80} y={y + 34} size={11}>{(p * 100).toFixed(0)}%</Label>
                </motion.g>
              ))}
            </g>
          );
        })}
      </Svg>
    )} />
  );
}

/* ----------------------------------------------------------------------------
 * 3. Building a candidate tree from top-s guesses per head (illustrative accuracies).
 * ------------------------------------------------------------------------- */
const ACC = [
  [0.6, 0.7, 0.76, 0.8],   // head 1: P(true token in its top-s)
  [0.5, 0.6, 0.66, 0.7],   // head 2, given head 1 was right
  [0.45, 0.55, 0.6, 0.64], // head 3, given heads 1–2 were right
];
function TreeBuilder() {
  const [s, setS] = useState([3, 2, 1]);
  const set = (i: number) => (v: number) => setS(s.map((x, j) => (j === i ? v : x)));
  const counts = [s[0], s[0] * s[1], s[0] * s[1] * s[2]];
  const nodes = counts.reduce((a, b) => a + b, 0);
  const pr = [ACC[0][s[0] - 1], ACC[0][s[0] - 1] * ACC[1][s[1] - 1], ACC[0][s[0] - 1] * ACC[1][s[1] - 1] * ACC[2][s[2] - 1]];
  const E = 1 + pr.reduce((a, b) => a + b, 0);
  const W = 640, H = 230, L = 70, R = 14;
  const xs = (lvl: number) => {
    const n = lvl < 0 ? 1 : counts[lvl];
    return Array.from({ length: n }, (_, i) => r1(L + ((i + 0.5) / n) * (W - L - R)));
  };
  const ys = [26, 84, 142, 200];
  const rad = (n: number) => (n <= 8 ? 10 : n <= 16 ? 7 : n <= 32 ? 5 : 3.2);
  return (
    <div>
      <Svg w={W} h={H} label="A tree of candidate continuations formed by combining the top guesses of each Medusa head">
        {["accepted", "head 1", "head 2", "head 3"].map((t, i) => <Label key={t} x={8} y={ys[i] + 4} anchor="start" size={11} tone={i ? "clay" : "sage"} bold>{t}</Label>)}
        {[0, 1, 2].map((lvl) => {
          const px = xs(lvl - 1), cx = xs(lvl), per = lvl === 0 ? s[0] : s[lvl];
          return (
            <g key={lvl}>
              {cx.map((x, i) => <line key={i} x1={px[Math.floor(i / per)]} y1={ys[lvl]} x2={x} y2={ys[lvl + 1]} stroke={palette.line} strokeWidth={0.8} />)}
            </g>
          );
        })}
        <circle cx={xs(-1)[0]} cy={ys[0]} r={11} fill={palette.sage} fillOpacity={0.4} stroke={palette.sage} />
        <Label x={xs(-1)[0] + 18} y={ys[0] + 4} anchor="start" size={11} tone="ink">“Paris” (from the LM head, already certain)</Label>
        {[0, 1, 2].map((lvl) => xs(lvl).map((x, i) => (
          <circle key={`${lvl}-${i}`} cx={x} cy={ys[lvl + 1]} r={rad(counts[lvl])} fill={palette.clay} fillOpacity={0.35} stroke={palette.clay} strokeWidth={1} />
        )))}
      </Svg>
      <div className="mt-3 space-y-2">
        {[0, 1, 2].map((i) => <Slider key={i} label={`Head ${i + 1}: keep top`} value={s[i]} min={1} max={4} onChange={set(i)} />)}
      </div>
      <Stats items={[["Tree nodes to verify", nodes], ["P(reach depth 1 / 2 / 3)", pr.map((p) => p.toFixed(2)).join(" / ")], ["Expected tokens per round", E.toFixed(2)], ["Tokens per verified node", (E / (nodes + 1)).toFixed(2)]]} />
      <p className="mt-2 text-center text-xs text-muted">Head accuracies are illustrative, in the range the EAGLE paper reports for Medusa (about 0.6 for the first head&apos;s top guess). Assumes greedy decoding.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Tree attention mask.
 * ------------------------------------------------------------------------- */
const TNODES = [
  { tok: ",", parent: -1, depth: 1 },
  { tok: ".", parent: -1, depth: 1 },
  { tok: "the", parent: 0, depth: 2 },
  { tok: "a", parent: 0, depth: 2 },
  { tok: "The", parent: 1, depth: 2 },
  { tok: "It", parent: 1, depth: 2 },
];
const anc = (i: number) => { const out: number[] = []; let k = i; while (k >= 0) { out.push(k); k = TNODES[k].parent; } return out; };
function TreeMask() {
  const [sel, setSel] = useState(3);
  const path = anc(sel);
  const W = 640, H = 250;
  const pos = [[90, 80], [190, 80], [55, 170], [125, 170], [190, 170], [255, 170]];
  const mx = 380, my = 62, cell = 32;
  return (
    <div>
      <Svg w={W} h={H} label="A small candidate tree flattened into one sequence, and the attention mask that lets each node see only its ancestors">
        <circle cx={140} cy={26} r={18} fill={palette.sage} fillOpacity={0.3} stroke={palette.sage} />
        <Label x={140} y={31} size={12} tone="ink" bold>Paris</Label>
        {TNODES.map((n, i) => {
          const [x, y] = pos[i];
          const [px, py] = n.parent < 0 ? [140, 26] : pos[n.parent];
          const on = path.includes(i);
          return (
            <g key={i} onClick={() => setSel(i)} style={{ cursor: "pointer" }}>
              <line x1={px} y1={py + 18} x2={x} y2={y - 18} stroke={on ? palette.clay : palette.line} strokeWidth={on ? 2.5 : 1} />
              <motion.circle cx={x} cy={y} r={22} initial={false} animate={{ fillOpacity: i === sel ? 0.45 : on ? 0.25 : 0.08 }} fill={palette.clay} stroke={palette.clay} strokeWidth={i === sel ? 2.5 : 1} />
              <Label x={x} y={y + 5} size={13} tone="ink" bold>{n.tok}</Label>
              <Label x={x} y={y + 38} size={11}>#{i + 1}</Label>
            </g>
          );
        })}
        <Label x={mx + (6 * cell) / 2} y={18} size={12} tone="ink" bold>Attention mask (row attends to column)</Label>
        {TNODES.map((n, i) => (
          <g key={i}>
            <Label x={mx + i * cell + cell / 2 - 1} y={my - 8} size={11} tone="ink">{n.tok}</Label>
            <Label x={mx - 8} y={my + i * cell + cell / 2 + 3} anchor="end" size={11} tone={i === sel ? "clay" : "ink"} bold={i === sel}>#{i + 1} {n.tok}</Label>
          </g>
        ))}
        {TNODES.map((_, r) => TNODES.map((__, c) => {
          const ok = anc(r).includes(c);
          return (
            <motion.rect key={`${r}-${c}`} x={mx + c * cell} y={my + r * cell} width={cell - 2} height={cell - 2} rx={4} initial={false}
              animate={{ fill: ok ? (r === sel ? palette.clay : palette.blue) : palette.sunken, fillOpacity: ok ? (r === sel ? 0.65 : 0.3) : 1 }}
              stroke={palette.line} strokeWidth={0.6} onClick={() => setSel(r)} style={{ cursor: "pointer" }} />
          );
        }))}
      </Svg>
      <div className="mt-3">
        <Choice label="Node" value={sel} onChange={setSel} options={TNODES.map((n, i) => ({ value: i, label: `#${i + 1} ${n.tok}` }))} />
      </div>
      <p className="mt-2 text-center text-sm text-soft">
        Node #{sel + 1} sees the context, “Paris”, and {path.length > 1 ? <>the path <strong>{[...path].reverse().map((k) => TNODES[k].tok).join(" ")}</strong></> : <>only itself</>}. Its siblings and cousins are masked out, so it computes exactly what it would in a single straight sequence.
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. EAGLE: drafting in feature space, with the sampled token as input.
 * ------------------------------------------------------------------------- */
function EagleSteps() {
  const steps = [
    { title: "Where we are", text: "The target has read “I”. Its second-to-last-layer output, the feature f(I), is about to go into the LM head, which gives “am” 50% and “always” 40%. Sampling picks “am”." },
    { title: "Predicting from the feature alone is ambiguous", text: "A drafter that sees only f(I), like a Medusa head, cannot know which word was sampled. Its guess for the next word must cover both “I am a…” and “I always eat…”, so it is spread thin." },
    { title: "EAGLE also feeds in the sampled token", text: "EAGLE's draft layer takes f(I) together with the embedding of “am”. Now there is no ambiguity. It predicts the next feature, f̂(am), and the target's own LM head turns that into token guesses: “a” 55%, “not” 20%." },
    { title: "Keep going, autoregressively", text: "The draft feeds its own predicted feature f̂(am) and the chosen guess “a” back in, predicting f̂(a) → “student”, “doctor”. Each draft step is one small layer, so a few steps cost a fraction of one target step. Taking the top few at each step builds a tree." },
    { title: "The target verifies the tree in one pass", text: "Exactly as before: one target pass with a tree mask, accept the longest agreeing path with the usual rejection-sampling rule, so the output distribution is unchanged. The pass also returns the real features, and the next round of drafting starts from those." },
  ];
  return (
    <Stepper steps={steps} render={(s) => {
      const showTok = s >= 2;
      const bars = s === 1 ? [["a", 0.3], ["eat", 0.22], ["not", 0.1]] : s === 2 ? [["a", 0.55], ["not", 0.2], ["the", 0.08]] : [["student", 0.4], ["doctor", 0.25], ["good", 0.1]];
      const inF = s >= 3 ? "f̂(am)" : "f(I)", inT = s >= 3 ? "“a”" : "“am”", outF = s >= 3 ? "f̂(a)" : "f̂(am)";
      return (
        <Svg w={640} h={240} label="EAGLE's draft layer takes a feature and the embedding of the sampled token, predicts the next feature, and reuses the target's LM head">
          {s === 0 ? (
            <g>
              <Box x={20} y={90} w={150} h={56} label="Target model" sub="reads “I”" tone="plum" fill />
              <Arrow x1={170} y1={118} x2={220} y2={118} />
              <Box x={220} y={96} w={90} h={44} label="f(I)" sub="feature" tone="plum" />
              <Arrow x1={310} y1={118} x2={360} y2={118} />
              <Box x={360} y={96} w={100} h={44} label="LM head" tone="sage" fill />
              {[["am", 0.5], ["always", 0.4]].map(([w, p], j) => (
                <g key={w as string}>
                  <rect x={490} y={86 + j * 36} width={(p as number) * 220} height={26} rx={5} fill={palette.sage} fillOpacity={0.45} />
                  <Label x={496} y={104 + j * 36} anchor="start" size={12} tone="ink" bold>{w} {((p as number) * 100).toFixed(0)}%</Label>
                </g>
              ))}
              <Label x={545} y={176} size={11} tone="sage">sampled: “am”</Label>
            </g>
          ) : s === 4 ? (
            <g>
              <Box x={20} y={30} w={600} h={44} label="One target pass over the whole draft tree (tree attention mask)" tone="plum" fill />
              {["a", "student", "doctor", "not"].map((w, i) => (
                <g key={w}>
                  <rect x={40 + i * 150} y={110} width={110} height={32} rx={7} fill={i < 2 ? palette.sage : palette.line} fillOpacity={0.25} stroke={i < 2 ? palette.sage : palette.line} />
                  <Label x={95 + i * 150} y={131} size={12} tone="ink" bold>{w}</Label>
                  <line x1={95 + i * 150} y1={74} x2={95 + i * 150} y2={110} stroke={palette.muted} strokeDasharray="3 3" />
                </g>
              ))}
              <Label x={170} y={170} size={12} tone="sage" bold>accepted: “a student” + target&apos;s next token</Label>
              <Label x={470} y={170} size={12}>rejected branches</Label>
              <Label x={320} y={210} size={11}>The target&apos;s real features for the accepted tokens seed the next round of drafting.</Label>
            </g>
          ) : (
            <g>
              <Box x={14} y={46} w={96} h={44} label={inF} sub="feature" tone="plum" />
              <motion.g initial={false} animate={{ opacity: showTok ? 1 : 0.15 }}>
                <Box x={14} y={130} w={96} h={44} label={inT} sub="token embedding" tone="blue" fill />
                <Arrow x1={110} y1={152} x2={160} y2={120} />
              </motion.g>
              {!showTok && <Label x={62} y={196} size={11} tone="clay" bold>token not used</Label>}
              <Arrow x1={110} y1={68} x2={160} y2={100} />
              <Box x={160} y={80} w={120} h={60} label={s === 1 ? "Head" : "Draft layer"} sub={s === 1 ? "feature only" : "FC + 1 decoder layer"} tone="clay" fill />
              <Arrow x1={280} y1={110} x2={316} y2={110} />
              <Box x={316} y={88} w={82} h={44} label={s === 1 ? "?" : outF} sub="next feature" tone="plum" />
              <Arrow x1={398} y1={110} x2={424} y2={110} />
              <Box x={424} y={88} w={70} h={44} label="LM head" sub="shared" tone="sage" fill size={12} />
              {bars.map(([w, p], j) => (
                <g key={w as string}>
                  <motion.rect x={506} y={76 + j * 30} height={24} rx={5} fill={palette.clay} fillOpacity={0.4} initial={false} animate={{ width: r1((p as number) * 220) }} />
                  <Label x={510} y={93 + j * 30} anchor="start" size={12} tone="ink" bold>{w} {((p as number) * 100).toFixed(0)}%</Label>
                </g>
              ))}
              {s === 3 && <path d="M 357 88 C 357 20, 62 20, 62 44" fill="none" stroke={palette.muted} strokeWidth={1.6} strokeDasharray="5 4" markerEnd="url(#arrow)" />}
              {s === 3 && <Label x={210} y={16} size={11}>predicted feature fed back in</Label>}
            </g>
          )}
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 6. Layer skipping: where to exit (illustrative acceptance; Llama 3.1 8B byte costs).
 * ------------------------------------------------------------------------- */
const LS_ALPHA = (e: number) => 0.95 - 0.75 * Math.exp(-e / 7);
const LS_C = (e: number) => (e * 0.2181 + 0.5253) / 8.03;
const bestK = (a: number, c: number) => {
  let b = 1;
  for (let k = 2; k <= 10; k++) if (expTokens(a, k) / (1 + k * c) > expTokens(a, b) / (1 + b * c)) b = k;
  return b;
};
const LS_SPEED = (e: number) => { const a = LS_ALPHA(e), c = LS_C(e), k = bestK(a, c); return expTokens(a, k) / (1 + k * c); };
function LayerSkip() {
  const [e, setE] = useState(8);
  const W = 640, H = 250, L = 50, R = 20, T = 18, B = 44;
  const X = (v: number) => r1(L + ((v - 1) / 30) * (W - L - R));
  const Y = (v: number) => r1(T + (1 - v / 1.6) * (H - T - B));
  const d = Array.from({ length: 31 }, (_, i) => `${i ? "L" : "M"} ${X(i + 1)} ${Y(LS_SPEED(i + 1))}`).join(" ");
  const dA = Array.from({ length: 31 }, (_, i) => `${i ? "L" : "M"} ${X(i + 1)} ${Y(LS_ALPHA(i + 1))}`).join(" ");
  const dC = Array.from({ length: 31 }, (_, i) => `${i ? "L" : "M"} ${X(i + 1)} ${Y(LS_C(i + 1))}`).join(" ");
  const a = LS_ALPHA(e), c = LS_C(e), k = bestK(a, c);
  return (
    <div>
      <Svg w={W} h={H} label="As the exit layer moves deeper, the draft gets more accurate but more expensive; the speedup peaks in between">
        {[0, 0.4, 0.8, 1.2, 1.6].map((v) => <g key={v}><line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke={palette.line} strokeOpacity={0.3} /><Label x={L - 8} y={Y(v) + 4} anchor="end" size={11}>{v.toFixed(1)}</Label></g>)}
        {[1, 4, 8, 12, 16, 20, 24, 28, 31].map((v) => <Label key={v} x={X(v)} y={H - B + 16} size={11}>{v}</Label>)}
        <Label x={(L + W - R) / 2} y={H - 8} size={12} bold>Draft exits after layer E (of 32)</Label>
        <line x1={L} x2={W - R} y1={Y(1)} y2={Y(1)} stroke={palette.ochre} strokeDasharray="5 4" />
        <path d={dA} fill="none" stroke={palette.sage} strokeWidth={2} />
        <path d={dC} fill="none" stroke={palette.ochre} strokeWidth={2} />
        <path d={d} fill="none" stroke={palette.ink} strokeWidth={2.5} />
        <Label x={X(7)} y={Y(LS_ALPHA(7)) + 18} size={11} tone="sage" bold>acceptance α</Label>
        <Label x={X(25)} y={Y(LS_C(25)) + 16} size={11} tone="ochre" bold>draft cost c</Label>
        <Label x={X(18)} y={Y(LS_SPEED(18)) - 10} size={11} tone="ink" bold>speedup (best k)</Label>
        <motion.circle initial={false} animate={{ cx: X(e), cy: Y(LS_SPEED(e)) }} r={7} fill={palette.clay} stroke="var(--card-strong)" strokeWidth={2} />
      </Svg>
      <div className="mt-3"><Slider label="Exit layer E" value={e} min={1} max={31} onChange={setE} /></div>
      <Stats items={[["Acceptance α", a.toFixed(2)], ["Draft cost c", c.toFixed(3)], ["Best k", k], ["Speedup", `${LS_SPEED(e).toFixed(2)}×`]]} />
      <p className="mt-2 text-center text-xs text-muted">Draft cost is bytes read (first E layers + LM head of Llama 3.1 8B). The acceptance curve is illustrative; LayerSkip&apos;s training raises it, and easy tasks such as summarization sit much higher.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 7. Prompt lookup decoding.
 * ------------------------------------------------------------------------- */
const PROMPT = ["Note:", "the", "review", "is", "moved", "to", "Friday", "at", "3", "pm", "in", "room", "204", "."];
const OUT = ["So,", "your", "review", "is", "moved", "to"];
const PROP = ["Friday", "at", "3", "pm", "in"];
const TRUE = ["Friday", "at", "3", "pm", "."];
function PromptLookup() {
  const steps = [
    { title: "The prompt and the answer so far", text: "The user pasted a note and asked for a reminder message. The model has written “So, your review is moved to”. Words stand in for tokens here." },
    { title: "Look up the last two tokens in the prompt", text: "Take the last n = 2 tokens, “moved to”, and search the prompt for the same pair. Found. This is a plain string search, microseconds on the CPU, no neural network involved." },
    { title: "Propose what followed", text: "Propose the k = 5 tokens that followed the match in the prompt: “Friday at 3 pm in”. Draft cost: essentially zero." },
    { title: "Verify in one target pass", text: "The target checks all five at once. It agrees with “Friday at 3 pm” and then wants “.” instead of “in”. Keep 4 + the correction: 5 tokens for one pass. With no match in the prompt, the step is simply a normal decode step: nothing is lost." },
  ];
  const cw = 46;
  const cell = (x: number, y: number, t: string, tone: Tone, dim = false, key = "") => (
    <motion.g key={key} initial={false} animate={{ opacity: dim ? 0.25 : 1 }}>
      <rect x={x} y={y} width={cw - 3} height={28} rx={6} fill={palette[tone]} fillOpacity={0.18} stroke={palette[tone]} strokeWidth={1.2} />
      <Label x={x + (cw - 3) / 2} y={y + 18} size={11} tone="ink" bold>{t}</Label>
    </motion.g>
  );
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={640} h={230} label="Prompt lookup decoding: match the last tokens of the output in the prompt and propose what followed">
        <Label x={8} y={20} anchor="start" size={11} tone="ink" bold>Prompt</Label>
        {PROMPT.map((t, i) => cell(4 + i * cw, 28, t, s >= 1 && (i === 4 || i === 5) ? "clay" : s >= 2 && i >= 6 && i <= 10 ? "blue" : "line", false, "p" + i))}
        <Label x={8} y={94} anchor="start" size={11} tone="ink" bold>Output so far</Label>
        {OUT.map((t, i) => cell(4 + i * cw, 102, t, s >= 1 && i >= 4 ? "clay" : "line", false, "o" + i))}
        {s >= 2 && PROP.map((t, i) => cell(4 + (6 + i) * cw, 102, t, s >= 3 ? (i < 4 ? "sage" : "clay") : "blue", s >= 3 && i === 4, "d" + i))}
        {s >= 1 && <path d={`M ${4 + 5 * cw} 100 C ${4 + 5 * cw} 80, ${4 + 5 * cw} 80, ${4 + 5 * cw} 60`} fill="none" stroke={palette.clay} strokeWidth={1.5} strokeDasharray="4 3" markerEnd="url(#arrow)" />}
        {s >= 3 && <>
          <Label x={8} y={168} anchor="start" size={11} tone="ink" bold>Target says</Label>
          {TRUE.map((t, i) => cell(4 + (6 + i) * cw, 176, t, i < 4 ? "sage" : "clay", false, "t" + i))}
          <Label x={4 + 6 * cw - 8} y={194} anchor="end" size={11} tone="sage" bold>5 tokens, 1 pass →</Label>
        </>}
      </Svg>
    )} />
  );
}

const MEDUSA_CODE = `
class MedusaHead(nn.Module):        # one per look-ahead distance
    def __init__(self, d, vocab, lm_head):
        super().__init__()
        self.w1 = nn.Linear(d, d)    # zero init: starts as identity
        nn.init.zeros_(self.w1.weight)
        nn.init.zeros_(self.w1.bias)
        self.w2 = nn.Linear(d, vocab, bias=False)
        self.w2.weight.data.copy_(lm_head.weight)  # copy of LM head

    def forward(self, h):            # h: target's last hidden state
        return self.w2(F.silu(self.w1(h)) + h)     # logits, token t+1+k

# Medusa-1: target frozen; head k predicts the token k+1 steps ahead
loss = sum(cross_entropy(head(h[:, :-k-1]), tokens[:, k+1:]) * 0.8**k
           for k, head in enumerate(heads, start=1))
`;

const LOOKUP_CODE = `
def prompt_lookup(tokens, n=2, k=5):
    """Propose up to k tokens: find the last n tokens earlier on."""
    tail = tokens[-n:]
    for start in range(len(tokens) - n - 1, -1, -1):  # newest first
        if tokens[start:start + n] == tail:
            return tokens[start + n : start + n + k]  # what followed
    return []                                # no match: plain step
`;

export default function Chapter() {
  return (
    <>
      <p>
        <em>Acceptance rate and speedup</em> ended with a formula: speedup ≈ (tokens per round) ÷ (1 + <Tex>{"k\\,c"}</Tex>). Two numbers rule it, the
        acceptance rate <Tex>{"\\alpha"}</Tex> and the draft cost <Tex>{"c"}</Tex>, and a separate small draft model is not great at either. It has to share the
        target&apos;s tokenizer, it must be found or trained, it brings its own weights and KV cache, and because it is a whole model with many small layers its
        real cost <Tex>{"c"}</Tex> is often 0.1 or more. This chapter is about drafting <strong>with the target model itself</strong>: bolting tiny extra heads
        onto it (Medusa), training one small layer that continues its internal state (EAGLE), or reusing it with no extra network at all (layer skipping and
        prompt lookup). By the end you will know how each one drafts, how a whole tree of guesses is checked in one pass, and which to reach for.
      </p>

      <h2>What a separate draft really costs</h2>
      <p>
        Recall from <em>Why decode is memory-bound</em> that a decode step&apos;s time is roughly the bytes it reads divided by the memory bandwidth. So a quick way
        to estimate a drafter&apos;s cost <Tex>{"c"}</Tex> is to count the bytes one draft step reads and divide by the bytes a target step reads.
        <strong> Worked example.</strong> Llama 3.2 1B drafting for Llama 3.1 8B: 1.24B parameters × 2 bytes ≈ 2.5 GB per draft step, against 16 GB for the
        target. That is <Tex>{"c \\approx 0.15"}</Tex> before any launch overheads, and 2.5 GB of extra memory plus a second KV cache.
      </p>
      <p>
        One line item deserves attention: the <strong>output matrix</strong> (the LM head) that turns a hidden vector into a score for every vocabulary entry.
        For Llama 3.1 8B it is 4,096 × 128,256 ≈ 525M parameters, 1.05 GB. Any drafter that produces tokens has to read some output matrix at every step,
        and with a 128k vocabulary that alone costs <Tex>{"c \\approx 0.07"}</Tex>.
      </p>
      <Figure title="Reading the vocabulary makes drafting costly" caption="Switch the target between Llama 2 (32k vocabulary) and Llama 3.1 (128k). Notice how every method that reads a full vocabulary-sized matrix gets more expensive, Medusa most of all, and why EAGLE-3 drafts with a smaller 32k-token head.">
        <DraftCost />
      </Figure>

      <h2>Medusa: extra heads on the target</h2>
      <p>
        <strong>Medusa</strong> (Cai et al., 2024) starts from a simple observation. The target&apos;s last hidden state <Tex>{"h"}</Tex> already encodes a lot about
        where the text is going, not only the very next token. So train a few extra <strong>heads</strong> that read the same <Tex>{"h"}</Tex>: head 1 predicts the token
        after next, head 2 the one after that. Each head is one small residual layer plus its own output matrix:
      </p>
      <Tex block>{"p^{(k)} = \\mathrm{softmax}\\Big(W_2^{(k)}\\big(\\mathrm{SiLU}(W_1^{(k)} h) + h\\big)\\Big), \\qquad W_1 \\in \\mathbb{R}^{d\\times d},\\; W_2 \\in \\mathbb{R}^{d\\times V}"}</Tex>
      <Figure title="Several heads guess at once" caption="Step through one Medusa pass. Notice all heads read the same hidden state h in the same forward pass, so drafting costs no extra sequential steps. Notice too that confidence drops for heads further ahead (probabilities are illustrative).">
        <MedusaSteps />
      </Figure>
      <p>
        Training is cheap because the target can stay frozen (&ldquo;Medusa-1&rdquo;): <Tex>{"W_1"}</Tex> starts at zero, so each head begins as a copy of the LM
        head, and only the heads learn. The paper trained heads for Vicuna-7B in about 5 hours on one A100 with 60k ShareGPT conversations. &ldquo;Medusa-2&rdquo;
        also fine-tunes the target together with the heads, which raises acceptance but changes the model.
      </p>
      <Code title="a Medusa head and its training loss (simplified PyTorch)">{MEDUSA_CODE}</Code>
      <p>
        The heads have a built-in weakness: each guesses blind. Head 2 has to guess the token two ahead without knowing which token head 1 picked. Its top guess
        is right much less often, around 0.6 for the first head according to the EAGLE authors. Medusa&apos;s answer is not to trust a single guess per head but to
        keep the <strong>top few</strong> of each and try their combinations.
      </p>
      <Figure title="Guesses branch into a tree" caption="Choose how many guesses to keep from each head. Notice the tree grows multiplicatively (3 × 2 × 1 already gives 15 nodes) while expected tokens per round grow slowly. Notice too that keeping more of head 1 is the cheapest way to raise the expected tokens.">
        <TreeBuilder />
      </Figure>

      <h2>Checking a whole tree in one pass</h2>
      <p>
        A tree of candidates is no harder to verify than a single line. Flatten the tree into one sequence, then give the target an attention mask in which
        each node can see the context and its own <strong>ancestors</strong> and nothing else. This is the causal mask from <em>Draft and verify</em>,
        generalised from a line to a tree: every node gets exactly the prediction it would have got had its branch been the only one. Siblings also share a
        position index, since they compete for the same slot in the text.
      </p>
      <Figure title="Each guess sees only its own path" caption="Click a node in the tree or a row of the mask. Notice that each row lights up exactly the node's path back to the root; siblings never see each other. One pass over all 6 nodes checks 4 different continuations.">
        <TreeMask />
      </Figure>
      <p>
        After the pass, the engine walks the tree and keeps the longest path the target agrees with, plus the target&apos;s own next token, then compacts the
        accepted entries in the KV cache and discards the rest. The Medusa paper found that a carefully chosen sparse tree of 64 nodes accepted more than a
        dense tree of 256, because most combinations of unlikely guesses are never right.
      </p>
      <Callout kind="warn" title="A tree is free only while compute is spare">
        A 64-node tree means the verification pass processes 65 tokens per user. At batch size 1 that sits deep in the flat, memory-bound part of the curve from
        <em> Draft and verify</em>. At batch 8 it is already 520 tokens per pass, past the ideal H100 knee of about 295 for an 8B model, and each pass gets slower.
        Engines shrink the tree as the batch grows.
      </Callout>
      <p>
        One more caveat. For sampling, Medusa proposes a &ldquo;typical acceptance&rdquo; rule that accepts any candidate the target finds plausible enough. It is
        faster, but unlike the rejection-sampling rule from <em>Draft and verify</em> it does not reproduce the target&apos;s distribution exactly. With greedy
        decoding and a frozen target (Medusa-1), the output is identical to the target&apos;s.
      </p>

      <h2>EAGLE: continuing the target&apos;s thoughts</h2>
      <p>
        <strong>EAGLE</strong> (Li et al., 2024) fixes the blind-guessing problem. Instead of guessing tokens from one frozen hidden state, it trains a small
        <strong> autoregressive</strong> draft network that works one level below tokens, on the target&apos;s <strong>features</strong> (the hidden vector just
        before the LM head). Features change smoothly from one position to the next, so predicting the next feature is easier than predicting the next token
        directly. Two details make it work:
      </p>
      <ul>
        <li><strong>Feed the sampled token back in.</strong> After &ldquo;I&rdquo;, the target might write &ldquo;am&rdquo; or &ldquo;always&rdquo;; the feature alone cannot say which was sampled. EAGLE&apos;s input at each step is the feature <em>and</em> the embedding of the token that was actually chosen. On Vicuna-7B this one change raised the speedup from 1.9× to 2.8×.</li>
        <li><strong>Reuse the target&apos;s embedding and LM head.</strong> Only a fully connected layer (2<Tex>{"d"}</Tex> → <Tex>{"d"}</Tex>) and one transformer decoder layer are trained: about 0.24B parameters for a 7B target and 0.99B for a 70B one.</li>
      </ul>
      <Figure title="The chosen word clears up the guess" caption="Step through EAGLE drafting. Compare step 2 (feature only, the guess is spread over two possible continuations) with step 3 (feature + sampled token, the guess is sharp). Probabilities are illustrative.">
        <EagleSteps />
      </Figure>
      <Analogy title="Finishing someone's sentence">
        <p>
          A Medusa head is like guessing the third word of someone&apos;s sentence while they are still saying the first, without hearing the second. EAGLE is a
          colleague who has been listening to the speaker&apos;s train of thought (the features), hears each word as it is actually said (the sampled token), and
          keeps continuing it a few words ahead. The analogy breaks in one place: the colleague&apos;s guesses never go into the text unchecked; the speaker still
          approves every word.
        </p>
      </Analogy>
      <p>
        Because the draft is one layer, a draft step costs a few percent of a target step: for Llama 2 7B about 0.73 GB of reads against 13.5 GB,
        <Tex>{"\\ c \\approx 0.05"}</Tex>. Its first-token acceptance on MT-bench (a standard set of chat questions) is about 0.8 (versus about 0.6 for Medusa&apos;s heads), and an average round
        yields about 3.6 to 4 tokens. The authors report 2.7–3.5× lower latency for LLaMA2-Chat 70B, and the method is lossless: verification uses the usual
        rejection-sampling rule, and the target is not changed. Training the 70B drafter took 1–2 days on four A100s.
      </p>
      <h3>EAGLE-2 and EAGLE-3</h3>
      <p>
        <strong>EAGLE-2</strong> made the tree <em>dynamic</em>: the draft&apos;s own confidence approximates how likely a branch is to be accepted, so the tree
        grows deep where the draft is sure and wide where it is not. <strong>EAGLE-3</strong> (2025) drops the feature-prediction target and predicts tokens
        directly from a fusion of low-, middle- and high-layer features, and during training feeds the drafter its own earlier outputs (&ldquo;training-time
        test&rdquo;) so it learns to cope with its own mistakes. On Llama 3.1 8B Instruct it reports 4.40× on MT-bench with about 6.1 tokens accepted per round,
        against 3.16× for EAGLE-2. Its released Llama 3.1 8B drafter also uses a 32,000-token draft vocabulary instead of the full 128,256, which cuts the
        output-matrix read per draft step by 4×.
      </p>
      <h3>Built in from the start</h3>
      <p>
        Medusa and EAGLE add the guesser to a finished model. You can also train it together with the model. DeepSeek-V3 has
        a <Term tip="Multi-token prediction: an extra module trained alongside the model to predict the token after next.">multi-token prediction</Term> module,
        used as a one-token draft at inference. That is the 85–90% acceptance and 1.8× you checked by hand in <em>Acceptance rate and speedup</em>.
      </p>
      <Picture>
        <p>
          Picture the target model as a long assembly line that ends in a feature vector and an LM head. Medusa adds a few extra exit chutes at the very end
          that each guess a fixed distance ahead. EAGLE adds a short side loop: a single extra workstation that takes the line&apos;s last output plus the
          token just chosen, and runs it around a few times to sketch the next few tokens. Either way, the main line then checks the sketch in one pass.
        </p>
      </Picture>

      <h2>Self-speculation: no extra network at all</h2>
      <h3>Exit early, then finish the job</h3>
      <p>
        The target&apos;s own first layers are a ready-made draft model: run only layers 1 to <Tex>{"E"}</Tex>, send the result straight to the LM head, and you have
        a guess. Verification runs the full model over the drafted tokens. There is no second set of weights, and the KV entries of the first <Tex>{"E"}</Tex> layers
        computed while drafting can be reused during verification. The catch is that ordinary models make poor guesses from early layers, because they were never
        trained to. <strong>LayerSkip</strong> (Elhoushi et al., 2024) fixes that with training: layer dropout that rises with depth plus a loss that asks every
        layer&apos;s output to predict the next token through the shared LM head. It reports up to 2.16× on CNN/DailyMail summarization, 1.82× on coding and 2.0× on
        a semantic-parsing task.
      </p>
      <Figure title="Leave too early and the guess is wrong" caption="Drag the exit layer. Notice the trade-off: exit too early and almost every guess is rejected (low α); exit too late and drafting costs nearly as much as the target (high c). The speedup peaks in between.">
        <LayerSkip />
      </Figure>
      <h3>Copy from the prompt</h3>
      <p>
        Many outputs repeat their input: a summary quotes the document, an edited file repeats most of the original, an answer cites retrieved passages.
        <strong> Prompt lookup decoding</strong> exploits this with no model at all. It takes the last few generated tokens, finds the same sequence earlier in
        the prompt, and proposes whatever followed it there.
      </p>
      <Figure title="Copy the draft from the prompt" caption="Step through one round. Notice the drafting is a string search, so c ≈ 0. On text that copies the prompt, many guesses are accepted; on new text there is simply no match and nothing is lost.">
        <PromptLookup />
      </Figure>
      <Code title="prompt lookup: the whole drafter">{LOOKUP_CODE}</Code>
      <p>
        It is built into Hugging Face Transformers, vLLM and others as an &ldquo;n-gram&rdquo; drafter (an n-gram is a run of n tokens in a row).
      </p>

      <h2>Choosing a method</h2>
      <Figure title="What the papers report" caption="Published speedups at batch size 1, each from its own paper. They use different models, benchmarks and GPUs, so compare them only roughly.">
        <Bars format={(v) => `${v.toFixed(2)}×`} items={[
          { label: "Medusa-1 (frozen target)", value: 2.18, tone: "teal", note: "Vicuna-7B, MT-bench (Cai et al., 2024)" },
          { label: "Medusa-2 (target fine-tuned too)", value: 2.83, tone: "teal", note: "Vicuna-7B, MT-bench" },
          { label: "EAGLE-2", value: 3.16, tone: "clay", note: "Llama 3.1 8B Instruct, MT-bench, greedy (from the EAGLE-3 paper)" },
          { label: "EAGLE-3", value: 4.4, tone: "clay", note: "Llama 3.1 8B Instruct, MT-bench, greedy" },
          { label: "LayerSkip", value: 2.16, tone: "plum", note: "best task: CNN/DailyMail summarization (Elhoushi et al., 2024)" },
          { label: "DeepSeek-V3 multi-token prediction", value: 1.8, tone: "blue", note: "tokens per second, k = 1 (DeepSeek-V3 technical report)" },
        ]} />
      </Figure>
      <DataTable
        head={["Method", "What you train", "Draft cost c", "Extra memory", "Output exact?"]}
        rows={[
          ["Separate small model", "Pick or distill a model with the same tokenizer", "≈ 0.1–0.2", "Its weights + its KV cache", "Yes"],
          ["Medusa", "A few heads (hours on one GPU)", "No extra steps; heads add to the verify pass", "Heads (each with a vocab-sized matrix)", "Greedy: yes. Typical acceptance: no"],
          ["EAGLE / EAGLE-3", "One layer + FC (1–2 days)", "≈ 0.05", "≈ 0.5–1 GB", "Yes"],
          ["Layer skip (LayerSkip)", "Continued training of the target itself", "E / L of a step", "None", "Yes"],
          ["Prompt lookup", "Nothing", "≈ 0", "None", "Yes"],
        ]}
      />
      <p>
        In practice, serving engines such as vLLM, SGLang and TensorRT-LLM all support EAGLE-style drafters, a popular choice when a trained drafter exists for your model,
        and prompt lookup is a free extra for copy-heavy workloads. All of them inherit the limit from <em>Acceptance rate and speedup</em>: verifying a tree
        uses spare compute, so the benefit shrinks as batches grow (EAGLE-3 reports 1.38× throughput at batch 64 in SGLang, against 4.4× latency at batch 1).
      </p>
      <Callout>
        Every method here keeps the same two-part recipe as <em>Draft and verify</em>: a cheap proposer and one parallel check by the real model. They differ
        only in where the proposal comes from, and moving it inside the target is what drives <Tex>{"c"}</Tex> toward zero and <Tex>{"\\alpha"}</Tex> up.
      </Callout>

      <Quiz
        q="Why does EAGLE feed the embedding of the sampled token into its draft layer, not just the target's feature?"
        choices={["To save memory", "Because the feature alone cannot tell which of several likely tokens was actually sampled", "Because the LM head needs it", "To make the output exact"]}
        answer={1}
        explain="After “I”, the feature is the same whether sampling picked “am” or “always”, yet the next word depends heavily on which. Giving the drafter the chosen token removes that ambiguity; on Vicuna-7B it raised EAGLE's speedup from 1.9× to 2.8×."
      />
      <Quiz
        q="Medusa keeps the top 4 guesses from head 1, top 4 from head 2 and top 4 from head 3, as a full tree. How many draft tokens go into the verification pass?"
        choices={["12", "64", "84", "4"]}
        answer={2}
        explain="4 + 4×4 + 4×4×4 = 4 + 16 + 64 = 84 nodes. A full tree grows multiplicatively, which is why Medusa prunes it to a sparse tree (64 nodes in the paper) that keeps only the likely combinations, and why big trees stop paying off once batches are large."
      />
      <Quiz
        q="A drafter for Llama 3.1 8B must read a 4,096 × 128,256 output matrix in BF16 at every draft step. What draft cost c does that matrix alone add?"
        choices={["About 0.007", "About 0.07", "About 0.7", "Nothing: the LM head is shared"]}
        answer={1}
        explain="4,096 × 128,256 × 2 bytes ≈ 1.05 GB, against about 16 GB for a full target step: c ≈ 0.065. Sharing the matrix saves memory, not reads. Cutting the draft vocabulary to 32k, as EAGLE-3's drafter does, reduces it to about 0.26 GB."
      />

      <Recap items={[
        <>A separate draft model costs <Tex>{"c \\approx 0.15"}</Tex> or more and extra memory; drafting from the target itself drives that cost toward zero.</>,
        <>Medusa adds heads that each guess a fixed distance ahead from the last hidden state, in the same pass; their guesses are blind, so it verifies a tree of top-k combinations.</>,
        <>Tree attention verifies many candidate branches in one pass by letting each node see only its ancestors; the tree is free only while compute is spare.</>,
        <>EAGLE trains one layer that continues the target&apos;s features, fed with the sampled token, reaching about 0.8 acceptance at <Tex>{"c \\approx 0.05"}</Tex>; EAGLE-3 reports 4.4× on Llama 3.1 8B.</>,
        <>Self-speculation needs no extra network: exit early (LayerSkip, up to 2.16×) or copy from the prompt (n-gram lookup, free on copy-heavy text).</>,
      ]} />
      <p>
        That ends the lesson on fewer steps. You now know how to guess several tokens cheaply, how one pass of the big model checks them all, and how to predict
        the speedup from <Tex>{"\\alpha"}</Tex>, <Tex>{"c"}</Tex> and <Tex>{"k"}</Tex>.
      </p>
      <p>Next: <em>Is the faster model still good?</em>, because you have now made the model cheaper in many ways, and you need to check that nothing broke.</p>
    </>
  );
}
