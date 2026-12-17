"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Slider, Svg, Label, Tex, DataTable, palette } from "@/components/kit";

const N = 12;
const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const COLSCALE = [1, 0.2, 0.9, 0.15, 0.7, 1.1, 0.25, 0.8, 0.3, 1, 0.2, 0.6];
const W: number[][] = Array.from({ length: N }, (_, r) => Array.from({ length: N }, (_, c) => (rnd(r * N + c + 1) * 2 - 1) * COLSCALE[c]));
const totalE = W.flat().reduce((a, w) => a + w * w, 0);

type Mode = "unstructured" | "columns" | "blocks";

function mask(mode: Mode, sp: number): boolean[][] {
  const keep = Array.from({ length: N }, () => Array<boolean>(N).fill(true));
  if (mode === "unstructured") {
    const mags = W.flat().map(Math.abs).sort((a, b) => a - b);
    const k = Math.round(sp * mags.length);
    const th = k > 0 ? mags[k - 1] : -1;
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) keep[r][c] = Math.abs(W[r][c]) > th;
  } else if (mode === "columns") {
    const norms = Array.from({ length: N }, (_, c) => ({ c, e: W.reduce((a, row) => a + row[c] ** 2, 0) })).sort((a, b) => a.e - b.e);
    norms.slice(0, Math.round(sp * N)).forEach(({ c }) => { for (let r = 0; r < N; r++) keep[r][c] = false; });
  } else {
    const B = 4, nb = (N / B) ** 2;
    const blocks = Array.from({ length: nb }, (_, b) => {
      const br = Math.floor(b / 3) * B, bc = (b % 3) * B;
      let e = 0; for (let r = 0; r < B; r++) for (let c = 0; c < B; c++) e += W[br + r][bc + c] ** 2;
      return { br, bc, e };
    }).sort((a, b) => a.e - b.e);
    blocks.slice(0, Math.round(sp * nb)).forEach(({ br, bc }) => { for (let r = 0; r < B; r++) for (let c = 0; c < B; c++) keep[br + r][bc + c] = false; });
  }
  return keep;
}

function Mat({ x, keep }: { x: number; keep?: boolean[][] }) {
  const cell = 24;
  return (
    <g>
      {W.map((row, r) => row.map((w, c) => {
        const kept = keep ? keep[r][c] : true;
        return (
          <motion.rect key={`${r}-${c}`} x={x + c * cell} y={36 + r * cell} width={cell - 2} height={cell - 2} rx={3}
            fill={kept ? palette.blue : palette.sunken} stroke={palette.line} strokeWidth={0.6}
            animate={{ fillOpacity: kept ? 0.15 + Math.min(1, Math.abs(w) / 0.9) * 0.75 : 1 }} transition={{ duration: 0.25 }} />
        );
      }))}
    </g>
  );
}

function PruneDemo() {
  const [mode, setMode] = useState<Mode>("unstructured");
  const [sp, setSp] = useState(0.5);
  const keep = mask(mode, sp);
  const kept = keep.flat().filter(Boolean).length;
  const energy = W.flatMap((row, r) => row.map((w, c) => (keep[r][c] ? w * w : 0))).reduce((a, b) => a + b, 0) / totalE;
  const modes: [Mode, string][] = [["unstructured", "Unstructured (single weights)"], ["columns", "Structured (whole columns)"], ["blocks", "Block (4×4 tiles)"]];
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2 text-sm">
        {modes.map(([m, l]) => <button key={m} onClick={() => setMode(m)} className={`rounded-full border px-3 py-1 ${mode === m ? "border-clay text-ink" : "border-line2 text-soft"}`}>{l}</button>)}
      </div>
      <Svg w={640} h={340} label="A weight matrix before and after pruning with the chosen granularity">
        <Label x={20 + 6 * 24} y={24} size={13} tone="ink" bold>Original (darker = larger |w|)</Label>
        <Label x={340 + 6 * 24} y={24} size={13} tone="ink" bold>After pruning (grey = zeroed)</Label>
        <Mat x={20} />
        <Mat x={340} keep={keep} />
      </Svg>
      <div className="mt-3"><Slider label="Target sparsity" value={sp} min={0} max={0.9} step={0.05} onChange={setSp} format={(v) => `${Math.round(v * 100)}%`} /></div>
      <div className="mt-3 grid grid-cols-3 gap-3 text-center">
        {[["Weights kept", `${kept} / ${N * N}`], ["Weight energy kept (Σw²)", `${(energy * 100).toFixed(0)}%`], ["Hardware-friendly?", mode === "unstructured" ? "No: irregular" : mode === "columns" ? "Yes: smaller dense matrix" : "Yes: skip whole tiles"]].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">{k}</div><div className="font-mono text-sm text-ink">{v}</div></div>
        ))}
      </div>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Trained networks are over-parameterized: many weights contribute almost nothing. <strong>Pruning</strong> sets them to zero (or deletes them) so the model is smaller and, ideally, faster.
        The catch is the word <em>ideally</em>: whether zeros save time depends on <em>which</em> zeros you pick.
      </p>

      <h2>What to remove, and how to choose</h2>
      <p>
        The simplest criterion is <strong>magnitude</strong>: a weight close to zero changes the output little, so remove the smallest ones. Better criteria estimate the effect on the loss or the layer output.
        Wanda, for LLMs, scores each weight by <Tex>{"|W_{ij}| \\cdot \\lVert X_j \\rVert_2"}</Tex>, magnitude times the size of the input it multiplies, echoing the AWQ insight.
        SparseGPT instead uses a GPTQ-style solve to repair the remaining weights after each removal.
      </p>
      <p>
        Pruning is usually followed by fine-tuning to recover accuracy, and often done gradually (prune a little, retrain, repeat) because removing 90% at once is damaging.
      </p>

      <h2>Granularity: freedom versus speed</h2>
      <Figure caption="Same matrix, same sparsity, three granularities. Unstructured pruning keeps the most weight energy because it can pick any weight; coarser patterns must remove some large weights along with small ones.">
        <PruneDemo />
      </Figure>
      <ul>
        <li><strong>Unstructured</strong>: any individual weight. Best accuracy per zero, but the result is an irregular sparse matrix.</li>
        <li><strong>Structured</strong>: whole rows, columns, attention heads, or layers. The result is simply a smaller <em>dense</em> matrix that runs on any hardware with no special support. Accuracy loss at the same parameter count is larger.</li>
        <li><strong>Semi-structured</strong>: a fixed pattern inside small groups, the middle road, covered next chapter.</li>
      </ul>

      <h2>Why unstructured zeros rarely give speedups</h2>
      <p>
        A GPU or CPU is fast on dense, regular blocks. A sparse matrix must store <em>where</em> the surviving values are (indices), and the kernel must gather inputs at irregular positions,
        which wastes memory bandwidth and breaks vectorization. Index overhead eats the savings until sparsity is very high (often 90%+), far beyond what LLMs tolerate.
      </p>
      <DataTable
        head={["Type", "Accuracy at equal sparsity", "Speedup on standard hardware"]}
        rows={[["Unstructured", "Best", "Usually none below ~90% sparsity"], ["Structured", "Worst", "Direct: the matrix is just smaller"], ["Semi-structured (2:4)", "In between", "Up to 2× math on supported GPUs"]]}
      />
      <Callout kind="warn" title="Zeros are not savings">
        A model with 50% zeros stored in a dense tensor is exactly as large and as slow as before. Savings appear only if the format, kernel and hardware all exploit the sparsity.
      </Callout>
    </>
  );
}
