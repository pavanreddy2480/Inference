"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Svg, Label, Tex, DataTable, palette, fmt,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Term, usePlay, type Tone,
} from "@/components/kit";
import { ManyCores } from "@/components/figures/basics";

const WORKER_TONES: Tone[] = ["clay", "blue", "sage", "ochre", "plum", "teal"];
const wt = (i: number) => WORKER_TONES[i % WORKER_TONES.length];

/* ----------------------------------------------------------------------------
 * 1. One chef vs many: 16 independent dishes.
 * ------------------------------------------------------------------------- */
function ChefsRace() {
  const [w, setW] = useState(1);
  const [n, btn] = usePlay();
  const dishes = 16;
  const rounds = Math.ceil(dishes / w);
  const per = 0.22; // seconds per dish in the animation
  return (
    <div>
      <Choice label="Chefs" value={w} onChange={setW} options={[1, 2, 4, 8, 16].map((v) => ({ value: v, label: String(v) }))} />
      <Svg w={640} h={200} label="Sixteen dishes. Each chef cooks the dishes assigned to them one after another; more chefs finish sooner.">
        {Array.from({ length: dishes }).map((_, d) => {
          const chef = d % w, round = Math.floor(d / w);
          const x = 30 + (d % 8) * 74, y = 30 + Math.floor(d / 8) * 74;
          return (
            <g key={d}>
              <rect x={x} y={y} width={62} height={62} rx={12} fill={palette.sunken} stroke={palette.line} />
              <motion.rect key={`${n}-${w}-${d}`} x={x} y={y} width={62} height={62} rx={12} fill={palette[wt(chef)]}
                initial={{ opacity: n ? 0 : 0.45 }} animate={{ opacity: 0.45 }} transition={{ delay: n ? round * per : 0, duration: 0.15 }} />
              <text x={x + 31} y={y + 30} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.ink}>dish {d + 1}</text>
              <text x={x + 31} y={y + 47} textAnchor="middle" fontSize={11} fill={palette.muted}>chef {chef + 1}</text>
            </g>
          );
        })}
        <Label x={320} y={190} size={12}>{w} chef{w > 1 ? "s" : ""} · {rounds} round{rounds > 1 ? "s" : ""} of cooking · {(dishes / rounds).toFixed(0)}× faster than one chef</Label>
      </Svg>
      <div className="mt-2 font-sans">{btn}</div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Pipelining: laundry.
 * ------------------------------------------------------------------------- */
function Laundry() {
  const [mode, setMode] = useState<"one" | "pipe">("one");
  const loads = 4, stages = ["wash", "dry", "fold"], st: Tone[] = ["blue", "ochre", "sage"];
  const start = (l: number, s: number) => (mode === "one" ? l * 3 + s : l + s);
  const total = mode === "one" ? loads * 3 : loads + 2;
  const L = 80, slot = 44, rowH = 34;
  return (
    <div>
      <Choice value={mode} onChange={setMode} options={[{ value: "one", label: "One load at a time" }, { value: "pipe", label: "Pipelined" }]} />
      <Svg w={660} h={loads * rowH + 70} label="Gantt chart of four laundry loads through wash, dry and fold. Pipelining overlaps the stages.">
        {Array.from({ length: 13 }).map((_, t) => (
          <g key={t}>
            <line x1={L + t * slot} x2={L + t * slot} y1={14} y2={14 + loads * rowH} stroke={palette.line} strokeOpacity={0.4} />
            {t < 12 && <Label x={L + t * slot + slot / 2} y={loads * rowH + 32} size={11}>{t + 1}</Label>}
          </g>
        ))}
        {Array.from({ length: loads }).map((_, l) => (
          <g key={l}>
            <Label x={L - 10} y={14 + l * rowH + 22} anchor="end" size={12} tone="ink">load {l + 1}</Label>
            {stages.map((s, k) => (
              <motion.g key={s} animate={{ x: start(l, k) * slot }} transition={{ type: "spring", stiffness: 120, damping: 18 }}>
                <rect x={L + 2} y={14 + l * rowH + 4} width={slot - 4} height={rowH - 8} rx={6} fill={palette[st[k]]} fillOpacity={0.45} stroke={palette[st[k]]} />
                <text x={L + slot / 2} y={14 + l * rowH + 22} textAnchor="middle" fontSize={11} fill={palette.ink}>{s}</text>
              </motion.g>
            ))}
          </g>
        ))}
        <Label x={L + 6 * slot} y={loads * rowH + 56} size={12} bold tone={mode === "one" ? "clay" : "sage"}>
          {`finished after ${total} hours${mode === "pipe" ? " (2× faster, and nearer 3× with many loads)" : ""}`}
        </Label>
      </Svg>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. SIMD: one instruction, many lanes.
 * ------------------------------------------------------------------------- */
function Simd() {
  const [lanes, setLanes] = useState(4);
  const [n, btn] = usePlay();
  const len = 16;
  const instrs = len / lanes;
  const A = Array.from({ length: len }, (_, i) => i + 1);
  const B = Array.from({ length: len }, (_, i) => (i * 3) % 7);
  const cell = 32, x0 = 66;
  return (
    <div>
      <Choice label="Lanes per instruction" value={lanes} onChange={setLanes} options={[1, 4, 8, 16].map((v) => ({ value: v, label: String(v) }))} />
      <Svg w={660} h={200} label="Adding two arrays of sixteen numbers. Each instruction adds as many pairs as there are lanes.">
        {[["a", A], ["b", B]].map(([nm, arr], r) => (
          <g key={nm as string}>
            <Label x={x0 - 12} y={40 + r * 44} anchor="end" size={13} tone="ink" bold>{nm as string}</Label>
            {(arr as number[]).map((v, i) => (
              <g key={i}>
                <rect x={x0 + i * cell + Math.floor(i / lanes) * 4} y={22 + r * 44} width={cell - 4} height={28} rx={5} fill={palette.sunken} stroke={palette.line} />
                <text x={x0 + i * cell + Math.floor(i / lanes) * 4 + (cell - 4) / 2} y={41 + r * 44} textAnchor="middle" fontSize={12} fill={palette.ink}>{v}</text>
              </g>
            ))}
          </g>
        ))}
        <Label x={x0 - 12} y={128} anchor="end" size={13} tone="ink" bold>a+b</Label>
        {A.map((v, i) => {
          const g = Math.floor(i / lanes);
          return (
            <g key={i}>
              <rect x={x0 + i * cell + g * 4} y={110} width={cell - 4} height={28} rx={5} fill={palette.card} stroke={palette.line} />
              <motion.rect key={`${n}-${lanes}-${i}`} x={x0 + i * cell + g * 4} y={110} width={cell - 4} height={28} rx={5} fill={palette[wt(g)]}
                initial={{ opacity: n ? 0 : 0.4 }} animate={{ opacity: 0.4 }} transition={{ delay: n ? g * 0.35 : 0, duration: 0.15 }} />
              <motion.text key={`t${n}-${lanes}-${i}`} x={x0 + i * cell + g * 4 + (cell - 4) / 2} y={129} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.ink}
                initial={{ opacity: n ? 0 : 1 }} animate={{ opacity: 1 }} transition={{ delay: n ? g * 0.35 : 0 }}>{v + B[i]}</motion.text>
            </g>
          );
        })}
        <Label x={330} y={170} size={12}>{`each colour = one instruction · ${instrs} instruction${instrs > 1 ? "s" : ""} instead of 16`}</Label>
        <Label x={330} y={188} size={11}>{lanes === 1 ? "scalar: one pair per instruction" : `SIMD: ${lanes} pairs per instruction (${lanes * 32}-bit register of FP32 values)`}</Label>
      </Svg>
      <div className="mt-2 font-sans">{btn}</div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. CPU vs GPU: a few experts vs an army.
 * ------------------------------------------------------------------------- */
function CpuVsGpu() {
  const [which, setWhich] = useState<"cpu" | "gpu">("cpu");
  return (
    <div>
      <Choice value={which} onChange={setWhich} options={[{ value: "cpu", label: "CPU: a few experts" }, { value: "gpu", label: "GPU: an army" }]} />
      <Svg w={640} h={280} label="Floor plans: a CPU spends its area on a few big cores with large caches and control logic; a GPU on many small arithmetic units.">
        {which === "cpu" ? (
          <g>
            <rect x={20} y={14} width={600} height={240} rx={14} fill="none" stroke={palette.line} />
            {Array.from({ length: 16 }).map((_, i) => {
              const x = 34 + (i % 8) * 72, y = 26 + Math.floor(i / 8) * 96;
              return (
                <g key={i}>
                  <rect x={x} y={y} width={64} height={86} rx={8} fill={palette.card} stroke={palette.clay} strokeWidth={1.2} />
                  <rect x={x + 6} y={y + 6} width={52} height={22} rx={4} fill={palette.plum} fillOpacity={0.3} />
                  <rect x={x + 6} y={y + 32} width={52} height={18} rx={4} fill={palette.clay} fillOpacity={0.45} />
                  <rect x={x + 6} y={y + 54} width={52} height={26} rx={4} fill={palette.ochre} fillOpacity={0.3} />
                </g>
              );
            })}
            <rect x={34} y={222} width={568} height={24} rx={6} fill={palette.teal} fillOpacity={0.3} />
            <Label x={318} y={239} size={12} tone="ink">big shared L3 cache</Label>
            <Label x={320} y={274} size={12}>16 big cores · purple: control and prediction · red: arithmetic · gold: private caches</Label>
          </g>
        ) : (
          <g>
            <rect x={20} y={14} width={600} height={240} rx={14} fill="none" stroke={palette.line} />
            {Array.from({ length: 132 }).map((_, i) => {
              const x = 30 + (i % 22) * 26.5, y = 24 + Math.floor(i / 22) * 32;
              return (
                <g key={i}>
                  <rect x={x.toFixed(1)} y={y} width={23} height={28} rx={3} fill={palette.card} stroke={palette.line} strokeWidth={0.6} />
                  <rect x={(x + 2).toFixed(1)} y={y + 2} width={19} height={18} rx={2} fill={palette.clay} fillOpacity={0.5} />
                  <rect x={(x + 2).toFixed(1)} y={y + 22} width={19} height={4} rx={1} fill={palette.plum} fillOpacity={0.4} />
                </g>
              );
            })}
            <rect x={30} y={222} width={578} height={24} rx={6} fill={palette.sage} fillOpacity={0.3} />
            <Label x={318} y={239} size={12} tone="ink">L2 cache (50 MB)</Label>
            <Label x={320} y={274} size={12}>132 SMs · each with 128 FP32 lanes and 4 tensor cores · mostly arithmetic (red)</Label>
          </g>
        )}
      </Svg>
      <Stats items={which === "cpu"
        ? [["Cores", "16"], ["Clock", "~5 GHz"], ["FP32 lanes in total", "~512"], ["Peak FP32", "~5 TFLOP/s"]]
        : [["SMs (GPU cores)", "132"], ["Clock", "~1.8 GHz"], ["FP32 lanes in total", "16,896"], ["Peak FP32 / BF16 matrix", "~67 / ~990 TFLOP/s"]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Amdahl's law.
 * ------------------------------------------------------------------------- */
function Amdahl() {
  const [p, setP] = useState(0.95);
  const [nw, setNw] = useState(64);
  const S = (n: number) => 1 / (1 - p + p / n);
  const W = 620, H = 240, L = 60, R = 20, T = 16, B = 40;
  const X = (n: number) => L + (Math.log2(n) / 14) * (W - L - R);
  const ymax = 64;
  const Y = (s: number) => T + (1 - Math.min(s, ymax) / ymax) * (H - T - B);
  const curve = Array.from({ length: 141 }, (_, i) => 2 ** (i / 10)).map((n, i) => `${i ? "L" : "M"} ${X(n).toFixed(1)} ${Y(S(n)).toFixed(1)}`).join(" ");
  const ideal = `M ${X(1)} ${Y(1)} L ${X(64).toFixed(1)} ${Y(64).toFixed(1)}`;
  return (
    <div>
      <Svg w={W} h={H} label="Speedup versus number of workers. The curve flattens at 1 divided by the serial fraction.">
        {[1, 4, 16, 64, 256, 1024, 4096, 16384].map((n) => (
          <g key={n}><line x1={X(n)} x2={X(n)} y1={T} y2={H - B} stroke={palette.line} strokeOpacity={0.35} />
            <Label x={X(n)} y={H - B + 16} size={11}>{n >= 1024 ? `${n / 1024}K` : n}</Label></g>
        ))}
        {[0, 16, 32, 48, 64].map((s) => (
          <g key={s}><line x1={L} x2={W - R} y1={Y(s)} y2={Y(s)} stroke={palette.line} strokeOpacity={0.35} />
            <Label x={L - 8} y={Y(s) + 4} anchor="end" size={11}>{`${s}×`}</Label></g>
        ))}
        <path d={ideal} stroke={palette.muted} strokeDasharray="5 4" fill="none" />
        <Label x={X(40)} y={Y(58)} size={11} anchor="end">perfect scaling</Label>
        <motion.path animate={{ d: curve }} stroke={palette.clay} strokeWidth={2.5} fill="none" />
        <line x1={L} x2={W - R} y1={Y(1 / (1 - p))} y2={Y(1 / (1 - p))} stroke={palette.plum} strokeDasharray="3 3" />
        <Label x={W - R - 4} y={Y(1 / (1 - p)) - 6} anchor="end" size={11} tone="plum" bold>{`limit: ${(1 / (1 - p)).toFixed(0)}×`}</Label>
        <motion.circle animate={{ cx: X(nw), cy: Y(S(nw)) }} r={7} fill={palette.clay} stroke="var(--card-strong)" strokeWidth={2} />
        <Label x={(L + W - R) / 2} y={H - 6} size={12} bold>workers (log scale)</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Parallel fraction" value={p} min={0.5} max={0.999} step={0.001} onChange={setP} format={(v) => `${(v * 100).toFixed(1)}%`} />
        <Slider label="Workers" value={Math.log2(nw)} min={0} max={14} onChange={(v) => setNw(2 ** v)} format={() => nw.toLocaleString("en-US")} />
      </div>
      <Stats items={[["Speedup", `${S(nw).toFixed(1)}×`], ["Efficiency", `${((S(nw) / nw) * 100).toFixed(1)}%`], ["Ceiling (∞ workers)", `${(1 / (1 - p)).toFixed(0)}×`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Matrix multiply output cells are independent.
 * ------------------------------------------------------------------------- */
function MatmulParallel() {
  const [w, setW] = useState(4);
  const [n, btn] = usePlay();
  const N = 8, cell = 26;
  const owner = (r: number, c: number) => {
    if (w === 1) return 0;
    const side = Math.sqrt(w); // 4 -> 2x2 blocks, 16 -> 4x4, 64 -> 8x8
    const bs = N / side;
    return Math.floor(r / bs) * side + Math.floor(c / bs);
  };
  const order = (r: number, c: number) => {
    if (w === 64) return 0;
    const side = Math.sqrt(w), bs = N / side;
    return (r % bs) * bs + (c % bs);
  };
  const steps = (N * N) / w;
  const ox = 360, oy = 30;
  return (
    <div>
      <Choice label="Workers" value={w} onChange={setW} options={[1, 4, 16, 64].map((v) => ({ value: v, label: String(v) }))} />
      <Svg w={660} h={270} label="An 8 by 8 output matrix. Each colour is a worker; every cell can be computed independently, so all workers run at once.">
        {/* A rows and B columns hint */}
        <Label x={110} y={20} size={12} bold tone="ink">C = A × B</Label>
        <Label x={110} y={44} size={11}>each output cell C[i][j] =</Label>
        <Label x={110} y={60} size={11}>row i of A · column j of B</Label>
        <rect x={40} y={86} width={140} height={20} rx={4} fill={palette.blue} fillOpacity={0.3} stroke={palette.blue} />
        <Label x={110} y={100} size={11} tone="ink">row i of A</Label>
        <rect x={200} y={30} width={20} height={140} rx={4} fill={palette.sage} fillOpacity={0.3} stroke={palette.sage} />
        <text transform="translate(214 160) rotate(-90)" fontSize={11} fill={palette.ink}>column j of B</text>
        <Label x={130} y={200} size={11}>No output cell needs another</Label>
        <Label x={130} y={216} size={11}>output cell. They can all be</Label>
        <Label x={130} y={232} size={11}>computed at the same time.</Label>
        {Array.from({ length: N }).flatMap((_, r) => Array.from({ length: N }).map((__, c) => {
          const o = owner(r, c), k = order(r, c);
          return (
            <g key={`${r}-${c}`}>
              <rect x={ox + c * cell} y={oy + r * cell} width={cell - 3} height={cell - 3} rx={4} fill={palette.sunken} stroke={palette.line} strokeWidth={0.6} />
              <motion.rect key={`${n}-${w}-${r}-${c}`} x={ox + c * cell} y={oy + r * cell} width={cell - 3} height={cell - 3} rx={4} fill={palette[wt(o)]}
                initial={{ opacity: n ? 0 : 0.5 }} animate={{ opacity: 0.5 }} transition={{ delay: n ? (k * 2.4) / steps : 0, duration: 0.1 }} />
            </g>
          );
        }))}
        <Label x={ox + (N * cell) / 2} y={oy - 10} size={12} bold tone="ink">output C (8×8 = 64 cells)</Label>
        <Label x={ox + (N * cell) / 2} y={oy + N * cell + 22} size={12}>{`${w} worker${w > 1 ? "s" : ""} → ${steps} step${steps > 1 ? "s" : ""}`}</Label>
      </Svg>
      <div className="mt-2 font-sans">{btn}</div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 7. Feeding the army.
 * ------------------------------------------------------------------------- */
function FeedingProblem() {
  const [lanes, setLanes] = useState(16);
  const [reuse, setReuse] = useState(1);
  const ghz = 1.8;
  const supply = 3.35e12; // H100 HBM3
  // each lane does one FMA per tick and needs one fresh 2-byte operand per `reuse` FMAs
  const demand = (lanes * ghz * 1e9 * 2) / reuse;
  const busy = Math.min(1, supply / demand);
  const W = 620, L = 140, R = 30, span = W - L - R;
  const maxv = Math.max(demand, supply) * 1.05;
  return (
    <div>
      <Svg w={W} h={130} label="Bytes per second the workers need versus what memory can supply">
        <Label x={L - 10} y={42} anchor="end" size={12} tone="ink" bold>workers need</Label>
        <motion.rect x={L} y={26} height={26} rx={5} fill={palette.clay} fillOpacity={0.6} animate={{ width: Math.max(2, (demand / maxv) * span) }} />
        <Label x={L - 10} y={92} anchor="end" size={12} tone="ink" bold>memory gives</Label>
        <motion.rect x={L} y={76} height={26} rx={5} fill={palette.blue} fillOpacity={0.6} animate={{ width: (supply / maxv) * span }} />
        <Label x={L + 6} y={68} anchor="start" size={11}>{fmt(demand, "B/s")}</Label>
        <Label x={L + 6} y={120} anchor="start" size={11}>{fmt(supply, "B/s")} (H100 HBM3)</Label>
      </Svg>
      <div className="mt-2 space-y-2">
        <Slider label="Arithmetic lanes" value={Math.log2(lanes)} min={0} max={15} onChange={(v) => setLanes(2 ** v)} format={() => lanes.toLocaleString("en-US")} />
        <Slider label="Uses per fetched value" value={Math.log2(reuse)} min={0} max={10} onChange={(v) => setReuse(2 ** v)} format={() => `${reuse}×`} />
      </div>
      <Stats items={[["Lanes kept busy", `${(busy * 100).toFixed(busy < 0.1 ? 1 : 0)}%`], ["Lanes actually working", Math.round(lanes * busy).toLocaleString("en-US")]]} />
      <p className="mt-2 text-center text-xs text-muted">Each lane does one 16-bit multiply-add per tick at 1.8 GHz. Try 16,384 lanes (about an H100&apos;s FP32 units) with 1 use, then raise the reuse.</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        As you saw in the last chapter, clock speeds stopped rising around 2005 because ticking faster made chips too hot. Yet chips kept getting dramatically faster. How? By doing
        <strong> many things at the same time</strong>. The last chapter showed that this is a good deal on energy. This one shows the four main ways hardware does it, why AI is perfectly suited to it, and
        the catch that makes the memory bottleneck even sharper.
      </p>

      <h2>One chef or many?</h2>
      <p>
        Suppose a restaurant must cook 16 dishes and each takes one minute. One chef needs 16 minutes. Sixteen chefs need one minute. This works
        because the dishes are <strong>independent</strong>: no dish needs another one to be finished first.
      </p>
      <Figure title="More chefs, fewer rounds" caption="Pick a number of chefs and press Play. Colours show which chef cooks which dish; dishes of the same round finish together.">
        <ChefsRace />
      </Figure>
      <p>
        That is <strong>parallelism</strong>: splitting work into pieces that run at the same moment on separate hardware. It only helps when the pieces
        really are independent. If dish 2 needs a sauce from dish 1, the second chef has to wait.
      </p>

      <h2>Way 1: pipelining, like doing laundry</h2>
      <p>
        Laundry has three stages: wash, dry, fold, an hour each. Doing four loads one at a time takes 12 hours. But the washer is free as soon as load 1
        moves to the dryer, so start load 2 immediately. Every stage stays busy on a different load. That is a <strong>pipeline</strong>.
      </p>
      <Figure title="Overlap the steps to finish more per hour" caption="Switch between the two schedules. Pipelining does not make any single load faster; it finishes more loads per hour.">
        <Laundry />
      </Figure>
      <p>
        Processors pipeline their fetch, decode and execute steps (the loop from <em>How a computer works</em>) the same way, so while one instruction executes, the next
        is already being decoded and the one after that fetched. Inside a multiplier, the work is pipelined too: a new multiplication can start every tick
        even though each one takes several ticks to finish.
      </p>

      <h2>Way 2: SIMD, one instruction for many numbers</h2>
      <p>
        Remember that a processor must fetch and decode every instruction. If you add two lists of 16 numbers one pair at a time, that is 16
        instructions. <strong>SIMD</strong> (single instruction, multiple data) widens the registers and the ALU so one instruction adds several pairs at
        once. Each position is a <strong>lane</strong>.
      </p>
      <Figure title="One instruction, many additions" caption="Choose the number of lanes and press Play. Each colour is one instruction doing several additions at once.">
        <Simd />
      </Figure>
      <p>
        Modern CPUs have 256-bit (AVX2) or 512-bit (AVX-512) vector registers: 8 or 16 FP32 lanes. The saving is not only arithmetic; it is also 16× fewer
        instructions to fetch and decode. GPUs push the idea further: one instruction drives 32 threads at once, a group NVIDIA calls a
        <Term tip="A group of 32 GPU threads that execute the same instruction together, each on its own data. Part C explains warps."> warp</Term>.
      </p>
      <Analogy>
        <p>
          SIMD is a teacher saying &quot;everyone, turn to page 12&quot; to the whole class, instead of telling each student one at a time. One
          instruction, many workers obeying it.
        </p>
      </Analogy>

      <h2>Way 3: many cores</h2>
      <p>
        A <strong>core</strong> is a complete processor: its own control unit, registers and ALUs. Put several on one chip and each can run a different
        program, or a different piece of the same one. Desktop CPUs have about 8 to 24 cores, server CPUs up to around 192.
      </p>

      <Figure title="More cores, more jobs at once" caption="Each colour is a different program, or a different piece of one."><ManyCores /></Figure>

      <h2>Way 4: a GPU, thousands of simple workers</h2>
      <p>
        A CPU and a GPU spend their transistors differently. A CPU core is an <strong>expert</strong>: it has elaborate machinery to guess which way the program will go at each yes/no decision, to run instructions out of order when that saves time, and hide memory delays with big caches, so that one stream of instructions runs as fast as
        possible. A GPU gives most of that up and fills the chip with <strong>simple arithmetic units</strong> instead, betting that there is so much
        independent work that some of it is always ready to run.
      </p>
      <Figure title="A CPU is for haste, a GPU is for volume" caption="Schematic floor plans, not to scale. Numbers are for a 16-core desktop CPU (Zen 5 class) and an NVIDIA H100 SXM; approximate.">
        <CpuVsGpu />
      </Figure>
      <DataTable
        head={["", "CPU", "GPU"]}
        rows={[
          ["Personality", "A few experts", "An army of simple workers"],
          ["Best at", "One complicated task with many decisions", "The same simple step on millions of numbers"],
          ["Area spent on", "Control logic and large caches", "Arithmetic units and registers"],
          ["Hides memory delays by", "Caches and prediction", "Switching to other ready threads"],
          ["Typical AI use", "Small models, pre/post-processing, orchestration", "Training and most large-model inference"],
        ]}
      />
      <Picture>
        <p>
          A CPU is a small team of master chefs, each able to cook anything quickly. A GPU is a stadium full of line cooks who can each only chop, but
          there are seventeen thousand of them and they all chop at once.
        </p>
      </Picture>

      <h2>The limit: Amdahl&apos;s law</h2>
      <p>
        Parallelism has a ceiling. Almost every job has some part that must happen in order: loading data, a final sum, a decision. Call the fraction that
        can run in parallel <Tex>{"p"}</Tex>. With <Tex>{"N"}</Tex> workers, the parallel part shrinks by <Tex>{"N"}</Tex>, but the serial part does not
        shrink at all:
      </p>
      <Tex block>{"\\text{speedup} = \\frac{1}{(1-p) + \\dfrac{p}{N}} \\quad\\xrightarrow{N\\to\\infty}\\quad \\frac{1}{1-p}"}</Tex>
      <Figure title="The slow part sets the limit" caption="Drag the parallel fraction. Even at 95% parallel, no number of workers gets you past 20×.">
        <Amdahl />
      </Figure>
      <p>
        This is Gene Amdahl&apos;s 1967 observation. It is why chips with thousands of workers only make sense for problems that are almost
        <em> entirely</em> parallel. Luckily, the core of AI is exactly that.
      </p>

      <h2>Why AI is a perfect fit</h2>
      <p>
        Remember that a neural-network layer is a grid of weights times a list of inputs. Every output is one row of weights times that list: multiply the pairs, add them
          up. When many inputs go through together, each input is one column, and the outputs form a grid too: one number for every pair of row and column.
          The next chapter builds this step by step. What matters here is that <strong>no output depends on any other output</strong>. An 8×8 output has 64 independent jobs; a real layer has millions. Problems like this are
        called <strong>embarrassingly parallel</strong>, and the parallel fraction is extremely close to 100%.
      </p>
      <Figure title="Each worker takes a block of the answer" caption="Choose how many workers share the output and press Play. Each colour is one worker filling in its block of cells.">
        <MatmulParallel />
      </Figure>
      <p>
        Even inside each output cell, the multiplications are independent; only the final adding-up has to combine them, and that can be done as a tree in
        a few steps. So AI chips can throw tens of thousands of lanes at a single layer. That is why GPUs took over deep learning.
      </p>
      <Callout>
        Matrix multiplication has vast, regular, independent work. That is the single property that lets GPUs, TPUs and every other AI accelerator
        turn more transistors into more speed.
      </Callout>

      <h2>The catch: an army must be fed</h2>
      <p>
        Here is where the von Neumann bottleneck comes back. Each worker needs operands. One lane doing one multiply-add per tick at 1.8 GHz, with a
        fresh 2-byte number each time, needs 3.6 GB/s. Multiply by 16,384 lanes and the army wants about <strong>59 TB/s</strong>. HBM delivers 3.35 TB/s.
      </p>
      <Figure title="More workers are hungrier workers" caption="More lanes means more hunger. Without reuse, adding workers only adds idle workers.">
        <FeedingProblem />
      </Figure>
      <p>
        So parallel hardware makes the memory wall <em>worse</em>: compute scales with the number of workers, but the door to the pantry does not. The way
        out is reuse: load a number once into fast on-chip memory and let many workers use it. Matrix multiplication allows huge reuse, because each weight is needed once for every input that goes through together. Much of fast AI software is about arranging the work so that this reuse really happens.
      </p>

      <Quiz
        q="A program is 90% parallel. What is the most speedup you can ever get, however many workers you add?"
        choices={["90×", "10×", "9×", "Unlimited"]}
        answer={1}
        explain="The 10% serial part never shrinks, so time can at best drop to 0.1 of the original: a 10× speedup. Amdahl's limit is 1/(1−p)."
      />
      <Quiz
        q="Why does a GPU with thousands of lanes often sit mostly idle while a language model writes for a single user?"
        choices={["The work is not parallel", "Each weight fetched from memory is used only once, and memory cannot feed that many lanes", "GPUs cannot do multiply-add", "The clock is too slow"]}
        answer={1}
        explain="The work is very parallel, but without reuse every lane needs a fresh number from HBM each tick. Bandwidth, not lanes, sets the speed."
      />

      <Recap items={[
        <>Chips got faster after 2005 by doing more at once, not by ticking faster.</>,
        <>Four kinds of parallelism: <strong>pipelining</strong> (overlap stages), <strong>SIMD</strong> (one instruction, many lanes), <strong>multiple cores</strong>, and the GPU&apos;s <strong>thousands of simple workers</strong>.</>,
        <>A CPU is a few experts optimised for one fast stream of work; a GPU is an army optimised for the same simple step on huge data.</>,
        <><strong>Amdahl&apos;s law</strong>: the serial part caps speedup at 1/(1−p). Matrix multiplication is almost entirely parallel, which is why AI suits GPUs.</>,
        <>More workers need more data per second. Without <strong>reuse</strong>, parallel hardware waits on memory.</>,
      ]} />
      <p>
          That ends the lesson on the machine. You now know its parts, its two walls (memory and heat), and the way around them: do many things at once, and use each
          number you fetch many times.
        </p>
        <p>Next: <em>Matrix multiplication, the core operation</em>, because one kind of math fits this machine so well that almost all of AI is built from it.</p>
    </>
  );
}
