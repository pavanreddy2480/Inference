"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Code, Figure, Slider, Stepper, Svg, Label, MatrixGrid, Tex, DataTable, fmt, type Tone } from "@/components/kit";

const M = 4, N = 4, K = 4; // in tiles

function Walk() {
  // loop order m, n, k : C tile stays while k advances
  const seq: [number, number, number][] = [];
  for (let m = 0; m < 2; m++) for (let n = 0; n < 2; n++) for (let k = 0; k < 2; k++) seq.push([m, n, k]);
  const steps = seq.map(([m, n, k], i) => ({
    title: `Iteration ${i + 1}: C[${m}][${n}] += A[${m}][${k}] · B[${k}][${n}]`,
    text: k === 1 ? "Second k-step: the C tile is finished and can be written out. The next iteration moves to a new C tile." : i === 0 ? "The tiles live in on-chip buffers; the inner loop multiplies them. Only tile-sized pieces of A, B, C are on chip at once." : "The k loop is innermost, so the C tile stays in the buffer (output stationary) while A and B tiles change.",
  }));
  return (
    <Stepper steps={steps} render={(s) => {
      const [m, n, k] = seq[s];
      const hlA = (r: number, c: number): Tone | undefined => (Math.floor(r / 2) === m && Math.floor(c / 2) === k ? "blue" : undefined);
      const hlB = (r: number, c: number): Tone | undefined => (Math.floor(r / 2) === k && Math.floor(c / 2) === n ? "plum" : undefined);
      const hlC = (r: number, c: number): Tone | undefined => (Math.floor(r / 2) === m && Math.floor(c / 2) === n ? "clay" : undefined);
      return (
        <Svg w={600} h={170} label="Tiled loop nest iterating over tiles of A, B and C">
          <MatrixGrid x={30} y={34} rows={4} cols={4} cell={30} hl={hlA} label="A" />
          <MatrixGrid x={230} y={34} rows={4} cols={4} cell={30} hl={hlB} label="B" />
          <MatrixGrid x={430} y={34} rows={4} cols={4} cell={30} hl={hlC} label="C" />
          <Label x={190} y={100} size={20} tone="ink">×</Label><Label x={390} y={100} size={20} tone="ink">=</Label>
        </Svg>
      );
    }} />
  );
}

function Explorer() {
  const [dim, setDim] = useState(2048);
  const [tm, setTm] = useState(5);
  const [tn, setTn] = useState(5);
  const [tk, setTk] = useState(5);
  const [bufKB, setBufKB] = useState(256);
  const [order, setOrder] = useState<"k" | "m">("k");
  const Tm = Math.min(2 ** tm, dim), Tn = Math.min(2 ** tn, dim), Tk = Math.min(2 ** tk, dim);
  const bytes = 2;
  const foot = (Tm * Tk + Tk * Tn + Tm * Tn) * bytes;
  const fits = foot <= bufKB * 1024;
  const tM = Math.ceil(dim / Tm), tN = Math.ceil(dim / Tn), tK = Math.ceil(dim / Tk);
  // order "k": k innermost, C tile resident. order "m": m innermost, B tile resident, C partial sums spill when tK > 1.
  const traffic = order === "k"
    ? (dim * dim * tN + dim * dim * tM + dim * dim) * bytes
    : (dim * dim * tN + dim * dim + dim * dim * (tK > 1 ? 2 * tK - 1 : 1)) * bytes;
  const macs = dim ** 3;
  return (
    <div>
      <div className="space-y-2">
        <Slider label="GEMM size M=N=K" value={dim} min={256} max={8192} step={256} onChange={setDim} />
        <Slider label="Tile Tm" value={tm} min={2} max={10} onChange={setTm} format={() => String(Tm)} />
        <Slider label="Tile Tn" value={tn} min={2} max={10} onChange={setTn} format={() => String(Tn)} />
        <Slider label="Tile Tk" value={tk} min={2} max={10} onChange={setTk} format={() => String(Tk)} />
        <Slider label="On-chip buffer" value={bufKB} min={32} max={4096} step={32} onChange={setBufKB} format={(v) => `${v} KiB`} />
      </div>
      <div className="mt-3 inline-flex rounded-full border border-line bg-sunken p-1 text-sm">
        {([["k", "k innermost (C resident)"], ["m", "m innermost (B resident)"]] as const).map(([v, l]) => (
          <button key={v} onClick={() => setOrder(v)} className={`rounded-full px-3 py-1 ${order === v ? "bg-[var(--card-strong)] text-ink shadow-sm" : "text-muted"}`}>{l}</button>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
        {[["Tile footprint", fmt(foot, "B")], ["DRAM traffic", fmt(traffic, "B")], ["FLOP per DRAM byte", ((2 * macs) / traffic).toFixed(0)], ["Fits buffer?", fits ? "yes" : "NO"]].map(([a, b]) => (
          <div key={a} className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">{a}</div>
            <div className={`font-mono text-sm ${a === "Fits buffer?" && !fits ? "text-clay" : "text-ink"}`}>{b}</div></div>
        ))}
      </div>
      <div className="mt-3 h-3 overflow-hidden rounded-full bg-sunken"><motion.div className="h-full" style={{ background: fits ? "var(--sage)" : "var(--clay)" }} animate={{ width: `${Math.min(100, (foot / (bufKB * 1024)) * 100)}%` }} /></div>
      <p className="mt-2 text-center text-sm text-muted">Bar: share of the buffer used by one set of A, B, C tiles (FP16). Mappings that do not fit are invalid.</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        A matrix multiply is just three nested loops, yet the same arithmetic can be run in thousands of different orders and
        groupings. Each one is a different <strong>mapping</strong> of the computation onto the hardware, and they differ by large factors in
        speed and energy.
      </p>

      <h2>A loop nest is a program for the chip</h2>
      <Code title="the specification">{`
for m in range(M):
  for n in range(N):
    for k in range(K):
      C[m][n] += A[m][k] * B[k][n]
`}</Code>
      <p>
        The result does not depend on loop order, because addition is (nearly) associative. But what is <em>in the buffer</em> does.
        With <code>k</code> innermost, <code>C[m][n]</code> stays in a register while a row of A and a column of B stream past: no reuse of A or B at all. Swap the
        loops and a row of A is reused across many <code>n</code>, but C entries must be updated repeatedly.
      </p>

      <h2>Tiling splits loops to fit memory</h2>
      <p>
        Real mappings <strong>tile</strong> each loop: <code>m</code> becomes <code>m_outer</code> (over tiles) and <code>m_inner</code> (within a tile), and the tile loops
        are reordered so the inner ones work on chunks that fit in a buffer. Each memory level gets its own tile sizes, and loops can be spatial (spread across PEs) or temporal (sequential).
      </p>
      <Code title="a tiled mapping, k innermost over tiles">{`
for m0 in range(0, M, Tm):          # DRAM level
  for n0 in range(0, N, Tn):
    for k0 in range(0, K, Tk):
      load A[m0:m0+Tm, k0:k0+Tk], B[k0:k0+Tk, n0:n0+Tn]   # DRAM -> buffer
      for m in range(Tm):            # buffer level (could be spatial across PEs)
        for n in range(Tn):
          for k in range(Tk):
            C[m0+m][n0+n] += A[...] * B[...]
    store C[m0:m0+Tm, n0:n0+Tn]
`}</Code>
      <Figure caption="Eight iterations of the tile loops for a 4×4 problem split into 2×2 tiles.">
        <Walk />
      </Figure>

      <h2>What a mapping decides</h2>
      <DataTable
        head={["Choice", "Meaning", "Affects"]}
        rows={[
          ["Tile sizes", "How much of each tensor sits in each memory level", "Reuse versus capacity"],
          ["Loop order", "Which tensor stays resident while others change (the dataflow)", "Which tensor is re-fetched"],
          ["Spatial vs temporal", "Which loops spread over PEs versus run in sequence", "Array utilisation"],
          ["Bypass / multicast", "Which levels a tensor uses or is broadcast through", "Energy and bandwidth"],
        ]}
      />

      <h2>Explore the trade-off</h2>
      <p>
        Traffic in the "k innermost" order falls as the output tiles grow, <Tex>{"\\text{traffic}\\approx MNK\\,(1/T_m+1/T_n)"}</Tex> elements, but only tile sets that fit the buffer are legal. Try
        to hit the best traffic you can with a 256 KiB buffer, then compare the two loop orders.
      </p>
      <Figure caption="Simplified single-level model: A and B are re-read once per tile of the other output dimension. Tk only matters for capacity here; the second order shows C partial sums spilling.">
        <Explorer />
      </Figure>
      <Callout>
        Tile size is bounded by the buffer from above and by utilisation from below. The best mapping usually fills the buffer with output-tile area
        and keeps the reduction tile as small as the pipeline allows.
      </Callout>
      <Callout kind="warn">
        The search space is enormous: factorisations of every loop bound across several memory levels, times permutations. Nobody enumerates it by hand,
        which is why we need fast cost models next.
      </Callout>
    </>
  );
}
