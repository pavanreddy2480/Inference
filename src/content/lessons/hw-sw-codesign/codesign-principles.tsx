"use client";
import { useState } from "react";
import {
  Callout, Code, DataTable, Figure, Slider, Stats, Choice, Tex, Analogy, Picture, Recap, Quiz, Svg, Box, Arrow, Label, palette, type Tone,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * 1. Softmax exponentials vs attention matmuls, per score element.
 * Each score needs 2·d FLOPs for Q·K and 2·d FLOPs for P·V, and one exp.
 * H100 SXM: 989 TFLOP/s dense BF16, 1979 dense FP8, about 3.9 TFLOP/s for
 * special functions such as exp (FlashAttention-3 paper). Blackwell Ultra
 * roughly doubles exp throughput over Blackwell (NVIDIA blog); the
 * "2× exp" option models that idea on H100 numbers, illustratively.
 * ------------------------------------------------------------------------- */
function ExpVsMatmul() {
  const [d, setD] = useState(128);
  const [prec, setPrec] = useState<"bf16" | "fp8">("bf16");
  const [expBoost, setExpBoost] = useState<"1" | "2">("1");
  const mm = prec === "bf16" ? 989e12 : 1979e12;
  const ex = 3.9e12 * (expBoost === "2" ? 2 : 1);
  const tMM = (4 * d) / mm;
  const tEx = 1 / ex;
  const ratio = tEx / tMM;
  const ps = (t: number) => `${(t * 1e15).toFixed(2)} fs`;
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Head dimension d" value={d} min={32} max={256} step={32} onChange={setD} />
        <Choice label="Matmul precision" value={prec} onChange={setPrec} options={[{ value: "bf16", label: "BF16 (989 TFLOP/s)" }, { value: "fp8", label: "FP8 (1,979 TFLOP/s)" }]} />
        <Choice label="Exponential units" value={expBoost} onChange={setExpBoost} options={[{ value: "1", label: "H100 (≈3.9 TFLOP/s)" }, { value: "2", label: "doubled, Blackwell Ultra style" }]} />
      </div>
      <Stats items={[
        ["Matmul FLOPs per score (4·d)", String(4 * d)],
        ["Matmul time per score", ps(tMM)],
        ["exp time per score", ps(tEx)],
        ["exp time ÷ matmul time", `${(ratio * 100).toFixed(0)}%`],
      ]} />
      <p className="mt-2 font-sans text-sm text-muted">
        {ratio >= 0.9
          ? "The exponentials take as long as the matmuls: the tensor cores would sit idle half the time unless the two overlap perfectly."
          : ratio >= 0.4
            ? "The exponentials are a big fraction of the matmul time: hiding them needs careful overlap, as FlashAttention-3 does."
            : "The exponentials are a small fraction: overlapping them with the matmuls is easy."}
        {" "}Peak rates, per score element, ignoring memory; a rough model.
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Wave quantization: a GEMM split into 128×128 output tiles on 132 SMs (H100 SXM).
 * Each SM computes one tile at a time; the last wave may be mostly empty.
 * ------------------------------------------------------------------------- */
function Waves() {
  const [n, setN] = useState(2112);
  const M = 1024, TILE = 128, SMS = 132;
  const tilesM = M / TILE;
  const tilesN = Math.ceil(n / TILE);
  const tiles = tilesM * tilesN;
  const waves = Math.ceil(tiles / SMS);
  const eff = tiles / (waves * SMS);
  const last = tiles - (waves - 1) * SMS;
  return (
    <div>
      <Slider label="N (output columns), with M = 1,024" value={n} min={128} max={8192} step={64} onChange={setN} />
      <Stats items={[
        ["Tiles of 128 × 128", `${tilesM} × ${tilesN} = ${tiles}`],
        ["Waves on 132 SMs", String(waves)],
        ["Tiles in the last wave", `${last} of 132`],
        ["SM time doing useful work", `${(eff * 100).toFixed(0)}%`],
      ]} />
      <p className="mt-2 font-sans text-sm text-muted">Simplified: one tile per SM at a time, equal time per tile, partial edge tiles counted as full. Real libraries pick other tile shapes to soften this.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Static figures.
 * ------------------------------------------------------------------------- */

/* The co-design loop. */
function CodesignLoop() {
  return (
    <Svg w={660} h={300} label="A loop between models and chips: workloads reveal bottlenecks that become new chip units, and chips reward shapes and formats that models adopt">
      <path d="M150,108 Q330,20 510,108" fill="none" stroke={palette.clay} strokeWidth={2} markerEnd="url(#arrow)" />
      <Label x={330} y={22} size={12} tone="ink" bold>workloads reveal bottlenecks → new units</Label>
      <Label x={330} y={38} size={11}>tensor cores, FP8/FP4, 2:4 sparsity, faster exp, more SRAM</Label>
      <Box x={40} y={112} w={210} h={76} label="Models and algorithms" tone="clay" fill size={14} />
      <Box x={410} y={112} w={210} h={76} label="Chips" tone="blue" fill size={14} />
      <path d="M510,192 Q330,280 150,192" fill="none" stroke={palette.blue} strokeWidth={2} markerEnd="url(#arrow)" />
      <Label x={330} y={262} size={12} tone="ink" bold>chips reward some shapes and formats → models adopt them</Label>
      <Label x={330} y={278} size={11}>head dim 128, padded vocab, FP8 weights, FlashAttention tiles, GQA/MLA</Label>
      <circle cx={330} cy={140} r={22} fill={palette.card} stroke={palette.plum} strokeWidth={1.6} />
      <line x1={330} y1={140} x2={330} y2={124} stroke={palette.plum} strokeWidth={2} />
      <line x1={330} y1={140} x2={342} y2={146} stroke={palette.plum} strokeWidth={2} />
      <Label x={330} y={182} size={11} tone="ink">chip: years</Label>
      <Label x={330} y={196} size={11} tone="ink">model: months</Label>
    </Svg>
  );
}

/* Wave quantization: grids of 132 SMs per wave. */
function SmWave({ x, y, busy }: { x: number; y: number; busy: number }) {
  const c = 12;
  return (
    <g>
      {Array.from({ length: 132 }).map((_, i) => (
        <rect key={i} x={x + (i % 12) * c} y={y + Math.floor(i / 12) * c} width={c - 2} height={c - 2} rx={2}
          fill={i < busy ? palette.clay : palette.sunken} fillOpacity={i < busy ? 0.6 : 1} stroke={palette.line} strokeWidth={0.6} />
      ))}
    </g>
  );
}

function WaveQuant() {
  const Y = 50;
  return (
    <Svg w={660} h={252} label="128 tiles fit one wave on 132 SMs; 136 tiles need a second wave in which only 4 SMs work">
      <Label x={116} y={20} size={12} tone="ink" bold>128 tiles</Label>
      <Label x={116} y={38} size={11}>wave 1</Label>
      <SmWave x={44} y={Y} busy={128} />
      <Label x={116} y={200} size={12} tone="sage" bold>1 wave, 97% busy</Label>
      <line x1={240} x2={240} y1={14} y2={244} stroke={palette.line} strokeWidth={0.8} />
      <Label x={485} y={20} size={12} tone="ink" bold>136 tiles</Label>
      <Label x={391} y={38} size={11}>wave 1</Label>
      <SmWave x={320} y={Y} busy={132} />
      <Label x={579} y={38} size={11}>wave 2</Label>
      <SmWave x={508} y={Y} busy={4} />
      <Label x={485} y={200} size={12} tone="clay" bold>2 waves, 52% busy</Label>
      <Arrow x1={44} y1={222} x2={188} y2={222} />
      <Label x={116} y={242} size={11}>time: 1 wave</Label>
      <Arrow x1={320} y1={222} x2={650} y2={222} />
      <line x1={316} x2={316} y1={216} y2={228} stroke={palette.muted} />
      <line x1={485} x2={485} y1={216} y2={228} stroke={palette.muted} />
      <Label x={485} y={242} size={11}>time: 2 waves, for 6% more work</Label>
    </Svg>
  );
}

/* Tensor cores waiting for exponentials: three schedules of one attention tile loop. */
type Blk = { lane: 0 | 1 | 2; s: number; e: number; t?: string; op?: number };
const U = 58, TX = 120, WIN = 9;

function schedule(v: "A" | "B" | "C"): Blk[] {
  const b: Blk[] = [];
  if (v === "A") for (let s = 0; s < WIN; s += 3) {
    b.push({ lane: 2, s, e: s + 0.4 }, { lane: 0, s, e: s + 1, t: "QKᵀ" }, { lane: 1, s: s + 1, e: s + 2, t: "exp" }, { lane: 0, s: s + 2, e: s + 3, t: "PV" });
  }
  if (v === "B") for (let s = 0; s < WIN; s += 2) {
    b.push({ lane: 2, s, e: s + 0.4 }, { lane: 0, s, e: s + 0.5 }, { lane: 1, s: s + 0.5, e: s + 1.5, t: "exp" }, { lane: 0, s: s + 1.5, e: s + 2 });
  }
  if (v === "C") for (let s = 0; s < WIN; s += 2) {
    b.push(
      { lane: 2, s, e: s + 0.3 }, { lane: 2, s: s + 0.5, e: s + 0.8 },
      { lane: 0, s, e: s + 0.5, op: 1 }, { lane: 0, s: s + 0.5, e: s + 1, op: 2 }, { lane: 0, s: s + 1, e: s + 1.5, op: 1 }, { lane: 0, s: s + 1.5, e: s + 2, op: 2 },
      { lane: 1, s: s + 0.5, e: s + 1, op: 1 }, { lane: 1, s: s + 1, e: s + 1.5, op: 2 },
    );
  }
  return b.filter((x) => x.s < WIN).map((x) => ({ ...x, e: Math.min(x.e, WIN) }));
}

const LANES: { n: string; tone: Tone }[] = [{ n: "tensor cores", tone: "clay" }, { n: "exp unit (SFU)", tone: "plum" }, { n: "memory", tone: "ochre" }];

function UnitTimeline({ y, v, title }: { y: number; v: "A" | "B" | "C"; title: string }) {
  return (
    <g>
      <Label x={TX} y={y} anchor="start" size={12} tone="ink" bold>{title}</Label>
      {LANES.map((l, i) => (
        <g key={l.n}>
          <Label x={TX - 8} y={y + 24 + i * 22} anchor="end" size={11}>{l.n}</Label>
          <rect x={TX} y={y + 11 + i * 22} width={WIN * U} height={18} rx={3} fill={palette.sunken} />
        </g>
      ))}
      {schedule(v).map((b, i) => {
        const x = +(TX + b.s * U + 1).toFixed(1), w = +((b.e - b.s) * U - 2).toFixed(1);
        return (
          <g key={i}>
            <rect x={x} y={y + 11 + b.lane * 22} width={w} height={18} rx={3} fill={palette[LANES[b.lane].tone]}
              fillOpacity={b.op === 2 ? 0.32 : 0.62} stroke={palette[LANES[b.lane].tone]} strokeWidth={0.8} />
            {b.t && w >= 40 && <Label x={+(x + w / 2).toFixed(1)} y={y + 24 + b.lane * 22} size={11} tone="ink">{b.t}</Label>}
          </g>
        );
      })}
    </g>
  );
}

function UnitBalance() {
  return (
    <Svg w={660} h={372} label="Three timelines of tensor cores, exp unit and memory in an attention loop: BF16 without overlap, FP8, and FP8 with doubled exp units and two warp groups overlapping">
      <UnitTimeline y={18} v="A" title="A · BF16, no overlap: tensor cores busy 67%" />
      <UnitTimeline y={128} v="B" title="B · FP8: matmuls twice as fast, tensor cores busy 50%" />
      <UnitTimeline y={238} v="C" title="C · FP8 + 2× exp, two warp groups ping-pong: busy ≈ 100%" />
      <Arrow x1={TX} y1={334} x2={TX + WIN * U} y2={334} />
      <Label x={TX + WIN * U} y={328} anchor="end" size={11}>time (one unit = one BF16 QKᵀ)</Label>
      <rect x={TX} y={348} width={12} height={12} rx={2} fill={palette.clay} fillOpacity={0.62} />
      <rect x={TX + 14} y={348} width={12} height={12} rx={2} fill={palette.clay} fillOpacity={0.32} />
      <Label x={TX + 32} y={358} anchor="start" size={11}>in C: dark = warp group 1, light = warp group 2</Label>
    </Svg>
  );
}

/* Flexibility versus efficiency. */
const CHIPS = ["CPU", "GPU", "TPU-style", "ASIC"];
const FLEX_X0 = 80, FLEX_X1 = 620, FLEX_BASE = 236;
const curve = (f: (t: number) => number) =>
  Array.from({ length: 41 }, (_, i) => {
    const t = i / 40;
    return `${i ? "L" : "M"}${(FLEX_X0 + t * (FLEX_X1 - FLEX_X0)).toFixed(1)},${(FLEX_BASE - 140 * f(t)).toFixed(1)}`;
  }).join(" ");
const effF = (t: number) => Math.pow(t, 0.6);
const riskF = (t: number) => Math.pow(t, 2.2);

function FlexEfficiency() {
  const cx = (i: number) => 110 + i * 150;
  const tOf = (x: number) => (x - FLEX_X0) / (FLEX_X1 - FLEX_X0);
  return (
    <Svg w={660} h={350} label="Chips placed from flexible to specialized: efficiency on today's models rises to the right, and so does the risk of becoming obsolete">
      <rect x={200} y={14} width={300} height={14} rx={4} fill={palette.blue} fillOpacity={0.4} stroke={palette.blue} />
      <Label x={192} y={25} anchor="end" size={11} tone="ink">chip design ≈ years</Label>
      <rect x={200} y={36} width={50} height={14} rx={4} fill={palette.clay} fillOpacity={0.5} stroke={palette.clay} />
      <Label x={192} y={47} anchor="end" size={11} tone="ink">new model architecture ≈ months</Label>
      <line x1={FLEX_X0} x2={FLEX_X1} y1={FLEX_BASE} y2={FLEX_BASE} stroke={palette.line} />
      <path d={curve(effF)} fill="none" stroke={palette.sage} strokeWidth={2.4} />
      <path d={curve(riskF)} fill="none" stroke={palette.clay} strokeWidth={2.4} />
      {CHIPS.map((_, i) => (
        <g key={i}>
          <circle cx={cx(i)} cy={+(FLEX_BASE - 140 * effF(tOf(cx(i)))).toFixed(1)} r={4} fill={palette.sage} />
          <circle cx={cx(i)} cy={+(FLEX_BASE - 140 * riskF(tOf(cx(i)))).toFixed(1)} r={4} fill={palette.clay} />
        </g>
      ))}
      <Label x={90} y={96} anchor="start" size={12} tone="sage" bold>efficiency on today’s models (TOPS/W)</Label>
      <Label x={630} y={214} anchor="end" size={12} tone="clay" bold>risk of being obsolete when models change</Label>
      {CHIPS.map((c, i) => (
        <g key={c}>
          {[-20, -8, 4, 16].map((d) => (
            <g key={d}>
              <line x1={cx(i) + d + 2} x2={cx(i) + d + 2} y1={248} y2={254} stroke={palette.muted} />
              <line x1={cx(i) + d + 2} x2={cx(i) + d + 2} y1={286} y2={292} stroke={palette.muted} />
            </g>
          ))}
          <rect x={cx(i) - 36} y={254} width={72} height={32} rx={5} fill={palette.card} stroke={palette.muted} strokeWidth={1.4} />
          <Label x={cx(i)} y={274} size={11} tone="ink" bold>{c}</Label>
        </g>
      ))}
      <line x1={40} x2={620} y1={310} y2={310} stroke={palette.muted} strokeWidth={1.8} markerEnd="url(#arrow)" markerStart="url(#arrow)" />
      <Label x={40} y={332} anchor="start" size={12} tone="ink" bold>flexible</Label>
      <Label x={620} y={332} anchor="end" size={12} tone="ink" bold>specialized</Label>
      <Label x={330} y={332} size={11}>every point is a bet; programmability is insurance</Label>
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Until now this part took the model as fixed and asked which chip, layout and compiler would run it best. What if you may change both the model and the chip?
      </p>
      <p>
        In February 2023 Andrej Karpathy reported that the most dramatic speed-up he had found for his small GPT training code, about 25%, came from one
        change: making the vocabulary size 50,304 instead of 50,257. The extra 47 tokens are never used. They only make one matrix dimension a multiple of 64,
        and that lets the GPU use faster kernels with fewer wasted lanes. The model changed a number to suit the chip.
      </p>
      <p>
        Two years later NVIDIA’s Blackwell Ultra GPU roughly doubled the speed of one small unit, the one that computes exponentials, because the softmax inside
        attention had become a bottleneck next to ever-faster tensor cores. The chip changed to suit the model.
      </p>
      <p>
        Both are <strong>hardware-software co-design</strong>: shaping the algorithm, the model and the chip together instead of one after the other. You have
        met many examples already in this course. This chapter pulls them together into a handful of principles, with worked numbers for each, so that you
        can look at a new model or a new chip and predict where the next co-design win will come from.
      </p>

      <h2>Two arrows, one loop</h2>
      <p>Co-design runs in both directions, and each direction feeds the other:</p>
      <ul>
        <li><strong>Software adapts to hardware.</strong> Pick shapes, formats and algorithms the existing chip runs well: padded vocabularies, head
          dimensions of 64 or 128, FlashAttention’s tiles sized to fit on-chip SRAM, weights quantized to a format the tensor cores support.</li>
        <li><strong>Hardware adapts to software.</strong> Add units for the operations models actually spend time on: tensor cores for matmuls, FP8 and FP4
          datatypes for quantized models, structured-sparsity support, more SRAM, faster exponentials.</li>
      </ul>
      <p>
        The loop then turns. A chip with fast FP8 makes FP8 training worth researching; FP8 models make the next chip’s FP4 support worth the silicon; and so
        on. The rest of the chapter is about how to reason inside that loop.
      </p>
      <Figure title="Models shape chips, and chips shape models" caption="Notice that this is a loop, not a one-way street: models shape the next chips, and chips shape the next models. The two sides move at very different speeds.">
        <CodesignLoop />
      </Figure>

      <h2>Principle 1: find the bottleneck before you change anything</h2>
      <p>
        Every co-design decision starts with the question from <em>The roofline model</em>: is this work limited by arithmetic or by bytes? (Reminder: if
        the FLOPs per byte moved is below the chip’s ridge point, about 295 on an H100 in BF16, memory sets the speed.) The answer decides which tricks can
        possibly help.
      </p>
      <h3>A worked example: 2:4 sparsity in prefill and decode</h3>
      <p>
        Recall from <em>2:4 structured sparsity</em> that sparse tensor cores skip half the weights and can run a matmul up to 2× faster. Is that 2× on the
        whole model? Apply Amdahl’s law (from <em>Doing many things at once</em>): if a fraction <Tex>{"p"}</Tex> of the time speeds up by <Tex>{"s"}</Tex>,
        the total speed-up is
      </p>
      <Tex block>{"\\text{speed-up} = \\frac{1}{(1 - p) + p / s}"}</Tex>
      <p>
        In a compute-bound prefill, suppose the linear layers take 70% of the time and attention, norms and everything else take 30%. With <Tex>{"s = 2"}</Tex>:{" "}
        <Tex>{"1 / (0.3 + 0.35) \\approx 1.54\\times"}</Tex>, not 2×. In practice sparse kernels rarely reach the full 2×, so the real gain is smaller still.
      </p>
      <p>
        Now decode at batch 1, which is memory-bound (<em>Why decode is memory-bound</em>). Faster arithmetic does nothing there; what matters is bytes. A 2:4
        weight in FP16 stores half the values (16 bits each) plus 2 bits of index per kept value, so per original weight it costs{" "}
        <Tex>{"0.5 \\times 16 + 0.5 \\times 2 = 9"}</Tex> bits instead of 16. Decode could get up to <Tex>{"16/9 \\approx 1.8\\times"}</Tex> faster, but only
        because the weights got smaller, the same reason 8-bit quantization helps. The hardware feature built to save FLOPs pays off in decode by saving bytes.
      </p>
      <Callout kind="warn" title="A feature only helps the bottleneck it attacks">
        Faster math does nothing for a memory-bound step, and smaller weights do little for a compute-bound one. Before adopting a format, a sparsity pattern or a
        new chip feature, ask which resource it saves and whether that resource is the one you are short of.
      </Callout>

      <h2>Principle 2: give the hardware shapes it likes</h2>
      <p>
        Matrix hardware works in fixed-size pieces. A tensor-core instruction multiplies small tiles (for example 16 × 8 × 16 in FP16); a GEMM kernel splits
        the output into larger tiles, such as 128 × 128, and hands one to each streaming multiprocessor (SM). Dimensions that are not multiples of these sizes
        leave lanes and tiles partly empty. That is the whole story of Karpathy’s vocabulary: 50,257 is odd, so the output layer hit padded, slower kernel paths;
        50,304 = 64 × 786 runs cleanly. It is also why model dimensions are nearly always multiples of 64 or 128: hidden sizes of 4,096 or 8,192, head dimensions of 128.
      </p>
      <h3>Wave quantization</h3>
      <p>
        There is a second, larger effect, the one you met in <em>What compilers speed up</em>. An H100 SXM has 132 SMs. If a matmul has 133 output tiles, the first 132 run together in one <strong>wave</strong>,
        and then one SM computes the last tile while 131 sit idle: the matmul takes two waves for barely more than one wave of work. Work it out for an output of
        1,024 × 2,112: that is 8 × 17 = 136 tiles, so two waves, and the SMs are busy only <Tex>{"136 / 264 \\approx 52\\%"}</Tex> of the time. Shrink N to
        2,048 and you get 128 tiles in one wave, at 97%.
      </p>
      <Figure title="Just past the edge, the work drops" caption="Slide N and watch the useful-work percentage jump around. Notice the cliffs just past 2,048 and 4,224 columns, where a handful of tiles spill into a new wave. Model designers and kernel writers both choose sizes to stay on the right side of these cliffs.">
        <Waves />
      </Figure>
      <Figure title="A little more work, twice the time" caption="Notice that 136 tiles, only 6% more work than 128, take twice as long: the second wave keeps 4 SMs busy and leaves 128 idle.">
        <WaveQuant />
      </Figure>

      <h2>Principle 3: move fewer bytes, in a form the chip can use</h2>
      <p>
        Most of inference is limited by memory traffic: weights in decode, the KV cache in long contexts. So the richest co-design seam is shrinking the
        bytes, but only in ways the hardware can consume directly. Two examples show both arrows at work.
      </p>
      <h3>Number formats designed with the silicon in mind</h3>
      <p>
        Part D covered the formats (<em>Low-bit number formats: FP8, MXFP4, NVFP4</em>). Look at them now as co-design. A 4-bit value alone cannot cover the
        range of real weights, so groups of values share a scale. The choices of group size and scale format are hardware choices:
      </p>
      <DataTable
        head={["Format", "Elements per scale", "Scale format", "Why that choice"]}
        rows={[
          ["MXFP4 (OCP microscaling)", "32", "E8M0: a pure power of two", "applying the scale is an exponent add, almost free in hardware"],
          ["NVFP4 (Blackwell)", "16", "FP8 E4M3, plus one FP32 scale per tensor", "smaller groups and a finer scale track outliers better, for a little more metadata"],
        ]}
      />
      <p>
        MXFP4 costs <Tex>{"4 + 8/32 = 4.25"}</Tex> bits per value, NVFP4 <Tex>{"4 + 8/16 = 4.5"}</Tex>. Both decisions only make sense together with a tensor
        core that reads the blocks and applies the scales inside the multiply; without that, the format saves memory but every value must be unpacked in software first.
      </p>
      <p>
        The arrow also points back at the chip. DeepSeek trained V3 in FP8 on Hopper GPUs and found that the tensor cores’ FP8 accumulation keeps only about 13
        fraction bits (accumulating into a 22-bit format) rather than full FP32. Their workaround was to copy partial sums out to FP32 on the ordinary CUDA cores
        every 128 elements along K. In their ISCA 2025 paper they asked hardware designers for full-precision or configurable accumulation in future chips: a
        model team writing the chip’s next specification.
      </p>
      <h3>Model architectures shaped by memory</h3>
      <p>
        The KV cache is bytes that grow with every token (<em>The KV cache</em>), so architectures now compete on how few bytes per token they store. DeepSeek’s
        paper compares per-token KV cache size in BF16:
      </p>
      <DataTable
        head={["Model", "Attention", "KV cache per token", "Relative"]}
        rows={[
          ["DeepSeek-V3", "MLA (latent compression)", "about 70 KB", "1×"],
          ["Qwen-2.5 72B", "GQA", "about 328 KB", "4.7×"],
          ["Llama 3.1 405B", "GQA", "about 516 KB", "7.3×"],
        ]}
      />
      <p>
        At a 32,000-token context that is about 2.2 GB per sequence for DeepSeek-V3 against about 16.5 GB for Llama 3.1 405B. The design choice
        (<em>Multi-head latent attention (MLA)</em>) was made because the hardware’s scarce resource is HBM capacity and bandwidth, not FLOPs; MLA spends extra
        compute to save bytes, a trade that only makes sense on a chip with FLOPs to spare.
      </p>
      <Picture title="Bytes are the currency">
        <p>
          Imagine every design decision paying in two currencies, FLOPs and bytes, where bytes are scarce and FLOPs are cheap and getting cheaper faster.
          Most modern co-design moves (quantization, block scales, GQA, MLA, FlashAttention, MoE) are trades that spend FLOPs or complexity to save bytes.
          When a trade stops being worth it, it is usually because something else became the bottleneck.
        </p>
      </Picture>

      <h2>Principle 4: keep data close, and balance every unit</h2>
      <p>
        Recall from <em>Memory hierarchy and the von Neumann bottleneck</em> that a value in a register or SRAM costs far less energy and time than one in HBM.
        Co-design keeps pushing data down that hierarchy, from both sides:
      </p>
      <ul>
        <li><strong>Algorithm to chip:</strong> FlashAttention tiles attention so the score matrix lives in SRAM and never reaches HBM; fused kernels keep
          intermediates in registers (<em>torch.compile and Triton</em>).</li>
        <li><strong>Chip to algorithm:</strong> async copy engines (TMA) and warp specialization let loads overlap math (<em>Warp specialization</em>); spatial
          chips such as Groq and Cerebras hold weights in huge on-chip SRAM so decode never waits for HBM (<em>Cerebras, Groq and SambaNova</em>); systolic
          arrays pass operands neighbour to neighbour so each value is fetched once and reused many times (<em>How a systolic array computes</em>).</li>
      </ul>
      <h3>The softmax story, with numbers</h3>
      <p>
        Balance matters too. A chip is a set of units: tensor cores, vector units, special-function units, memory. Speed one up and another becomes the limit.
        Attention is the cleanest example. For each score in an attention head with dimension <Tex>{"d"}</Tex>, the two matmuls (<Tex>{"QK^T"}</Tex> and{" "}
        <Tex>{"PV"}</Tex>) cost <Tex>{"4d"}</Tex> FLOPs, and the softmax costs one exponential. For <Tex>{"d = 128"}</Tex> that is 512 matmul FLOPs per exponential.
      </p>
      <p>
        An H100 SXM does 989 TFLOP/s of dense BF16 matmul but only about 3.9 TFLOP/s of special functions like <code>exp</code>, 256 times less (figures from the
        FlashAttention-3 paper). Per score:
      </p>
      <Tex block>{"\\frac{t_{\\exp}}{t_{\\text{matmul}}} = \\frac{1 / 3.9\\times10^{12}}{512 / 989\\times10^{12}} = \\frac{989}{3.9 \\times 512} \\approx 0.50"}</Tex>
      <p>
        The exponentials take half as long as the matmuls. Switch the matmuls to FP8 (1,979 TFLOP/s) and they take as long. Unless the two overlap perfectly,
        the tensor cores wait for the exponential unit. FlashAttention-3 responded in software, scheduling one warp group’s softmax while another does its
        matmuls. NVIDIA responded in hardware: Blackwell Ultra roughly doubled exponential throughput over Blackwell, and NVIDIA reports about 35% higher FP8
        attention throughput on a GQA model as a result.
      </p>
      <Figure title="Speed up one unit and another becomes the limit" caption="Set FP8 and watch the exponentials catch up with the matmuls. Then double the exponential units. Notice also that smaller head dimensions make the problem worse: fewer matmul FLOPs per exponential.">
        <ExpVsMatmul />
      </Figure>
      <Figure title="Balance the units or they wait" caption="Notice that making the matmuls faster (B) only leaves the tensor cores waiting longer for the exponentials; it takes faster exp units plus overlap (C) to keep them busy. Making one unit faster exposes the next bottleneck. Lengths are schematic.">
        <UnitBalance />
      </Figure>

      <h2>Principle 5: chips take years, models take months</h2>
      <p>
        The hardest part of co-design is time. A chip takes years from first specification to wide deployment, and it then serves for several more; models
        change every few months. So chip designers bet on what models will need years from now.
      </p>
      <p>
        Google’s first TPU is the classic bet. Its ISCA 2017 paper describes a 256 × 256 array of 8-bit multiply-accumulate units (65,536 MACs, 92 TOPS peak)
        with 28 MiB of on-chip memory, built for inference of the MLPs, CNNs and LSTMs Google ran in 2015, and designed, verified, built and deployed in about
        15 months. On those workloads it was 15–30× faster than the CPUs and GPUs of its day and 30–80× better in TOPS per watt. The bet worked because it
        targeted the most general thing about those models: dense matrix multiplication in low precision. The Transformer, published in 2017, was still mostly
        matmuls, so the same idea carried over.
      </p>
      <p>
        Sara Hooker calls the flip side <strong>the hardware lottery</strong> (2020): research ideas often win or lose because they happen to suit the hardware of
        the moment, not because they are better. Neural networks themselves waited decades for GPUs. Ideas that need irregular memory access, very fine-grained
        sparsity or exotic operations find it hard to compete today, because every chip is tuned for dense matmuls; and every chip is tuned for dense matmuls
        because that is what the winning models use.
      </p>
      <p>This gives a spectrum of designs, trading efficiency against the risk of betting wrong:</p>
      <DataTable
        head={["Design", "Example", "Efficiency on today’s models", "Risk if models change"]}
        rows={[
          ["General-purpose processor", "CPU", "low", "lowest: runs anything"],
          ["Programmable parallel processor with matrix units", "GPU (H100, MI300X)", "high", "low: new kernels in software"],
          ["Matrix-centred accelerator", "TPU, Trainium", "higher on supported ops", "moderate: compiler must map new ops"],
          ["Fixed-function or model-specific chip", "an ASIC hard-wiring one architecture", "highest", "high: obsolete when the architecture changes"],
        ]}
      />
      <Figure title="A specialised chip is fast but risky" caption="Notice that moving right buys efficiency on today's models at the price of a growing risk of obsolescence, while a chip takes years and a model architecture months. Every point on the axis is a bet, and programmability is insurance. The curves are schematic.">
        <FlexEfficiency />
      </Figure>
      <Analogy title="Building a stadium for a sport that keeps changing its rules">
        <p>
          A chip team is building a stadium that will open in three years and stay in use for five more, for a sport whose rules change every season. Build a
          plain field, and any version of the game can be played, but nothing is optimized. Build seats, lighting and goals around this season’s rules, and
          games will be wonderful until the rules change. Real teams build a well-equipped general field (programmable cores, big matrix units, lots of memory
          bandwidth) and add a few specialized fixtures for things that look permanent. The analogy fails in one way: in co-design the players also adapt to the
          stadium, choosing tactics that the field rewards.
        </p>
      </Analogy>

      <h2>A co-design checklist</h2>
      <p>Putting the principles together, here are the questions to ask when designing a model for a chip, or judging a chip for your models:</p>
      <DataTable
        head={["Question", "What to look at", "Examples of answers"]}
        rows={[
          ["What is the bottleneck?", "arithmetic intensity vs the ridge point, per phase", "prefill compute-bound, decode weight-bound, long context KV-bound"],
          ["Which bytes dominate, and can they shrink?", "weights vs KV cache vs activations", "FP8/FP4 weights, KV quantization, GQA or MLA"],
          ["Does the hardware support the format natively?", "tensor-core datatypes and block-scale support", "FP8 on Hopper, NVFP4/MXFP4 on Blackwell, INT8 on many NPUs"],
          ["Are the shapes friendly?", "multiples of tile sizes; waves vs number of SMs or cores", "pad the vocabulary, choose head dim 128, batch in multiples of 8 or 16"],
          ["Does the working set fit on chip?", "SRAM per core, register file, L2", "FlashAttention tile sizes; Groq/Cerebras weight placement"],
          ["Which unit saturates next?", "special functions, vector units, interconnect", "softmax exponentials, MoE all-to-all over NVLink"],
          ["Will it still be right in three years?", "how general is the feature", "dense low-precision matmul: safe; one attention variant: risky"],
        ]}
      />
      <Code title="a back-of-envelope check you can run before training a model (illustrative)">{`H100 = dict(flops=989e12, bw=3.35e12, sms=132)

def decode_ceiling(params, bits):            # batch-1 tokens/s if weight reads dominate
    return H100["bw"] / (params * bits / 8)

def kv_bytes_per_token(layers, kv_heads, head_dim, bytes_per=2):
    return 2 * layers * kv_heads * head_dim * bytes_per   # K and V

print(decode_ceiling(8e9, 16), decode_ceiling(8e9, 4))   # ~209 vs ~838 tokens/s
print(kv_bytes_per_token(32, 8, 128))                    # Llama-3-8B-like: 131,072 B = 128 KiB
print(50257 % 64, 50304 % 64)                            # 17 vs 0: pad the vocabulary`}</Code>
      <Quiz
        q="A new chip doubles tensor-core throughput but keeps the same HBM bandwidth. Which workload gains the least?"
        choices={[
          "Prefill of long prompts at large batch",
          "Batch-1 decode of a 70B model",
          "Training with large batches",
          "A large dense GEMM with high arithmetic intensity",
        ]}
        answer={1}
        explain="Batch-1 decode reads every weight once per token and does about 2 FLOPs per weight: an arithmetic intensity near 1, far below the ridge. Its speed is set by bandwidth, which did not change. The compute-bound workloads (long prefill, big-batch training, big GEMMs) are the ones that benefit."
      />
      <Quiz
        q="Why did NVIDIA add faster exponential units to Blackwell Ultra, when exponentials are a tiny fraction of an LLM’s FLOPs?"
        choices={[
          "Because LLMs started using more activation functions with exponentials",
          "Because tensor cores grew so fast that the softmax’s exponentials, about one per 4·d matmul FLOPs in attention, took a time comparable to the matmuls and left tensor cores waiting",
          "Because exponentials are needed for FP4 block scales",
          "Because sampling at the end of the model is slow",
        ]}
        answer={1}
        explain="Counting FLOPs hides it: per score there are 512 matmul FLOPs (d = 128) and one exp, but the exp unit is about 256× slower than the tensor cores on H100. So exps take about half the matmul time in BF16 and about the same in FP8. Balancing the units, not adding FLOPs, was the fix."
      />

      <Callout title="The big idea">
        Co-design means asking, for every model choice, what the chip does well, and for every chip feature, what models spend time on. Find the bottleneck,
        shrink the bytes in a form the hardware can use, choose friendly shapes, keep data close, balance the units, and bet on features general enough to survive
        the next model.
      </Callout>
      <Recap items={[
        <>Co-design runs both ways: models adopt shapes and formats chips run well (padded vocab, head dim 128, FP8), and chips add units for what models need (tensor cores, FP4, faster exp).</>,
        <>A feature helps only the bottleneck it attacks: 2:4 sparsity gives about 1.5× on a compute-bound prefill by Amdahl, and helps decode only by shrinking bytes (16 → 9 bits per weight).</>,
        <>Shapes matter: dimensions that are multiples of tile sizes avoid wasted lanes, and tile counts just past a multiple of the SM count can halve efficiency (wave quantization).</>,
        <>Bytes are the scarce currency: block-scaled formats, GQA and MLA (70 KB vs 516 KB of KV per token) spend FLOPs or complexity to save memory traffic.</>,
        <>Speed one unit up and another limits you: H100’s exp unit is 256× slower than its tensor cores, which made softmax a bottleneck and led to faster exp hardware.</>,
        <>Chips take years and models take months, so programmability is insurance; ideas that suit current hardware win the “hardware lottery”.</>,
      ]} />
      <p>
        That ends Part F. You now know how AI chips are built, how a layer is laid out on them, how compilers write their code, and how models and chips shape each
        other. Again and again the limit was memory, so Part G, on datacenters, starts there.
      </p>
      <p>
        Next: <em>HBM and 3D memory</em>, about how memory is stacked beside the chip to feed it faster.
      </p>
    </>
  );
}
