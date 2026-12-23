"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Svg, Label, MatrixGrid, Tex, DataTable, Box, Arrow, palette, fmt, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars, Term, usePlay,
} from "@/components/kit";
import { LineSheetCube } from "@/components/figures/solids";

const S = 2; // FP16 bytes
const RIDGE = 295; // H100 SXM: ~989 TFLOP/s dense BF16 / 3.35 TB/s

/* ----------------------------------------------------------------------------
 * 1. The three levels side by side.
 * ------------------------------------------------------------------------- */
function Levels() {
  const col = (x: number, title: string, name: string, op: string, work: string, data: string, ratio: string, note: string, tone: Tone) => (
    <g key={title}>
      <rect x={x} y={10} width={186} height={206} rx={12} fill={palette.card} stroke={palette[tone]} strokeWidth={1.5} />
      <Label x={x + 93} y={34} size={14} tone="ink" bold>{title}</Label>
      <Label x={x + 93} y={52} size={12} tone={tone} bold>{name}</Label>
      <Label x={x + 93} y={72} size={12}>{op}</Label>
      <Label x={x + 93} y={104} size={12} tone="ink">work: {work}</Label>
      <Label x={x + 93} y={124} size={12} tone="ink">data: {data}</Label>
      <rect x={x + 20} y={140} width={146} height={32} rx={8} fill={palette[tone]} fillOpacity={0.2} />
      <Label x={x + 93} y={161} size={13} tone="ink" bold>{ratio}</Label>
      <Label x={x + 93} y={196} size={11}>{note}</Label>
    </g>
  );
  return (
    <Svg w={600} h={226} label="Work versus data for BLAS levels 1, 2 and 3">
      {col(8, "Level 1", "vector · vector", "dot, y ← αx + y", "~n", "~n", "FLOP/B: constant", "no reuse at all", "clay")}
      {col(207, "Level 2", "matrix · vector (GEMV)", "y ← A x", "~n²", "~n²", "FLOP/B: constant", "matrix used once", "ochre")}
      {col(406, "Level 3", "matrix · matrix (GEMM)", "C ← A B", "~n³", "~n²", "FLOP/B: grows with n", "every number reused n×", "sage")}
    </Svg>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Reuse map: how many times is each loaded number used?
 * ------------------------------------------------------------------------- */
function ReuseMap() {
  const [lvl, setLvl] = useState<1 | 2 | 3>(2);
  const n = 4, cell = 28;
  const t = (u: number): Tone => (u >= 4 ? "sage" : u >= 2 ? "ochre" : "clay");
  const stats = {
    1: { flops: 2 * n, loaded: 2 * n + 1, text: "dot product of two 4-vectors" },
    2: { flops: 2 * n * n, loaded: n * n + n + n, text: "4×4 matrix times a 4-vector" },
    3: { flops: 2 * n * n * n, loaded: 3 * n * n, text: "4×4 matrix times a 4×4 matrix" },
  }[lvl];
  return (
    <div>
      <Choice value={lvl} onChange={setLvl} options={[{ value: 1, label: "Level 1" }, { value: 2, label: "Level 2 (GEMV)" }, { value: 3, label: "Level 3 (GEMM)" }]} />
      <Svg w={600} h={200} label="Operands with the number of times each element is used written in each cell">
        <motion.g key={lvl} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>
          {lvl === 1 && <>
            <MatrixGrid x={60} y={70} rows={1} cols={n} cell={cell} values={() => 1} hl={() => t(1)} label="x" />
            <Label x={190} y={92} size={18} tone="ink">·</Label>
            <MatrixGrid x={210} y={70} rows={1} cols={n} cell={cell} values={() => 1} hl={() => t(1)} label="y" />
            <Label x={340} y={92} size={18} tone="ink">=</Label>
            <MatrixGrid x={360} y={70} rows={1} cols={1} cell={cell} label="1 number" />
          </>}
          {lvl === 2 && <>
            <MatrixGrid x={60} y={40} rows={n} cols={n} cell={cell} values={() => 1} hl={() => t(1)} label="A (weights)" />
            <Label x={190} y={100} size={18} tone="ink">×</Label>
            <MatrixGrid x={210} y={40} rows={n} cols={1} cell={cell} values={() => n} hl={() => t(n)} label="x" />
            <Label x={260} y={100} size={18} tone="ink">=</Label>
            <MatrixGrid x={280} y={40} rows={n} cols={1} cell={cell} label="y" />
          </>}
          {lvl === 3 && <>
            <MatrixGrid x={60} y={40} rows={n} cols={n} cell={cell} values={() => n} hl={() => t(n)} label="A (weights)" />
            <Label x={190} y={100} size={18} tone="ink">×</Label>
            <MatrixGrid x={210} y={40} rows={n} cols={n} cell={cell} values={() => n} hl={() => t(n)} label="B (4 vectors)" />
            <Label x={340} y={100} size={18} tone="ink">=</Label>
            <MatrixGrid x={360} y={40} rows={n} cols={n} cell={cell} label="C" />
          </>}
        </motion.g>
        <Label x={510} y={60} size={12} tone="ink" bold>number in a cell =</Label>
        <Label x={510} y={78} size={12}>times it is used</Label>
        <rect x={470} y={96} width={14} height={14} rx={3} fill={palette.clay} fillOpacity={0.55} /><Label x={490} y={108} anchor="start" size={11}>used once</Label>
        <rect x={470} y={118} width={14} height={14} rx={3} fill={palette.sage} fillOpacity={0.55} /><Label x={490} y={130} anchor="start" size={11}>reused 4×</Label>
        <Label x={300} y={190} size={12}>{stats.text}</Label>
      </Svg>
      <Stats items={[["FLOPs", stats.flops], ["Numbers loaded or stored", stats.loaded], ["FLOPs per number", (stats.flops / stats.loaded).toFixed(2)]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Scaling n: intensity of each level.
 * ------------------------------------------------------------------------- */
function LevelScaling() {
  const [lg, setLg] = useState(10);
  const n = 2 ** lg;
  const l1 = (2 * n) / (S * (2 * n + 1));
  const l2 = (2 * n * n) / (S * (n * n + 2 * n));
  const l3 = (2 * n * n * n) / (S * 3 * n * n);
  return (
    <div>
      <Slider label="Size n" value={lg} min={2} max={14} onChange={setLg} format={() => n.toLocaleString("en-US")} />
      <div className="mt-4">
        <Bars log max={RIDGE * 20} format={(v) => `${v < 10 ? v.toFixed(2) : v.toFixed(0)} FLOP/B`} items={[
          { label: "Level 1: dot product of two n-vectors", value: l1, tone: "clay" },
          { label: "Level 2: n×n matrix × vector", value: l2, tone: "ochre" },
          { label: "Level 3: n×n matrix × n×n matrix", value: l3, tone: "sage" },
          { label: "What an H100 needs to stay busy (ridge point)", value: RIDGE, tone: "plum" },
        ]} />
      </div>
      <p className="mt-2 text-center text-xs text-muted">FP16 (2 bytes per number), ideal traffic. Levels 1 and 2 never move as n grows; level 3 climbs past the ridge.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. GEMV → GEMM: share one weight matrix among N vectors (kept, polished).
 * ------------------------------------------------------------------------- */
const M0 = 4096, K0 = 4096;
const intensity = (n: number) => (2 * M0 * K0 * n) / (S * (M0 * K0 + K0 * n + M0 * n));

function GemvToGemm() {
  const [lg, setLg] = useState(0);
  const n = 2 ** lg;
  const gridN = Math.min(n, 6);
  const ai = intensity(n);
  const W = 600, H = 250, cell = 24;
  const PX = 340, PW = 240, PY = 24, PH = 170;
  const X = (v: number) => PX + (Math.log2(v) / 12) * PW;
  const Y = (v: number) => PY + (1 - (Math.log2(v) + 1) / 12) * PH;
  const pts = Array.from({ length: 13 }, (_, i) => `${i === 0 ? "M" : "L"} ${X(2 ** i).toFixed(1)} ${Y(intensity(2 ** i)).toFixed(1)}`).join(" ");
  return (
    <div>
      <Svg w={W} h={H} label="A weight matrix multiplied by N activation vectors, and the resulting arithmetic intensity curve">
        <MatrixGrid x={20} y={48} rows={6} cols={6} cell={cell} hl={() => "blue"} label="Weights W" />
        <Label x={178} y={48 + 76} size={20} tone="ink">×</Label>
        <MatrixGrid x={196} y={48} rows={6} cols={gridN} cell={cell} hl={() => "sage"} label={n === 1 ? "x (one vector)" : `X (${n} vectors)`} />
        <Label x={92} y={48 + 6 * cell + 20} size={12} tone="ink" bold>each weight is used {n}×</Label>
        <Label x={92} y={48 + 6 * cell + 38} size={12}>{n === 1 ? "read once, used once: GEMV" : n < 16 ? "skinny GEMM" : "full GEMM"}</Label>
        {[1, 4, 16, 64, 256, 1024, 4096].map((v) => (
          <g key={v}>
            <line x1={X(v)} x2={X(v)} y1={PY} y2={PY + PH} stroke={palette.line} strokeOpacity={0.3} />
            <Label x={X(v)} y={PY + PH + 16} size={11}>{v}</Label>
          </g>
        ))}
        {[1, 8, 64, 512].map((v) => (
          <g key={v}>
            <line x1={PX} x2={PX + PW} y1={Y(v)} y2={Y(v)} stroke={palette.line} strokeOpacity={0.3} />
            <Label x={PX - 6} y={Y(v) + 4} anchor="end" size={11}>{v}</Label>
          </g>
        ))}
        <Label x={PX + PW / 2} y={PY + PH + 36} size={12} bold>N (vectors sharing the weights)</Label>
        <Label x={PX - 30} y={PY - 8} anchor="start" size={11} bold>FLOP/B</Label>
        <line x1={PX} x2={PX + PW} y1={Y(RIDGE)} y2={Y(RIDGE)} stroke={palette.plum} strokeDasharray="5 4" strokeWidth={1.5} />
        <Label x={PX + 4} y={Y(RIDGE) - 6} anchor="start" size={11} tone="plum" bold>H100 ridge ≈ 295</Label>
        <path d={pts} fill="none" stroke={palette.ink} strokeWidth={2} />
        <motion.circle animate={{ cx: X(n), cy: Y(ai) }} r={7} fill={palette.clay} stroke="var(--card-strong)" strokeWidth={2} />
      </Svg>
      <div className="mt-2">
        <Slider label="N (tokens or users)" value={lg} min={0} max={12} onChange={setLg} format={() => String(n)} />
      </div>
      <p className="mt-3 text-center text-sm text-soft">
        Intensity <span className="font-mono text-ink">{ai.toFixed(ai < 10 ? 2 : 0)} FLOP/B</span> ·{" "}
        {ai < RIDGE ? <span style={{ color: palette.clay }}>memory-bound on an H100</span> : <span style={{ color: palette.sage }}>compute-bound on an H100</span>}
        {" "}· weight matrix 4096×4096 in FP16 ({fmt(M0 * K0 * S, "B")})
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Tiling: how GEMM turns reuse into fewer memory trips.
 * ------------------------------------------------------------------------- */
function Tiling() {
  const [T, setT] = useState<1 | 2 | 4>(2);
  const [play, btn] = usePlay();
  const n = 8, cell = 20;
  const tiles = (n / T) ** 2;
  const loads = (2 * n * n * n) / T; // elements fetched from main memory
  const naiveLoads = 2 * n * n * n;
  const order = Array.from({ length: tiles }, (_, i) => [Math.floor(i / (n / T)), i % (n / T)]);
  const dur = 4;
  return (
    <div>
      <Choice label="Tile size" value={T} onChange={setT} options={[{ value: 1, label: "1×1 (no tiling)" }, { value: 2, label: "2×2" }, { value: 4, label: "4×4" }]} />
      <Svg w={600} h={230} label="GEMM computed tile by tile: a strip of rows of A and a strip of columns of B are loaded for each output tile">
        <MatrixGrid x={20} y={40} rows={n} cols={n} cell={cell} label="A" />
        <MatrixGrid x={210} y={40} rows={n} cols={n} cell={cell} label="B" />
        <MatrixGrid x={400} y={40} rows={n} cols={n} cell={cell} label="C" />
        <Label x={190} y={124} size={16} tone="ink">×</Label>
        <Label x={380} y={124} size={16} tone="ink">=</Label>
        {/* moving highlights; translate in whole tiles */}
        <motion.rect key={`a${play}${T}`} x={20} y={40} width={n * cell - 2} height={T * cell - 2} rx={4} fill={palette.blue} fillOpacity={0.35} stroke={palette.blue}
          animate={play ? { y: order.map(([r]) => r * T * cell) } : { y: 0 }} transition={{ duration: dur, ease: "linear" }} />
        <motion.rect key={`b${play}${T}`} x={210} y={40} width={T * cell - 2} height={n * cell - 2} rx={4} fill={palette.sage} fillOpacity={0.35} stroke={palette.sage}
          animate={play ? { x: order.map(([, c]) => c * T * cell) } : { x: 0 }} transition={{ duration: dur, ease: "linear" }} />
        <motion.rect key={`c${play}${T}`} x={400} y={40} width={T * cell - 2} height={T * cell - 2} rx={4} fill={palette.clay} fillOpacity={0.5} stroke={palette.clay}
          animate={play ? { x: order.map(([, c]) => c * T * cell), y: order.map(([r]) => r * T * cell) } : { x: 0, y: 0 }} transition={{ duration: dur, ease: "linear" }} />
        <Label x={300} y={222} size={12}>
          {T === 1 ? "each output fetches a full row of A and a full column of B, used once" : `each ${T}×${T} output tile fetches ${T} rows of A and ${T} columns of B; every fetched number is used ${T}×`}
        </Label>
      </Svg>
      <div className="mt-2">{btn}</div>
      <Stats items={[["Output tiles", tiles], ["Numbers fetched from memory", loads.toLocaleString("en-US")], ["vs. no tiling", `${(naiveLoads / loads).toFixed(0)}× fewer`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Decode vs prefill shapes.
 * ------------------------------------------------------------------------- */
function DecodePrefill() {
  const [mode, setMode] = useState<"decode" | "prefill">("decode");
  const w = mode === "decode" ? 8 : 150;
  return (
    <div>
      <Choice value={mode} onChange={setMode} options={[{ value: "decode", label: "Decode: 1 new token" }, { value: "prefill", label: "Prefill: 2,048-token prompt" }]} />
      <Svg w={600} h={220} label="Weight matrix multiplied by one token vector during decode or by a wide block of tokens during prefill">
        <rect x={30} y={30} width={160} height={160} rx={8} fill={palette.blue} fillOpacity={0.25} stroke={palette.blue} strokeWidth={1.5} />
        <Label x={110} y={106} size={13} tone="ink" bold>weights</Label>
        <Label x={110} y={124} size={11}>4096 × 4096</Label>
        <Label x={110} y={142} size={11}>33.6 MB</Label>
        <Label x={210} y={116} size={18} tone="ink">×</Label>
        <motion.rect x={230} y={30} height={160} rx={6} fill={palette.sage} fillOpacity={0.35} stroke={palette.sage} strokeWidth={1.5} initial={false} animate={{ width: w }} />
        <text x={mode === "decode" ? 234 : 305} y={20} fontSize={11} fill={palette.muted} textAnchor="middle">
          {mode === "decode" ? "1 token" : "2,048 tokens"}
        </text>
        <rect x={400} y={36} width={190} height={148} rx={12} fill={palette.sunken} />
        <Label x={495} y={60} size={12} tone="ink" bold>{mode === "decode" ? "GEMV" : "GEMM"}</Label>
        <Label x={495} y={84} size={12}>each weight used {mode === "decode" ? "once" : "2,048×"}</Label>
        <Label x={495} y={108} size={12}>intensity ≈ {mode === "decode" ? "1" : "1,000"} FLOP/B</Label>
        <Label x={495} y={140} size={14} tone={mode === "decode" ? "clay" : "sage"} bold>{mode === "decode" ? "memory-bound" : "compute-bound"}</Label>
        <Label x={495} y={164} size={11}>{mode === "decode" ? "waiting on the weights" : "the math units are the limit"}</Label>
      </Svg>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 7. Batching: weights are shared, KV caches are not.
 * ------------------------------------------------------------------------- */
function SharedVsPrivate() {
  const users = ["Ana", "Bo", "Cy", "Di"];
  return (
    <Svg w={620} h={240} label="Four users share one set of weights but each has a private KV cache">
      <Box x={230} y={20} w={160} h={56} label="Weights (shared)" sub="read once per step" tone="blue" fill />
      {users.map((u, i) => {
        const x = 30 + i * 150;
        return (
          <g key={u}>
            <Box x={x} y={120} w={110} h={40} label={u} sub="1 new token" tone="sage" />
            <Arrow x1={310} y1={78} x2={x + 55} y2={118} />
            <Box x={x} y={184} w={110} h={42} label={`${u}'s KV cache`} sub="private" tone="clay" fill />
            <Arrow x1={x + 55} y1={182} x2={x + 55} y2={162} />
          </g>
        );
      })}
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        In the last chapter you learned to count FLOPs and bytes, and saw that the same layer can be &ldquo;grocery-heavy&rdquo; with one token and &ldquo;cooking-heavy&rdquo;
        with two thousand. Why is one so much better than the other? The question is so old that the world&apos;s matrix libraries were organised around it decades ago. The libraries are
        called <Term tip="Basic Linear Algebra Subprograms: a standard set of routines (dot products, matrix-vector and matrix-matrix multiply) first defined in the 1970s and 80s. cuBLAS, oneMKL, OpenBLAS and rocBLAS all implement it.">BLAS</Term>, and
        they sort their routines into three <strong>levels</strong>. The levels are not about difficulty. They are about one thing: <strong>how many times each number gets used once you have paid to fetch it</strong>.
      </p>

      <h2>Three levels, three shapes</h2>
      <ul>
        <li><strong>Level 1, vector–vector:</strong> dot products, scaled additions (<code>axpy</code>: multiply one list by a number and add it to another). Each number is loaded, used once, discarded.</li>
        <li><strong>Level 2, matrix–vector</strong> (<strong>GEMV</strong>, general matrix-vector multiply): every matrix entry is loaded and used for exactly one multiply-add. Only the short vector gets reused.</li>
        <li><strong>Level 3, matrix–matrix</strong> (<strong>GEMM</strong>, general matrix-matrix multiply): each entry of A meets every column of B, and each entry of B meets every row of A.</li>
      </ul>

      <Figure title="A line, a sheet and a cube of work" caption="Drag to turn. The red cells are the work, and the green and blue plates are the numbers you must fetch."><LineSheetCube /></Figure>
      <Figure title="Only level 3 does more work than reading" caption="Work grows faster than data only at level 3. That one difference decides whether a chip can be kept busy.">
        <Levels />
      </Figure>

      <h2>Seeing reuse</h2>
      <p>
        Here is the same idea at a size you can count on your fingers. Every cell shows how many multiply-adds use that number. Remember that fetching a number costs the same whether it is then used once or a hundred times, so big numbers in the cells are what we want.
      </p>
      <Figure title="Used once or used many times" caption="Switch levels. In a GEMV, the big matrix (the expensive part to fetch) is used once per entry; in a GEMM, every number is reused.">
        <ReuseMap />
      </Figure>
      <Analogy title="A bus and its passengers">
        <p>
          Think of the weight matrix as a bus that is expensive to drive from the depot (memory) to the city (the compute units). A GEMV is driving the whole bus
          for one passenger. A GEMM is the same trip with a full bus. The fuel (bytes) is the same; the useful work per trip is many times larger.
        </p>
      </Analogy>

      <h2>What happens as matrices get bigger</h2>
      <p>
        At size 4 the difference is modest. At the sizes in real models it is enormous. For square size <Tex>{"n"}</Tex> in FP16:
      </p>
      <Tex block>{"I_{\\text{L1}} \\approx 0.5 \\qquad I_{\\text{L2}} \\approx 1 \\qquad I_{\\text{L3}} \\approx \\frac{2n^3}{2 \\cdot 3n^2} = \\frac{n}{3}"}</Tex>
      <Figure title="Only matrix times matrix climbs" caption="Drag n. Levels 1 and 2 are pinned near 1 FLOP/byte; level 3 rises with size and crosses the level an H100 needs (log scale).">
        <LevelScaling />
      </Figure>
      <DataTable
        head={["Level", "Examples", "FLOPs", "Data", "Usually limited by"]}
        rows={[
          ["1", "dot, axpy, scale", "~n", "~n", "Memory bandwidth"],
          ["2", "GEMV (matrix × vector)", "~n²", "~n²", "Memory bandwidth"],
          ["3", "GEMM (matrix × matrix)", "~n³", "~n²", "Compute, once large enough"],
        ]}
      />
      <Callout>
        Levels 1 and 2 have a fixed intensity of about 1 FLOP/byte or less, whatever their size, so on a GPU they always run at the speed of memory.
        Level 3 is the only kind of work that can use a modern accelerator&apos;s full arithmetic power, and only when the matrices are big enough.
      </Callout>

      <h2>From GEMV to GEMM, one vector at a time</h2>
      <p>
        This is batching again, now with an exact price tag. Take one weight matrix <Tex>{"W"}</Tex> and, instead of one input vector, multiply it by
        <Tex>{"N"}</Tex> of them at once (stack them side by side into a matrix). At <Tex>{"N = 1"}</Tex> it is a GEMV; as <Tex>{"N"}</Tex> grows it becomes a GEMM:
      </p>
      <Tex block>{"I(N) = \\frac{2MKN}{s\\,(MK + KN + MN)} \\;\\xrightarrow{\\;N \\ll M,K\\;}\\; \\frac{2N}{s} = N \\text{ in FP16}"}</Tex>
      <p>
        Because the weights dominate the bytes and are read once however many vectors use them, intensity rises almost exactly in step with <Tex>{"N"}</Tex>:
        double the vectors, double the useful work per byte, at nearly no extra memory cost.
      </p>
      <Figure title="Stack the vectors and reuse the weights" caption="Drag N. Each weight is reused N times, and the dot walks up the intensity curve toward the line where an H100 stops waiting for memory.">
        <GemvToGemm />
      </Figure>

      <h2>From reuse on paper to reuse in practice</h2>
      <p>
        These numbers are for a perfect kernel. If the processor computed each output of C separately, it would fetch a row of A and a column of B
        <em> from main memory</em> every time and throw them away, turning a GEMM back into a pile of dot products. The cure is the tiling you already know: bring a strip of A and a strip of B into fast on-chip memory, then compute a whole <Tex>{"T\\times T"}</Tex> block of outputs from them.
      </p>
      <Figure title="Bigger tiles, fewer trips" caption="Pick a tile size and press Play. Bigger tiles mean each fetched number serves more outputs, so total memory traffic falls by a factor of T.">
        <Tiling />
      </Figure>
      <p>
        A tile does <Tex>{"2T^2K"}</Tex> FLOPs from <Tex>{"2TK"}</Tex> fetched numbers, an intensity of about <Tex>{"T/s"}</Tex> <em>as seen by main memory</em>.
        Tiles are limited by how much fast on-chip memory (registers, caches) the chip has, which is why GEMM libraries are intricate pieces of engineering, while GEMV kernels mostly stream data as fast as memory allows. In Part C you will build these tiles yourself on a GPU.
      </p>
      <Picture>
        <p>
          A GEMM is a workshop that fetches a crate of parts and builds many products from it before fetching the next crate. A GEMV fetches a crate per product.
          The size of the workbench (on-chip memory) caps how big a crate it can work from.
        </p>
      </Picture>

      <h2>Where this shows up in language models</h2>
      <p>Reading a prompt and writing an answer, the two phases from <em>Anatomy of a request</em>, are these two levels:</p>
      <Figure title="Same weights, two different jobs" caption="Toggle between the two phases. Same weights, completely different behaviour.">
        <DecodePrefill />
      </Figure>
      <ul>
        <li><strong>Prefill</strong> pushes all the prompt&apos;s tokens through each weight matrix together: a big GEMM, compute-bound.</li>
        <li><strong>Decode for one user</strong> produces one token at a time: a GEMV against every weight matrix in the model, memory-bound.</li>
        <li><strong>Decode for many users at once</strong> (batching) stacks their tokens: the weight multiplies become GEMMs with <Tex>{"N"}</Tex> = batch size. This is why batching raises throughput almost for free, up to a point.</li>
      </ul>
      <Figure title="The weights are shared, the caches are private" caption="Batching helps the weights, not the caches. Each user's KV cache (the model's notes on that user's text) is private and must still be read in full for their token.">
        <SharedVsPrivate />
      </Figure>
      <Callout kind="warn" title="Batching does not rescue attention">
        Weights are shared across users; KV caches are not. When a new token looks back at the earlier text, it reads that user&apos;s own notes, and nobody else can use them. So this traffic grows with both the number of users and the length of their texts. Part D and Part E return to it.
      </Callout>

      <Quiz
        q="A server decodes for 32 users at once with a 4096 × 4096 FP16 weight matrix. Roughly what is the intensity of that weight multiply?"
        choices={["About 1 FLOP/byte", "About 32 FLOP/byte", "About 4,096 FLOP/byte", "About 0.5 FLOP/byte"]}
        answer={1}
        explain="The weights are read once and used 32 times, so intensity ≈ N = 32 in FP16. Still below an H100's ridge of about 295, so still memory-bound, but 32× more productive than one user."
      />
      <Quiz
        q="Why are GEMV kernels simple but GEMM kernels intricate?"
        choices={["GEMM uses more bits per number", "GEMV has no reuse to exploit, while GEMM needs careful tiling to turn reuse into fewer memory trips", "GEMV runs on the CPU", "GEMM cannot be parallelised"]}
        answer={1}
        explain="A GEMV can only stream the matrix once; the best kernel just streams fast. A GEMM's reuse only pays off if tiles are arranged to fit the on-chip memory."
      />

      <Recap items={[
        <>BLAS levels sort routines by reuse: level 1 (vector·vector) and level 2 (matrix·vector, GEMV) use each number about once; level 3 (matrix·matrix, GEMM) reuses each number many times.</>,
        <>Levels 1–2 have intensity ≈ 1 FLOP/byte or less at any size: memory-bound. Level 3 grows with size and can reach the compute limit.</>,
        <>Multiplying one weight matrix by <Tex>{"N"}</Tex> vectors raises intensity to about <Tex>{"N"}</Tex> (FP16): the core reason serving systems batch.</>,
        <>GEMM kernels get their reuse by <strong>tiling</strong> through fast on-chip memory.</>,
        <>Prefill is GEMM (compute-bound), decode is GEMV (memory-bound), and batching helps the weights but not each user&apos;s KV cache.</>,
      ]} />
      <p>Next: <em>The roofline model</em>, which turns these intensities into one picture that says how fast any chip can possibly go.</p>
    </>
  );
}
