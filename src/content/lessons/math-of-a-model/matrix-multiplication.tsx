"use client";
import { Watch } from "@/components/reader/Watch";
import { useState } from "react";
import {
  Callout, Figure, Slider, Svg, Label, Tex, Code, palette, fmt,
  Analogy, Picture, Recap, Stats, Bars, Term, type Tone,
} from "@/components/kit";
import { ShopTill } from "@/components/figures/anatomy/till";
import { RowMeetsColumn } from "@/components/figures/anatomy/rowcol";
import { OneNumberManyCells } from "@/components/figures/anatomy/lamps";
import { WeightsOnce } from "@/components/figures/anatomy/press";
import { TileBench } from "@/components/figures/anatomy/tiles";
import { Picture3D } from "@/components/kit/picture3d";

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
      <ShopTill />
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
      <p>The column has to turn on its side, so that its four numbers face the four numbers of the row.</p>
      <RowMeetsColumn />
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

      <Watch id="XkY2DOUCWMU" />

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
      <p>Press a number below and count the lamps it lights. Each lamp is one cell of <Tex>{"C"}</Tex> that needs that number.</p>
      <OneNumberManyCells />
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
      <p>The red plate below is the weight matrix. Run it one request at a time, then batched, and compare the number of trips.</p>
      <WeightsOnce />
      <p>In the machine, the plate itself travels. A real chip fetches a copy, and the original stays in memory.</p>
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
      <p>Watch the two rows of bricks at the front. One brick is 8 numbers carried from the store.</p>
      <TileBench />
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
