"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Label, MatrixGrid, Tex, Code, palette, fmt,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars, Term, usePlay, type Tone,
} from "@/components/kit";
import { Picture3D } from "@/components/kit/picture3d";

/* ----------------------------------------------------------------------------
 * 1. Dot product = a shopping bill.
 * ------------------------------------------------------------------------- */
const ITEMS: [string, number, number][] = [["Apples", 3, 40], ["Milk", 2, 55], ["Bread", 1, 45], ["Eggs", 12, 7]];
function ShoppingBill() {
  const [run, btn] = usePlay();
  const total = ITEMS.reduce((a, [, q, p]) => a + q * p, 0);
  return (
    <div>
      <Svg w={620} h={250} label="A shopping bill: each quantity times its price, then all added up, is a dot product">
        <Label x={70} y={24} size={12} bold tone="ink">item</Label>
        <Label x={190} y={24} size={12} bold tone="blue">quantity</Label>
        <Label x={300} y={24} size={12} bold tone="plum">price</Label>
        <Label x={430} y={24} size={12} bold tone="clay">quantity × price</Label>
        {ITEMS.map(([n, q, p], i) => {
          const y = 56 + i * 40;
          return (
            <g key={n}>
              <Label x={70} y={y + 5} size={13} tone="ink">{n}</Label>
              <rect x={160} y={y - 14} width={60} height={28} rx={8} fill={palette.card} stroke={palette.blue} strokeWidth={1.5} />
              <text x={190} y={y + 5} textAnchor="middle" fontSize={14} fontWeight={600} fill={palette.ink}>{q}</text>
              <Label x={245} y={y + 5} size={14} tone="ink">×</Label>
              <rect x={270} y={y - 14} width={60} height={28} rx={8} fill={palette.card} stroke={palette.plum} strokeWidth={1.5} />
              <text x={300} y={y + 5} textAnchor="middle" fontSize={14} fontWeight={600} fill={palette.ink}>{p}</text>
              <motion.text key={`${run}-${i}`} x={430} y={y + 5} textAnchor="middle" fontSize={14} fontWeight={600} fontFamily="var(--font-code)" fill={palette.clay}
                initial={{ opacity: run ? 0 : 1 }} animate={{ opacity: 1 }} transition={{ delay: run ? 0.2 + i * 0.5 : 0 }}>
                = {q * p}
              </motion.text>
            </g>
          );
        })}
        <line x1={370} x2={490} y1={212} y2={212} stroke={palette.ink} />
        <motion.text key={`t${run}`} x={430} y={236} textAnchor="middle" fontSize={16} fontWeight={700} fontFamily="var(--font-code)" fill={palette.ink}
          initial={{ opacity: run ? 0 : 1 }} animate={{ opacity: 1 }} transition={{ delay: run ? 2.3 : 0 }}>
          total {total}
        </motion.text>
        <Label x={190} y={236} size={11}>the quantity list is one vector,</Label>
        <Label x={190} y={250 - 2} size={11}>the price list is another</Label>
      </Svg>
      <div className="mt-2 flex justify-center">{btn}</div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Matrix × matrix, cell by cell.
 * ------------------------------------------------------------------------- */
const A = [[1, 2, 0, 1], [0, 1, 3, 1], [2, 0, 1, 0]];
const B = [[1, 0, 2], [0, 1, 1], [1, 1, 0], [2, 0, 1]];
const C = A.map((r) => B[0].map((_, j) => r.reduce((s, a, k) => s + a * B[k][j], 0)));

function MatMulCells() {
  const cells = [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => [i, j] as const));
  const steps = [
    { title: "Two matrices", text: <>A is 3×4 (3 rows, 4 columns). B is 4×3. The inner sizes match (4 and 4), so we can multiply them. The answer C will be 3×3.</> },
    ...cells.map(([i, j]) => ({
      title: `C[${i + 1},${j + 1}] = row ${i + 1} of A · column ${j + 1} of B`,
      text: <>{A[i].map((a, k) => `${a}×${B[k][j]}`).join(" + ")} = <strong>{C[i][j]}</strong>. One dot product: 4 multiply-adds.</>,
    })),
    { title: "Done", text: <>9 output cells × 4 multiply-adds each = 36 MACs. Every output cell is its own little shopping bill, and none of them depends on any other, so they could all be computed at the same time.</> },
  ];
  return (
    <Stepper steps={steps} autoPlayMs={1400} render={(s) => {
      const cur = s >= 1 && s <= 9 ? cells[s - 1] : null;
      const done = (i: number, j: number) => s > i * 3 + j || s === 10;
      return (
        <Svg w={620} h={210} label="Matrix multiply: each output cell is a row of A dotted with a column of B">
          <MatrixGrid x={30} y={50} rows={3} cols={4} cell={32} label="A (3×4)" values={(r, c) => A[r][c]}
            hl={(r) => (cur && r === cur[0] ? "blue" : undefined)} />
          <Label x={178} y={104} size={18} tone="ink">×</Label>
          <MatrixGrid x={200} y={34} rows={4} cols={3} cell={32} label="B (4×3)" values={(r, c) => B[r][c]}
            hl={(_, c) => (cur && c === cur[1] ? "plum" : undefined)} />
          <Label x={316} y={104} size={18} tone="ink">=</Label>
          <MatrixGrid x={338} y={50} rows={3} cols={3} cell={32} label="C (3×3)"
            values={(r, c) => (done(r, c) || (cur && cur[0] === r && cur[1] === c) ? C[r][c] : "")}
            hl={(r, c) => (cur && cur[0] === r && cur[1] === c ? "clay" : done(r, c) ? "sage" : undefined)} />
          {cur && (
            <g>
              {A[cur[0]].map((a, k) => (
                <motion.text key={`${s}-${k}`} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: k * 0.15 }}
                  x={460} y={62 + k * 22} fontSize={13} fontFamily="var(--font-code)" fill={palette.ink}>{`${a} × ${B[k][cur[1]]} = ${a * B[k][cur[1]]}`}</motion.text>
              ))}
              <motion.text initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }} x={460} y={158} fontSize={13} fontWeight={700}
                fontFamily="var(--font-code)" fill={palette.clay}>{`sum = ${C[cur[0]][cur[1]]}`}</motion.text>
            </g>
          )}
          <Label x={310} y={200} size={12}>blue row · purple column → one red cell</Label>
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 3. The cube of work: M × N × K little MACs.
 * ------------------------------------------------------------------------- */
function WorkCube() {
  const [m, setM] = useState(4);
  const [n, setN] = useState(6);
  const [k, setK] = useState(5);
  const u = 18, dx = 0.6 * u, dy = 0.36 * u; // isometric step for the K axis
  const ox = Math.round(280 - (n * u + k * dx) / 2), oy = Math.round(30 + k * dy);
  const r1 = (v: number) => Math.round(v * 10) / 10;
  const quad = (pts: [number, number][]) => "M " + pts.map(([x, y]) => `${r1(x)} ${r1(y)}`).join(" L ") + " Z";
  const faces: { d: string; tone: Tone; o: number; key: string }[] = [];
  for (let kk = 0; kk < k; kk++) for (let j = 0; j < n; j++) {
    const x = ox + j * u + kk * dx, y = oy - kk * dy;
    faces.push({ key: `t${kk}-${j}`, tone: "ochre", o: 0.2, d: quad([[x, y], [x + dx, y - dy], [x + dx + u, y - dy], [x + u, y]]) });
  }
  for (let kk = 0; kk < k; kk++) for (let i = 0; i < m; i++) {
    const x = ox + n * u + kk * dx, y = oy + i * u - kk * dy;
    faces.push({ key: `r${kk}-${i}`, tone: "plum", o: 0.25, d: quad([[x, y], [x + dx, y - dy], [x + dx, y - dy + u], [x, y + u]]) });
  }
  return (
    <div>
      <Svg w={600} h={285} label="A box made of M by N by K little cubes; each cube is one multiply-add">
        {faces.map((f) => <path key={f.key} d={f.d} fill={palette[f.tone]} fillOpacity={f.o} stroke={palette[f.tone]} strokeWidth={0.8} />)}
        {Array.from({ length: m }).flatMap((_, i) => Array.from({ length: n }).map((__, j) => (
          <rect key={`f${i}-${j}`} x={ox + j * u} y={oy + i * u} width={u} height={u} fill={palette.clay} fillOpacity={0.28} stroke={palette.clay} strokeWidth={0.8} />
        )))}
        <Label x={r1(ox - 10)} y={r1(oy + (m * u) / 2 + 4)} anchor="end" size={12} tone="blue" bold>M = {m} rows</Label>
        <Label x={r1(ox + (n * u) / 2)} y={r1(oy + m * u + 18)} size={12} tone="plum" bold>N = {n} columns</Label>
        <Label x={r1(ox + n * u + k * dx + 10)} y={r1(oy + (m * u) / 2 - (k * dy) / 2 + 4)} anchor="start" size={12} tone="ochre" bold>K = {k} deep</Label>
        <Label x={300} y={278} size={11}>front face = the output C (M × N). Depth = the K multiply-adds behind each output cell.</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="M (rows of A)" value={m} min={1} max={8} onChange={setM} />
        <Slider label="N (columns of B)" value={n} min={1} max={10} onChange={setN} />
        <Slider label="K (shared size)" value={k} min={1} max={10} onChange={setK} />
      </div>
      <Stats items={[["Little cubes = MACs", String(m * n * k)], ["FLOPs (2 per MAC)", String(2 * m * n * k)], ["Numbers in A + B", String(m * k + k * n)]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Reuse: click any input number and see every output it touches.
 * ------------------------------------------------------------------------- */
function ReuseExplorer() {
  const [sel, setSel] = useState<{ m: "A" | "B"; r: number; c: number }>({ m: "A", r: 1, c: 2 });
  const M = 4, K = 4, N = 5, cell = 28;
  const hitC = (r: number, c: number) => (sel.m === "A" ? r === sel.r : c === sel.c);
  const click = (m: "A" | "B", rows: number, cols: number, x0: number, y0: number) =>
    Array.from({ length: rows }).flatMap((_, r) => Array.from({ length: cols }).map((__, c) => (
      <rect key={`${m}${r}${c}`} x={x0 + c * cell} y={y0 + r * cell} width={cell - 2} height={cell - 2} fill="transparent" style={{ cursor: "pointer" }}
        onClick={() => setSel({ m, r, c })} />
    )));
  const uses = sel.m === "A" ? N : M;
  return (
    <div>
      <Svg w={600} h={200} label="Click a number in A or B to see every output cell that uses it">
        <MatrixGrid x={30} y={50} rows={M} cols={K} cell={cell} label={`A (${M}×${K})`}
          hl={(r, c) => (sel.m === "A" && sel.r === r && sel.c === c ? "blue" : undefined)} />
        <MatrixGrid x={200} y={50} rows={K} cols={N} cell={cell} label={`B (${K}×${N})`}
          hl={(r, c) => (sel.m === "B" && sel.r === r && sel.c === c ? "plum" : undefined)} />
        <MatrixGrid x={400} y={50} rows={M} cols={N} cell={cell} label={`C (${M}×${N})`}
          hl={(r, c) => (hitC(r, c) ? "clay" : undefined)} />
        {click("A", M, K, 30, 50)}
        {click("B", K, N, 200, 50)}
        <Label x={300} y={186} size={12} tone="ink" bold>
          {`This one number is used ${uses} times: once for each output cell in its ${sel.m === "A" ? "row" : "column"}.`}
        </Label>
      </Svg>
      <p className="mt-1 text-center text-xs text-muted">Click any cell of A or B.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Batching: four requests one-by-one vs stacked into a matrix.
 * ------------------------------------------------------------------------- */
function Batching() {
  const [mode, setMode] = useState<"one" | "batch">("one");
  const [req, setReq] = useState(4);
  const [run, btn] = usePlay();
  const reads = mode === "one" ? req : 1;
  const tones: Tone[] = ["blue", "sage", "ochre", "teal", "plum", "clay", "blue", "sage"];
  return (
    <div>
      <Choice value={mode} onChange={setMode} options={[{ value: "one", label: "One request at a time" }, { value: "batch", label: "Batched together" }]} />
      <Svg w={620} h={230} label="Several request vectors either each read the weights separately, or are stacked into a matrix that reads the weights once">
        <rect x={20} y={40} width={150} height={150} rx={10} fill={palette.sunken} stroke={palette.ochre} strokeWidth={1.5} />
        <Label x={95} y={110} size={13} tone="ink" bold>weights W</Label>
        <Label x={95} y={128} size={11}>in memory (big)</Label>
        <Label x={95} y={30} size={11}>memory</Label>
        <rect x={400} y={40} width={200} height={150} rx={10} fill={palette.card} stroke={palette.clay} strokeWidth={1.5} />
        <Label x={500} y={30} size={11}>compute units</Label>
        {Array.from({ length: req }).map((_, i) => {
          const y = 52 + i * (126 / req);
          const h = Math.max(8, 126 / req - 4);
          return (
            <g key={i}>
              <rect x={420} y={y} width={60} height={h} rx={4} fill={palette[tones[i]]} fillOpacity={0.5} />
              <Label x={500} y={y + h / 2 + 4} anchor="start" size={11}>{`request ${i + 1}`}</Label>
            </g>
          );
        })}
        {mode === "batch" && <rect x={414} y={46} width={72} height={138} rx={6} fill="none" stroke={palette.ink} strokeWidth={1.5} strokeDasharray="4 3" />}
        {mode === "batch" && <Label x={450} y={200} size={11} tone="ink" bold>one matrix</Label>}
        {Array.from({ length: reads }).map((_, i) => (
          <motion.rect key={`${run}-${mode}-${req}-${i}`} width={36} height={22} rx={5} fill={palette.ochre} fillOpacity={0.8}
            initial={{ x: 170, y: 104, opacity: 0 }}
            animate={run ? { x: [170, 380], opacity: [0, 1, 1, 0] } : { opacity: 0 }}
            transition={{ duration: 0.8, delay: i * 0.85, ease: "easeInOut" }} y={104} />
        ))}
        <Label x={285} y={96} size={11}>copy of W</Label>
        <Label x={260} y={220} size={12} tone="ink" bold>
          {mode === "one" ? `${req} requests → weights read ${req} times` : `${req} requests stacked as a ${req}-row matrix → weights read once`}
        </Label>
      </Svg>
      <div className="mt-2 flex items-center gap-4">
        {btn}
        <div className="flex-1"><Slider label="Requests" value={req} min={1} max={8} onChange={setReq} /></div>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Tiling: compute C block by block using a small on-chip buffer.
 * ------------------------------------------------------------------------- */
function Tiling() {
  const tiles = [[0, 0], [0, 1], [1, 0], [1, 1]] as const;
  const steps = [
    { title: "The problem", text: <>A, B and C are big and live in slow main memory. Near the compute units there is a small, very fast <strong>buffer</strong> (cache, shared memory, SRAM) that can hold only a few blocks at a time.</> },
    ...tiles.map(([ti, tj], idx) => ({
      title: `Tile ${idx + 1}: C block (${ti + 1},${tj + 1})`,
      text: <>Load the <strong>blue strip</strong> of A (rows {ti * 2 + 1}–{ti * 2 + 2}) and the <strong>purple strip</strong> of B (columns {tj * 2 + 1}–{tj * 2 + 2}) into the buffer. Every number loaded is now used 2 times from fast memory instead of being fetched twice from slow memory. Write the finished 2×2 block of C back.</>,
    })),
    { title: "Bigger tiles, less traffic", text: <>With tile size <Tex>{"T"}</Tex>, each number fetched is reused about <Tex>{"T"}</Tex> times. Traffic to slow memory drops by roughly a factor of <Tex>{"T"}</Tex>. The tile size is limited by how big the fast buffer is.</> },
  ];
  return (
    <Stepper steps={steps} render={(s) => {
      const cur = s >= 1 && s <= 4 ? tiles[s - 1] : null;
      const doneTile = (r: number, c: number) => {
        const k = Math.floor(r / 2) * 2 + Math.floor(c / 2);
        return s > k + 1 || s === 5;
      };
      return (
        <Svg w={620} h={230} label="Tiled matrix multiply: strips of A and B are loaded into a small fast buffer to compute one block of C">
          <rect x={10} y={20} width={420} height={150} rx={12} fill="none" stroke={palette.line} strokeDasharray="4 4" />
          <Label x={20} y={36} anchor="start" size={11}>slow main memory</Label>
          <MatrixGrid x={30} y={62} rows={4} cols={4} cell={24} label="A"
            hl={(r) => (cur && Math.floor(r / 2) === cur[0] ? "blue" : undefined)} />
          <MatrixGrid x={160} y={62} rows={4} cols={4} cell={24} label="B"
            hl={(_, c) => (cur && Math.floor(c / 2) === cur[1] ? "plum" : undefined)} />
          <MatrixGrid x={290} y={62} rows={4} cols={4} cell={24} label="C"
            hl={(r, c) => (cur && Math.floor(r / 2) === cur[0] && Math.floor(c / 2) === cur[1] ? "clay" : doneTile(r, c) ? "sage" : undefined)} />
          <rect x={460} y={40} width={150} height={120} rx={12} fill={palette.card} stroke={palette.teal} strokeWidth={2} />
          <Label x={535} y={32} size={11} tone="teal" bold>small fast buffer</Label>
          {cur && (
            <motion.g key={s} initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.5 }}>
              <MatrixGrid x={475} y={66} rows={2} cols={4} cell={14} hl={() => "blue"} />
              <MatrixGrid x={545} y={52} rows={4} cols={2} cell={14} hl={() => "plum"} />
              <MatrixGrid x={545} y={120} rows={2} cols={2} cell={14} hl={() => "clay"} />
            </motion.g>
          )}
          <Label x={310} y={196} size={12} tone="ink">{cur ? "compute this C block entirely from the fast buffer" : s === 0 ? "C is computed one block at a time" : "every block done; each loaded number was reused"}</Label>
        </Svg>
      );
    }} />
  );
}

function TileTraffic() {
  const [n, setN] = useState(4096);
  const [t, setT] = useState(64);
  const flops = 2 * n * n * n;
  const naive = 2 * n * n * n * 2; // every MAC fetches one A and one B value (FP16)
  const tiled = (2 * n * n * n / t) * 2 + n * n * 2;
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Matrix size n (n×n)" value={Math.log2(n)} min={7} max={14} onChange={(v) => setN(2 ** v)} format={() => String(n)} />
        <Slider label="Tile size T" value={Math.log2(t)} min={0} max={8} onChange={(v) => setT(2 ** v)} format={() => String(t)} />
      </div>
      <div className="mt-4">
        <Bars log format={(v) => fmt(v, "B")} items={[
          { label: "No reuse: fetch both inputs for every MAC", value: naive, tone: "clay" },
          { label: `Tiled with T = ${t}`, value: tiled, tone: "sage" },
          { label: "Ideal: read A and B once, write C once", value: 3 * n * n * 2, tone: "blue" },
        ]} />
      </div>
      <Stats items={[["FLOPs", fmt(flops)], ["FLOP per byte (tiled)", (flops / tiled).toFixed(1)], ["Traffic saved", `${(naive / tiled).toFixed(0)}×`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 7. Arithmetic intensity: dot product vs mat-vec vs mat-mat.
 * ------------------------------------------------------------------------- */
function IntensityCompare() {
  const [n, setN] = useState(4096);
  const b = 2; // FP16 bytes
  const dot = (2 * n) / (2 * n * b);
  const mv = (2 * n * n) / ((n * n + 2 * n) * b);
  const mm = (2 * n * n * n) / (3 * n * n * b);
  return (
    <div>
      <Slider label="Size n" value={Math.log2(n)} min={6} max={14} onChange={(v) => setN(2 ** v)} format={() => String(n)} />
      <div className="mt-4">
        <Bars log format={(v) => `${v < 10 ? v.toFixed(2) : v.toFixed(0)} FLOP/byte`} items={[
          { label: `Dot product (two length-${n} vectors)`, value: dot, tone: "blue" },
          { label: `Matrix × vector (${n}×${n} by ${n})`, value: mv, tone: "ochre" },
          { label: `Matrix × matrix (${n}×${n} by ${n}×${n})`, value: mm, tone: "clay" },
        ]} />
      </div>
      <p className="mt-2 text-xs text-muted">FP16 (2 bytes per number); each input read once and the output written once, the best case.</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        You have seen what the machine is good at: many independent sums, each fetched number used many times. Now we look at the one operation that gives it exactly that. A layer of neurons is computed by multiplying a weight matrix by an input vector. Zoom out to a
        whole model, a whole batch of users, or a whole image, and that becomes <strong>a matrix multiplied by a matrix</strong>, often shortened to <strong>matmul</strong>. For a
        modern language model, well over 90% of the arithmetic is matrix multiplication. If you understand this one operation deeply,
        including how its numbers are reused, you understand why AI chips look the way they do.
      </p>

      <h2>The smallest piece: a dot product</h2>
      <p>
        You met the dot product briefly with integers. Now let&apos;s look at it properly, because you have been doing them for years. At the shop you buy 3 apples, 2 bottles of milk,
        1 loaf and 12 eggs. Each item has a price. The bill is: each quantity times its price, all added together.
      </p>
      <Figure title="A shopping bill is a dot product" caption="Press Play. Multiply pair by pair, then add everything: that is a dot product.">
        <ShoppingBill />
      </Figure>
      <p>
        Two lists of the same length, multiply matching pairs, add up the results. For two lists of length <Tex>{"K"}</Tex>, that is
        <Tex>{"K"}</Tex> multiplies and <Tex>{"K"}</Tex> adds, or <Tex>{"K"}</Tex> <strong>multiply-accumulates (MACs)</strong>. A
        neuron is a dot product between its weights and its inputs.
      </p>
      <Tex block>{"a \\cdot b = a_1 b_1 + a_2 b_2 + \\dots + a_K b_K = \\sum_{k=1}^{K} a_k b_k"}</Tex>

      <h2>From dot products to a matrix multiply</h2>
      <p>
        A <strong>matrix</strong> is a grid of numbers with rows and columns. To multiply matrix <Tex>{"A"}</Tex> (size
        <Tex>{"M \\times K"}</Tex>) by matrix <Tex>{"B"}</Tex> (size <Tex>{"K \\times N"}</Tex>), you compute an answer
        <Tex>{"C"}</Tex> of size <Tex>{"M \\times N"}</Tex>, where every cell is one dot product:
      </p>
      <Tex block>{"C[i, j] = \\text{row } i \\text{ of } A \\;\\cdot\\; \\text{column } j \\text{ of } B = \\sum_{k=1}^{K} A[i,k]\\, B[k,j]"}</Tex>
      <p>
        The shared size <Tex>{"K"}</Tex> must match: each row of <Tex>{"A"}</Tex> has <Tex>{"K"}</Tex> numbers, and each column of
        <Tex>{"B"}</Tex> has <Tex>{"K"}</Tex> numbers, so they can be paired up.
      </p>
      <Figure title="Each answer is one row times one column" caption="Step through all nine cells (or press Play). Each output cell is one row of A dotted with one column of B.">
        <MatMulCells />
      </Figure>
      <Analogy>
        <p>
          Imagine a shop with 3 customers (rows of A) and 3 different price lists from 3 different shops (columns of B). Each customer
          has a shopping list of the same 4 items. A matrix multiply computes every customer&apos;s bill at every shop: 3 × 3 = 9 bills, each
          one a dot product of length 4.
        </p>
      </Analogy>
      <p>
        Where does this show up in a model? Take a layer with weight matrix <Tex>{"W"}</Tex> of size <Tex>{"K \\times N"}</Tex>
        (<Tex>{"K"}</Tex> inputs, <Tex>{"N"}</Tex> neurons). If <Tex>{"M"}</Tex> different inputs arrive at once (several
        users, or several words of one sentence), stack them as rows of a matrix <Tex>{"X"}</Tex> of size <Tex>{"M \\times K"}</Tex>.
        Then the whole layer, for all of them at once, is <Tex>{"Y = XW"}</Tex>.
      </p>

      <h2>The triple loop, and how much work it is</h2>
      <p>Written as a program, a matrix multiply is three nested loops. This is the most important loop nest in computing:</p>
      <Code title="matmul, the plain way">{`
for i in range(M):          # each row of A  (each output row)
    for j in range(N):      # each column of B (each output column)
        acc = 0
        for k in range(K):  # walk along the shared dimension
            acc += A[i][k] * B[k][j]     # one MAC
        C[i][j] = acc
`}</Code>
      <p>
        The innermost line runs <Tex>{"M \\times N \\times K"}</Tex> times. For the 3 × 3 answer above, with lists of length 4, that is 3 × 3 × 4 = 36 times. Each run is one multiply and one add, which counts as two
        <Term tip="Floating-point operations. One multiply is 1 FLOP, one add is 1 FLOP, so one MAC = 2 FLOPs.">FLOPs</Term>. So:
      </p>
      <Tex block>{"\\text{MACs} = M\\,N\\,K \\qquad\\qquad \\text{FLOPs} = 2\\,M\\,N\\,K"}</Tex>
      <p>
        A good way to picture this is as a <strong>box of little cubes</strong>. The front face is the output <Tex>{"C"}</Tex>, with
        <Tex>{"M \\times N"}</Tex> cells. Behind each output cell is a row of <Tex>{"K"}</Tex> cubes, one per multiply-add.
      </p>
      <Figure title="The work is a box you can fill" caption="The work of a matrix multiply is a box of M × N × K MACs. Drag the sliders and watch the volume grow.">
        <WorkCube />
      </Figure>
      <p>
        Here is that box with a side of 5, so 5 × 5 × 5 = 125 multiply-adds. Turn it to see how the three matrices sit on its sides:
      </p>
      <Picture3D scene="matcube" title="Every small block is one multiply" caption="Drag the cube to turn it. Follow the bright line from its row in A and its column in B to its square in C." />
      <Picture>
        <p>
          A matmul is a <strong>box of work</strong>. The work is the box&apos;s volume (<Tex>{"MNK"}</Tex>), but the data you need are only
          its faces: <Tex>{"A"}</Tex> (<Tex>{"M \\times K"}</Tex>), <Tex>{"B"}</Tex> (<Tex>{"K \\times N"}</Tex>) and <Tex>{"C"}</Tex>
          (<Tex>{"M \\times N"}</Tex>). Make the box bigger in every direction and the volume grows much faster than the faces. That is why matrix multiplication is such good work for hardware.
        </p>
      </Picture>
      <p>
        A real example: one of the weight matrices in Llama 3 8B, a real language model, is 4,096 × 14,336. For one token (<Tex>{"M = 1"}</Tex>), it takes
        about 58.7 million MACs. For a 2,000-token prompt processed in one go (<Tex>{"M = 2000"}</Tex>), it is over 117 billion MACs,
        for that single matrix in a single layer.
      </p>

      <h2>Reuse: every number is used many times</h2>
      <p>
        Here is the property that makes matmul special. Look at one number in <Tex>{"A"}</Tex>, say <Tex>{"A[i,k]"}</Tex>. It is needed
        for every output cell in row <Tex>{"i"}</Tex> of <Tex>{"C"}</Tex>: that is <Tex>{"N"}</Tex> different dot products. Likewise each
        number in <Tex>{"B"}</Tex> is needed by all <Tex>{"M"}</Tex> rows.
      </p>
      <Figure title="Every input is used again and again" caption="Click a number in A or B. The red cells of C all need it.">
        <ReuseExplorer />
      </Figure>
      <p>
        Remember that fetching a number from main memory costs far more time and energy than a multiply. If a
        number is fetched once and then used <Tex>{"N"}</Tex> times from a nearby fast memory, the fetch cost is shared across
        <Tex>{"N"}</Tex> useful operations. This ratio, useful operations per byte fetched, is called <strong>arithmetic intensity</strong>.
        The last lesson of this part turns it into a precise tool. For now, remember: <strong>more reuse, less waiting for memory</strong>.
      </p>

      <h2>Batching: turning vectors into a matrix</h2>
      <p>
        When a chatbot generates text for a single user, each layer sees just one input vector: <Tex>{"M = 1"}</Tex>. That is a
        matrix-<em>vector</em> multiply, and it has almost no reuse. Every weight is fetched from memory and used for exactly one MAC.
      </p>
      <p>
        Now suppose 4 users are being served at the same moment. Each needs the <em>same</em> weights. Instead of four separate
        matrix-vector multiplies (reading the weights four times), stack the four input vectors into a 4-row matrix and do one
        matrix-matrix multiply. The weights are read <strong>once</strong> and each is used 4 times.
      </p>
      <Figure title="A batch reads the weights once" caption="Press Play in each mode. Same answers, same arithmetic, but very different memory traffic.">
        <Batching />
      </Figure>
      <Callout>
        Batching is the single most important trick in inference serving: it turns many cheap-to-compute but memory-heavy
        matrix-vector multiplies into one matrix-matrix multiply that reuses every weight it reads.
      </Callout>

      <h2>Tiling: how real hardware does it</h2>
      <p>
        Reuse only helps if the reused numbers stay close to the compute units. A big matrix does not fit in the small, fast memory next
        to them. The fix is the <strong>tiling</strong> we met with caches: cut the matrices into <strong>tiles</strong> (blocks), load a few tiles into fast memory, do all the work
        those tiles allow, and only then move on.
      </p>
      <Figure title="Four small tiles make one big answer" caption="Step through a 4×4 matmul done as four 2×2 output tiles.">
        <Tiling />
      </Figure>
      <Analogy>
        <p>
          Cooking a big meal from a pantry at the end of the hall: you would not walk to the pantry for every single pinch of salt. You
          bring a tray of ingredients to the counter (the fast buffer), cook everything those ingredients allow, then fetch the next tray.
          A bigger counter means fewer trips.
        </p>
      </Analogy>
      <p>
        Every high-performance matmul library (cuBLAS on NVIDIA GPUs, oneDNN on Intel CPUs, and many others) is built around tiling,
        often with several levels: tiles for the cache, smaller tiles for registers. Try how much tiling saves:
      </p>
      <Figure title="Bigger tiles, less traffic" caption="Bytes moved to and from main memory for an n×n matmul in FP16. Bigger tiles approach the ideal of reading each matrix once.">
        <TileTraffic />
      </Figure>

      <h2>Why hardware loves matrix multiplication</h2>
      <p>Put the pieces together and matrix multiplication has three properties that hardware designers dream of:</p>
      <ol>
        <li><strong>Huge amounts of independent work.</strong> All <Tex>{"M \\times N"}</Tex> output cells can be computed at the same time. Perfect for thousands of parallel units.</li>
        <li><strong>Massive reuse.</strong> Work grows like <Tex>{"n^3"}</Tex> while data grows like <Tex>{"n^2"}</Tex>, so with tiling, compute units can be kept busy without drowning the memory.</li>
        <li><strong>A completely regular pattern.</strong> No surprises, no branches: the same multiply-add, in the same order, over and over. So it can be built directly into silicon.</li>
      </ol>
      <Figure title="Only matrix times matrix keeps improving" caption="Best-case arithmetic intensity, log scale. Only the matrix-matrix product grows with size.">
        <IntensityCompare />
      </Figure>
      <p>
        That is why modern chips contain dedicated matrix engines: <strong>Tensor Cores</strong> on NVIDIA GPUs, the <strong> MXU</strong> on Google&apos;s TPUs, <strong>AMX</strong> on recent Intel CPUs, and the neural engines in phones. Each one performs a small matrix multiply (for example a block of 16×16 or 128×128 MACs) as a single hardware operation,
        instead of one multiply-add at a time. Parts C and F open them up.
      </p>

      <Quiz
        q="How many FLOPs does multiplying a 2,000 × 4,096 matrix by a 4,096 × 4,096 matrix take?"
        choices={["About 16.8 million", "About 33.6 billion", "About 67 billion", "About 8 million"]}
        answer={2}
        explain="M·N·K = 2,000 × 4,096 × 4,096 ≈ 33.6 billion MACs, and each MAC is 2 FLOPs: about 67 billion FLOPs."
      />
      <Quiz
        q="A single user's decode step multiplies one vector by a weight matrix. Why is this hard on hardware?"
        choices={[
          "It needs more FLOPs than a matrix-matrix multiply",
          "Each weight is fetched from memory and used for only one MAC, so the compute units wait for memory",
          "Vectors cannot be stored in FP16",
          "The output has the wrong shape",
        ]}
        answer={1}
        explain="With M = 1 there is no reuse of the weights. Batching several users (M > 1) lets each fetched weight do M MACs."
      />

      <Recap items={[
        <>A dot product multiplies two lists pair by pair and adds up: K MACs. A neuron is a dot product.</>,
        <>A matrix multiply (M×K by K×N) is M×N dot products: <strong>MNK MACs = 2MNK FLOPs</strong>.</>,
        <>Picture it as a box: work is the volume, data are the faces. Bigger boxes mean far more work per byte.</>,
        <>Every input number is reused many times. Batching (stacking vectors into a matrix) and tiling (keeping blocks in fast memory) turn that reuse into less memory traffic.</>,
        <>Matmul is parallel, reusable and regular, which is why every AI chip has a dedicated matrix engine.</>,
      ]} />
      <p>Next: <em>Models as computational graphs</em>, because a model is many matrix multiplies with other steps in between, and the hardware needs all of them written down as one recipe.</p>
    </>
  );
}
