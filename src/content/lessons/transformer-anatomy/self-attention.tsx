"use client";
import { useState, type ReactNode } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Label, Tex, palette, fmt, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Packet, usePlay,
} from "@/components/kit";

const r1 = (v: number) => +v.toFixed(1);
const r3 = (v: number) => +v.toFixed(3);
const f2 = (v: number) => (Math.abs(v) < 0.005 ? 0 : v).toFixed(2);
const softmax = (row: number[]) => {
  const fin = row.filter(isFinite); const m = Math.max(...fin);
  const e = row.map((v) => (isFinite(v) ? Math.exp(v - m) : 0)); const z = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / z);
};
const mm = (a: number[][], b: number[][]) => a.map((r) => b[0].map((_, j) => r.reduce((s, v, k) => s + v * b[k][j], 0)));
const tr = (a: number[][]) => a[0].map((_, j) => a.map((r) => r[j]));

/* ----------------------------------------------------------------------------
 * 1. The problem: what does "it" refer to?
 * ------------------------------------------------------------------------- */
const IT_WORDS = ["The", "animal", "didn't", "cross", "the", "street", "because", "it", "was", "too", "tired"];
const IT_W: Record<"tired" | "wide", number[]> = {
  tired: [0.02, 0.62, 0.03, 0.06, 0.01, 0.08, 0.04, 0.1, 0.02, 0.01, 0.01],
  wide: [0.02, 0.09, 0.02, 0.07, 0.03, 0.61, 0.04, 0.08, 0.02, 0.01, 0.01],
};
function WhatIsIt() {
  const [end, setEnd] = useState<"tired" | "wide">("tired");
  const words = [...IT_WORDS.slice(0, 10), end];
  const xs = words.map((_, i) => 34 + i * 59);
  const itX = xs[7];
  return (
    <div>
      <Choice label="The last word is" value={end} onChange={setEnd} options={[{ value: "tired", label: "tired" }, { value: "wide", label: "wide" }]} />
      <Svg w={680} h={190} label="Arcs from the word it to every other word; thicker arcs mean it pays more attention to that word">
        {words.map((w, i) => {
          if (i === 7) return null;
          const wt = IT_W[end][i];
          const x = xs[i];
          const h = 20 + Math.abs(x - itX) * 0.28;
          return (
            <motion.path key={i} d={`M ${itX} 120 Q ${r1((itX + x) / 2)} ${r1(120 - h * 1.6)} ${x} 120`} fill="none" stroke={palette.clay}
              animate={{ strokeWidth: r1(1 + wt * 14), opacity: r3(0.15 + wt * 1.3) }} transition={{ duration: 0.5 }} />
          );
        })}
        {words.map((w, i) => (
          <g key={i}>
            <text x={xs[i]} y={142} textAnchor="middle" fontSize={13} fontWeight={i === 7 || i === 10 ? 700 : 400}
              fill={i === 7 ? palette.clay : palette.ink}>{w}</text>
            <motion.text x={xs[i]} y={164} textAnchor="middle" fontSize={11} fontFamily="var(--font-code)" fill={palette.muted}
              animate={{ opacity: i === 7 ? 0 : 1 }}>{IT_W[end][i].toFixed(2)}</motion.text>
          </g>
        ))}
        <Label x={340} y={184} size={11}>numbers: how much “it” draws from each word (illustrative; they add up to 1)</Label>
      </Svg>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. One token vector becomes three: query, key, value.
 * ------------------------------------------------------------------------- */
function QkvSplit() {
  const [n, btn] = usePlay();
  const rows: [string, string, Tone, string][] = [
    ["W_Q", "query q", "clay", "what am I looking for?"],
    ["W_K", "key k", "blue", "what do I offer? (my label)"],
    ["W_V", "value v", "plum", "what do I hand over if chosen?"],
  ];
  return (
    <div>
      <Svg w={660} h={220} label="A token's vector is multiplied by three learned matrices to make its query, key and value">
        <rect x={10} y={80} width={124} height={56} rx={10} fill={palette.teal} fillOpacity={0.15} stroke={palette.teal} strokeWidth={1.5} />
        <Label x={72} y={104} size={13} tone="ink" bold>“it”</Label>
        <Label x={72} y={122} size={11}>vector x (d numbers)</Label>
        {rows.map(([w, name, tone, desc], i) => {
          const y = 22 + i * 72;
          return (
            <g key={w}>
              <path d={`M 130 108 C 170 108, 170 ${y + 26}, 210 ${y + 26}`} fill="none" stroke={palette.line} strokeWidth={1.5} />
              <rect x={210} y={y + 8} width={70} height={36} rx={8} fill={palette.sunken} stroke={palette.line} />
              <Label x={245} y={y + 31} size={12} tone="ink" bold>{`× ${w}`}</Label>
              <line x1={280} y1={y + 26} x2={330} y2={y + 26} stroke={palette.line} strokeWidth={1.5} markerEnd="url(#arrow)" />
              <rect x={334} y={y + 6} width={100} height={40} rx={8} fill={palette[tone]} fillOpacity={0.16} stroke={palette[tone]} strokeWidth={1.5} />
              <Label x={384} y={y + 31} size={13} tone="ink" bold>{name}</Label>
              <Label x={448} y={y + 31} anchor="start" size={12}>{desc}</Label>
              <Packet key={`p${n}-${i}`} play={n > 0} points={[[130, 108], [170, y + 26], [245, y + 26], [334, y + 26]]} tone={tone} delay={i * 0.25} duration={1.1} />
            </g>
          );
        })}
      </Svg>
      <div className="mt-2 flex justify-center">{btn}</div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. The worked example: 4 tokens, real numbers.
 * ------------------------------------------------------------------------- */
const TOK = ["cat", "sat", "because", "it"];
const DIMS = ["thing", "action", "link", "pronoun"];
const X = [[1, 0, 0, 0.2], [0, 1, 0, 0], [0, 0, 1, 0], [0.2, 0, 0, 1]];
const WQ = [[0, 0, 0, 1], [1, 0, 0, 0], [0, 1, 0, 0], [2, 0, 0, 0]];
const WK = [[2, 0, 0, 0], [0, 2, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];
const WV = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];
const Q = mm(X, WQ), K = mm(X, WK), V = mm(X, WV);
const S = mm(Q, tr(K));
const SS = S.map((r) => r.map((v) => v / 2)); // divide by sqrt(d_k) = sqrt(4) = 2
const A = SS.map(softmax);
const O = mm(A, V);

function Mat({ x, y, data, label, tone = "blue", hl, rowLabels, colLabels, cell = 40, dec = 1 }: {
  x: number; y: number; data: number[][]; label: string; tone?: Tone; hl?: (r: number, c: number) => boolean; rowLabels?: string[]; colLabels?: string[]; cell?: number; dec?: number;
}) {
  const mx = Math.max(1, ...data.flat().map(Math.abs));
  return (
    <g>
      <Label x={x + (data[0].length * cell) / 2} y={y - (colLabels ? 22 : 8)} size={12} tone="ink" bold>{label}</Label>
      {colLabels?.map((c, j) => <Label key={j} x={x + j * cell + (cell - 3) / 2} y={y - 6} size={11}>{c}</Label>)}
      {rowLabels?.map((t, r) => <Label key={r} x={x - 6} y={y + r * cell + cell / 2 + 3} anchor="end" size={11}>{t}</Label>)}
      {data.map((row, r) => row.map((v, c) => {
        const on = hl?.(r, c);
        return (
          <g key={`${r}-${c}`}>
            <rect x={x + c * cell} y={y + r * cell} width={cell - 3} height={cell - 3} rx={5} fill={palette[tone]} fillOpacity={r3(0.06 + 0.5 * (Math.abs(v) / mx))}
              stroke={on ? palette.ink : palette.line} strokeWidth={on ? 2 : 0.8} />
            <text x={x + c * cell + (cell - 3) / 2} y={y + r * cell + cell / 2 + 3} textAnchor="middle" fontSize={11.5} fontFamily="var(--font-code)" fill={palette.ink}>
              {v.toFixed(dec).replace(/^-0\.0+$/, "0")}
            </text>
          </g>
        );
      }))}
    </g>
  );
}
function Lines({ x, y, lines, tone = "ink" }: { x: number; y: number; lines: ReactNode[]; tone?: Tone }) {
  return (
    <g>
      {lines.map((l, i) => (
        <motion.text key={i} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.18 }}
          x={x} y={y + i * 20} fontSize={12} fontFamily="var(--font-code)" fill={palette[tone]}>{l}</motion.text>
      ))}
    </g>
  );
}

function WorkedExample() {
  const [r, setR] = useState(3);
  const tok = TOK[r];
  const dot = (a: number[], b: number[]) => a.map((v, k) => `${v}×${b[k]}`).filter((_, k) => a[k] !== 0 && b[k] !== 0);
  const steps = [
    { title: "Four tokens, four numbers each", text: <>To keep it readable, each token&apos;s vector has just 4 numbers, and we pretend they mean something you can name: <em>thing</em>, <em>action</em>, <em>link</em>, <em>pronoun</em>. (In a real model nobody can name the dimensions, and there are thousands.) The text so far is “cat sat because it”.</> },
    { title: "Make queries, keys and values", text: <>Multiply every row by the three learned matrices: <Tex>{"Q = XW_Q,\\; K = XW_K,\\; V = XW_V"}</Tex>. Our <Tex>{"W_Q"}</Tex> makes pronouns and verbs ask for a <em>thing</em>; <Tex>{"W_K"}</Tex> makes things advertise that they are things. <Tex>{"W_V"}</Tex> here just copies <Tex>{"X"}</Tex> so the result is easy to read.</> },
    { title: `Score: “${tok}” asks every token`, text: <>Take the query of <strong>{tok}</strong> and dot it with each key: multiply number by number, add up. A big score means “this key matches what I&apos;m looking for”.</> },
    { title: "All the scores at once: S = QKᵀ", text: <>Do that for every query and you get a 4 × 4 table of scores, one row per asking token, one column per answering token. This is one matrix multiplication.</> },
    { title: "Scale: divide by √d", text: <>Each query and key has <Tex>{"d_k = 4"}</Tex> numbers, so divide every score by <Tex>{"\\sqrt{4} = 2"}</Tex>. (Why? A later section shows what goes wrong without it.)</> },
    { title: "Softmax: scores become shares", text: <>Turn the row into positive weights that add up to 1: raise <Tex>{"e"}</Tex> to each score, then divide by the total. Big scores grab most of the share.</> },
    { title: "Weighted sum of the values", text: <>Multiply each token&apos;s value vector by its weight and add them up. The result is the new vector for <strong>{tok}</strong>: a blend of the whole context, mostly made of the tokens it matched.</> },
    { title: "Every row at once: O = A V", text: <>Do it for every token and you have the attention output. Look at the <em>it</em> row: its <em>thing</em> number jumped from 0.2 to about 0.7. “it” has soaked up the meaning of “cat”. (Here every token may look at every other, even later ones; the causal mask below changes that.)</> },
  ];
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2 font-sans text-sm text-soft">
        Follow token:
        {TOK.map((t, i) => (
          <button key={t} onClick={() => setR(i)} className={`rounded-full border px-3 py-0.5 ${i === r ? "border-clay bg-clay/10 text-ink" : "border-line2 hover:bg-hover"}`}>{t}</button>
        ))}
      </div>
      <Stepper steps={steps} autoPlayMs={2600} render={(s) => {
        const row = (i: number) => i === r;
        const e = SS[r].map((v) => Math.exp(v)); const z = e.reduce((a, b) => a + b, 0);
        return (
          <Svg w={680} h={260} label="Self-attention computed step by step on four tokens">
            {s === 0 && <Mat x={250} y={60} data={X} label="X: one row per token" tone="teal" rowLabels={TOK} colLabels={DIMS} cell={50} hl={(i) => row(i)} />}
            {s === 1 && <g>
              <Mat x={80} y={60} data={Q} label="Q (queries)" tone="clay" rowLabels={TOK} cell={36} hl={(i) => row(i)} />
              <Mat x={290} y={60} data={K} label="K (keys)" tone="blue" cell={36} hl={(i) => row(i)} />
              <Mat x={480} y={60} data={V} label="V (values)" tone="plum" cell={36} hl={(i) => row(i)} />
            </g>}
            {s === 2 && <g>
              <Mat x={80} y={50} data={[Q[r]]} label={`query of “${tok}”`} tone="clay" cell={36} />
              <Mat x={80} y={130} data={K} label="keys" tone="blue" rowLabels={TOK} cell={30} />
              <Lines x={260} y={60} lines={TOK.map((t, j) => {
                const terms = dot(Q[r], K[j]);
                return `q·k(${t}) = ${terms.length ? terms.join(" + ") : "0"} = ${f2(S[r][j])}`;
              })} />
              <Label x={260} y={160} anchor="start" size={12} tone="clay" bold>{`highest: “${TOK[S[r].indexOf(Math.max(...S[r]))]}”`}</Label>
            </g>}
            {s === 3 && <Mat x={260} y={64} data={S} label="S = QKᵀ (asking ↓, answering →)" tone="ochre" rowLabels={TOK} colLabels={TOK} cell={46} hl={(i) => row(i)} dec={2} />}
            {s === 4 && <g>
              <Mat x={110} y={64} data={S} label="S" tone="ochre" rowLabels={TOK} colLabels={TOK} cell={44} hl={(i) => row(i)} dec={2} />
              <Label x={340} y={150} size={16} tone="ink">÷ 2 →</Label>
              <Mat x={400} y={64} data={SS} label="S / √4" tone="ochre" colLabels={TOK} cell={44} hl={(i) => row(i)} dec={2} />
            </g>}
            {s === 5 && <g>
              <Lines x={30} y={40} lines={[
                `row of “${tok}”:  ${SS[r].map(f2).join("   ")}`,
                `e^score:      ${e.map(f2).join("   ")}`,
                `total = ${f2(z)}`,
                `÷ total:      ${A[r].map(f2).join("   ")}`,
              ]} />
              {A[r].map((w, j) => (
                <g key={j}>
                  <text x={130} y={142 + j * 28} textAnchor="end" fontSize={12} fill={palette.ink}>{TOK[j]}</text>
                  <motion.rect x={138} y={129 + j * 28} height={20} rx={4} fill={palette.sage} fillOpacity={0.7} initial={{ width: 0 }} animate={{ width: r1(w * 360) }} transition={{ duration: 0.6 }} />
                  <text x={r1(146 + w * 360)} y={144 + j * 28} fontSize={12} fontFamily="var(--font-code)" fill={palette.ink}>{f2(w)}</text>
                </g>
              ))}
            </g>}
            {s === 6 && <g>
              <Lines x={30} y={44} lines={[
                ...TOK.map((t, j) => `${f2(A[r][j])} × v(${t.padEnd(7)}) = [${V[j].map((v) => f2(A[r][j] * v)).join(", ")}]`),
                `sum → new “${tok}” = [${O[r].map(f2).join(", ")}]`,
              ]} />
              <Label x={30} y={170} anchor="start" size={11}>{`before: [${X[r].map(f2).join(", ")}]`}</Label>
            </g>}
            {s === 7 && <g>
              <Mat x={70} y={64} data={A} label="A (weights)" tone="sage" rowLabels={TOK} colLabels={TOK} cell={44} hl={(i) => row(i)} dec={2} />
              <Label x={268} y={150} size={16} tone="ink">×</Label>
              <Mat x={290} y={64} data={V} label="V" tone="plum" cell={36} />
              <Label x={452} y={150} size={16} tone="ink">=</Label>
              <Mat x={474} y={64} data={O} label="O (output)" tone="teal" colLabels={["thing", "act", "link", "pron"]} cell={48} hl={(i) => row(i)} dec={2} />
            </g>}
          </Svg>
        );
      }} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Why divide by sqrt(d)?
 * ------------------------------------------------------------------------- */
const gauss = (a: number, b: number) => {
  const h = (x: number, y: number) => { const t = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return t - Math.floor(t); };
  const u1 = Math.max(1e-6, h(a, b)), u2 = h(a + 0.37, b + 0.71);
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
};
const NK = 6;
function ScaleDemo() {
  const [lg, setLg] = useState(2);
  const [scaled, setScaled] = useState<"no" | "yes">("no");
  const d = 2 ** lg;
  const q = Array.from({ length: d }, (_, j) => gauss(1, j));
  const scores = Array.from({ length: NK }, (_, i) => Array.from({ length: d }, (_, j) => gauss(i + 2, j)).reduce((s, v, j) => s + v * q[j], 0));
  const used = scores.map((v) => (scaled === "yes" ? v / Math.sqrt(d) : v));
  const w = softmax(used);
  const spread = Math.sqrt(scores.reduce((s, v) => s + v * v, 0) / NK);
  return (
    <div>
      <Choice label="Divide by √d?" value={scaled} onChange={setScaled} options={[{ value: "no", label: "No" }, { value: "yes", label: "Yes" }]} />
      <Svg w={660} h={228} label="Softmax weights for six keys; without scaling they collapse onto one key as d grows">
        <Label x={190} y={22} size={12} tone="ink" bold>score fed to softmax</Label>
        <Label x={450} y={22} size={12} tone="ink" bold>softmax weight</Label>
        {used.map((v, i) => (
          <g key={i}>
            <text x={24} y={52 + i * 28} fontSize={12} fill={palette.ink}>{`key ${i + 1}`}</text>
            <line x1={190} y1={36 + i * 28} x2={190} y2={60 + i * 28} stroke={palette.line} />
            <motion.rect y={40 + i * 28} height={18} rx={3} fill={v >= 0 ? palette.clay : palette.blue} fillOpacity={0.55}
              animate={{ x: r1(v >= 0 ? 190 : 190 - Math.min(100, Math.abs(v) * 10)), width: r1(Math.min(100, Math.abs(v) * 10)) }} />
            <text x={324} y={53 + i * 28} textAnchor="end" fontSize={11.5} fontFamily="var(--font-code)" fill={palette.ink}>{v.toFixed(1)}</text>
            <motion.rect x={330} y={40 + i * 28} height={18} rx={3} fill={palette.sage} fillOpacity={0.7} animate={{ width: r1(w[i] * 260) }} />
            <text x={r1(336 + w[i] * 260)} y={53 + i * 28} fontSize={11.5} fontFamily="var(--font-code)" fill={palette.ink}>{w[i].toFixed(2)}</text>
          </g>
        ))}
        <Label x={330} y={222} size={11}>{`d = ${d}: raw scores spread about ±${spread.toFixed(1)} (grows like √d = ${Math.sqrt(d).toFixed(1)})`}</Label>
      </Svg>
      <Slider label="Vector length d" value={lg} min={1} max={9} onChange={setLg} format={(v) => String(2 ** v)} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. The attention matrix as a heatmap, full vs causal.
 * ------------------------------------------------------------------------- */
const HW = IT_WORDS;
const N = HW.length;
const RAW: number[][] = (() => {
  const s: number[][] = Array.from({ length: N }, (_, i) => Array.from({ length: N }, (_, j) => (i === j ? 1.2 : Math.abs(i - j) === 1 ? 0.8 : 0)));
  const set = (i: number, j: number, v: number) => { s[i][j] = v; };
  set(1, 2, 1.5); set(1, 3, 1.4); set(2, 1, 2); set(3, 1, 2); set(3, 5, 1.8); set(4, 5, 1.6); set(5, 3, 2); set(5, 4, 1.5);
  set(6, 3, 1.8); set(6, 7, 1.0); set(7, 1, 3.2); set(7, 5, 1.0); set(8, 7, 2.4); set(8, 1, 1.2); set(9, 10, 1.6); set(10, 7, 2.2); set(10, 1, 2.2); set(10, 9, 1.5);
  set(0, 1, 1.6);
  return s;
})();
function Heatmap() {
  const [mode, setMode] = useState<"full" | "causal">("causal");
  const [sel, setSel] = useState(7);
  const Wt = RAW.map((row, i) => softmax(row.map((v, j) => (mode === "causal" && j > i ? -Infinity : v))));
  const cell = 26, X0 = 84, Y0 = 70;
  const top = Wt[sel].map((w, j) => ({ j, w })).sort((a, b) => b.w - a.w).slice(0, 4);
  return (
    <div>
      <Choice value={mode} onChange={setMode} options={[{ value: "full", label: "Everyone sees everyone" }, { value: "causal", label: "Causal mask (generation)" }]} />
      <Svg w={680} h={Y0 + N * cell + 14} label="Attention weight matrix as a heatmap; rows are asking tokens, columns are tokens being looked at">
        {HW.map((w, j) => (
          <text key={j} x={X0 + j * cell + cell / 2} y={Y0 - 8} fontSize={11} fill={palette.muted} transform={`rotate(-50 ${X0 + j * cell + cell / 2} ${Y0 - 8})`}>{w}</text>
        ))}
        {HW.map((w, i) => (
          <g key={i} onClick={() => setSel(i)} style={{ cursor: "pointer" }}>
            <text x={X0 - 6} y={Y0 + i * cell + cell / 2 + 4} textAnchor="end" fontSize={11.5} fontWeight={i === sel ? 700 : 400} fill={i === sel ? palette.clay : palette.ink}>{w}</text>
            {Wt[i].map((v, j) => {
              const masked = mode === "causal" && j > i;
              return (
                <motion.rect key={j} x={X0 + j * cell} y={Y0 + i * cell} width={cell - 2} height={cell - 2} rx={3}
                  animate={{ fill: masked ? palette.sunken : palette.clay, fillOpacity: masked ? 1 : r3(0.04 + v * 1.1) }} transition={{ duration: 0.4, delay: masked ? (j - i) * 0.03 : 0 }}
                  stroke={i === sel ? palette.ink : "none"} strokeWidth={i === sel ? 1 : 0} />
              );
            })}
          </g>
        ))}
        <Label x={X0 + (N * cell) / 2} y={Y0 + N * cell + 12} size={11}>click a row to read it</Label>
        <Label x={410} y={Y0 + 10} anchor="start" size={12} tone="ink" bold>{`row “${HW[sel]}” draws mostly from:`}</Label>
        {top.map(({ j, w }, k) => (
          <g key={j}>
            <text x={480} y={Y0 + 40 + k * 28} textAnchor="end" fontSize={12} fill={palette.ink}>{HW[j]}</text>
            <motion.rect x={488} y={Y0 + 27 + k * 28} height={18} rx={3} fill={palette.clay} fillOpacity={0.6} animate={{ width: r1(w * 150) }} />
            <text x={r1(494 + w * 150)} y={Y0 + 40 + k * 28} fontSize={11.5} fontFamily="var(--font-code)" fill={palette.ink}>{w.toFixed(2)}</text>
          </g>
        ))}
        <Label x={410} y={Y0 + 170} anchor="start" size={11}>{mode === "causal" ? "Grey cells are future words: masked out." : "Every word may look at every word,"}</Label>
        <Label x={410} y={Y0 + 186} anchor="start" size={11}>{mode === "causal" ? "Each row still adds up to 1." : "including ones that come after it."}</Label>
        <Label x={410} y={Y0 + 214} anchor="start" size={11}>Pattern is illustrative, not from a real model.</Label>
      </Svg>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Causal attention during generation: one new row per token.
 * ------------------------------------------------------------------------- */
const GEN = ["The", "cat", "sat", "on", "the", "mat"];
const GRAW = GEN.map((_, i) => GEN.map((__, j) => (i === j ? 1 : 0) + (j === 1 && i > 1 ? 1.6 : 0) + (j === i - 1 ? 0.7 : 0)));
const GW = GRAW.map((row, i) => softmax(row.map((v, j) => (j > i ? -Infinity : v))));
function Generation() {
  const steps = GEN.map((t, i) => ({
    title: i === 0 ? "Token 1: “The” can only see itself" : `Token ${i + 1}: “${t}” arrives`,
    text: i === 0
      ? <>The first token has nothing before it, so its row is a single 1.00. Its key and value go into the store on the right.</>
      : <>A new row appears for <strong>{t}</strong>. It looks back at all {i + 1} keys so far and nothing ahead, because nothing ahead exists yet. The rows above it are <strong>unchanged</strong>: earlier tokens never look forward, so adding a token never changes their answers. Only one new key and value join the store.</>,
  }));
  const cell = 46, X0 = 90, Y0 = 50;
  return (
    <Stepper steps={steps} autoPlayMs={1700} render={(s) => (
      <Svg w={680} h={Y0 + GEN.length * cell + 16} label="During generation each new token adds one row to the causal attention matrix; earlier rows never change">
        {GEN.map((t, j) => <Label key={j} x={X0 + j * cell + cell / 2 - 1} y={Y0 - 10} size={11} tone={j <= s ? "ink" : "muted"}>{t}</Label>)}
        {GEN.map((t, i) => (
          <g key={i}>
            <motion.text x={X0 - 8} y={Y0 + i * cell + cell / 2 + 4} textAnchor="end" fontSize={12} fill={i === s ? palette.clay : palette.ink} fontWeight={i === s ? 700 : 400}
              animate={{ opacity: i <= s ? 1 : 0.15 }}>{t}</motion.text>
            {GEN.map((_, j) => {
              const filled = i <= s && j <= i;
              return (
                <g key={j}>
                  <motion.rect x={X0 + j * cell} y={Y0 + i * cell} width={cell - 3} height={cell - 3} rx={5}
                    animate={{ fill: filled ? palette.clay : palette.sunken, fillOpacity: filled ? r3(0.08 + GW[i][j] * 0.8) : 1, opacity: i <= s ? 1 : 0.35 }}
                    stroke={i === s && filled ? palette.ink : "none"} transition={{ duration: 0.35, delay: i === s ? j * 0.08 : 0 }} />
                  {filled && <motion.text initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i === s ? j * 0.08 + 0.2 : 0 }}
                    x={X0 + j * cell + (cell - 3) / 2} y={Y0 + i * cell + cell / 2 + 3} textAnchor="middle" fontSize={11} fontFamily="var(--font-code)" fill={palette.ink}>{GW[i][j].toFixed(2)}</motion.text>}
                </g>
              );
            })}
          </g>
        ))}
        <Label x={560} y={Y0 - 10} size={12} tone="ink" bold>stored keys & values</Label>
        {GEN.map((t, j) => (
          <motion.g key={j} animate={{ opacity: j <= s ? 1 : 0.12 }} transition={{ duration: 0.4 }}>
            <rect x={500} y={Y0 + j * cell + 6} width={54} height={cell - 14} rx={6} fill={palette.blue} fillOpacity={0.15} stroke={palette.blue} />
            <text x={527} y={Y0 + j * cell + cell / 2 + 3} textAnchor="middle" fontSize={11} fill={palette.ink}>{`k ${t}`}</text>
            <rect x={562} y={Y0 + j * cell + 6} width={54} height={cell - 14} rx={6} fill={palette.plum} fillOpacity={0.15} stroke={palette.plum} />
            <text x={589} y={Y0 + j * cell + cell / 2 + 3} textAnchor="middle" fontSize={11} fill={palette.ink}>{`v ${t}`}</text>
          </motion.g>
        ))}
      </Svg>
    )} />
  );
}

/* ----------------------------------------------------------------------------
 * 7. Shapes and FLOPs.
 * ------------------------------------------------------------------------- */
function CostCalc() {
  const [lg, setLg] = useState(12);
  const [model, setModel] = useState<"8b" | "70b">("8b");
  const n = 2 ** lg;
  const d = model === "8b" ? 4096 : 8192, heads = model === "8b" ? 32 : 64;
  const proj = 8 * n * d * d; // Q, K, V, O projections, full-width (ignores GQA)
  const core = 4 * n * n * d; // QK^T and AV, all heads together
  const scoreBytes = n * n * heads * 2;
  const W = 640, L = 150, maxW = 380;
  const mx = Math.max(proj, core);
  const bars: [string, number, Tone][] = [["Q, K, V, O projections  8nd²", proj, "blue"], ["scores + mixing  4n²d", core, "clay"]];
  return (
    <div>
      <Choice label="Model width" value={model} onChange={setModel} options={[{ value: "8b", label: "d = 4096 (Llama 3 8B)" }, { value: "70b", label: "d = 8192 (Llama 3 70B)" }]} />
      <Svg w={W} h={120} label="Bars comparing the FLOPs of the projections and of the attention core for one layer">
        {bars.map(([lab, v, t], i) => (
          <g key={lab}>
            <text x={L - 8} y={32 + i * 44} textAnchor="end" fontSize={11.5} fill={palette.ink}>{lab.split("  ")[0]}</text>
            <text x={L - 8} y={46 + i * 44} textAnchor="end" fontSize={11} fontFamily="var(--font-code)" fill={palette.muted}>{lab.split("  ")[1]}</text>
            <motion.rect x={L} y={20 + i * 44} height={26} rx={4} fill={palette[t]} fillOpacity={0.6} animate={{ width: r1(Math.max(2, (v / mx) * maxW)) }} />
            <text x={r1(L + Math.max(2, (v / mx) * maxW) + 6)} y={38 + i * 44} fontSize={12} fontFamily="var(--font-code)" fill={palette.ink}>{fmt(v, "FLOP")}</text>
          </g>
        ))}
        <Label x={L} y={112} anchor="start" size={11}>one layer, one prefill of n tokens, no mask savings</Label>
      </Svg>
      <Slider label="Tokens n" value={lg} min={7} max={17} onChange={setLg} format={(v) => (2 ** v).toLocaleString("en-US")} />
      <Stats items={[
        ["Attention share", `${Math.round((core / (core + proj)) * 100)}%`],
        ["Break-even n = 2d", (2 * d).toLocaleString("en-US")],
        ["Score matrix (all heads, 2 B)", fmt(scoreBytes, "B")],
        ["Decode: core per new token", fmt(4 * n * d, "FLOP")],
      ]} />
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
        The last chapter turned every token into a vector that says what the token is. But that vector knows nothing about its
        neighbours. The vector for “bank” is the same in “river bank” and “bank account”. Somewhere, words must be able to read each other.
        That place is <strong>self-attention</strong>, and it is the one step in a transformer where information moves between tokens.
        In this chapter you will compute it by hand, number by number.
      </p>

      <h2>The problem: “it” needs context</h2>
      <p>
        Read this sentence: <em>“The animal didn&apos;t cross the street because it was too tired.”</em> What is “it”? The animal, obviously.
        Now change one word: <em>“…because it was too wide.”</em> Now “it” is the street. The word “it” has exactly the same embedding in both
        sentences. To understand it, the model must look at the other words and pull in information from the right one.
      </p>
      <Figure title="What does &quot;it&quot; mean?" caption="Switch the last word. Thicker arcs show where “it” pulls its information from. The weights are illustrative, but real models do learn patterns like this.">
        <WhatIsIt />
      </Figure>
      <p>
        So the job is clear. For every token, build a new vector that is a <strong>blend</strong> of the vectors of the tokens around it, using more of the
        relevant ones and less of the rest. A blend needs weights, and weights need a way to measure relevance. That is all attention is: a
        relevance score for every pair of tokens, turned into blend weights.
      </p>

      <h2>Query, key, value: three jobs for one vector</h2>
      <p>
        Could we score relevance by dotting the raw embeddings together? You saw in <em>Tokens and embeddings</em> that the dot product measures similarity.
        But similar is not the same as relevant. “it” does not want another pronoun; it wants a noun. So each token&apos;s vector is
        multiplied by three different learned matrices to make three new vectors, each with its own job:
      </p>
      <ul>
        <li><strong>Query</strong> <Tex>{"q"}</Tex>: what this token is looking for. (“it” asks: is there a thing I could be referring to?)</li>
        <li><strong>Key</strong> <Tex>{"k"}</Tex>: the label this token offers to others. (“animal” says: I am a thing, a living one.)</li>
        <li><strong>Value</strong> <Tex>{"v"}</Tex>: the content this token hands over if someone picks it.</li>
      </ul>
      <Figure title="One word plays three parts" caption="Press Play. One token vector goes through three different weight matrices and comes out as three vectors with three jobs.">
        <QkvSplit />
      </Figure>
      <Analogy title="Think of a library search">
        <p>
          You type a query into a library catalogue. It is compared against the label on every book (the keys). The books whose labels match best are the ones you
          take home, and what you take home is their contents (the values), not their labels.
        </p>
        <p>
          Where the analogy breaks: a library hands you a few whole books. Attention hands you a <em>blend</em> of every book in the library, mixed in
          proportion to how well each label matched. And every token runs its own search at the same time.
        </p>
      </Analogy>
      <p>
        Why separate keys from values? Because what makes a token easy to <em>find</em> is not always what is useful to <em>take</em>. “animal”
        might advertise “I am a noun, a subject” in its key while handing over “living, can get tired” in its value.
      </p>

      <h2>Computing it by hand</h2>
      <p>
        One step in the recipe needs a word first: <strong>softmax</strong>. It turns any list of scores into shares that are all positive and add
        up to 1. Raise <Tex>{"e"}</Tex> (about 2.718) to each score, then divide each result by the total. Try it on the scores 2, 1 and 0:
      </p>
      <Tex block>{"e^2 = 7.39,\\quad e^1 = 2.72,\\quad e^0 = 1 \\quad\\text{(total } 11.11) \\;\\Longrightarrow\\; 0.67,\\; 0.24,\\; 0.09"}</Tex>
      <p>
        The biggest score gets the biggest share, but nobody gets zero. Those shares are the blend weights we were looking for.
      </p>
      <p>
        Now the whole recipe, on four tokens with real numbers. Pick a token to follow (start with “it”), then step through. Every number is computed
        live from the small matrices in this page.
      </p>
      <Figure title="Attention with real numbers" caption="Step through all eight stages. The outlined row follows the token you picked. Watch the last step: “it” ends up mostly made of “cat”.">
        <WorkedExample />
      </Figure>
      <p>Once Q, K and V are made, there are four moves: score, scale, softmax, blend. Together they are one famous line:</p>
      <Tex block>{"\\text{Attention}(Q,K,V)=\\operatorname{softmax}\\!\\left(\\frac{QK^\\top}{\\sqrt{d_k}}\\right)V"}</Tex>
      <p>
        Read it from the inside out: compare every query with every key (<Tex>{"QK^\\top"}</Tex>), shrink the scores (<Tex>{"\\div\\sqrt{d_k}"}</Tex>),
        turn each row into shares (softmax), and use the shares to blend the values (<Tex>{"\\times V"}</Tex>).
      </p>
      <Picture>
        <p>
          Every token holds up a question (query) and wears a name tag (key). Each token compares its question with everyone&apos;s name tag, decides how much
          to listen to each, and walks away with a weighted mix of what they had to say (values).
        </p>
      </Picture>

      <h2>Why divide by √d?</h2>
      <p>
        A dot product adds up <Tex>{"d"}</Tex> products. With random-ish numbers, the total wanders further from zero as <Tex>{"d"}</Tex> grows: its typical size grows like{" "}
        <Tex>{"\\sqrt{d}"}</Tex>. Real heads use <Tex>{"d_k = 128"}</Tex>, so raw scores can be in the tens. Softmax then turns into a hard “winner takes all”:{" "}
        <Tex>{"e^{20}"}</Tex> is about half a billion times <Tex>{"e^{0}"}</Tex>. One key gets all the weight, the others get none, and during training
        the gradients that would teach the model to spread its attention all but vanish. Dividing by <Tex>{"\\sqrt{d}"}</Tex> brings the scores back to a
        sensible size, whatever the width.
      </p>
      <Figure title="Without scaling, one word takes everything" caption="Drag d up with scaling off: the scores grow and softmax collapses onto a single key. Turn scaling on: the weights stay spread out at any d. (Random vectors with a fixed seed.)">
        <ScaleDemo />
      </Figure>

      <h2>The attention matrix</h2>
      <p>
        The table of weights <Tex>{"A"}</Tex>, one row per asking token and one column per token being looked at, is called the <strong>attention matrix</strong>.
        Drawn as a heatmap it shows, at a glance, who listens to whom. Each row adds up to 1.
      </p>
      <Figure title="The future is hidden" caption="Click any row to read it. Toggle the mask (the next section explains it): in causal mode, every cell to the right of the diagonal (the future) turns grey and the rest of the row re-balances to still add up to 1.">
        <Heatmap />
      </Figure>

      <h2>The causal mask: no peeking at the future</h2>
      <p>
        A chatbot writes one token at a time, left to right. When it is choosing word 8, words 9, 10 and 11 do not exist yet. And during training, when the
        model learns to predict each next word from a whole sentence at once, letting word 8 see word 9 would be cheating: the answer would be sitting
        right there. So generating models use a <strong>causal mask</strong>: before the softmax, every score where the key comes <em>after</em> the query is set to{" "}
        <Tex>{"-\\infty"}</Tex>. Since <Tex>{"e^{-\\infty} = 0"}</Tex>, those cells get exactly zero weight.
      </p>
      <Figure title="Old rows never change" caption="Step through a sentence being generated. Each new token adds one row and one key/value pair. Notice that rows already on screen never change.">
        <Generation />
      </Figure>
      <p>
        That last observation is the most important one in this chapter for inference. Because earlier tokens never look forward, their keys and values never
        change as the text grows. So there is no need to recompute them for every new token: store them once and reuse them. That store is the
        <strong> KV cache</strong>, which you met briefly in <em>Anatomy of a request</em>, and it gets a full chapter of its own in the next lesson. Each new token only
        has to compute one new query, one new key and one new value, then compare its query with every stored key.
      </p>

      <h2>Shapes and cost</h2>
      <p>
        Now count the work, as in <em>Counting FLOPs and bytes</em>. Take <Tex>{"n"}</Tex> tokens, each a vector of <Tex>{"d"}</Tex> numbers. For now treat all of
        attention as one big head with <Tex>{"d_k = d"}</Tex>; the next chapter splits it into many heads, which keeps the totals the same.
      </p>
      <ul>
        <li><strong>Projections.</strong> <Tex>{"X"}</Tex> (<Tex>{"n \\times d"}</Tex>) times each <Tex>{"d \\times d"}</Tex> weight matrix: <Tex>{"2nd^2"}</Tex> FLOPs each. Q, K, V and one more matrix that tidies up the result (the output projection, explained in the next chapter) make <Tex>{"8nd^2"}</Tex>.</li>
        <li><strong>Scores.</strong> <Tex>{"Q K^\\top"}</Tex>: an <Tex>{"n \\times d"}</Tex> times <Tex>{"d \\times n"}</Tex> matrix product gives the <Tex>{"n \\times n"}</Tex> score table. <Tex>{"2n^2 d"}</Tex> FLOPs.</li>
        <li><strong>Mixing.</strong> <Tex>{"A V"}</Tex>: <Tex>{"n \\times n"}</Tex> times <Tex>{"n \\times d"}</Tex>. Another <Tex>{"2n^2 d"}</Tex> FLOPs.</li>
      </ul>
      <Tex block>{"\\text{FLOPs per layer} \\approx \\underbrace{8\\,n\\,d^2}_{\\text{projections}} + \\underbrace{4\\,n^2 d}_{\\text{attention core}}"}</Tex>
      <p>
        The projections grow in step with <Tex>{"n"}</Tex>; the core grows with <Tex>{"n^2"}</Tex>. They are equal when <Tex>{"n = 2d"}</Tex>: about 8,000 tokens
        for a 4,096-wide model. Below that, the weight matrices dominate. Above it, the square takes over fast.
      </p>
      <Figure title="Twice the words, four times the scores" caption="Slide the number of tokens. Doubling n doubles the blue bar but quadruples the red one. The third tile is the size of the full score table if it were written to memory.">
        <CostCalc />
      </Figure>
      <p>
        The score table is the other problem. At 32K tokens a single Llama 3 8B layer would hold <Tex>{"32{,}768^2 \\times 32"}</Tex> heads × 2 bytes ≈ 69 GB of scores,
        more than most GPUs have in total. Real kernels never store it; a method called <em>FlashAttention</em> (in Part C) computes it in small tiles that live only in
        on-chip memory. And when generating one token at a time, the core shrinks to <Tex>{"4nd"}</Tex> FLOPs per layer (one query row against <Tex>{"n"}</Tex> stored keys),
        but it must read all <Tex>{"n"}</Tex> stored keys and values from memory to do it. That trade sets up the memory-bound story of decoding.
      </p>
      <Callout>
        Self-attention lets every token build a new vector as a weighted blend of the others. Weights come from query–key dot products, scaled by{" "}
        <Tex>{"\\sqrt{d}"}</Tex> and softmaxed per row. Its cost has a part linear in sequence length (projections, <Tex>{"8nd^2"}</Tex>) and a part that grows with the
        square (<Tex>{"4n^2d"}</Tex>).
      </Callout>
      <Callout kind="warn" title="Simplifications here">
        Real models split attention into many heads (next chapter), tell attention where each word sits (the chapter after that), often share keys and values
        between heads (called GQA, which makes the K and V projections smaller than <Tex>{"d \\times d"}</Tex>), and skip the masked half of the work in optimised kernels.
      </Callout>

      <Quiz
        q="Why are attention scores divided by √d before the softmax?"
        choices={["To make the arithmetic cheaper", "Dot products grow with d, and large scores make softmax put nearly all weight on one key", "To make the scores add up to 1", "To hide future tokens"]}
        answer={1}
        explain="A dot product of d random-ish numbers has a typical size of about √d. Dividing restores a sensible range so softmax stays soft. Adding to 1 is softmax's job; hiding the future is the mask's job."
      />
      <Quiz
        q="A prompt grows from 8K to 16K tokens. Roughly how does the attention core (QKᵀ and AV) cost change?"
        choices={["It stays the same", "It doubles", "It quadruples", "It grows 16×"]}
        answer={2}
        explain="The core costs 4n²d FLOPs: double n and n² grows 4×. The projections (8nd²) only double."
      />
      <Quiz
        q="In a causal attention matrix, which cells are forced to zero?"
        choices={["The diagonal", "Cells where the key's position is after the query's position", "Cells where the key's position is before the query's", "The first column"]}
        answer={1}
        explain="Above the diagonal: a token may look at itself and everything before it, never at anything after. That is also why earlier rows never change and their keys and values can be cached."
      />

      <Recap items={[
        <>Self-attention is where tokens read each other. Each token&apos;s new vector is a weighted blend of the value vectors of the tokens it can see.</>,
        <>Each token makes a <strong>query</strong> (what I want), a <strong>key</strong> (my label) and a <strong>value</strong> (my content) with three learned matrices.</>,
        <>Recipe: scores <Tex>{"QK^\\top"}</Tex> → divide by <Tex>{"\\sqrt{d_k}"}</Tex> → softmax per row → multiply by <Tex>{"V"}</Tex>.</>,
        <>The <strong>causal mask</strong> blocks the future. Earlier rows never change, which is why keys and values can be cached during generation.</>,
        <>Cost per layer ≈ <Tex>{"8nd^2 + 4n^2d"}</Tex> FLOPs. The square term takes over beyond <Tex>{"n \\approx 2d"}</Tex>, and the <Tex>{"n \\times n"}</Tex> score table is too big to store at long lengths.</>,
      ]} />
      <p>Next: <em>Multi-head attention</em>, because one attention lets each word ask only one question, and real models let it ask many at once.</p>
    </>
  );
}
