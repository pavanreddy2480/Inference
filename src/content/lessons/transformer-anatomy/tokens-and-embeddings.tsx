"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Arrow, Label, Tex, palette, fmt,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars, Term, usePlay,
} from "@/components/kit";
import { Picture3D } from "@/components/kit/picture3d";

/* ----------------------------------------------------------------------------
 * Shared helpers
 * ------------------------------------------------------------------------- */
/** Deterministic pseudo-random number in [-1, 1) from two integers. */
const hash = (a: number, b: number) => {
  const x = Math.sin(a * 127.1 + b * 311.7 + 0.5) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
};
const r1 = (v: number) => +v.toFixed(1);

/** Lay out chips left-to-right with wrapping. Returns x, y, w for each. */
function wrap(widths: number[], maxW: number, gap = 6, rowH = 40, x0 = 0, y0 = 0) {
  let x = x0, y = y0;
  return widths.map((w) => {
    if (x + w > x0 + maxW) { x = x0; y += rowH; }
    const out = { x, y, w };
    x += w + gap;
    return out;
  });
}

/* ----------------------------------------------------------------------------
 * 1. Three ways to cut a sentence.
 * ------------------------------------------------------------------------- */
const SENT = "Unbelievably, the newest robots run faster.";
const CUTS = {
  chars: [...SENT].map((c) => (c === " " ? "␣" : c)),
  words: ["Unbelievably", ",", "the", "newest", "robots", "run", "faster", "."],
  tokens: ["Un", "believ", "ably", ",", "␣the", "␣newest", "␣robots", "␣run", "␣faster", "."],
} as const;
type CutKind = keyof typeof CUTS;
const CUT_INFO: Record<CutKind, { vocab: string; problem: string }> = {
  chars: { vocab: "a few hundred symbols (or just 256 byte values)", problem: "many pieces, each carrying almost no meaning" },
  words: { vocab: "millions of words, and still misses new ones", problem: "a new word, name or typo has no entry at all" },
  tokens: { vocab: "a fixed list of roughly 30K–260K pieces", problem: "the compromise real models use" },
};

function ThreeCuts() {
  const [kind, setKind] = useState<CutKind>("chars");
  const pieces = CUTS[kind];
  const widths = pieces.map((p) => Math.max(18, p.length * 8.4 + 12));
  const pos = wrap(widths, 620, 5, 38, 20, 46);
  const tone = kind === "chars" ? palette.blue : kind === "words" ? palette.ochre : palette.clay;
  return (
    <div>
      <Choice value={kind} onChange={setKind} options={[
        { value: "chars", label: "Letters" }, { value: "words", label: "Whole words" }, { value: "tokens", label: "Sub-word tokens" },
      ]} />
      <Svg w={660} h={210} label="The same sentence cut into letters, whole words, or sub-word tokens">
        <Label x={20} y={26} anchor="start" size={13} tone="ink" bold>{`“${SENT}”`}</Label>
        {pieces.map((p, i) => (
          <motion.g key={`${kind}-${i}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.015 }}>
            <rect x={r1(pos[i].x)} y={pos[i].y} width={r1(pos[i].w)} height={28} rx={6} fill={tone} fillOpacity={0.14} stroke={tone} strokeWidth={1.2} />
            <text x={r1(pos[i].x + pos[i].w / 2)} y={pos[i].y + 19} textAnchor="middle" fontSize={13} fill={palette.ink} fontFamily="var(--font-code)">{p}</text>
          </motion.g>
        ))}
        <Label x={20} y={178} anchor="start" size={13} tone="ink" bold>{`${pieces.length} pieces`}</Label>
        <Label x={120} y={178} anchor="start" size={12}>{`dictionary needed: ${CUT_INFO[kind].vocab}`}</Label>
        <Label x={20} y={200} anchor="start" size={12} tone="clay">{`catch: ${CUT_INFO[kind].problem}`}</Label>
      </Svg>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Byte-pair encoding on a toy corpus, computed for real.
 * ------------------------------------------------------------------------- */
const CORPUS: [string, number][] = [["low", 5], ["lower", 2], ["newest", 6], ["widest", 3]];
type BpeState = { words: string[][]; merge: [string, string, number] | null; vocab: string[]; total: number };
const BPE: BpeState[] = (() => {
  let words = CORPUS.map(([w]) => [...w]);
  const vocab = [...new Set(CORPUS.flatMap(([w]) => [...w]))].sort();
  const total = (ws: string[][]) => ws.reduce((t, w, i) => t + w.length * CORPUS[i][1], 0);
  const out: BpeState[] = [{ words, merge: null, vocab: [...vocab], total: total(words) }];
  for (let k = 0; k < 12; k++) {
    const counts = new Map<string, number>();
    words.forEach((w, wi) => { for (let i = 0; i < w.length - 1; i++) { const key = w[i] + "|" + w[i + 1]; counts.set(key, (counts.get(key) ?? 0) + CORPUS[wi][1]); } });
    let best = "", bc = 0;
    counts.forEach((c, key) => { if (c > bc) { best = key; bc = c; } });
    if (!best) break;
    const [a, b] = best.split("|");
    words = words.map((w) => { const s: string[] = []; for (let i = 0; i < w.length; i++) { if (i < w.length - 1 && w[i] === a && w[i + 1] === b) { s.push(a + b); i++; } else s.push(w[i]); } return s; });
    vocab.push(a + b);
    out.push({ words, merge: [a, b, bc], vocab: [...vocab], total: total(words) });
  }
  return out;
})();
const FULL_VOCAB = BPE[BPE.length - 1].vocab; // token string -> id = index
/** Encode a new word with the first `k` learned merges, applied in the order they were learned. */
function encode(word: string, k: number) {
  let s = [...word];
  for (let m = 1; m <= k; m++) {
    const [a, b] = BPE[m].merge!;
    const t: string[] = [];
    for (let i = 0; i < s.length; i++) { if (i < s.length - 1 && s[i] === a && s[i + 1] === b) { t.push(a + b); i++; } else t.push(s[i]); }
    s = t;
  }
  return s;
}

function BpeWords({ st, fresh }: { st: BpeState; fresh?: string }) {
  return (
    <g>
      {st.words.map((w, wi) => {
        let x = 76;
        return (
          <g key={wi}>
            <Label x={20} y={58 + wi * 48} anchor="start" size={12} tone="muted">{`×${CORPUS[wi][1]}`}</Label>
            {w.map((p, pi) => {
              const width = p.length * 13 + 16;
              const gx = x; x += width + 4;
              const isNew = p === fresh;
              return (
                <motion.g key={`${wi}-${pi}-${p}`} initial={isNew ? { opacity: 0, scale: 0.6 } : false} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.35 }}
                  style={{ transformOrigin: `${gx + width / 2}px ${54 + wi * 48}px` }}>
                  <rect x={gx} y={38 + wi * 48} width={width} height={30} rx={7} fill={isNew ? palette.clay : palette.blue} fillOpacity={isNew ? 0.3 : 0.12}
                    stroke={isNew ? palette.clay : palette.blue} strokeWidth={isNew ? 2 : 1.2} />
                  <text x={gx + width / 2} y={58 + wi * 48} textAnchor="middle" fontSize={14} fontFamily="var(--font-code)" fill={palette.ink}>{p}</text>
                </motion.g>
              );
            })}
          </g>
        );
      })}
    </g>
  );
}

function BpeStepper() {
  const steps = BPE.map((st, k) => k === 0
    ? { title: "Start: every letter is its own token", text: <>Our tiny training text is four words, repeated: <em>low</em> ×5, <em>lower</em> ×2, <em>newest</em> ×6, <em>widest</em> ×3. Begin with only single letters. The dictionary has {st.vocab.length} entries and the whole text is {st.total} tokens long.</> }
    : { title: `Merge ${k}: “${st.merge![0]}” + “${st.merge![1]}” → “${st.merge![0] + st.merge![1]}”`, text: <>Count every pair of neighbouring tokens across the text. The most common pair is <strong>{st.merge![0]} {st.merge![1]}</strong>, seen {st.merge![2]} times, so glue it into one new token. Dictionary: {st.vocab.length} entries. Text length: {st.total} tokens.</> });
  return (
    <Stepper steps={steps} autoPlayMs={1600} render={(k) => {
      const st = BPE[k];
      const fresh = st.merge ? st.merge[0] + st.merge[1] : undefined;
      const vw = st.vocab.map((v) => v.length * 8 + 14);
      const vp = wrap(vw, 250, 4, 26, 400, 50);
      return (
        <Svg w={660} h={250} label="Byte-pair encoding: the most common neighbouring pair is merged into a new token, step by step">
          <Label x={20} y={20} anchor="start" size={12} tone="ink" bold>training text</Label>
          <BpeWords st={st} fresh={fresh} />
          <line x1={385} y1={14} x2={385} y2={236} stroke={palette.line} />
          <Label x={400} y={20} anchor="start" size={12} tone="ink" bold>{`dictionary (${st.vocab.length} tokens)`}</Label>
          {st.vocab.map((v, i) => (
            <g key={v}>
              <rect x={r1(vp[i].x)} y={vp[i].y} width={vw[i]} height={21} rx={5} fill={v === fresh ? palette.clay : palette.sunken} fillOpacity={v === fresh ? 0.3 : 1}
                stroke={v === fresh ? palette.clay : palette.line} />
              <text x={r1(vp[i].x + vw[i] / 2)} y={vp[i].y + 15} textAnchor="middle" fontSize={12} fontFamily="var(--font-code)" fill={palette.ink}>{v}</text>
            </g>
          ))}
          <Label x={400} y={236} anchor="start" size={12} tone="clay" bold>{`text length: ${st.total} tokens`}</Label>
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 3. The trade-off: more merges = bigger dictionary, shorter text.
 * ------------------------------------------------------------------------- */
const TEST_WORDS = ["lowest", "wider", "newer", "slow"];
function VocabTradeoff() {
  const [k, setK] = useState(4);
  const W = 640, L = 56, R = 300, T = 24, B = 196;
  const X = (v: number) => L + ((v - 10) / 12) * (R - L);
  const Y = (t: number) => B - ((t - 10) / 70) * (B - T);
  const pts = BPE.map((s) => [X(s.vocab.length), Y(s.total)] as const);
  const path = pts.map((p, i) => `${i ? "L" : "M"} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");
  const st = BPE[k];
  return (
    <div>
      <Svg w={W} h={236} label="Chart of dictionary size against text length, and how new words are split">
        <line x1={L} y1={B} x2={R} y2={B} stroke={palette.line} />
        <line x1={L} y1={T} x2={L} y2={B} stroke={palette.line} />
        <path d={path} fill="none" stroke={palette.blue} strokeWidth={2} />
        {pts.map((p, i) => <circle key={i} cx={p[0].toFixed(1)} cy={p[1].toFixed(1)} r={i === k ? 7 : 3.5} fill={i === k ? palette.clay : palette.blue} />)}
        <Label x={(L + R) / 2} y={B + 30} size={12}>dictionary size (tokens) →</Label>
        {[10, 16, 22].map((v) => <Label key={v} x={X(v)} y={B + 15} size={11}>{v}</Label>)}
        {[20, 50, 79].map((t) => <Label key={t} x={L - 6} y={Y(t) + 4} anchor="end" size={11}>{t}</Label>)}
        <text x={14} y={(T + B) / 2} fontSize={12} fill={palette.muted} textAnchor="middle" transform={`rotate(-90 14 ${(T + B) / 2})`}>text length (tokens)</text>
        <Label x={340} y={30} anchor="start" size={12} tone="ink" bold>new words, split with these merges:</Label>
        {TEST_WORDS.map((w, wi) => {
          const parts = encode(w, k);
          let x = 340;
          return (
            <g key={w}>
              {parts.map((p, pi) => {
                const width = p.length * 9 + 14; const gx = x; x += width + 3;
                return (
                  <g key={pi}>
                    <rect x={gx} y={46 + wi * 40} width={width} height={26} rx={6} fill={palette.clay} fillOpacity={0.12} stroke={palette.clay} />
                    <text x={gx + width / 2} y={64 + wi * 40} textAnchor="middle" fontSize={13} fontFamily="var(--font-code)" fill={palette.ink}>{p}</text>
                  </g>
                );
              })}
              <Label x={640} y={64 + wi * 40} anchor="end" size={11}>{`${parts.length} token${parts.length > 1 ? "s" : ""}`}</Label>
            </g>
          );
        })}
      </Svg>
      <Slider label="Merges learned" value={k} min={0} max={BPE.length - 1} onChange={setK} />
      <Stats items={[["Dictionary size", st.vocab.length], ["Training text length", `${st.total} tokens`], ["Letters per token", (79 / st.total).toFixed(2)]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. The embedding table: click a token, copy its row.
 * ------------------------------------------------------------------------- */
const D = 8;
const emb = (id: number) => Array.from({ length: D }, (_, j) => +(hash(id, j) * 0.9).toFixed(2));
const LOOKUP_SENT = [...encode("lowest", 12), ...encode("wider", 12)];
const idOf = (t: string) => FULL_VOCAB.indexOf(t);

function EmbeddingLookup() {
  const [pick, setPick] = useState(1);
  const tok = LOOKUP_SENT[pick];
  const id = idOf(tok);
  const vec = emb(id);
  const rowH = 13, TX = 250, TY = 106, cw = 20;
  return (
    <div>
      <Svg w={660} h={TY + FULL_VOCAB.length * rowH + 16} label="An embedding table with one row per token; clicking a token copies its row out as the token's vector">
        <Label x={20} y={22} anchor="start" size={12} tone="ink" bold>text “lowest wider” as tokens (click one):</Label>
        {LOOKUP_SENT.map((t, i) => (
          <g key={i} onClick={() => setPick(i)} style={{ cursor: "pointer" }}>
            <rect x={20 + i * 70} y={32} width={62} height={28} rx={7} fill={palette.clay} fillOpacity={i === pick ? 0.35 : 0.08} stroke={palette.clay} strokeWidth={i === pick ? 2 : 1} />
            <text x={51 + i * 70} y={51} textAnchor="middle" fontSize={13} fontFamily="var(--font-code)" fill={palette.ink}>{t}</text>
            <text x={51 + i * 70} y={74} textAnchor="middle" fontSize={11} fill={palette.muted}>{`id ${idOf(t)}`}</text>
          </g>
        ))}
        <Label x={TX + (D * cw) / 2} y={TY - 6} size={11} tone="ink" bold>{`table: ${FULL_VOCAB.length} rows × ${D} numbers`}</Label>
        {FULL_VOCAB.map((t, r) => (
          <g key={t}>
            <text x={TX - 8} y={TY + 4 + r * rowH + 9} textAnchor="end" fontSize={11} fontFamily="var(--font-code)" fill={r === id ? palette.clay : palette.muted} fontWeight={r === id ? 700 : 400}>{`${r} ${t}`}</text>
            {emb(r).map((v, j) => (
              <rect key={j} x={TX + j * cw} y={TY + 4 + r * rowH} width={cw - 2} height={rowH - 2} rx={2}
                fill={v > 0 ? palette.clay : palette.blue} fillOpacity={0.12 + Math.abs(v) * 0.6} />
            ))}
            {r === id && <rect x={TX - 3} y={TY + 2 + r * rowH} width={D * cw + 4} height={rowH + 2} rx={3} fill="none" stroke={palette.clay} strokeWidth={2} />}
          </g>
        ))}
        <Arrow x1={TX + D * cw + 10} y1={TY + 9 + id * rowH} x2={488} y2={TY + 120} tone="clay" />
        <Label x={570} y={TY + 2} size={11} tone="ink" bold>{`vector for “${tok}”`}</Label>
        {vec.map((v, j) => (
          <motion.g key={`${id}-${j}`} initial={{ opacity: 0, x: -40 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: j * 0.05 }}>
            <rect x={500} y={TY + 10 + j * 28} width={140} height={24} rx={5} fill={v > 0 ? palette.clay : palette.blue} fillOpacity={0.12 + Math.abs(v) * 0.5} stroke={palette.line} />
            <text x={570} y={TY + 27 + j * 28} textAnchor="middle" fontSize={13} fontFamily="var(--font-code)" fill={palette.ink}>{v.toFixed(2)}</text>
          </motion.g>
        ))}
      </Svg>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. A toy 2D map of word vectors.
 * ------------------------------------------------------------------------- */
const MAP: [string, number, number, "clay" | "blue" | "sage" | "plum" | "ochre"][] = [
  ["cat", 90, 80, "clay"], ["kitten", 70, 108, "clay"], ["dog", 140, 70, "clay"], ["puppy", 128, 112, "clay"], ["horse", 180, 104, "clay"],
  ["king", 470, 70, "plum"], ["queen", 520, 90, "plum"], ["prince", 450, 112, "plum"], ["woman", 560, 134, "plum"], ["man", 505, 150, "plum"],
  ["apple", 110, 250, "sage"], ["banana", 160, 280, "sage"], ["bread", 70, 296, "sage"], ["pizza", 196, 240, "sage"],
  ["run", 330, 210, "ochre"], ["walk", 300, 244, "ochre"], ["swim", 360, 258, "ochre"],
  ["Paris", 500, 260, "blue"], ["London", 550, 238, "blue"], ["Tokyo", 580, 290, "blue"],
];
function WordMap() {
  const [sel, setSel] = useState(0);
  const [, sx, sy] = MAP[sel];
  const near = MAP.map((m, i) => ({ i, d: Math.hypot(m[1] - sx, m[2] - sy) })).filter((o) => o.i !== sel).sort((a, b) => a.d - b.d).slice(0, 3);
  return (
    <div>
      <Svg w={640} h={330} label="A cartoon 2D map of word vectors: similar words sit close together. Click a word to see its nearest neighbours.">
        <rect x={10} y={10} width={620} height={310} rx={12} fill={palette.sunken} />
        {near.map((n) => (
          <motion.line key={`${sel}-${n.i}`} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} x1={sx} y1={sy} x2={MAP[n.i][1]} y2={MAP[n.i][2]}
            stroke={palette.clay} strokeWidth={2} strokeDasharray="4 3" />
        ))}
        {MAP.map(([w, x, y, t], i) => (
          <g key={w} onClick={() => setSel(i)} style={{ cursor: "pointer" }}>
            <circle cx={x} cy={y} r={i === sel ? 8 : 6} fill={palette[t]} fillOpacity={i === sel ? 1 : 0.7} stroke={i === sel ? palette.ink : "none"} strokeWidth={1.5} />
            <text x={x + 10} y={y + 4} fontSize={12} fill={palette.ink} fontWeight={i === sel ? 700 : 400}>{w}</text>
          </g>
        ))}
      </Svg>
      <p className="mt-2 text-center text-sm text-soft">
        Nearest to <strong>{MAP[sel][0]}</strong>: {near.map((n) => `${MAP[n.i][0]} (distance ${Math.round(n.d)})`).join(", ")}
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. How big is the table on real models?
 * ------------------------------------------------------------------------- */
const MODELS = [
  { key: "gpt2", name: "GPT-2 small", V: 50257, d: 768, total: 124e6, tied: true },
  { key: "l32", name: "Llama 3.2 1B", V: 128256, d: 2048, total: 1.24e9, tied: true },
  { key: "l2", name: "Llama 2 7B", V: 32000, d: 4096, total: 6.74e9, tied: false },
  { key: "l3", name: "Llama 3 8B", V: 128256, d: 4096, total: 8.03e9, tied: false },
  { key: "l70", name: "Llama 3 70B", V: 128256, d: 8192, total: 70.6e9, tied: false },
] as const;
function TableSize() {
  const [V, setV] = useState(128256);
  const [d, setD] = useState(4096);
  const preset = MODELS.find((m) => m.V === V && m.d === d);
  const table = V * d;
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2 font-sans text-sm">
        {MODELS.map((m) => (
          <button key={m.key} onClick={() => { setV(m.V); setD(m.d); }}
            className={`rounded-full border px-3 py-0.5 ${preset?.key === m.key ? "border-clay bg-clay/10 text-ink" : "border-line2 text-soft hover:bg-hover"}`}>{m.name}</button>
        ))}
      </div>
      <Svg w={640} h={150} label="The embedding table drawn to scale: a very tall, fairly narrow block of numbers">
        {(() => {
          const h = 120 * Math.min(1, V / 262144), w = 300 * Math.min(1, d / 8192);
          return (
            <g>
              <motion.rect x={20} y={14} animate={{ width: Math.max(4, w), height: Math.max(4, h) }} rx={4} fill={palette.plum} fillOpacity={0.25} stroke={palette.plum} strokeWidth={1.5} />
              <Label x={30 + Math.max(4, w)} y={24} anchor="start" size={11}>{`← d = ${d.toLocaleString("en-US")} numbers per row →`}</Label>
              <Label x={30 + Math.max(4, w)} y={42} anchor="start" size={11}>{`V = ${V.toLocaleString("en-US")} rows (one per token)`}</Label>
              <Label x={630} y={142} anchor="end" size={11}>{"drawn to scale (max 262K × 8,192)"}</Label>
            </g>
          );
        })()}
      </Svg>
      <div className="space-y-2">
        <Slider label="Vocabulary V" value={V} min={16000} max={262144} step={8} onChange={setV} format={(v) => fmt(v)} />
        <Slider label="Vector length d" value={d} min={256} max={8192} step={128} onChange={setD} />
      </div>
      <Stats items={[
        ["Numbers in the table", fmt(table)],
        ["Size at 2 bytes each", fmt(table * 2, "B")],
        ["Output head FLOPs / token", fmt(2 * table)],
        ["Share of model (table + head)", preset ? `${(((preset.tied ? 1 : 2) * table) / preset.total * 100).toFixed(0)}%${preset.tied ? " (tied)" : ""}` : "pick a model"],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 7. The output head: score the final vector against every token's row.
 * ------------------------------------------------------------------------- */
const HEAD_TOKS = ["est", "er", "low", "new", "wid", "e", "s", "t"];
const FINAL = emb(idOf("est")).map((v, j) => +(v * 0.9 + hash(99, j) * 0.25).toFixed(2));
const SCORES = HEAD_TOKS.map((t) => +emb(idOf(t)).reduce((s, v, j) => s + v * FINAL[j], 0).toFixed(2));
function OutputHead() {
  const [n, btn] = usePlay();
  const mx = Math.max(...SCORES.map(Math.abs));
  const best = SCORES.indexOf(Math.max(...SCORES));
  return (
    <div>
      <Svg w={660} h={310} label="The output head: the final vector is scored against every token's row; the highest score is the most likely next token">
        <Label x={70} y={22} size={12} tone="ink" bold>final vector</Label>
        {FINAL.map((v, j) => (
          <g key={j}>
            <rect x={30} y={34 + j * 30} width={80} height={26} rx={5} fill={v > 0 ? palette.clay : palette.blue} fillOpacity={0.12 + Math.abs(v) * 0.5} stroke={palette.line} />
            <text x={70} y={52 + j * 30} textAnchor="middle" fontSize={12} fontFamily="var(--font-code)" fill={palette.ink}>{v.toFixed(2)}</text>
          </g>
        ))}
        <Label x={250} y={22} size={12} tone="ink" bold>output table (V × d)</Label>
        {HEAD_TOKS.map((t, r) => (
          <g key={t}>
            <text x={170} y={52 + r * 30} textAnchor="end" fontSize={12} fontFamily="var(--font-code)" fill={palette.ink}>{t}</text>
            {emb(idOf(t)).map((v, j) => (
              <rect key={j} x={180 + j * 18} y={36 + r * 30} width={16} height={22} rx={2} fill={v > 0 ? palette.clay : palette.blue} fillOpacity={0.12 + Math.abs(v) * 0.6} />
            ))}
            <motion.rect key={`hl${n}-${r}`} x={177} y={33 + r * 30} width={150} height={28} rx={4} fill="none" stroke={palette.ink} strokeWidth={1.5}
              initial={{ opacity: 0 }} animate={n ? { opacity: [0, 1, 0] } : { opacity: 0 }} transition={{ delay: r * 0.3, duration: 0.5 }} />
            <motion.rect key={`bar${n}-${r}`} x={430} y={38 + r * 30} height={20} rx={4} fill={r === best ? palette.clay : palette.muted} fillOpacity={0.6}
              initial={{ width: 0 }} animate={{ width: n ? (Math.max(0, SCORES[r]) / mx) * 160 : 0 }} transition={{ delay: r * 0.3 + 0.2, duration: 0.4 }} />
            <motion.text key={`s${n}-${r}`} x={420} y={53 + r * 30} textAnchor="end" fontSize={12} fontFamily="var(--font-code)" fill={palette.ink}
              initial={{ opacity: 0 }} animate={{ opacity: n ? 1 : 0 }} transition={{ delay: r * 0.3 + 0.2 }}>{SCORES[r].toFixed(2)}</motion.text>
          </g>
        ))}
        <Label x={360} y={22} size={12} tone="ink" bold>dot product</Label>
        <Label x={510} y={22} size={12} tone="ink" bold>score (logit)</Label>
        <motion.text x={600} y={53 + best * 30} fontSize={12} fontWeight={700} fill={palette.clay} initial={{ opacity: 0 }} animate={{ opacity: n ? 1 : 0 }}
          transition={{ delay: HEAD_TOKS.length * 0.3 + 0.4 }}>← winner</motion.text>
        <Label x={330} y={302} size={11}>Real models score all V tokens (128,256 for Llama 3) this way for every generated token.</Label>
      </Svg>
      <div className="mt-3 flex justify-center">{btn}</div>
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
        A language model is the kind of neural network you met in <em>A neural network from zero</em>: numbers in, multiply-adds, numbers out.
        But you give it <em>text</em>. So before any of the clever parts run, two jobs have to happen. First, cut the text into pieces the model
        knows. Second, turn each piece into a list of numbers that carries some meaning. This chapter is about those two jobs, and about the
        mirror-image job at the very end, where numbers turn back into a word.
      </p>

      <h2>Where should we cut?</h2>
      <p>
        The model needs a fixed dictionary of pieces, decided once, before training. What should a piece be? There are two obvious choices, and both go wrong.
      </p>
      <ul>
        <li><strong>Letters.</strong> The dictionary is tiny: a few hundred symbols, or just the 256 possible byte values. But a sentence becomes very long, and a single letter means almost nothing on its own. The model would spend its effort gluing letters back into words.</li>
        <li><strong>Whole words.</strong> Each piece is meaningful. But English alone has far too many words, plus names, typos, code and other languages. Any word not in the dictionary simply cannot be read.</li>
      </ul>
      <Figure title="Cut text into words, letters or pieces" caption="Switch between the three ways of cutting. Count the pieces, and read the catch for each. (The sub-word split is illustrative; ␣ marks a space.)">
        <ThreeCuts />
      </Figure>
      <p>
        Real models use the middle road: <strong>sub-word tokens</strong>. Common words like “the” get a single piece. Rarer words are built from
        a few familiar parts, such as “Un” + “believ” + “ably”. Each piece is called a <Term tip="The unit a language model reads and writes: a word, part of a word, a punctuation mark, or a few bytes.">token</Term>, and the fixed list of all of them is the <strong>vocabulary</strong>.
      </p>

      <h2>How the pieces are chosen: byte-pair encoding</h2>
      <p>
        Who decides that “believ” is a good piece? Nobody, by hand. A simple counting algorithm called <strong>byte-pair encoding</strong> (BPE) does it,
        by reading a large sample of text:
      </p>
      <ol>
        <li>Start with every single letter (or byte) as its own token.</li>
        <li>Count every pair of neighbouring tokens in the text.</li>
        <li>Glue the most common pair into one new token and add it to the dictionary.</li>
        <li>Repeat until the dictionary is the size you want.</li>
      </ol>
      <p>Here it is running, for real, on a tiny training text. Step through and watch the dictionary grow while the text gets shorter.</p>
      <Figure title="Glue the most common pair" caption="Press Next or Play. Each step glues the most frequent neighbouring pair (in red) into a new token. Watch “est” appear early: it is shared by newest and widest.">
        <BpeStepper />
      </Figure>
      <p>
        Notice what BPE discovered on its own: “est” is useful because it ends two different words, and “low” is useful because it starts two.
        The pieces it finds are the ones that repeat. In a real tokenizer the same thing happens over billions of words, and it finds pieces like
        “ing”, “tion”, “ the” (with its leading space) and common whole words.
      </p>
      <Callout kind="note" title="No word is ever unreadable">
        Modern tokenizers start from the 256 possible <strong>bytes</strong> rather than letters. Any text in any language, emoji included, is
        bytes underneath, so in the worst case a strange word just splits into many small pieces. It can always be read.
      </Callout>

      <h2>How big should the dictionary be?</h2>
      <p>
        Every merge adds one entry to the dictionary and makes the text a bit shorter. So the size of the vocabulary is a dial with a cost on each side.
        Drag the slider to see both sides on our toy example. On the right, words the tokenizer never saw in training are split using the merges it learned.
      </p>
      <Figure title="A bigger dictionary makes shorter text" caption="Slide the number of merges. Left: bigger dictionary, shorter text. Right: unseen words like “lowest” are built from learned pieces (low + est).">
        <VocabTradeoff />
      </Figure>
      <ul>
        <li><strong>Bigger vocabulary:</strong> fewer tokens per sentence. That means fewer steps to generate an answer and less memory per sentence later on (the KV cache, in the next lesson). But the tables that sit at each end of the model get bigger.</li>
        <li><strong>Smaller vocabulary:</strong> small tables, but every sentence costs more tokens, and every token costs a full trip through the model.</li>
      </ul>
      <p>
        Real models have drifted towards bigger vocabularies. Meta moved from 32,000 tokens in Llama 2 to 128,256 in Llama 3 and reported that
        English text shrank from about 3.17 to 3.94 characters per token. That is roughly 20% fewer tokens for the same text, which is 20% fewer
        decode steps for the same answer.
      </p>
      <Figure title="Vocabularies keep growing" caption="Vocabulary sizes of some well-known models (Gemma 3's report gives about 262K entries).">
        <Bars format={(v) => v.toLocaleString("en-US")} items={[
          { label: "Llama 2 (2023)", value: 32000, tone: "blue" },
          { label: "GPT-2 (2019)", value: 50257, tone: "blue" },
          { label: "Llama 3 (2024)", value: 128256, tone: "clay" },
          { label: "Gemma 3 (2025)", value: 262144, tone: "clay" },
        ]} />
      </Figure>

      <h2>Token IDs: each piece gets a number</h2>
      <p>
        Once the vocabulary is fixed, every token gets a position in the list: its <strong>token ID</strong>. In our toy dictionary “d” is 0,
        “e” is 1, …, “low” is 13 and “est” is 11. Tokenizing text means turning it into a list of these integers. “lowest wider” becomes
        <code> [13, 11, 18, 1, 6]</code>. Real IDs work the same way, just with up to a few hundred thousand entries.
      </p>
      <p>
        But an ID is only a name tag. Token 13 is not “bigger” than token 11, and tokens 5,441 and 5,442 need not be related at all. A neural network
        does arithmetic, and arithmetic on name tags is meaningless. We need numbers that <em>mean</em> something.
      </p>

      <h2>The embedding table: a giant lookup</h2>
      <p>
        The answer is a big table with one row per token. Each row is a list of <Tex>{"d"}</Tex> numbers called that token&apos;s
        <strong> embedding</strong> (or embedding vector). To turn an ID into a vector, you simply go to that row and copy it out. That is the whole operation.
      </p>
      <Figure title="An ID picks a row" caption="Click any token. Its ID picks a row, and that row is copied out as the token's vector. Colour shows the sign and size of each number (red positive, blue negative). Values here are made up.">
        <EmbeddingLookup />
      </Figure>
      <Analogy title="Think of it like a phone book">
        <p>
          The ID is a line number, and the embedding table is a book where each line holds a short list of numbers. Looking someone up does not
          involve any calculation; you just turn to the right line. The analogy breaks in one place: the numbers in this book were not written by
          anyone. They started random and were adjusted during training, like every other weight in the model.
        </p>
      </Analogy>
      <p>
        In maths the table is a matrix <Tex>{"E"}</Tex> with <Tex>{"V"}</Tex> rows and <Tex>{"d"}</Tex> columns, written <Tex>{"E \\in \\mathbb{R}^{V \\times d}"}</Tex>.
        A sentence of <Tex>{"n"}</Tex> tokens becomes <Tex>{"n"}</Tex> rows stacked into a matrix <Tex>{"X"}</Tex> of shape <Tex>{"n \\times d"}</Tex>. That matrix is what
        flows into the first layer. For Llama 3 8B, <Tex>{"d = 4096"}</Tex>: every token becomes 4,096 numbers.
      </p>
      <p>
        For the hardware, the lookup is almost free. There are no multiply-adds; the chip copies <Tex>{"n"}</Tex> rows, each 4,096 × 2 bytes = 8 KB in BF16. Even
        a long prompt touches only a sliver of the table.
      </p>

      <h2>What do the numbers mean?</h2>
      <p>
        Nobody chooses what each of the 4,096 numbers stands for. Training adjusts them so the model predicts text well, and a useful pattern
        falls out: tokens used in similar ways end up with <strong>similar vectors</strong>. “cat” and “kitten” appear in similar sentences, so their rows
        drift close together. “cat” and “Tokyo” do not, so they stay far apart.
      </p>

      <Picture3D scene="wordmap" title="Similar words live close together" caption="Drag to turn the map. This is a made-up map with three directions. A real model uses thousands." />
      <p>
        You cannot draw 4,096 dimensions, but you can draw two. Think of each vector as a point on a map, where closeness means similarity.
      </p>
      <Figure title="Similar words sit close together" caption="A hand-drawn cartoon of an embedding space in 2D. Click any word: the dashed lines go to its three nearest neighbours. Real embeddings have thousands of dimensions and messier neighbourhoods.">
        <WordMap />
      </Figure>
      <Picture>
        <p>
          Every token is a point in a huge space. Meaning is position: similar tokens are neighbours. The rest of the model moves these points
          around, layer by layer, using the words around them, until the final point says what should come next.
        </p>
      </Picture>
      <p>
        How does the model measure “close”? With the <strong>dot product</strong>: multiply two vectors number by number and add up the results.
        Vectors pointing the same way give a big positive score; unrelated ones give something near zero. Keep this in mind. In the next chapter, attention will use exactly this score to decide which words should listen to which.
      </p>

      <h2>How big is the table on a real model?</h2>
      <p>
        The table has <Tex>{"V \\times d"}</Tex> numbers. With Llama 3 8B that is <Tex>{"128{,}256 \\times 4{,}096 \\approx 525"}</Tex> million numbers,
        about 1 GB in BF16, just to look words up. Pick a model or drag the sliders.
      </p>
      <Figure title="A table with a row for every token" caption="Pick a real model, or drag the sliders. The last tile counts both the input table and the output head (they are one shared table when “tied”).">
        <TableSize />
      </Figure>
      <p>
        The share matters most for small models. In Llama 3.2 1B, the single shared table is about a fifth of all parameters. In Llama 3 70B,
        the two tables together are only about 3%. A big vocabulary is cheap for a big model and expensive for a small one.
      </p>

      <h2>The other end: turning a vector back into a word</h2>
      <p>
        After all its layers, the model holds one final vector of <Tex>{"d"}</Tex> numbers for the last position. It now has to say which token comes next.
        It does this with a second table of the same shape, <Tex>{"V \\times d"}</Tex>, called the <strong>output head</strong> or
        <strong> unembedding</strong>. The final vector is dot-producted with every row, giving one score per token. These scores are called
        <strong> logits</strong>. A high score means “this token fits here”.
      </p>
      <Figure title="The best match becomes the next word" caption="Press Play. The final vector is compared with each token's row (a dot product), and each comparison becomes a score. Here the vector sits closest to “est”, so “est” wins.">
        <OutputHead />
      </Figure>
      <p>
        This is the mirror of the embedding lookup, with one big difference in cost. The lookup copied one row. The output head must touch
        <strong> every</strong> row, because it scores every possible next token: <Tex>{"V \\times d"}</Tex> multiply-adds, or <Tex>{"2Vd"}</Tex> FLOPs, per generated token.
        For Llama 3 8B that is about 1 GFLOP, and during decoding the whole 1 GB table must be read from memory for each new token.
      </p>
      <p>
        Some models reuse the embedding table as the output head. This is called <strong>tying</strong> the weights, and it saves a whole table:
        GPT-2 and the small Llama 3.2 models do it. Larger Llama models keep two separate tables.
      </p>
      <Callout>
        Text → token pieces (BPE) → IDs → rows of the embedding table. At the end, the mirror: vector → scores against every row of the output
        head → next token. The lookup is free; the output head costs <Tex>{"2Vd"}</Tex> FLOPs and a full read of a <Tex>{"V \\times d"}</Tex> table for every token generated.
      </Callout>
      <Callout kind="warn" title="Cost is per token, not per word">
        Prices, speeds and context limits are all counted in tokens. The same sentence can be a different number of tokens in different models,
        and languages or code that the tokenizer saw less of in training usually take more tokens per word.
      </Callout>

      <Quiz
        q="BPE has learned the merges e+s, es+t, l+o and lo+w. How does it split the new word “lowest”?"
        choices={["l · o · w · e · s · t", "low · est", "lowest", "lo · west"]}
        answer={1}
        explain="Apply the merges in the order they were learned: e+s → es, es+t → est, l+o → lo, lo+w → low. The word becomes two familiar pieces, even though “lowest” itself was never in the training text."
      />
      <Quiz
        q="Llama 3 8B has V = 128,256 and d = 4,096. Which step costs about 1 GFLOP for every generated token?"
        choices={["Tokenizing the prompt", "The embedding lookup", "The output head", "Converting IDs back to text"]}
        answer={2}
        explain="The lookup only copies one row. The output head compares the final vector with all 128,256 rows: 128,256 × 4,096 multiply-adds ≈ 0.53 G MACs ≈ 1.05 GFLOPs."
      />

      <Recap items={[
        <>Text is cut into <strong>tokens</strong>: sub-word pieces from a fixed vocabulary, between letters and whole words.</>,
        <><strong>BPE</strong> builds the vocabulary by repeatedly gluing the most common neighbouring pair. Starting from bytes means nothing is unreadable.</>,
        <>Vocabulary size is a trade: bigger means fewer tokens per sentence but bigger tables. Llama 3 uses 128,256.</>,
        <>A token ID picks a row of the <strong>embedding table</strong> (<Tex>{"V \\times d"}</Tex>). The row is the token&apos;s vector; similar tokens get nearby vectors.</>,
        <>The <strong>output head</strong> mirrors it: one dot product per vocabulary entry, <Tex>{"2Vd"}</Tex> FLOPs per generated token.</>,
      ]} />
      <p>Next: <em>Self-attention step by step</em>, because so far each vector knows only its own word, and words must read each other to make sense.</p>
    </>
  );
}
