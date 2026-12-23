"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Label, Box, Arrow, DataTable, palette, fmt, type Tone,
  Picture, Recap, Quiz, Stats, Choice, Term,
} from "@/components/kit";
import { LaserOutside, TheRoad } from "@/components/figures/hardware";
import { Picture3D } from "@/components/kit/picture3d";

/* ----------------------------------------------------------------------------
 * 1. Copper loss grows with distance and with speed; fibre barely notices.
 * ------------------------------------------------------------------------- */
const RATES = [
  { v: 50, a: 3 },
  { v: 100, a: 6 },
  { v: 200, a: 12 },
  { v: 400, a: 22 },
];
const BUDGET = 30; // dB a channel can tolerate, illustrative

function CopperReach() {
  const [rate, setRate] = useState(200);
  const r = RATES.find((x) => x.v === rate)!;
  const X0 = 70, X1 = 620, Y0 = 20, Y1 = 190;
  const maxL = 5, maxDb = 60;
  const px = (l: number) => X0 + (l / maxL) * (X1 - X0);
  const py = (db: number) => Y1 - (Math.min(maxDb, db) / maxDb) * (Y1 - Y0);
  const loss = (l: number) => 3 + r.a * l;
  const reach = (BUDGET - 3) / r.a;
  const lEnd = Math.min(maxL, (maxDb - 3) / r.a);
  return (
    <div>
      <Svg w={660} h={240} label="Signal loss against cable length for copper at the chosen lane rate, compared with optical fibre, and the loss budget a link can tolerate">
        <line x1={X0} x2={X1} y1={Y1} y2={Y1} stroke={palette.line} />
        <line x1={X0} x2={X0} y1={Y0} y2={Y1} stroke={palette.line} />
        {[0, 20, 40, 60].map((d) => (
          <g key={d}>
            <line x1={X0} x2={X1} y1={py(d)} y2={py(d)} stroke={palette.line} strokeWidth={0.5} strokeDasharray="3 4" />
            <Label x={X0 - 8} y={py(d) + 4} anchor="end" size={11}>{d} dB</Label>
          </g>
        ))}
        {[0, 1, 2, 3, 4, 5].map((l) => <Label key={l} x={px(l)} y={Y1 + 16} size={11}>{l} m</Label>)}
        <Label x={(X0 + X1) / 2} y={Y1 + 36} size={11}>cable length</Label>
        <line x1={X0} x2={X1} y1={py(BUDGET)} y2={py(BUDGET)} stroke={palette.ink} strokeWidth={1.4} strokeDasharray="6 4" />
        <Label x={X1} y={py(BUDGET) - 6} anchor="end" size={11} tone="ink">loss budget (≈ {BUDGET} dB)</Label>
        <motion.line x1={px(0)} y1={py(3)} initial={false} animate={{ x2: px(lEnd), y2: py(loss(lEnd)) }} stroke={palette.clay} strokeWidth={3} />
        <line x1={px(0)} x2={px(maxL)} y1={py(3.002)} y2={py(3.002)} stroke={palette.sage} strokeWidth={3} strokeDasharray="2 5" strokeLinecap="round" />
        <Label x={px(4.95)} y={py(3) - 8} anchor="end" size={11} tone="sage" bold>fibre: ≈ 0.0004 dB per metre</Label>
        <motion.circle r={6} fill={palette.clay} initial={false} animate={{ cx: px(reach), cy: py(BUDGET) }} />
        <motion.g initial={false} animate={{ x: px(reach) }}>
          <line x1={0} x2={0} y1={py(BUDGET)} y2={Y1} stroke={palette.clay} strokeDasharray="3 3" />
        </motion.g>
      </Svg>
      <div className="mt-3 space-y-2">
        <Choice label="Data rate per lane" value={rate} onChange={setRate} options={RATES.map((x) => ({ value: x.v, label: `${x.v} Gb/s` }))} />
      </div>
      <Stats items={[["Copper loss", `≈ ${r.a} dB per metre`], ["Copper reach", `≈ ${reach.toFixed(1)} m`], ["Fibre loss over 100 m", "≈ 0.04 dB"]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Anatomy of an optical link (pluggable vs co-packaged).
 * ------------------------------------------------------------------------- */
function LinkAnatomy() {
  const steps = [
    { title: "The chip's SerDes drives an electrical lane", text: <>Inside the switch or GPU, a <Term tip="Serializer/deserializer: the circuit that turns wide, slow on-chip data into one very fast serial signal on a wire, and back.">SerDes</Term> squeezes data onto a 200 Gb/s electrical signal. Everything starts electrical.</> },
    { title: "A long trace to the front panel", text: <>With a pluggable module, that signal travels across tens of centimetres of circuit board and a connector to the faceplate. NVIDIA reports up to about 22 dB of loss on this path at 200 Gb/s, which the SerDes must fight with heavy equalisation.</> },
    { title: "The module cleans up the signal", text: <>Inside the pluggable module, a <Term tip="Digital signal processor: recovers the damaged electrical signal and re-times it before it is sent on.">DSP</Term> recovers and re-times the battered signal. Then a driver and a modulator imprint it onto laser light.</> },
    { title: "Light crosses the room", text: <>In fibre the loss is tiny and barely depends on distance or speed: a few metres and a hundred metres cost almost the same.</> },
    { title: "The far end converts back", text: <>A photodiode and an amplifier (a <Term tip="Transimpedance amplifier: turns the photodiode's tiny current into a usable voltage.">TIA</Term>) turn light into an electrical signal, another DSP cleans it, and another long trace carries it to the receiving chip. Total for a 1.6 Tb/s pluggable interface: often about 30 W.</> },
    { title: "Co-packaged: delete the long traces", text: <>Put the optical engine a few millimetres from the chip, on the same package. The electrical path shrinks to about 4 dB of loss, the module DSP disappears, and NVIDIA quotes as little as about 9 W for the same 1.6 Tb/s: about 3.5× less.</> },
  ];
  return (
    <Stepper steps={steps} render={(s) => {
      const cpo = s === 5;
      const on = (k: number) => cpo || s === k;
      return (
        <Svg w={660} h={200} label="An optical link from one chip to another: SerDes, electrical trace, module DSP and modulator, fibre, photodiode, and back">
          <Box x={14} y={60} w={80} h={56} tone="blue" fill label="chip" sub="SerDes" active={on(0)} />
          <motion.line x1={94} y1={88} y2={88} stroke={palette.clay} strokeWidth={4} initial={false} animate={{ x2: cpo ? 112 : 200, opacity: on(1) ? 1 : 0.3 }} />
          {!cpo && <Label x={147} y={78} size={11} tone="clay">long trace</Label>}
          <motion.g initial={false} animate={{ x: cpo ? -88 : 0 }}>
            <Box x={200} y={56} w={104} h={64} tone="teal" fill label={cpo ? "optical engine" : "module"} sub={cpo ? "no DSP" : "DSP + modulator"} active={on(2)} size={12} />
          </motion.g>
          <motion.line y1={88} y2={88} stroke={palette.sage} strokeWidth={3} strokeDasharray="2 6" strokeLinecap="round"
            initial={false} animate={{ x1: cpo ? 216 : 304, x2: cpo ? 444 : 430, opacity: on(3) ? 1 : 0.35 }} />
          <Label x={367} y={78} size={11} tone="sage">fibre</Label>
          <motion.g initial={false} animate={{ x: cpo ? 14 : 0 }}>
            <Box x={430} y={56} w={104} h={64} tone="teal" fill label={cpo ? "optical engine" : "module"} sub={cpo ? "no DSP" : "photodiode + DSP"} active={on(4)} size={12} />
          </motion.g>
          <motion.line y1={88} x2={566} y2={88} stroke={palette.clay} strokeWidth={4} initial={false} animate={{ x1: cpo ? 548 : 534, opacity: on(4) ? 1 : 0.3 }} />
          <Box x={566} y={60} w={80} h={56} tone="blue" fill label="chip" sub="SerDes" active={on(4)} />
          <Label x={330} y={160} size={12} tone="ink" bold>{cpo ? "co-packaged optics: ≈ 9 W per 1.6 Tb/s" : "pluggable optics: ≈ 30 W per 1.6 Tb/s"}</Label>
          <Label x={330} y={180} size={11}>{cpo ? "≈ 5.6 pJ per bit" : "≈ 19 pJ per bit"} (NVIDIA figures)</Label>
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 3. Four ways to attach optics.
 * ------------------------------------------------------------------------- */
function Packaging() {
  const rows: { title: string; trace: number; eng: string; tone: Tone }[] = [
    { title: "Pluggable module at the faceplate", trace: 230, eng: "module + DSP", tone: "clay" },
    { title: "Linear-drive pluggable (LPO)", trace: 230, eng: "module, no DSP", tone: "ochre" },
    { title: "Co-packaged optics (CPO)", trace: 34, eng: "optical engine", tone: "sage" },
    { title: "Optical I/O chiplet", trace: 8, eng: "optical chiplet", tone: "plum" },
  ];
  return (
    <Svg w={660} h={290} label="Four ways of attaching optics to a chip, from a pluggable module at the panel to an optical chiplet inside the package">
      {rows.map((r, i) => {
        const y = 14 + i * 68;
        const ex = 116 + r.trace;
        return (
          <g key={r.title}>
            <Label x={20} y={y + 10} anchor="start" size={12} tone="ink" bold>{r.title}</Label>
            {i >= 2 && <rect x={16} y={y + 16} width={ex + 110 - 16 + 4} height={44} rx={8} fill="none" stroke={palette.line} strokeDasharray="4 3" />}
            <Box x={22} y={y + 20} w={94} h={36} tone="blue" fill label="GPU / switch" size={11} />
            <line x1={116} x2={ex} y1={y + 38} y2={y + 38} stroke={palette.clay} strokeWidth={3} />
            <Box x={ex} y={y + 22} w={104} h={32} tone={r.tone} fill label={r.eng} size={11} />
            <line x1={ex + 104} x2={640} y1={y + 38} y2={y + 38} stroke={palette.sage} strokeWidth={2.4} strokeDasharray="2 5" strokeLinecap="round" />
            {i >= 2 && <Label x={ex + 160} y={y + 32} anchor="start" size={11}>dashed box = one package</Label>}
          </g>
        );
      })}
      <Label x={330} y={286} size={11}>red = electrical path (its power grows with length) · green = fibre</Label>
    </Svg>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Cluster-scale transceiver power.
 * ------------------------------------------------------------------------- */
const TECH: { name: string; pj: number; tone: Tone; note: string }[] = [
  { name: "Pluggable", pj: 18.75, tone: "clay", note: "≈ 30 W per 1.6 Tb/s" },
  { name: "Linear-drive (LPO)", pj: 10, tone: "ochre", note: "rough midpoint" },
  { name: "Co-packaged (CPO)", pj: 5.6, tone: "sage", note: "≈ 9 W per 1.6 Tb/s" },
];
const GPU_STEPS = [1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000];

function ClusterPower() {
  const [gi, setGi] = useState(6);
  const [per, setPer] = useState(4);
  const gpus = GPU_STEPS[gi];
  const mw = (pj: number) => (gpus * per * 800e9 * pj * 1e-12) / 1e6;
  const max = mw(TECH[0].pj);
  return (
    <div>
      <Svg w={660} h={150} label="Total optical transceiver power in megawatts for a cluster, with pluggable, linear-drive and co-packaged optics">
        {TECH.map((t, i) => {
          const v = mw(t.pj);
          const y = 14 + i * 44;
          return (
            <g key={t.name}>
              <Label x={20} y={y + 12} anchor="start" size={12} tone="ink" bold>{t.name}</Label>
              <Label x={20} y={y + 28} anchor="start" size={11}>{t.pj} pJ/bit · {t.note}</Label>
              <rect x={220} y={y + 4} width={340} height={22} rx={5} fill={palette.sunken} />
              <motion.rect x={220} y={y + 4} height={22} rx={5} fill={palette[t.tone]} fillOpacity={0.7} initial={false} animate={{ width: Math.max(2, (v / max) * 340) }} />
              <Label x={570} y={y + 20} anchor="start" size={12} tone="ink">{v < 1 ? `${(v * 1000).toFixed(0)} kW` : `${v.toFixed(1)} MW`}</Label>
            </g>
          );
        })}
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="GPUs in the cluster" value={gi} min={0} max={GPU_STEPS.length - 1} onChange={setGi} format={() => fmt(gpus)} />
        <Slider label="800G transceivers per GPU (network-dependent)" value={per} min={2} max={8} onChange={setPer} />
      </div>
      <Stats items={[["Transceivers", fmt(gpus * per)], ["Each pluggable", "≈ 15 W"], ["Saved by CPO", `≈ ${(mw(TECH[0].pj) - mw(TECH[2].pj)).toFixed(1)} MW`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Wavelength-division multiplexing: colours × rate × fibres.
 * ------------------------------------------------------------------------- */
const COLOURS: Tone[] = ["blue", "teal", "sage", "ochre", "clay", "plum"];

function WdmBandwidth() {
  const [lam, setLam] = useState(8);
  const [rate, setRate] = useState(64);
  const [fib, setFib] = useState(8);
  const tbps = (lam * rate * fib) / 1000;
  const showF = Math.min(fib, 8);
  return (
    <div>
      <Svg w={660} h={200} label="Fibres leaving a chip edge, each carrying several wavelengths of light">
        <rect x={20} y={20} width={110} height={160} rx={10} fill={palette.blue} fillOpacity={0.15} stroke={palette.blue} strokeWidth={1.5} />
        <Label x={75} y={96} size={12} tone="ink" bold>chip</Label>
        <Label x={75} y={112} size={11}>optical I/O</Label>
        {Array.from({ length: showF }).map((_, f) => {
          const y = 30 + f * (140 / Math.max(1, showF - 1 || 1));
          const yy = showF === 1 ? 100 : y;
          return (
            <g key={f}>
              <line x1={130} x2={600} y1={yy} y2={yy} stroke={palette.line} strokeWidth={6} strokeLinecap="round" />
              {Array.from({ length: lam }).map((_, k) => (
                <rect key={k} x={170 + k * 24} y={yy - 3} width={18} height={6} rx={2} fill={palette[COLOURS[k % COLOURS.length]]} fillOpacity={0.85} />
              ))}
            </g>
          );
        })}
        {fib > 8 && <Label x={600} y={194} anchor="end" size={11}>showing 8 of {fib} fibres</Label>}
        <Label x={610} y={16} anchor="end" size={11}>each coloured dash = one wavelength at {rate} Gb/s</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Wavelengths per fibre" value={lam} min={1} max={16} onChange={setLam} />
        <Slider label="Data rate per wavelength" value={rate} min={16} max={200} step={8} onChange={setRate} format={(v) => `${v} Gb/s`} />
        <Slider label="Fibres" value={fib} min={1} max={32} onChange={setFib} />
      </div>
      <Stats items={[["Total", `${tbps.toFixed(1)} Tb/s`], ["In bytes", `${(tbps / 8).toFixed(2)} TB/s`], ["vs one B200's total NVLink (1.8 TB/s)", `${((tbps / 8) / 1.8 * 100).toFixed(0)}%`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Where copper ends and light begins.
 * ------------------------------------------------------------------------- */
function ReachMap() {
  const X0 = 40, X1 = 620;
  const lx = (m: number) => X0 + ((Math.log10(m) + 3) / 6) * (X1 - X0); // 1 mm .. 1 km
  const zones: { a: number; b: number; name: string; sub: string; tone: Tone; y: number }[] = [
    { a: 0.001, b: 0.05, name: "in the package", sub: "die-to-die, HBM", tone: "blue", y: 60 },
    { a: 0.05, b: 2, name: "in the rack", sub: "NVL72: 5,184 copper cables", tone: "clay", y: 60 },
    { a: 2, b: 1000, name: "between racks", sub: "optics: pluggables today, CPO next", tone: "sage", y: 60 },
  ];
  return (
    <Svg w={660} h={190} label="A distance scale from a millimetre to a kilometre showing which links use copper and which use optics today">
      {zones.map((z) => (
        <g key={z.name}>
          <rect x={lx(z.a)} y={z.y} width={lx(z.b) - lx(z.a) - 3} height={40} rx={8} fill={palette[z.tone]} fillOpacity={0.18} stroke={palette[z.tone]} strokeWidth={1.4} />
          <Label x={(lx(z.a) + lx(z.b)) / 2} y={z.y + 18} size={12} tone="ink" bold>{z.name}</Label>
          <Label x={(lx(z.a) + lx(z.b)) / 2} y={z.y + 33} size={11}>{z.sub}</Label>
        </g>
      ))}
      <line x1={X0} x2={X1} y1={120} y2={120} stroke={palette.line} />
      {[0.001, 0.01, 0.1, 1, 10, 100, 1000].map((m) => (
        <g key={m}>
          <line x1={lx(m)} x2={lx(m)} y1={116} y2={124} stroke={palette.line} />
          <Label x={lx(m)} y={140} size={11}>{m < 1 ? `${m * 1000} mm` : m < 1000 ? `${m} m` : "1 km"}</Label>
        </g>
      ))}
      <line x1={lx(2)} x2={lx(2)} y1={30} y2={124} stroke={palette.ink} strokeDasharray="5 3" strokeWidth={1.4} />
      <Label x={lx(2)} y={22} size={11} tone="ink" bold>copper ends (~2 m at 200 Gb/s)</Label>
      <Arrow x1={lx(2) - 8} y1={166} x2={lx(0.05)} y2={166} tone="clay" />
      <Label x={lx(0.3)} y={182} size={11} tone="clay">optical I/O chiplets aim to push light in here</Label>
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        The previous chapter ended with a frustrating result. A photonic multiplier does its arithmetic for free, but every number has to be
        converted from electricity into light and back again, and those conversions eat the savings. Now flip the situation around. Suppose
        the job is not to compute but to <em>move</em> bits, from one rack to another thirty metres away. Then the conversion is no longer an
        overhead: it is the job, and light is very good at the part that follows.
      </p>
      <p>
        That is why photonics is already everywhere in AI datacenters, just not where people first expected. This chapter explains why copper
        wires run out of reach as speeds rise, what an optical link is made of and where its energy goes, how moving the optics onto the chip
        package (<strong>co-packaged optics</strong>) cuts that energy by about three times, and what optical chiplets might do for
        the GPU-to-GPU links that today still use copper.
      </p>

      <h2>Why copper runs out</h2>
      <p>
        A bit on a wire is a voltage that switches between levels. To send 200 Gb/s on one lane, the signal must change tens of billions of times
        per second (with 4 voltage levels per symbol, the standard <Term tip="Pulse-amplitude modulation with 4 levels: each symbol carries 2 bits, so a 200 Gb/s lane switches about 100 billion times per second.">PAM4</Term>{" "}
        scheme, about 100 billion symbols per second). At such frequencies copper fights you: current crowds to the surface of the wire, the
        insulation absorbs energy, and every connector reflects some of the signal. All of these losses grow with frequency and with length.
      </p>
      <p>
        Engineers count loss in <strong>decibels</strong> (dB): every 10 dB means the signal is 10 times weaker. A receiver can recover a signal
        only within some loss budget, a few tens of dB, and even that takes power-hungry equalisation circuits. Optical fibre, by contrast,
        loses about 0.3 to 0.4 dB per <em>kilometre</em> at the usual infrared wavelengths, and that number does not care whether you send 50 or
        400 Gb/s.
      </p>
      <Figure title="Faster signals reach less far" caption="Switch the lane rate. Each doubling roughly doubles copper's loss per metre and halves its reach: at 200 Gb/s about two metres, at 400 Gb/s about one. The fibre line stays flat. Copper slopes and budget are illustrative, chosen to match typical reaches.">
        <CopperReach />
      </Figure>
      <p>
        You saw the result in <em>Rack-scale systems: NVL72 and pods</em>: 72 GPUs packed tightly around <strong>5,184 passive copper cables</strong>, so that
        every GPU sits within a metre or two of the switches. Copper inside
        the rack is cheap, reliable and uses no extra power for conversions. Beyond the rack, every link is optical.
      </p>

      <h2>What an optical link is made of</h2>
      <p>
        Today almost all datacenter optics are <strong>pluggable transceivers</strong>: finger-sized modules that slot into the front panel of a
        switch or network card. They are easy to replace, which is why the industry loves them. But follow a bit from one chip to another, and you
        will see where the energy goes.
      </p>
      <Figure title="The electrical parts cost the most" caption="Step through the link, then jump to the last step. Notice that the light itself is cheap; the cost is in the long electrical paths and the DSPs that repair them. Co-packaging deletes most of both.">
        <LinkAnatomy />
      </Figure>
      <p>
        A worked example makes the energy concrete. Energy per bit is power divided by data rate:
      </p>
      <ul>
        <li>Pluggable: 30 W ÷ 1.6 Tb/s = 30 ÷ 1.6×10<sup>12</sup> J per bit ≈ <strong>19 pJ per bit</strong>.</li>
        <li>Co-packaged: 9 W ÷ 1.6 Tb/s ≈ <strong>5.6 pJ per bit</strong>.</li>
      </ul>
      <p>
        For scale: an FP16 multiply costs about 1 pJ (the 45 nm figure you have used all along). Moving one bit out of a pluggable port costs as much as
        about twenty of those multiplies, and moving a 16-bit number costs several hundred.
      </p>

      <h2>The fix: move the optics closer to the chip</h2>
      <p>
        The fix is geometric: shorten the electrical part. There are four rungs on this ladder, and the industry is climbing it now.
      </p>
      <Figure title="Move the light closer to the chip" caption="Read top to bottom: the red electrical path shrinks from tens of centimetres to millimetres, and the optics move from the panel into the package. Lengths are schematic.">
        <Packaging />
      </Figure>
      <DataTable
        head={["Approach", "Idea", "Status (late 2025)"]}
        rows={[
          ["Pluggable optics", "Hot-swappable modules at the panel, with a DSP inside", "Dominant everywhere at 400G and 800G; 1.6T arriving"],
          ["Linear-drive pluggable (LPO)", "Drop the module DSP and let the host chip's SerDes drive the optics directly", "Early deployments; shorter reach and harder to mix vendors"],
          ["Co-packaged optics (CPO)", "Optical engines on the switch package, millimetres from the chip", "Broadcom Tomahawk 6 Davisson (102.4 Tb/s) shipping; NVIDIA Quantum-X Photonics (115 Tb/s InfiniBand) and Spectrum-X Photonics (Ethernet, 2026)"],
          ["Optical I/O chiplets", "Light-based links built into the processor package, for GPU-to-GPU and memory", "Prototypes and early products, e.g. Ayar Labs TeraPHY (about 8 Tb/s, 16 wavelengths, UCIe interface), Lightmatter Passage"],
        ]}
      />
      <p>
        This is the third row of the table, co-packaged optics, as an object:
      </p>
      <Picture3D scene="optics" title="Light starts right beside the chip" caption="A simplified co-packaged switch. Notice how short the copper is: the data turns into light almost as soon as it leaves the chip." />
      <p>
        Broadcom&apos;s Davisson switch carries sixteen 6.4 Tb/s optical engines around the switch chip and claims about 70% lower optics power than
        pluggables. NVIDIA claims 3.5× better power efficiency, 4× fewer lasers and 10× better resiliency for its CPO switches, partly because there
        are far fewer separate modules to fail. Both put the lasers themselves in separate, replaceable modules at the front panel; you will see why below.
      </p>

      <h2>What it saves in a whole cluster</h2>
      <p>
        Fifteen watts per transceiver sounds small. Clusters make it large. Take 100,000 GPUs, each needing about four 800G transceivers across a
        multi-tier network (the exact count depends on the network design from <em>Network fabrics and reliability</em>):
      </p>
      <p className="text-center">100,000 × 4 × 800 Gb/s × 19 pJ/bit ≈ <strong>6 MW</strong> for pluggables, against about <strong>1.8 MW</strong> with CPO.</p>
      <Figure title="Shorter copper saves megawatts" caption="Drag the cluster size. At 100,000 GPUs the gap between pluggable and co-packaged optics is about 4 MW, enough to power thousands more GPUs. Energy-per-bit values are vendor-reported (pluggable, CPO) or a rough estimate (LPO).">
        <ClusterPower />
      </Figure>
      <p>
        Remember that a datacenter&apos;s power budget is fixed by its grid connection. Every megawatt not spent on
        optics is a megawatt that can feed GPUs. That, more than anything, is why the industry is accepting the hard engineering of CPO.
      </p>
      <Quiz
        q="A switch with 64 ports of 1.6 Tb/s moves from pluggable optics (about 30 W per port) to co-packaged optics (about 9 W per port). Roughly how much power does the switch save?"
        choices={["About 130 W", "About 1.3 kW", "About 13 kW", "Nothing: the lasers still use the same power"]}
        answer={1}
        explain="Each port saves about 21 W (30 − 9), and 64 × 21 W ≈ 1,344 W, about 1.3 kW per switch. Most of the saving comes from the shorter electrical path and the removed DSPs, not the lasers."
      />

      <h2>More bandwidth from the same chip edge</h2>
      <p>
        Energy is half the story. The other half is room. A chip talks to the outside world through its edges, sometimes called its{" "}
        <strong>shoreline</strong>, and each electrical lane needs pins and space. As GPUs need more bandwidth to each other, they run out of edge.
        Light has an extra dimension to use: colour. With wavelength-division multiplexing (the same WDM idea as the microrings in the last chapter),
        one fibre carries many independent channels side by side.
      </p>
      <Figure title="More colours on every fibre" caption="Multiply the three sliders: wavelengths × rate × fibres. With 16 wavelengths at 200 Gb/s, about five fibres match a B200's whole NVLink bandwidth (1.8 TB/s, both directions together), from a small strip of chip edge. Settings are illustrative, not a specific product.">
        <WdmBandwidth />
      </Figure>
      <p>
        This is the promise of <strong>optical I/O chiplets</strong>: small photonic dies placed next to a GPU in the same package (see{" "}
        <em>Chiplets and networks-on-chip</em>), turning its scale-up links into fibre. If GPU-to-GPU links cost about the same energy at 1 m and at
        100 m, a scale-up domain need not stop at the edge of one rack. Hundreds or thousands of GPUs could share one fast NVLink-style fabric, which
        is exactly what tensor and expert parallelism want.
      </p>
      <Figure title="Copper for metres, light for the rest" caption="Read the scale left to right, a millimetre to a kilometre. Copper owns everything up to about two metres; optics owns everything beyond. The frontier is the arrow: bringing light inside the rack and the package.">
        <ReachMap />
      </Figure>

      <h2>Why it took so long: the hard parts</h2>
      <p>
        If co-packaged optics is so much better, why did it take so long? Because putting optics next to a hot chip creates new problems:
      </p>

      <Figure title="Bring the optics in, leave the laser out" caption="Switch between the two designs."><LaserOutside /></Figure>
      <ul>
        <li><strong>Lasers fail.</strong> They are the least reliable part of an optical link, and they dislike heat. A dead laser inside a package would mean replacing the whole switch, so CPO designs keep the lasers in an <Term tip="External laser source: the lasers sit in replaceable front-panel modules and feed light to the package through fibre.">external laser source</Term> and pipe light in by fibre.</li>
        <li><strong>Heat shifts wavelengths.</strong> Many CPO engines use microring modulators. As you saw in the last chapter, a ring drifts about 0.08 nm per degree, so it needs constant tuning beside a chip that runs hot.</li>
        <li><strong>Serviceability.</strong> A pluggable can be swapped in seconds by a technician. A co-packaged engine cannot.</li>
        <li><strong>Manufacturing.</strong> Attaching dozens of fibres to a package with sub-micrometre alignment, and testing optics before the expensive chip is committed, are still being industrialised.</li>
      </ul>
      <Callout kind="warn" title="Read the claims carefully">
        Power savings like 3.5× compare specific products against specific baselines, usually the optics alone, not the whole switch or system.
        Copper still wins inside the rack on cost, reliability and zero conversion energy, which is why NVL72 uses it. CPO is shipping in switches
        first; optics directly on GPU packages is the next step, not today&apos;s default.
      </Callout>
      <Quiz
        q="Why does photonics help interconnect sooner than it helps computation?"
        choices={[
          "Because lasers are cheaper than transistors",
          "Because for moving data over metres the electrical-to-optical conversion is needed anyway, while for computing it is pure overhead around a free multiply",
          "Because optical links do not need any electronics",
          "Because GPUs cannot do matrix multiplication fast enough",
        ]}
        answer={1}
        explain="A long link must leave the electrical domain to travel cheaply, so the conversion is part of the job, and light's flat loss over distance is a pure win. A photonic multiplier pays for conversions in and out of every pass and must beat a highly efficient digital multiplier to break even."
      />
      <Picture title="The picture to keep">
        <p>
          Picture the electrical path between a chip and its optics as a long, lossy hallway that every bit must walk down before it can jump onto a
          beam of light. Pluggables put the light at the far end of the hallway. Co-packaged optics shorten the hallway to a doorstep, and optical
          chiplets put the door in the chip&apos;s own wall. The light is cheap. The hallway is what costs.
        </p>
      </Picture>

      <Recap items={[
        <>Copper loss grows with frequency and length: at 200 Gb/s per lane passive copper reaches only about 1 to 2 m, which is why NVL72 packs 72 GPUs around copper and everything beyond the rack is optical.</>,
        <>An optical link&apos;s energy goes mainly into the electrical path and DSPs, not the light: about 30 W per 1.6 Tb/s (≈ 19 pJ/bit) for pluggables versus about 9 W (≈ 5.6 pJ/bit) for co-packaged optics.</>,
        <>At 100,000-GPU scale that difference is megawatts, which can feed GPUs instead; CPO switches from Broadcom and NVIDIA are shipping or about to.</>,
        <>Light adds bandwidth density through WDM: many wavelengths per fibre, from a small strip of chip edge, which could stretch scale-up domains beyond one rack.</>,
        <>The hard parts are lasers, heat, serviceability and manufacturing; external laser modules and careful thermal design are the current answers.</>,
      ]} />

      <h2 data-no-outline>Looking back: from one neuron to a datacenter</h2>
      <p>
        This is the last chapter of the course. Look how far you have come.
      </p>

      <Figure title="The road you walked" caption="Drag back to the start, or tap a stop."><TheRoad /></Figure>
      <p>
        You began with one neuron: multiply, add, pass it on. You stacked neurons into a Transformer and watched it write an answer, one token at a time.
        You put that work on a CPU and a GPU, and learned to keep the next numbers close by. You made the model cheaper, with fewer bits, fewer weights and
        fewer steps. You shared it among many people, first on one GPU and then on many. You looked at chips built for nothing else, joined thousands of
        them into one machine, and followed the electricity out to the power plant. And in this last part you met people trying to do the same small
        multiply-add with charge in a memory cell, with spikes and with light.
      </p>
      <p>
        One lesson came back in every part: the arithmetic is cheap, and moving the data is what costs. The KV cache, batching, quantization, HBM, NVLink,
        computing in memory and co-packaged optics are all answers to it.
      </p>
      <p>
        New chips and new models will keep arriving, with new names. You do not need to have seen them before. Ask the questions you now know how to answer:
        how many bytes does each token need, how much math is done on each byte, how far does the data travel, and how much energy does that take? If you can
        work those out on the back of an envelope, and now you can, you can understand almost any of them.
      </p>
      <p>Thank you for reading all the way to the end. It started with one multiply and one add, and you followed it the whole way.</p>
    </>
  );
}
