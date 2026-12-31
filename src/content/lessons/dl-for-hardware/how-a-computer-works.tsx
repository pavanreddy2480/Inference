"use client";
import { Watch } from "@/components/reader/Watch";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Svg, Label, Tex, palette, fmt,
  Analogy, Picture, Recap, Stats, Choice, Bars, Term, 
} from "@/components/kit";
import { KitchenComputer } from "@/components/figures/anatomy/kitchenmap";
import { SwitchGates } from "@/components/figures/anatomy/gates";
import { ProgramMachine } from "@/components/figures/anatomy/program";
import { Picture3D } from "@/components/kit/picture3d";

/* ----------------------------------------------------------------------------
 * 2. Switches and gates.
 * ------------------------------------------------------------------------- */
function Bit({ x, y, v, onClick, label }: { x: number; y: number; v: number; onClick?: () => void; label?: string }) {
  return (
    <g onClick={onClick} style={{ cursor: onClick ? "pointer" : undefined }}>
      <motion.rect x={x - 18} y={y - 18} width={36} height={36} rx={8} stroke={v ? palette.clay : palette.line} strokeWidth={1.5}
        animate={{ fill: v ? palette.clay : palette.card, fillOpacity: v ? 0.35 : 1 }} />
      <text x={x} y={y + 6} textAnchor="middle" fontSize={17} fontWeight={700} fill={palette.ink} fontFamily="var(--font-code)">{v}</text>
      {label && <text x={x} y={y - 26} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.muted}>{label}</text>}
    </g>
  );
}

/* ----------------------------------------------------------------------------
 * 3. A 4-bit ripple-carry adder: click bits, watch the carry ripple.
 * ------------------------------------------------------------------------- */
function RippleAdder() {
  const [A, setA] = useState([0, 1, 1, 0]); // MSB first: 0110 = 6
  const [B, setB] = useState([0, 1, 1, 1]); // 0111 = 7
  const [run, setRun] = useState(0);
  // compute from LSB (index 3) to MSB (index 0)
  const sum = [0, 0, 0, 0];
  const carry = [0, 0, 0, 0, 0]; // carry[i] = carry INTO column i (from right); carry[4]=0
  let c = 0;
  for (let i = 3; i >= 0; i--) {
    const s = A[i] + B[i] + c;
    sum[i] = s & 1;
    c = s >> 1;
    carry[i] = c; // carry OUT of column i
  }
  const val = (bits: number[]) => bits.reduce((t, x) => t * 2 + x, 0);
  const X = (i: number) => 150 + i * 110;
  return (
    <div>
      <Svg w={660} h={290} label="A four-bit adder. Each column adds two bits and a carry, and passes its carry to the left.">
        <Label x={40} y={64} anchor="start" size={13} bold tone="ink">A</Label>
        <Label x={40} y={124} anchor="start" size={13} bold tone="ink">B</Label>
        <Label x={40} y={244} anchor="start" size={13} bold tone="ink">A+B</Label>
        {[8, 4, 2, 1].map((p, i) => <Label key={p} x={X(i)} y={30} size={11}>{`${p}s`}</Label>)}
        {A.map((v, i) => <Bit key={"a" + i} x={X(i)} y={60} v={v} onClick={() => setA(A.map((o, k) => (k === i ? 1 - o : o)))} />)}
        {B.map((v, i) => <Bit key={"b" + i} x={X(i)} y={120} v={v} onClick={() => setB(B.map((o, k) => (k === i ? 1 - o : o)))} />)}
        {[0, 1, 2, 3].map((i) => {
          const order = 3 - i; // LSB first
          return (
            <g key={"fa" + i}>
              <rect x={X(i) - 34} y={158} width={68} height={44} rx={10} fill={palette.card} stroke={palette.plum} strokeWidth={1.5} />
              <text x={X(i)} y={185} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.ink}>adder</text>
              {/* sum bit appears in order */}
              <motion.g key={`s${run}-${i}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: run ? order * 0.5 + 0.25 : 0 }}>
                <Bit x={X(i)} y={240} v={sum[i]} />
              </motion.g>
              {/* carry arrow to the left */}
              {i > 0 && (
                <motion.g key={`c${run}-${i}`} initial={{ opacity: 0 }} animate={{ opacity: carry[i] ? 1 : 0.25 }} transition={{ delay: run ? order * 0.5 + 0.4 : 0 }}>
                  <path d={`M ${X(i) - 34} 180 L ${X(i - 1) + 38} 180`} stroke={carry[i] ? palette.clay : palette.line} strokeWidth={2} markerEnd="url(#arrow)" fill="none" />
                  <text x={(X(i) + X(i - 1)) / 2} y={172} textAnchor="middle" fontSize={11} fontWeight={600} fill={carry[i] ? palette.clay : palette.muted}>carry {carry[i]}</text>
                </motion.g>
              )}
            </g>
          );
        })}
        <Label x={560} y={64} anchor="start" size={13} tone="ink">= {val(A)}</Label>
        <Label x={560} y={124} anchor="start" size={13} tone="ink">= {val(B)}</Label>
        <Label x={560} y={244} anchor="start" size={13} tone="clay" bold>= {val(sum)}{carry[0] ? " (+16 overflow)" : ""}</Label>
      </Svg>
      <div className="mt-2 flex items-center gap-3 font-sans text-sm text-soft">
        <button onClick={() => setRun(run + 1)} className="min-h-9 cursor-pointer rounded-full bg-sunken px-4 py-1.5 font-sans text-[0.92rem] font-medium text-ink transition hover:bg-hover">Watch the carry ripple</button>
        <span className="text-xs text-muted">Click any bit of A or B to change the numbers.</span>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. The clock.
 * ------------------------------------------------------------------------- */
function Clock() {
  const [ghz, setGhz] = useState(3);
  const ns = 5; // window shown: 5 nanoseconds
  const ticks = Math.round(ghz * ns);
  const W = 640, L = 40, R = 20;
  const xw = (W - L - R) / (ns * ghz); // width of one period
  let d = `M ${L} 90`;
  for (let i = 0; i < ticks; i++) {
    const x0 = L + i * xw;
    d += ` L ${(x0).toFixed(1)} 50 L ${(x0 + xw / 2).toFixed(1)} 50 L ${(x0 + xw / 2).toFixed(1)} 90 L ${(x0 + xw).toFixed(1)} 90`;
  }
  return (
    <div>
      <Svg w={W} h={150} label="A clock signal: a square wave. Higher frequency packs more ticks into the same 5 nanoseconds.">
        <motion.path d={d} fill="none" stroke={palette.sage} strokeWidth={2} />
        {Array.from({ length: ns + 1 }).map((_, i) => (
          <g key={i}>
            <line x1={L + (i * (W - L - R)) / ns} x2={L + (i * (W - L - R)) / ns} y1={100} y2={110} stroke={palette.muted} />
            <Label x={L + (i * (W - L - R)) / ns} y={126} size={11}>{i} ns</Label>
          </g>
        ))}
        <Label x={W / 2} y={146} size={12}>{ticks} ticks in 5 ns · one tick every {(1 / ghz).toFixed(2)} ns</Label>
        <Label x={L} y={36} anchor="start" size={11}>high</Label>
      </Svg>
      <Slider label="Clock speed" value={ghz} min={0.5} max={6} step={0.1} onChange={setGhz} format={(v) => `${v.toFixed(1)} GHz`} />
      <Stats items={[["Ticks per second", fmt(ghz * 1e9)], ["Time per tick", `${(1 / ghz).toFixed(2)} ns`], ["Light travels per tick", `${(30 / ghz).toFixed(1)} cm`]]} />
    </div>
  );
}


/* ----------------------------------------------------------------------------
 * 6. FLOP/s calculator.
 * ------------------------------------------------------------------------- */
const PRESETS = {
  toy: { name: "Simple core", cores: 1, ghz: 1, lanes: 1, fma: 1 },
  cpu: { name: "Desktop CPU", cores: 16, ghz: 5, lanes: 16, fma: 2 },
  gpu: { name: "H100 (FP32)", cores: 132, ghz: 1.98, lanes: 128, fma: 1 },
} as const;
type PK = keyof typeof PRESETS;

function FlopsCalc() {
  const [p, setP] = useState<PK>("cpu");
  const [cfg, setCfg] = useState<{ cores: number; ghz: number; lanes: number; fma: number }>({ ...PRESETS.cpu });
  const pick = (k: PK) => { setP(k); setCfg({ ...PRESETS[k] }); };
  const flops = cfg.cores * cfg.ghz * 1e9 * cfg.lanes * cfg.fma * 2;
  return (
    <div>
      <Choice value={p} onChange={pick} options={(Object.keys(PRESETS) as PK[]).map((k) => ({ value: k, label: PRESETS[k].name }))} />
      <div className="mt-4 space-y-2">
        <Slider label="Cores" value={cfg.cores} min={1} max={256} onChange={(v) => setCfg({ ...cfg, cores: v })} />
        <Slider label="Clock" value={cfg.ghz} min={0.5} max={6} step={0.01} onChange={(v) => setCfg({ ...cfg, ghz: v })} format={(v) => `${v.toFixed(2)} GHz`} />
        <Slider label="Lanes per FMA unit" value={cfg.lanes} min={1} max={128} onChange={(v) => setCfg({ ...cfg, lanes: v })} />
        <Slider label="FMA units per core" value={cfg.fma} min={1} max={4} onChange={(v) => setCfg({ ...cfg, fma: v })} />
      </div>
      <p className="mt-3 text-center font-mono text-xs text-muted">
        {cfg.cores} cores × {cfg.ghz.toFixed(2)} GHz × {cfg.lanes} lanes × {cfg.fma} FMA × 2 FLOPs per FMA
      </p>
      <Stats items={[["Peak", fmt(flops, "FLOP/s")], ["FLOPs per tick (whole chip)", (cfg.cores * cfg.lanes * cfg.fma * 2).toLocaleString("en-US")]]} />
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        So far you have learned that a neural network is a mountain of multiply-adds, that numbers are stored as patterns of bits, and what one multiplier costs. Now we open the whole box. What is actually inside a computer, and how does it turn a list of instructions into
        arithmetic? This chapter builds the whole machine from the bottom: switches, then gates, then an adder, then a processor
        following a program. Every AI chip you will meet later is a variation on this one picture.
      </p>

      <h2>The kitchen picture</h2>
      <p>
        Keep one image in your head for the rest of the course: a <strong>kitchen</strong>. A chef cooks by following a recipe. The chef
        works on a small counter. Ingredients live in a big pantry down the hall, and everything has to come through one door.
      </p>
      <KitchenComputer />
      <p>Press Cook one step and count how many ticks go on fetching and how many on cooking.</p>
      <Analogy>
        <p>
          The chef (the <strong>ALU</strong>) is astonishingly fast, but can only cook what is on the counter (the <strong>registers</strong>).
          Getting an ingredient from the pantry (<strong>memory</strong>) means a trip through the door (the <strong>bus</strong>). A huge amount
          of computer engineering is about one question: how do we keep the chef from standing around waiting for ingredients?
        </p>
      </Analogy>

      <p>
        Open the case of a real desktop computer and you can point at the same parts. This is what the kitchen looks like:
      </p>
      <Picture3D scene="computer" title="The parts inside a real computer" caption="Tap the numbers. Notice that the graphics card is almost a second computer, with its own processor and memory under the fans." />
      <h2>The smallest part: a switch</h2>
      <p>
        A computer chip is made of <strong>transistors</strong>. A transistor is an electrically controlled switch: put a voltage on its
        control wire and current can flow through it; remove the voltage and it stops. On or off, 1 or 0. That is exactly a bit, from the last lesson.
      </p>
      <p>
        One switch cannot do much. But wire a few together and you get <strong>logic gates</strong>, tiny circuits that take bits in and
        give a bit out according to a simple rule. A typical gate needs between 2 and 12 transistors.
      </p>
      <p>Below, the switches are metal contacts that you can see move. In a chip, transistors do the same job.</p>
      <SwitchGates />

      <h2>From gates to arithmetic</h2>
      <p>
        Now we can fill in the small box from the last chapter, the full adder. Look at adding two single bits: 0+0 = 0, 0+1 = 1, 1+1 = 10 in binary (0, carry the 1). The answer bit is
        exactly <strong>XOR</strong>, and the carry is exactly <strong>AND</strong>. So two gates can add two bits. Chain one such adder per
        column, each passing its carry to the next column on the left, and you can add whole numbers, as you did on paper at school.
      </p>
      <Figure title="The carry walks from right to left" caption="A 4-bit adder. Click bits to change A and B, then watch the carry ripple from right to left.">
        <RippleAdder />
      </Figure>
      <p>
        And you already know the next step up: a <strong>multiplier</strong> is a grid of these adders, roughly 64 cells for 8-bit numbers and about a thousand for 32-bit ones.
      </p>
      <Picture>
        <p>
          Switches → gates → adders → multipliers. Every multiply-add in a neural network is, physically, a little cascade of transistors
          flipping on and off. There is nothing else in there.
        </p>
      </Picture>

      <h2>Billions of switches on one slab: the chip itself</h2>
      <p>
        How do so many switches fit together in one place? A processor is a thin slab of silicon, a <strong>die</strong>, a few centimetres across at most, cut from a polished disc called a
        <strong> wafer</strong>. Billions of transistors are printed onto it in layers, with wires stacked above them in more than a dozen
        layers of copper. The die is sealed in a <strong>package</strong> with pins or pads that connect it to the outside world, and, for AI
        chips, often to memory stacks sitting right next to it.
      </p>
      <p>
        The &quot;nm&quot; numbers you hear (5 nm, 4 nm, 3 nm) name a manufacturing generation. They once measured a transistor feature; today they
        are mostly marketing labels, but each generation still packs more transistors into the same area.
      </p>
      <Figure title="A hundred million times more transistors" caption="Transistors per chip, log scale (each tick is 10×). From a 1971 calculator chip to a 2024 AI accelerator: about 100 million times more.">
        <Bars log format={(v) => fmt(v)} items={[
          { label: "Intel 4004 (1971), first single-chip CPU", value: 2300, tone: "blue" },
          { label: "Intel Pentium (1993)", value: 3.1e6, tone: "blue" },
          { label: "Intel Core 2 Duo (2006)", value: 291e6, tone: "sage" },
          { label: "Apple M1 (2020)", value: 16e9, tone: "ochre" },
          { label: "NVIDIA H100 (2022), one 814 mm² die", value: 80e9, tone: "clay" },
          { label: "NVIDIA B200 (2024), two dies in one package", value: 208e9, tone: "clay" },
        ]} />
      </Figure>

      <h2>The clock: the heartbeat</h2>
      <p>
        Signals take time to ripple through gates, as you saw with the carry in the adder. So a processor moves in lock-step to a <strong>clock</strong>:
        a signal that flips between high and low billions of times per second. On each tick, every part of the chip takes one step and passes
        its results on. The tick rate is the <strong>clock frequency</strong>, measured in hertz. 1 GHz means one billion ticks per second, so
        one tick every nanosecond.
      </p>
      <Figure title="Every tick is one beat of work" caption="Drag the clock speed. Modern CPUs run at about 3–6 GHz; GPUs at about 1.5–2 GHz.">
        <Clock />
      </Figure>
      <p>
        Light itself only travels about 30 cm in a nanosecond. Electrical signals on a chip are slower still. That is one deep reason why
        distance matters so much inside a computer, a theme the next chapter is all about. Clock speeds also stopped climbing around 2005
        (faster ticks made chips too hot), which is why modern chips get faster by doing <em>more things per tick</em>, not more ticks.
      </p>

      <h2>Following the recipe: fetch, decode, execute</h2>
      <p>
        A <strong>program</strong> is a list of very simple <strong>instructions</strong>, stored in memory as numbers. The processor runs it
        with an endless three-beat loop:
      </p>
      <ol>
        <li><strong>Fetch:</strong> read the next instruction from memory. A register called the <Term tip="A register holding the memory address of the next instruction. It normally just counts up by one instruction each time.">program counter</Term> says which one.</li>
        <li><strong>Decode:</strong> work out what it means: which operation, which registers.</li>
        <li><strong>Execute:</strong> do it: move a number, add, multiply, compare.</li>
      </ol>
      <p>
        Here is a real-looking program for the most important operation in AI, one multiply-accumulate: <Tex>{"y = y_{\\text{old}} + w \\times x"}</Tex>.
        The running total (10) is already in register r0.
      </p>
      <ProgramMachine />
      <p>
        Count the beats. Eight of the fifteen used the bus, and only two did math. Of five instructions, only <strong>two do arithmetic</strong> (MUL and ADD). Two are loads and one is a store: pure
        data movement. And every instruction had to be fetched across the bus too. The actual math is a small fraction of the work. This is
        the first glimpse of the central problem of AI hardware.
      </p>
      <Callout>
        Real processors fuse the multiply and add into one <strong>FMA</strong> (fused multiply-add) instruction, run many instructions at
        once, and keep instructions in fast caches. But the shape of the problem stays: the ALU is only useful if the data arrives in time.
      </Callout>

      <Watch id="Ml3-kVYLNr8" />

      <h2>Measuring speed: FLOP/s</h2>
      <p>
        For AI we care about one kind of instruction above all: arithmetic on real numbers. A <strong>FLOP</strong> is one floating-point
        operation (one add or one multiply). A fused multiply-add counts as <strong>2 FLOPs</strong>. A chip&apos;s speed is measured in
        <strong> FLOP/s</strong>, FLOPs per second. Careful: &quot;FLOPs&quot; (a count of work) and &quot;FLOP/s&quot; (a rate) are easy to mix up.
      </p>
      <p>The peak rate is a multiplication of a few things:</p>
      <Tex block>{"\\text{peak FLOP/s} = \\text{cores} \\times \\text{clock} \\times \\text{lanes per unit} \\times \\text{units per core} \\times 2"}</Tex>
      <p>
        &quot;Lanes&quot; means how many numbers one instruction works on at once, which is explained in <em>Doing many things at once</em>, three chapters from now. A <strong>core</strong> is one complete processor; a chip can hold many. The final 2 is there because each unit does a multiply and an add. Try the presets.
      </p>
      <Figure title="Cores × lanes × clock gives the peak" caption="Peak FP32 arithmetic. Desktop CPU = a 16-core chip with AVX-512 (e.g. Ryzen 9 9950X). Presets are approximate: real all-core clocks are lower than the boost clock, and the H100 reaches about 990 TFLOP/s in BF16 using its tensor cores, far above this FP32 figure.">
        <FlopsCalc />
      </Figure>
      <p>
        A single simple core: 2 billion FLOP/s. A modern desktop CPU: about 5 trillion. A datacenter GPU: about 67 trillion in plain FP32 and
        nearly 1,000 trillion with its matrix units. Those are <em>peaks</em>, reached only if the data arrives fast enough. Whether it does is the big question.
      </p>

      <Recap items={[
        <>A computer is a kitchen: the <strong>ALU</strong> cooks, <strong>registers</strong> are the counter, <strong>memory</strong> is the pantry, the <strong>bus</strong> is the door.</>,
        <>Transistors are switches; switches make gates; gates make adders; adders make multipliers. AI arithmetic is billions of these flipping.</>,
        <>A <strong>clock</strong> ticks billions of times per second; chips now get faster by doing more per tick, not by ticking faster.</>,
        <>A processor runs <strong>fetch → decode → execute</strong>. Most instructions in a simple multiply-add program just move data.</>,
        <>Speed is measured in <strong>FLOP/s</strong> = cores × clock × lanes × units × 2. Peaks only happen if data keeps up.</>,
      ]} />
      <p>Next: <em>Memory hierarchy and the von Neumann bottleneck</em>, about the pantry problem: why fetching a number costs far more than using it, and the layers of memory built to hide that.</p>
    </>
  );
}
