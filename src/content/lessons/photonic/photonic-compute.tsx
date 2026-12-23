"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Label, Box, Tex, DataTable, palette, fmt, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Term,
} from "@/components/kit";
import { Picture3D } from "@/components/kit/picture3d";

/* ----------------------------------------------------------------------------
 * 1. Interference: two waves add, and their relative phase decides the sum.
 * ------------------------------------------------------------------------- */
function wavePath(x0: number, x1: number, cy: number, amp: number, phase: number, cycles = 3) {
  const pts: string[] = [];
  const n = 120;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = x0 + t * (x1 - x0);
    const y = cy - amp * Math.sin(2 * Math.PI * cycles * t + phase);
    pts.push(`${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return pts.join(" ");
}

function Interference() {
  const [deg, setDeg] = useState(0);
  const ph = (deg * Math.PI) / 180;
  const A = 20;
  // A sin(t) + A sin(t + ph) = 2A cos(ph/2) sin(t + ph/2)
  const sumAmp = 2 * A * Math.cos(ph / 2);
  const ampRel = Math.abs(2 * Math.cos(ph / 2));
  const power = ampRel * ampRel;
  const word = deg < 30 || deg > 330 ? "in step: the waves reinforce" : deg > 150 && deg < 210 ? "opposite: the waves cancel" : "partly in step";
  return (
    <div>
      <Svg w={640} h={270} label="Two light waves with an adjustable phase difference, and the wave you get when they add">
        <Label x={20} y={44} anchor="start" size={12} tone="ink" bold>wave A</Label>
        <Label x={20} y={60} anchor="start" size={11}>amplitude 1</Label>
        <line x1={130} x2={620} y1={50} y2={50} stroke={palette.line} strokeWidth={0.8} strokeDasharray="3 4" />
        <path d={wavePath(130, 620, 50, A, 0)} fill="none" stroke={palette.blue} strokeWidth={2.2} />

        <Label x={20} y={114} anchor="start" size={12} tone="ink" bold>wave B</Label>
        <Label x={20} y={130} anchor="start" size={11}>shifted {deg}°</Label>
        <line x1={130} x2={620} y1={120} y2={120} stroke={palette.line} strokeWidth={0.8} strokeDasharray="3 4" />
        <path d={wavePath(130, 620, 120, A, ph)} fill="none" stroke={palette.blue} strokeWidth={2.2} strokeOpacity={0.75} />

        <line x1={20} x2={620} y1={158} y2={158} stroke={palette.line} strokeWidth={1} />
        <Label x={20} y={204} anchor="start" size={12} tone="ink" bold>A + B</Label>
        <Label x={20} y={220} anchor="start" size={11}>amplitude {ampRel.toFixed(2)}</Label>
        <line x1={130} x2={620} y1={210} y2={210} stroke={palette.line} strokeWidth={0.8} strokeDasharray="3 4" />
        <path d={wavePath(130, 620, 210, sumAmp, ph / 2)} fill="none" stroke={palette.clay} strokeWidth={2.6} />
        <Label x={375} y={262} size={12} tone="ink">{word}</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Phase of wave B" value={deg} min={0} max={360} step={5} onChange={setDeg} format={(v) => `${v}°`} />
      </div>
      <Stats items={[["Sum amplitude", ampRel.toFixed(2)], ["Detector reads (amplitude²)", power.toFixed(2)], ["Compared with one wave alone", `${power.toFixed(2)}×`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. The Mach-Zehnder interferometer: coupler, phase shifter, coupler.
 * ------------------------------------------------------------------------- */
function Mzi() {
  const [deg, setDeg] = useState(90);
  const th = (deg * Math.PI) / 180;
  const upper = Math.sin(th / 2) ** 2; // bar port (same side as the input)
  const lower = Math.cos(th / 2) ** 2; // cross port
  return (
    <div>
      <Svg w={640} h={220} label="A Mach-Zehnder interferometer: light enters the top, is split in two, one arm is delayed by a phase, and the two arms recombine">
        <Label x={20} y={58} anchor="start" size={12} tone="ink" bold>light in</Label>
        <Label x={20} y={74} anchor="start" size={11}>amplitude 1</Label>
        <line x1={20} x2={120} y1={84} y2={84} stroke={palette.clay} strokeWidth={3} />
        <line x1={20} x2={120} y1={140} y2={140} stroke={palette.line} strokeWidth={2} />
        <Label x={20} y={160} anchor="start" size={11}>nothing in</Label>

        <rect x={120} y={70} width={44} height={84} rx={8} fill={palette.sunken} stroke={palette.blue} strokeWidth={1.5} />
        <Label x={142} y={116} size={11} tone="ink">50:50</Label>
        <Label x={142} y={186} size={11}>coupler</Label>

        <path d="M164,84 C200,84 200,60 236,60 L364,60 C400,60 400,84 436,84" fill="none" stroke={palette.blue} strokeWidth={2.4} />
        <path d="M164,140 C200,140 200,164 236,164 L364,164 C400,164 400,140 436,140" fill="none" stroke={palette.blue} strokeWidth={2.4} />
        <Label x={300} y={152} size={11}>arm 2: amplitude 0.71</Label>
        <motion.rect x={262} y={46} width={76} height={28} rx={6} stroke={palette.ochre} strokeWidth={1.5}
          fill={palette.ochre} initial={false} animate={{ fillOpacity: 0.12 + 0.5 * (deg / 360) }} />
        <Label x={300} y={65} size={12} tone="ink" bold>θ = {deg}°</Label>
        <Label x={300} y={34} size={11}>phase shifter (heater) on arm 1</Label>

        <rect x={436} y={70} width={44} height={84} rx={8} fill={palette.sunken} stroke={palette.blue} strokeWidth={1.5} />
        <Label x={458} y={116} size={11} tone="ink">50:50</Label>
        <Label x={458} y={186} size={11}>coupler</Label>

        <line x1={480} x2={500} y1={84} y2={84} stroke={palette.blue} strokeWidth={2} />
        <line x1={480} x2={500} y1={140} y2={140} stroke={palette.blue} strokeWidth={2} />
        <rect x={500} y={76} width={110} height={16} rx={4} fill={palette.sunken} />
        <rect x={500} y={132} width={110} height={16} rx={4} fill={palette.sunken} />
        <motion.rect x={500} y={76} height={16} rx={4} fill={palette.clay} fillOpacity={0.75} initial={false} animate={{ width: Math.max(2, upper * 110) }} />
        <motion.rect x={500} y={132} height={16} rx={4} fill={palette.clay} fillOpacity={0.75} initial={false} animate={{ width: Math.max(2, lower * 110) }} />
        <Label x={500} y={68} anchor="start" size={11} tone="ink">top out: {(upper * 100).toFixed(0)}%</Label>
        <Label x={500} y={166} anchor="start" size={11} tone="ink">bottom out: {(lower * 100).toFixed(0)}%</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Phase shift θ" value={deg} min={0} max={180} step={5} onChange={setDeg} format={(v) => `${v}°`} />
      </div>
      <Stats items={[["Top output power", `sin²(θ/2) = ${upper.toFixed(2)}`], ["Bottom output power", `cos²(θ/2) = ${lower.toFixed(2)}`], ["Total", `${(upper + lower).toFixed(2)} (nothing lost)`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. A full 4x4 matrix: modulators, mesh V†, diagonal Σ, mesh U, detectors.
 * ------------------------------------------------------------------------- */
const GY = [56, 96, 136, 176];
const COLS: number[][][] = [[[0, 1], [2, 3]], [[1, 2]], [[0, 1], [2, 3]], [[1, 2]]];

function MeshCols({ x0, active, name }: { x0: number; active: boolean; name: string }) {
  return (
    <motion.g initial={false} animate={{ opacity: active ? 1 : 0.35 }}>
      {COLS.map((pairs, c) => pairs.map(([a, b]) => (
        <rect key={`${c}-${a}`} x={x0 + c * 34} y={GY[a] - 9} width={26} height={GY[b] - GY[a] + 18} rx={7}
          fill={palette.card} stroke={palette.plum} strokeWidth={1.6} />
      )))}
      <Label x={x0 + 64} y={212} size={12} tone="ink" bold>{name}</Label>
      <Label x={x0 + 64} y={226} size={11}>6 MZIs</Label>
    </motion.g>
  );
}

function MatrixMesh() {
  const stages = [94, 200, 291, 390, 506]; // x of the light front at each step
  const steps = [
    { title: "Encode the input vector", text: <>Each number of <Tex>{"x"}</Tex> is turned into the brightness (amplitude) of light on its own waveguide. A <Term tip="Digital-to-analog converter: turns a digital number into a voltage.">DAC</Term> sets a voltage, and a <Term tip="A device that changes how much light passes, controlled by a voltage, billions of times per second.">modulator</Term> imprints it on the laser light. This is the first electrical-to-optical crossing.</> },
    { title: "Mesh V† mixes the four beams", text: <>Six MZIs in four columns. Each one mixes a neighbouring pair, exactly like the single MZI above. Together they perform a 4×4 rotation, the <Tex>{"V^\\dagger"}</Tex> factor of the matrix. No energy is spent per multiply: the light simply passes.</> },
    { title: "Σ scales each beam", text: <>One attenuator per waveguide dims each beam by a fixed factor. These are the singular values, the <Tex>{"\\Sigma"}</Tex> of <Tex>{"W = U \\Sigma V^\\dagger"}</Tex>. (In practice each attenuator is another MZI with one output thrown away.)</> },
    { title: "Mesh U mixes again", text: <>A second mesh of six MZIs performs the <Tex>{"U"}</Tex> rotation. The light that leaves now carries <Tex>{"y = Wx"}</Tex>: 16 multiply-adds done in the time light takes to cross a few millimetres of chip, roughly tens of picoseconds.</> },
    { title: "Detect and convert back", text: <>Photodetectors turn each beam into a current, and an <Term tip="Analog-to-digital converter: turns a voltage or current into a digital number.">ADC</Term> turns that into a number. This is the second crossing, optical back to electrical. The activation function, the next layer's input, and any storage all happen in electronics.</> },
  ];
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={660} h={240} label="A 4 by 4 photonic matrix multiplier: modulators, a first mesh of six interferometers, a column of attenuators, a second mesh, and detectors">
        <Label x={50} y={24} size={11} tone="ink" bold>DAC + modulator</Label>
        <Label x={530} y={24} size={11} tone="ink" bold>detector + ADC</Label>
        {GY.map((y, i) => (
          <g key={i}>
            <line x1={78} x2={512} y1={y} y2={y} stroke={palette.blue} strokeWidth={1.8} strokeOpacity={0.7} />
            <Box x={22} y={y - 13} w={56} h={26} tone="blue" fill label={`x${i + 1}`} size={12} active={s === 0} />
            <motion.path d={`M512,${y - 12} L522,${y - 12} A12,12 0 0 1 522,${y + 12} L512,${y + 12} Z`} fill={palette.sage} fillOpacity={0.3}
              stroke={palette.sage} strokeWidth={1.5} initial={false} animate={{ opacity: s === 4 ? 1 : 0.4 }} />
            <Box x={548} y={y - 13} w={56} h={26} tone="clay" fill label={`y${i + 1}`} size={12} active={s === 4} />
            <motion.rect x={282} y={y - 8} width={18} height={16} rx={4} fill={palette.ochre} fillOpacity={0.3} stroke={palette.ochre} strokeWidth={1.4}
              initial={false} animate={{ opacity: s === 2 ? 1 : 0.35 }} />
          </g>
        ))}
        <MeshCols x0={112} active={s === 1} name="mesh V†" />
        <motion.g initial={false} animate={{ opacity: s === 2 ? 1 : 0.35 }}>
          <Label x={291} y={212} size={12} tone="ink" bold>Σ</Label>
          <Label x={291} y={226} size={11}>4 dimmers</Label>
        </motion.g>
        <MeshCols x0={334} active={s === 3} name="mesh U" />
        {GY.map((y, i) => (
          <motion.circle key={"p" + i} r={5} cy={y} fill={palette.clay} initial={false} animate={{ cx: stages[s] }} transition={{ duration: 0.6 }} />
        ))}
      </Svg>
    )} />
  );
}

/* ----------------------------------------------------------------------------
 * 4. Broadcast and weight: colours on one waveguide, one ring per colour.
 * ------------------------------------------------------------------------- */
function RingBank() {
  const xs = [0.5, 1.0, 0.25];
  const ws = [0.8, 0.2, 0.6];
  const tones: Tone[] = ["blue", "sage", "ochre"];
  const rx = [270, 370, 470];
  const sum = xs.reduce((a, x, i) => a + x * ws[i], 0);
  return (
    <Svg w={660} h={230} label="Three input values on three wavelengths share one waveguide; three microrings each dim one wavelength; a photodetector adds what is left">
      {xs.map((x, i) => (
        <g key={i}>
          <Box x={14} y={34 + i * 50} w={92} h={34} tone={tones[i]} fill label={`λ${i + 1}: x = ${x}`} size={11} />
          <line x1={106} x2={160} y1={51 + i * 50} y2={124} stroke={palette[tones[i]]} strokeWidth={2} />
        </g>
      ))}
      <rect x={160} y={108} width={36} height={32} rx={6} fill={palette.sunken} stroke={palette.line} />
      <Label x={178} y={128} size={11} tone="ink">mux</Label>
      <line x1={196} x2={560} y1={124} y2={124} stroke={palette.blue} strokeWidth={3} />
      <Label x={420} y={146} size={11}>one waveguide, three colours</Label>
      {rx.map((x, i) => (
        <g key={"r" + i}>
          <circle cx={x} cy={96} r={18} fill="none" stroke={palette[tones[i]]} strokeWidth={3} />
          <Label x={x} y={64} size={11} tone="ink" bold>ring {i + 1}</Label>
          <Label x={x} y={176} size={11} tone="ink">keeps {Math.round(ws[i] * 100)}% of λ{i + 1}</Label>
          <Label x={x} y={192} size={11}>{xs[i]} × {ws[i]} = {(xs[i] * ws[i]).toFixed(2)}</Label>
        </g>
      ))}
      <path d="M560,108 L572,108 A16,16 0 0 1 572,140 L560,140 Z" fill={palette.sage} fillOpacity={0.3} stroke={palette.sage} strokeWidth={1.5} />
      <Label x={572} y={90} size={11} tone="ink" bold>photodetector</Label>
      <Label x={600} y={176} size={12} tone="clay" bold>Σ = {sum.toFixed(2)}</Label>
      <Label x={600} y={192} size={11}>one dot product</Label>
      <Label x={330} y={222} size={11}>values and weights are illustrative</Label>
    </Svg>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Temperature drift of a microring: the dip moves, the weight changes.
 * ------------------------------------------------------------------------- */
function RingDrift() {
  const [dT, setDT] = useState(0);
  const hw = 0.05; // half width at half maximum, nm (Q about 15,000 at 1550 nm)
  const depth = 0.95;
  const shift = 0.08 * dT; // nm per kelvin for a silicon ring, approximate
  const laser = 0.05; // laser sits on the slope of the dip, nm from the cold resonance
  const T = (d: number) => 1 - depth / (1 + (d / hw) ** 2);
  const w0 = T(laser);
  const w = T(laser - shift);
  const X0 = 60, X1 = 620, Y0 = 30, Y1 = 190;
  const lo = -0.3, hi = 0.4;
  const px = (l: number) => X0 + ((l - lo) / (hi - lo)) * (X1 - X0);
  const py = (t: number) => Y1 - t * (Y1 - Y0);
  const pts: string[] = [];
  for (let i = 0; i <= 200; i++) {
    const l = lo + (i / 200) * (hi - lo);
    pts.push(`${i ? "L" : "M"}${px(l).toFixed(1)},${py(T(l - shift)).toFixed(1)}`);
  }
  return (
    <div>
      <Svg w={660} h={240} label="Transmission of a microring versus wavelength: a narrow dip that slides to the right as the ring warms up, changing how much of the laser light passes">
        <line x1={X0} x2={X1} y1={Y1} y2={Y1} stroke={palette.line} />
        <line x1={X0} x2={X0} y1={Y0} y2={Y1} stroke={palette.line} />
        {[0, 0.5, 1].map((t) => (
          <g key={t}>
            <line x1={X0} x2={X1} y1={py(t)} y2={py(t)} stroke={palette.line} strokeWidth={0.5} strokeDasharray="3 4" />
            <Label x={X0 - 6} y={py(t) + 4} anchor="end" size={11}>{t}</Label>
          </g>
        ))}
        <Label x={X0 - 40} y={Y0 - 10} anchor="start" size={11}>light passed</Label>
        {[-0.2, 0, 0.2, 0.4].map((l) => <Label key={l} x={px(l)} y={Y1 + 16} size={11}>{l > 0 ? "+" : ""}{l.toFixed(1)}</Label>)}
        <Label x={(X0 + X1) / 2} y={Y1 + 36} size={11}>wavelength, nm away from the cold ring&apos;s resonance</Label>
        <path d={pts.join(" ")} fill="none" stroke={palette.plum} strokeWidth={2.4} />
        <line x1={px(laser)} x2={px(laser)} y1={Y0} y2={Y1} stroke={palette.clay} strokeWidth={2} strokeDasharray="5 3" />
        <Label x={px(laser) + 6} y={Y0 + 4} anchor="start" size={11} tone="clay" bold>laser λ1 (fixed)</Label>
        <motion.circle cx={px(laser)} r={6} fill={palette.clay} initial={false} animate={{ cy: py(w) }} />
        <circle cx={px(laser)} cy={py(w0)} r={5} fill="none" stroke={palette.ink} strokeDasharray="2 2" />
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Ring warms by" value={dT} min={0} max={3} step={0.1} onChange={setDT} format={(v) => `${v.toFixed(1)} K`} />
      </div>
      <Stats items={[["Resonance shift", `${shift.toFixed(2)} nm`], ["Weight wanted", w0.toFixed(2)], ["Weight you get", w.toFixed(2)], ["Error", `${(w - w0 >= 0 ? "+" : "")}${(w - w0).toFixed(2)}`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. The energy budget per multiply-accumulate.
 * ------------------------------------------------------------------------- */
const GPU_PJ_PER_MAC = 1.42; // H100 SXM: about 700 W at 989 TFLOP/s dense BF16 = 2 FLOP per MAC

function energy(N: number, bits: number, thermal: boolean) {
  const conv = 2 * 2 ** (bits - 8); // pJ per sample, DAC+driver+modulator (and the same for TIA+ADC), assumed
  const inPJ = (N * conv) / (N * N);
  const outPJ = (N * conv) / (N * N);
  const lossDb = 3 + 0.1 * (2 * N + 2); // coupling + 0.1 dB per MZI stage through two meshes, assumed
  const photons = 4 ** bits; // shot-noise rule of thumb
  const eDetJ = photons * 1.28e-19 * 10 ** (lossDb / 10) / 0.1; // 10% wall-plug laser efficiency, assumed
  const laserPJ = (N * eDetJ * 1e12) / (N * N);
  const tunePJ = thermal ? 1 : 0.001; // 10 mW per heater / 10 GHz pass rate = 1 pJ per heater per pass, and about one heater per MAC
  return { inPJ, outPJ, laserPJ, tunePJ, lossDb, total: inPJ + outPJ + laserPJ + tunePJ };
}

function EnergyBudget() {
  const [p, setP] = useState(6);
  const [bits, setBits] = useState(8);
  const [tune, setTune] = useState<"thermal" | "nv">("thermal");
  const N = 2 ** p;
  const e = energy(N, bits, tune === "thermal");
  const rows: { label: string; v: number; tone: Tone }[] = [
    { label: "inputs: DAC + modulator", v: e.inPJ, tone: "blue" },
    { label: "outputs: detector + ADC", v: e.outPJ, tone: "sage" },
    { label: "laser (after losses)", v: e.laserPJ, tone: "ochre" },
    { label: "holding the phases", v: e.tunePJ, tone: "plum" },
    { label: "total photonic", v: e.total, tone: "clay" },
    { label: "H100, whole chip (reference)", v: GPU_PJ_PER_MAC, tone: "teal" },
  ];
  const lmin = -3, lmax = 3; // 0.001 to 1000 pJ
  const bx = (v: number) => 230 + ((Math.min(lmax, Math.max(lmin, Math.log10(v))) - lmin) / (lmax - lmin)) * 340;
  return (
    <div>
      <Svg w={660} h={262} label="Energy per multiply-accumulate for a photonic matrix engine, split into input conversion, output conversion, laser and phase holding, compared with a GPU">
        {[-3, -2, -1, 0, 1, 2, 3].map((k) => (
          <g key={k}>
            <line x1={bx(10 ** k)} x2={bx(10 ** k)} y1={14} y2={222} stroke={palette.line} strokeWidth={0.6} strokeDasharray="3 4" />
            <Label x={bx(10 ** k)} y={240} size={11}>{k < 0 ? (10 ** k).toString() : fmt(10 ** k)}</Label>
          </g>
        ))}
        <Label x={400} y={256} size={11}>picojoules per multiply-add (log scale)</Label>
        {rows.map((r, i) => {
          const y = 20 + i * 34;
          return (
            <g key={r.label}>
              <Label x={220} y={y + 15} anchor="end" size={11} tone="ink" bold={i >= 4}>{r.label}</Label>
              <motion.rect x={230} y={y} height={20} rx={4} fill={palette[r.tone]} fillOpacity={0.7} initial={false} animate={{ width: Math.max(2, bx(r.v) - 230) }} />
              <motion.text y={y + 15} fontSize={11} fill={palette.ink} initial={false} animate={{ x: Math.min(600, bx(r.v) + 6) }}>
                {r.v < 0.01 ? r.v.toExponential(0) : r.v < 10 ? r.v.toFixed(2) : fmt(r.v)}
              </motion.text>
            </g>
          );
        })}
        <line x1={20} x2={640} y1={153} y2={153} stroke={palette.line} />
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Matrix size N×N" value={p} min={2} max={9} onChange={setP} format={() => `${N}×${N}`} />
        <Slider label="Precision (DAC/ADC bits)" value={bits} min={4} max={10} onChange={setBits} format={(v) => `${v} bits`} />
        <Choice label="Phase shifters" value={tune} onChange={setTune} options={[{ value: "thermal", label: "heaters (10 mW each)" }, { value: "nv", label: "non-volatile (near 0)" }]} />
      </div>
      <Stats items={[["MACs per pass", fmt(N * N)], ["Conversions per pass", `${2 * N}`], ["Optical loss", `${e.lossDb.toFixed(0)} dB`], ["vs H100", e.total < GPU_PJ_PER_MAC ? `${(GPU_PJ_PER_MAC / e.total).toFixed(1)}× less` : `${(e.total / GPU_PJ_PER_MAC).toFixed(1)}× more`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 7. The size wall: how big a matrix fits, and how often it must be reloaded.
 * ------------------------------------------------------------------------- */
const MM2_PER_WEIGHT = (14 * 24.96) / (128 * 128); // Lightmatter's 128x128 tensor core, about 0.021 mm² per weight
const RETICLE = 858; // mm², the largest die a lithography scanner can print in one exposure

function SizeWall() {
  const [p, setP] = useState(7);
  const N = 2 ** p;
  const area = N * N * MM2_PER_WEIGHT;
  const reloads = 8.03e9 / (N * N);
  const frac = Math.min(1, area / (RETICLE * 4));
  return (
    <div>
      <Svg w={660} h={150} label="The area of an N by N photonic core compared with the largest chip that can be printed">
        <Label x={20} y={24} anchor="start" size={12} tone="ink" bold>Core area for N = {N} (an N×N matrix) at about 0.021 mm² per weight</Label>
        <rect x={20} y={44} width={620} height={30} rx={6} fill={palette.sunken} />
        <motion.rect x={20} y={44} height={30} rx={6} fill={area > RETICLE ? palette.clay : palette.sage} fillOpacity={0.7}
          initial={false} animate={{ width: Math.max(3, frac * 620) }} />
        <line x1={20 + 620 / 4} x2={20 + 620 / 4} y1={36} y2={84} stroke={palette.ink} strokeWidth={1.5} strokeDasharray="4 3" />
        <Label x={20 + 620 / 4} y={100} size={11} tone="ink">one reticle (≈ 858 mm²)</Label>
        <Label x={636} y={100} anchor="end" size={11}>4 reticles</Label>
        <Label x={20} y={130} anchor="start" size={12} tone={area > RETICLE ? "clay" : "ink"}>
          {area < 10 ? area.toFixed(1) : fmt(area)} mm² {area > RETICLE ? "· does not fit on one die" : "· fits on one die"}
        </Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Matrix size N×N" value={p} min={3} max={10} onChange={setP} format={() => `${N}×${N}`} />
      </div>
      <Stats items={[["Weights held at once", fmt(N * N)], ["Llama 3 8B weights", "8.03B"], ["Weight reloads per token", fmt(reloads)], ["If each reload takes 1 µs", `${(reloads * 1e-6) < 1 ? (reloads * 1e-3).toFixed(1) + " ms" : (reloads * 1e-6).toFixed(1) + " s"} per token`]]} />
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Computing in memory moved the math, and spikes skipped it. The last idea in this course changes what the math is made of. Every multiply in a
        GPU costs energy because electrons must be pushed in and out of transistors. Light behaves differently.
        When light passes through a piece of glass, the glass changes it, and nobody pays for that change. If we could arrange glass
        so that the change <em>is</em> a matrix multiplication, the multiply would happen as the light flies past, in picoseconds,
        with almost no energy spent inside the chip.
      </p>
      <p>
        That is the bet behind <strong>photonic accelerators</strong>. This chapter builds one from zero: how two light waves add,
        how a tiny device called an interferometer turns that into a programmable 2×2 matrix, how a grid of them makes any matrix,
        and how a second family of devices, microrings, does the same with colours. Then we do the accounting that matters, the
        energy of getting numbers into and out of the light, and look at the chips that have actually been built.
      </p>

      <h2>Light can add</h2>
      <p>
        Light is a wave. At any point the wave has a size, its <strong>amplitude</strong>, and a position in its up-and-down cycle,
        its <strong>phase</strong>. When two waves meet in the same waveguide (a thin strip of silicon that guides light the way a wire
        guides current), their amplitudes add. If both are at a crest at the same moment, they reinforce: the sum is twice as tall.
        If one is at a crest while the other is at a trough, they cancel: the sum is zero. This adding and cancelling is called{" "}
        <strong>interference</strong>.
      </p>
      <Figure title="Two waves can add or cancel" caption="Drag the phase of wave B. At 0° the two waves reinforce and the detector sees 4× the power of one wave; at 180° they cancel to nothing. The adding is free: no circuit does it.">
        <Interference />
      </Figure>
      <p>
        Two details will matter later. First, the waves add as <em>amplitudes</em>, which can be positive or negative, so light can
        do signed arithmetic. Second, a <strong>photodetector</strong> (a diode that turns light into current) does not measure
        amplitude. It measures <strong>power</strong>, the amplitude squared. A wave of amplitude −0.5 and a wave of amplitude
        +0.5 look identical to it: both read 0.25. Keep that in mind; it comes back as a real problem.
      </p>

      <h2>The interferometer: a programmable 2×2 matrix</h2>
      <p>
        A <strong>Mach–Zehnder interferometer</strong> (MZI) has three parts in a row. A 50:50 <em>coupler</em> splits light from one
        waveguide evenly into two arms. A <em>phase shifter</em> on one arm delays its wave by an adjustable angle <Tex>{"\\theta"}</Tex>.
        Most phase shifters are small heaters: silicon&apos;s refractive index rises with temperature, so warming the arm slows the light
        and shifts its phase. A second coupler then lets the two arms interfere, and the result leaves through two outputs.
      </p>
      <Picture3D scene="photonic" title="Light splits, waits and meets again" caption="One interferometer on a chip. Tap 1 to 6 to follow the light. The guides are drawn much thicker than they really are." />
      <Figure title="A heater steers the light" caption="Drag θ. At 0° all the light leaves through the bottom output; at 180° all of it leaves through the top; in between it splits. The total always stays 100%: the MZI only moves light around, it never adds or removes any.">
        <Mzi />
      </Figure>
      <p>
        Let us work it out by hand once, so the slider is not magic. A 50:50 coupler acts on the pair of amplitudes as a 2×2 matrix,
        and a phase shifter multiplies one amplitude by <Tex>{"e^{i\\theta}"}</Tex> (a complex number of size 1 that turns the wave&apos;s phase by <Tex>{"\\theta"}</Tex>):
      </p>
      <Tex block>{"B = \\tfrac{1}{\\sqrt 2}\\begin{pmatrix}1 & i\\\\ i & 1\\end{pmatrix}, \\qquad P(\\theta) = \\begin{pmatrix} e^{i\\theta} & 0 \\\\ 0 & 1\\end{pmatrix}"}</Tex>
      <p>
        Send amplitude 1 into the top input and nothing into the bottom, <Tex>{"(1, 0)"}</Tex>. After the first coupler: <Tex>{"(0.71,\\ 0.71i)"}</Tex>,
        half the power in each arm. After the phase shifter: <Tex>{"(0.71e^{i\\theta},\\ 0.71i)"}</Tex>. After the second coupler the top
        output is <Tex>{"\\tfrac12(e^{i\\theta} - 1)"}</Tex> and the bottom is <Tex>{"\\tfrac{i}{2}(e^{i\\theta} + 1)"}</Tex>. Squaring their
        sizes gives powers <Tex>{"\\sin^2(\\theta/2)"}</Tex> and <Tex>{"\\cos^2(\\theta/2)"}</Tex>, exactly what the figure shows. At{" "}
        <Tex>{"\\theta = 90^\\circ"}</Tex> both are 0.5.
      </p>
      <p>
        Now view it as arithmetic. With both inputs lit, the MZI takes two numbers <Tex>{"(x_1, x_2)"}</Tex> and returns two weighted sums of
        them. For example, with a second phase shifter at the input set suitably, one MZI can perform the real rotation
      </p>
      <Tex block>{"\\begin{pmatrix} y_1 \\\\ y_2\\end{pmatrix} = \\begin{pmatrix} 0.6 & 0.8 \\\\ -0.8 & 0.6 \\end{pmatrix}\\begin{pmatrix} 1 \\\\ 0.5\\end{pmatrix} = \\begin{pmatrix} 1.0 \\\\ -0.5\\end{pmatrix}"}</Tex>
      <p>
        That is four multiplies and two adds, done by a device that only splits, delays and recombines light. Notice the output{" "}
        <Tex>{"y_2 = -0.5"}</Tex>. The detector reads its power, 0.25, and the minus sign is gone. Real systems recover it by mixing the
        output with a reference beam (<Term tip="Measuring an optical signal by interfering it with a known reference wave, which reveals its phase and so its sign.">coherent detection</Term>),
        or by shifting every value to be positive and subtracting the offset in electronics. Both cost extra hardware.
      </p>
      <Callout kind="idea" title="The one idea">
        An MZI is a 2×2 matrix whose entries are set by a heater. The multiply-adds happen through interference as light passes, so
        they cost no energy per operation. Everything else in this chapter is about the costs that remain around that free core.
      </Callout>

      <h2>From 2×2 to any matrix</h2>
      <p>
        One MZI only rotates a pair. To mix <Tex>{"N"}</Tex> waveguides, you tile MZIs in a grid, each mixing a neighbouring pair, like a
        sorting network. Reck and colleagues showed in 1994 that a triangle of <Tex>{"N(N-1)/2"}</Tex> MZIs can produce any{" "}
        <Term tip="A matrix that only rotates and mixes, never stretches or shrinks: the total power going in equals the total power coming out.">unitary</Term>{" "}
        <Tex>{"N\\times N"}</Tex> matrix, and Clements and colleagues (2016) found a rectangular layout with the same count and a shorter,
        more balanced path. For <Tex>{"N = 4"}</Tex> that is 6 MZIs.
      </p>
      <p>
        A neural-network weight matrix is not a pure rotation; it also stretches some directions. Linear algebra has an answer: the{" "}
        <strong>singular value decomposition</strong> writes any matrix as rotation × stretch × rotation, <Tex>{"W = U\\Sigma V^\\dagger"}</Tex>.
        The two rotations become two meshes, and the stretch <Tex>{"\\Sigma"}</Tex> becomes a column of dimmers, one per waveguide.
      </p>
      <Figure title="A mesh of light multiplies in one pass" caption="Step through one pass. Light crosses the chip in tens of picoseconds and does all 16 multiply-adds on the way, but notice where the light starts and ends: in a DAC and an ADC, both electronic.">
        <MatrixMesh />
      </Figure>
      <p>
        This is the architecture of the landmark 2017 experiment by Shen and colleagues at MIT, published in <em>Nature Photonics</em>.
        Their silicon chip held 56 MZIs and 213 phase shifters. It ran a tiny two-layer network to recognise four vowel sounds and got
        138 of 180 test cases right (76.7%), against 91.7% for the same network simulated on a computer. The gap came from imprecise phase
        settings, detector noise and heat leaking from one heater into its neighbours: the analog problems you will meet below.
      </p>
      <Analogy title="Think of it like a set of water channels">
        Picture shallow channels with adjustable gates that split each stream between two paths and then merge streams again.
        Pour water in at the top in amounts that encode your input; the amounts flowing out at the bottom are weighted sums of the inputs.
        The channels do the arithmetic by their shape. The analogy breaks in one place: light amplitudes can cancel each other, water cannot.
      </Analogy>

      <h2>Microrings: computing with colours</h2>
      <p>
        The second family uses many colours of light at once. Light of different wavelengths can share one waveguide without disturbing each
        other, an old trick from fibre-optic networks called <strong>wavelength-division multiplexing</strong> (WDM). So put each input
        number on its own colour: <Tex>{"x_1"}</Tex> on wavelength <Tex>{"\\lambda_1"}</Tex>, <Tex>{"x_2"}</Tex> on <Tex>{"\\lambda_2"}</Tex>, and so on.
      </p>
      <p>
        A <strong>microring resonator</strong> is a loop of waveguide a few micrometres across, placed next to the main one. Light whose
        wavelength fits the loop a whole number of times builds up inside the ring and is pulled out of the main waveguide; other colours
        pass by untouched. Tune a ring (with a heater) slightly off its colour, and it removes only part of it. That fraction is a weight.
        Line up one ring per colour, then shine everything onto one photodetector, which adds all the remaining powers together: a dot
        product. This scheme is called <em>broadcast-and-weight</em> (Tait and colleagues, 2014).
      </p>
      <Figure title="Each colour carries one number" caption="Read the arithmetic under each ring: each one dims its own colour, and the detector adds what is left. 0.40 + 0.20 + 0.15 = 0.75, one dot product of length 3.">
        <RingBank />
      </Figure>
      <p>
        Rings are tiny compared with MZIs (micrometres instead of hundreds of micrometres) and are cheap to tune. Their weakness is the
        same thing that makes them useful: they are extremely picky about wavelength. A silicon ring&apos;s resonance moves by about 0.08 nm for
        every degree of temperature, and a good ring&apos;s dip is only about 0.1 nm wide.
      </p>
      <Figure title="A tiny warm-up spoils the weight" caption="Warm the ring by a fraction of a degree. The dip slides right and the weight at the fixed laser wavelength (red dot) changes sharply; by 1 K the weight is badly wrong. Curve shape is an idealised ring with a 0.1 nm wide dip.">
        <RingDrift />
      </Figure>
      <p>
        A chip running at full load changes temperature by many degrees, so every ring needs a feedback loop that measures and corrects its
        heater continuously. In 2021 two groups pushed WDM computing to impressive throughput: Feldmann and colleagues ran convolutions
        on a photonic tensor core using phase-change weights and a frequency comb, and Xu and colleagues reported an optical convolution
        accelerator at 11 TOPS. Both were laboratory systems with bench-top lasers and electronics around them.
      </p>

      <h2>What it costs: the free multiply is not free</h2>
      <p>
        The multiply inside the light is free. Everything around it is not. For one pass through an <Tex>{"N\\times N"}</Tex> engine you pay for:
      </p>
      <ul>
        <li><strong>N input conversions</strong>: a DAC and a modulator per input value.</li>
        <li><strong>N output conversions</strong>: a detector, an amplifier and an ADC per output value.</li>
        <li><strong>The laser</strong>: enough light must reach each detector to beat noise after every loss on the way.</li>
        <li><strong>Holding the weights</strong>: a heater draws power all the time to keep its phase, roughly 10 mW each in the 2017 MIT chip.</li>
      </ul>
      <p>
        One pass does <Tex>{"N^2"}</Tex> multiply-adds. So the conversion cost per multiply-add is about <Tex>{"2N\\cdot E_{conv}/N^2 = 2E_{conv}/N"}</Tex>:
        it shrinks as the matrix grows. That is the whole hope of the field. The heaters behave differently. There are about <Tex>{"N^2"}</Tex> of them, one per
        weight, so their cost per multiply-add does not shrink at all. A worked example: a 10 mW heater, with passes at 10 GHz, spends
      </p>
      <Tex block>{"\\frac{10\\ \\text{mW}}{10^{10}\\ \\text{passes/s}} = 1\\ \\text{pJ per pass} \\approx 1\\ \\text{pJ per multiply-add}"}</Tex>
      <p>
        An H100 spends about 700 W to deliver 989 TFLOP/s of dense BF16, which is about 1.4 pJ per multiply-add for the <em>whole chip</em>, memory included.
        Heaters alone almost use up the photonic advantage.
      </p>
      <Figure title="The light is cheap, everything around it is not" caption="Start at 64×64 with heaters: about 1.1 pJ per multiply-add, barely better than a GPU. Switch to non-volatile phase shifters and the total drops about tenfold. Now push N to 512 and watch the laser bar explode: loss grows with path length. Add bits and every bar grows. All device energies are assumptions for illustration.">
        <EnergyBudget />
      </Figure>
      <p className="text-sm text-muted">
        Assumptions in the figure: 2 pJ per conversion at 8 bits, doubling per extra bit; 0.1 dB loss per MZI stage plus 3 dB coupling;
        about 4<sup>b</sup> photons per detection for b bits; 10% laser efficiency; 10 GHz pass rate. Real designs vary widely; the shape of the
        trade-off is the point.
      </p>
      <p>
        Three lessons fall out. <strong>Precision is expensive</strong>: each extra bit doubles converter energy and needs about four times the
        photons, so analog optics lives at roughly 4 to 8 effective bits, much like the crossbars in <em>Analog in-memory computing</em>.{" "}
        <strong>Bigger is better only up to a point</strong>: conversions amortise as <Tex>{"1/N"}</Tex>, but every extra stage loses light, and
        loss compounds exponentially. <strong>Static power must go</strong>: the field is moving to phase shifters that hold their setting without
        power, such as phase-change materials and tiny mechanical (MEMS) actuators.
      </p>
      <Quiz
        q="Doubling a photonic core from 64×64 to 128×128 halves the conversion energy per multiply-add. Why does it not also halve the heater energy per multiply-add?"
        choices={[
          "Because heaters run at a lower clock speed",
          "Because the number of heaters grows as N², the same as the number of multiply-adds, so the ratio stays fixed",
          "Because larger meshes need hotter heaters",
          "Because heaters are only used during weight loading",
        ]}
        answer={1}
        explain="Converters sit at the edges (2N of them) while multiply-adds fill the area (N²), so edge cost per operation falls as 1/N. Heaters sit in the area, one per weight, so they scale exactly like the work and their cost per operation never falls. Only a different device (non-volatile shifters) removes it."
      />

      <h2>What blocks language models: size and reloading</h2>
      <p>
        Photonic devices are big. Light&apos;s wavelength in silicon is around half a micrometre, and devices must be several wavelengths long,
        so one weight takes thousands of times the area of a digital multiplier. Lightmatter&apos;s published tensor core holds a 128×128 matrix on
        a die about 14 × 25 mm, roughly 0.02 mm² per weight. The largest die a scanner can print is about 858 mm².
      </p>
      <Figure title="Big models do not fit in a small mesh" caption="Drag N up. Around 200×200 the core no longer fits on one die. Then look at the reload count: an LLM's billions of weights have to be streamed through a core that holds thousands at a time.">
        <SizeWall />
      </Figure>
      <p>
        This creates the problem that matters most for LLM inference. A photonic core cannot hold a model; it holds one tile of one matrix.
        Llama 3 8B has 8 billion weights, so a 128×128 core must be reprogrammed about half a million times per token. Heaters settle in
        microseconds, which would mean half a second per token. So practical designs set weights with fast modulators, just like inputs, and
        then a weight costs a conversion too. The engine is efficient only if each loaded weight tile is reused across many input vectors,
        a batch. This is arithmetic intensity from <em>The roofline model</em> again, with photons instead of HBM bytes.
      </p>
      <Quiz
        q="A photonic layer's output is y = (0.3, −0.6). A plain photodetector on each output reads what?"
        choices={["0.3 and −0.6", "0.09 and 0.36", "0.3 and 0.6", "0.55 and 0.45"]}
        answer={1}
        explain="A photodetector measures power, the square of the amplitude: 0.3² = 0.09 and (−0.6)² = 0.36. The sign is lost, which is why real systems add a reference beam (coherent detection) or shift values to be positive."
      />

      <h2>What has been built</h2>
      <p>
        Two 2025 papers in <em>Nature</em> marked the move from laboratory demos to engineered systems. Lightmatter (Ahmed and colleagues)
        packaged six chips, including four 128×128 photonic tensor cores, into one processor with its own digital control. It ran unmodified
        ResNet, BERT and Atari reinforcement-learning models with accuracy close to ordinary digital hardware, using a 16-bit{" "}
        <Term tip="Several numbers share one exponent, so the photonic core only has to handle short mantissas; Lightmatter calls its version adaptive block floating point (ABFP).">block floating-point</Term>{" "}
        format that lets the analog core work with fewer bits per value. Lightelligence&apos;s PACE chip put more than 16,000 photonic components
        on one die with a 64×64 matrix of optical weights and solved hard optimisation problems with a few nanoseconds per step.
      </p>
      <DataTable
        head={["System", "What it showed", "Scale", "Caveat"]}
        rows={[
          ["MIT, Shen et al. 2017", "MZI mesh runs a neural network", "56 MZIs, 4×4 layers", "76.7% vs 91.7% simulated; nonlinearity done in electronics"],
          ["Feldmann et al. 2021; Xu et al. 2021", "WDM convolution at high throughput", "Xu: about 11 TOPS", "Bench-top lasers and electronics"],
          ["Lightelligence PACE 2025", "Very low latency per matrix step", "64×64, >16,000 components", "Binary inputs; targets optimisation, not LLMs"],
          ["Lightmatter 2025", "Real models (ResNet, BERT) at near-digital accuracy", "4 × 128×128 cores, about 65.5 TOPS", "About 78 W electrical: roughly 0.8 TOPS/W"],
        ]}
      />
      <p>
        Put the last row next to a GPU. Lightmatter&apos;s processor delivers about 65.5 trillion operations per second at about 80 W, roughly
        0.8 TOPS/W. An H100 delivers 989 TFLOP/s of dense BF16 at about 700 W, roughly 1.4 TFLOP/W, and far more total throughput. That is not a
        failure of the paper, which proved that light can run real networks accurately. It shows that the conversions, control electronics and
        lasers around the optics, not the optics, decide the result. Lightmatter itself now leads with photonic <em>interconnect</em> products.
      </p>
      <Callout kind="warn" title="The honest verdict">
        Photonic matrix engines work: they run real networks, with low latency, and the multiply itself is nearly free. What blocks them for LLM
        inference is everything at the edges: 2N conversions per pass, about one heater per weight, optical loss that grows with size, roughly 4 to 8
        bits of analog precision, no optical memory, and a core that holds thousands of weights while a model has billions. No photonic chip today
        beats a GPU on end-to-end LLM serving. Watch for non-volatile phase shifters, better converters and designs that reuse each weight tile
        across a large batch.
      </Callout>
      <Picture title="The picture to keep">
        <p>
          A sheet of glass channels where light splits, delays and recombines, doing a whole matrix multiply as it flies past for free, surrounded
          by a ring of expensive toll booths: DACs and modulators on the way in, detectors and ADCs on the way out, heaters holding every gate open,
          and a laser paying for every loss. The glass is not the problem. The toll booths are.
        </p>
      </Picture>

      <Recap items={[
        <>Light waves add by amplitude and can cancel, so <strong>interference</strong> performs signed additions with no energy per operation; detectors read power, which loses the sign.</>,
        <>An <strong>MZI</strong> (coupler, phase shifter, coupler) is a programmable 2×2 matrix; meshes of <Tex>{"N(N-1)/2"}</Tex> MZIs make any unitary, and two meshes plus dimmers make any matrix via <Tex>{"W = U\\Sigma V^\\dagger"}</Tex>.</>,
        <><strong>Microrings</strong> weight each colour on a shared waveguide and a detector sums them; they are tiny but drift about 0.08 nm per kelvin, so they need constant feedback.</>,
        <>Conversions cost about <Tex>{"2E_{conv}/N"}</Tex> per multiply-add and shrink with size, but heaters cost a fixed ~1 pJ each and loss grows with path length, so total energy is close to a GPU&apos;s unless phases are held without power.</>,
        <>Real systems (Lightmatter, Lightelligence, 2025) run real networks accurately, but at about 0.8 TOPS/W they do not beat GPUs; for LLMs the weight-reload problem dominates.</>,
      ]} />
      <p>
        Next: <em>Photonic interconnects and co-packaged optics</em>, because the same light that struggles to compute is already very good at carrying data.
      </p>
    </>
  );
}
