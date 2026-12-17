"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Slider, Svg, Label, Tex, fmt, palette } from "@/components/kit";

function MziDemo() {
  const [deg, setDeg] = useState(60);
  const th = (deg * Math.PI) / 180;
  const up = Math.cos(th / 2) ** 2;
  const lo = 1 - up;
  return (
    <div>
      <Slider label="Phase shift θ" value={deg} min={0} max={180} onChange={setDeg} format={(v) => `${v}°`} />
      <Svg w={600} h={190} label="Mach-Zehnder interferometer splitting light between two outputs">
        <Label x={20} y={50} anchor="start" size={11}>light in</Label>
        <line x1={20} x2={110} y1={64} y2={64} stroke={palette.clay} strokeWidth={3} />
        <rect x={110} y={52} width={40} height={52} rx={8} fill={palette.sunken} stroke={palette.blue} />
        <Label x={130} y={84} size={11} tone="ink">50:50</Label>
        <path d="M150,64 C190,64 190,50 230,50 L330,50 C370,50 370,64 410,64" fill="none" stroke={palette.blue} strokeWidth={2} />
        <path d="M150,92 C190,92 190,106 230,106 L330,106 C370,106 370,92 410,92" fill="none" stroke={palette.blue} strokeWidth={2} />
        <rect x={250} y={38} width={60} height={24} rx={6} fill={palette.ochre} fillOpacity={0.3} stroke={palette.ochre} />
        <Label x={280} y={55} size={12} tone="ink">θ</Label>
        <Label x={280} y={28} size={11}>phase shifter</Label>
        <rect x={410} y={52} width={40} height={52} rx={8} fill={palette.sunken} stroke={palette.blue} />
        <Label x={430} y={84} size={11} tone="ink">50:50</Label>
        <line x1={450} x2={470} y1={64} y2={64} stroke={palette.blue} strokeWidth={2} />
        <line x1={450} x2={470} y1={92} y2={92} stroke={palette.blue} strokeWidth={2} />
        <motion.rect x={470} y={58} height={12} rx={3} fill={palette.clay} animate={{ width: Math.max(2, up * 110) }} />
        <motion.rect x={470} y={86} height={12} rx={3} fill={palette.sage} animate={{ width: Math.max(2, lo * 110) }} />
        <Label x={470} y={52} anchor="start" size={11}>{(up * 100).toFixed(0)}%</Label>
        <Label x={470} y={116} anchor="start" size={11}>{(lo * 100).toFixed(0)}%</Label>
        <Label x={300} y={160} size={12}>Output power split: cos²(θ/2) upper, sin²(θ/2) lower (idealised, lossless)</Label>
      </Svg>
    </div>
  );
}

function MeshRow({ x, y, label }: { x: number; y: number; label: string }) {
  const cols: number[][] = [[0, 2], [1], [0, 2], [1]];
  return (
    <g>
      {[0, 1, 2, 3].map((r) => <line key={r} x1={x} x2={x + 190} y1={y + r * 34} y2={y + r * 34} stroke={palette.blue} strokeWidth={1.6} />)}
      {cols.map((pairs, c) => pairs.map((p) => (
        <rect key={`${c}-${p}`} x={x + 14 + c * 44} y={y + p * 34 - 8} width={30} height={50} rx={7} fill={palette.card} stroke={palette.ochre} strokeWidth={1.5} />
      )))}
      <Label x={x + 95} y={y + 128} size={12} tone="ink" bold>{label}</Label>
    </g>
  );
}

function Fullmatrix() {
  return (
    <Svg w={620} h={175} label="A weight matrix as two interferometer meshes and a diagonal of attenuators">
      <MeshRow x={20} y={16} label="Mesh Vᵀ (6 MZIs)" />
      <rect x={240} y={8} width={28} height={110} rx={7} fill={palette.clay} fillOpacity={0.2} stroke={palette.clay} />
      <Label x={254} y={142} size={12} tone="ink" bold>Σ</Label>
      <MeshRow x={310} y={16} label="Mesh U (6 MZIs)" />
      <Label x={254} y={160} size={11}>gain/loss</Label>
      <Label x={14} y={10} anchor="start" size={11}>x →</Label>
      <Label x={606} y={10} anchor="end" size={11}>→ y = Wx</Label>
    </Svg>
  );
}

function Scaling() {
  const [p, setP] = useState(6);
  const N = 2 ** p;
  const mzis = N * (N - 1) + N;
  const area = mzis * 0.03; // mm^2, assumed
  const depth = 2 * N; // MZIs along the longest path through both meshes
  const loss = depth * 0.1; // dB, assumed
  return (
    <div className="space-y-2">
      <Slider label="Matrix size N×N" value={p} min={2} max={10} onChange={setP} format={() => `${N}`} />
      <div className="mt-3 grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">MACs per pass</div><div className="font-mono text-sm">{fmt(N * N)}</div></div>
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">Phase shifters (≈MZIs)</div><div className="font-mono text-sm">{fmt(mzis)}</div></div>
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">Area at 0.03 mm² each</div><div className="font-mono text-sm">{area < 1000 ? `${area.toFixed(0)} mm²` : `${fmt(area)} mm²`}</div></div>
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">Loss at 0.1 dB/stage</div><div className="font-mono text-sm">{loss.toFixed(0)} dB</div></div>
      </div>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Light passing through a network of waveguides can perform a matrix–vector product as it propagates, with essentially no
        energy spent per multiply inside the circuit. <strong>Photonic accelerators</strong> bet on this. Two device families
        carry the idea: Mach–Zehnder interferometers and microring resonators.
      </p>

      <h2>The Mach–Zehnder interferometer (MZI)</h2>
      <p>
        An MZI splits light into two arms, delays one by a tunable phase <Tex>{"\\theta"}</Tex>, and recombines them. How much
        power exits each output depends on interference between the arms. It is a programmable 2×2 mixing operation, a rotation
        of the pair of optical amplitudes.
      </p>
      <Figure caption="Turn the phase and the light moves between outputs. This tunable split is the 'weight'.">
        <MziDemo />
      </Figure>

      <h2>From 2×2 to any matrix</h2>
      <p>
        Cascading MZIs in a triangular or rectangular grid realises any <em>unitary</em> matrix (a lossless mixing of the inputs):
        an <Tex>{"N\\times N"}</Tex> unitary needs <Tex>{"N(N-1)/2"}</Tex> MZIs. A general weight matrix is factored by singular
        value decomposition <Tex>{"W = U\\Sigma V^{\\dagger}"}</Tex>: one mesh for <Tex>{"V^\\dagger"}</Tex>, a row of attenuators or
        amplifiers for the diagonal <Tex>{"\\Sigma"}</Tex>, and a second mesh for <Tex>{"U"}</Tex>. Inputs are encoded as optical
        amplitudes, the light flows through, and photodetectors read the outputs. This architecture was demonstrated in
        a landmark 2017 experiment (Shen et al.) on a small programmable chip.
      </p>
      <Figure caption="A 4×4 matrix: two meshes of 6 MZIs each plus a diagonal. The multiply happens in the time light takes to cross the chip.">
        <Fullmatrix />
      </Figure>

      <h2>Microring weight banks</h2>
      <p>
        The alternative uses <strong>wavelength-division multiplexing</strong>. Each input rides on its own colour of light. A
        <strong> microring resonator</strong> tuned near that wavelength removes a controllable fraction of it, acting as a weight.
        A photodetector summing all colours then performs the dot product. Rings are far smaller than MZIs and use
        less control power, but are very sensitive to temperature and fabrication variation and need constant feedback to hold
        their resonance.
      </p>

      <h2>The catch: scaling and conversion</h2>
      <p>
        Size grows as <Tex>{"N^2"}</Tex>, and each MZI is tens to hundreds of micrometres across, many orders of magnitude larger
        than a transistor. Optical loss and fabrication error accumulate along the path.
      </p>
      <Figure caption="Rough scaling for a full N×N mesh pair. Per-device area and loss are assumptions for illustration, not measured values for a specific process.">
        <Scaling />
      </Figure>
      <ul>
        <li><strong>Precision:</strong> analog optical computing is limited to roughly 4–8 bits by noise, drift and calibration.</li>
        <li><strong>Conversion cost:</strong> every input needs a DAC and modulator, every output a photodetector and ADC. These electro-optic steps, plus lasers and thermal tuning, can dominate energy and erase the free-multiply advantage.</li>
        <li><strong>No cheap optical memory or nonlinearity:</strong> activation functions, accumulation and storage still happen electronically, so data repeatedly crosses between domains.</li>
        <li><strong>Reprogramming:</strong> weights are held by tuned phases, and loading a new matrix is slow relative to the pass itself, so it suits fixed weights with high data rates.</li>
      </ul>
      <Callout kind="warn" title="Maturity">
        Photonic matrix engines are demonstrations and early products at small scale (for example from Lightelligence and Q.ANT);
        none is competitive with GPUs on end-to-end LLM inference. Lightmatter, which began with photonic compute, has shifted its
        main product focus to photonic interconnect.
      </Callout>
      <p>Next: the part of photonics that is already reaching deployment, moving data.</p>
    </>
  );
}
