"use client";
import { useState } from "react";
import {
  Callout, Figure, Slider, Stats, Choice, Tex, Code, DataTable, Svg, Arrow, Label, palette, type Tone, Analogy, Picture, Recap, Quiz,
} from "@/components/kit";
import { Picture3D } from "@/components/kit/picture3d";

/* ----------------------------------------------------------------------------
 * 1. TPU v1: loading one 256×256 INT8 weight tile from DDR3 vs computing with it.
 * Numbers from Jouppi et al., ISCA 2017: 700 MHz, 34 GB/s weight memory.
 * ------------------------------------------------------------------------- */
function TileBalance() {
  const [batch, setBatch] = useState(16);
  const tileBytes = 256 * 256; // INT8
  const loadNs = (tileBytes / 34e9) * 1e9;
  const computeNs = batch / 0.7; // one row per 1.43 ns tick at 700 MHz
  const busy = Math.min(1, computeNs / loadNs);
  const fmtNs = (ns: number) => (ns >= 1000 ? `${(ns / 1000).toFixed(2)} µs` : `${ns.toFixed(0)} ns`);
  return (
    <div>
      <Slider label="Rows (batch × tokens) streamed through each weight tile" value={Math.round(Math.log2(batch) * 4)} min={0} max={48}
        onChange={(v) => setBatch(Math.round(2 ** (v / 4)))} format={() => batch.toLocaleString("en-US")} />
      <Stats items={[
        ["Time to load one tile (64 KiB at 34 GB/s)", fmtNs(loadNs)],
        ["Time to stream the rows (700 MHz)", fmtNs(computeNs)],
        ["Which one sets the pace", busy < 1 ? "weight loading (memory-bound)" : "the matrix unit (compute-bound)"],
        ["Matrix unit busy, at best", `${(busy * 100).toFixed(busy < 0.1 ? 1 : 0)}%`],
        ["Effective speed", `${(92 * busy).toFixed(busy < 0.1 ? 2 : 1)} of 92 TOPS`],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Decode on modern TPUs: batch needed to reach the ridge (BF16 weights).
 * Peak and bandwidth from the Cloud TPU documentation pages.
 * ------------------------------------------------------------------------- */
type Chip = "v4" | "v5e" | "v5p" | "v6e" | "7x";
const CHIPS: Record<Chip, { label: string; tflops: number; tbs: number }> = {
  v4: { label: "TPU v4", tflops: 275, tbs: 1.2 },
  v5e: { label: "TPU v5e", tflops: 197, tbs: 0.819 },
  v5p: { label: "TPU v5p", tflops: 459, tbs: 2.765 },
  v6e: { label: "TPU v6e", tflops: 918, tbs: 1.638 },
  "7x": { label: "TPU7x (Ironwood)", tflops: 2307, tbs: 7.37 },
};
function DecodeRidge() {
  const [chip, setChip] = useState<Chip>("v5e");
  const [b, setB] = useState(8);
  const c = CHIPS[chip];
  const ridge = c.tflops / c.tbs;
  const util = Math.min(1, b / ridge);
  return (
    <div>
      <Choice value={chip} onChange={setChip} options={(Object.keys(CHIPS) as Chip[]).map((k) => ({ value: k, label: CHIPS[k].label }))} />
      <div className="mt-3" />
      <Slider label="Decode batch (sequences per step)" value={b} min={1} max={1024} onChange={setB} />
      <Stats items={[
        ["Peak BF16", `${c.tflops} TFLOP/s`],
        ["HBM bandwidth", `${c.tbs} TB/s`],
        ["Ridge point", `about ${ridge.toFixed(0)} FLOP/byte`],
        ["Decode intensity at this batch", `about ${b} FLOP/byte`],
        ["Matrix units busy, at best", `${(util * 100).toFixed(util < 0.1 ? 1 : 0)}%`],
      ]} />
      <p className="mt-2 font-sans text-sm text-muted">Simplified: BF16 weights, weight traffic only (KV cache reads ignored), peak bandwidth.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Padding to the array side.
 * ------------------------------------------------------------------------- */
function Padding() {
  const [side, setSide] = useState<128 | 256>(128);
  const [d, setD] = useState(100);
  const padded = Math.ceil(d / side) * side;
  return (
    <div>
      <Choice value={side} onChange={setSide} options={[{ value: 128, label: "128-wide MXU" }, { value: 256, label: "256-wide MXU" }]} />
      <div className="mt-3" />
      <Slider label="Matrix dimension" value={d} min={1} max={1024} onChange={setD} />
      <Stats items={[
        ["Padded to", padded.toLocaleString("en-US")],
        ["Tiles along this dimension", String(padded / side)],
        ["Cells doing useful work", `${((d / padded) * 100).toFixed(0)}%`],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Figures. Block helper with up to three centred lines.
 * ------------------------------------------------------------------------- */
function Blk({ x, y, w, h, tone, lines, dim }: { x: number; y: number; w: number; h: number; tone: Tone; lines: string[]; dim?: boolean }) {
  const top = y + h / 2 - ((lines.length - 1) * 15) / 2 + 4;
  return (
    <g opacity={dim ? 0.45 : 1}>
      <rect x={x} y={y} width={w} height={h} rx={9} fill={palette[tone]} fillOpacity={0.14} stroke={palette[tone]} strokeWidth={1.5} />
      {lines.map((l, i) => (
        <text key={i} x={x + w / 2} y={top + i * 15} textAnchor="middle" fontSize={i === 0 ? 12.5 : 11} fontWeight={i === 0 ? 600 : 400}
          fill={i === 0 ? palette.ink : palette.muted}>{l}</text>
      ))}
    </g>
  );
}

/** tpu-v1-block-diagram */
function TpuV1Blocks() {
  return (
    <Svg w={680} h={430} label="TPU v1 block diagram: host, PCIe, DDR3 weight memory, weight FIFO, matrix multiply unit, unified buffer, accumulators and activation unit">
      <Blk x={8} y={40} w={84} h={50} tone="line" lines={["Host CPU", "off-card"]} />
      <rect x={150} y={14} width={520} height={406} rx={16} fill="none" stroke={palette.line} strokeWidth={1.4} strokeDasharray="6 4" />
      <Label x={660} y={34} anchor="end" size={11}>TPU v1 card</Label>
      <Arrow x1={92} y1={62} x2={162} y2={62} />
      <Label x={124} y={106} size={11}>PCIe Gen3</Label>
      <Label x={124} y={120} size={11}>x16</Label>
      <Blk x={164} y={42} w={112} h={40} tone="line" lines={["Instruction buffer"]} />
      <path d="M276 62 H350 V185 H376" fill="none" stroke={palette.muted} strokeWidth={1.2} strokeDasharray="3 3" markerEnd="url(#arrow)" />
      <Label x={312} y={54} size={11}>control</Label>
      <Blk x={380} y={30} w={200} h={50} tone="blue" lines={["DDR3 weight memory", "8 GiB, 34 GB/s"]} />
      <Arrow x1={480} y1={80} x2={480} y2={98} tone="blue" />
      <Blk x={420} y={100} w={120} h={34} tone="blue" lines={["Weight FIFO (4 tiles)"]} />
      <Arrow x1={480} y1={134} x2={480} y2={154} tone="blue" />
      <Label x={490} y={149} anchor="start" size={11} tone="blue">weights</Label>
      <Blk x={380} y={156} w={200} h={140} tone="clay" lines={["Matrix Multiply Unit", "256 × 256 INT8", "65,536 MACs"]} />
      <Blk x={164} y={112} w={112} h={226} tone="ochre" lines={["Unified Buffer", "24 MiB SRAM"]} />
      <Arrow x1={276} y1={250} x2={377} y2={250} tone="ochre" />
      <Label x={326} y={228} size={11} tone="ochre">activations,</Label>
      <Label x={326} y={242} size={11} tone="ochre">256 per tick</Label>
      <Arrow x1={480} y1={296} x2={480} y2={312} />
      <Blk x={380} y={314} w={200} h={38} tone="plum" lines={["Accumulators", "4 MiB (32-bit)"]} />
      <Arrow x1={480} y1={352} x2={480} y2={366} />
      <Blk x={380} y={368} w={200} h={42} tone="sage" lines={["Activation unit", "ReLU, sigmoid, pooling"]} />
      <path d="M380 389 H220 V341" fill="none" stroke={palette.sage} strokeWidth={1.8} markerEnd="url(#arrow)" />
      <Label x={300} y={381} size={11} tone="sage">next layer&rsquo;s input</Label>
    </Svg>
  );
}

/** cache-vs-scratchpad */
function CacheVsScratchpad() {
  const T0 = 430, U = 56; // right timeline origin and one step
  return (
    <Svg w={680} h={300} label="Left: a cache, where each access may hit or miss with very different timing. Right: a scratchpad, where the compiler schedules every copy ahead of the compute that needs it">
      <line x1={340} y1={20} x2={340} y2={285} stroke={palette.line} strokeWidth={1} />
      <Label x={170} y={24} size={13} tone="ink" bold>Cache (CPU/GPU)</Label>
      <Label x={510} y={24} size={13} tone="ink" bold>Scratchpad (TPU)</Label>
      {/* left */}
      <Blk x={16} y={52} w={70} h={44} tone="clay" lines={["core"]} />
      <Arrow x1={86} y1={74} x2={152} y2={74} />
      <Label x={119} y={66} size={11}>load X</Label>
      <Blk x={154} y={48} w={150} h={52} tone="plum" lines={["cache", "hit? miss?"]} />
      <circle cx={290} cy={60} r={10} fill={palette.card} stroke={palette.ochre} />
      <Label x={290} y={65} size={13} tone="ochre" bold>?</Label>
      <Arrow x1={229} y1={100} x2={229} y2={128} dashed />
      <Label x={238} y={118} anchor="start" size={11}>on a miss</Label>
      <Blk x={174} y={130} w={110} h={34} tone="blue" lines={["DRAM"]} />
      <Label x={16} y={196} anchor="start" size={11}>same instruction, two possible times:</Label>
      <rect x={16} y={208} width={22} height={18} rx={4} fill={palette.sage} fillOpacity={0.6} />
      <Label x={46} y={221} anchor="start" size={12} tone="sage" bold>hit: few ns</Label>
      <rect x={16} y={240} width={300} height={18} rx={4} fill={palette.ochre} fillOpacity={0.55} />
      <Label x={24} y={253} anchor="start" size={12} tone="ink" bold>miss: ~100 ns</Label>
      {/* right */}
      <Blk x={440} y={44} w={150} h={36} tone="plum" lines={["compiler’s plan"]} />
      <Arrow x1={515} y1={80} x2={515} y2={112} dashed />
      <Label x={T0 - 8} y={146} anchor="end" size={11}>DMA copy</Label>
      <Label x={T0 - 8} y={186} anchor="end" size={11}>compute</Label>
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <rect x={T0 + i * U} y={130} width={U - 4} height={24} rx={4} fill={palette.ochre} fillOpacity={0.5} stroke={palette.ochre} />
          <Label x={T0 + i * U + (U - 4) / 2} y={147} size={12} tone="ink" bold>{i + 1}</Label>
          <rect x={T0 + (i + 1) * U} y={170} width={U - 4} height={24} rx={4} fill={palette.clay} fillOpacity={0.45} stroke={palette.clay} />
          <Label x={T0 + (i + 1) * U + (U - 4) / 2} y={187} size={12} tone="ink" bold>{i + 1}</Label>
        </g>
      ))}
      <Arrow x1={T0} y1={214} x2={T0 + 4 * U + 6} y2={214} />
      <Label x={T0 + 4 * U} y={232} anchor="end" size={11}>time</Label>
      <Label x={510} y={258} size={12} tone="sage" bold>every bar has a known length;</Label>
      <Label x={510} y={274} size={12} tone="sage" bold>each copy lands before it is needed</Label>
    </Svg>
  );
}

/** modern-tensorcore */
function ModernTensorCore() {
  const ici = (x: number, y: number) => (
    <g key={`${x}-${y}`}>
      <rect x={x} y={y} width={44} height={22} rx={5} fill={palette.teal} fillOpacity={0.18} stroke={palette.teal} />
      <Label x={x + 22} y={y + 15} size={11} tone="teal" bold>ICI</Label>
    </g>
  );
  return (
    <Svg w={700} h={440} label="A modern TPU chip: one TensorCore with two MXUs, a vector unit, a scalar unit, VMEM and DMA; ICI links and a SparseCore on the chip; HBM off-chip">
      <rect x={112} y={22} width={566} height={394} rx={18} fill={palette.sunken} fillOpacity={0.5} stroke={palette.line} strokeWidth={1.5} />
      <Label x={126} y={44} anchor="start" size={12} tone="ink" bold>TPU chip</Label>
      {[ici(378, 11), ici(378, 405), ici(90, 90), ici(656, 90)]}
      <Label x={432} y={38} anchor="start" size={11} tone="teal">ICI links to neighbour chips</Label>
      <rect x={132} y={56} width={440} height={340} rx={14} fill={palette.card} stroke={palette.ink} strokeWidth={1.3} />
      <Label x={146} y={78} anchor="start" size={13} tone="ink" bold>TensorCore</Label>
      <Blk x={144} y={96} w={120} h={70} tone="plum" lines={["Scalar unit", "control +", "VLIW issue"]} />
      <Blk x={292} y={88} w={122} h={122} tone="clay" lines={["MXU", "256 × 256"]} />
      <Blk x={434} y={88} w={122} h={122} tone="clay" lines={["MXU", "256 × 256"]} />
      <Blk x={292} y={232} w={264} h={38} tone="ochre" lines={["VMEM (software-managed SRAM)"]} />
      <Blk x={160} y={232} w={88} h={38} tone="ochre" lines={["DMA"]} />
      <Blk x={292} y={300} w={264} h={70} tone="sage" lines={["Vector unit (VPU)", "128 lanes × 8 sublanes"]} />
      {/* VMEM feeds the MXUs and the VPU */}
      <Arrow x1={353} y1={232} x2={353} y2={212} tone="ochre" />
      <Arrow x1={495} y1={232} x2={495} y2={212} tone="ochre" />
      <Arrow x1={424} y1={270} x2={424} y2={298} tone="ochre" />
      <Arrow x1={248} y1={251} x2={290} y2={251} tone="ochre" />
      {/* scalar unit control lines */}
      <path d="M264 120 H289" stroke={palette.plum} strokeWidth={1.2} strokeDasharray="3 3" markerEnd="url(#arrow)" />
      <path d="M204 166 V229" stroke={palette.plum} strokeWidth={1.2} strokeDasharray="3 3" markerEnd="url(#arrow)" />
      <path d="M264 150 H274 V335 H289" fill="none" stroke={palette.plum} strokeWidth={1.2} strokeDasharray="3 3" markerEnd="url(#arrow)" />
      <Blk x={588} y={290} w={80} h={50} tone="teal" lines={["SparseCore", "(embeddings)"]} />
      {/* HBM, off chip */}
      {[0, 1].map((s) => (
        <g key={s}>
          {[0, 1, 2, 3].map((l) => (
            <rect key={l} x={14} y={170 + s * 110 + l * 9} width={62} height={14} rx={3} fill={palette.blue} fillOpacity={0.2 + l * 0.08} stroke={palette.blue} strokeWidth={1} />
          ))}
          <Label x={45} y={170 + s * 110 + 62} size={12} tone="blue" bold>HBM</Label>
        </g>
      ))}
      <path d="M78 196 C 120 196, 120 251, 157 251" fill="none" stroke={palette.blue} strokeWidth={4} markerEnd="url(#arrow)" />
      <path d="M78 306 C 120 306, 120 251, 157 251" fill="none" stroke={palette.blue} strokeWidth={4} />
      <Label x={100} y={238} size={12} tone="blue" bold>DMA</Label>
    </Svg>
  );
}

/** tpu-torus */
function TpuTorus() {
  const OX = 50, OY = 46, SP = 60, CH = 28;
  const r2 = (v: number) => +v.toFixed(1);
  // isometric cube
  const CX = 432, CY = 126, S = 24;
  const iso = (i: number, j: number, k: number): [number, number] => [r2(CX + (i - j) * S * 0.866), r2(CY + (i + j) * S * 0.5 - k * S)];
  const links: [[number, number], [number, number], boolean][] = [];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) {
    const front = i === 3 || j === 3 || k === 3;
    if (i < 3) links.push([iso(i, j, k), iso(i + 1, j, k), front]);
    if (j < 3) links.push([iso(i, j, k), iso(i, j + 1, k), front]);
    if (k < 3) links.push([iso(i, j, k), iso(i, j, k + 1), front]);
  }
  const faint = (x: number, y: number, s: number) => {
    const p = (i: number, j: number, k: number) => `${r2(x + (i - j) * s * 0.866)},${r2(y + (i + j) * s * 0.5 - k * s)}`;
    return (
      <g opacity={0.4} fill="none" stroke={palette.teal} strokeWidth={1.2}>
        <polygon points={`${p(0, 0, 1)} ${p(1, 0, 1)} ${p(1, 1, 1)} ${p(0, 1, 1)}`} />
        <polygon points={`${p(1, 0, 1)} ${p(1, 1, 1)} ${p(1, 1, 0)} ${p(1, 0, 0)}`} />
        <polygon points={`${p(0, 1, 1)} ${p(1, 1, 1)} ${p(1, 1, 0)} ${p(0, 1, 0)}`} />
      </g>
    );
  };
  return (
    <Svg w={690} h={346} label="Left: 16 TPU chips in a 4 by 4 two-dimensional torus with wrap-around links. Right: a 4 by 4 by 4 cube of 64 chips linked in three directions, connected through an optical circuit switch to other cubes">
      {/* 2D torus: wrap-around stubs on every edge; each right/bottom stub joins the matching left/top stub */}
      {[0, 1, 2, 3].map((r) => {
        const yc = OY + r * SP + CH / 2, xc = OX + r * SP + CH / 2, xR = OX + 3 * SP + CH, yB = OY + 3 * SP + CH;
        const st = { fill: "none", stroke: palette.teal, strokeWidth: 1.6, strokeDasharray: "4 3" } as const;
        return (
          <g key={`w${r}`}>
            <path d={`M${xR} ${yc} C ${xR + 22} ${yc}, ${xR + 22} ${yc - 20}, ${xR + 8} ${yc - 24}`} {...st} />
            <path d={`M${OX} ${yc} C ${OX - 22} ${yc}, ${OX - 22} ${yc - 20}, ${OX - 8} ${yc - 24}`} {...st} />
            <path d={`M${xc} ${yB} C ${xc} ${yB + 22}, ${xc + 20} ${yB + 22}, ${xc + 24} ${yB + 8}`} {...st} />
            <path d={`M${xc} ${OY} C ${xc} ${OY - 22}, ${xc + 20} ${OY - 22}, ${xc + 24} ${OY - 8}`} {...st} />
          </g>
        );
      })}
      {[0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => (
        <g key={`${r}${c}`}>
          {c < 3 && <line x1={OX + c * SP + CH} y1={OY + r * SP + CH / 2} x2={OX + (c + 1) * SP} y2={OY + r * SP + CH / 2} stroke={palette.teal} strokeWidth={2} />}
          {r < 3 && <line x1={OX + c * SP + CH / 2} y1={OY + r * SP + CH} x2={OX + c * SP + CH / 2} y2={OY + (r + 1) * SP} stroke={palette.teal} strokeWidth={2} />}
          <rect x={OX + c * SP} y={OY + r * SP} width={CH} height={CH} rx={4} fill={palette.clay} fillOpacity={0.25} stroke={palette.clay} />
        </g>
      )))}
      <Label x={OX + 104} y={296} size={11} tone="teal">dashed: wrap-around link to the opposite edge</Label>
      <Label x={OX + 104} y={318} size={12} tone="ink" bold>2D torus (v5e, v6e)</Label>
      <Label x={OX + 104} y={334} size={12}>4 links per chip</Label>
      {/* 3D cube */}
      {links.map(([a, b, f], n) => (
        <line key={n} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={palette.teal} strokeWidth={f ? 1.4 : 0.8} opacity={f ? 0.9 : 0.35} />
      ))}
      {[0, 1, 2, 3].flatMap((i) => [0, 1, 2, 3].flatMap((j) => [0, 1, 2, 3].map((k) => {
        const [x, y] = iso(i, j, k);
        const front = i === 3 || j === 3 || k === 3;
        return <circle key={`${i}${j}${k}`} cx={x} cy={y} r={3.6} fill={palette.clay} fillOpacity={front ? 0.9 : 0.35} />;
      })))}
      <Label x={CX} y={CY + 6 * S * 0.5 + 34} size={12} tone="ink" bold>one 4×4×4 cube = 64 chips</Label>
      {/* optical circuit switch */}
      <Blk x={584} y={160} w={98} h={48} tone="plum" lines={["optical", "circuit switch"]} />
      {[[iso(3, 0, 3), 164], [iso(3, 1, 1), 184], [iso(3, 2, 0), 204]].map(([p, y], n) => (
        <path key={n} d={`M${(p as number[])[0]} ${(p as number[])[1]} L582 ${y as number}`} stroke={palette.plum} strokeWidth={3} opacity={0.85} />
      ))}
      {faint(615, 60, 30)}
      {faint(615, 262, 30)}
      <line x1={633} y1={92} x2={633} y2={158} stroke={palette.plum} strokeWidth={3} opacity={0.35} />
      <line x1={633} y1={210} x2={633} y2={250} stroke={palette.plum} strokeWidth={3} opacity={0.35} />
      <Label x={CX + 60} y={318} size={12} tone="ink" bold>3D torus (v4, v5p, Ironwood)</Label>
      <Label x={CX + 60} y={334} size={12}>6 links per chip</Label>
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        The last chapter built a grid of cells that multiplies matrices. A grid alone is not a chip: something must hold the weights, feed the edges,
        catch the sums and do the steps that are not matrix multiplies. This chapter shows what goes around the grid.
      </p>
      <p>
        In 2013, engineers at Google did a worrying calculation. If every Android user spoke to voice search for three minutes a day, running the
        speech-recognition neural networks on the CPUs of the time would require roughly doubling the number of Google&rsquo;s datacentres. Rather than build
        those datacentres, a small team designed a chip in about fifteen months. It was deployed in 2015 and described in a 2017 paper by Norman Jouppi and
        colleagues. They called it the <strong>Tensor Processing Unit</strong>, or TPU.
      </p>
      <p>
        The first TPU was an <em>inference</em> chip, and its heart was the weight-stationary systolic array from <em>How a systolic array computes</em>,
        made enormous: 256 × 256 = 65,536 multiply-accumulate cells. Every later generation, through the Ironwood chips Google calls its first TPU
        &ldquo;for the age of inference&rdquo;, keeps the same core idea. In this chapter you will take the first TPU apart block by block, follow one layer through
        it, discover the bottleneck its designers hit, and then see how the modern TPU and its software grew out of that lesson.
      </p>

      <h2>A chip with one job</h2>
      <p>
        A CPU core spends most of its area on things that make <em>arbitrary</em> programs fast: caches, branch predictors, out-of-order scheduling,
        speculation. A GPU spends a lot on thousands of thread contexts, register files and schedulers. The TPU&rsquo;s designers asked a different question:
        if the program is almost always &ldquo;multiply a big matrix of activations by a big matrix of weights, then apply a simple function&rdquo;, what is the least
        machinery that does it?
      </p>
      <p>
        Their answer has no caches, no branch predictor, no out-of-order execution and no threads. The die area went to arithmetic and to on-chip
        memory instead. In the published floor plan, the matrix unit takes about 24% of the die, the big on-chip buffer about 29%, and control logic only
        about 2%. In a CPU core, control is a much bigger share.
      </p>
      <Analogy title="A factory with one assembly line">
        <p>
          A CPU is a workshop of skilled craftspeople who can build anything, but each one spends much of the day reading instructions and fetching tools.
          The TPU is a factory with one enormous assembly line (the matrix unit), a warehouse beside it (the on-chip buffer), a loading dock (the
          host interface) and a foreman with a short list of orders. It builds one product, matrix multiplications, very cheaply. Ask it to do something
          else and it is slow, or cannot do it at all.
        </p>
      </Analogy>

      <h2>The first TPU, block by block</h2>
      <p>The TPU v1 is a card that plugs into a server&rsquo;s PCIe slot, like a GPU. Follow the data through it:</p>
      <ul>
        <li><strong>Host interface (PCIe Gen3 x16).</strong> The server&rsquo;s CPU sends instructions and input activations to the card and reads results
          back. The TPU never fetches its own instructions; the host pushes them into an instruction buffer.</li>
        <li><strong>Weight memory: 8 GiB of DDR3, about 34 GB/s.</strong> Off-chip DRAM that holds the model&rsquo;s weights. It is read-only during
          inference: weights flow one way, into the chip.</li>
        <li><strong>Weight FIFO.</strong> A small queue, four tiles deep, that stages 256×256 weight tiles on their way from DDR3 into the matrix unit,
          so the next tile is ready the moment the current one is done.</li>
        <li><strong>Matrix Multiply Unit (MXU).</strong> The 256×256 weight-stationary systolic array of 8-bit MACs. Activations enter from the left,
          one row of 256 values per clock tick; partial sums flow down; 256 results come out of the bottom each tick.</li>
        <li><strong>Accumulators: 4 MiB.</strong> 4,096 entries of 256 32-bit sums. Results from the MXU are added here, so a long dot product can be
          built up from many 256-deep tiles (the tiling from the previous chapter).</li>
        <li><strong>Activation unit.</strong> Fixed-function hardware that applies the nonlinearity (ReLU, sigmoid, tanh) and pooling to the accumulated
          sums and converts them back to 8 bits.</li>
        <li><strong>Unified Buffer: 24 MiB of SRAM.</strong> On-chip memory for activations. The output of one layer is written here and becomes the input
          of the next, without leaving the chip.</li>
      </ul>
      <Figure title="A loop around one huge multiplier" caption="Notice the loop: Unified Buffer → MXU → accumulators → activation unit → back to the buffer. Only the weights come in from slow off-chip DRAM, from above.">
        <TpuV1Blocks />
      </Figure>
      <p>
        The instruction set is tiny, about a dozen instructions, and each one does a lot of work. The five that matter are <code>Read_Host_Memory</code>{" "}
        (copy inputs into the Unified Buffer), <code>Read_Weights</code> (start weight tiles flowing into the FIFO), <code>MatrixMultiply</code> (stream
        activations from the buffer through the MXU into the accumulators), <code>Activate</code> (apply the nonlinearity, write back into the buffer) and
        <code> Write_Host_Memory</code> (send results home). A whole fully connected layer is a handful of instructions, and the hardware overlaps them so that
        the MXU stays busy while the next weights arrive.
      </p>

      <h2>Peak speed, by arithmetic</h2>
      <p>
        The MXU has 65,536 cells, each does one multiply and one add per tick, and the clock runs at 700 MHz. Counting the multiply and the add as two
        operations, the peak is
      </p>
      <Tex block>{"65{,}536 \\times 2 \\times 700 \\times 10^6 \\approx 92 \\times 10^{12} \\text{ operations/s} = 92 \\text{ TOPS (INT8)}"}</Tex>
      <p>
        In 2015 that was far beyond any CPU or GPU on 8-bit inference, inside a card with a thermal design power of about 75 W. Google&rsquo;s paper reported the
        TPU running its production workloads 15 to 30 times faster than a contemporary server CPU or GPU, and 30 to 80 times better in performance per
        watt. But the same paper contained a less flattering chart.
      </p>

      <h2>The bottleneck: feeding the weights</h2>
      <p>
        Follow one weight tile. It is 256 × 256 INT8 values, 64 KiB. Reading it from DDR3 at 34 GB/s takes{" "}
        <Tex>{"65{,}536 / (34 \\times 10^9) \\approx 1.9"}</Tex> µs. Once loaded, each row of activations streamed through it takes one tick, 1.43 ns. So the
        MXU only keeps up with the weight memory if about
      </p>
      <Tex block>{"\\frac{1.9 \\,\\mu s}{1.43 \\text{ ns}} \\approx 1{,}350 \\text{ rows}"}</Tex>
      <p>
        stream through each tile before the next one is needed. That number, about 1,350 multiply-accumulates per weight byte, is the TPU v1&rsquo;s ridge point on the
        roofline from <em>The roofline model</em>. Fewer rows than that and the MXU waits for DRAM.
      </p>
      <Figure title="A small batch leaves it idle" caption="Drag the number of rows per weight tile. Below about 1,350 the 92 TOPS matrix unit sits idle waiting for DDR3; notice how little of it a batch of 8 uses.">
        <TileBalance />
      </Figure>
      <p>
        Google&rsquo;s production workloads then were mostly fully connected networks (MLPs, about 61%) and LSTMs (about 29%), with convolutional networks
        only about 5%. MLPs and LSTMs reuse each weight only once per input row, and latency limits (the paper cites a 7 ms 99th-percentile deadline for one
        service) kept batches in the low hundreds. So most applications landed on the sloped, memory-bound part of the roofline. The paper itself observed
        that with GPU-style GDDR5 memory, the same chip would have been far faster.
      </p>
      <Callout title="The lesson of TPU v1">
        <p>
          A huge systolic array is easy to build. Feeding it is the hard part. For inference, the deciding number is how many rows share each weight
          that crosses the memory interface, exactly the quantity that is large in prefill and tiny in decode.
        </p>
      </Callout>
      <Quiz
        q="A TPU v1 runs an MLP layer with a batch of 200 requests. Roughly what fraction of its 92 TOPS can it use, if weight loading is the limit?"
        choices={["About 100%", "About 50%", "About 15%", "About 1%"]}
        answer={2}
        explain={<>Each 64 KiB tile takes about 1.9 µs to load, and 200 rows take 200 × 1.43 ns ≈ 0.29 µs to compute. The MXU is busy about 0.29 / 1.9 ≈ 15% of the time,
          roughly 14 TOPS. Raising the batch helps, until the latency deadline says stop.</>}
      />

      <h2>Determinism: why no caches?</h2>
      <p>
        A cache guesses what data you will need next. When it guesses wrong, a memory access suddenly takes ten times longer. On average, caches are a big
        win. But an inference service is judged by its <em>tail latency</em> (recall <em>Latency, throughput and cost</em>), and occasional slow
        operations are exactly what ruins a 99th percentile.
      </p>
      <p>
        The TPU replaces caches with <strong>software-managed scratchpads</strong>: memories with no hardware guessing, where the compiler decides
        exactly what is stored where and when each copy happens. Every instruction then takes a predictable number of cycles. The compiler can plan the whole
        layer in advance, overlap weight loading with computing, and know how long it will take. This idea, &ldquo;make the hardware simple and predictable,
        and move the intelligence into the compiler&rdquo;, runs through every TPU since, and through Groq&rsquo;s chips in <em>Cerebras, Groq and SambaNova</em>.
      </p>
      <Figure title="The compiler removes the surprises" caption="Notice that the right side has no surprises: every copy is scheduled by the compiler before the compute that needs it, and every bar has a known length.">
        <CacheVsScratchpad />
      </Figure>

      <h2>From inference chip to training pods</h2>
      <p>
        The second generation, TPU v2 (2017), was redesigned for training as well. That changed three things. Training needs floating point, so the MXU became
        a 128×128 array working in <strong>bfloat16</strong>, a 16-bit format with float32&rsquo;s exponent range, which Google introduced (see <em>Floating point: FP32, FP16, BF16, FP8</em>).
        The slow DDR3 was replaced by <strong>HBM</strong> stacked beside the chip, 16 GiB at about 600 GB/s, directly answering v1&rsquo;s bottleneck. And chips were
        wired directly to each other into <strong>pods</strong>.
      </p>
      <p>
        Since then the recipe has been refined rather than replaced. Here are the generations, with per-chip numbers from Google&rsquo;s papers and Cloud TPU
        documentation (dense peak, no sparsity):
      </p>
      <DataTable
        head={["Generation", "Year", "Peak per chip", "HBM per chip", "HBM bandwidth", "Largest pod"]}
        rows={[
          ["TPU v1", "2015", "92 TOPS INT8", "8 GiB DDR3", "34 GB/s", "single card, inference only"],
          ["TPU v2", "2017", "about 45 TFLOP/s BF16", "16 GiB", "about 600 GB/s", "256 chips, 2D torus"],
          ["TPU v3", "2018", "about 123 TFLOP/s BF16", "32 GiB", "about 900 GB/s", "1,024 chips, liquid cooled"],
          ["TPU v4", "2021", "275 TFLOP/s BF16", "32 GiB", "1.2 TB/s", "4,096 chips, 3D torus, optical switches"],
          ["TPU v5e", "2023", "197 TFLOP/s BF16, 393 TOPS INT8", "16 GiB", "819 GB/s", "256 chips, 2D torus"],
          ["TPU v5p", "2023", "459 TFLOP/s BF16", "95 GiB", "2.77 TB/s", "8,960 chips, 3D torus"],
          ["TPU v6e (Trillium)", "2024", "918 TFLOP/s BF16, 1,836 TOPS INT8", "32 GB", "1.64 TB/s", "256 chips, 2D torus"],
          ["TPU7x (Ironwood)", "2025", "2,307 TFLOP/s BF16, 4,614 FP8", "192 GiB", "about 7.4 TB/s", "9,216 chips, 3D torus"],
        ]}
      />
      <p>
        Notice the family split. The &ldquo;e&rdquo; chips (v5e, v6e) are the efficient ones, built for serving and smaller training jobs in pods of 256. The
        &ldquo;p&rdquo; chips and Ironwood are the performance ones, with more HBM and pods of thousands. Ironwood&rsquo;s 192 GiB per chip, comparable to the biggest
        GPUs, is aimed squarely at holding large models and their KV caches for inference.
      </p>

      <h2>Inside a modern TensorCore</h2>
      <p>
        Since v2, each chip contains one or two <strong>TensorCores</strong>. A TensorCore is still a small number of big units, but more programmable than v1&rsquo;s
        fixed pipeline. The v6e documentation, for example, describes one TensorCore per chip containing two 256×256 MXUs, a vector unit and a scalar unit:
      </p>
      <ul>
        <li><strong>MXUs</strong> (several per core: 128×128 up to v5, 256×256 from Trillium on). Weight-stationary systolic arrays taking BF16 (and on newer chips
          INT8 or FP8) inputs and accumulating in FP32. Almost all the FLOPs happen here.</li>
        <li><strong>Vector unit (VPU).</strong> A wide SIMD engine, on v6e 128 lanes × 8 sublanes, for everything that is not a matrix multiply: softmax,
          layer norm, GELU, rotary embeddings, residual adds, type conversions. It is much slower than the MXUs in raw FLOP/s.</li>
        <li><strong>Scalar unit.</strong> A simple processor that runs the control flow, computes addresses and issues the very wide instructions (VLIW
          bundles) that drive the MXUs, VPU and memory copies in parallel.</li>
        <li><strong>Vector memory (VMEM)</strong> and other on-chip scratchpads. Software-managed SRAM, the descendant of v1&rsquo;s Unified Buffer. The
          compiler moves tiles between HBM and VMEM with explicit DMA.</li>
        <li><strong>HBM</strong> outside the core, and since v4 <strong>SparseCores</strong>: small dataflow processors that speed up the huge embedding
          lookups of recommendation models.</li>
      </ul>
      <Figure title="Two huge multipliers and a planned path" caption="Notice the hierarchy HBM → VMEM → MXUs and VPU, with every copy planned by the compiler, and how the two MXUs dwarf the other units.">
        <ModernTensorCore />
      </Figure>
      <p>
        The split between the MXU and the VPU matters for performance. In a transformer layer, the matrix multiplies are big and run on the MXUs at nearly full
        speed; the element-wise work is small in FLOPs but runs on the much slower VPU. If the compiler leaves softmax or normalisation as separate passes over HBM,
        they can take a surprising share of the time. Fusing them into the matrix multiply&rsquo;s output, while the tile is still in VMEM, is one of the main things the
        TPU compiler does.
      </p>

      <h2>Same roofline, same decode problem</h2>
      <p>
        HBM fixed v1&rsquo;s worst bottleneck, but the compute grew even faster. A v5e has a ridge point of 197 TFLOP/s ÷ 819 GB/s ≈ 240 FLOP/byte, close to an H100&rsquo;s
        295. From <em>Why decode is memory-bound</em> you know that a decode step with batch <Tex>{"B"}</Tex> does about <Tex>{"B"}</Tex> FLOPs per byte of BF16 weights read. So a TPU,
        like a GPU, only uses its matrix units fully during decode when hundreds of sequences share each weight read.
      </p>
      <Figure title="Every TPU needs a batch in the hundreds" caption="Pick a chip and drag the decode batch. Notice that every generation needs a batch in the hundreds before the MXUs, rather than HBM, set the pace.">
        <DecodeRidge />
      </Figure>
      <p>
        This is why everything in Part E, from continuous batching to disaggregated prefill and decode, applies to TPUs too. Serving systems such as vLLM&rsquo;s TPU
        backend and Google&rsquo;s JetStream run the same playbook: big batches, a paged KV cache, and separate treatment of prefill and decode.
      </p>

      <h2>Shapes matter: padding to the array</h2>
      <p>
        An MXU is 128 or 256 cells wide. If a matrix dimension is not a multiple of that, the compiler pads it with zeros, and the padded cells do useless work.
        A head dimension of 64 fills only half of a 128-wide array in that direction; a hidden size of 4,096 fills it exactly. The TPU performance guide
        accordingly recommends batch sizes and feature dimensions that are multiples of 128 (and of 8 for some other dimensions).
      </p>
      <Figure title="One past the edge wastes almost half" caption="Set a 128-wide MXU and a dimension of 100, then 129. Notice the cliff: one element past a multiple of the array side costs a whole extra tile.">
        <Padding />
      </Figure>
      <Callout kind="warn" title="Padding hides in surprising places">
        <p>
          A batch of 1 in decode is the extreme case: the token dimension is padded from 1 to a full tile, so most of the MXU multiplies zeros. Small vocabularies,
          odd numbers of attention heads per chip after sharding, and LoRA adapters with rank 8 or 16 all leave cells idle the same way.
        </p>
      </Callout>

      <h2>The compiler is half the chip: JAX and XLA</h2>
      <p>
        Nobody programs a TPU instruction by instruction. You write a model in <strong>JAX</strong>, Google&rsquo;s Python library for array math (or in PyTorch, through PyTorch/XLA), and the
        <strong> XLA</strong> compiler turns the whole computation graph into one TPU program. Because the hardware is predictable, XLA can decide tiling,
        data placement, fusion and overlap of DMA with computation ahead of time.
      </p>
      <Code title="JAX: a transformer MLP block, compiled by XLA for the TPU">{`import jax, jax.numpy as jnp

@jax.jit                                   # trace once, compile the whole function with XLA
def mlp(x, w_gate, w_up, w_down):
    h = jax.nn.silu(x @ w_gate) * (x @ w_up)   # matmuls -> MXU, silu and * -> VPU, fused
    return h @ w_down

x = jnp.ones((2048, 4096), jnp.bfloat16)        # 2,048 tokens: a multiple of 128
w_gate = w_up = jnp.ones((4096, 14336), jnp.bfloat16)
w_down = jnp.ones((14336, 4096), jnp.bfloat16)

print(mlp.lower(x, w_gate, w_up, w_down).as_text()[:800])  # the operation list handed to XLA
y = mlp(x, w_gate, w_up, w_down)                            # runs on the TPU`}</Code>
      <p>
        Every shape in that example is a multiple of 128, so the MXUs are fully used. XLA fuses the SiLU and the multiply into the output of the matmuls, so the
        14,336-wide intermediate is never written to HBM and read back.
      </p>
      <p>
        When XLA&rsquo;s choices are not good enough, for example for a new attention variant, you can write a kernel yourself with <strong>Pallas</strong>, JAX&rsquo;s
        kernel language. You describe how the arrays are cut into blocks and what happens to one block; Pallas generates the DMA between HBM and VMEM:
      </p>
      <Code title="Pallas: a tiled matmul kernel (sketch)">{`from jax.experimental import pallas as pl

def kernel(x_ref, w_ref, o_ref):          # refs point at blocks already in VMEM
    o_ref[...] = jnp.dot(x_ref[...], w_ref[...],
                         preferred_element_type=jnp.float32).astype(o_ref.dtype)

def matmul(x, w, bm=512, bn=512):
    M, K = x.shape; _, N = w.shape
    return pl.pallas_call(
        kernel,
        out_shape=jax.ShapeDtypeStruct((M, N), x.dtype),
        grid=(M // bm, N // bn),                       # one program per output block
        in_specs=[pl.BlockSpec((bm, K), lambda i, j: (i, 0)),
                  pl.BlockSpec((K, bn), lambda i, j: (0, j))],
        out_specs=pl.BlockSpec((bm, bn), lambda i, j: (i, j)),
    )(x, w)`}</Code>
      <p>
        If that looks like the tiled GEMM from <em>Making a matrix multiply fast</em>, it should: the same idea of staging blocks in fast on-chip memory, with the
        array doing the inner products. The lesson <em>From model to fast code</em>, later in this part, opens up XLA and its GPU cousins.
      </p>

      <h2>Scaling out: the inter-chip interconnect</h2>
      <p>
        Large models do not fit on one chip, so TPUs are joined by a dedicated <strong>inter-chip interconnect (ICI)</strong>. Each chip has a few ICI links
        (four on v5e and v6e, six on Ironwood at 200 GB/s each) that connect it directly to its neighbours, with no network switch in between. The chips form a 2D
        torus (a grid whose edges wrap around) or, on v4, v5p and Ironwood, a 3D torus built from 4×4×4 cubes. From v4 onwards, <strong>optical circuit switches</strong>{" "}
        rewire which cubes connect to which, so a pod can be carved into slices of different shapes and a failed cube can be routed around.
      </p>
      <Picture3D scene="torus" title="No chip is ever at the edge" caption="Drag the cube to turn it. One 4 × 4 × 4 cube of chips. Pick any chip and count its six links. No chip is ever at an edge, because each line wraps around." />
      <Figure title="Every chip has neighbours on all sides" caption="Notice that every chip has a direct link to each neighbour, including across the wrapped edges. Collectives such as all-reduce run over these links.">
        <TpuTorus />
      </Figure>
      <p>
        In JAX you describe the chips as a named mesh and say how each array is split across it; XLA inserts the collectives (from <em>Collectives and NCCL</em>)
        over ICI:
      </p>
      <Code title="JAX: tensor parallelism over 8 chips">{`from jax.sharding import NamedSharding, PartitionSpec as P

mesh = jax.make_mesh((2, 4), ("data", "model"))          # 8 chips as a 2×4 mesh
w_up = jax.device_put(w_up, NamedSharding(mesh, P(None, "model")))   # split columns
x    = jax.device_put(x,    NamedSharding(mesh, P("data", None)))    # split tokens
y = mlp(x, w_gate, w_up, w_down)   # XLA adds the all-gathers / reduce-scatters`}</Code>
      <Picture>
        <p>
          A TPU is a weight-stationary systolic array, made huge, surrounded by just enough to keep it fed: software-managed SRAM instead of caches, a vector unit
          for the non-matmul work, HBM for bandwidth, and direct links to its neighbours. The hardware is simple and predictable; the compiler does the
          planning. Its speed on any model depends on two questions: are the shapes multiples of the array, and do enough rows share each weight read?
        </p>
      </Picture>

      <h2>TPU versus GPU, briefly</h2>
      <DataTable
        head={["", "TPU (v5e to Ironwood)", "NVIDIA GPU (H100 class)"]}
        rows={[
          ["Matrix engine", "A few large systolic MXUs per core (128×128 or 256×256)", "Hundreds of small tensor cores, one per SM sub-partition"],
          ["On-chip memory", "Software-managed scratchpads (VMEM), planned by the compiler", "Registers, shared memory and L1/L2 caches"],
          ["Programming model", "JAX/PyTorch → XLA; Pallas for custom kernels", "CUDA, cuBLAS, Triton; very flexible threads"],
          ["Scale-out", "ICI torus inside a pod, optical switching", "NVLink domain, then InfiniBand or Ethernet"],
          ["Strength", "Large regular matmuls, predictable latency, pod-scale collectives", "Flexibility: odd shapes, new ops, huge software ecosystem"],
        ]}
      />
      <p>
        Neither design wins everywhere. The deeper comparison, including AWS Trainium (also systolic) and the software lock-in question, comes later in this part, in <em>TPUs, Inferentia,
        Trainium and Gaudi</em> and <em>Software stacks and lock-in</em>.
      </p>
      <Quiz
        q="You serve a model on TPU v6e and the profile shows the MXUs are busy only 5% of the time during decode, with batch 16. Which change is most likely to raise MXU utilisation?"
        choices={[
          "Switch from BF16 to FP32 so each multiply does more work",
          "Raise the decode batch so more sequences share each weight read",
          "Use a smaller hidden size, such as 4,000 instead of 4,096",
          "Move softmax from the VPU to the scalar unit",
        ]}
        answer={1}
        explain={<>At batch 16 the step does about 16 FLOPs per weight byte, far below v6e&rsquo;s ridge of about 560, so the chip waits on HBM. More sequences per step raise the
          intensity. FP32 doubles the bytes, 4,000 is not a multiple of 256 and wastes cells, and the scalar unit is not built for math.</>}
      />

      <Recap items={[
        <>The first TPU (2015) was an inference card built around one 256×256 INT8 weight-stationary systolic array: 65,536 MACs at 700 MHz, about 92 TOPS.</>,
        <>Its weakness was feeding weights from 34 GB/s DDR3: about 1,350 rows had to share each weight tile to keep the array busy, so most MLP and LSTM workloads were memory-bound.</>,
        <>TPUs replace caches with software-managed scratchpads so every operation has predictable timing, and rely on the XLA compiler to plan tiling, fusion and data movement.</>,
        <>Later generations added bfloat16, HBM, several MXUs plus a vector unit per TensorCore, and pods of up to thousands of chips joined by a direct ICI torus.</>,
        <>On a TPU, as on a GPU, decode needs batches in the hundreds to use the matrix units, and dimensions should be multiples of the array side (128 or 256).</>,
      ]} />
      <p>
        You now know how a grid of cells multiplies matrices, and what a whole chip needs around the grid to keep it busy. The TPU keeps its weights still, but
        that was a choice.
      </p>
      <p>Next: <em>Weight, output, input and row stationary</em>, which compares the choices of what stays still and counts what each one costs.</p>
    </>
  );
}
