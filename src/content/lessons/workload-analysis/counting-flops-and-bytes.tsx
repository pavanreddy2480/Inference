"use client";
import { useState, type ReactNode } from "react";
import { Callout, Figure, Slider, Stepper, Svg, Label, MatrixGrid, Tex, DataTable, palette, fmt, type Tone } from "@/components/kit";

/** Stepper over the matmul loop nest: one output element, a row of outputs, all outputs. */
function MatmulSteps() {
  const steps = [
    { title: "One output element", text: <>Output <Tex>{"C_{ij}"}</Tex> is a dot product of a row of A and a column of B: <Tex>{"K"}</Tex> multiplies and <Tex>{"K"}</Tex> adds, so <Tex>{"2K"}</Tex> FLOPs.</> },
    { title: "One row of outputs", text: <>The same row of A is reused for every column of B. That reuse is what can make a matmul compute-heavy relative to the data it touches.</> },
    { title: "The whole product", text: <>There are <Tex>{"M \\times N"}</Tex> outputs, each costing <Tex>{"2K"}</Tex>: <Tex>{"2MNK"}</Tex> FLOPs. Ideal memory traffic reads A and B once and writes C once.</> },
  ];
  const M = 4, K = 6, N = 5, cell = 26;
  return (
    <Stepper steps={steps} render={(s) => {
      const hlA = (r: number): Tone | undefined => (s === 2 ? "blue" : r === 1 ? "blue" : undefined);
      const hlB = (c: number): Tone | undefined => (s === 0 ? (c === 2 ? "sage" : undefined) : "sage");
      const hlC = (r: number, c: number): Tone | undefined => (s === 0 ? (r === 1 && c === 2 ? "clay" : undefined) : s === 1 ? (r === 1 ? "clay" : undefined) : "clay");
      return (
        <Svg w={560} h={240} label="Matrix multiply C = A times B, with the active row, column and output highlighted">
          <MatrixGrid x={30} y={50} rows={M} cols={K} cell={cell} hl={(r) => hlA(r)} label="A  (M × K)" />
          <Label x={205} y={110} size={22} tone="ink">×</Label>
          <MatrixGrid x={225} y={50} rows={K} cols={N} cell={cell} hl={(_, c) => hlB(c)} label="B  (K × N)" />
          <Label x={375} y={110} size={22} tone="ink">=</Label>
          <MatrixGrid x={395} y={50} rows={M} cols={N} cell={cell} hl={hlC} label="C  (M × N)" />
          <Label x={30 + (K * cell) / 2} y={50 + M * cell + 18} size={12}>K</Label>
          <Label x={225 + (N * cell) / 2} y={50 + K * cell + 18} size={12}>N</Label>
          <Label x={395 + (N * cell) / 2} y={50 + M * cell + 18} size={12}>N</Label>
          <Label x={18} y={50 + (M * cell) / 2} size={12}>M</Label>
          <Label x={213} y={50 + (K * cell) / 2} size={12}>K</Label>
        </Svg>
      );
    }} />
  );
}

const presets = [
  { name: "Decode, batch 1", m: 1, k: 4096, n: 4096 },
  { name: "Decode, batch 64", m: 64, k: 4096, n: 4096 },
  { name: "Prefill, 2k tokens", m: 2048, k: 4096, n: 4096 },
  { name: "Square 8192³", m: 8192, k: 8192, n: 8192 },
];

function MatmulCalc() {
  const [m, setM] = useState(0);
  const [k, setK] = useState(12);
  const [n, setN] = useState(12);
  const [b, setB] = useState(2);
  const M = 2 ** m, K = 2 ** k, N = 2 ** n;
  const flops = 2 * M * N * K;
  const bytesA = b * M * K, bytesB = b * K * N, bytesC = b * M * N;
  const bytes = bytesA + bytesB + bytesC;
  const ai = flops / bytes;
  const ridge = 295; // H100 SXM: ~990 TFLOP/s dense FP16 over ~3.35 TB/s
  const btn = (on: boolean) => `rounded-full border px-3 py-1 text-sm transition ${on ? "border-clay bg-clay/10 text-ink" : "border-line2 text-soft hover:bg-hover"}`;
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2">
        {presets.map((p) => (
          <button key={p.name} className={btn(M === p.m && K === p.k && N === p.n)}
            onClick={() => { setM(Math.log2(p.m)); setK(Math.log2(p.k)); setN(Math.log2(p.n)); }}>{p.name}</button>
        ))}
      </div>
      <div className="space-y-2">
        <Slider label="M (rows of A / C)" value={m} min={0} max={14} onChange={setM} format={() => String(M)} />
        <Slider label="K (shared dim)" value={k} min={4} max={14} onChange={setK} format={() => String(K)} />
        <Slider label="N (cols of B / C)" value={n} min={4} max={14} onChange={setN} format={() => String(N)} />
      </div>
      <div className="mt-3 flex items-center gap-2 text-sm text-soft">
        Bytes per element:
        {[1, 2, 4].map((v) => <button key={v} className={btn(b === v)} onClick={() => setB(v)}>{v} ({v === 1 ? "FP8/INT8" : v === 2 ? "FP16" : "FP32"})</button>)}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
        {[["FLOPs", fmt(flops)], ["Bytes moved", fmt(bytes, "B")], ["Intensity", `${ai.toFixed(ai < 10 ? 2 : 0)} FLOP/B`], ["vs H100 ridge ≈ 295", ai < ridge ? "memory-bound" : "compute-bound"]].map(([k2, v]) => (
          <div key={k2} className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">{k2}</div><div className="font-mono text-sm text-ink">{v}</div></div>
        ))}
      </div>
      <Svg w={600} h={56} label="Share of bytes moved for A, B and C">
        {[["A", bytesA, "blue"], ["B", bytesB, "sage"], ["C", bytesC, "clay"]].reduce<{ els: ReactNode[]; x: number }>((acc, [name, v, tone]) => {
          const w = Math.max(((v as number) / bytes) * 580, 0);
          acc.els.push(<g key={name as string}><rect x={10 + acc.x} y={14} width={w} height={26} fill={palette[tone as Tone]} fillOpacity={0.45} stroke={palette.line} />
            {w > 40 && <Label x={10 + acc.x + w / 2} y={32} size={12} tone="ink" bold>{name as string} {Math.round(((v as number) / bytes) * 100)}%</Label>}</g>);
          acc.x += w; return acc;
        }, { els: [], x: 0 }).els}
      </Svg>
    </div>
  );
}

function AttnCalc() {
  const [n, setN] = useState(11);
  const d = 128, b = 2;
  const len = 2 ** n;
  const flops = 4 * len * len * d;
  const fused = b * 4 * len * d;
  const naive = b * (4 * len * d + 4 * len * len);
  const dFlops = 4 * len * d, dBytes = b * 2 * len * d;
  const rows: [string, number, string][] = [
    ["Prefill, fused", flops / fused, "sage"],
    ["Prefill, naive", flops / naive, "ochre"],
    ["Decode (1 query)", dFlops / dBytes, "clay"],
  ];
  const maxAi = Math.max(...rows.map((r) => r[1]), 1);
  return (
    <div>
      <Slider label="Sequence length n" value={n} min={6} max={16} onChange={setN} format={() => String(len)} />
      <Svg w={600} h={130} label="Arithmetic intensity of attention under three schedules">
        {rows.map(([name, v, tone], i) => (
          <g key={name}>
            <Label x={10} y={28 + i * 38} anchor="start" size={12} tone="ink">{name}</Label>
            <rect x={150} y={14 + i * 38} width={Math.max((v / maxAi) * 340, 2)} height={20} rx={4} fill={palette[tone as Tone]} fillOpacity={0.5} stroke={palette[tone as Tone]} />
            <Label x={156 + (v / maxAi) * 340} y={29 + i * 38} anchor="start" size={12} tone="ink">{v.toFixed(v < 10 ? 1 : 0)} FLOP/B</Label>
          </g>
        ))}
      </Svg>
      <p className="mt-2 text-center text-sm text-muted">One head, <Tex>{"d = 128"}</Tex>, FP16. Total FLOPs {fmt(flops)}; naive traffic {fmt(naive, "B")}.</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        The roofline needs two numbers from your workload: how much arithmetic it does and how many bytes it moves. Both
        can be counted on paper in a few lines. This chapter builds the counting rules for the three operations that dominate
        neural nets: matmul, convolution and attention.
      </p>

      <h2>Ground rules</h2>
      <ul>
        <li>A <strong>FLOP</strong> is one floating-point add or multiply. A fused multiply-add (MAC) is <strong>2 FLOPs</strong>.</li>
        <li><strong>Bytes</strong> means traffic to and from main memory (HBM/DRAM) in the ideal case: every tensor is read once and every result written once. Caches and on-chip reuse are what make that ideal reachable; real kernels move at least this much.</li>
        <li>Intensity is <Tex>{"I = \\text{FLOPs} / \\text{bytes}"}</Tex>, the x-axis of the roofline.</li>
      </ul>

      <h2>Matrix multiply</h2>
      <p>
        Multiplying <Tex>{"A \\in \\mathbb{R}^{M\\times K}"}</Tex> by <Tex>{"B \\in \\mathbb{R}^{K\\times N}"}</Tex> gives <Tex>{"C \\in \\mathbb{R}^{M\\times N}"}</Tex>.
      </p>
      <Figure caption="Step through where the 2MNK comes from.">
        <MatmulSteps />
      </Figure>
      <Tex block>{"\\text{FLOPs} = 2MNK \\qquad \\text{bytes} = s\\,(MK + KN + MN)"}</Tex>
      <p>where <Tex>{"s"}</Tex> is bytes per element. For a square matrix of side <Tex>{"n"}</Tex> that is <Tex>{"2n^3"}</Tex> FLOPs over <Tex>{"3sn^2"}</Tex> bytes, so intensity <Tex>{"\\approx \\tfrac{2n}{3s}"}</Tex> grows with size. Try the shapes below, especially <Tex>{"M=1"}</Tex>.</p>
      <Figure caption="Matmul calculator. The bar shows which operand dominates traffic: for decode, the weights (B).">
        <MatmulCalc />
      </Figure>

      <Callout>
        FLOPs scale with the <em>product</em> <Tex>{"MNK"}</Tex>; bytes scale with the sum of pairwise products. A skinny dimension
        (<Tex>{"M=1"}</Tex>) collapses intensity to about <Tex>{"2/s"}</Tex> regardless of how big the weights are.
      </Callout>

      <h2>Convolution is a matmul in disguise</h2>
      <p>
        A convolution with <Tex>{"C_{in}"}</Tex> input channels, <Tex>{"C_{out}"}</Tex> filters of size <Tex>{"k_h\\times k_w"}</Tex>, batch <Tex>{"B"}</Tex> and output size <Tex>{"H_o\\times W_o"}</Tex> performs the same arithmetic as a matmul with
      </p>
      <Tex block>{"M = B H_o W_o,\\quad K = C_{in} k_h k_w,\\quad N = C_{out}\\;\\Rightarrow\\; \\text{FLOPs} = 2\\,B H_o W_o\\, C_{in} k_h k_w\\, C_{out}"}</Tex>
      <p>
        Bytes are counted from the real tensors (input activations, filters, output), not the unrolled matrix, because good kernels
        never materialise the unrolled copy. Early layers have large images and few channels (activation-heavy); late layers have
        small images and many channels (weight-heavy).
      </p>

      <h2>Attention</h2>
      <p>
        For one head with sequence length <Tex>{"n"}</Tex> and head dimension <Tex>{"d"}</Tex>, attention computes scores <Tex>{"S = QK^\\top"}</Tex> (<Tex>{"n\\times n"}</Tex>), a softmax, then <Tex>{"PV"}</Tex>. Both matmuls cost <Tex>{"2n^2 d"}</Tex>:
      </p>
      <Tex block>{"\\text{FLOPs} \\approx 4 n^2 d"}</Tex>
      <p>Bytes depend on the schedule:</p>
      <ul>
        <li><strong>Naive:</strong> write the <Tex>{"n\\times n"}</Tex> score matrix, read it for softmax, write probabilities, read them again. The <Tex>{"n^2"}</Tex> traffic dominates and intensity saturates near <Tex>{"d/s"}</Tex>.</li>
        <li><strong>Fused</strong> (FlashAttention-style): scores stay on-chip. Traffic is just Q, K, V and the output, <Tex>{"4nds"}</Tex> bytes, so intensity <Tex>{"\\approx n/s"}</Tex> grows with length.</li>
        <li><strong>Decode</strong> with a KV cache: one query attends to <Tex>{"n"}</Tex> cached keys and values. FLOPs <Tex>{"4nd"}</Tex>, bytes <Tex>{"2nds"}</Tex> (the whole cache is read), intensity <Tex>{"2/s"}</Tex>, independent of length.</li>
      </ul>
      <Figure caption="Same operation, three intensities. Drag the sequence length.">
        <AttnCalc />
      </Figure>

      <DataTable
        head={["Operation", "FLOPs", "Bytes (ideal)", "Intensity"]}
        rows={[
          ["Matmul M×K · K×N", "2MNK", "s(MK+KN+MN)", "up to ~min(M,N,K)/s"],
          ["Attention prefill, fused", "4n²d", "4nds", "≈ n/s"],
          ["Attention decode", "4nd", "2nds", "≈ 2/s"],
          ["Elementwise (add, GELU)", "~n", "2sn", "≈ 0.5/s or less"],
        ]}
      />

      <Callout kind="warn" title="What counting leaves out">
        Softmax, normalisation and activations add few FLOPs but real memory traffic; ideal-byte counts assume perfect reuse;
        and a FLOP count says nothing about whether the hardware has a unit that can execute it at peak rate.
      </Callout>

      <h2>Whole-model rule of thumb</h2>
      <p>
        A dense model with <Tex>{"P"}</Tex> parameters does about <Tex>{"2P"}</Tex> FLOPs per token (one MAC per weight), ignoring attention. Decoding one token must also
        stream every weight: <Tex>{"sP"}</Tex> bytes. A 70B FP16 model therefore needs ≈ 140 GFLOPs and ≈ 140 GB of reads per token at batch 1, an intensity of about 1.
        The next chapter explains why that shape is called GEMV and how it differs from GEMM.
      </p>
    </>
  );
}
