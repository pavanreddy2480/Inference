"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Slider, Stepper, Svg, Label, Arrow, Tex, DataTable, palette } from "@/components/kit";

const N = 3;
const A = [[1, 2, 3], [4, 5, 6], [7, 8, 9]];
const B = [[1, 0, 2], [0, 1, 1], [2, 1, 0]];

/** Output-stationary systolic array: PE(i,j) at cycle t multiplies A[i][k] by B[k][j] with k = t - i - j. */
function accAfter(i: number, j: number, cycles: number) {
  let acc = 0;
  for (let t = 0; t < cycles; t++) {
    const k = t - i - j;
    if (k >= 0 && k < N) acc += A[i][k] * B[k][j];
  }
  return acc;
}

function Array3() {
  const total = 3 * N - 2; // 7 cycles
  const steps = [
    { title: "Before cycle 1", text: "Rows of A queue on the left, columns of B on top, each skewed so that row i starts i cycles late and column j starts j cycles late. Every PE holds a running sum of 0." },
    ...Array.from({ length: total }).map((_, t) => ({
      title: `Cycle ${t + 1} of ${total}`,
      text: t === 0 ? "Only the top-left PE has both operands. It multiplies A[0][0]·B[0][0] and passes A right and B down."
        : t === 2 ? "A diagonal wave of PEs is now active. The centre PE sees its first pair, the other two diagonals are busy."
        : t === total - 1 ? "Only the bottom-right PE is still working. Every PE has now done exactly 3 multiply-accumulates."
        : "Each active PE multiplies the pair it just received, adds to its own sum, then hands both values to its neighbours on the next clock.",
    })),
  ];
  const X0 = 150, Y0 = 62, PX = 140, PY = 74, W = 100, H = 56;
  return (
    <Stepper steps={steps} render={(s) => {
      const cyc = s; // number of cycles completed
      const t = s - 1; // cycle just executed (-1 before start)
      return (
        <Svg w={620} h={300} label="3 by 3 systolic array multiplying two matrices; values flow right and down while each cell accumulates one output">
          {/* streams */}
          {Array.from({ length: N }).map((_, i) => {
            const k = t - i;
            const show = t >= 0 && k >= 0 && k < N;
            return (
              <g key={`a${i}`}>
                <Label x={20} y={Y0 + i * PY + H / 2 + 4} anchor="start" size={12}>A row {i}</Label>
                {s === 0 && <Label x={90} y={Y0 + i * PY + H / 2 + 4} anchor="start" size={11}>{A[i].join(" ")} (skewed)</Label>}
                {show && <Label x={X0 - 18} y={Y0 + i * PY + H / 2 + 5} size={14} tone="clay" bold>{A[i][k]}</Label>}
              </g>
            );
          })}
          {Array.from({ length: N }).map((_, j) => {
            const k = t - j;
            const show = t >= 0 && k >= 0 && k < N;
            return (
              <g key={`b${j}`}>
                <Label x={X0 + j * PX + W / 2} y={16} size={12}>B col {j}</Label>
                {s === 0 && <Label x={X0 + j * PX + W / 2} y={32} size={11}>{B.map((r) => r[j]).join(" ")}</Label>}
                {show && <Label x={X0 + j * PX + W / 2} y={Y0 - 10} size={14} tone="blue" bold>{B[k][j]}</Label>}
              </g>
            );
          })}
          {/* PEs */}
          {A.map((_, i) => A.map((__, j) => {
            const k = t - i - j;
            const active = t >= 0 && k >= 0 && k < N;
            const x = X0 + j * PX, y = Y0 + i * PY;
            const acc = accAfter(i, j, cyc);
            const done = cyc >= i + j + N;
            return (
              <g key={`${i}${j}`}>
                {j < N - 1 && <Arrow x1={x + W + 2} y1={y + H / 2} x2={x + PX - 3} y2={y + H / 2} active={active} tone={active ? "clay" : "muted"} />}
                {i < N - 1 && <Arrow x1={x + W / 2} y1={y + H + 2} x2={x + W / 2} y2={y + PY - 3} active={active} tone={active ? "blue" : "muted"} />}
                <motion.rect x={x} y={y} width={W} height={H} rx={10} stroke={active ? palette.clay : done ? palette.sage : palette.line} strokeWidth={active ? 2.5 : 1.5}
                  animate={{ fill: active ? palette.clay : done ? palette.sage : palette.card, fillOpacity: active ? 0.2 : done ? 0.18 : 1 }} />
                <Label x={x + W / 2} y={y + 21} size={12}>{active ? `${A[i][k]} × ${B[k][j]}` : "idle"}</Label>
                <Label x={x + W / 2} y={y + 43} size={15} tone="ink" bold>Σ = {acc}</Label>
              </g>
            );
          }))}
        </Svg>
      );
    }} />
  );
}

function Utilization() {
  const [n, setN] = useState(128);
  const [k, setK] = useState(512);
  const cycles = k + 2 * (n - 1);
  const util = k / cycles;
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Array size N×N" value={n} min={4} max={256} step={4} onChange={setN} format={(v) => `${v}×${v}`} />
        <Slider label="Reduction length K" value={k} min={16} max={4096} step={16} onChange={setK} />
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3 text-center">
        {[["Latency", `${cycles} cycles`], ["MACs done", `${(n * n * k).toLocaleString("en-US")}`], ["PE utilisation", `${(util * 100).toFixed(0)}%`]].map(([a, b]) => (
          <div key={a} className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">{a}</div><div className="font-mono text-sm text-ink">{b}</div></div>
        ))}
      </div>
      <div className="mt-3 h-3 overflow-hidden rounded-full bg-sunken"><motion.div className="h-full bg-clay" animate={{ width: `${util * 100}%` }} /></div>
      <p className="mt-2 text-center text-sm text-soft">Fill and drain cost <Tex>{"2(N-1)"}</Tex> cycles; long reductions amortise them.</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        A GPU feeds its multipliers by reading operands from registers or shared memory again and again. A
        <strong> systolic array</strong> avoids most of that traffic by wiring multiply-accumulate units (MACs) into a grid so
        data pulses from cell to cell, like blood through a heart (<em>systole</em>). Each value is fetched from memory once and then
        reused by a whole row or column of cells.
      </p>

      <h2>A 3×3 example</h2>
      <p>
        We compute <Tex>{"C = A B"}</Tex> for 3×3 matrices. Cell <Tex>{"(i,j)"}</Tex> is responsible for <Tex>{"C_{ij}=\\sum_k A_{ik}B_{kj}"}</Tex> and
        keeps its running sum in a local register (an <em>output-stationary</em> array). Elements of A enter from the left and move right one
        cell per clock; elements of B enter from the top and move down. Cells talk only to their immediate neighbours.
      </p>
      <p>
        The inputs are <strong>skewed</strong>: row <Tex>{"i"}</Tex> of A starts <Tex>{"i"}</Tex> cycles late and column <Tex>{"j"}</Tex> of B starts
        <Tex>{"j"}</Tex> cycles late. That delay makes <Tex>{"A_{ik}"}</Tex> and <Tex>{"B_{kj}"}</Tex> reach cell <Tex>{"(i,j)"}</Tex> on the same cycle, <Tex>{"t=i+j+k"}</Tex>.
        Step through it:
      </p>
      <Figure caption={<>A = [[1,2,3],[4,5,6],[7,8,9]], B = [[1,0,2],[0,1,1],[2,1,0]]. Orange: operands flowing right. Blue: operands flowing down. Green: finished cell. Final C = [[7,5,4],[16,11,13],[25,17,22]].</>}>
        <Array3 />
      </Figure>

      <Callout>
        Nobody fetches A or B per multiply. Each input element is read from memory once and then used by 3 cells as it travels.
        For an <Tex>{"N\\times N"}</Tex> array, every memory read feeds <Tex>{"N"}</Tex> MACs, and the memory bandwidth needed grows with <Tex>{"N"}</Tex>, not with <Tex>{"N^2"}</Tex>.
      </Callout>

      <h2>Fill, steady state and drain</h2>
      <p>
        The diagonal wave in the animation shows the cost: early cycles leave the bottom-right cells idle (<em>fill</em>), and late cycles
        leave the top-left cells idle (<em>drain</em>). For an <Tex>{"N\\times N"}</Tex> array and reduction length <Tex>{"K"}</Tex> the job takes
        <Tex>{"K+2(N-1)"}</Tex> cycles. Big arrays only pay off when they are fed long reductions, or when new work is streamed in back to back.
      </p>
      <Figure caption="A large array wastes cycles on short reductions. Transformer GEMMs have K in the thousands, so utilisation is high if the array is kept busy.">
        <Utilization />
      </Figure>

      <h2>Which operand stays put?</h2>
      <p>
        The array above keeps outputs in place. Other arrangements keep a weight in each cell and stream activations through, accumulating
        partial sums as they flow. The choice changes which tensor is fetched once and which is re-streamed.
      </p>
      <DataTable
        head={["Variant", "Stays in cell", "Streams through", "Used by"]}
        rows={[
          ["Output stationary", "Partial sum of C", "A and B", "Many research designs"],
          ["Weight stationary", "A weight (B)", "Inputs (A) right, partial sums down", "Google TPU matrix unit"],
        ]}
      />
      <p>
        Weight-stationary arrays suit inference particularly well: load a weight tile once, then stream many tokens through it. The next
        chapter shows how a TPU builds a whole chip around that idea.
      </p>
      <Callout kind="warn">
        The price of simplicity is rigidity. A systolic array does dense matrix products efficiently and little else; element-wise math,
        softmax and irregular sparsity need other hardware next to it.
      </Callout>
    </>
  );
}
