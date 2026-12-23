"use client";
/** Small drawings for custom chips, compilers, datacenters and photonics. */
import { useState } from "react";
import { Arrow, Bars, Box, Choice, Label, palette, Slider, Stats, Stepper, Svg, type Tone } from "@/components/kit";
import { motion } from "motion/react";

const seq = (n: number) => Array.from({ length: n }, (_, i) => i);
const soft = (t: Tone, on = true, strong = 0.6) => ({ fill: on ? palette[t] : palette.sunken, fillOpacity: on ? strong : 1 });

const money = (v: number) => (v >= 1e9 ? `$${v / 1e9}B` : `$${v / 1e6}M`);
export function BreakEven() {
  const [k, setK] = useState(40);
  const n = k * 5000, net = n * 5000 - 500e6, X = (v: number) => 60 + (v / 300000) * 540, Y = (v: number) => 130 - (v / 1000e6) * 110;
  return (
    <>
      <Svg w={640} h={220} label={`With ${n} chips the project is ${net < 0 ? "behind" : "ahead"} by ${money(Math.abs(net))}`}>
        <polygon points={`${X(0)},${Y(0)} ${X(0)},${Y(-500e6)} ${X(100000)},${Y(0)}`} {...soft("clay", true, 0.18)} /><polygon points={`${X(100000)},${Y(0)} ${X(300000)},${Y(1000e6)} ${X(300000)},${Y(0)}`} {...soft("sage", true, 0.2)} />
        <line x1={60} x2={600} y1={Y(0)} y2={Y(0)} stroke={palette.line} /><line x1={X(0)} y1={Y(-500e6)} x2={X(300000)} y2={Y(1000e6)} stroke={palette.ink} strokeWidth={2.5} />
        <circle cx={X(n)} cy={Y(net)} r={8} fill={net < 0 ? palette.clay : palette.sage} />
        <Label x={X(20000)} y={Y(0) - 10} anchor="start" size={12} tone="ink">still paying for the design</Label><Label x={X(215000)} y={Y(0) - 10} anchor="start" size={12} tone="ink">saving money</Label>
        {[0, 1, 2, 3].map((v) => <Label key={v} x={X(v * 1e5)} y={210} size={11}>{v ? `${v}00,000` : "0 chips"}</Label>)}
      </Svg>
      <Slider label="Chips built" value={k} min={0} max={60} onChange={setK} format={(v) => (v * 5000).toLocaleString("en-US")} />
      <Stats items={[["Spent on the design", "$500M"], ["Saved on chips", money(n * 5000)], ["Result", `${net < 0 ? "−" : "+"}${money(Math.abs(net))}`]]} />
    </>
  );
}

const REUSE = { w: ["Weight", "one weight meets every token", 2048, "clay"], i: ["Input", "one input feeds every output", 4096, "blue"], o: ["Running sum", "one output collects every product", 4096, "ochre"] } as const;
export function ThreeReuses() {
  const [k, setK] = useState<keyof typeof REUSE>("w");
  const [name, say, n, tone] = REUSE[k], at = (r: number, c: number, g: 0 | 1 | 2) => (k === "w" ? [c === 2, r === 2 && c === 3, c === 3][g] : k === "i" ? [r === 1 && c === 2, r === 2, r === 1][g] : [r === 1, c === 3, r === 1 && c === 3][g]);
  const M = ["Inputs", "Weights", "Outputs"];
  return (
    <>
      <Choice value={k} onChange={setK} options={(["w", "i", "o"] as const).map((v) => ({ value: v, label: `${REUSE[v][0]} reuse` }))} />
      <Svg w={640} h={196} label={`${name}: ${say}`}>
        {M.map((m, g) => <g key={m}><Label x={95 + g * 220} y={18} size={13} tone="ink" bold>{m}</Label>
          {seq(25).map((i) => { const r = Math.floor(i / 5), c = i % 5, on = at(r, c, g as 0 | 1 | 2), one = ["i", "w", "o"][g] === k; return <rect key={i} x={20 + g * 220 + c * 30} y={28 + r * 30} width={27} height={27} rx={4} {...soft(one ? tone : "plum", on, one ? 0.95 : 0.35)} style={{ transition: "fill .3s" }} />; })}
          {g < 2 && <Label x={202 + g * 220} y={108} size={20} tone="ink">{g ? "=" : "×"}</Label>}</g>)}
        <Label x={320} y={192} size={12}>{say}</Label>
      </Svg>
      <Stats items={[["Pinned number", name], ["Used this many times (Llama 3 8B, 2,048 tokens)", n.toLocaleString("en-US")]]} />
    </>
  );
}

export function FeedingBill() {
  return <Bars log format={(v) => (v > 1e9 ? `${v / 1e9} billion` : `${v / 1e6} million`)} items={[{ label: "Fetches if every multiply goes to memory", value: 137e9, tone: "clay" }, { label: "Numbers the three matrices really hold", value: 50e6, tone: "teal" }]} />;
}

export function PriceList() {
  const [m, setM] = useState<"small" | "big">("small");
  const buf = m === "small" ? 5 : 25, R = [["Multiply-adds", 10, 1.5, "clay"], ["Buffer reads", 3.2, buf, "blue"], ["Memory reads", 0.1, 480, "teal"]] as const, total = R.reduce((a, r) => a + r[1] * r[2], 0);
  return (
    <>
      <Choice value={m} onChange={setM} options={[{ value: "small", label: "Small buffer" }, { value: "big", label: "Large buffer" }]} />
      <Svg w={660} h={196} label={`Counts times prices give ${total.toFixed(0)} microjoules`}>
        {["How often", "Price each", "Bill"].map((t, i) => <Label key={t} x={[196, 306, 396][i]} y={18} anchor={i === 2 ? "start" : "middle"} size={12}>{t}</Label>)}
        {R.map(([n, c, p, t], i) => <g key={n}><rect x={6} y={28 + i * 50} width={648} height={44} rx={8} fill={palette.sunken} /><Label x={18} y={55 + i * 50} anchor="start" size={13} tone="ink" bold>{n}</Label><Label x={196} y={55 + i * 50} size={13} tone="ink">{c} million</Label><Label x={254} y={55 + i * 50} size={14}>×</Label><Label x={306} y={55 + i * 50} size={13} tone="ink">{p} pJ</Label><Label x={366} y={55 + i * 50} size={14}>=</Label>
          <motion.rect initial={false} animate={{ width: c * p * 2 }} x={396} y={38 + i * 50} height={24} rx={3} {...soft(t, true, 0.65)} /><Label x={404 + c * p * 2} y={55 + i * 50} anchor="start" size={13} tone="ink">{(c * p).toFixed(0)} µJ</Label></g>)}
        <Label x={18} y={192} anchor="start" size={11}>Timeloop counts, Accelergy prices. Made-up counts, prices as in this chapter.</Label>
      </Svg>
      <Stats items={[["Total energy", `${total.toFixed(0)} µJ`]]} />
    </>
  );
}

const D = { A: [2, 5], B: [4, 3], C: [5, 6] } as const;
export function WorseOnBoth() {
  const [k, setK] = useState<keyof typeof D>("C");
  const X = (v: number) => 60 + v * 70, Y = (v: number) => 230 - v * 28, [x, y] = D[k], beat = (Object.keys(D) as (keyof typeof D)[]).filter((o) => D[o][0] <= x && D[o][1] <= y && o !== k);
  return (
    <>
      <Choice label="Design" value={k} onChange={setK} options={(["A", "B", "C"] as const).map((v) => ({ value: v, label: v }))} />
      <Svg w={600} h={270} label={`Design ${k}: ${x} ms and ${y} mJ`}>
        <rect x={X(0)} y={Y(y)} width={x * 70} height={y * 28} {...soft(beat.length ? "clay" : "sage", true, 0.18)} style={{ transition: "all .3s" }} />
        <line x1={X(0)} x2={X(7.4)} y1={Y(0)} y2={Y(0)} stroke={palette.line} /><line x1={X(0)} x2={X(0)} y1={Y(0)} y2={Y(7.6)} stroke={palette.line} />
        {(Object.keys(D) as (keyof typeof D)[]).map((o) => <g key={o}><circle cx={X(D[o][0])} cy={Y(D[o][1])} r={o === k ? 12 : 9} fill={o === "C" ? palette.clay : palette.sage} /><Label x={X(D[o][0]) + 18} y={Y(D[o][1]) + 5} anchor="start" size={13} tone="ink" bold>{o}: {D[o][0]} ms, {D[o][1]} mJ</Label></g>)}
        <Label x={X(3.7)} y={256} size={12}>slower →</Label><Label x={24} y={130} size={12}>more</Label><Label x={24} y={146} size={12}>energy</Label>
      </Svg>
      <p className="mt-3 text-[1rem] text-soft">{beat.length ? `The shaded box holds ${beat.join(" and ")}: faster and cheaper than C. Throw C away.` : `Nothing sits in the shaded box, so no design beats ${k} on both counts. Keep it.`}</p>
    </>
  );
}

export function ReticleWall() {
  const [w, setW] = useState<"one" | "two">("one"), s = 6.2, W = 26 * s, H = 33 * s;
  return (
    <>
      <Choice value={w} onChange={setW} options={[{ value: "one", label: "One die" }, { value: "two", label: "Two dies side by side" }]} />
      <Svg w={600} h={236} label="The largest printable rectangle and the die of an H100 inside it">
        {seq(w === "one" ? 1 : 2).map((i) => { const x = 60 + i * (W + 12); return <g key={i}><rect x={x} y={14} width={W} height={H} fill="none" stroke={palette.ink} strokeWidth={1.8} strokeDasharray="6 5" /><rect x={x + 2} y={14 + H * 0.05} width={W - 4} height={H * 0.95} rx={3} {...soft("clay", true, 0.5)} /><Label x={x + W / 2} y={120} size={13} tone="ink" bold>{w === "one" ? "H100: 814 mm²" : `die ${i + 1}`}</Label></g>; })}
        <Label x={w === "one" ? 250 : 420} y={60} anchor="start" size={13} tone="ink" bold>dashed line: 26 × 33 mm</Label>
        <Label x={w === "one" ? 250 : 420} y={82} anchor="start" size={12}>the most a machine</Label><Label x={w === "one" ? 250 : 420} y={98} anchor="start" size={12}>can print at once</Label>
      </Svg>
      <Stats items={[["Largest single die", "858 mm²"], [w === "one" ? "H100 uses" : "Two dies can offer", w === "one" ? "95% of it" : "up to 1,716 mm²"]]} />
    </>
  );
}

const ZOOM: [string, string, Tone][] = [["Cores on a die", "a network on the chip", "clay"], ["Dies in a package", "links across the interposer", "ochre"], ["GPUs in a server", "NVLink", "sage"], ["Racks in a datacenter", "optical cables", "blue"]];
export function SamePattern() {
  const [k, setK] = useState(0);
  return (
    <>
      <Svg w={640} h={236} label={`${ZOOM[k][0]} joined by ${ZOOM[k][1]}`}>
        {seq(4).map((i) => 3 - i).map((l) => { const w = 130 + l * 62, h = 62 + l * 50; return <rect key={l} x={190 - w / 2} y={118 - h / 2} width={w} height={h} rx={10} {...soft(ZOOM[l][2], true, l === k ? 0.55 : 0.13)} style={{ transition: "all .3s" }} />; })}
        {seq(9).map((i) => <rect key={i} x={151 + (i % 3) * 28} y={92 + Math.floor(i / 3) * 18} width={22} height={13} rx={2} {...soft("clay", true, 0.8)} />)}
        <Label x={400} y={88} anchor="start" size={16} tone="ink" bold>{ZOOM[k][0]}</Label><Label x={400} y={112} anchor="start" size={13}>joined by {ZOOM[k][1]}</Label>
      </Svg>
      <Choice value={k} onChange={setK} options={ZOOM.map((z, i) => ({ value: i, label: ["Chip", "Package", "Server", "Datacenter"][i] }))} />
    </>
  );
}

export function HowManyGpus() {
  const [m, setM] = useState(810), [g, setG] = useState(80);
  const n = Math.ceil(m / g), s = n > 24 ? 38 : 58;
  return (
    <>
      <Choice label="Model" value={m} onChange={setM} options={[{ value: 16, label: "8B" }, { value: 141, label: "70B" }, { value: 810, label: "405B" }, { value: 1342, label: "671B" }]} />
      <Choice label="GPU" value={g} onChange={setG} options={[{ value: 80, label: "H100: 80 GB" }, { value: 192, label: "B200: 192 GB" }, { value: 288, label: "Blackwell Ultra: 288 GB" }]} />
      <Svg w={620} h={150} label={`${m} gigabytes of weights need at least ${n} GPUs`}>
        {seq(n).map((i) => { const full = Math.min(1, m / g - i), c = Math.floor(600 / s), x = 10 + (i % c) * s, y = 14 + Math.floor(i / c) * (s + 4); return <g key={i}><rect x={x} y={y} width={s - 6} height={s - 4} rx={6} fill={palette.sunken} /><rect x={x} y={y + (s - 4) * (1 - full)} width={s - 6} height={(s - 4) * full} rx={6} {...soft("teal", true, 0.6)} /></g>; })}
      </Svg>
      <Stats items={[["Weights in BF16", `${m} GB`], ["GPUs needed at least", n], ["Room left for caches", `${n * g - m} GB`]]} />
    </>
  );
}

export function OneBigInstruction() {
  const [t, setT] = useState<"many" | "one">("many");
  const on = t === "one";
  return (
    <>
      <Choice value={t} onChange={setT} options={[{ value: "many", label: "One number at a time" }, { value: "one", label: "One mma instruction" }]} />
      <Svg w={620} h={196} label={on ? "One instruction covers the whole block" : "2,048 separate instructions"}>
        {seq(8).map((d) => <g key={d} transform={`translate(${60 + (7 - d) * 9} ${14 + d * 6})`}>{d === 7 || !on ? <rect width={256} height={128} fill={palette.card} /> : null}{on ? <rect width={256} height={128} rx={4} fill={palette.clay} fillOpacity={0.16 + d * 0.06} /> : seq(128).map((i) => <rect key={i} x={(i % 16) * 16} y={Math.floor(i / 16) * 16} width={14.5} height={14.5} rx={2} {...soft("clay", true, 0.25 + ((i * 5) % 7) * 0.05)} />)}</g>)}
        <Label x={410} y={70} anchor="start" size={26} tone="ink" bold>{on ? "1" : "2,048"}</Label><Label x={410} y={94} anchor="start" size={13}>instruction{on ? ", issued by one warp" : "s, one per multiply-add"}</Label><Label x={410} y={126} anchor="start" size={12}>16 × 16 × 8 block either way</Label>
      </Svg>
    </>
  );
}

export function PadToFit() {
  const [n, setN] = useState(700), [k, setK] = useState<"static" | "buckets" | "dynamic">("buckets");
  const b = k === "static" ? 4096 : k === "buckets" ? [256, 512, 1024, 2048, 4096].find((v) => v >= n)! : n, W = (v: number) => (v / 4096) * 580;
  return (
    <>
      <Choice value={k} onChange={setK} options={[{ value: "static", label: "One fixed size" }, { value: "buckets", label: "A few sizes" }, { value: "dynamic", label: "Any size" }]} />
      <Svg w={620} h={100} label={`A prompt of ${n} tokens runs in a shape of ${b}`}>
        <rect x={20} y={20} width={580} height={40} rx={4} fill={palette.sunken} /><rect x={20} y={20} width={W(b)} height={40} rx={4} {...soft("ochre", true, 0.35)} style={{ transition: "width .3s" }} /><rect x={20} y={20} width={W(n)} height={40} rx={4} {...soft("clay", true, 0.7)} />
        {k === "buckets" && [256, 512, 1024, 2048, 4096].map((v) => <line key={v} x1={20 + W(v)} x2={20 + W(v)} y1={14} y2={66} stroke={palette.ink} strokeWidth={1.4} />)}
        <Label x={20} y={86} anchor="start" size={12}>red: real tokens</Label><Label x={130} y={86} anchor="start" size={12}>pale: padding that is computed for nothing</Label>
      </Svg>
      <Slider label="Prompt length" value={n} min={20} max={4096} step={4} onChange={setN} format={(v) => v.toLocaleString("en-US")} />
      <Stats items={[["Wasted work", `${Math.round(100 - (n / b) * 100)}%`], ["Programs to compile", k === "static" ? 1 : k === "buckets" ? 5 : 1], ["The compiler knows", k === "dynamic" ? "less: no fixed size" : "every size exactly"]]} />
    </>
  );
}

export function PowerPlant() {
  const [e, setE] = useState(100);
  const it = e * 1.7, all = it * 1.2;
  return (
    <>
      <Svg w={640} h={168} label={`${e} thousand GPUs draw about ${all.toFixed(0)} megawatts`}>
        <Label x={20} y={22} anchor="start" size={13} tone="ink" bold>One large nuclear reactor: 1,000 MW</Label><rect x={20} y={32} width={600} height={30} rx={4} {...soft("sage", true, 0.4)} />
        <Label x={20} y={92} anchor="start" size={13} tone="ink" bold>This cluster: about {all.toFixed(0)} MW</Label><rect x={20} y={102} width={(it / 1000) * 600} height={30} rx={3} {...soft("clay", true, 0.75)} /><rect x={20 + (it / 1000) * 600} y={102} width={((all - it) / 1000) * 600} height={30} {...soft("blue", true, 0.6)} />
        <Label x={20} y={150} anchor="start" size={12}>red: computers, blue: cooling and power losses</Label>
      </Svg>
      <Slider label="GPUs" value={e} min={5} max={480} step={5} onChange={setE} format={(v) => `${v},000`} />
      <Stats items={[["Computers", `${it.toFixed(0)} MW`], ["Whole building", `${all.toFixed(0)} MW`], ["In one year", `${((all * 8760) / 1e6).toFixed(2)} TWh`]]} />
    </>
  );
}

export function SwapTheBroken() {
  return <Stepper steps={[{ title: "Running", text: "Eight machines work together. One healthy spare waits." }, { title: "Detect", text: "Machine 5 stops answering, so everyone stands still. A watchdog notices." }, { title: "Evict", text: "The scheduler marks machine 5 as broken and removes it." }, { title: "Replace", text: "The spare takes its place within minutes. The repair can wait." }, { title: "Restart", text: "All machines load the last saved copy and go on from there." }]} render={(s) => (
    <Svg w={620} h={176} label="A broken machine is replaced by a spare">
      {seq(8).map((i) => { const bad = i === 4, x = 14 + (i % 4) * 104, y = 14 + Math.floor(i / 4) * 78, run = s === 0 || s === 4; return <g key={i}><rect x={x} y={y} width={96} height={68} rx={8} {...(bad && (s === 1 || s === 2) ? soft("clay", s === 1, 0.7) : soft(bad && s > 2 ? "blue" : "sage", true, run ? 0.6 : 0.2))} style={{ transition: "all .4s" }} /><Label x={x + 48} y={y + 31} size={13} tone="ink" bold>{bad && s === 2 ? "empty" : bad && s > 2 ? "spare" : `machine ${i + 1}`}</Label><Label x={x + 48} y={y + 50} size={11} tone="ink">{bad && s === 1 ? "broken" : bad && s === 2 ? "" : run ? "working" : "waiting"}</Label></g>; })}
      <rect x={470} y={14} width={136} height={68} rx={8} {...soft("blue", s < 3, 0.45)} /><Label x={538} y={45} size={13} tone="ink" bold>{s < 3 ? "spare" : ""}</Label><Label x={538} y={64} size={11} tone="ink">{s < 3 ? "idle on purpose" : "now in use"}</Label>
      <rect x={470} y={92} width={136} height={68} rx={8} {...soft("ochre", true, s === 4 ? 0.7 : 0.25)} /><Label x={538} y={123} size={13} tone="ink" bold>saved copy</Label><Label x={538} y={142} size={11} tone="ink">{s === 4 ? "being loaded" : "checkpoint"}</Label>
    </Svg>
  )} />;
}

export function TwoCircles() {
  return (
    <Svg w={660} h={280} label="An inner circle of fast links inside the rack and an outer circle of slower links between racks">
      <circle cx={210} cy={140} r={132} {...soft("blue", true, 0.16)} /><circle cx={210} cy={140} r={74} {...soft("clay", true, 0.28)} />
      {seq(12).map((i) => { const a = (i / 12) * 2 * Math.PI, x = 210 + 50 * Math.cos(a), y = 140 + 50 * Math.sin(a); return <g key={i}><line x1={210} y1={140} x2={x} y2={y} stroke={palette.clay} strokeWidth={2} strokeOpacity={0.6} /><rect x={x - 8} y={y - 8} width={16} height={16} rx={3} fill={palette.clay} /></g>; })}
      <circle cx={210} cy={140} r={10} fill={palette.plum} />
      {seq(8).map((i) => { const a = ((i + 0.5) / 8) * 2 * Math.PI, x = 210 + 104 * Math.cos(a), y = 140 + 104 * Math.sin(a); return <rect key={i} x={x - 13} y={y - 13} width={26} height={26} rx={5} {...soft("blue", true, 0.55)} />; })}
      <Label x={380} y={72} anchor="start" size={15} tone="clay" bold>Inside the rack</Label><Label x={380} y={92} anchor="start" size={12} tone="ink">about 900 GB/s each way, one hop</Label><Label x={380} y={110} anchor="start" size={12}>for chatty work: tensor and expert splits</Label>
      <Label x={380} y={172} anchor="start" size={15} tone="blue" bold>Between racks</Label><Label x={380} y={192} anchor="start" size={12} tone="ink">about 50 to 100 GB/s per GPU</Label><Label x={380} y={210} anchor="start" size={12}>for patient work: data and pipeline splits</Label>
    </Svg>
  );
}

export function SpareTrays() {
  const [use, setUse] = useState<64 | 72>(72), [bad, setBad] = useState(false);
  return (
    <>
      <Choice value={use} onChange={setUse} options={[{ value: 72, label: "Use all 72 GPUs" }, { value: 64, label: "Use 64, keep 8 spare" }]} />
      <Choice value={String(bad)} onChange={(v) => setBad(v === "true")} options={[{ value: "false", label: "All healthy" }, { value: "true", label: "Break one tray" }]} />
      <Svg w={640} h={150} label="18 trays of four GPUs">
        {seq(18).map((t) => { const x = 14 + (t % 9) * 68, y = 14 + Math.floor(t / 9) * 62, dead = bad && t === 5, spare = use === 64 && t >= 16, back = bad && t === 16 && spare, stop = bad && use === 72; return <g key={t}><rect x={x} y={y} width={62} height={52} rx={7} fill={palette.sunken} />{seq(4).map((k) => <rect key={k} x={x + 8 + (k % 2) * 24} y={y + 7 + Math.floor(k / 2) * 20} width={21} height={17} rx={3} {...(dead ? { fill: palette.ink, fillOpacity: 0.65 } : soft(back ? "clay" : spare ? "blue" : "clay", true, stop ? 0.2 : spare && !back ? 0.45 : 0.7))} style={{ transition: "all .4s" }} />)}</g>; })}
      </Svg>
      <p className="mt-2 text-[1rem] text-soft">{!bad ? (use === 72 ? "All 18 trays work. Nothing is held back." : "16 trays work. Two (blue) wait in case something breaks.") : use === 72 ? "One tray is gone, and the whole job has to stop." : "A spare tray steps in, so the job can restart on 64 GPUs right away."}</p>
    </>
  );
}

export function OneStopsAll() {
  const [s, setS] = useState(0);
  const f = 9, seen = (i: number) => { const r = Math.floor(i / 8), c = i % 8, fr = Math.floor(f / 8); if (i === f) return "bad"; if (s >= 1 && r === fr && Math.floor(c / 4) === 0) return "tp"; if (s >= 2 && r === fr) return "pipe"; if (s >= 3) return "dp"; return ""; };
  return (
    <>
      <Svg w={620} h={208} label={`${seq(32).filter((i) => seen(i)).length} of 32 GPUs are stopped`}>
        {seq(32).map((i) => { const k = seen(i), x = 100 + (i % 8) * 56 + (i % 8 > 3 ? 18 : 0), y = 14 + Math.floor(i / 8) * 42; return <rect key={i} x={x} y={y} width={50} height={34} rx={6} fill={k === "bad" ? palette.ink : k ? palette.clay : palette.sage} fillOpacity={k === "bad" ? 0.8 : k === "tp" ? 0.8 : k === "pipe" ? 0.55 : k === "dp" ? 0.3 : 0.5} style={{ transition: "all .4s" }} />; })}
        {seq(4).map((r) => <Label key={r} x={90} y={36 + r * 42} anchor="end" size={12}>copy {r + 1}</Label>)}<Label x={209} y={192} size={12}>first half of the layers</Label><Label x={451} y={192} size={12}>second half</Label>
      </Svg>
      <Slider label="How far it spreads" value={s} min={0} max={3} onChange={setS} format={(v) => ["one GPU", "its group", "its copy", "everyone"][v]} />
      <p className="mt-3 text-[1rem] text-soft">{["One GPU breaks.", "The three GPUs that share its layers wait for its part of the sum.", "The second half of the layers gets nothing to work on.", "The other copies wait at the next shared update. All 32 GPUs stand still."][s]}</p>
    </>
  );
}

export function LaserOutside() {
  const [k, setK] = useState<"plug" | "cpo">("cpo");
  const c = k === "cpo";
  return (
    <>
      <Choice value={k} onChange={setK} options={[{ value: "plug", label: "Pluggable module" }, { value: "cpo", label: "Optics beside the chip" }]} />
      <Svg w={660} h={196} label={c ? "Optics sit next to the switch chip and the laser stays outside" : "Optics and laser sit in a module at the edge"}>
        <rect x={10} y={14} width={420} height={150} rx={10} fill={palette.sunken} /><Label x={24} y={34} anchor="start" size={12}>inside the switch box (hot)</Label>
        <Box x={50} y={58} w={120} h={76} label="Switch chip" tone="plum" fill />
        <motion.g initial={false} animate={{ x: c ? 0 : 230 }}><Box x={180} y={66} w={92} h={60} label="Optics" tone="blue" fill /></motion.g>
        <motion.line initial={false} animate={{ x1: c ? 172 : 172, x2: c ? 179 : 407 }} y1={96} y2={96} stroke={palette.ochre} strokeWidth={5} /><Label x={c ? 176 : 290} y={c ? 152 : 84} size={12} tone="ink">{c ? "very short copper" : "long copper"}</Label>
        <motion.g initial={false} animate={{ x: c ? 0 : -66, y: c ? 0 : 0 }}><Box x={c ? 540 : 572} y={66} w={96} h={60} label="Laser" sub={c ? "easy to swap" : "same module"} tone="clay" fill /></motion.g>
        {c && <><line x1={538} x2={274} y1={86} y2={86} stroke={palette.clay} strokeWidth={3} /><Label x={480} y={78} size={12} tone="ink">light in</Label><line x1={274} x2={536} y1={112} y2={112} stroke={palette.blue} strokeWidth={3} /><Label x={480} y={130} size={12} tone="ink">data out</Label></>}
      </Svg>
      <Stats items={[["Copper between chip and optics", c ? "very short" : "long"], ["If the laser dies", c ? "swap the outside laser" : "swap the module"], ["If the optics die", c ? "the whole switch is affected" : "swap the module"]]} />
    </>
  );
}

const ROAD: [string, string, Tone][] = [["One neuron", "multiply, add, pass it on", "clay"], ["A Transformer", "one word at a time", "ochre"], ["CPU and GPU", "keep the next numbers close", "sage"], ["A cheaper model", "fewer bits, weights and steps", "teal"], ["Many people", "share one GPU, then many", "blue"], ["Chips built for AI", "reuse instead of fetching", "plum"], ["The datacenter", "power, cooling and cables", "clay"], ["What comes next", "charge, spikes and light", "ochre"]];
export function TheRoad() {
  const [k, setK] = useState(7);
  const P = ROAD.map((_, i) => [50 + i * 82, 150 - i * 13 - Math.sin(i * 1.3) * 16] as const);
  return (
    <>
      <Svg w={680} h={206} label={`Stop ${k + 1}: ${ROAD[k][0]}, ${ROAD[k][1]}`}>
        <polyline points={P.map((p) => p.join(",")).join(" ")} fill="none" stroke={palette.line} strokeWidth={3} strokeDasharray="2 8" strokeLinecap="round" /><polyline points={P.slice(0, k + 1).map((p) => p.join(",")).join(" ")} fill="none" stroke={palette.ink} strokeWidth={3} strokeLinecap="round" />
        {P.map(([x, y], i) => <g key={i} onClick={() => setK(i)} className="cursor-pointer"><circle cx={x} cy={y} r={i === k ? 21 : 16} fill={palette.card} /><circle cx={x} cy={y} r={i === k ? 21 : 16} {...soft(ROAD[i][2], i <= k, 0.7)} /><Label x={x} y={y + 5} size={13} tone="ink" bold>{"ABCDEFGH"[i]}</Label></g>)}
        <Label x={340} y={196} size={14} tone="ink" bold>{ROAD[k][0]}: {ROAD[k][1]}</Label>
      </Svg>
      <Slider label="Part of the course" value={k} min={0} max={7} onChange={setK} format={(v) => "ABCDEFGH"[v]} />
    </>
  );
}
