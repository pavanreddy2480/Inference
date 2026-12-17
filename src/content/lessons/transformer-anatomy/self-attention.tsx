"use client";
import { motion } from "motion/react";
import { useState } from "react";
import { Callout, Figure, Stepper, Svg, Label, Tex, palette, type Tone } from "@/components/kit";

const toks = ["The", "cat", "sat", "down"];
const X = [[1, 0, 1, 0], [0, 1, 0, 1], [1, 1, 0, 0], [0, 0, 1, 1]];
const Wq = [[1, 0], [0, 1], [1, 1], [0, -1]];
const Wk = [[1, 0], [1, 1], [0, 1], [1, -1]];
const Wv = [[1, 0], [0, 1], [1, 1], [1, 0]];
const mm = (a: number[][], b: number[][]) => a.map((r) => b[0].map((_, j) => r.reduce((s, v, k) => s + v * b[k][j], 0)));
const tr = (a: number[][]) => a[0].map((_, j) => a.map((r) => r[j]));
const Q = mm(X, Wq), K = mm(X, Wk), V = mm(X, Wv);
const S = mm(Q, tr(K));
const Sm = S.map((r, i) => r.map((v, j) => (j > i ? -Infinity : v / Math.SQRT2)));
const A = Sm.map((r) => { const m = Math.max(...r); const e = r.map((v) => Math.exp(v - m)); const z = e.reduce((a, b) => a + b, 0); return e.map((v) => v / z); });
const O = mm(A, V);

function Mat({ x, y, data, label, dec = 1, hl, tone = "blue", rowLabels, cell = 38 }: {
  x: number; y: number; data: number[][]; label: string; dec?: number; hl?: (r: number, c: number) => boolean; tone?: Tone; rowLabels?: boolean; cell?: number;
}) {
  const mx = Math.max(1, ...data.flat().filter(isFinite).map(Math.abs));
  return (
    <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }}>
      <Label x={x + (data[0].length * cell) / 2} y={y - 10} size={13} tone="ink" bold>{label}</Label>
      {rowLabels && data.map((_, r) => <Label key={r} x={x - 8} y={y + r * cell + cell / 2 + 4} anchor="end" size={12}>{toks[r]}</Label>)}
      {data.map((row, r) => row.map((v, c) => {
        const masked = !isFinite(v);
        return (
          <g key={`${r}-${c}`}>
            <rect x={x + c * cell} y={y + r * cell} width={cell - 3} height={cell - 3} rx={5}
              fill={masked ? palette.sunken : palette[tone]} fillOpacity={masked ? 1 : 0.08 + 0.55 * (Math.abs(v) / mx)}
              stroke={hl?.(r, c) ? palette.clay : palette.line} strokeWidth={hl?.(r, c) ? 2.5 : 0.8} />
            <text x={x + c * cell + (cell - 3) / 2} y={y + r * cell + cell / 2 + 3} textAnchor="middle" fontSize={12} fill={masked ? palette.muted : palette.ink}>
              {masked ? "−∞" : v.toFixed(dec).replace("-0.0", "0.0")}
            </text>
          </g>
        );
      }))}
    </motion.g>
  );
}

const Op = ({ x, y, children }: { x: number; y: number; children: string }) => <Label x={x} y={y} size={18} tone="ink">{children}</Label>;

function AttentionDemo() {
  const [r, setR] = useState(2);
  const row = (rr: number) => rr === r;
  const steps = [
    { title: "Start with token vectors", text: <>Each row of <Tex>{"X"}</Tex> is one token&apos;s embedding. We use 4 tokens and <Tex>{"d_{model}=4"}</Tex>; real models use thousands.</> },
    { title: "Project into Q, K and V", text: <>Three learned matrices give each token a <strong>query</strong> (what I&apos;m looking for), a <strong>key</strong> (what I offer for matching) and a <strong>value</strong> (what I pass on): <Tex>{"Q=XW_Q,\\ K=XW_K,\\ V=XW_V"}</Tex>. Here each has <Tex>{"d_k=2"}</Tex> columns.</> },
    { title: "Score every query against every key", text: <>The dot product of query <em>i</em> with key <em>j</em> measures how relevant token <em>j</em> is to token <em>i</em>. All pairs at once: <Tex>{"S=QK^\\top"}</Tex>, an <Tex>{"n\\times n"}</Tex> matrix. Highlighted: the row for <strong>{toks[r]}</strong>.</> },
    { title: "Scale and apply the causal mask", text: <>Divide by <Tex>{"\\sqrt{d_k}"}</Tex> so scores don&apos;t grow with dimension, then set every entry above the diagonal to −∞: a generating model must not look at future tokens.</> },
    { title: "Softmax each row into weights", text: <>Each row becomes positive weights summing to 1. Row <strong>{toks[r]}</strong> says how much of each visible token to mix in. Masked entries become exactly 0.</> },
    { title: "Mix the values", text: <>Output = weights × values: <Tex>{"O=AV"}</Tex>. Row <strong>{toks[r]}</strong> is a weighted average of the value vectors of tokens it may see. That row then flows on to the next stage of the layer.</> },
  ];
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm text-soft">
        Follow token:
        {toks.map((t, i) => (
          <button key={t} onClick={() => setR(i)} className={`rounded-full border px-3 py-0.5 ${i === r ? "border-clay bg-clay/10 text-ink" : "border-line2 hover:bg-hover"}`}>{t}</button>
        ))}
      </div>
      <Stepper steps={steps} render={(s) => (
        <Svg w={660} h={215} label="Step-by-step self-attention with Q, K, V and the attention matrix">
          {s === 0 && <Mat x={250} y={40} data={X} label="X  (4 tokens × 4 dims)" rowLabels hl={(i) => row(i)} tone="teal" />}
          {s === 1 && <g>
            <Mat x={80} y={40} data={X} label="X" rowLabels hl={(i) => row(i)} tone="teal" />
            <Op x={268} y={118}>→</Op><Label x={268} y={100} size={11}>×W</Label>
            <Mat x={300} y={40} data={Q} label="Q" hl={(i) => row(i)} tone="clay" />
            <Mat x={402} y={40} data={K} label="K" hl={(i) => row(i)} tone="blue" />
            <Mat x={504} y={40} data={V} label="V" hl={(i) => row(i)} tone="plum" />
          </g>}
          {s === 2 && <g>
            <Mat x={90} y={40} data={Q} label="Q" rowLabels hl={(i) => row(i)} tone="clay" />
            <Op x={190} y={118}>×</Op>
            <Mat x={215} y={78} data={tr(K)} label="Kᵀ" tone="blue" hl={(_, c) => c <= r} />
            <Op x={385} y={118}>=</Op>
            <Mat x={420} y={40} data={S} label="S = QKᵀ" hl={(i) => row(i)} tone="ochre" />
          </g>}
          {s === 3 && <g>
            <Mat x={90} y={40} data={S} label="S" rowLabels tone="ochre" hl={(i) => row(i)} />
            <Op x={290} y={118}>→</Op><Label x={290} y={96} size={11}>÷√2, mask</Label>
            <Mat x={340} y={40} data={Sm} label="masked scores" dec={2} hl={(i) => row(i)} tone="ochre" />
          </g>}
          {s === 4 && <g>
            <Mat x={90} y={40} data={Sm} label="masked scores" rowLabels dec={2} tone="ochre" hl={(i) => row(i)} />
            <Op x={290} y={118}>→</Op><Label x={290} y={96} size={11}>softmax</Label>
            <Mat x={340} y={40} data={A} label="A (attention weights)" dec={2} hl={(i) => row(i)} tone="sage" />
          </g>}
          {s === 5 && <g>
            <Mat x={70} y={40} data={A} label="A" rowLabels dec={2} tone="sage" hl={(i) => row(i)} />
            <Op x={250} y={118}>×</Op>
            <Mat x={275} y={40} data={V} label="V" tone="plum" hl={(i) => i <= r} />
            <Op x={375} y={118}>=</Op>
            <Mat x={405} y={40} data={O} label="O = AV" dec={2} hl={(i) => row(i)} tone="teal" />
            <Label x={560} y={96} anchor="start" size={12}>row {toks[r]} =</Label>
            <Label x={560} y={114} anchor="start" size={12}>Σ weight · value</Label>
          </g>}
        </Svg>
      )} />
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Attention lets each token gather information from other tokens. Every other part of a transformer layer works on each token
        independently; attention is the only place where tokens interact. This chapter computes it by hand on a tiny example.
      </p>

      <h2>Queries, keys and values</h2>
      <p>
        Think of a lookup. Each token writes a <strong>query</strong> (a question), and each token also advertises a <strong>key</strong>
        (what it can answer) and carries a <strong>value</strong> (the information itself). A query that matches a key pulls in that
        token&apos;s value. All three are just linear projections of the same input vectors. Pick a token below and step through; its
        row is highlighted in every matrix.
      </p>
      <Figure caption="Self-attention on 4 tokens with d_k = 2. All numbers are computed live from the small matrices in this page's source.">
        <AttentionDemo />
      </Figure>

      <Tex block>{"\\text{Attention}(Q,K,V)=\\operatorname{softmax}\\!\\left(\\frac{QK^\\top}{\\sqrt{d_k}} + \\text{mask}\\right)V"}</Tex>

      <Callout>
        The attention matrix <Tex>{"A"}</Tex> is <Tex>{"n\\times n"}</Tex>. Compute and memory for it grow with the <em>square</em> of the sequence
        length, and during generation every new token&apos;s row needs the keys and values of all earlier tokens. That is the origin of the KV cache.
      </Callout>

      <h2>Many heads, one output</h2>
      <p>
        One set of <Tex>{"Q,K,V"}</Tex> gives each token a single blend of the context. Real models run <Tex>{"h"}</Tex> attention <strong>heads</strong> in
        parallel (e.g. 32), each with its own projections and a small <Tex>{"d_{head}"}</Tex> (commonly 128), so different heads can attend to different things:
        the previous token, a matching bracket, a subject noun. Their outputs are concatenated and mixed by one more matrix <Tex>{"W_O"}</Tex>, restoring
        the original <Tex>{"d_{model}"}</Tex> width. Typically <Tex>{"h\\cdot d_{head}=d_{model}"}</Tex>.
      </p>
      <Callout kind="warn" title="Simplifications here">
        Real models add position information (RoPE rotates <Tex>{"Q"}</Tex> and <Tex>{"K"}</Tex>), use far larger dimensions, and compute in low precision.
        The softmax is also numerically stabilised by subtracting the row maximum, as the code behind this figure does.
      </Callout>
      <p>Next: the rest of the layer that processes each token after attention.</p>
    </>
  );
}
