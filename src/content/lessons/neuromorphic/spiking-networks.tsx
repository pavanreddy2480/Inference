"use client";
import { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Svg, Label, Arrow, Tex, palette, type Tone, Code, DataTable,
  Analogy, Picture, Recap, Quiz, Stats, Choice,
} from "@/components/kit";

/* A small labelled box with one bold line and optional grey lines. */
function Blk({ x, y, w, h, tone, lines, size = 12.5 }: {
  x: number; y: number; w: number; h: number; tone: Tone; lines: string[]; size?: number;
}) {
  const top = y + h / 2 - ((lines.length - 1) * 14) / 2 + 4;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={8} fill={palette[tone]} fillOpacity={0.14} stroke={palette[tone]} strokeWidth={1.5} />
      {lines.map((l, i) => (
        <text key={i} x={x + w / 2} y={top + i * 14} textAnchor="middle" fontSize={i === 0 ? size : 11} fontWeight={i === 0 ? 600 : 400}
          fill={i === 0 ? palette.ink : palette.muted}>{l}</text>
      ))}
    </g>
  );
}

/* ----------------------------------------------------------------------------
 * 1. Dense layer vs event-driven layer: work done for zeros.
 * ------------------------------------------------------------------------- */
function DenseVsEvent() {
  const [mode, setMode] = useState<"dense" | "event">("dense");
  const [on, setOn] = useState([false, true, false, false]);
  const IN = [60, 110, 160, 210].map((y) => ({ x: 150, y }));
  const OUT = [85, 135, 185].map((y) => ({ x: 470, y }));
  const active = on.filter(Boolean).length;
  const work = mode === "dense" ? 12 : active * 3;
  const wasted = mode === "dense" ? (4 - active) * 3 : 0;
  return (
    <div>
      <Choice value={mode} onChange={setMode} label="Hardware" options={[{ value: "dense", label: "Dense (GPU style)" }, { value: "event", label: "Event-driven" }]} />
      <Svg w={640} h={260} label="A layer with four inputs and three outputs. Dense hardware touches all twelve connections; event-driven hardware touches only the connections leaving inputs that spiked">
        {IN.flatMap((a, i) => OUT.map((b, j) => {
          const used = mode === "dense" || on[i];
          const tone = !used ? palette.line : on[i] ? palette.clay : palette.ochre;
          return (
            <motion.line key={`${i}-${j}`} x1={a.x + 16} y1={a.y} x2={b.x - 16} y2={b.y} stroke={tone}
              initial={false} animate={{ opacity: used ? 0.9 : 0.25 }} strokeWidth={used ? 2 : 1.2}
              strokeDasharray={used && !on[i] ? "5 4" : undefined} />
          );
        }))}
        {IN.map((a, i) => (
          <g key={i} onClick={() => setOn(on.map((v, k) => (k === i ? !v : v)))} style={{ cursor: "pointer" }}>
            <circle cx={a.x} cy={a.y} r={16} fill={on[i] ? palette.clay : palette.card} fillOpacity={on[i] ? 0.85 : 1} stroke={on[i] ? palette.clay : palette.line} strokeWidth={1.5} />
            <text x={a.x} y={a.y + 4} textAnchor="middle" fontSize={12} fontWeight={600} fill={on[i] ? "var(--card-strong)" : palette.muted}>{mode === "dense" ? (on[i] ? "0.8" : "0") : on[i] ? "1" : "0"}</text>
            <Label x={a.x - 26} y={a.y + 4} anchor="end" size={11}>{`input ${i + 1}`}</Label>
          </g>
        ))}
        {OUT.map((b, j) => (
          <g key={j}>
            <circle cx={b.x} cy={b.y} r={16} fill={palette.plum} fillOpacity={0.18} stroke={palette.plum} strokeWidth={1.5} />
            <Label x={b.x + 26} y={b.y + 4} anchor="start" size={11}>{`neuron ${j + 1}`}</Label>
          </g>
        ))}
        <Label x={320} y={30} size={11.5}>tap an input to switch it on or off</Label>
        <Label x={320} y={250} size={11.5} tone={mode === "dense" ? "ochre" : "clay"} bold>
          {mode === "dense"
            ? `dense: all 12 multiply-adds run, ${wasted} of them multiply by zero (dashed)`
            : `event-driven: only the ${work} connections of spiking inputs do work`}
        </Label>
      </Svg>
      <Stats items={[
        ["Inputs active", `${active} of 4`],
        ["Operations", mode === "dense" ? "12 multiply-adds" : `${work} additions`],
        ["Wasted on zeros", `${wasted}`],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Leaky integrate-and-fire neuron in discrete time.
 * ------------------------------------------------------------------------- */
function LifPlot() {
  const [every, setEvery] = useState(1);
  const [w, setW] = useState(0.4);
  const [beta, setBeta] = useState(0.8);
  const T = 40;
  const X0 = 70, XW = 480;
  const sx = (t: number) => X0 + (t / T) * XW;
  const VY0 = 210, VH = 110, VMAX = 1.3;
  const sv = (v: number) => VY0 - (Math.min(v, VMAX) / VMAX) * VH;
  const { path, inSp, outSp } = useMemo(() => {
    let v = 0;
    const pts: string[] = [`M${sx(0).toFixed(1)},${sv(0).toFixed(1)}`];
    const ins: number[] = [], outs: number[] = [];
    for (let t = 1; t <= T; t++) {
      const s = (t - 1) % every === 0 ? 1 : 0;
      if (s) ins.push(t);
      v = beta * v + w * s;
      pts.push(`L${sx(t).toFixed(1)},${sv(v).toFixed(1)}`);
      if (v >= 1) { outs.push(t); v = 0; pts.push(`L${sx(t).toFixed(1)},${sv(0).toFixed(1)}`); }
    }
    return { path: pts.join(" "), inSp: ins, outSp: outs };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [every, w, beta]);
  const ceiling = w / (1 - Math.pow(beta, every)); // peak v of a periodic input train if it never fired
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Input spike every" value={every} min={1} max={6} onChange={setEvery} format={(v) => (v === 1 ? "step" : `${v} steps`)} />
        <Slider label="Weight w" value={w} min={0.05} max={1} step={0.05} onChange={setW} format={(v) => v.toFixed(2)} />
        <Slider label="Leak factor β" value={beta} min={0.3} max={0.98} step={0.02} onChange={setBeta} format={(v) => v.toFixed(2)} />
      </div>
      <Svg w={640} h={290} label="Input spikes, the membrane potential rising and leaking, and output spikes when it crosses the threshold">
        <Label x={X0 - 10} y={44} anchor="end" size={11.5} tone="blue" bold>in</Label>
        {inSp.map((t) => <line key={t} x1={sx(t)} x2={sx(t)} y1={30} y2={50} stroke={palette.blue} strokeWidth={2} />)}
        <line x1={X0} x2={X0 + XW} y1={50} y2={50} stroke={palette.line} />
        <line x1={X0} x2={X0 + XW} y1={VY0} y2={VY0} stroke={palette.line} />
        <line x1={X0} x2={X0} y1={VY0 - VH - 4} y2={VY0} stroke={palette.line} />
        <line x1={X0} x2={X0 + XW} y1={sv(1)} y2={sv(1)} stroke={palette.ochre} strokeDasharray="5 4" />
        <Label x={X0 + XW + 8} y={sv(1) + 4} anchor="start" size={11} tone="ochre">threshold</Label>
        <Label x={X0 - 10} y={sv(1) + 4} anchor="end" size={11}>1.0</Label>
        <Label x={X0 - 10} y={VY0 + 4} anchor="end" size={11}>0</Label>
        <Label x={X0 - 10} y={VY0 - 60} anchor="end" size={11.5} tone="plum" bold>v</Label>
        <path d={path} fill="none" stroke={palette.plum} strokeWidth={2} />
        <Label x={X0 - 10} y={250} anchor="end" size={11.5} tone="clay" bold>out</Label>
        <line x1={X0} x2={X0 + XW} y1={256} y2={256} stroke={palette.line} />
        {outSp.map((t) => <line key={t} x1={sx(t)} x2={sx(t)} y1={234} y2={256} stroke={palette.clay} strokeWidth={2.5} />)}
        <Label x={X0 + XW / 2} y={280} size={11}>time step →  (40 steps)</Label>
      </Svg>
      <Stats items={[
        ["Input spikes", inSp.length],
        ["Output spikes", outSp.length],
        ["Highest v it could reach", ceiling >= 10 ? "≥ 10" : ceiling.toFixed(2)],
      ]} />
      <p className="mt-2 font-sans text-sm text-muted">
        {outSp.length === 0 ? "Silent: the leak drains charge faster than the input adds it, so v never reaches the threshold." : "Each time v reaches 1.0 the neuron fires one output spike and resets to 0."}
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Rate coding vs latency coding of three pixel values.
 * ------------------------------------------------------------------------- */
function Coding() {
  const [code, setCode] = useState<"rate" | "latency">("rate");
  const vals = [0.9, 0.5, 0.2];
  const T = 10;
  const spikes = vals.map((v) => {
    if (code === "latency") return [Math.round((1 - v) * (T - 1))];
    const n = Math.round(v * T);
    return Array.from({ length: n }, (_, k) => Math.floor(((k + 0.5) * T) / n));
  });
  const total = spikes.reduce((a, s) => a + s.length, 0);
  const X0 = 170, C = 42;
  return (
    <div>
      <Choice value={code} onChange={setCode} label="Code" options={[{ value: "rate", label: "Rate coding" }, { value: "latency", label: "Latency coding" }]} />
      <Svg w={640} h={220} label="Three pixel values, 0.9, 0.5 and 0.2, written as spikes over ten time steps using rate or latency coding">
        {Array.from({ length: T }).map((_, t) => (
          <Label key={t} x={X0 + t * C + C / 2} y={30} size={11}>{t}</Label>
        ))}
        <Label x={X0 + (T * C) / 2} y={14} size={11}>time step</Label>
        {vals.map((v, r) => {
          const y = 44 + r * 50;
          return (
            <g key={r}>
              <Label x={X0 - 14} y={y + 25} anchor="end" size={12.5} tone="ink" bold>{`pixel ${v.toFixed(1)}`}</Label>
              <rect x={X0} y={y} width={T * C} height={40} rx={6} fill={palette.sunken} />
              {spikes[r].map((t) => (
                <motion.rect key={`${code}-${t}`} x={X0 + t * C + 8} y={y + 6} width={C - 16} height={28} rx={4}
                  fill={palette.clay} fillOpacity={0.8} initial={{ opacity: 0, scaleY: 0.3 }} animate={{ opacity: 1, scaleY: 1 }}
                  style={{ transformOrigin: `${X0 + t * C + C / 2}px ${y + 20}px` }} transition={{ duration: 0.25, delay: t * 0.03 }} />
              ))}
            </g>
          );
        })}
        <Label x={320} y={208} size={11.5} bold tone="ink">
          {code === "rate" ? "brighter pixel = more spikes in the window" : "brighter pixel = earlier single spike"}
        </Label>
      </Svg>
      <Stats items={[["Spikes used", total], ["Steps needed to read the value", code === "rate" ? "all 10" : "until the spike arrives"]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Frame camera vs event camera (static).
 * ------------------------------------------------------------------------- */
function EventCamera() {
  const N = 6, C = 14;
  const pos = [[1, 2], [2, 2], [3, 3]];
  const grid = (x: number, y: number, f: number, ev: boolean) => (
    <g key={`${x}-${ev}`}>
      {Array.from({ length: N * N }).map((_, k) => {
        const r = Math.floor(k / N), c = k % N;
        const isDot = pos[f][0] === c && pos[f][1] === r;
        const wasDot = f > 0 && pos[f - 1][0] === c && pos[f - 1][1] === r;
        let fill = palette.sunken, op = 1;
        if (!ev && isDot) { fill = palette.ink; op = 0.8; }
        if (ev && f > 0 && isDot) { fill = palette.clay; op = 0.85; }
        if (ev && wasDot) { fill = palette.blue; op = 0.7; }
        if (ev && f === 0) { op = 0.5; }
        return <rect key={k} x={x + c * C} y={y + r * C} width={C - 2} height={C - 2} rx={2} fill={fill} fillOpacity={op} stroke={palette.line} strokeWidth={0.5} />;
      })}
    </g>
  );
  const xs = [190, 340, 490];
  return (
    <Svg w={640} h={300} label="A dot moving across a six by six sensor. The frame camera sends all 36 pixels every frame; the event camera sends only the two pixels that changed">
      {xs.map((x, f) => <Label key={f} x={x + (N * C) / 2} y={22} size={11}>{f === 0 ? "start" : `${f} ms later`}</Label>)}
      <Label x={20} y={70} anchor="start" size={12.5} tone="ink" bold>Frame camera</Label>
      <Label x={20} y={88} anchor="start" size={11}>sends every pixel,</Label>
      <Label x={20} y={102} anchor="start" size={11}>every frame</Label>
      {xs.map((x, f) => grid(x, 34, f, false))}
      {xs.map((x, f) => <Label key={f} x={x + (N * C) / 2} y={134} size={11} tone="ochre">36 values</Label>)}
      <Label x={20} y={196} anchor="start" size={12.5} tone="ink" bold>Event camera</Label>
      <Label x={20} y={214} anchor="start" size={11}>sends only pixels</Label>
      <Label x={20} y={228} anchor="start" size={11}>whose brightness changed</Label>
      {xs.map((x, f) => grid(x, 160, f, true))}
      {xs.map((x, f) => <Label key={f} x={x + (N * C) / 2} y={260} size={11} tone="clay">{f === 0 ? "(nothing moved yet)" : "2 events"}</Label>)}
      <rect x={190} y={278} width={12} height={12} rx={2} fill={palette.clay} fillOpacity={0.85} />
      <Label x={208} y={288} anchor="start" size={11}>got brighter (ON event)</Label>
      <rect x={380} y={278} width={12} height={12} rx={2} fill={palette.blue} fillOpacity={0.7} />
      <Label x={398} y={288} anchor="start" size={11}>got darker (OFF event)</Label>
    </Svg>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Energy break-even: ANN multiply-add vs SNN additions, with or without weight reads.
 * Horowitz 45 nm: FP32 mult 3.7 + add 0.9; INT8 mult 0.2 + add 0.03;
 * SRAM (8 KB) about 10 pJ per 64-bit read -> 5 pJ per FP32 weight, 1.25 pJ per INT8 weight.
 * ------------------------------------------------------------------------- */
function EnergyBreakEven() {
  const [prec, setPrec] = useState<"fp32" | "int8">("int8");
  const [mem, setMem] = useState<"no" | "yes">("yes");
  const [rt, setRt] = useState(2);
  const E = prec === "fp32" ? { mac: 4.6, add: 0.9, read: 5 } : { mac: 0.23, add: 0.03, read: 1.25 };
  const read = mem === "yes" ? E.read : 0;
  const ann = E.mac + read;
  const snnPer = E.add + read;
  const snn = rt * snnPer;
  const even = ann / snnPer;
  const m = Math.max(ann, snn);
  const W = 420;
  const bar = (v: number) => Math.max(2, (v / m) * W);
  return (
    <div>
      <div className="space-y-2">
        <Choice value={prec} onChange={setPrec} label="Number format" options={[{ value: "fp32", label: "FP32" }, { value: "int8", label: "INT8" }]} />
        <Choice value={mem} onChange={setMem} label="Count reading the weight?" options={[{ value: "no", label: "No (arithmetic only)" }, { value: "yes", label: "Yes" }]} />
        <Slider label="Spikes per synapse per input" value={rt} min={0.1} max={12} step={0.1} onChange={setRt} format={(v) => v.toFixed(1)} />
      </div>
      <Svg w={640} h={160} label="Energy per synapse per input for a normal network and a spiking network">
        <Label x={150} y={46} anchor="end" size={12.5} tone="ink" bold>Normal network</Label>
        <Label x={150} y={62} anchor="end" size={11}>1 multiply-add</Label>
        <motion.rect x={165} y={34} height={30} rx={5} fill={palette.ochre} fillOpacity={0.55} stroke={palette.ochre}
          initial={false} animate={{ width: bar(ann) }} transition={{ duration: 0.3 }} />
        <Label x={165 + bar(ann) + 8} y={54} anchor="start" size={12} tone="ink">{`${ann.toFixed(2)} pJ`}</Label>
        <Label x={150} y={106} anchor="end" size={12.5} tone="ink" bold>Spiking network</Label>
        <Label x={150} y={122} anchor="end" size={11}>{`${rt.toFixed(1)} additions`}</Label>
        <motion.rect x={165} y={94} height={30} rx={5} fill={palette.clay} fillOpacity={0.55} stroke={palette.clay}
          initial={false} animate={{ width: bar(snn) }} transition={{ duration: 0.3 }} />
        <Label x={165 + bar(snn) + 8} y={114} anchor="start" size={12} tone="ink">{`${snn.toFixed(2)} pJ`}</Label>
        <Label x={320} y={152} size={11}>{snn < ann ? "spiking wins at this activity level" : "spiking loses: too many spikes"}</Label>
      </Svg>
      <Stats items={[
        ["Break-even spikes per synapse", even.toFixed(1)],
        ["Spiking advantage", snn < ann ? `${(ann / snn).toFixed(1)}× less energy` : `${(snn / ann).toFixed(1)}× more energy`],
      ]} />
      <p className="mt-2 font-sans text-sm text-muted">45 nm estimates (Horowitz, ISSCC 2014); weight read assumes a small 8 KB SRAM at about 10 pJ per 64 bits. Neuron-state updates and routing are ignored, which flatters the spiking side.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. The spike's derivative: true (useless) vs surrogate.
 * ------------------------------------------------------------------------- */
function Surrogate() {
  const [kind, setKind] = useState<"true" | "surrogate">("true");
  const [k, setK] = useState(5);
  const X0 = 80, XW = 500;
  const vmin = -1, vmax = 3;
  const sx = (v: number) => X0 + ((v - vmin) / (vmax - vmin)) * XW;
  const thr = 1;
  const stepPath = `M${sx(vmin)},110 L${sx(thr).toFixed(1)},110 L${sx(thr).toFixed(1)},40 L${sx(vmax)},40`;
  const D0 = 260, DH = 90;
  const sur = (v: number) => 1 / Math.pow(1 + k * Math.abs(v - thr), 2);
  const surPath = Array.from({ length: 201 }, (_, i) => {
    const v = vmin + ((vmax - vmin) * i) / 200;
    return `${i === 0 ? "M" : "L"}${sx(v).toFixed(1)},${(D0 - sur(v) * DH).toFixed(1)}`;
  }).join(" ");
  return (
    <div>
      <Choice value={kind} onChange={setKind} label="Backward pass uses" options={[{ value: "true", label: "True derivative" }, { value: "surrogate", label: "Surrogate" }]} />
      {kind === "surrogate" && <div className="mt-2"><Slider label="Surrogate sharpness k" value={k} min={1} max={25} onChange={setK} /></div>}
      <Svg w={640} h={300} label="Top: the spike function, a step from 0 to 1 at the threshold. Bottom: its derivative, zero everywhere except at the threshold, or a smooth surrogate bump">
        <Label x={X0 - 10} y={30} anchor="end" size={11.5} tone="ink" bold>spike S(v)</Label>
        <line x1={X0} x2={X0 + XW} y1={110} y2={110} stroke={palette.line} />
        <path d={stepPath} fill="none" stroke={palette.clay} strokeWidth={2.5} />
        <Label x={X0 - 10} y={114} anchor="end" size={11}>0</Label>
        <Label x={X0 - 10} y={44} anchor="end" size={11}>1</Label>
        <line x1={sx(thr)} x2={sx(thr)} y1={30} y2={D0 + 8} stroke={palette.ochre} strokeDasharray="4 4" />
        <Label x={sx(thr) + 6} y={128} anchor="start" size={11} tone="ochre">threshold</Label>
        <Label x={X0 - 10} y={160} anchor="end" size={11.5} tone="ink" bold>dS/dv</Label>
        <line x1={X0} x2={X0 + XW} y1={D0} y2={D0} stroke={palette.line} />
        {kind === "true" ? (
          <g>
            <line x1={X0} x2={sx(thr) - 3} y1={D0} y2={D0} stroke={palette.plum} strokeWidth={3} />
            <line x1={sx(thr) + 3} x2={X0 + XW} y1={D0} y2={D0} stroke={palette.plum} strokeWidth={3} />
            <line x1={sx(thr)} x2={sx(thr)} y1={D0} y2={D0 - DH - 10} stroke={palette.plum} strokeWidth={2} markerEnd="url(#arrow)" />
            <Label x={sx(thr) + 70} y={D0 - 60} anchor="start" size={11.5} tone="plum">zero everywhere: no learning signal</Label>
            <Label x={sx(thr) + 70} y={D0 - 44} anchor="start" size={11.5} tone="plum">(infinite exactly at the threshold)</Label>
          </g>
        ) : (
          <g>
            <path d={surPath} fill={palette.plum} fillOpacity={0.12} stroke={palette.plum} strokeWidth={2.5} />
            <Label x={sx(thr) + 90} y={D0 - 60} anchor="start" size={11.5} tone="plum">smooth bump: neurons near</Label>
            <Label x={sx(thr) + 90} y={D0 - 44} anchor="start" size={11.5} tone="plum">the threshold get a gradient</Label>
          </g>
        )}
        <Label x={X0 + XW / 2} y={292} size={11}>membrane potential v →</Label>
      </Svg>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 7. Backpropagation through time on an unrolled spiking neuron (static).
 * ------------------------------------------------------------------------- */
function Unrolled() {
  const xs = [30, 170, 310, 450];
  return (
    <Svg w={640} h={290} label="A spiking neuron unrolled over four time steps. Each step's membrane state feeds the next through the leak. The loss gradient flows backwards through every step">
      {xs.map((x, t) => (
        <g key={t}>
          <Label x={x + 50} y={274} size={11}>{`step ${t + 1}`}</Label>
          <Blk x={x} y={210} w={100} h={40} tone="blue" lines={[`input x${t + 1}`]} />
          <Blk x={x} y={124} w={100} h={48} tone="plum" lines={[`v${t + 1}`, "membrane"]} />
          <Blk x={x} y={50} w={100} h={40} tone="clay" lines={[`spike s${t + 1}`]} />
          <Arrow x1={x + 50} y1={208} x2={x + 50} y2={176} tone="blue" />
          <Arrow x1={x + 50} y1={122} x2={x + 50} y2={94} tone="clay" />
          {t < 3 && <Arrow x1={x + 102} y1={148} x2={x + 136} y2={148} tone="plum" />}
          {t < 3 && <Label x={x + 120} y={140} size={11} tone="plum">β</Label>}
        </g>
      ))}
      <Blk x={572} y={50} w={60} h={40} tone="ochre" lines={["loss"]} />
      <Arrow x1={552} y1={70} x2={570} y2={70} tone="clay" />
      <path d="M602,48 C602,34 592,32 562,32 L60,32" fill="none" stroke={palette.ochre} strokeWidth={2} strokeDasharray="6 4" markerEnd="url(#arrow)" />
      <Label x={330} y={22} size={11.5} tone="ochre" bold>gradient flows back through every step (via the surrogate)</Label>
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        The last lesson made each multiply cheaper by moving it into the memory. This lesson tries something else: do far fewer of them. The hint comes from
        biology. Your brain has about 86 billion neurons and runs on roughly 20 watts, about the power of a dim light bulb. One reason it
        can do that is that most of its neurons are quiet most of the time. A neuron sends a brief electrical pulse, a
        <strong> spike</strong>, only when it has something to say, and a neuron that receives nothing does almost no work.
      </p>
      <p>
        The networks you have met so far work the other way round. Every layer passes a full vector of numbers to the next, and
        the hardware multiplies every weight by every activation, even when that activation is zero. This chapter is about
        <strong> spiking neural networks (SNNs)</strong>: networks whose neurons talk in spikes, so that silence can turn into
        saved energy. By the end you will be able to step a spiking neuron by hand, encode a number as spikes, work out when
        spikes actually save energy (and when they do not), and explain how such networks are trained.
      </p>

      <h2>The problem: dense hardware works hard on zeros</h2>
      <p>
        Remember that a layer does one multiply-add (MAC) per connection. A layer with 4 inputs and 3 outputs has 12 connections, so 12 MACs, every time.
        After a ReLU, many of those inputs are exactly zero, and in a video where little moves, most of the input barely changes
        from one frame to the next. A GPU still does all 12 MACs, because its strength is doing the same thing to every element of
        a big, regular block of numbers. Checking each value and skipping zeros would break
        that regularity.
      </p>
      <p>
        An <strong>event-driven</strong> design flips this around. Instead of asking every input &ldquo;what is your value?&rdquo;,
        it waits for inputs to announce themselves. When input 2 fires a spike, the hardware looks up the three weights leaving
        input 2 and adds them to the three output neurons. Inputs that stay silent cost nothing.
      </p>
      <Figure title="No input, no work" caption="Switch between dense and event-driven, then tap inputs on and off. Notice that dense work never changes, while event-driven work tracks how many inputs are active.">
        <DenseVsEvent />
      </Figure>
      <p>
        Two things changed besides the count. The event-driven side does <em>additions</em>, not multiplications, because a spike
        is just a 1: multiplying a weight by 1 is the weight itself. And it needs a way to know, for each input, which weights to
        fetch. That bookkeeping is the price of skipping work, and it will come back to bite us in the energy section.
      </p>

      <h2>A neuron that fires: leaky integrate-and-fire</h2>
      <p>
        To compute with spikes we need a neuron model that turns incoming spikes into outgoing ones. The workhorse is the
        <strong> leaky integrate-and-fire (LIF)</strong> neuron. It keeps a single number of internal state, its
        <strong> membrane potential</strong> <Tex>{"v"}</Tex> (in a real neuron, the voltage across its cell membrane). Three
        rules govern it:
      </p>
      <ol>
        <li><strong>Integrate:</strong> each incoming spike adds its synapse weight <Tex>{"w"}</Tex> to <Tex>{"v"}</Tex>.</li>
        <li><strong>Leak:</strong> between inputs, <Tex>{"v"}</Tex> drains back towards zero.</li>
        <li><strong>Fire:</strong> when <Tex>{"v"}</Tex> reaches a threshold, the neuron emits one spike and <Tex>{"v"}</Tex> resets to zero.</li>
      </ol>
      <Analogy title="A leaky bucket">
        <p>
          Picture a bucket with a small hole in the bottom. Each incoming spike pours in a cup of water (the weight). Water
          constantly drips out of the hole (the leak). When the water reaches a line painted near the rim (the threshold), the
          bucket tips over, rings a bell (the output spike) and starts empty again. Pour slowly and the hole keeps up, so the
          bucket never tips. Pour fast and it tips often. The analogy fits well; where it breaks is that real buckets do not
          have negative cups, while synapse weights can be negative and push <Tex>{"v"}</Tex> down.
        </p>
      </Analogy>
      <p>
        On a chip, time moves in discrete <strong>time steps</strong>, and the leak becomes a multiplication by a factor{" "}
        <Tex>{"\\beta"}</Tex> slightly below 1. With <Tex>{"s_t"}</Tex> being 1 if an input spike arrives at step{" "}
        <Tex>{"t"}</Tex> and 0 otherwise, one step is:
      </p>
      <Tex block>{"v_t = \\beta\\, v_{t-1} + w\\, s_t, \\qquad \\text{if } v_t \\ge 1:\\ \\text{spike, then } v_t \\leftarrow 0"}</Tex>
      <p>
        Let us run it by hand with <Tex>{"\\beta = 0.8"}</Tex>, <Tex>{"w = 0.4"}</Tex>, a threshold of 1, and an input spike at every step:
      </p>
      <DataTable
        head={["Step", "Leak: 0.8 × previous v", "+ input 0.4", "New v", "Output"]}
        rows={[
          ["1", "0.8 × 0 = 0", "+ 0.4", "0.40", "—"],
          ["2", "0.8 × 0.40 = 0.32", "+ 0.4", "0.72", "—"],
          ["3", "0.8 × 0.72 = 0.576", "+ 0.4", "0.976", "—"],
          ["4", "0.8 × 0.976 = 0.781", "+ 0.4", "1.181 ≥ 1", <strong key="s">spike, reset to 0</strong>],
          ["5", "0.8 × 0 = 0", "+ 0.4", "0.40", "— (the cycle repeats)"],
        ]}
      />
      <p>
        So four input spikes in, one spike out, every four steps. Now a useful question: what if the input keeps arriving
        forever and the neuron never fired? The potential would settle where the leak removes exactly what the input adds:{" "}
        <Tex>{"v = 0.8v + 0.4"}</Tex>, so <Tex>{"v = 0.4 / 0.2 = 2"}</Tex>. That ceiling is above the threshold, so the neuron
        must fire. With a stronger leak, say <Tex>{"\\beta = 0.5"}</Tex>, the ceiling becomes <Tex>{"0.4/0.5 = 0.8"}</Tex>, below the
        threshold, and the neuron stays silent no matter how long you wait. The leak sets a minimum input rate below which
        nothing gets through.
      </p>
      <Figure title="The neuron fills, leaks and fires" caption="Start with the defaults (the table above), then space the input spikes out. Notice the output rate drop, and the neuron fall silent once the highest reachable v sinks below 1.0. Raise β to make the neuron remember longer.">
        <LifPlot />
      </Figure>
      <p>
        Notice the neuron has <em>memory over time</em> built in: <Tex>{"v"}</Tex> carries a fading trace of recent inputs, so the
        same input spike has more effect if others arrived just before it. An ordinary ReLU neuron has no such state. This makes
        a spiking neuron closer to a tiny recurrent network than to a single ReLU, which is both its charm and the source of most
        of the difficulty in training it.
      </p>
      <Code title="A layer of LIF neurons for T time steps (NumPy)">{`
import numpy as np

def lif_layer(spikes_in, W, beta=0.8, threshold=1.0):
    """spikes_in: (T, n_in) array of 0/1. W: (n_in, n_out) weights."""
    T, n_out = spikes_in.shape[0], W.shape[1]
    v = np.zeros(n_out)
    spikes_out = np.zeros((T, n_out))
    for t in range(T):
        v = beta * v + spikes_in[t] @ W   # leak, add weights of fired inputs
        fired = v >= threshold
        spikes_out[t] = fired
        v[fired] = 0.0                    # reset neurons that fired
    return spikes_out
`}</Code>
      <p>
        The line <code>spikes_in[t] @ W</code> is written as a matrix product for brevity, but because <code>spikes_in[t]</code>{" "}
        is all zeros and ones, it is really &ldquo;add up the rows of <code>W</code> for the inputs that fired&rdquo;. A
        neuromorphic chip does exactly that, and skips the rows of inputs that did not fire.
      </p>

      <h2>Writing numbers as spikes</h2>
      <p>
        A spike carries one bit: it happened, or it did not. So how does a network see a pixel with brightness 0.9? There are
        two main ways to spread a number out over time.
      </p>
      <ul>
        <li><strong>Rate coding:</strong> the value is how many spikes arrive in a window. Over 10 steps, brightness 0.9 becomes 9 spikes and 0.2 becomes 2. This is simple and tolerant of a lost spike or two, but it needs many steps for fine precision: 10 steps give you only 11 distinct levels, roughly 3.5 bits.</li>
        <li><strong>Latency (time-to-first-spike) coding:</strong> the value is <em>when</em> a single spike arrives. A bright pixel fires early, a dim one late. This uses far fewer spikes, but it is sensitive to timing jitter and harder to train.</li>
      </ul>
      <Figure title="Count the spikes or time them" caption="Switch between the two codes. Notice that rate coding spends 16 spikes on three pixels while latency coding spends 3, but rate coding can be read after any window, while latency coding asks you to time each spike precisely.">
        <Coding />
      </Figure>
      <p>
        This trade-off is the heart of the SNN energy story. The whole saving comes from having <em>few</em> spikes. Rate coding
        a real-valued image to 8-bit precision would need up to 255 spikes per pixel, which would erase any saving. Practical
        SNNs therefore use a handful of time steps (often 4 to 32) and accept lower precision, or use richer spikes. Loihi 2,
        for example, lets a spike carry a small integer payload, a <strong>graded spike</strong>, which you will meet in the next
        chapter.
      </p>

      <h3>Sensors that already speak in spikes</h3>
      <p>
        Some sensors produce events natively, and they are where SNNs feel most at home. An <strong>event camera</strong> (also
        called a dynamic vision sensor) has no frames. Each pixel watches its own brightness and sends an event, tagged with its
        address and a timestamp, only when the brightness changes by more than a set amount. A static scene produces almost no
        data; a moving edge produces a stream of events with microsecond timing. Silicon cochleas do the same for sound.
      </p>
      <Figure title="Send only what changed" caption="A dot moves one pixel per millisecond. Notice that the frame camera re-sends all 36 pixels each time, while the event camera sends only the two that changed: one got brighter, one got darker.">
        <EventCamera />
      </Figure>
      <p>
        Feed a frame camera into a GPU and you process every pixel of every frame. Feed an event camera into an SNN and the work
        follows the motion in the scene. For an always-on sensor watching a mostly still room, that difference is enormous.
      </p>

      <h2>Do spikes really save energy?</h2>
      <p>
        Use the 45 nm energy table one more time. A 32-bit float
        multiply costs about 3.7 pJ and an add about 0.9 pJ, so a float MAC costs about 4.6 pJ. In a spiking network a synapse
        does an add (about 0.9 pJ) each time a spike crosses it, and nothing otherwise. Call the average number of spikes that
        cross each synapse while the network processes one input <Tex>{"n"}</Tex>, which is the spike probability per step
        times the number of steps. Then, per synapse:
      </p>
      <Tex block>{"E_{\\text{ANN}} = E_{\\text{MAC}}, \\qquad E_{\\text{SNN}} = n \\cdot E_{\\text{add}}, \\qquad \\text{break-even at } n = \\frac{E_{\\text{MAC}}}{E_{\\text{add}}} = \\frac{4.6}{0.9} \\approx 5.1"}</Tex>
      <p>
        That looks generous: up to five spikes per synapse per input and the SNN still wins. Many papers stop here. But two
        things are missing.
      </p>
      <p>
        First, hardly anybody runs inference in FP32 any more. An INT8 multiply costs about 0.2 pJ
        and an INT8 add about 0.03 pJ, so the arithmetic gap stays similar in ratio but shrinks to a fraction of a picojoule in
        absolute terms. Second, and much more important, <strong>every spike must fetch its weight from memory</strong>. Reading
        from even a small 8 KB SRAM costs about 10 pJ per 64 bits, roughly
        1.25 pJ per INT8 weight. That is five times the cost of the INT8 multiply itself. A dense network reads each weight once
        per input (and with batching, once for many inputs). A spiking network reads it once per spike that crosses it.
      </p>
      <Figure title="A few spikes too many and the saving is gone" caption="Start at INT8 with weight reads counted. Notice the break-even falls to about 1.2 spikes per synapse. Now turn off the weight read, or switch to FP32 with reads off, and watch the break-even jump to 5 to 8: that is the flattering number many comparisons quote.">
        <EnergyBreakEven />
      </Figure>
      <Callout kind="idea">
        A spiking network saves energy only if, on average, fewer than about one spike crosses each synapse per input, once the
        cost of reading the weight is counted. The saving comes from <em>sparsity of activity</em>, not from additions being
        cheaper than multiplications.
      </Callout>
      <p>
        This is why neuromorphic chips work so hard to keep weights in tiny SRAMs right next to each neuron (cheap reads), and
        why they shine on sparse inputs like event cameras. It also explains a common pitfall in the literature, which the
        warning below spells out.
      </p>
      <Callout kind="warn">
        Many published SNN-versus-ANN energy comparisons count only arithmetic, use 32-bit float MACs for the ANN, and ignore
        memory reads, neuron-state updates (each neuron must leak every step, spike or not) and routing. Against a well-quantized
        INT8 network with memory counted on both sides, the gap often shrinks sharply or reverses. Always ask what was counted.
      </Callout>

      <h2>Training: the gradient that is not there</h2>
      <p>
        You know from <em>Training vs inference</em> that networks learn by backpropagation: nudge each weight in the direction
        that lowers the loss, using the derivative of every step in the chain. A spike breaks the chain. The spike function is a
        step: 0 below the threshold, 1 at or above it. Its derivative is zero everywhere except exactly at the threshold, where
        it is infinite. A zero derivative means &ldquo;changing this weight a little changes nothing&rdquo;, so gradient descent
        has nothing to follow.
      </p>
      <h3>Surrogate gradients</h3>
      <p>
        The most widely used fix is a pleasant cheat called the <strong>surrogate gradient</strong>. In the forward pass, keep
        the hard step, so the network really spikes. In the backward pass, pretend the step was a smooth curve and use that
        curve&apos;s derivative instead: a bump centred on the threshold. A neuron whose potential was close to the threshold
        gets a strong signal (&ldquo;you almost fired, or barely fired; a small weight change would flip you&rdquo;), and one far
        away gets a weak one.
      </p>
      <Figure title="A made-up slope lets it learn" caption="Switch to the surrogate. Notice that the true derivative gives no signal anywhere a neuron can actually be, while the surrogate gives neurons near the threshold a gradient. Raise k to make the bump narrower and closer to the true step.">
        <Surrogate />
      </Figure>
      <Code title="A spike with a surrogate gradient (PyTorch)">{`
import torch

class Spike(torch.autograd.Function):
    @staticmethod
    def forward(ctx, v, k=5.0):
        ctx.save_for_backward(v); ctx.k = k
        return (v >= 1.0).float()   # hard step at threshold 1

    @staticmethod
    def backward(ctx, grad_out):
        (v,) = ctx.saved_tensors
        surrogate = 1 / (1 + ctx.k * (v - 1).abs()) ** 2  # bump
        return grad_out * surrogate, None
`}</Code>
      <p>
        Because the neuron carries state from step to step, the network is trained like a recurrent network: unroll it over all
        time steps, run forward, and backpropagate through every step. This is called <strong>backpropagation through time
        (BPTT)</strong>. Libraries such as snnTorch and SpikingJelly package this up on top of PyTorch.
      </p>
      <Figure title="The error travels back through time" caption="Notice the leak arrows (β) linking each step's membrane to the next. The loss gradient has to travel back along that chain, so training memory and time grow with the number of time steps.">
        <Unrolled />
      </Figure>

      <h3>Two other routes</h3>
      <ul>
        <li><strong>ANN-to-SNN conversion:</strong> train an ordinary ReLU network, then replace each ReLU with an integrate-and-fire neuron whose firing rate approximates the ReLU&apos;s output. It reuses all normal training tools and reaches good accuracy, but rate coding needs many time steps (often hundreds in early work) to approximate the activations closely, which costs spikes and latency.</li>
        <li><strong>Local learning rules (STDP):</strong> spike-timing-dependent plasticity strengthens a synapse when the input spike arrives just <em>before</em> the output spike (it helped cause it) and weakens it when it arrives just after. It needs only information available at the synapse, so it can run on-chip while the network operates. It is biologically inspired and hardware-friendly, but it lags far behind backpropagation on standard benchmarks.</li>
      </ul>
      <Picture>
        <p>
          A spiking network is a recurrent network of leaky buckets that pass single bits. Each bucket keeps a fading memory
          of recent input and rings once when full. Work happens only when a bit moves, so the cost is set by <em>how many bits
          move</em>, not by how big the network is. To train it, you pretend the ring is a soft curve on the way back.
        </p>
      </Picture>

      <h2>Where spiking networks stand today</h2>
      <p>
        Putting the pieces together gives an honest verdict.
      </p>
      <DataTable
        head={["Works well today", "Still hard"]}
        rows={[
          ["Always-on sensing at milliwatt power: keyword spotting, gesture and event-camera processing", "Matching dense networks on accuracy for large vision and language tasks"],
          ["Low-latency control where inputs are already sparse events (robotics, drones)", "Precision: few time steps means few levels per value"],
          ["Tasks with natural temporal structure, where the neuron's built-in memory helps", "Training cost: BPTT memory grows with time steps; surrogate gradients are approximations"],
          ["Workloads where activity is truly sparse (well under one spike per synapse per input)", "Dense workloads like LLM prefill, where every input is active and batching already amortises weight reads"],
        ]}
      />
      <p>
        Researchers have built spiking versions of transformers and small spiking language models, and the boundary between
        spiking and ordinary networks is blurring. Graded spikes carry integers, and &ldquo;sigma-delta&rdquo; neurons send a
        message only when their activation changes, which turns an ordinary network into an event-driven one without the
        precision loss of binary spikes. The useful idea that survives all of this is broader than spikes: <em>do work only
        when something changes</em>.
      </p>

      <Quiz
        q="A spiking layer runs for 8 time steps, and each input neuron spikes with probability 0.25 per step. Weights are INT8 in a small SRAM (about 1.25 pJ per read). Roughly how does its energy per synapse compare with an INT8 dense layer?"
        choices={[
          "The SNN wins easily: additions are about 7 times cheaper than multiply-adds",
          "The SNN uses roughly 1.7 times more energy, because 2 spikes per synapse means 2 weight reads",
          "They are exactly equal",
          "The SNN uses no energy for silent steps, so it always wins",
        ]}
        answer={1}
        explain="Spikes per synapse n = 0.25 × 8 = 2. SNN: 2 × (0.03 + 1.25) ≈ 2.56 pJ. Dense: 0.23 + 1.25 ≈ 1.48 pJ. The weight read dominates both, and the spiking layer pays it twice. Additions being cheap does not matter when memory costs five times more than the arithmetic."
      />
      <Quiz
        q="With β = 0.5 and w = 0.3, a LIF neuron receives an input spike every step. Will it ever fire (threshold 1)?"
        choices={[
          "Yes, after enough steps the potential always reaches the threshold",
          "No: the potential settles at 0.3 / (1 − 0.5) = 0.6, below the threshold",
          "Yes, on the second step",
          "It depends on the reset value",
        ]}
        answer={1}
        explain="Without firing, v settles where the leak removes what the input adds: v = 0.5v + 0.3, so v = 0.6. The ceiling is below 1, so the leak always wins. To make it fire you need a larger weight, a slower leak (β closer to 1) or a lower threshold."
      />
      <Quiz
        q="Why can't you train a spiking network with ordinary backpropagation?"
        choices={[
          "Spikes are integers, and PyTorch only supports floats",
          "The spike is a step function, whose derivative is zero almost everywhere, so no gradient reaches the weights",
          "Spiking networks have no loss function",
          "Backpropagation needs the network to have more than one layer",
        ]}
        answer={1}
        explain="The step's derivative is zero wherever the potential actually sits, so the chain rule multiplies the gradient by zero. Surrogate gradients keep the step in the forward pass and swap in a smooth derivative for the backward pass."
      />

      <Recap items={[
        <>Dense hardware does every multiply-add, even on zeros; event-driven hardware does work only for inputs that spiked, and a spike turns a multiply into an add.</>,
        <>A leaky integrate-and-fire neuron adds weights on input spikes, leaks by <Tex>{"\\beta"}</Tex> each step, fires and resets at a threshold; the leak sets a minimum input rate.</>,
        <>Numbers become spikes by rate (how many) or latency (when); few spikes means low precision, which is why graded spikes exist.</>,
        <>Spikes save energy only when activity is sparse: once each spike&apos;s weight read is counted, the break-even is about one spike per synapse per input.</>,
        <>Training uses surrogate gradients and backpropagation through time; conversion from ReLU networks and local rules like STDP are the alternatives.</>,
      ]} />
      <p>Next: <em>Loihi 2, SpiNNaker 2 and TrueNorth</em>, the chips built to run these networks, because a spike only pays off on hardware made for it.</p>
    </>
  );
}
