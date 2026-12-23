"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Svg, Box, Label, Packet, usePlay, palette, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars, Slider, Code, DataTable, Term,
} from "@/components/kit";
import { Picture3D } from "@/components/kit/picture3d";

/* ----------------------------------------------------------------------------
 * 1. The bandwidth ladder: inside a GPU, between GPUs, between servers.
 *    Per-direction peak numbers from vendor datasheets.
 * ------------------------------------------------------------------------- */
const LADDER: { label: string; gbs: number; tone: Tone; note: string }[] = [
  { label: "HBM3 inside one H100 (memory → its own cores)", gbs: 3350, tone: "blue", note: "what one GPU reads from its own memory" },
  { label: "NVLink 5, one B200 GPU to the rest of its domain", gbs: 900, tone: "clay", note: "18 links; 1.8 TB/s counting both directions" },
  { label: "NVLink 4, one H100 GPU to the rest of its node", gbs: 450, tone: "clay", note: "18 links; 900 GB/s counting both directions" },
  { label: "Infinity Fabric, one MI300X pair", gbs: 64, tone: "plum", note: "one of seven direct links; 128 GB/s counting both directions" },
  { label: "PCIe Gen5 x16 (the standard GPU slot)", gbs: 64, tone: "ochre", note: "about 128 GB/s counting both directions" },
  { label: "InfiniBand NDR, one 400 Gb/s network card", gbs: 50, tone: "ochre", note: "between servers; usually one card per GPU" },
  { label: "100 Gb Ethernet", gbs: 12.5, tone: "ochre", note: "an ordinary datacenter network port" },
];

function Ladder() {
  const [mode, setMode] = useState<"bw" | "time">("bw");
  return (
    <div>
      <Choice value={mode} onChange={setMode} options={[{ value: "bw", label: "Bandwidth (GB/s, each way)" }, { value: "time", label: "Time to move 1 GB" }]} />
      <div className="mt-4">
        <Bars key={mode} log
          items={LADDER.map((l) => ({ label: l.label, value: mode === "bw" ? l.gbs : 1000 / l.gbs, tone: l.tone, note: l.note }))}
          format={(v) => mode === "bw" ? `${v >= 100 ? v.toFixed(0) : v.toFixed(1)} GB/s` : `${v.toFixed(v < 10 ? 2 : 0)} ms`} />
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. PCIe tree vs NVLink: the path one message takes from GPU 0 to GPU 2.
 * ------------------------------------------------------------------------- */
function PathDemo() {
  const [link, setLink] = useState<"pcie" | "nvlink">("pcie");
  const [n, btn] = usePlay();
  const pcie = link === "pcie";
  const gx = [60, 180, 400, 520];
  const gpuY = 170;
  const pPath: [number, number][] = [[105, gpuY], [170, 134], [170, 100], [320, 62], [470, 100], [470, 134], [445, gpuY]];
  const nPath: [number, number][] = [[105, gpuY + 40], [105, 246], [445, 246], [445, gpuY + 40]];
  const bw = pcie ? 64 : 450;
  return (
    <div>
      <Choice value={link} onChange={setLink} options={[{ value: "pcie", label: "Over PCIe" }, { value: "nvlink", label: "Over NVLink + NVSwitch" }]} />
      <Svg w={640} h={286} label="Four GPUs in one server. Over PCIe a message from GPU 0 to GPU 2 climbs through a PCIe switch and the CPU; over NVLink it goes through the NVSwitch directly">
        {/* PCIe tree */}
        <motion.g animate={{ opacity: pcie ? 1 : 0.25 }}>
          <line x1={170} y1={100} x2={300} y2={60} stroke={palette.ochre} strokeWidth={2} />
          <line x1={470} y1={100} x2={340} y2={60} stroke={palette.ochre} strokeWidth={2} />
          {gx.map((x, i) => <line key={i} x1={x + 45} y1={gpuY} x2={i < 2 ? 170 : 470} y2={136} stroke={palette.ochre} strokeWidth={2} />)}
          <Box x={255} y={20} w={130} h={42} label="CPU" sub="root complex" tone="plum" fill />
          <Box x={110} y={100} w={120} h={36} label="PCIe switch" tone="ochre" fill />
          <Box x={410} y={100} w={120} h={36} label="PCIe switch" tone="ochre" fill />
          <Label x={560} y={60} size={11} anchor="middle">NICs and SSDs</Label>
          <Label x={560} y={75} size={11} anchor="middle">share this tree too</Label>
        </motion.g>
        {/* NVLink */}
        <motion.g animate={{ opacity: pcie ? 0.25 : 1 }}>
          {gx.map((x, i) => <line key={i} x1={x + 45} y1={gpuY + 40} x2={x + 45} y2={236} stroke={palette.clay} strokeWidth={4} strokeOpacity={0.7} />)}
          <rect x={40} y={236} width={560} height={22} rx={8} fill={palette.clay} fillOpacity={0.18} stroke={palette.clay} strokeWidth={1.5} />
          <Label x={320} y={251} size={12} bold tone="ink">NVSwitch fabric</Label>
        </motion.g>
        {gx.map((x, i) => <Box key={i} x={x} y={gpuY} w={90} h={40} label={`GPU ${i}`} tone="blue" fill active={i === 0 || i === 2 ? true : false} />)}
        {[0, 1, 2, 3, 4].map((k) => (
          <Packet key={`${link}-${n}-${k}`} points={pcie ? pPath : nPath} play={n > 0} delay={k * (pcie ? 0.5 : 0.12)} duration={pcie ? 2.2 : 0.9} tone="clay" r={5} />
        ))}
        <Label x={320} y={281} size={11}>{pcie ? "4 hops, through a tree shared with every other device" : "2 hops, on links that only GPUs use"}</Label>
      </Svg>
      <div className="mt-2 flex items-center gap-3">{btn}<span className="font-sans text-xs text-muted">Sends a 1 GB tensor from GPU 0 to GPU 2. Animation speed is only roughly to scale.</span></div>
      <Stats items={[["Bandwidth, each way", `${bw} GB/s`], ["Time for 1 GB", `${(1000 / bw).toFixed(1)} ms`], ["Who else uses the path", pcie ? "NICs, disks, CPU" : "only GPUs"]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Inside an 8-GPU node: switched fabric vs direct mesh.
 * ------------------------------------------------------------------------- */
function NodeFabric() {
  const [fab, setFab] = useState<"switch" | "mesh">("switch");
  const [pat, setPat] = useState<"pair" | "all">("pair");
  const sw = fab === "switch";
  const pair = pat === "pair";
  const flow = sw ? (pair ? 450 : 450 / 7) : 64;
  const gpuTotal = sw ? 450 : (pair ? 64 : 448);
  // mesh geometry
  const mx = (i: number) => +(320 + 230 * Math.cos((i / 8) * 2 * Math.PI - Math.PI / 2)).toFixed(1);
  const my = (i: number) => +(130 + 95 * Math.sin((i / 8) * 2 * Math.PI - Math.PI / 2)).toFixed(1);
  const pairs: [number, number][] = [];
  for (let a = 0; a < 8; a++) for (let b = a + 1; b < 8; b++) pairs.push([a, b]);
  return (
    <div>
      <div className="space-y-2">
        <Choice label="Fabric" value={fab} onChange={setFab} options={[{ value: "switch", label: "NVSwitch (HGX H100)" }, { value: "mesh", label: "Direct mesh (MI300X platform)" }]} />
        <Choice label="Traffic" value={pat} onChange={setPat} options={[{ value: "pair", label: "Only GPU 0 → GPU 1" }, { value: "all", label: "Everyone → everyone" }]} />
      </div>
      {sw ? (
        <Svg w={640} h={240} label="Eight GPUs, each wired to all four NVSwitch chips">
          {Array.from({ length: 8 }).flatMap((_, g) => [0, 1, 2, 3].map((s) => {
            const on = pair ? g <= 1 : true;
            return <motion.line key={`${g}-${s}`} x1={52 + g * 78} y1={74} x2={100 + s * 147} y2={168} stroke={on ? palette.clay : palette.line}
              initial={false} animate={{ strokeOpacity: on ? 0.75 : 0.35, strokeWidth: on ? 2.4 : 1.2 }} />;
          }))}
          {Array.from({ length: 8 }).map((_, g) => <Box key={g} x={22 + g * 78} y={34} w={60} h={40} label={`GPU ${g}`} size={12} tone="blue" fill active={pair ? g <= 1 : true} />)}
          {[0, 1, 2, 3].map((s) => <Box key={s} x={45 + s * 147} y={168} w={110} h={36} label={`NVSwitch ${s + 1}`} size={12} tone="clay" fill />)}
          <Label x={320} y={20} size={11}>each GPU spreads its 18 NVLink links over all four switches</Label>
          <Label x={320} y={228} size={11}>{pair ? "GPU 0 can push all 18 links’ worth of data at GPU 1" : "each GPU’s 450 GB/s is shared by 7 conversations"}</Label>
        </Svg>
      ) : (
        <Svg w={640} h={260} label="Eight GPUs in a ring layout with a direct link between every pair">
          {pairs.map(([a, b]) => {
            const on = pair ? a === 0 && b === 1 : true;
            return <motion.line key={`${a}-${b}`} x1={mx(a)} y1={my(a)} x2={mx(b)} y2={my(b)} stroke={on ? palette.plum : palette.line}
              initial={false} animate={{ strokeOpacity: on ? 0.75 : 0.35, strokeWidth: on ? 2.4 : 1.2 }} />;
          })}
          {Array.from({ length: 8 }).map((_, g) => <Box key={g} x={mx(g) - 30} y={my(g) - 16} w={60} h={32} label={`GPU ${g}`} size={12} tone="blue" fill active={pair ? g <= 1 : true} />)}
          <Label x={320} y={252} size={11}>{pair ? "GPU 0 → GPU 1 can use only the one link between them" : "every link busy: the mesh shines for all-to-all traffic"}</Label>
        </Svg>
      )}
      <Stats items={[["Bandwidth of this one flow", `${flow.toFixed(0)} GB/s`], ["GPU 0 sending in total", `${gpuTotal} GB/s`], ["Links GPU 0 uses", sw ? "18 of 18" : pair ? "1 of 7" : "7 of 7"]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Scale-up domain: how many GPUs can you use before you fall off NVLink?
 * ------------------------------------------------------------------------- */
const SYSTEMS = {
  hgx: { name: "HGX H100 servers", domain: 8, nv: 450 },
  nvl72: { name: "GB200 NVL72 racks", domain: 72, nv: 900 },
};
function Domain() {
  const [sys, setSys] = useState<"hgx" | "nvl72">("hgx");
  const [need, setNeed] = useState(16);
  const s = SYSTEMS[sys];
  const cols = 24, cell = 24;
  const domains = Math.ceil(need / s.domain);
  const inside = need <= s.domain;
  const slow = inside ? s.nv : 50;
  const groupRects = Array.from({ length: 144 / s.domain }).map((_, d) => {
    const start = d * s.domain;
    const r0 = Math.floor(start / cols), c0 = start % cols;
    const len = s.domain;
    // domains are 8 wide (same row) or 72 = 3 full rows
    return len <= cols ? { x: 22 + c0 * cell, y: 30 + r0 * cell, w: len * cell - 4, h: cell } : { x: 22, y: 30 + r0 * cell, w: cols * cell - 4, h: (len / cols) * cell };
  });
  return (
    <div>
      <Choice value={sys} onChange={setSys} options={[{ value: "hgx", label: "8-GPU HGX H100 servers" }, { value: "nvl72", label: "GB200 NVL72 racks" }]} />
      <Svg w={640} h={200} label="144 GPUs drawn as dots and grouped into NVLink domains; the GPUs a model needs are highlighted">
        {groupRects.map((r, i) => <rect key={`${sys}-${i}`} x={r.x - 3} y={r.y - 3} width={r.w + 2} height={r.h - 2} rx={8} fill="none" stroke={palette.plum} strokeWidth={1.4} strokeDasharray="4 3" />)}
        {Array.from({ length: 144 }).map((_, i) => {
          const used = i < need;
          return <motion.rect key={i} x={22 + (i % cols) * cell} y={30 + Math.floor(i / cols) * cell} width={cell - 8} height={cell - 8} rx={4}
            initial={false} animate={{ fill: used ? palette.clay : palette.sunken, fillOpacity: used ? 0.7 : 1 }} stroke={palette.line} strokeWidth={0.8} />;
        })}
        <Label x={320} y={18} size={11}>dashed boxes = one NVLink domain ({s.domain} GPUs); outside a box, traffic goes over InfiniBand</Label>
        <Label x={320} y={194} size={11}>{inside ? "every GPU in the group talks over NVLink" : `the group spans ${domains} domains, so some traffic must cross the network`}</Label>
      </Svg>
      <div className="mt-3"><Slider label="GPUs the model needs" value={need} min={1} max={144} onChange={setNeed} /></div>
      <Stats items={[["NVLink domains used", `${domains}`], ["Slowest link per GPU, each way", `${slow} GB/s`], ["Versus NVLink", inside ? "same" : `${(s.nv / 50).toFixed(0)}× slower`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Three ways to share one GPU. Latency numbers are illustrative.
 * ------------------------------------------------------------------------- */
type Share = "time" | "mps" | "mig";
const TENANT: Tone[] = ["blue", "sage", "plum"];
function Sharing() {
  const [mode, setMode] = useState<Share>("time");
  const [burst, setBurst] = useState(false);
  // 28 SMs (7 slices × 4) drawn as squares; memory as 8 slices.
  const smOwner = (i: number, t: number): number => {
    const slice = Math.floor(i / 4);
    if (mode === "mig") return slice < 2 ? 0 : slice < 4 ? 1 : slice < 6 ? 2 : -1;
    if (mode === "time") return t % 3;
    // MPS: kernels from all tenants mixed; B grabs more under burst
    const k = (i * 7 + 3) % 28;
    if (burst) return k < 5 ? 0 : k < 24 ? 1 : 2;
    return k < 10 ? 0 : k < 19 ? 1 : 2;
  };
  const [t, setT] = useState(0);
  const lat = { time: burst ? 3.0 : 2.2, mps: burst ? 2.1 : 1.2, mig: 1.6 }[mode];
  const timeline = mode === "time" ? (burst ? [0, 1, 1, 1, 2, 0, 1, 1, 1, 2] : [0, 1, 2, 0, 1, 2, 0, 1, 2, 0]) : null;
  return (
    <div>
      <Choice value={mode} onChange={(v) => { setMode(v); setT(0); }} options={[{ value: "time", label: "Time-slicing" }, { value: "mps", label: "MPS (shared)" }, { value: "mig", label: "MIG (partitioned)" }]} />
      <Svg w={640} h={230} label="One GPU shared by three tenants A, B and C, showing which compute units and memory each uses">
        <rect x={20} y={20} width={380} height={150} rx={12} fill={palette.sunken} stroke={palette.line} />
        <Label x={210} y={38} size={11}>compute (SMs)</Label>
        {Array.from({ length: 28 }).map((_, i) => {
          const o = smOwner(i, t);
          return <motion.rect key={i} x={34 + (i % 14) * 26} y={48 + Math.floor(i / 14) * 26} width={22} height={22} rx={4}
            initial={false} animate={{ fill: o < 0 ? palette.card : palette[TENANT[o]], fillOpacity: o < 0 ? 1 : 0.55 }} stroke={palette.line} strokeWidth={0.8} />;
        })}
        <Label x={210} y={120} size={11}>memory and bandwidth</Label>
        {Array.from({ length: 8 }).map((_, m) => {
          const o = mode === "mig" ? (m < 2 ? 0 : m < 4 ? 1 : m < 6 ? 2 : -1) : -2;
          return <rect key={m} x={34 + m * 45.5} y={128} width={42} height={30} rx={4}
            fill={o === -2 ? palette.ochre : o < 0 ? palette.card : palette[TENANT[o]]} fillOpacity={o === -2 ? 0.25 : o < 0 ? 1 : 0.55} stroke={palette.line} strokeWidth={0.8} />;
        })}
        {mode === "mig" && [2, 4, 6].map((s) => <line key={s} x1={34 + s * 52 - 3} y1={44} x2={34 + s * 52 - 3} y2={100} stroke={palette.ink} strokeWidth={2} />)}
        {mode === "mig" && [2, 4, 6].map((s) => <line key={"m" + s} x1={34 + s * 45.5 - 2} y1={126} x2={34 + s * 45.5 - 2} y2={160} stroke={palette.ink} strokeWidth={2} />)}
        {/* legend + timeline */}
        {["A", "B", "C"].map((n, i) => (
          <g key={n}>
            <rect x={430} y={24 + i * 24} width={14} height={14} rx={3} fill={palette[TENANT[i]]} fillOpacity={0.55} />
            <Label x={452} y={36 + i * 24} anchor="start" size={12} tone="ink">tenant {n}{n === "B" && burst ? " (burst!)" : ""}</Label>
          </g>
        ))}
        {timeline && (
          <g>
            <Label x={430} y={110} anchor="start" size={11}>who owns the whole GPU, turn by turn</Label>
            {timeline.map((o, k) => (
              <rect key={k} x={430 + k * 20} y={118} width={18} height={20} rx={3} fill={palette[TENANT[o]]} fillOpacity={k === t ? 0.9 : 0.4}
                stroke={k === t ? palette.ink : "none"} onClick={() => setT(k)} style={{ cursor: "pointer" }} />
            ))}
          </g>
        )}
        {mode === "mps" && <Label x={430} y={120} anchor="start" size={11}>kernels from A, B, C run side by side;</Label>}
        {mode === "mps" && <Label x={430} y={136} anchor="start" size={11}>memory and bandwidth are shared</Label>}
        {mode === "mig" && <Label x={430} y={120} anchor="start" size={11}>hard walls: own SMs, own L2,</Label>}
        {mode === "mig" && <Label x={430} y={136} anchor="start" size={11}>own memory slices and bandwidth</Label>}
        <Label x={510} y={178} size={11}>tenant A’s latency (illustrative)</Label>
        <rect x={430} y={186} width={180} height={14} rx={4} fill={palette.sunken} />
        <motion.rect x={430} y={186} height={14} rx={4} fill={palette.blue} fillOpacity={0.7} initial={false} animate={{ width: (lat / 3.2) * 180 }} />
        <Label x={210} y={194} size={11}>{mode === "time" ? "one tenant at a time; the others wait for their turn" : mode === "mps" ? "everyone at once, but they compete for the same memory" : "unused slice (dashed) stays idle; nobody can borrow it"}</Label>
      </Svg>
      <div className="mt-2 flex items-center gap-3 font-sans text-sm">
        <button onClick={() => setBurst(!burst)} className="min-h-9 cursor-pointer rounded-full bg-sunken px-4 py-1.5 font-sans text-[0.92rem] font-medium text-ink transition hover:bg-hover">{burst ? "Calm tenant B down" : "Give tenant B a traffic burst"}</button>
        <span className="text-xs text-muted">A’s latency: {burst && mode !== "mig" ? "gets worse" : mode === "mig" && burst ? "unchanged" : "normal"}</span>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. MIG layouts on an H100 80 GB (profiles from NVIDIA's MIG user guide).
 * ------------------------------------------------------------------------- */
type Inst = { name: string; g: number; m: number };
const LAYOUTS: { id: string; label: string; inst: Inst[] }[] = [
  { id: "7x1", label: "7 × 1g.10gb", inst: Array.from({ length: 7 }, () => ({ name: "1g.10gb", g: 1, m: 1 })) },
  { id: "2221", label: "3 × 2g.20gb + 1g.10gb", inst: [{ name: "2g.20gb", g: 2, m: 2 }, { name: "2g.20gb", g: 2, m: 2 }, { name: "2g.20gb", g: 2, m: 2 }, { name: "1g.10gb", g: 1, m: 1 }] },
  { id: "4x1g20", label: "4 × 1g.20gb", inst: Array.from({ length: 4 }, () => ({ name: "1g.20gb", g: 1, m: 2 })) },
  { id: "33", label: "2 × 3g.40gb", inst: [{ name: "3g.40gb", g: 3, m: 4 }, { name: "3g.40gb", g: 3, m: 4 }] },
  { id: "43", label: "4g.40gb + 3g.40gb", inst: [{ name: "4g.40gb", g: 4, m: 4 }, { name: "3g.40gb", g: 3, m: 4 }] },
  { id: "7", label: "7g.80gb (whole GPU)", inst: [{ name: "7g.80gb", g: 7, m: 8 }] },
];
const ITONES: Tone[] = ["clay", "blue", "sage", "plum", "ochre", "teal", "clay"];
function MigLayout() {
  const [id, setId] = useState("33");
  const L = LAYOUTS.find((l) => l.id === id)!;
  let gc = 0, mc = 0;
  const placed = L.inst.map((s, k) => { const r = { ...s, k, g0: gc, m0: mc }; gc += s.g; mc += s.m; return r; });
  const gUsed = gc, mUsed = mc;
  const cw = 76, mw = 66.5;
  return (
    <div>
      <div className="flex flex-wrap gap-2 font-sans">
        {LAYOUTS.map((l) => (
          <button key={l.id} onClick={() => setId(l.id)} className={`rounded-full border px-3 py-1 font-mono text-xs transition ${l.id === id ? "border-clay bg-clay/10 text-ink" : "border-line2 text-soft hover:bg-hover"}`}>{l.label}</button>
        ))}
      </div>
      <Svg w={640} h={214} label="An H100 split into MIG instances: seven compute slices on top, eight memory slices below, coloured by instance">
        <Label x={20} y={30} anchor="start" size={11} bold>7 compute slices</Label>
        {Array.from({ length: 7 }).map((_, s) => <rect key={s} x={90 + s * cw} y={40} width={cw - 6} height={50} rx={6} fill={palette.card} stroke={palette.line} strokeDasharray="4 3" />)}
        <Label x={20} y={118} anchor="start" size={11} bold>8 memory slices</Label>
        {Array.from({ length: 8 }).map((_, s) => <rect key={s} x={90 + s * mw} y={128} width={mw - 6} height={40} rx={6} fill={palette.card} stroke={palette.line} strokeDasharray="4 3" />)}
        {placed.map((p) => (
          <g key={`${id}-${p.k}`}>
            <motion.rect initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: p.k * 0.06 }}
              x={90 + p.g0 * cw} y={40} width={p.g * cw - 6} height={50} rx={6} fill={palette[ITONES[p.k]]} fillOpacity={0.4} stroke={palette[ITONES[p.k]]} strokeWidth={1.5} />
            <motion.rect initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: p.k * 0.06 }}
              x={90 + p.m0 * mw} y={128} width={p.m * mw - 6} height={40} rx={6} fill={palette[ITONES[p.k]]} fillOpacity={0.4} stroke={palette[ITONES[p.k]]} strokeWidth={1.5} />
            <Label x={90 + p.g0 * cw + (p.g * cw - 6) / 2} y={70} size={p.g === 1 ? 11 : 12} bold tone="ink">{p.g === 1 && L.inst.length > 4 ? `#${p.k + 1}` : p.name}</Label>
            <Label x={90 + p.m0 * mw + (p.m * mw - 6) / 2} y={153} size={11} tone="ink">{`${p.m * 10} GB`}</Label>
          </g>
        ))}
        <Label x={320} y={198} size={11}>dashed = slices no instance owns; they sit idle</Label>
      </Svg>
      <Stats items={[["Instances", `${L.inst.length}`], ["Compute slices used", `${gUsed} of 7`], ["Memory slices used", `${mUsed} of 8`], ["Bandwidth per memory slice", "≈ 0.42 TB/s"]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 7. Does MIG raise throughput? Small model, memory-bound decode.
 * ------------------------------------------------------------------------- */
const FIT = [
  { name: "1g.10gb", mem: 10, slices: 1, max: 7 },
  { name: "1g.20gb", mem: 20, slices: 2, max: 4 },
  { name: "3g.40gb", mem: 40, slices: 4, max: 2 },
  { name: "7g.80gb", mem: 80, slices: 8, max: 1 },
];
function MigFit() {
  const [w, setW] = useState(4.5);
  const [kv, setKv] = useState(2);
  const need = w + kv;
  const p = FIT.find((f) => f.mem >= need);
  const bwSlice = 3.35 / 8; // TB/s
  const perInst = p ? (bwSlice * p.slices * 1000) / w : 0; // tokens/s at batch 1 = bandwidth / weight bytes
  const migTotal = p ? perInst * p.max : 0;
  const fullBatched = p ? (3.35 * 1000) / w * p.max : 0; // one copy, batch = p.max, still memory-bound
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Model weights" value={w} min={1} max={70} step={0.5} onChange={setW} format={(v) => `${v.toFixed(1)} GB`} />
        <Slider label="KV cache to reserve" value={kv} min={0.5} max={10} step={0.5} onChange={setKv} format={(v) => `${v.toFixed(1)} GB`} />
      </div>
      <Svg w={640} h={150} label="Comparison of decode throughput: several MIG instances each holding its own copy of the model, versus one whole GPU batching the same users">
        {p ? (
          <g>
            <Label x={20} y={30} anchor="start" size={12} bold tone="ink">{`${p.max} × ${p.name}, one user each`}</Label>
            <rect x={20} y={40} width={600} height={24} rx={6} fill={palette.sunken} />
            <motion.rect x={20} y={40} height={24} rx={6} fill={palette.plum} fillOpacity={0.6} initial={false} animate={{ width: Math.max(4, (migTotal / fullBatched) * 600) }} />
            <Label x={30} y={56} anchor="start" size={11} tone="ink">{`${migTotal.toFixed(0)} tokens/s total`}</Label>
            <Label x={20} y={94} anchor="start" size={12} bold tone="ink">{`whole GPU, one model copy, batch of ${p.max}`}</Label>
            <rect x={20} y={104} width={600} height={24} rx={6} fill={palette.sunken} />
            <motion.rect x={20} y={104} height={24} rx={6} fill={palette.sage} fillOpacity={0.6} initial={false} animate={{ width: 600 }} />
            <Label x={30} y={120} anchor="start" size={11} tone="ink">{`${fullBatched.toFixed(0)} tokens/s total`}</Label>
          </g>
        ) : <Label x={320} y={80} size={13} tone="clay" bold>Needs more than 80 GB: no MIG profile (or single H100) fits.</Label>}
      </Svg>
      <Stats items={[["Smallest profile that fits", p ? p.name : "none"], ["Instances per GPU", p ? `${p.max}` : "0"], ["Per instance, batch 1", p ? `${perInst.toFixed(0)} tok/s` : "n/a"], ["MIG vs batching", p ? `${(fullBatched / migTotal).toFixed(1)}× less` : "n/a"]]} />
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Until now everything in this part ran on one GPU. That stops working when the model is too big. Llama 3 70B stored in BF16 needs about 141 GB just for its weights,
        and an H100 holds 80 GB. So this model
        cannot even be loaded onto one GPU: it has to be cut into pieces and spread across several, and those pieces must then talk to each other on
        every single layer, for every token. How fast can GPUs talk? That one question decides how a model can be split, how many GPUs you can usefully
        throw at it, and how fast it answers.
      </p>
      <p>
        The opposite problem is just as real. A small 8B model serving a handful of users leaves most of an H100 idle. Can you slice one GPU into
        several smaller, independent ones and give each to a different job?
      </p>
      <p>
        This chapter covers both directions. First the wires that <strong>join</strong> GPUs: PCIe, NVLink and NVSwitch, and the idea of a scale-up
        domain. Then the hardware feature that <strong>divides</strong> a GPU: Multi-Instance GPU, or MIG. By the end you will know the handful of
        bandwidth numbers that shape every multi-GPU serving decision in the rest of this part.
      </p>

      <h2>A ladder of speeds</h2>
      <p>
        Recall from <em>Why decode is memory-bound</em> that a GPU spends most of each decode step reading bytes out of its own HBM, at about
        3.35 TB/s on an H100. That is the fastest road in the system. Every road that leaves the GPU is slower, and the drop is steep.
      </p>
      <p>
        One unit warning first. Link speeds are quoted two ways: <strong>per direction</strong> (how fast one GPU can send) or <strong>bidirectional</strong>{" "}
        (send plus receive, added together). Vendors like the bigger, bidirectional number. In this course we always compare per-direction numbers,
        because that is what limits how fast one GPU can push data to another.
      </p>
      <Figure title="Every step down is a slower road" caption="Each bar is one road data can take, per direction. Switch to “time to move 1 GB” and notice how each step down the ladder costs roughly 5–10×. Log scale.">
        <Ladder />
      </Figure>
      <p>
        Three groups stand out. Inside a GPU, about 3 TB/s. Between GPUs on NVLink, hundreds of GB/s. Between GPUs on PCIe or across a network,
        tens of GB/s. Much of what follows in this part is about keeping the chattiest traffic on the fastest road it can reach.
      </p>

      <h2>PCIe, the shared road, and NVLink, the private one</h2>
      <p>
        Every GPU plugs into the server through <Term tip="Peripheral Component Interconnect Express: the standard link between a CPU and add-in devices such as GPUs, network cards and SSDs.">PCIe</Term>.
        PCIe was designed for a CPU to talk to its devices, so it is shaped like a tree with the CPU at the root. Two GPUs under different PCIe
        switches have to send data up the tree, through the CPU’s <Term tip="The part of the CPU where PCIe lanes terminate. Traffic between devices in different branches passes through it.">root complex</Term>, and back
        down. Network cards and SSDs hang off the same tree and compete for it. A PCIe Gen5 x16 slot gives about 64 GB/s each way.
      </p>
      <p>
        <strong>NVLink</strong> is NVIDIA’s dedicated GPU-to-GPU link. An H100 has 18 NVLink 4 links that together carry about 450 GB/s each way, roughly
        seven times a PCIe slot, on wires that carry nothing but GPU traffic. The links do not go to another GPU directly; they go into an{" "}
        <strong>NVSwitch</strong>, a switch chip whose only job is to forward GPU traffic.
      </p>
      <Figure title="Through the CPU or straight across" caption="Pick a road, then press Play to send 1 GB from GPU 0 to GPU 2. On PCIe the data climbs the tree through the CPU; on NVLink it crosses one switch.">
        <PathDemo />
      </Figure>
      <p>
        Put numbers on it. Splitting one Llama 3 70B layer across GPUs means exchanging a few kilobytes to a few megabytes per layer, 160 times per token
        (you will see why in <em>Tensor parallelism</em>). At 64 GB/s that is livable for a few GPUs; at 450 GB/s it almost disappears. Everything
        that splits a model finely across GPUs relies on this gap.
      </p>

      <h2>NVSwitch: any GPU to any other at full speed</h2>
      <p>
        With eight GPUs you could wire each one straight to the other seven. AMD’s MI300X platform does exactly that: seven Infinity Fabric links per
        GPU, a full <strong>mesh</strong>, with about 64 GB/s each way between any two GPUs. The catch is that every link belongs to one pair. If GPU 0 has a
        lot to say to GPU 1 and nothing to say to the others, six of its links sit idle.
      </p>
      <p>
        An HGX H100 board, NVIDIA’s standard board with eight GPUs, takes the other route. It has four NVSwitch chips, and each GPU spreads its 18 links over all four. Now the links belong to the
        GPU, not to a pair: GPU 0 can aim its full 450 GB/s at GPU 1, or split it seven ways when everyone talks to everyone. The switch can even do
        arithmetic on the data passing through it (NVIDIA calls this NVLink SHARP), which you will use in <em>Collectives and NCCL</em>.
      </p>
      <Picture3D scene="server" title="Eight GPUs on one board" caption="A simplified board with eight GPUs. One cooler is removed so that you can see the chip. Notice how much of the space is there only to remove heat." />
      <Figure title="A switch gives one pair the full speed" caption="Compare the two fabrics with the two traffic patterns. The switch wins big when one pair talks; for everyone-to-everyone, both give each flow about 64 GB/s.">
        <NodeFabric />
      </Figure>
      <p>
        You can see the wiring on any machine. <code>nvidia-smi topo -m</code> prints a matrix of how each pair of GPUs is connected. On an HGX H100
        every GPU pair shows <code>NV18</code> (18 NVLinks via the switches); on a PCIe-only box you see entries such as <code>PIX</code>,{" "}
        <code>PXB</code> or <code>SYS</code>, which mean “through one PCIe switch”, “through several” and “through the CPU interconnect”.
      </p>
      <Code title="checking the topology">{`$ nvidia-smi topo -m
        GPU0  GPU1  GPU2  ...  GPU7
GPU0     X    NV18  NV18  ...  NV18
GPU1    NV18   X    NV18  ...  NV18
...
# NV#  = connected by # NVLinks (through NVSwitch on HGX)
# PIX  = one PCIe switch    PXB = several PCIe switches
# PHB  = through the CPU's PCIe host bridge    SYS = across CPU sockets`}</Code>

      <h2>Scale-up and scale-out</h2>
      <p>
        The set of GPUs joined by one NVLink fabric is called the <strong>scale-up domain</strong> (or NVLink domain). Inside it, every GPU reaches every
        other at hundreds of GB/s. To grow beyond it you <strong>scale out</strong>: each GPU gets a network card, usually InfiniBand or Ethernet at
        400 Gb/s, about 50 GB/s each way, and servers talk over a datacenter network. That is roughly 9× slower than NVLink on an H100, and the
        network adds microseconds of latency per message.
      </p>
      <p>
        For years the scale-up domain was one 8-GPU server. NVIDIA’s GB200 NVL72 stretches it to a whole rack: 72 Blackwell GPUs linked through NVLink
        switch trays, each GPU with 1.8 TB/s of NVLink bandwidth counting both directions (900 GB/s each way), 130 TB/s for the rack.
        A model that needs 16 GPUs is two separate servers in an HGX world but one fabric in an NVL72 world.
      </p>
      <Figure title="Past the edge, traffic slows down" caption="Drag how many GPUs a model needs. With 8-GPU servers, anything past 8 crosses the network; an NVL72 rack keeps up to 72 on NVLink.">
        <Domain />
      </Figure>
      <Analogy>
        <p>
          The scale-up domain is one open-plan office: anyone can lean over and talk to anyone else, instantly. Scale-out is a second office across town:
          you can still work together, but every exchange is a phone call with a delay and a narrower line. Teams that need to talk every minute
          (GPUs that share the work of every single layer) belong in the same office. Teams that hand over work once in a while (one GPU group doing the first half of the
          layers, another the second half) can sit in different buildings.
        </p>
      </Analogy>
      <Callout>
        Keep communication-heavy splits inside the scale-up domain. The size of that domain, 8 GPUs on an HGX server or 72 on an NVL72 rack, sets how
        widely you can split a model finely before the network becomes the bottleneck.
      </Callout>
      <Quiz
        q="An 8-GPU HGX H100 server runs a job where GPU 0 streams a large tensor to GPU 5 while the other GPUs are idle. Roughly how fast can it go?"
        choices={["About 64 GB/s: one link’s share", "About 450 GB/s: all of GPU 0’s NVLink bandwidth", "About 3.35 TB/s: HBM speed", "About 50 GB/s: InfiniBand speed"]}
        answer={1}
        explain="Through NVSwitch, GPU 0’s 18 links are not tied to particular partners, so a single flow can use all of them: about 450 GB/s each way. In a direct mesh it would be stuck on the one link between the pair."
      />

      <h2>The opposite problem: one GPU, many small jobs</h2>
      <p>
        Now turn it around. You serve a small model, a few embedding models, or several customers who each need their own model and must not see each
        other’s data. Giving each of them a whole H100 wastes most of it. There are three ways to share one GPU:
      </p>
      <ul>
        <li><strong>Time-slicing</strong> (the default): processes take turns owning the whole GPU. Simple, but a busy tenant makes everyone else wait.</li>
        <li>
          <strong><Term tip="Multi-Process Service: an NVIDIA feature that lets kernels from several processes run on the GPU at the same time.">MPS</Term></strong>:
          kernels from several processes run side by side. Better utilisation, but they still share caches and memory bandwidth, so one tenant’s burst slows the others.
        </li>
        <li><strong>MIG</strong> (Multi-Instance GPU): the hardware is cut into separate instances with walls between them.</li>
      </ul>
      <Figure title="Only a real wall keeps neighbours quiet" caption="Switch between the three modes, then give tenant B a burst of traffic. Only MIG keeps tenant A’s latency steady. In time-slicing, click the turn strip to step through turns. Latencies are illustrative.">
        <Sharing />
      </Figure>

      <h2>How MIG cuts a GPU</h2>
      <p>
        On A100, H100 and later datacenter GPUs, MIG divides the chip into <strong>7 compute slices</strong> (groups of SMs) and <strong>8 memory slices</strong>{" "}
        (each with its share of memory, L2 cache and memory controllers). An <em>instance</em> owns a few of each. Its name says how many: on an H100 80 GB,{" "}
        <code>3g.40gb</code> means 3 compute slices and 40 GB of memory (4 memory slices). An instance gets its own share of memory bandwidth too,
        roughly 3.35 / 8 ≈ 0.42 TB/s per memory slice, so a neighbour cannot steal it. A crash or a memory error in one instance does not touch the
        others. To the software inside, an instance looks like a smaller, separate GPU.
      </p>
      <Figure title="Cut one GPU into slices" caption="Pick a layout (all are valid on an H100 80 GB). Notice the leftovers: 7 × 1g.10gb leaves a memory slice unused, 2 × 3g.40gb leaves a compute slice idle.">
        <MigLayout />
      </Figure>
      <Code title="carving an H100 into two 3g.40gb instances">{`$ sudo nvidia-smi -i 0 -mig 1                         # enable MIG mode on GPU 0
$ sudo nvidia-smi mig -i 0 -cgi 3g.40gb,3g.40gb -C   # create 2 GPU instances + compute instances
$ nvidia-smi -L
GPU 0: NVIDIA H100 80GB HBM3 (UUID: GPU-...)
  MIG 3g.40gb     Device  0: (UUID: MIG-...)
  MIG 3g.40gb     Device  1: (UUID: MIG-...)
$ CUDA_VISIBLE_DEVICES=MIG-<uuid> vllm serve <model>  # each server sees one instance`}</Code>
      <p>
        The slices are fixed in size and placement, so not every combination exists, and some layouts leave capacity idle. Changing a layout needs the
        instances to be empty, so it is something you plan, not something you adjust per request.
      </p>

      <h2>Is MIG a speed-up? No: it is a wall</h2>
      <p>
        It is tempting to think seven instances serve seven times as much. Run the numbers with what you know about decode. A Llama 3 8B in 4-bit is
        about 4.5 GB. On a <code>1g.10gb</code> instance with about 0.42 TB/s, one decode step reads those 4.5 GB in about 11 ms: roughly 93 tokens/s for
        one user. Seven instances give about 650 tokens/s in total.
      </p>
      <p>
        Now serve the same seven users on the <em>whole</em> GPU with one copy of the model, batched (recall <em>Why batching works</em>). Each step reads the
        4.5 GB once, at the full 3.35 TB/s, and produces a token for all seven users: about 745 steps/s × 7 users ≈ 5,200 tokens/s. That is 8× more,
        because the seven MIG instances each read their own copy of the weights, through one-eighth of the pipe.
      </p>
      <Figure title="One big GPU still beats several slices" caption="Drag the model size. Several MIG instances, one user each, versus one big GPU batching the same users. Batch-1 decode, bandwidth-bound estimate (bytes ÷ bandwidth), KV reads ignored.">
        <MigFit />
      </Figure>
      <Picture>
        <p>
          NVLink and NVSwitch turn several GPUs into one bigger machine; MIG turns one GPU into several smaller machines with walls between them. Use
          the first when a model is too big or too slow for one GPU. Use the second when you have several <em>different</em> small jobs, tenants or
          models that must not disturb each other. For many users of the <em>same</em> model, neither: batch them on one GPU.
        </p>
      </Picture>
      <DataTable
        head={["", "NVLink / NVSwitch", "MIG"]}
        rows={[
          ["Direction", "Join GPUs into a bigger machine", "Divide one GPU into isolated pieces"],
          ["Use it for", "Models too large or too slow for one GPU", "Several small, different workloads or tenants"],
          ["Key number", "≈ 450 GB/s each way per H100, 900 per B200", "Up to 7 instances, ≈ 0.42 TB/s per memory slice"],
          ["Cost", "Switch chips, power, a bounded domain size", "Fixed slice sizes; leftovers sit idle; no sharing of spare capacity"],
        ]}
      />
      <Callout kind="warn" title="Compare like with like">
        Datasheets mix per-direction and bidirectional numbers, and peak with achievable. NVLink “900 GB/s” on H100 is 450 GB/s each way; real transfers
        reach maybe 80–90% of peak. MIG profiles also differ by GPU model and memory size, so check the MIG user guide for your exact card.
      </Callout>
      <Quiz
        q="You need to serve three different fine-tuned 7B models for three customers who demand strict isolation, each at low traffic. What fits best?"
        choices={["Every model cut into slices across 3 GPUs", "One H100 split by MIG into three instances (e.g. 2g.20gb each)", "Time-slicing three processes on one GPU", "Three separate 8-GPU servers"]}
        answer={1}
        explain="Each model fits in about 14–20 GB, traffic is low, and isolation matters: MIG gives each customer its own memory, compute and bandwidth with hardware walls. Time-slicing lets one customer’s burst delay the others; cutting small models across GPUs, or buying extra servers, wastes hardware."
      />

      <Recap items={[
        <>Bandwidth falls in steps as data leaves a GPU: about 3.35 TB/s from HBM, hundreds of GB/s over NVLink, tens of GB/s over PCIe or the network (per direction).</>,
        <>PCIe is a CPU-rooted tree shared with other devices; NVLink is a dedicated GPU-to-GPU link, about 450 GB/s each way per H100 and 900 per B200.</>,
        <>NVSwitch lets any GPU use all its links to talk to any other; a direct mesh ties each link to one pair.</>,
        <>The scale-up domain (8 GPUs per HGX server, 72 in an NVL72 rack) is where chatty splits belong; beyond it, traffic drops to about 50 GB/s network links.</>,
        <>MIG splits one GPU into up to 7 isolated instances with their own SMs, memory and bandwidth: great for isolation, not a throughput trick, because each instance reads its own copy of the weights.</>,
      ]} />
      <p>Next: <em>Collectives and NCCL</em>, because having wires is only half of it: the GPUs also need fast, orderly ways to share and add up numbers over them.</p>
    </>
  );
}
