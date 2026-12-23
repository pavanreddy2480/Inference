"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Box, Arrow, Label, Tex, palette, usePlay,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Term, type Tone,
} from "@/components/kit";
import { ChanceField } from "@/components/figures/solids";

/* ----------------------------------------------------------------------------
 * Shared toy data: the model has read "The cat sat on the" and scores 8 words.
 * (A real Llama 3 model scores all 128,256 vocabulary entries.)
 * ------------------------------------------------------------------------- */
const WORDS = ["mat", "floor", "sofa", "bed", "roof", "chair", "moon", "banana"];
const LOGITS = [5.2, 4.6, 4.3, 3.9, 3.0, 2.7, 0.8, -1.5];

function softmax(z: number[], T = 1): number[] {
  const s = z.map((v) => v / T);
  const m = Math.max(...s);
  const e = s.map((v) => Math.exp(v - m));
  const Z = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / Z);
}
const r1 = (v: number) => Math.round(v * 10) / 10;
const pct = (p: number) => (p >= 0.1 ? `${(p * 100).toFixed(0)}%` : p >= 0.001 ? `${(p * 100).toFixed(1)}%` : "<0.1%");

/* Deterministic pseudo-random numbers (no Math.random: avoids hydration mismatches). */
function rng(seed: number) {
  let s = (seed * 2654435761) % 4294967296;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

/* ----------------------------------------------------------------------------
 * Figure 1: the output head turns the last hidden vector into one score per word.
 * ------------------------------------------------------------------------- */
function OutputHead() {
  const [n, btn] = usePlay();
  const prompt = ["The", "cat", "sat", "on", "the"];
  const shown = WORDS.slice(0, 7);
  const lg = LOGITS.slice(0, 7);
  return (
    <div>
      <Svg w={680} h={300} label="The last token's hidden vector is multiplied by the output head matrix, giving one score (logit) per vocabulary word">
        {prompt.map((t, i) => (
          <g key={i}>
            <rect x={10} y={30 + i * 44} width={64} height={32} rx={7} fill={palette.card}
              stroke={i === 4 ? palette.clay : palette.line} strokeWidth={i === 4 ? 2 : 1.2} />
            <Label x={42} y={51 + i * 44} size={13} tone="ink" bold={i === 4}>{t}</Label>
          </g>
        ))}
        <Arrow x1={78} y1={150} x2={104} y2={150} />
        <Box x={108} y={70} w={92} h={160} label="32 layers" sub="attention + MLP" tone="blue" fill />
        <Arrow x1={204} y1={150} x2={230} y2={150} />
        {Array.from({ length: 8 }).map((_, i) => (
          <motion.rect key={i} x={236} y={82 + i * 17} width={22} height={14} rx={3} fill={palette.plum}
            initial={false} animate={{ fillOpacity: n > 0 ? 0.25 + ((i * 37) % 60) / 100 : 0.25 }} transition={{ delay: 0.3 }} />
        ))}
        <Label x={247} y={240} size={11}>last token&apos;s</Label>
        <Label x={247} y={254} size={11}>hidden vector</Label>
        <Label x={247} y={268} size={11}>(4,096 numbers)</Label>
        <Arrow x1={264} y1={150} x2={290} y2={150} />
        <rect x={294} y={60} width={120} height={180} rx={8} fill={palette.ochre} fillOpacity={0.15} stroke={palette.ochre} strokeWidth={1.5} />
        {Array.from({ length: 9 }).map((_, i) => (
          <line key={i} x1={294 + (i + 1) * 12} x2={294 + (i + 1) * 12} y1={60} y2={240} stroke={palette.ochre} strokeOpacity={0.35} />
        ))}
        <Label x={354} y={48} size={12} tone="ink" bold>output head</Label>
        <Label x={354} y={258} size={11}>4,096 × 128,256</Label>
        <Label x={354} y={272} size={11}>weights</Label>
        <Arrow x1={418} y1={150} x2={444} y2={150} />
        <Label x={560} y={22} size={12} tone="ink" bold>one score (logit) per word</Label>
        {shown.map((w, i) => {
          const y = 34 + i * 30;
          const v = lg[i];
          const zero = 520;
          const wpx = Math.abs(v) * 22;
          return (
            <g key={w}>
              <Label x={508} y={y + 15} anchor="end" size={12} tone="ink">{w}</Label>
              <motion.rect y={y + 3} height={18} rx={3} fill={v >= 0 ? palette.clay : palette.muted} fillOpacity={0.6}
                initial={false}
                animate={{ x: r1(v >= 0 ? zero : zero - (n > 0 ? wpx : 0)), width: r1(n > 0 ? wpx : 0) }}
                transition={{ duration: 0.5, delay: n > 0 ? 0.6 + i * 0.08 : 0 }} />
              <motion.text x={r1(zero + Math.max(0, v) * 22 + 6)} y={y + 16} fontSize={11} fill={palette.muted}
                initial={false} animate={{ opacity: n > 0 ? 1 : 0 }} transition={{ delay: 0.9 + i * 0.08 }}>{v.toFixed(1)}</motion.text>
            </g>
          );
        })}
        <line x1={520} x2={520} y1={34} y2={244} stroke={palette.line} />
        <Label x={560} y={268} size={11}>… and 128,249 more rows</Label>
      </Svg>
      <div className="mt-2 flex justify-center">{btn}</div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Figure 2: softmax, one row per word: logit → e^logit → share of the total.
 * ------------------------------------------------------------------------- */
function SoftmaxTable() {
  const [z, setZ] = useState(LOGITS);
  const [pick, setPick] = useState(6);
  const e = z.map((v) => Math.exp(v));
  const sum = e.reduce((a, b) => a + b, 0);
  const p = e.map((v) => v / sum);
  const rowH = 28, top = 40;
  return (
    <div>
      <Svg w={680} h={top + rowH * 8 + 40} label="Softmax table: each logit is exponentiated, then divided by the sum of all exponentials">
        <Label x={70} y={24} anchor="end" size={11} bold tone="ink">word</Label>
        <Label x={190} y={24} size={11} bold tone="ink">logit (score)</Label>
        <Label x={350} y={24} size={11} bold tone="ink">e^logit</Label>
        <Label x={540} y={24} size={11} bold tone="ink">probability = e^logit ÷ sum</Label>
        {z.map((v, i) => {
          const y = top + i * rowH;
          const zero = 190;
          const sel = i === pick;
          return (
            <g key={i} onClick={() => setPick(i)} style={{ cursor: "pointer" }}>
              {sel && <rect x={4} y={y - 2} width={672} height={rowH - 2} rx={6} fill={palette.clay} fillOpacity={0.08} />}
              <Label x={70} y={y + 16} anchor="end" size={12} tone="ink" bold={sel}>{WORDS[i]}</Label>
              <motion.rect y={y + 4} height={16} rx={3} fill={v >= 0 ? palette.clay : palette.muted} fillOpacity={0.55}
                initial={false} animate={{ x: r1(v >= 0 ? zero : zero + v * 11), width: r1(Math.abs(v) * 11) }} transition={{ duration: 0.2 }} />
              <text x={r1(v >= 0 ? zero + v * 11 + 5 : zero + 5)} y={y + 16} fontSize={11} fill={palette.muted}>{v.toFixed(1)}</text>
              <text x={350} y={y + 16} fontSize={12} textAnchor="middle" fill={palette.ink} fontFamily="var(--font-code)">{e[i] >= 10 ? e[i].toFixed(0) : e[i].toFixed(2)}</text>
              <motion.rect x={430} y={y + 4} height={16} rx={3} fill={palette.sage} fillOpacity={0.65}
                initial={false} animate={{ width: r1(Math.max(1, p[i] * 200)) }} transition={{ duration: 0.2 }} />
              <text x={r1(436 + p[i] * 200)} y={y + 16} fontSize={11} fill={palette.ink}>{pct(p[i])}</text>
            </g>
          );
        })}
        <line x1={190} x2={190} y1={top - 4} y2={top + rowH * 8} stroke={palette.line} />
        <line x1={300} x2={400} y1={top + rowH * 8 + 4} y2={top + rowH * 8 + 4} stroke={palette.line} />
        <Label x={350} y={top + rowH * 8 + 22} size={12} tone="ink" bold>{`sum = ${sum.toFixed(0)}`}</Label>
        <Label x={540} y={top + rowH * 8 + 22} size={12} tone="ink" bold>total = 100%</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label={`logit of “${WORDS[pick]}”`} value={z[pick]} min={-3} max={8} step={0.1}
          onChange={(v) => setZ(z.map((o, k) => (k === pick ? v : o)))} format={(v) => v.toFixed(1)} />
        <div className="flex justify-end">
          <button onClick={() => setZ(LOGITS)} className="min-h-9 cursor-pointer rounded-full bg-sunken px-4 py-1.5 font-sans text-[0.92rem] font-medium text-ink transition hover:bg-hover">Reset</button>
        </div>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Figure 3: greedy vs sampling on a tiny toy "model" (a next-word table).
 * ------------------------------------------------------------------------- */
const TOY: Record<string, [string, number][]> = {
  the: [["cat", 0.5], ["dog", 0.3], ["mat", 0.2]],
  cat: [["sat", 0.6], ["ran", 0.4]],
  dog: [["sat", 0.5], ["ran", 0.5]],
  sat: [["on", 0.85], ["down", 0.15]],
  ran: [["to", 0.6], ["away", 0.4]],
  on: [["the", 1]],
  to: [["the", 1]],
  mat: [[".", 1]],
  down: [[".", 1]],
  away: [[".", 1]],
  ".": [["<end>", 1]],
};
function generate(mode: "greedy" | "sample", seed: number): string[] {
  const r = rng(seed + 1);
  const out = ["the"];
  while (out.length < 16) {
    const opts = TOY[out[out.length - 1]];
    let next = opts[0][0];
    if (mode === "sample") {
      let u = r(), acc = 0;
      for (const [w, p] of opts) { acc += p; if (u <= acc) { next = w; break; } }
    }
    out.push(next);
    if (next === "<end>") break;
  }
  return out;
}
function GreedyVsSample() {
  const [mode, setMode] = useState<"greedy" | "sample">("greedy");
  const [run, setRun] = useState(0);
  const seq = generate(mode, run);
  const ended = seq[seq.length - 1] === "<end>";
  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <Choice value={mode} onChange={(m) => { setMode(m); setRun(0); }} options={[{ value: "greedy", label: "Greedy (always the top word)" }, { value: "sample", label: "Sample (roll the dice)" }]} />
        <button onClick={() => setRun(run + 1)} className="min-h-9 cursor-pointer rounded-full bg-sunken px-4 py-1.5 font-sans text-[0.92rem] font-medium text-ink transition hover:bg-hover">Generate again</button>
      </div>
      <div key={`${mode}-${run}`} className="mt-4 flex min-h-[84px] flex-wrap content-start gap-1.5">
        {seq.map((w, i) => (
          <motion.span key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}
            className="rounded-md border px-2 py-0.5 font-mono text-sm"
            style={{
              borderColor: w === "<end>" ? palette.sage : i === 0 ? palette.blue : palette.line,
              color: w === "<end>" ? palette.sage : "var(--ink)",
            }}>{w}</motion.span>
        ))}
        {!ended && <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 }} className="px-1 py-0.5 text-sm text-muted">… (stopped at 16 words)</motion.span>}
      </div>
      <p className="mt-2 text-sm text-muted">
        Run {run + 1}. {mode === "greedy"
          ? "Greedy gives the same text every time, and here it never reaches the end: “the cat sat on the cat sat on…”."
          : ended ? "This run reached the end token. Press again: the text changes." : "This run looped for a while. Press again: the text changes."}
      </p>
      <p className="mt-1 text-xs text-muted">The toy “model” is a lookup table: after “the” it gives cat 50%, dog 30%, mat 20%; after “sat”, on 85%, down 15%; and so on.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Figure 4: temperature reshapes the distribution.
 * ------------------------------------------------------------------------- */
function Temperature() {
  const [T, setT] = useState(1);
  const p = softmax(LOGITS, T);
  const ref = softmax(LOGITS, 1);
  const base = 200, scale = 170, bw = 56;
  const outsideTop3 = p.slice(3).reduce((a, b) => a + b, 0);
  return (
    <div>
      <Svg w={660} h={250} label="Probability bars for eight words; temperature makes them spikier or flatter">
        <line x1={20} x2={640} y1={base} y2={base} stroke={palette.line} />
        {p.map((v, i) => {
          const x = 32 + i * 76;
          return (
            <g key={i}>
              <rect x={x} y={(base - ref[i] * scale).toFixed(1)} width={bw} height={(ref[i] * scale).toFixed(1)} rx={4} fill="none" stroke={palette.muted} strokeDasharray="3 3" />
              <motion.rect x={x} width={bw} rx={4} fill={palette.clay} fillOpacity={0.6} initial={false}
                animate={{ y: r1(base - v * scale), height: r1(Math.max(0.5, v * scale)) }} transition={{ duration: 0.2 }} />
              <Label x={x + bw / 2} y={base + 18} size={12} tone="ink">{WORDS[i]}</Label>
              <Label x={x + bw / 2} y={r1(Math.max(14, base - Math.max(v, ref[i]) * scale - 6))} size={11}>{pct(v)}</Label>
            </g>
          );
        })}
        <Label x={640} y={242} anchor="end" size={11}>dashed outline = temperature 1 (the model&apos;s own probabilities)</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Temperature T" value={T} min={0.1} max={3} step={0.05} onChange={setT} format={(v) => v.toFixed(2)} />
        <div className="flex flex-wrap gap-2">
          {[0.2, 0.7, 1, 2].map((t) => (
            <button key={t} onClick={() => setT(t)} className="min-h-9 cursor-pointer rounded-full bg-sunken px-4 py-1.5 font-sans text-[0.92rem] font-medium text-ink transition hover:bg-hover">T = {t}</button>
          ))}
        </div>
      </div>
      <Stats items={[["chance of “mat”", pct(p[0])], ["chance of a word outside the top 3", pct(outsideTop3)], ["chance of “banana”", pct(p[7])]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Figure 5: top-k and top-p cut the tail; top-p adapts to how sure the model is.
 * ------------------------------------------------------------------------- */
const CONTEXTS = {
  open: { prompt: "The cat sat on the …", words: WORDS, logits: LOGITS },
  sure: { prompt: "The capital of France is …", words: ["Paris", "a", "the", "located", "home", "Lyon", "known", "banana"], logits: [8.0, 4.6, 4.2, 3.4, 2.8, 2.0, 1.6, -2.0] },
};
function TopKTopP() {
  const [ctx, setCtx] = useState<"open" | "sure">("open");
  const [method, setMethod] = useState<"k" | "p">("k");
  const [k, setK] = useState(3);
  const [pp, setPp] = useState(0.9);
  const C = CONTEXTS[ctx];
  const p = softmax(C.logits);
  let cum = 0;
  const keep = p.map((v, i) => {
    if (method === "k") return i < k;
    const inside = cum < pp; // smallest top set whose total reaches p
    cum += v;
    return inside;
  });
  const kept = p.reduce((a, v, i) => a + (keep[i] ? v : 0), 0);
  const q = p.map((v, i) => (keep[i] ? v / kept : 0));
  const nKept = keep.filter(Boolean).length;
  const base = 200, scale = 170, bw = 56;
  return (
    <div>
      <div className="space-y-3">
        <Choice label="Context" value={ctx} onChange={setCtx} options={[{ value: "open", label: "The cat sat on the…" }, { value: "sure", label: "The capital of France is…" }]} />
        <Choice label="Filter" value={method} onChange={setMethod} options={[{ value: "k", label: "top-k" }, { value: "p", label: "top-p (nucleus)" }]} />
      </div>
      <Svg w={660} h={250} label="Bars for kept words are coloured and renormalised; cut words are grey">
        <line x1={20} x2={640} y1={base} y2={base} stroke={palette.line} />
        {p.map((v, i) => {
          const x = 32 + i * 76;
          const h = keep[i] ? q[i] : v;
          return (
            <g key={i}>
              <motion.rect x={x} width={bw} rx={4} initial={false}
                animate={{ y: r1(base - h * scale), height: r1(Math.max(0.5, h * scale)), fill: keep[i] ? palette.sage : palette.muted, fillOpacity: keep[i] ? 0.65 : 0.2 }}
                transition={{ duration: 0.25 }} />
              <Label x={x + bw / 2} y={base + 18} size={12} tone={keep[i] ? "ink" : "muted"}>{C.words[i]}</Label>
              <Label x={x + bw / 2} y={r1(Math.max(14, base - h * scale - 6))} size={11} tone={keep[i] ? "ink" : "muted"}>{keep[i] ? pct(q[i]) : `✕ ${pct(v)}`}</Label>
            </g>
          );
        })}
        <Label x={640} y={242} anchor="end" size={11}>green = kept and rescaled to sum to 100% · grey ✕ = cut (its old probability shown)</Label>
      </Svg>
      <div className="mt-3">
        {method === "k"
          ? <Slider label="k (words kept)" value={k} min={1} max={8} onChange={setK} />
          : <Slider label="p (probability kept)" value={pp} min={0.3} max={0.99} step={0.01} onChange={setPp} format={(v) => v.toFixed(2)} />}
      </div>
      <Stats items={[["words kept", `${nKept} of 8`], ["probability they had before", pct(kept)], ["what is cut", pct(1 - kept)]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Figure 6: a repetition penalty lowers words that already appeared.
 * ------------------------------------------------------------------------- */
function Penalty() {
  const [pen, setPen] = useState(0);
  const words = ["cat", "dog", "sat", "bird", "on", "mouse", "the", "fox"];
  const used = [2, 0, 2, 0, 2, 0, 3, 0]; // times each word already appears in "the cat sat on the cat sat on the"
  const z = [4.0, 3.1, 1.0, 2.7, 0.6, 2.4, 1.3, 1.6];
  const adj = z.map((v, i) => v - pen * used[i]);
  const p0 = softmax(z), p = softmax(adj);
  const base = 190, scale = 170, bw = 56;
  return (
    <div>
      <p className="mb-2 text-center font-mono text-sm text-soft">text so far: “the cat sat on the cat sat on the”</p>
      <Svg w={660} h={240} label="Next-word probabilities with a frequency penalty that lowers already-used words">
        <line x1={20} x2={640} y1={base} y2={base} stroke={palette.line} />
        {p.map((v, i) => {
          const x = 32 + i * 76;
          return (
            <g key={i}>
              <rect x={x} y={(base - p0[i] * scale).toFixed(1)} width={bw} height={(p0[i] * scale).toFixed(1)} rx={4} fill="none" stroke={palette.muted} strokeDasharray="3 3" />
              <motion.rect x={x} width={bw} rx={4} fill={used[i] ? palette.ochre : palette.blue} fillOpacity={0.6} initial={false}
                animate={{ y: r1(base - v * scale), height: r1(Math.max(0.5, v * scale)) }} transition={{ duration: 0.2 }} />
              <Label x={x + bw / 2} y={base + 18} size={12} tone="ink">{words[i]}</Label>
              <Label x={x + bw / 2} y={r1(Math.max(14, base - Math.max(v, p0[i]) * scale - 6))} size={11}>{pct(v)}</Label>
            </g>
          );
        })}
        <Label x={640} y={232} anchor="end" size={11}>orange = already used (penalised) · blue = new · dashed = no penalty</Label>
      </Svg>
      <Slider label="Frequency penalty" value={pen} min={0} max={1.5} step={0.05} onChange={setPen} format={(v) => v.toFixed(2)} />
      <p className="mt-2 text-xs text-muted">Each used word&apos;s logit is lowered by penalty × (times it appeared). Toy numbers.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Figure 7: beam search with width 2, step by step.
 * ------------------------------------------------------------------------- */
type BNode = { id: string; x: number; y: number; word: string; p: number; total: string; parent?: string; level: number };
const BN: BNode[] = [
  { id: "s", x: 10, y: 140, word: "<start>", p: 1, total: "", level: 0 },
  { id: "the", x: 160, y: 50, word: "the", p: 0.5, total: "0.50", parent: "s", level: 1 },
  { id: "a", x: 160, y: 140, word: "a", p: 0.4, total: "0.40", parent: "s", level: 1 },
  { id: "my", x: 160, y: 230, word: "my", p: 0.1, total: "0.10", parent: "s", level: 1 },
  { id: "the cat", x: 360, y: 10, word: "cat", p: 0.4, total: "0.5×0.4 = 0.20", parent: "the", level: 2 },
  { id: "the dog", x: 360, y: 80, word: "dog", p: 0.35, total: "0.5×0.35 = 0.175", parent: "the", level: 2 },
  { id: "a dog", x: 360, y: 150, word: "dog", p: 0.9, total: "0.4×0.9 = 0.36", parent: "a", level: 2 },
  { id: "a cat", x: 360, y: 220, word: "cat", p: 0.05, total: "0.4×0.05 = 0.02", parent: "a", level: 2 },
];
function BeamSearch() {
  const steps = [
    { title: "Start", text: "Beam width 2: we will keep the 2 best partial sentences at every step, not just 1." },
    { title: "Expand: score the first word", text: "One forward pass gives probabilities for the first word: the 0.50, a 0.40, my 0.10." },
    { title: "Prune to 2", text: "Keep the two best (“the”, “a”). Drop “my”. Greedy would keep only “the”." },
    { title: "Expand both beams", text: "Run the model on each kept beam. A sentence's score is the product of its word probabilities: “the cat” = 0.5 × 0.4 = 0.20, but “a dog” = 0.4 × 0.9 = 0.36." },
    { title: "Prune to 2 again", text: "Keep “a dog” (0.36) and “the cat” (0.20). Greedy took “the” first and ended with “the cat” at 0.20; beam search found a better sentence that started with a less likely word." },
  ];
  const visible = (b: BNode, s: number) => b.level === 0 || (b.level === 1 && s >= 1) || (b.level === 2 && s >= 3);
  const kept = (b: BNode, s: number) => {
    if (b.level === 1 && s >= 2) return b.id !== "my";
    if (b.level === 2 && s >= 4) return b.id === "a dog" || b.id === "the cat";
    return true;
  };
  const W = 120, H = 46;
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={660} h={290} label="Beam search tree with width 2 over two steps">
        {BN.filter((b) => b.parent && visible(b, s)).map((b) => {
          const par = BN.find((q) => q.id === b.parent)!;
          const pw = par.level === 0 ? 90 : W;
          return (
            <motion.line key={"l" + b.id} x1={par.x + pw} y1={par.y + H / 2} x2={b.x} y2={b.y + H / 2}
              stroke={palette.muted} strokeWidth={1.6} initial={{ opacity: 0 }}
              animate={{ opacity: kept(b, s) ? 0.9 : 0.2 }} strokeDasharray={kept(b, s) ? undefined : "4 4"} />
          );
        })}
        {BN.filter((b) => visible(b, s)).map((b) => {
          const k = kept(b, s);
          const best = s >= 4 && b.id === "a dog";
          const tone: Tone = b.level === 0 ? "line" : !k ? "line" : best ? "sage" : "blue";
          const w = b.level === 0 ? 90 : W;
          return (
            <motion.g key={b.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: k ? 1 : 0.35, x: 0 }} transition={{ duration: 0.35 }}>
              <rect x={b.x} y={b.y} width={w} height={H} rx={8} fill={palette.card} stroke={palette[tone]} strokeWidth={best ? 2.5 : 1.5} />
              <text x={b.x + w / 2} y={b.y + (b.level ? 19 : 28)} textAnchor="middle" fontSize={13} fontWeight={600} fill={palette.ink}>
                {b.level === 2 ? `${b.parent} ${b.word}` : b.word}
              </text>
              {b.level > 0 && <text x={b.x + w / 2} y={b.y + 36} textAnchor="middle" fontSize={11} fill={palette.muted}>p = {b.p}</text>}
              {b.level > 0 && (
                <text x={b.x + w + 8} y={b.y + 27} fontSize={11} fill={k ? palette.ink : palette.muted}>
                  {b.level === 2 ? `total ${b.total}` : ""}{!k ? (b.level === 2 ? "  ✕" : " ✕ pruned") : ""}
                </text>
              )}
            </motion.g>
          );
        })}
        {s >= 4 && <Label x={650} y={282} anchor="end" size={12} tone="sage" bold>best: “a dog” (0.36) beats greedy&apos;s “the cat” (0.20)</Label>}
      </Svg>
    )} />
  );
}

/* ----------------------------------------------------------------------------
 * Figure 8: the generation loop. Pick, append, run again, until <end>.
 * ------------------------------------------------------------------------- */
function GenerationLoop() {
  const prompt = ["The", "cat", "sat", "on", "the"];
  const gen = ["mat", ".", "<end>"];
  const steps = [
    { title: "The prompt goes in", text: "The model reads all five prompt tokens in one forward pass." },
    { title: "Pick the first new token", text: "The output head scores every word, softmax makes probabilities, the sampler picks “mat”. One forward pass, one token." },
    { title: "Append it and run again", text: "“mat” is now part of the input. The model must run again, because the next word depends on a word that did not exist a moment ago." },
    { title: "Second pass, second token", text: "Another full trip through all 32 layers produces “.”." },
    { title: "Third pass: the end token", text: "The model picks a special end-of-sequence token (in Llama 3, <|eot_id|>). That is the signal to stop." },
    { title: "Done", text: "Three new tokens cost three forward passes, one after another. A 500-token answer costs 500 passes, and none of them can start before the previous one has picked its token." },
  ];
  const rowGen = [0, 0, 1, 2, 3, 3];
  const picked = ["", "mat", "mat", ".", "<end>", "<end>"];
  const passes = (s: number) => [0, 1, 1, 2, 3, 3][s];
  return (
    <Stepper steps={steps} render={(s) => {
      const toks = [...prompt, ...gen.slice(0, rowGen[s])];
      const tw = 66;
      return (
        <Svg w={680} h={250} label="The generation loop: the model emits a token, the token is appended to the input, and the model runs again">
          <Label x={14} y={24} anchor="start" size={12} tone="ink" bold>input tokens</Label>
          {toks.map((t, i) => {
            const isGen = i >= prompt.length;
            const isEnd = t === "<end>";
            return (
              <motion.g key={i} initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
                <rect x={14 + i * (tw + 4)} y={36} width={tw} height={32} rx={7} fill={palette.card}
                  stroke={isEnd ? palette.sage : isGen ? palette.clay : palette.blue} strokeWidth={isGen ? 2 : 1.3} />
                <text x={14 + i * (tw + 4) + tw / 2} y={57} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.ink}>{t}</text>
              </motion.g>
            );
          })}
          <Arrow x1={200} y1={74} x2={200} y2={110} active={s >= 0} />
          <rect x={120} y={114} width={160} height={58} rx={10} fill={palette.blue} fillOpacity={0.12} stroke={palette.blue} strokeWidth={1.5} />
          <Label x={200} y={140} size={13} tone="ink" bold>model</Label>
          <Label x={200} y={158} size={11}>one full forward pass</Label>
          <Arrow x1={284} y1={143} x2={330} y2={143} />
          <rect x={334} y={118} width={110} height={50} rx={10} fill={palette.card} stroke={palette.ochre} strokeWidth={1.5} />
          <Label x={389} y={140} size={12} tone="ink" bold>scores →</Label>
          <Label x={389} y={156} size={12} tone="ink" bold>sampler</Label>
          <Arrow x1={448} y1={143} x2={494} y2={143} />
          <motion.g key={s} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: s >= 1 ? 1 : 0 }} style={{ transformOrigin: "550px 143px" }}>
            <rect x={498} y={124} width={104} height={38} rx={8} fill={palette.clay} fillOpacity={0.15} stroke={palette.clay} strokeWidth={2} />
            <text x={550} y={148} textAnchor="middle" fontSize={13} fontWeight={700} fill={palette.ink}>{picked[s]}</text>
          </motion.g>
          <motion.path d="M 550 166 V 214 H 40 V 74" fill="none" stroke={palette.clay} strokeWidth={1.8} strokeDasharray="6 4" markerEnd="url(#arrow)"
            animate={{ opacity: s >= 1 && s < 5 ? 0.9 : 0.2 }} />
          <Label x={300} y={232} size={11} tone="clay">append the picked token, run again (until the end token)</Label>
          <Label x={666} y={24} anchor="end" size={12} tone="ink" bold>{`forward passes: ${passes(s)}`}</Label>
          {s === 5 && <Label x={600} y={200} size={12} tone="sage" bold>stop</Label>}
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * The chapter
 * ------------------------------------------------------------------------- */
export default function Chapter() {
  return (
    <>
      <p>
        In <em>Inside a Transformer</em> you followed a sentence through a transformer: tokens became vectors, attention mixed them, the MLP
        refined them, and 32 layers later each position held a rich vector of 4,096 numbers. But a chatbot has to <em>write</em>.
        How does a pile of numbers turn into the next word? And how does one word become a whole answer?
      </p>
      <p>
        This chapter follows that path from the very last matrix multiply to the word that appears on your screen. First you will see the
        loop that writes an answer, then how each single word is picked. Along the way you will meet every knob in an API call (temperature, top-k, top-p, penalties) and see what each one really does.
      </p>

      <h2>The model ends with a score for every word</h2>
      <p>
        Say the prompt is <em>&ldquo;The cat sat on the&rdquo;</em>. After the last layer, we only need the vector at the{" "}
        <strong>last</strong> position: thanks to causal attention it has already looked at every earlier token, so it carries
        everything the model knows about what should come next.
      </p>
      <p>
        One final matrix multiply, the <Term tip="Also called the unembedding or LM head: a weight matrix with one row per vocabulary entry. In Llama 3 8B it has 4,096 × 128,256 ≈ 525 million weights.">output head</Term>,
        turns that vector into <strong>one number per vocabulary entry</strong>. Llama 3 has 128,256 tokens in its vocabulary, so
        out come 128,256 numbers. Each number is a <strong>logit</strong>, as you saw in <em>Tokens and embeddings</em>: a raw score that says &ldquo;how much does the model like
        this token as the next one?&rdquo; Higher is better. The scores are not percentages: they can be negative, and they do not add
        up to anything in particular.
      </p>
      <Figure title="The model gives every word a score" caption="Press Play: the last token's vector goes through the output head and comes out as one score per word. We show 7 of the 128,256 scores.">
        <OutputHead />
      </Figure>
      <p>
        This one matrix is not small. 4,096 × 128,256 is about 525 million weights, roughly 6–7% of Llama 3 8B. Every new token pays
        for it, just like every other layer.
      </p>

      <h2>The loop: one token at a time</h2>
      <p>
        Suppose for a moment that we have a way to pick one token from those scores. (The rest of this chapter is about how.) Then writing a whole
        answer is a short loop:
      </p>
      <ol>
        <li>Run the model on all the tokens so far.</li>
        <li>Look at the last position&apos;s scores and pick one token.</li>
        <li><strong>Append</strong> that token to the input.</li>
        <li>Go back to step 1, until the model picks the special <strong>end-of-sequence</strong> token (or hits a length limit).</li>
      </ol>
      <p>
        This is called <strong>autoregressive</strong> generation: &ldquo;auto&rdquo; (self) &ldquo;regressive&rdquo; (predicting from past
        values). The model feeds on its own output.
      </p>
      <Figure title="One full pass for every new token" caption="Step through the loop. Watch the counter: every new token needs its own forward pass, and they happen strictly one after another.">
        <GenerationLoop />
      </Figure>
      <p>
        Why can&apos;t the model write several tokens in one pass? Because token number 7 depends on which token number 6 was, and
        token 6 does not exist until it has been picked. The next word&apos;s scores are computed from a vector that has
        attended to every earlier word, including the one just picked. So there is no shortcut: <strong>one new token, one trip
        through every layer</strong>.
      </p>
      <Picture>
        <p>
          A conveyor belt that delivers one word at a time. Each word that falls off the end is placed back on the start of the
          belt, and the whole factory (all 32 layers, all 8 billion weights) runs once more to make the next one.
        </p>
      </Picture>
      <p>
        So everything hangs on step 2, the pick. Let us open it up.
      </p>

      <h2>Softmax: turning scores into chances</h2>
      <p>
        Scores like 5.2 and 4.6 are hard to use. We want <strong>probabilities</strong>: positive numbers that add up to 1, so we can
        say &ldquo;mat: 41%&rdquo;. You already know the recipe: it is <strong>softmax</strong>, the same one that turned attention scores into shares. Its two steps again, now
        on words:
      </p>
      <ol>
        <li><strong>Make everything positive</strong>: raise <Tex>{"e \\approx 2.718"}</Tex> to the power of each score. A score of 5.2 becomes <Tex>{"e^{5.2} \\approx 181"}</Tex>; a score of −1.5 becomes <Tex>{"e^{-1.5} \\approx 0.22"}</Tex>.</li>
        <li><strong>Divide by the total</strong> so the shares add up to 1.</li>
      </ol>
      <Tex block>{"p_i = \\frac{e^{z_i}}{\\sum_j e^{z_j}}"}</Tex>
      <p>
        Why <Tex>{"e^z"}</Tex> and not just the raw scores? Because it is always positive and it <em>stretches gaps</em>: a score 1
        point higher becomes about 2.7× more likely, 2 points higher about 7.4× more likely. Only the <em>differences</em> between
        scores matter; adding 10 to every score changes nothing.
      </p>
      <Figure title="Softmax turns scores into shares of 100%" caption="Click a row to select a word, then drag its logit. Watch e^logit explode, and every other word's share shrink to make room: the column on the right always sums to 100%.">
        <SoftmaxTable />
      </Figure>

      <h2>Greedy: just take the top word</h2>
      <p>
        The simplest way to choose is <strong>greedy decoding</strong>: always take the word with the highest probability. Here
        that is &ldquo;mat&rdquo;. Greedy is fast and predictable: the same prompt always gives the same answer. That is exactly what
        you want for, say, pulling a date out of an email.
      </p>
      <p>
        But greedy has a famous failure. Language models give high probability to words that already appeared, so the top choice
        can lead into a loop: the text repeats, and the model, now seeing repetition, becomes even more sure it should repeat. The
        alternative is to <strong>sample</strong>: roll a weighted die, so &ldquo;mat&rdquo; wins 41% of the time, &ldquo;floor&rdquo; 22%,
        and so on.
      </p>
      <Figure title="Greedy repeats itself, sampling varies" caption="A tiny toy “model”. Generate with greedy a few times, then switch to sampling and press “Generate again” several times. Notice greedy never even reaches the end.">
        <GreedyVsSample />
      </Figure>
      <p>
        Sampling brings variety, but it brings a new risk too. With 128,256 candidates, even if each oddball token has a tiny
        chance, together they can add up to a few percent. One unlucky roll lands on &ldquo;banana&rdquo; and the sentence derails. The next
        three knobs exist to control exactly this.
      </p>

      <h2>Temperature: sharper or flatter</h2>
      <p>
        <strong>Temperature</strong> <Tex>{"T"}</Tex> divides every logit before the softmax:
      </p>

      <Figure title="Low temperature makes a peak, high makes a plain" caption="Drag to turn. Each row is one temperature for the same eight words. The scores are made up."><ChanceField /></Figure>
      <Tex block>{"p_i = \\frac{e^{z_i / T}}{\\sum_j e^{z_j / T}}"}</Tex>
      <p>
        Dividing by a small number (say <Tex>{"T = 0.5"}</Tex>) <em>doubles</em> every gap between scores, so the leader pulls
        further ahead. Dividing by a big number (say <Tex>{"T = 2"}</Tex>) halves the gaps, and the bars even out. As{" "}
        <Tex>{"T \\to 0"}</Tex> the top word gets all the probability: that is greedy. At <Tex>{"T = 1"}</Tex> you get the model&apos;s
        own probabilities untouched.
      </p>
      <Figure title="Temperature makes the choice bolder or safer" caption="Drag the temperature. At 0.2 almost everything goes to “mat”; at 2 even “moon” and “banana” get a real chance. The dashed outline is T = 1.">
        <Temperature />
      </Figure>
      <p>
        Worked example: at <Tex>{"T = 1"}</Tex>, &ldquo;mat&rdquo; has 41%. At <Tex>{"T = 0.5"}</Tex>, its lead over &ldquo;floor&rdquo; grows from 0.6 to
        1.2 points, and it climbs to about 64%. At <Tex>{"T = 2"}</Tex> the lead shrinks to 0.3 points and &ldquo;mat&rdquo; falls to about 27%.
      </p>
      <Analogy>
        <p>
          Think of temperature as a contrast knob on a photo of the bar chart. Low contrast: everything looks grey and similar.
          High contrast: the brightest bar glows and the rest go dark. It never changes the <em>order</em> of the bars, only how
          far apart they look.
        </p>
      </Analogy>

      <h2>Top-k and top-p: cut off the tail</h2>
      <p>
        Temperature reshapes the bars, but it never sets any of them to zero. To make oddball words <em>impossible</em>, samplers cut
        the tail off before rolling the die:
      </p>
      <ul>
        <li><strong>Top-k</strong>: keep only the <Tex>{"k"}</Tex> most likely tokens. With <Tex>{"k = 3"}</Tex>: mat, floor, sofa.</li>
        <li><strong>Top-p</strong>, also called <strong>nucleus sampling</strong>: sort the tokens from most to least likely and keep adding them until their probabilities sum to at least <Tex>{"p"}</Tex>. With <Tex>{"p = 0.9"}</Tex> you keep the smallest group that covers 90% of the chance.</li>
      </ul>
      <p>
        Either way, the survivors are <strong>renormalised</strong> (divided by their own total so they sum to 100% again) and the
        die is rolled among them only.
      </p>
      <p>
        Why have two? Because top-k uses the same <Tex>{"k"}</Tex> whether the model is sure or not. If the prompt is &ldquo;The
        capital of France is&rdquo;, the model is almost certain, and <Tex>{"k = 3"}</Tex> still lets two poor options in. If the prompt
        is open-ended, <Tex>{"k = 3"}</Tex> may throw away perfectly good words. Top-p adapts: it keeps few words when the model is sure
        and many when it is not.
      </p>
      <Figure title="Top-p keeps more words when the model is unsure" caption="Set top-p to 0.9 and switch between the two contexts: the cat sentence keeps 4 words, the France sentence keeps just 1. Then try top-k = 3 on both.">
        <TopKTopP />
      </Figure>
      <p>
        In practice these are combined. A typical chat setting is something like temperature 0.7 with top-p 0.9; a code assistant
        might use a lower temperature. Order matters a little (most libraries apply temperature first, then cut), but the idea is
        always the same: reshape, cut, renormalise, roll.
      </p>

      <h2>Penalties: discourage repeating yourself</h2>
      <p>
        Even with sampling, models can drift into repetition. <strong>Penalties</strong> push back by editing the logits of tokens
        that have already appeared, before the softmax:
      </p>
      <ul>
        <li>A <strong>frequency penalty</strong> subtracts an amount for <em>each</em> time a token has appeared, so the third &ldquo;the&rdquo; is pushed down harder than the first.</li>
        <li>A <strong>presence penalty</strong> subtracts a fixed amount once a token has appeared at all.</li>
        <li>A <strong>repetition penalty</strong> (common in open-source tools) divides a positive logit, or multiplies a negative one, by a factor such as 1.1–1.3 for every token already seen.</li>
      </ul>
      <Figure title="A penalty breaks the loop" caption="The text is looping. Raise the penalty: already-used words (orange) lose probability, and new words (blue) get their chance.">
        <Penalty />
      </Figure>
      <p>
        Other rules work the same way, by editing logits before the pick: banning words (set the logit to minus infinity), forcing
        valid JSON by masking every token that would break the format, or the newer <strong>min-p</strong> rule, which drops any token
        less likely than some fraction of the top token.
      </p>

      <h2>Beam search: look a little further ahead</h2>
      <p>
        Everything so far picks <em>one</em> token at a time and never looks back. But the best first word does not always lead to
        the best sentence. <strong>Beam search</strong> keeps several candidate sentences alive at once. With beam width{" "}
        <Tex>{"B = 2"}</Tex>, at every step it extends each of the 2 kept sentences by every likely next word, scores each new sentence
        by the product of its word probabilities, and keeps only the 2 best.
      </p>
      <Figure title="The best first word may not lead to the best sentence" caption="Step through. Greedy commits to “the” because it is the best first word, but “a” leads to a much stronger second word.">
        <BeamSearch />
      </Figure>
      <p>
        Real systems add up <em>log</em>-probabilities instead of multiplying (products of many small numbers underflow), and usually
        divide by length so that long sentences are not unfairly punished. Beam search shines when there is one right answer, as in
        translation or speech recognition. For open-ended chat it tends to produce bland, repetitive text, so chat models almost
        always sample instead.
      </p>
      <Callout kind="warn" title="Beam search is not free">
        Width <Tex>{"B"}</Tex> means <Tex>{"B"}</Tex> sentences to run through the model at every step, each needing its own memory
        for past tokens (the KV cache, three chapters from now). Temperature, top-k, top-p and penalties, by contrast, are just a
        bit of arithmetic and sorting on the 128,256 scores: tiny next to the model itself.
      </Callout>

      <Quiz
        q="With temperature 0.1 and no other filters, which behaviour do you expect?"
        choices={[
          "Very creative, surprising text",
          "Almost always the top token: nearly the same as greedy",
          "Uniformly random tokens",
          "Only tokens that have not appeared before",
        ]}
        answer={1}
        explain="Dividing logits by 0.1 multiplies every gap by 10, so the top token takes nearly all the probability. That is almost greedy decoding."
      />
      <Quiz
        q="The model is very sure (top token 95%). You use top-p = 0.9. How many tokens can be sampled?"
        choices={["Exactly 1", "Exactly 9", "About 90% of the vocabulary", "It depends on k"]}
        answer={0}
        explain="The top token alone already covers 95% ≥ 90%, so the nucleus is just that one token. Top-p shrinks when the model is confident."
      />

      <Recap items={[
        <>The model ends with an <strong>output head</strong>: one matrix multiply that turns the last position&apos;s vector into a <strong>logit</strong> (score) for every vocabulary entry, 128,256 of them in Llama 3.</>,
        <>Generation is a loop: pick, append, run again, until an end token. <strong>Every new token needs a full forward pass.</strong></>,
        <><strong>Softmax</strong> turns logits into probabilities: exponentiate, then divide by the total. Only differences between scores matter.</>,
        <><strong>Greedy</strong> takes the top token: predictable, but prone to loops. <strong>Sampling</strong> rolls a weighted die.</>,
        <><strong>Temperature</strong> divides logits: low = sharper (toward greedy), high = flatter. <strong>Top-k</strong> keeps a fixed number of tokens; <strong>top-p</strong> keeps enough to cover probability <Tex>{"p"}</Tex>, adapting to the model&apos;s confidence. <strong>Penalties</strong> push down already-used tokens.</>,
        <><strong>Beam search</strong> keeps several candidate sentences to find a more likely whole sequence; it costs <Tex>{"B"}</Tex>× the work and is rare in chat.</>,
      ]} />

      <p>
        You can now turn scores into words and words into an answer. Remember the price: one trip through every layer for each token. A trip through Llama 3 8B touches about 16 GB of weights. Do that hundreds of
        times per answer, for thousands of users, and the questions become: what work can be shared, what can be saved, and what is
        the real speed limit?
      </p>
      <p>Next: <em>From text predictor to assistant</em>. The loop only guesses what comes next, so why does it answer your questions?</p>
    </>
  );
}
