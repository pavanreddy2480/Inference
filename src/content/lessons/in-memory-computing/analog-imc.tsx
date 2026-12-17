"use client";
import { useMemo, useState } from "react";
import { Callout, DataTable, Figure, Slider, Svg, Label, Box, Tex, palette } from "@/components/kit";

function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const MAXR = 64, COLS = 8;
const data = (() => {
  const r = rng(7);
  const gauss = () => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(2 * Math.PI * r());
  return {
    W: Array.from({ length: MAXR }, () => Array.from({ length: COLS }, () => r() * 2 - 1)),
    N: Array.from({ length: MAXR }, () => Array.from({ length: COLS }, () => gauss())),
    x: Array.from({ length: MAXR }, () => r()),
  };
})();

function Crossbar() {
  const n = 4;
  return (
    <Svg w={600} h={300} label="Resistive crossbar computing a matrix-vector product with currents">
      {Array.from({ length: n }).map((_, i) => (
        <g key={i}>
          <Label x={30} y={66 + i * 52} size={12} tone="ink">V{i + 1}</Label>
          <line x1={46} x2={380} y1={62 + i * 52} y2={62 + i * 52} stroke={palette.clay} strokeWidth={2} />
        </g>
      ))}
      {Array.from({ length: n }).map((_, j) => (
        <g key={j}>
          <line x1={110 + j * 80} x2={110 + j * 80} y1={40} y2={236} stroke={palette.blue} strokeWidth={2} />
          {Array.from({ length: n }).map((_, i) => (
            <g key={i}>
              <circle cx={110 + j * 80} cy={62 + i * 52} r={11} fill={palette.card} stroke={palette.ink} strokeWidth={1.2} />
              <Label x={110 + j * 80} y={66 + i * 52} size={11} tone="ink">G</Label>
            </g>
          ))}
          <Label x={110 + j * 80} y={254} size={12} tone="ink">I{j + 1}</Label>
          <Box x={86 + j * 80} y={262} w={48} h={26} tone="plum" fill label="ADC" size={11} />
        </g>
      ))}
      <Label x={400} y={90} anchor="start" size={12} tone="ink" bold>Ohm: each cell gives</Label>
      <Label x={400} y={108} anchor="start" size={12}>current = V × G</Label>
      <Label x={400} y={142} anchor="start" size={12} tone="ink" bold>Kirchhoff: currents on</Label>
      <Label x={400} y={160} anchor="start" size={12}>a bit-line add up</Label>
      <Label x={400} y={194} anchor="start" size={12} tone="ink" bold>Each bit-line yields</Label>
      <Label x={400} y={212} anchor="start" size={12}>one dot product</Label>
      <Label x={46} y={26} anchor="start" size={11}>Inputs (DAC) drive word-lines →</Label>
    </Svg>
  );
}

function NoiseDemo() {
  const [rows, setRows] = useState(32);
  const [sigma, setSigma] = useState(5);
  const [bits, setBits] = useState(6);
  const res = useMemo(() => {
    const ideal: number[] = [], raw: number[] = [];
    for (let j = 0; j < COLS; j++) {
      let a = 0, b = 0;
      for (let i = 0; i < rows; i++) { a += data.x[i] * data.W[i][j]; b += data.x[i] * (data.W[i][j] + (sigma / 100) * data.N[i][j]); }
      ideal.push(a); raw.push(b);
    }
    const fs = Math.max(...ideal.map(Math.abs)) * 1.25 + 1e-9;
    const step = (2 * fs) / (2 ** bits - 1);
    const q = raw.map((v) => Math.max(-fs, Math.min(fs, Math.round(v / step) * step)));
    const rms = (a: number[]) => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length);
    const err = rms(q.map((v, k) => v - ideal[k])) / rms(ideal);
    return { ideal, q, fs, err };
  }, [rows, sigma, bits]);
  const y = (v: number) => 100 - (v / res.fs) * 85;
  return (
    <div>
      <Slider label="Active rows" value={rows} min={8} max={64} step={8} onChange={setRows} />
      <Slider label="Weight error σ" value={sigma} min={0} max={20} onChange={setSigma} format={(v) => `${v}% of range`} />
      <Slider label="ADC resolution" value={bits} min={2} max={10} onChange={setBits} format={(v) => `${v} bit`} />
      <Svg w={600} h={200} label="Ideal versus analog outputs">
        <line x1={20} x2={580} y1={100} y2={100} stroke={palette.line} />
        {res.ideal.map((v, k) => (
          <g key={k}>
            <rect x={45 + k * 68} y={Math.min(100, y(v))} width={34} height={Math.abs(y(v) - 100)} fill="none" stroke={palette.muted} strokeDasharray="4 3" />
            <rect x={51 + k * 68} y={Math.min(100, y(res.q[k]))} width={22} height={Math.abs(y(res.q[k]) - 100)} fill={palette.clay} fillOpacity={0.6} />
          </g>
        ))}
        <Label x={20} y={196} anchor="start" size={11}>dashed = exact digital output, filled = analog output after noise and ADC</Label>
      </Svg>
      <div className="mt-2 rounded-xl bg-sunken p-3 text-center text-sm">
        Relative RMS error: <span className="font-mono">{(res.err * 100).toFixed(1)}%</span>
      </div>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        If a memory cell can store a number as a physical quantity, such as a conductance, then physics can multiply and add
        for free. <strong>Analog in-memory computing</strong> uses this to evaluate an entire matrix–vector product in one step,
        inside the array that stores the weights.
      </p>

      <h2>The crossbar</h2>
      <p>
        Store each weight as the conductance <Tex>{"G_{ij}"}</Tex> of a nonvolatile device at the crossing of word-line{" "}
        <Tex>{"i"}</Tex> and bit-line <Tex>{"j"}</Tex>. Apply input voltages <Tex>{"V_i"}</Tex> on the rows. Ohm's law gives each
        cell a current <Tex>{"V_i G_{ij}"}</Tex>, and Kirchhoff's current law sums them on the column:
      </p>
      <Tex block>{"I_j = \\sum_i V_i \\, G_{ij}"}</Tex>
      <p>
        A whole <Tex>{"M\\times N"}</Tex> matrix–vector product happens in one read, with no weight movement. Weights are
        non-negative conductances, so signed weights use a pair of cells (<Tex>{"G^+ - G^-"}</Tex>) or an offset column.
      </p>
      <Figure caption="A 4×4 crossbar. DACs set the row voltages, cells multiply, bit-lines add, ADCs digitise the column currents.">
        <Crossbar />
      </Figure>

      <h2>Devices</h2>
      <DataTable
        head={["Device", "How it stores a weight", "Main issues"]}
        rows={[
          ["ReRAM (resistive)", "Conductive filament; many analog levels possible", "Device variation, limited endurance, write noise, drift in some stacks"],
          ["PCM (phase-change)", "Amorphous/crystalline mix sets conductance", "Conductance drift over time; high write energy; needs compensation"],
          ["MRAM (magnetic)", "Two resistance states, usually 1 bit per cell", "Small on/off ratio; weights bit-sliced across cells. Mature as embedded memory"],
          ["Flash / FeFET / capacitors", "Charge or polarisation on a gate, or switched-capacitor charge sharing", "Retention, programming speed, nonlinearity; capacitor designs avoid some device noise"],
        ]}
      />

      <h2>Where accuracy goes</h2>
      <p>
        Three effects make analog results approximate. <strong>Device variation</strong>: the programmed conductance is never
        exactly the target, and it can drift. <strong>Converter limits</strong>: inputs pass through DACs, and outputs through
        ADCs of only a few bits, otherwise the converters dominate area and energy. <strong>Analog non-idealities</strong>: wire
        resistance, sneak currents and thermal noise. Summing more rows grows the signal range, so a fixed-resolution ADC loses
        precision, which is why large matrices are split into tiles and partial sums combined digitally.
      </p>
      <Figure caption="A 16–64-row slice of a random matrix. Try low ADC bits, or raise the weight error, and watch the outputs distort.">
        <NoiseDemo />
      </Figure>

      <Callout kind="warn" title="Maturity">
        Analog IMC works in the lab and in a few early products. IBM's research has demonstrated multi-core PCM chips running
        small networks at near-digital accuracy, and several startups have shipped or sampled analog edge parts, but with a mixed
        commercial record. Typical limits: 4–8 effective bits, models that fit one array set, noise-aware training or
        calibration needed, and constant reprogramming costly. Large language models on analog IMC remain a research topic.
      </Callout>
      <Callout>
        Analog crossbars are excellent at one thing, dense matrix–vector products with weights held still. The surrounding
        digital logic, converters and calibration decide whether the system-level win survives.
      </Callout>
      <p>Next lesson: abandoning dense matrix multiplication in favour of spikes and events.</p>
    </>
  );
}
