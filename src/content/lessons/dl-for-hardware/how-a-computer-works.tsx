"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Box, Arrow, Label, Tex, palette, fmt,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars, Term, type Tone,
} from "@/components/kit";
import { Picture3D } from "@/components/kit/picture3d";

/* ----------------------------------------------------------------------------
 * 1. The kitchen map: every part of a computer as a part of a kitchen.
 * ------------------------------------------------------------------------- */
const KITCHEN: { id: string; name: string; real: string; what: string; tone: Tone }[] = [
  { id: "alu", name: "Chef", real: "ALU (arithmetic logic unit)", what: "Does the actual work: add, multiply, compare. Fast, but can only touch what is on the counter.", tone: "clay" },
  { id: "reg", name: "Counter", real: "Registers", what: "A handful of slots right next to the chef. Tiny (a few dozen numbers) but instant to reach.", tone: "ochre" },
  { id: "recipe", name: "Recipe card", real: "Program (instructions)", what: "A list of tiny steps: fetch this, multiply those, store that. The chef follows it one line at a time.", tone: "plum" },
  { id: "door", name: "Kitchen door", real: "Bus / memory interface", what: "The only way in or out of the pantry. Everything the chef uses has to come through it.", tone: "muted" },
  { id: "mem", name: "Pantry", real: "Memory (DRAM)", what: "Huge storage for ingredients (data) and recipes (programs). Holds billions of numbers, but it is a walk away.", tone: "blue" },
  { id: "clock", name: "Metronome", real: "Clock", what: "Ticks billions of times a second. Every step happens in time with a tick.", tone: "sage" },
];

function KitchenMap() {
  const [sel, setSel] = useState("alu");
  const on = (id: string) => sel === id;
  const k = KITCHEN.find((x) => x.id === sel)!;
  const hit = (id: string) => ({ onClick: () => setSel(id), style: { cursor: "pointer" } });
  return (
    <div>
      <Svg w={660} h={260} label="A kitchen: chef at a counter, recipe card, a door to a large pantry, and a metronome, each mapped to a computer part">
        {/* processor boundary */}
        <rect x={14} y={20} width={350} height={220} rx={16} fill="none" stroke={palette.line} strokeDasharray="6 5" />
        <Label x={30} y={40} anchor="start" size={11} bold>the processor (CPU core)</Label>
        <g {...hit("alu")}><Box x={40} y={70} w={120} h={70} label="Chef" sub="ALU" tone="clay" fill={on("alu")} /></g>
        <g {...hit("reg")}><Box x={190} y={70} w={140} h={70} label="Counter" sub="registers" tone="ochre" fill={on("reg")} /></g>
        <g {...hit("recipe")}><Box x={40} y={165} w={120} h={56} label="Recipe card" sub="program" tone="plum" fill={on("recipe")} /></g>
        <g {...hit("clock")}><Box x={190} y={165} w={140} h={56} label="Metronome" sub="clock" tone="sage" fill={on("clock")} /></g>
        {/* door */}
        <g {...hit("door")}>
          <rect x={380} y={100} width={44} height={60} rx={4} fill={on("door") ? palette.sunken : palette.card} stroke={palette.ink} strokeWidth={1.5} />
          <circle cx={414} cy={132} r={3} fill={palette.ink} />
          <Label x={402} y={180} size={11} bold>door</Label>
          <Label x={402} y={194} size={11}>(bus)</Label>
        </g>
        <Arrow x1={366} y1={118} x2={378} y2={118} />
        <Arrow x1={438} y1={142} x2={426} y2={142} />
        {/* pantry */}
        <g {...hit("mem")}>
          <rect x={440} y={20} width={206} height={220} rx={16} fill={on("mem") ? palette.blue : palette.card} fillOpacity={on("mem") ? 0.15 : 1} stroke={palette.blue} strokeWidth={1.5} />
          <Label x={543} y={42} size={13} bold tone="ink">Pantry (memory)</Label>
          {Array.from({ length: 5 }).map((_, r) => Array.from({ length: 7 }).map((__, c) => (
            <rect key={`${r}${c}`} x={458 + c * 26} y={58 + r * 32} width={20} height={24} rx={3} fill={palette.sunken} stroke={palette.line} strokeWidth={0.8} />
          )))}
          <Label x={543} y={230} size={11}>billions of labelled shelves</Label>
        </g>
      </Svg>
      <div className="mt-3 rounded-xl bg-sunken p-4 font-sans text-sm">
        <span className="font-semibold" style={{ color: palette[k.tone] }}>{k.name} = {k.real}.</span>{" "}
        <span className="text-soft">{k.what}</span>
      </div>
      <div className="mt-2 flex flex-wrap gap-2 font-sans text-xs">
        {KITCHEN.map((x) => (
          <button key={x.id} onClick={() => setSel(x.id)} className={`rounded-full border px-3 py-1 transition ${sel === x.id ? "border-line2 bg-[var(--card-strong)] text-ink" : "border-line text-muted hover:text-ink"}`}>{x.name}</button>
        ))}
      </div>
    </div>
  );
}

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

function Gates() {
  const [a, setA] = useState(1);
  const [b, setB] = useState(0);
  const gates = [
    { n: "AND", v: a & b, rule: "1 only if both are 1" },
    { n: "OR", v: a | b, rule: "1 if either is 1" },
    { n: "XOR", v: a ^ b, rule: "1 if they differ" },
    { n: "NOT A", v: a ? 0 : 1, rule: "flips A" },
  ];
  return (
    <div>
      <Svg w={640} h={250} label="Two input bits feed four logic gates: AND, OR, XOR and NOT. Click the inputs to flip them.">
        {/* transistor-as-switch inset */}
        <Bit x={70} y={80} v={a} onClick={() => setA(a ? 0 : 1)} label="A (click)" />
        <Bit x={70} y={170} v={b} onClick={() => setB(b ? 0 : 1)} label="B (click)" />
        {gates.map((g, i) => {
          const y = 40 + i * 54;
          return (
            <g key={g.n}>
              <motion.line x1={90} y1={80} x2={250} y2={y + 18} stroke={a ? palette.clay : palette.line} strokeWidth={1.5} animate={{ opacity: a ? 0.9 : 0.4 }} />
              {g.n !== "NOT A" && <motion.line x1={90} y1={170} x2={250} y2={y + 18} stroke={b ? palette.clay : palette.line} strokeWidth={1.5} animate={{ opacity: b ? 0.9 : 0.4 }} />}
              <rect x={250} y={y} width={110} height={36} rx={18} fill={palette.card} stroke={palette.plum} strokeWidth={1.5} />
              <text x={305} y={y + 23} textAnchor="middle" fontSize={13} fontWeight={700} fill={palette.ink}>{g.n}</text>
              <motion.line x1={360} y1={y + 18} x2={430} y2={y + 18} stroke={g.v ? palette.clay : palette.line} strokeWidth={2} />
              <Bit x={452} y={y + 18} v={g.v} />
              <Label x={484} y={y + 23} anchor="start" size={12}>{g.rule}</Label>
            </g>
          );
        })}
      </Svg>
    </div>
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
 * 5. Fetch-decode-execute of a tiny multiply-accumulate program.
 * ------------------------------------------------------------------------- */
const PROG = [
  { op: "LOAD  r1, [w]", say: "copy w from memory into register r1" },
  { op: "LOAD  r2, [x]", say: "copy x from memory into register r2" },
  { op: "MUL   r3, r1, r2", say: "r3 = r1 × r2" },
  { op: "ADD   r0, r0, r3", say: "r0 = r0 + r3 (the running total)" },
  { op: "STORE r0, [y]", say: "copy r0 back to memory at y" },
];
type St = { pc: number; phase: "fetch" | "decode" | "execute"; regs: (number | null)[]; mem: { w: number; x: number; y: number | null }; bus: "none" | "toCpu" | "toMem"; busWhat?: string; alu?: string };

function buildStates(): St[] {
  const s: St[] = [];
  const regs: (number | null)[] = [10, null, null, null];
  const mem = { w: 3, x: 4, y: null as number | null };
  for (let pc = 0; pc < PROG.length; pc++) {
    s.push({ pc, phase: "fetch", regs: [...regs], mem: { ...mem }, bus: "toCpu", busWhat: "instruction" });
    s.push({ pc, phase: "decode", regs: [...regs], mem: { ...mem }, bus: "none" });
    if (pc === 0) { regs[1] = 3; s.push({ pc, phase: "execute", regs: [...regs], mem: { ...mem }, bus: "toCpu", busWhat: "w = 3" }); }
    if (pc === 1) { regs[2] = 4; s.push({ pc, phase: "execute", regs: [...regs], mem: { ...mem }, bus: "toCpu", busWhat: "x = 4" }); }
    if (pc === 2) { regs[3] = 12; s.push({ pc, phase: "execute", regs: [...regs], mem: { ...mem }, bus: "none", alu: "3 × 4 = 12" }); }
    if (pc === 3) { regs[0] = 22; s.push({ pc, phase: "execute", regs: [...regs], mem: { ...mem }, bus: "none", alu: "10 + 12 = 22" }); }
    if (pc === 4) { mem.y = 22; s.push({ pc, phase: "execute", regs: [...regs], mem: { ...mem }, bus: "toMem", busWhat: "y = 22" }); }
  }
  return s;
}
const STATES = buildStates();

function FetchDecodeExecute() {
  const steps = STATES.map((st) => {
    const ins = PROG[st.pc];
    const text = st.phase === "fetch"
      ? <>The control unit asks memory for instruction #{st.pc + 1} (the program counter says which). It travels over the bus.</>
      : st.phase === "decode"
        ? <>Decode <code>{ins.op}</code>: it means &quot;{ins.say}&quot;. The control unit sets up the right wires.</>
        : st.alu
          ? <>Execute: the ALU computes <strong>{st.alu}</strong>, all inside the core. No trip to memory needed.</>
          : st.bus === "toMem"
            ? <>Execute: the result travels back over the bus and is written to memory.</>
            : <>Execute: the value travels from memory over the bus into a register.</>;
    return { title: `${st.phase[0].toUpperCase() + st.phase.slice(1)}: ${ins.op}`, text };
  });
  return (
    <Stepper steps={steps} autoPlayMs={1500} render={(i) => {
      const st = STATES[i];
      const busY = 130;
      return (
        <Svg w={660} h={290} label="A processor running a five-instruction program that multiplies two numbers and adds to a running total">
          {/* CPU */}
          <rect x={10} y={14} width={360} height={266} rx={14} fill="none" stroke={palette.line} strokeDasharray="6 5" />
          <Label x={24} y={34} anchor="start" size={11} bold>processor</Label>
          <Box x={24} y={44} w={150} h={52} label="Control unit" sub={`program counter = ${st.pc + 1}`} tone="plum" fill={st.phase !== "execute"} />
          <Box x={24} y={210} w={150} h={56} label="ALU" sub={st.alu ?? "idle"} tone="clay" fill={!!st.alu} />
          <text x={276} y={60} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.ink}>registers</text>
          {st.regs.map((r, k) => (
            <g key={k}>
              <rect x={200} y={70 + k * 44} width={150} height={36} rx={8} fill={palette.card} stroke={palette.ochre} strokeWidth={1.5} />
              <text x={214} y={93 + k * 44} fontSize={12} fill={palette.muted} fontFamily="var(--font-code)">r{k}</text>
              <motion.text key={`${k}-${r}`} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} x={300} y={94 + k * 44} textAnchor="middle" fontSize={15} fontWeight={700} fill={palette.ink} fontFamily="var(--font-code)">{r ?? "–"}</motion.text>
            </g>
          ))}
          {/* bus */}
          <rect x={370} y={busY - 10} width={84} height={20} rx={4} fill={palette.sunken} stroke={palette.line} />
          <Label x={412} y={busY + 30} size={11} bold>bus</Label>
          {st.bus !== "none" && (
            <motion.g key={i} initial={{ x: st.bus === "toCpu" ? 70 : -70, opacity: 0 }} animate={{ x: 0, opacity: [0, 1, 1] }} transition={{ duration: 0.8 }}>
              <rect x={370} y={busY - 30} width={84} height={18} rx={9} fill={palette.clay} fillOpacity={0.25} stroke={palette.clay} />
              <text x={412} y={busY - 17} textAnchor="middle" fontSize={11} fontWeight={600} fill={palette.ink}>{st.busWhat}</text>
            </motion.g>
          )}
          {/* memory */}
          <rect x={454} y={14} width={196} height={266} rx={14} fill={palette.card} stroke={palette.blue} strokeWidth={1.5} />
          <Label x={552} y={34} size={12} bold tone="ink">memory</Label>
          {PROG.map((p, k) => (
            <g key={p.op}>
              <rect x={466} y={44 + k * 26} width={172} height={22} rx={5} fill={k === st.pc ? palette.plum : palette.sunken} fillOpacity={k === st.pc ? 0.25 : 1} stroke={palette.line} strokeWidth={0.8} />
              <text x={474} y={59 + k * 26} fontSize={11} fill={palette.ink} fontFamily="var(--font-code)">{p.op}</text>
            </g>
          ))}
          {[["w", st.mem.w], ["x", st.mem.x], ["y", st.mem.y]].map(([n, v], k) => (
            <g key={n as string}>
              <rect x={466} y={200 + k * 23} width={172} height={20} rx={5} fill={palette.sunken} stroke={palette.line} strokeWidth={0.8} />
              <text x={474} y={214 + k * 23} fontSize={11} fill={palette.ink} fontFamily="var(--font-code)">{`${n} = ${v ?? "?"}`}</text>
            </g>
          ))}
          <Label x={552} y={192} size={11} bold>data</Label>
        </Svg>
      );
    }} />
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
      <Figure title="A computer is a kitchen" caption="Click any part of the kitchen to see the computer part it stands for.">
        <KitchenMap />
      </Figure>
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
      <Figure title="A few switches make a rule" caption="Click A and B to flip them. Each gate applies its rule instantly. Red wires carry a 1.">
        <Gates />
      </Figure>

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
      <Figure title="Most beats are spent carrying" caption="Step through all 15 beats, or press Play. Watch how many beats involve the bus versus the ALU.">
        <FetchDecodeExecute />
      </Figure>
      <p>
        Count the beats. Of five instructions, only <strong>two do arithmetic</strong> (MUL and ADD). Two are loads and one is a store: pure
        data movement. And every instruction had to be fetched across the bus too. The actual math is a small fraction of the work. This is
        the first glimpse of the central problem of AI hardware.
      </p>
      <Callout>
        Real processors fuse the multiply and add into one <strong>FMA</strong> (fused multiply-add) instruction, run many instructions at
        once, and keep instructions in fast caches. But the shape of the problem stays: the ALU is only useful if the data arrives in time.
      </Callout>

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

      <Quiz
        q="In the five-instruction multiply-accumulate program, how many instructions actually did arithmetic?"
        choices={["All five", "Two (MUL and ADD)", "One", "Four"]}
        answer={1}
        explain="LOAD, LOAD and STORE only move data between memory and registers. Only MUL and ADD use the ALU, and every instruction also had to be fetched."
      />
      <Quiz
        q="A chip has 100 cores at 2 GHz, and each core can do 8 fused multiply-adds per tick. What is its peak?"
        choices={["1.6 TFLOP/s", "3.2 TFLOP/s", "800 GFLOP/s", "16 TFLOP/s"]}
        answer={1}
        explain="100 × 2×10⁹ × 8 FMAs = 1.6×10¹² FMAs per second, and each FMA is 2 FLOPs, so 3.2 TFLOP/s."
      />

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
