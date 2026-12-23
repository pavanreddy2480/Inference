"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Svg, Label, Tex, DataTable, Box, palette, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Term, Code, Stepper,
} from "@/components/kit";

const r1 = (v: number) => +v.toFixed(1);

/* ----------------------------------------------------------------------------
 * 1. One register, many lanes: real ISAs and real number formats.
 * ------------------------------------------------------------------------- */
const ISAS = [
  { id: 128, name: "NEON / SSE (128-bit)" },
  { id: 256, name: "AVX2 (256-bit)" },
  { id: 512, name: "AVX-512 (512-bit)" },
];
const DTYPES = [
  { id: 32, name: "FP32" },
  { id: 16, name: "BF16 / FP16" },
  { id: 8, name: "INT8" },
];

function LaneDemo() {
  const [width, setWidth] = useState(256);
  const [bits, setBits] = useState(32);
  const lanes = width / bits;
  const n = 4096;
  const W = 640, x0 = 20, rowW = 600;
  const cw = rowW / lanes;
  const tone: Tone = bits === 32 ? "blue" : bits === 16 ? "plum" : "sage";
  return (
    <div>
      <div className="space-y-3">
        <Choice label="Register" value={width} onChange={setWidth} options={ISAS.map((i) => ({ value: i.id, label: i.name }))} />
        <Choice label="Number format" value={bits} onChange={setBits} options={DTYPES.map((d) => ({ value: d.id, label: d.name }))} />
      </div>
      <Svg w={W} h={150} label="One vector register drawn to scale, split into lanes; narrower numbers give more lanes">
        <Label x={x0} y={22} anchor="start" size={12} bold tone="ink">{`one ${width}-bit register = ${lanes} lanes of ${bits} bits`}</Label>
        {/* the register, drawn so 512 bits spans the full width */}
        <rect x={x0} y={34} width={rowW} height={46} rx={6} fill="none" stroke={palette.line} strokeDasharray="4 4" />
        {Array.from({ length: lanes }).map((_, i) => {
          const w = (cw * width) / 512;
          return (
            <motion.rect key={`${width}-${bits}-${i}`} x={r1(x0 + i * w)} y={34} width={r1(Math.max(1, w - 1.5))} height={46} rx={lanes > 32 ? 1 : 4}
              fill={palette[tone]} fillOpacity={0.4} stroke={palette[tone]} strokeWidth={lanes > 32 ? 0.5 : 1}
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.006, duration: 0.2 }} />
          );
        })}
        {width < 512 && <Label x={x0 + (rowW * width) / 512 + 8} y={62} anchor="start" size={11}>(the rest of a 512-bit register)</Label>}
        <Label x={x0} y={108} anchor="start" size={12}>{`A dot product of length ${n.toLocaleString("en-US")} needs ${n.toLocaleString("en-US")} scalar multiply-adds,`}</Label>
        <Label x={x0} y={128} anchor="start" size={12}>
          {`or ${(n / lanes).toLocaleString("en-US")} vector instructions of ${lanes} lanes each.`}
        </Label>
      </Svg>
      <Stats items={[["Lanes", String(lanes)], ["Bytes per register", `${width / 8} B`], ["Instructions (4,096-long dot)", (n / lanes).toLocaleString("en-US")], ["Work per instruction vs scalar", `${lanes}×`]]} />
      <p className="mt-3 text-center text-xs text-muted">
        {bits === 8 ? "INT8 multiply-adds use special dot-product instructions (VNNI, SDOT), covered below." :
          bits === 16 ? "16-bit math needs newer extensions (AVX512-BF16/FP16 on recent Xeons, FP16 on Arm)." :
            "FP32 FMA works on every x86 and Arm server core sold in the last decade."}
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Peak FLOP/s of one core.
 * ------------------------------------------------------------------------- */
const CORES = [
  { id: "xeon", name: "Xeon 6 P-core", ghz: 3.2, pipes: 2, width: 512, cores: 128, note: "AVX-512, two 512-bit FMA units; 128 cores (6980P), all-core turbo 3.2 GHz" },
  { id: "zen5", name: "EPYC Zen 5", ghz: 3.0, pipes: 2, width: 512, cores: 128, note: "full 512-bit datapaths, two FMA pipes; clock is a round illustrative value" },
  { id: "m4", name: "Apple M4 P-core", ghz: 4.4, pipes: 4, width: 128, cores: 4, note: "four 128-bit NEON FMA pipes; 4 P-cores in a base M4" },
  { id: "avx2", name: "Laptop (AVX2)", ghz: 4.0, pipes: 2, width: 256, cores: 8, note: "two 256-bit FMA units; typical of recent x86 laptops (illustrative)" },
];

function PeakCalc() {
  const [id, setId] = useState("xeon");
  const preset = CORES.find((c) => c.id === id)!;
  const [ghz, setGhz] = useState(preset.ghz);
  const [pipes, setPipes] = useState(preset.pipes);
  const [width, setWidth] = useState(preset.width);
  const pick = (v: string) => {
    const c = CORES.find((x) => x.id === v)!;
    setId(v); setGhz(c.ghz); setPipes(c.pipes); setWidth(c.width);
  };
  const lanes = width / 32;
  const per = ghz * pipes * lanes * 2; // GFLOP/s
  const scalar = ghz * pipes * 2;
  const W = 640;
  const terms: [string, string, Tone][] = [
    [`${ghz.toFixed(1)} GHz`, "cycles / s", "ochre"],
    [`${pipes}`, "FMA pipes", "plum"],
    [`${lanes}`, "FP32 lanes", "blue"],
    ["2", "FLOP per FMA", "sage"],
  ];
  return (
    <div>
      <Choice label="Core" value={id} onChange={pick} options={CORES.map((c) => ({ value: c.id, label: c.name }))} />
      <Svg w={W} h={120} label="Peak FLOP per second of one core is clock times FMA pipes times lanes times two">
        {terms.map(([v, s, t], i) => (
          <g key={s}>
            <Box x={10 + i * 128} y={20} w={100} h={56} label={v} sub={s} tone={t} fill size={15} />
            <Label x={10 + i * 128 + 114} y={54} size={16} tone="ink">{i < 3 ? "×" : "="}</Label>
          </g>
        ))}
        <Box x={524} y={20} w={110} h={56} label={`${per.toFixed(0)}`} sub="GFLOP/s" tone="clay" fill size={17} />
        <Label x={W / 2} y={104} size={12}>{`Scalar code on the same core: ${scalar.toFixed(0)} GFLOP/s at best, ${(per / scalar).toFixed(0)}× less.`}</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Clock" value={ghz} min={1.5} max={5} step={0.1} onChange={setGhz} format={(v) => `${v.toFixed(1)} GHz`} />
        <Slider label="FMA pipes" value={pipes} min={1} max={4} onChange={setPipes} />
        <Slider label="Vector width" value={Math.log2(width)} min={7} max={9} onChange={(v) => setWidth(2 ** v)} format={() => `${width} bit`} />
      </div>
      <Stats items={[["Per core", `${per.toFixed(0)} GFLOP/s`], ["Cores", String(preset.cores)], ["Whole chip (FP32)", `${((per * preset.cores) / 1000).toFixed(1)} TFLOP/s`]]} />
      <p className="mt-2 text-center text-xs text-muted">{preset.note}. Peaks assume every pipe issues an FMA every cycle; real clocks under heavy vector load are often lower.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. FMA latency vs throughput: how many accumulators keep two pipes busy.
 * ------------------------------------------------------------------------- */
function schedule(acc: number, lat: number, ports: number, cycles: number) {
  const ready = Array.from({ length: acc }, () => 0);
  const out: { a: number; c: number }[] = [];
  for (let c = 0; c < cycles; c++) {
    const order = Array.from({ length: acc }, (_, j) => j).sort((x, y) => ready[x] - ready[y] || x - y);
    let issued = 0;
    for (const j of order) {
      if (issued >= ports) break;
      if (ready[j] <= c) { out.push({ a: j, c }); ready[j] = c + lat; issued++; }
    }
  }
  return out;
}

function Accumulators() {
  const [acc, setAcc] = useState(1);
  const LAT = 4, PORTS = 2, CYC = 16;
  const ops = schedule(acc, LAT, PORTS, CYC);
  const W = 640, L = 92, cw = (W - L - 14) / CYC, rh = 17, top = 26;
  const shown = acc;
  const H = top + shown * rh + 48;
  const util = ops.length / (PORTS * CYC);
  const tones: Tone[] = ["clay", "blue", "sage", "ochre", "plum", "teal"];
  return (
    <div>
      <Svg w={W} h={H} label="Timeline of fused multiply-adds per accumulator; each FMA takes four cycles before its result can be reused">
        {Array.from({ length: CYC + 1 }).map((_, c) => (
          <line key={c} x1={r1(L + c * cw)} x2={r1(L + c * cw)} y1={top - 6} y2={top + shown * rh} stroke={palette.line} strokeOpacity={0.3} />
        ))}
        {Array.from({ length: CYC }).map((_, c) => (
          <Label key={c} x={r1(L + c * cw + cw / 2)} y={top - 10} size={11}>{c + 1}</Label>
        ))}
        <Label x={L - 8} y={top - 10} anchor="end" size={11}>cycle</Label>
        {Array.from({ length: shown }).map((_, a) => (
          <Label key={a} x={L - 8} y={top + a * rh + 12} anchor="end" size={11} tone="ink">{`acc ${a}`}</Label>
        ))}
        {ops.map((o, i) => {
          const w = Math.min(LAT, CYC - o.c) * cw;
          return (
            <motion.g key={`${acc}-${i}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: o.c * 0.03 }}>
              <rect x={r1(L + o.c * cw + 1)} y={top + o.a * rh + 2} width={r1(w - 2)} height={rh - 4} rx={3}
                fill={palette[tones[o.a % tones.length]]} fillOpacity={0.22} stroke={palette[tones[o.a % tones.length]]} strokeWidth={0.8} />
              <rect x={r1(L + o.c * cw + 1)} y={top + o.a * rh + 2} width={r1(cw - 2)} height={rh - 4} rx={3}
                fill={palette[tones[o.a % tones.length]]} fillOpacity={0.75} />
            </motion.g>
          );
        })}
        <Label x={L} y={top + shown * rh + 22} anchor="start" size={11}>dark square = the cycle an FMA issues · light tail = waiting 4 cycles for its result</Label>
        <Label x={L} y={top + shown * rh + 40} anchor="start" size={12} bold tone={util >= 0.99 ? "sage" : "clay"}>
          {`${ops.length} FMAs issued of ${PORTS * CYC} possible: the FMA units are ${Math.round(util * 100)}% busy`}
        </Label>
      </Svg>
      <div className="mt-3"><Slider label="Independent accumulators" value={acc} min={1} max={10} onChange={setAcc} /></div>
      <p className="mt-2 text-center text-xs text-muted">Model: 2 FMA pipes, 4-cycle FMA latency (close to recent Intel and AMD cores). Each accumulator can only take a new FMA once its previous one has finished.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. VNNI: four INT8 products summed into one INT32 lane.
 * ------------------------------------------------------------------------- */
const VA = [12, 200, 7, 55];
const VW = [3, -2, 5, 1];
const VP = VA.map((a, i) => a * VW[i]);
const VSUM = VP.reduce((s, v) => s + v, 0);
const VACC = 1000;

function VnniDiagram({ step }: { step: number }) {
  const W = 640;
  const cell = 8;
  const regRow = (y: number, tone: Tone, name: string) => (
    <g>
      <Label x={14} y={y + 11} anchor="start" size={11} tone="ink" bold>{name}</Label>
      {Array.from({ length: 64 }).map((_, i) => {
        const lane = Math.floor(i / 4);
        const on = step === 4 || lane === 0;
        return (
          <rect key={i} x={r1(92 + i * cell + lane * 0.8)} y={y} width={cell - 1.5} height={16} rx={1.5}
            fill={palette[tone]} fillOpacity={on ? 0.6 : 0.15} stroke={palette[tone]} strokeWidth={0.5} />
        );
      })}
    </g>
  );
  const bx = 120, gap = 110;
  return (
    <Svg w={W} h={300} label="The VNNI dot-product instruction: groups of four 8-bit products are summed into one 32-bit lane">
      {regRow(10, "blue", "activations")}
      {regRow(32, "sage", "weights")}
      <Label x={92} y={66} anchor="start" size={11}>{step === 4 ? "all 16 lanes do the same thing at once" : "lane 0 (4 bytes of each register) shown below"}</Label>
      {/* detail of lane 0 */}
      {VA.map((a, i) => (
        <g key={i}>
          <Box x={bx + i * gap} y={84} w={74} h={30} label={String(a)} sub="" tone="blue" fill size={13} />
          <Box x={bx + i * gap} y={122} w={74} h={30} label={String(VW[i])} tone="sage" fill size={13} />
          <motion.g initial={false} animate={{ opacity: step >= 1 ? 1 : 0.15 }}>
            <Label x={bx + i * gap + 37} y={172} size={12} tone="muted">×</Label>
            <Box x={bx + i * gap} y={180} w={74} h={28} label={String(VP[i])} tone="ochre" fill size={13} />
          </motion.g>
        </g>
      ))}
      <Label x={bx - 10} y={104} anchor="end" size={11}>u8</Label>
      <Label x={bx - 10} y={142} anchor="end" size={11}>s8</Label>
      <Label x={bx - 10} y={199} anchor="end" size={11}>16-bit</Label>
      <motion.g initial={false} animate={{ opacity: step >= 2 ? 1 : 0.12 }}>
        <line x1={bx + 37} x2={bx + 3 * gap + 37} y1={222} y2={222} stroke={palette.muted} />
        <Label x={bx + 1.5 * gap + 37} y={240} size={12} tone="ink">{`sum of the four = ${VSUM}`}</Label>
      </motion.g>
      <motion.g initial={false} animate={{ opacity: step >= 3 ? 1 : 0.12 }}>
        <Box x={bx + 1.5 * gap - 60} y={252} w={194} h={36} label={`${VACC} + (${VSUM}) = ${VACC + VSUM}`} sub="" tone="clay" fill size={13} />
        <Label x={bx + 1.5 * gap - 70} y={275} anchor="end" size={11}>32-bit accumulator</Label>
      </motion.g>
    </Svg>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Unpacking 4-bit weights inside registers (llama.cpp Q4_0 block).
 * ------------------------------------------------------------------------- */
const QBYTES = [0x9a, 0x37, 0xf0, 0x28, 0x6b, 0x8c, 0x41, 0xd5, 0x0e, 0x73, 0xb9, 0x56, 0x2f, 0xc4, 0x88, 0x1d];
const lo = QBYTES.map((b) => b & 0x0f);
const hi = QBYTES.map((b) => b >> 4);
const QS = [...lo, ...hi];
const SCALE = 0.021;

function DequantDiagram({ step }: { step: number }) {
  const W = 640, cw = 37, x0 = 24;
  const hex = (b: number) => b.toString(16).padStart(2, "0");
  return (
    <Svg w={W} h={300} label="A 4-bit weight block: a scale and sixteen bytes, each byte holding two weights, unpacked with mask, shift and subtract">
      <Box x={x0} y={14} w={70} h={34} label="scale d" sub="" tone="plum" fill size={12} />
      <Label x={x0 + 35} y={62} size={11}>2 bytes</Label>
      {QBYTES.map((b, i) => (
        <g key={i}>
          <rect x={x0 + 80 + i * 32} y={14} width={30} height={34} rx={4} fill={palette.sage} fillOpacity={0.25} stroke={palette.sage} />
          <text x={x0 + 80 + i * 32 + 15} y={36} textAnchor="middle" fontSize={11} fontFamily="var(--font-mono)" fill={palette.ink}>{hex(b)}</text>
        </g>
      ))}
      <Label x={x0 + 80 + 8 * 32} y={62} size={11}>16 bytes = 32 weights of 4 bits (hexadecimal)</Label>
      {/* rows of 16 values */}
      {[0, 1].map((half) => (
        <motion.g key={half} initial={false} animate={{ opacity: step >= 1 ? 1 : 0.1 }}>
          <Label x={x0} y={98 + half * 92} anchor="start" size={11} tone="ink" bold>
            {half === 0 ? "byte AND 0x0F → weights 0–15" : "byte >> 4 → weights 16–31"}
          </Label>
          {Array.from({ length: 16 }).map((_, i) => {
            const q = QS[half * 16 + i];
            const v = step >= 2 ? q - 8 : q;
            const neg = step >= 2 && v < 0;
            return (
              <g key={i}>
                <rect x={r1(x0 + i * cw)} y={106 + half * 92} width={cw - 3} height={28} rx={4}
                  fill={palette[neg ? "clay" : "blue"]} fillOpacity={0.2} stroke={palette[neg ? "clay" : "blue"]} strokeWidth={0.8} />
                <text x={r1(x0 + i * cw + (cw - 3) / 2)} y={124 + half * 92} textAnchor="middle" fontSize={12} fill={palette.ink}>{v}</text>
                {step >= 3 && i < 16 && (
                  <text x={r1(x0 + i * cw + (cw - 3) / 2)} y={150 + half * 92} textAnchor="middle" fontSize={11} fill={palette.muted}>
                    {(v * SCALE).toFixed(2).replace("0.", ".").replace("-.", "−.")}
                  </text>
                )}
              </g>
            );
          })}
        </motion.g>
      ))}
      <Label x={W / 2} y={290} size={11}>
        {step === 0 ? "18 bytes for 32 weights = 4.5 bits per weight" : step === 1 ? "two vector instructions unpack all 32 nibbles" : step === 2 ? "subtract 8: stored 0..15 becomes signed −8..7" : `multiply by the scale d = ${SCALE} (or keep integers and scale the dot product once)`}
      </Label>
    </Svg>
  );
}

/* ----------------------------------------------------------------------------
 * 6. VLIW: the compiler fills fixed slots; independent work fills them.
 * ------------------------------------------------------------------------- */
function Vliw() {
  const [u, setU] = useState(1);
  const SLOTS = ["load", "multiply", "add", "store"];
  const st: Tone[] = ["blue", "clay", "sage", "ochre"];
  const cycles = u + 3;
  const maxC = 9;
  const W = 640, L = 84, top = 34, sh = 34;
  const cw = (W - L - 10) / maxC;
  const used = 4 * u, total = 4 * cycles;
  return (
    <div>
      <Svg w={W} h={top + 4 * sh + 46} label="VLIW bundles over time: each column is one instruction word with a load, multiply, add and store slot">
        {Array.from({ length: maxC }).map((_, c) => (
          <g key={c}>
            <Label x={r1(L + c * cw + cw / 2)} y={top - 12} size={11} tone={c < cycles ? "ink" : "muted"}>{`word ${c + 1}`}</Label>
            {SLOTS.map((s, k) => {
              const chain = c - k; // chain index occupying this slot
              const filled = c < cycles && chain >= 0 && chain < u;
              const empty = c < cycles && !filled;
              return (
                <motion.g key={s} initial={false} animate={{ opacity: c < cycles ? 1 : 0.15 }}>
                  <rect x={r1(L + c * cw + 2)} y={top + k * sh} width={r1(cw - 4)} height={sh - 6} rx={5}
                    fill={filled ? palette[st[k]] : palette.sunken} fillOpacity={filled ? 0.45 : 1}
                    stroke={filled ? palette[st[k]] : palette.line} strokeDasharray={empty ? "3 3" : undefined} />
                  <text x={r1(L + c * cw + cw / 2)} y={top + k * sh + 18} textAnchor="middle" fontSize={11} fill={filled ? palette.ink : palette.muted}>
                    {filled ? `x${chain}` : empty ? "nop" : ""}
                  </text>
                </motion.g>
              );
            })}
          </g>
        ))}
        {SLOTS.map((s, k) => <Label key={s} x={L - 8} y={top + k * sh + 18} anchor="end" size={11} tone="ink">{s}</Label>)}
        <Label x={L} y={top + 4 * sh + 22} anchor="start" size={12} bold tone={used / total > 0.6 ? "sage" : "clay"}>
          {`${used} useful operations in ${cycles} words (${total} slots): ${Math.round((used / total) * 100)}% of slots do work`}
        </Label>
      </Svg>
      <div className="mt-3"><Slider label="Independent elements" value={u} min={1} max={6} onChange={setU} /></div>
      <p className="mt-2 text-center text-xs text-muted">Each element x<sub>i</sub> must be loaded, multiplied, added, stored, in that order. Toy 4-slot machine; real compilers also overlap loop iterations (software pipelining).</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Chapter
 * ------------------------------------------------------------------------- */
export default function Chapter() {
  return (
    <>
      <p>
        Part B ended with a model as two numbers: how many sums it needs and how many bytes it must read. Reading sets the pace when one user is
        waiting for the next word, but reading a long prompt or serving a batch needs sums, a great many of them. So how does a real chip do sums
        quickly? We start with the processor that every computer has, the CPU.
      </p>
      <p>
        Take one core of a modern server CPU and ask it to compute a dot product, the operation at the heart of every layer. Written as a plain loop that
        multiplies and adds one pair of numbers at a time, the core manages a few billion operations per second. Rewritten to use the core&apos;s vector
        instructions, the <em>same core</em> at the <em>same clock</em> does well over a hundred billion. Nothing about the silicon changed; only the
        instructions did.
      </p>
      <p>
        This chapter opens up that gap. You met SIMD lanes as an idea in <em>Doing many things at once</em>. Here you will see the real registers and
        instructions that CPU inference libraries are built from, learn to compute a core&apos;s peak speed by hand, discover why one accumulator wastes
        seven-eighths of the machine, watch an INT8 dot-product instruction and a 4-bit unpack step by step, and meet VLIW, the alternative design used by
        many phone and laptop AI processors.
      </p>

      <h2>Why one number at a time is so wasteful</h2>
      <p>
        Recall from <em>How a computer works</em> that every instruction goes through fetch, decode and execute. A modern core does far more than that
        before the arithmetic happens: it predicts branches, renames registers, tracks hundreds of instructions in flight and reorders them. All of this
        machinery costs energy and time <em>per instruction</em>, and it is the same whether the instruction adds two numbers or thirty-two. The adder itself
        is a tiny fraction of the cost (recall from <em>Hardware cost of multipliers and MACs</em> that an FP32 add is about 1 pJ).
      </p>
      <p>
        So the cheapest way to get more arithmetic out of a core is to make each instruction carry more of it. A <strong>vector register</strong> is a wide
        register cut into equal <strong>lanes</strong>, and a <strong>vector instruction</strong> does the same operation in every lane at once. The overhead
        is paid once; the work is multiplied by the number of lanes.
      </p>
      <Figure title="Smaller numbers, more lanes" caption="Pick a register width and a number format. Notice that halving the number size doubles the lanes: quantization gives the CPU more work per instruction, not just fewer bytes.">
        <LaneDemo />
      </Figure>

      <h2>The real instruction sets</h2>
      <p>
        Each CPU family has its own vector extension, and a hot inference kernel is usually written separately for each one:
      </p>
      <DataTable
        head={["Extension", "Where", "Register width", "Registers", "FP32 lanes"]}
        rows={[
          ["SSE / AVX2", "x86 (Intel, AMD)", "128 / 256 bit", "16", "4 / 8"],
          ["AVX-512", "Intel Xeon, AMD Zen 4 and 5", "512 bit", "32, plus 8 mask registers", "16"],
          ["NEON", "every 64-bit Arm core (phones, Apple, Graviton)", "128 bit", "32", "4"],
          ["SVE / SVE2", "Arm server cores (e.g. Graviton 3 and 4)", "128–2048 bit, chosen by the chip", "32", "width ÷ 32"],
        ]}
      />
      <p>
        SVE is unusual: the code does not hard-wire the width. The same binary asks the hardware &ldquo;how many lanes do you have?&rdquo; at run time and
        loops accordingly, so one kernel runs on a 128-bit phone core and a 512-bit server core. Programmers reach these instructions through
        <Term tip="C functions that map one-to-one onto specific machine instructions, such as _mm512_fmadd_ps for the AVX-512 fused multiply-add. They let you write vector code without assembly."> intrinsics</Term>,
        or let a library such as oneDNN, XNNPACK or the kernels inside llama.cpp (a popular program for running models on ordinary computers) do it for them.
      </p>
      <Code title="dot product: plain C, then AVX-512 intrinsics">{`
// Plain C: one multiply-add per loop iteration.
float dot(const float* a, const float* b, int n) {
  float s = 0;
  for (int i = 0; i < n; i++) s += a[i] * b[i];
  return s;
}

// AVX-512: 16 multiply-adds per instruction (n is a multiple of 16 here).
#include <immintrin.h>
float dot512(const float* a, const float* b, int n) {
  __m512 acc = _mm512_setzero_ps();               // 16 running sums
  for (int i = 0; i < n; i += 16) {
    __m512 va = _mm512_loadu_ps(a + i);           // load 16 floats (64 bytes)
    __m512 vb = _mm512_loadu_ps(b + i);
    acc = _mm512_fmadd_ps(va, vb, acc);           // acc += va * vb, lane by lane
  }
  return _mm512_reduce_add_ps(acc);               // add the 16 lanes together
}`}</Code>

      <h2>FMA, and the peak speed of a core</h2>
      <p>
        The instruction in the middle of that loop is a <strong>fused multiply-add</strong> (FMA): it computes <Tex>{"a \\times b + c"}</Tex> in one step,
        rounding only once at the end. Since a matmul is nothing but multiply-adds, FMA is the instruction inference lives on, and by convention it counts as
        two FLOPs. A core usually has more than one FMA unit (often called <strong>pipes</strong> or ports), each able to start a new vector FMA every cycle.
        That gives a simple formula for the most a core can ever do:
      </p>
      <Tex block>{"\\text{peak FLOP/s} = \\text{clock} \\times \\text{FMA pipes} \\times \\text{lanes} \\times 2"}</Tex>
      <p>
        Worked example: a Xeon 6 core running AVX-512 at 3.2 GHz has two 512-bit FMA pipes, so 3.2 × 10⁹ × 2 × 16 × 2 ≈ <strong>205 GFLOP/s</strong> in FP32.
        Scalar code on the same core can use the pipes but only one lane: 3.2 × 2 × 1 × 2 ≈ 13 GFLOP/s, sixteen times less.
      </p>
      <Figure title="Peak speed is lanes × pipes × clock" caption="Pick a real core, then move the sliders. Notice that an Apple P-core gets its speed from four narrow pipes at a high clock, while x86 server cores use two wide ones.">
        <PeakCalc />
      </Figure>
      <p>
        Multiply by 128 cores and a top Xeon reaches roughly 26 TFLOP/s of FP32 on paper. That sounds like a lot until you remember from <em>The roofline
        model</em> that an H100 offers about 989 TFLOP/s of dense BF16. Vector units alone leave CPUs one to two orders of magnitude behind on raw
        arithmetic. Keep that gap in mind; the chapter <em>Matrix units on CPUs: AMX and SME</em> is about how new CPUs are closing part of it.
      </p>

      <h2>Latency vs throughput: why one accumulator is not enough</h2>
      <p>
        The peak formula hides a trap. An FMA unit can <em>start</em> a new FMA every cycle (its <strong>throughput</strong>), but each FMA takes about four
        cycles to <em>finish</em> (its <strong>latency</strong>). The units are pipelines, like the laundry in <em>Doing many things at once</em>: several FMAs
        are in flight at once, each at a different stage.
      </p>
      <p>
        Now look at the dot-product loop above. Every iteration does <code>acc = fma(va, vb, acc)</code>: it needs the <em>previous</em> value of
        <code> acc</code>. That is a <strong>dependency chain</strong>. The next FMA cannot start until the last one finishes, so the core issues one FMA every
        four cycles, while it could have issued two per cycle. That is 1/8 of peak, no matter how wide the vectors are.
      </p>
      <Figure title="Several sums at once keep the pipes full" caption="Start with one accumulator and count the busy cycles. Then add accumulators one at a time. Notice that the pipes fill up at 8 = 2 pipes × 4 cycles of latency, and more than 8 gains nothing.">
        <Accumulators />
      </Figure>
      <p>
        The fix is to keep several independent running sums (say <code>acc0</code> to <code>acc7</code>), each handling every eighth vector, and add them
        together at the end. The number you need is a small piece of <strong>Little&apos;s law</strong>, which you will meet again for memory in
        <em> Using all the cores</em>:
      </p>
      <Tex block>{"\\text{operations in flight} = \\text{issue rate} \\times \\text{latency} = 2 \\times 4 = 8"}</Tex>
      <Picture>
        <p>
          Picture each FMA pipe as a four-slot conveyor that moves one slot per cycle. To keep it full you must drop a new, <em>independent</em> job on it every
          cycle. A dot product with one accumulator has only one job, which must ride all the way to the end before the next can start, so three slots ride
          empty. Matrix multiplication is wonderful here: every output element is its own independent sum, so a GEMM kernel keeps a whole block of outputs
          in registers and never runs short of independent work.
        </p>
      </Picture>

      <Quiz
        q="A core has 2 FMA pipes with 5-cycle latency. A kernel keeps 4 independent accumulators. What fraction of FMA peak can it reach?"
        choices={["100%", "80%", "40%", "20%"]}
        answer={2}
        explain="It needs 2 × 5 = 10 FMAs in flight to fill both pipes. With 4 chains, each can issue once every 5 cycles, so 4 FMAs per 5 cycles out of a possible 10: 40%."
      />

      <h2>Small integers: dot-product instructions</h2>
      <p>
        Quantized models (recall <em>Integer formats: INT8 and INT4</em>) store weights as 8-bit or 4-bit integers. Multiplying two 8-bit numbers gives a
        16-bit result, and adding thousands of those needs 32 bits to avoid overflow. A naive approach would widen everything to 32-bit lanes and lose the
        lane advantage. Instead, CPUs added instructions that do a <strong>short dot product inside each 32-bit lane</strong>.
      </p>
      <p>
        On x86 this is <strong>VNNI</strong> (<code>vpdpbusd</code>): each 32-bit lane takes four unsigned 8-bit activations and four signed 8-bit weights,
        multiplies the pairs, adds the four products and adds that to a 32-bit accumulator. One AVX-512 VNNI instruction therefore does 16 lanes × 4 = 64
        multiply-adds, four times the 16 of an FP32 FMA. Arm&apos;s equivalents are <code>SDOT</code>/<code>UDOT</code> (four products per lane) and the
        <code> I8MM</code> instructions such as <code>SMMLA</code>, which multiply a tiny 2×8 by 8×2 block in one go.
      </p>
      <Figure title="One instruction, 64 multiply-adds" caption="Step through one 32-bit lane of a VNNI instruction. The last step shows that all sixteen lanes do this in parallel: 64 multiply-adds from one instruction.">
        <Stepper
          steps={[
            { title: "Two 64-byte registers", text: "One register holds 64 unsigned 8-bit activations, the other 64 signed 8-bit weights. They are viewed as 16 lanes of 4 bytes each. Look at lane 0." },
            { title: "Multiply the four pairs", text: <>Each pair is multiplied into a 16-bit product: 12×3 = 36, 200×(−2) = −400, 7×5 = 35, 55×1 = 55. No product can overflow 16 bits.</> },
            { title: "Add the four products", text: <>The four products are summed inside the lane: 36 − 400 + 35 + 55 = {VSUM}.</> },
            { title: "Accumulate in 32 bits", text: <>The sum is added to the running 32-bit total for this lane, here {VACC} + ({VSUM}) = {VACC + VSUM}. Thousands of such steps cannot overflow 32 bits.</> },
            { title: "All 16 lanes at once", text: "Every lane does the same thing in the same instruction: 64 multiply-adds, with two such instructions per cycle on a core with two pipes. That is 256 integer operations per cycle." },
          ]}
          render={(s) => <VnniDiagram step={s} />}
        />
      </Figure>
      <p>
        For 16-bit floats there are matching extensions: <code>AVX512-BF16</code> (pairs of BF16 products summed into FP32 lanes) and
        <code> AVX512-FP16</code> on recent Xeons, and FP16 and BF16 instructions on Arm. In each case the pattern is the same: narrow inputs, wider
        accumulators, a small dot product per lane.
      </p>

      <h2>Feeding the lanes: unpacking 4-bit weights</h2>
      <p>
        No CPU has a native 4-bit multiply, yet 4-bit models are the most popular way to run LLMs locally. The trick is that unpacking is itself vector
        work. Take the simplest format of llama.cpp, called Q4_0. Weights come in blocks of 32. Each block stores one 16-bit scale <Tex>{"d"}</Tex> and 16
        bytes, where every byte holds two 4-bit weights. A weight is recovered as <Tex>{"w = d \\times (q - 8)"}</Tex>.
      </p>
      <Figure title="Unpacking 4-bit weights takes a few steps" caption="Step through the unpack. Notice that it takes only a handful of vector instructions (AND, shift, subtract) for 32 weights, after which the dot-product instructions above take over.">
        <Stepper
          steps={[
            { title: "The block in memory", text: "18 bytes: a 2-byte scale and 16 bytes of packed weights. Byte i holds weight i in its low 4 bits and weight i + 16 in its high 4 bits." },
            { title: "Mask and shift", text: "A vector AND with 0x0F keeps the low halves of all 16 bytes at once; a vector shift right by 4 extracts the high halves. Two instructions give all 32 values in the range 0..15." },
            { title: "Re-centre", text: "Subtract 8 in every lane. The stored 0..15 becomes the signed range −8..7 (negative values in clay)." },
            { title: "Apply the scale", text: "Multiply by d to get real weights. Fast kernels usually skip this per weight: they do the integer dot product first and multiply the 32-bit result by the scale once per block." },
          ]}
          render={(s) => <DequantDiagram step={s} />}
        />
      </Figure>
      <p>
        Two more details decide whether those lanes are fed. First, the end of a loop rarely lines up with the vector width; AVX-512 and SVE solve this with
        <strong> mask</strong> (predicate) registers that switch individual lanes off, so the last partial vector needs no scalar clean-up code. Second, the
        lanes are only useful if the numbers sit next to each other in memory. A load of 16 contiguous floats is one instruction; collecting 16 scattered ones
        is a <strong>gather</strong>, which is many times slower. That is why the next chapter, about where the numbers sit, matters as much as this one.
      </p>
      <Callout kind="warn" title="Wider is not always faster">
        Some older Xeons (the Skylake generation) lowered their clock when running heavy AVX-512 code, so a 512-bit kernel could lose part of its 2× gain
        over 256-bit code. Newer cores lose much less, but the lesson stands: the lane count is a promise, not a measurement. Measure the kernel.
      </Callout>

      <h2>Vector vs VLIW: who finds the parallelism?</h2>
      <p>
        Everything so far assumed an <strong>out-of-order</strong> core: hardware that looks at a window of hundreds of upcoming instructions, finds the
        independent ones and sends them to whichever unit is free. That hardware is large and power-hungry. A <strong>VLIW</strong> (very long instruction
        word) processor drops it. Each instruction word has a fixed slot for each unit (for example a load, a multiply, an add and a store), and the
        <em> compiler</em> decides, ahead of time, what goes in every slot of every word. The hardware just executes the words in order.
      </p>
      <Analogy title="A kitchen with a fixed rota">
        <p>
          An out-of-order core is a head chef who watches the kitchen and hands the next ready task to whichever cook is free. A VLIW machine is a kitchen
          run from a rota written the night before: every minute, each station has one task written down, or &ldquo;idle&rdquo;. The rota needs no head
          chef, which is cheap, but it is only as good as the planner, and it cannot react if an ingredient arrives late. That last part is where the analogy
          bites: a VLIW core stalls entirely when a load misses the cache, because the rota assumed it would not.
        </p>
      </Analogy>
      <Figure title="The compiler packs the slots" caption="Increase the number of independent elements. With one element, most slots are wasted nops; with more, the compiler can overlap them and the words fill up.">
        <Vliw />
      </Figure>
      <p>
        VLIW wins where the work is predictable and the power budget is tight, which describes neural-network kernels on phones. Qualcomm&apos;s Hexagon
        processor, the heart of its NPUs (the AI processors in phones and laptops), issues packets of up to four instructions per cycle and pairs them with 1024-bit vector units (HVX). The catch is
        that performance depends on the compiler having enough independent, regular work, and on data arriving on time. You will meet these designs again in
        the lesson <em>Running on your own device</em> in Part D.
      </p>

      <Quiz
        q="A kernel computes a long dot product of INT8 values on an AVX-512 VNNI core with two pipes, using a single accumulator register. Which change most likely gives the biggest speed-up?"
        choices={[
          "Switch to FP32 so the multiply is more accurate",
          "Use eight or more independent accumulator registers",
          "Use a gather instruction to load the weights",
          "Recompile for a VLIW processor",
        ]}
        answer={1}
        explain="With one accumulator, each VNNI instruction must wait for the previous one to finish, so the pipes are mostly idle. Independent accumulators (about pipes × latency of them) let the core issue every cycle. FP32 would cut the lanes by 4×, and gathers are slower than contiguous loads."
      />

      <Recap items={[
        <>A vector instruction pays the per-instruction overhead once and does the work in every lane: 512 bits is 16 FP32, 32 BF16 or 64 INT8 lanes.</>,
        <>Peak FLOP/s of a core = clock × FMA pipes × lanes × 2; about 205 GFLOP/s FP32 for a 3.2 GHz AVX-512 core, versus about 13 for scalar code.</>,
        <>FMA latency means a single dependency chain reaches only a fraction of peak; keep about pipes × latency (≈ 8) independent accumulators.</>,
        <>Dot-product instructions (VNNI, SDOT, I8MM, BF16 dot) sum several narrow products into a wide lane, which is how CPUs run INT8 and 4-bit models.</>,
        <>VLIW moves scheduling from hardware to the compiler: cheap and efficient for regular kernels, fragile when work is irregular or memory is slow.</>,
      ]} />
      <p>Next: <em>Caches, prefetching and data layout</em>, because wide lanes are only useful if the next numbers are already close by.</p>
    </>
  );
}
