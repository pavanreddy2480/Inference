"use client";
import { useState } from "react";
import {
  Callout, Figure, Slider, Stats, Choice, Tex, DataTable, Svg, Label, palette, type Tone,
  Analogy, Picture, Recap, Quiz, Bars, Code, Term,
} from "@/components/kit";
import { SwapTheBroken } from "@/components/figures/hardware";
import { Picture3D } from "@/components/kit/picture3d";

function Blk({ x, y, w, h, tone, lines, dim, size = 12.5 }: {
  x: number; y: number; w: number; h: number; tone: Tone; lines: string[]; dim?: boolean; size?: number;
}) {
  const top = y + h / 2 - ((lines.length - 1) * 14) / 2 + 4;
  return (
    <g opacity={dim ? 0.35 : 1}>
      <rect x={x} y={y} width={w} height={h} rx={8} fill={palette[tone]} fillOpacity={0.14} stroke={palette[tone]} strokeWidth={1.5} />
      {lines.map((l, i) => (
        <text key={i} x={x + w / 2} y={top + i * 14} textAnchor="middle" fontSize={i === 0 ? size : 11} fontWeight={i === 0 ? 600 : 400}
          fill={i === 0 ? palette.ink : palette.muted}>{l}</text>
      ))}
    </g>
  );
}

/* ----------------------------------------------------------------------------
 * 1. Three networks around one GPU server.
 * ------------------------------------------------------------------------- */
function ThreeNetworks() {
  return (
    <Svg w={680} h={330} label="One 8-GPU server with three networks: NVLink inside, a backend GPU network with one card per GPU, and a frontend network for storage and control">
      <rect x={150} y={40} width={380} height={190} rx={14} fill="none" stroke={palette.line} strokeWidth={1.6} />
      <Label x={340} y={30} size={12} bold tone="ink">One GPU server</Label>
      {Array.from({ length: 8 }).map((_, i) => (
        <g key={i}>
          <rect x={166 + i * 45} y={60} width={36} height={30} rx={5} fill={palette.clay} fillOpacity={0.25} stroke={palette.clay} />
          <Label x={184 + i * 45} y={80} size={11} tone="ink">{`G${i}`}</Label>
          <line x1={184 + i * 45} y1={90} x2={184 + i * 45} y2={112} stroke={palette.plum} strokeWidth={2} />
          <line x1={184 + i * 45} y1={142} x2={184 + i * 45} y2={168} stroke={palette.ochre} strokeWidth={1.6} />
          <rect x={170 + i * 45} y={168} width={28} height={20} rx={4} fill={palette.ochre} fillOpacity={0.25} stroke={palette.ochre} />
          <line x1={184 + i * 45} y1={188} x2={184 + i * 45} y2={262} stroke={palette.ochre} strokeWidth={1.6} />
        </g>
      ))}
      <rect x={166} y={112} width={351} height={30} rx={6} fill={palette.plum} fillOpacity={0.18} stroke={palette.plum} />
      <Label x={341} y={132} size={12} bold tone="ink">NVLink switches: scale-up</Label>
      <Label x={540} y={182} anchor="start" size={11} tone="ochre">NIC per GPU</Label>
      <rect x={150} y={262} width={380} height={34} rx={8} fill={palette.ochre} fillOpacity={0.16} stroke={palette.ochre} strokeWidth={1.5} />
      <Label x={340} y={284} size={12} bold tone="ink">Backend fabric: GPU-to-GPU (InfiniBand or RoCE)</Label>
      <Label x={340} y={318} size={11}>8 × 400 Gb/s = 3.2 Tb/s per server, only for training or inference traffic</Label>
      <Blk x={20} y={150} w={110} h={52} tone="blue" lines={["CPUs + front NIC", "storage, control"]} />
      <line x1={150} y1={176} x2={130} y2={176} stroke={palette.blue} strokeWidth={1.6} />
      <line x1={75} y1={150} x2={75} y2={100} stroke={palette.blue} strokeWidth={1.6} />
      <Blk x={14} y={52} w={122} h={48} tone="blue" lines={["Frontend network", "Ethernet"]} />
      <Blk x={548} y={52} w={124} h={48} tone="teal" lines={["Storage", "data, checkpoints"]} />
      <path d="M75 52 V12 H610 V52" fill="none" stroke={palette.blue} strokeDasharray="4 3" strokeWidth={1.4} />
    </Svg>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Leaf-spine with clickable spines.
 * ------------------------------------------------------------------------- */
function LeafSpine() {
  const [dead, setDead] = useState<number | null>(null);
  const spines = [0, 1, 2, 3];
  const leaves = [0, 1, 2, 3];
  const x = (i: number) => 115 + i * 150;
  const alive = spines.filter((s) => s !== dead);
  return (
    <div>
      <Svg w={680} h={290} label="Two-level leaf-spine network: every leaf switch connects to every spine switch; click a spine to fail it">
        {spines.flatMap((s) => leaves.map((l) => (
          <line key={`${s}-${l}`} x1={x(s)} y1={62} x2={x(l)} y2={168} stroke={s === dead ? palette.line : palette.plum} strokeWidth={1.6}
            strokeOpacity={s === dead ? 0.25 : 0.55} strokeDasharray={s === dead ? "4 4" : undefined} />
        )))}
        {/* highlight the paths from leaf 1 to leaf 4 */}
        {alive.map((s) => (
          <path key={`p${s}`} d={`M${x(0)} 168 L${x(s)} 62 L${x(3)} 168`} fill="none" stroke={palette.clay} strokeWidth={2.4} strokeOpacity={0.75} />
        ))}
        {spines.map((s) => (
          <g key={s} onClick={() => setDead(dead === s ? null : s)} style={{ cursor: "pointer" }} role="button" aria-label={`Toggle failure of spine ${s + 1}`}>
            <rect x={x(s) - 44} y={30} width={88} height={34} rx={8} fill={s === dead ? palette.sunken : palette.plum} fillOpacity={s === dead ? 1 : 0.22} stroke={s === dead ? palette.clay : palette.plum} strokeWidth={1.5} />
            <Label x={x(s)} y={52} size={12} bold tone="ink">{s === dead ? "spine ✕" : `spine ${s + 1}`}</Label>
          </g>
        ))}
        {leaves.map((l) => (
          <g key={l}>
            <rect x={x(l) - 44} y={168} width={88} height={34} rx={8} fill={palette.blue} fillOpacity={0.22} stroke={palette.blue} strokeWidth={1.5} />
            <Label x={x(l)} y={190} size={12} bold tone="ink">leaf {l + 1}</Label>
            {[-30, -10, 10, 30].map((d) => (
              <g key={d}>
                <line x1={x(l) + d} y1={202} x2={x(l) + d} y2={232} stroke={palette.line} strokeWidth={1.4} />
                <rect x={x(l) + d - 8} y={232} width={16} height={16} rx={3} fill={palette.clay} fillOpacity={0.35} stroke={palette.clay} />
              </g>
            ))}
          </g>
        ))}
        <Label x={340} y={276} size={11}>Small squares are GPUs (one NIC each). Clay lines: the paths from leaf 1 to leaf 4. Click a spine to fail it.</Label>
      </Svg>
      <p className="mt-2 font-sans text-sm text-soft">
        {dead === null
          ? "All 4 spines are up: leaf 1 reaches leaf 4 over 4 equal-length paths (leaf → spine → leaf), and traffic is spread across them."
          : `Spine ${dead + 1} is down. Leaf 1 still has ${alive.length} paths to leaf 4, so nothing is cut off, but cross-leaf bandwidth drops to ${(alive.length / 4 * 100).toFixed(0)}%. Jobs slow down instead of stopping, if routing reacts quickly.`}
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. How big a fat tree can you build from k-port switches?
 * ------------------------------------------------------------------------- */
function Radix() {
  const [k, setK] = useState(64);
  const [tiers, setTiers] = useState<2 | 3>(2);
  const hosts = tiers === 2 ? (k * k) / 2 : (k * k * k) / 4;
  const switches = tiers === 2 ? k + k / 2 : (5 * k * k) / 4;
  const links = tiers === 2 ? hosts : hosts * 2; // switch-to-switch links
  return (
    <div>
      <Choice value={tiers} onChange={setTiers} label="Tiers" options={[{ value: 2, label: "2 (leaf, spine)" }, { value: 3, label: "3 (leaf, spine, core)" }]} />
      <div className="mt-3" />
      <Slider label="Ports per switch (radix)" value={k} min={16} max={128} step={16} onChange={setK} />
      <Stats items={[
        ["GPUs at full bisection", hosts.toLocaleString("en-US")],
        ["Switches", switches.toLocaleString("en-US")],
        ["Switch-to-switch links", links.toLocaleString("en-US")],
        ["Optical transceivers (2 per link)", (links * 2).toLocaleString("en-US")],
      ]} />
      <p className="mt-2 font-sans text-sm text-muted">
        Non-blocking fat tree: every leaf uses half its ports down to GPUs and half up. Two tiers hold k²/2 GPUs, three tiers k³/4.
        A 51.2 Tb/s switch chip offers 128 ports at 400 Gb/s or 64 at 800 Gb/s.
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. The Llama 3 cluster hierarchy (Meta, 2024).
 * ------------------------------------------------------------------------- */
function Llama3Cluster() {
  return (
    <Svg w={680} h={330} label="Meta's 24K-GPU Llama 3 cluster: racks of 16 GPUs under one top-of-rack switch, 192 racks per pod with full bisection, 8 pods joined with 1:7 oversubscription">
      <Blk x={190} y={14} w={300} h={46} tone="plum" lines={["Aggregation switches", "8 pods → about 24,000 GPUs"]} />
      <Label x={520} y={34} anchor="start" size={12} bold tone="clay">1 : 7 oversubscribed</Label>
      <Label x={520} y={50} anchor="start" size={11}>far less bandwidth up here</Label>
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <line key={i} x1={258 + i * 24} y1={60} x2={60 + i * 80} y2={112} stroke={palette.plum} strokeWidth={i === 0 ? 2 : 1} strokeOpacity={i === 0 ? 0.9 : 0.4} />
      ))}
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <rect key={i} x={30 + i * 80} y={112} width={60} height={26} rx={6} fill={palette.blue} fillOpacity={i === 0 ? 0.3 : 0.12} stroke={palette.blue} />
      ))}
      <Label x={340} y={156} size={11}>8 pods</Label>
      <path d="M30 138 L20 186 M90 138 L660 186" stroke={palette.line} strokeDasharray="4 3" fill="none" />
      <rect x={20} y={186} width={640} height={130} rx={12} fill={palette.blue} fillOpacity={0.05} stroke={palette.blue} strokeWidth={1.4} />
      <Label x={36} y={206} anchor="start" size={12} bold tone="ink">One pod: 3,072 GPUs, full bisection bandwidth (no oversubscription)</Label>
      <Blk x={180} y={216} w={320} h={34} tone="blue" lines={["Cluster switches"]} />
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i}>
          <line x1={240 + i * 50} y1={250} x2={70 + i * 120} y2={270} stroke={palette.blue} strokeOpacity={0.6} />
          <rect x={30 + i * 120} y={270} width={80} height={34} rx={6} fill={palette.clay} fillOpacity={0.18} stroke={palette.clay} />
          <Label x={70 + i * 120} y={285} size={11} tone="ink" bold>ToR switch</Label>
          <Label x={70 + i * 120} y={298} size={11}>16 GPUs</Label>
        </g>
      ))}
      <Label x={630} y={292} size={12} bold tone="muted">… ×192</Label>
    </Svg>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Rail-optimized wiring.
 * ------------------------------------------------------------------------- */
function Rails() {
  const servers = 4, g = 4;
  const tone: Tone[] = ["clay", "blue", "sage", "plum"];
  const sx = (s: number) => 40 + s * 160;
  const leafX = (r: number) => 70 + r * 160;
  return (
    <Svg w={680} h={290} label="Rail-optimized network: GPU number i of every server connects to leaf switch i, its rail">
      {Array.from({ length: g }).map((_, r) => (
        <g key={r}>
          <rect x={leafX(r)} y={30} width={100} height={34} rx={8} fill={palette[tone[r]]} fillOpacity={0.2} stroke={palette[tone[r]]} strokeWidth={1.5} />
          <Label x={leafX(r) + 50} y={52} size={12} bold tone="ink">{`rail ${r} leaf`}</Label>
        </g>
      ))}
      {Array.from({ length: servers }).flatMap((_, s) => Array.from({ length: g }).map((_, i) => (
        <line key={`${s}-${i}`} x1={sx(s) + 16 + i * 30} y1={180} x2={leafX(i) + 20 + s * 20} y2={64} stroke={palette[tone[i]]} strokeWidth={1.4} strokeOpacity={0.7} />
      )))}
      {Array.from({ length: servers }).map((_, s) => (
        <g key={s}>
          <rect x={sx(s) - 6} y={170} width={132} height={60} rx={10} fill="none" stroke={palette.line} strokeWidth={1.4} />
          {Array.from({ length: g }).map((_, i) => (
            <g key={i}>
              <rect x={sx(s) + 4 + i * 30} y={180} width={24} height={24} rx={4} fill={palette[tone[i]]} fillOpacity={0.35} stroke={palette[tone[i]]} />
              <Label x={sx(s) + 16 + i * 30} y={196} size={11} tone="ink">{i}</Label>
            </g>
          ))}
          <Label x={sx(s) + 60} y={222} size={11}>{`server ${s + 1}`}</Label>
        </g>
      ))}
      <Label x={340} y={256} size={12} bold tone="ink">GPU i of every server plugs into rail i</Label>
      <Label x={340} y={274} size={11}>Same-number GPUs are one switch apart; spines (not drawn) join the rails for the rest. Real servers have 8 GPUs and 8 rails.</Label>
    </Svg>
  );
}

/* ----------------------------------------------------------------------------
 * 6. ECMP collisions vs adaptive routing.
 * ------------------------------------------------------------------------- */
function Ecmp() {
  const [mode, setMode] = useState<"ecmp" | "adaptive">("ecmp");
  const [seed, setSeed] = useState(3);
  const F = 8, L = 8;
  const hash = (f: number) => ((Math.imul(f + 1, 2654435761) ^ Math.imul(seed + 7, 40503)) >>> 0) % 997 % L;
  const pick = Array.from({ length: F }).map((_, f) => (mode === "ecmp" ? hash(f) : f));
  const load = Array.from({ length: L }).map((_, l) => pick.filter((p) => p === l).length);
  const worst = Math.max(...load);
  const tones: Tone[] = ["clay", "blue", "sage", "plum", "ochre", "teal", "clay", "blue"];
  const lx = (l: number) => 60 + l * 76;
  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <Choice value={mode} onChange={setMode} options={[{ value: "ecmp", label: "ECMP hashing" }, { value: "adaptive", label: "Adaptive routing / spraying" }]} />
        {mode === "ecmp" && (
          <button onClick={() => setSeed((s) => s + 1)} className="min-h-9 cursor-pointer rounded-full bg-sunken px-4 py-1.5 font-sans text-[0.92rem] font-medium text-ink transition hover:bg-hover">New hash</button>
        )}
      </div>
      <Svg w={680} h={250} label="Eight big flows assigned to eight equal uplinks; with hashing some links get two or three flows and others none">
        <Label x={340} y={22} size={12} bold tone="ink">8 elephant flows from one leaf, 8 equal uplinks to the spines</Label>
        {Array.from({ length: L }).map((_, l) => (
          <g key={l}>
            <rect x={lx(l) - 28} y={60} width={56} height={150} rx={6} fill={palette.sunken} stroke={load[l] > 1 ? palette.clay : palette.line} strokeWidth={load[l] > 1 ? 2 : 1} />
            {pick.map((p, f) => ({ p, f })).filter((o) => o.p === l).map((o, j) => (
              <rect key={o.f} x={lx(l) - 22} y={196 - (j + 1) * 34} width={44} height={30} rx={4} fill={palette[tones[o.f]]} fillOpacity={0.45} stroke={palette[tones[o.f]]} />
            ))}
            {pick.map((p, f) => ({ p, f })).filter((o) => o.p === l).map((o, j) => (
              <Label key={`t${o.f}`} x={lx(l)} y={196 - (j + 1) * 34 + 19} size={11} tone="ink">{`f${o.f + 1}`}</Label>
            ))}
            <Label x={lx(l)} y={52} size={11}>{`link ${l + 1}`}</Label>
            <Label x={lx(l)} y={228} size={11} tone={load[l] > 1 ? "clay" : load[l] === 0 ? "muted" : "sage"} bold={load[l] !== 1}>
              {load[l] === 0 ? "idle" : load[l] === 1 ? "full speed" : `1/${load[l]} speed`}
            </Label>
          </g>
        ))}
      </Svg>
      <Stats items={[
        ["Busiest link carries", `${worst} flow${worst > 1 ? "s" : ""}`],
        ["Idle links", String(load.filter((x) => x === 0).length)],
        ["Slowest flow gets", `${(100 / worst).toFixed(0)}% of a link`],
        ["The collective runs at", `${(100 / worst).toFixed(0)}% speed`],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 7. Checkpoint timeline.
 * ------------------------------------------------------------------------- */
function Timeline() {
  const X0 = 40, U = 30; // one unit of time
  const seg = (a: number, b: number, tone: Tone, y = 70, op = 0.35) => (
    <rect x={X0 + a * U} y={y} width={(b - a) * U} height={34} rx={4} fill={palette[tone]} fillOpacity={op} stroke={palette[tone]} />
  );
  return (
    <Svg w={680} h={230} label="Timeline: training, periodic checkpoints, a failure, wasted work since the last checkpoint, restart and replay">
      {seg(0, 4, "sage")}{seg(4, 4.6, "blue", 70, 0.6)}
      {seg(4.6, 8.6, "sage")}{seg(8.6, 9.2, "blue", 70, 0.6)}
      {seg(9.2, 12, "clay", 70, 0.25)}
      {seg(12, 13.5, "ochre", 70, 0.35)}
      {seg(13.5, 16.3, "sage", 70, 0.2)}
      {seg(16.3, 20.5, "sage")}
      <line x1={X0 + 12 * U} y1={50} x2={X0 + 12 * U} y2={120} stroke={palette.clay} strokeWidth={2.5} />
      <Label x={X0 + 12 * U} y={42} size={12} bold tone="clay">✕ GPU fails</Label>
      <Label x={X0 + 2 * U} y={92} size={11} tone="ink">train</Label>
      <Label x={X0 + 4.3 * U} y={140} size={11} tone="blue">save</Label>
      <Label x={X0 + 8.9 * U} y={140} size={11} tone="blue">save</Label>
      <Label x={X0 + 10.6 * U} y={92} size={11} tone="clay" bold>lost work</Label>
      <Label x={X0 + 12.75 * U} y={92} size={11} tone="ink">restart</Label>
      <Label x={X0 + 14.9 * U} y={92} size={11} tone="ink">redo</Label>
      <Label x={X0 + 18.4 * U} y={92} size={11} tone="ink">train on</Label>
      <path d={`M${X0 + 12 * U} 112 Q${X0 + 10.6 * U} 132 ${X0 + 9.2 * U} 112`} fill="none" stroke={palette.clay} strokeWidth={1.5} markerEnd="url(#arrow)" />
      <line x1={X0} y1={160} x2={X0 + 20.5 * U} y2={160} stroke={palette.line} />
      <path d={`M${X0 + 4.6 * U} 170 v8 H${X0 + 8.6 * U} v-8`} fill="none" stroke={palette.muted} />
      <Label x={X0 + 6.6 * U} y={194} size={11}>interval τ</Label>
      <path d={`M${X0 + 9.2 * U} 170 v8 H${X0 + 12 * U} v-8`} fill="none" stroke={palette.clay} />
      <Label x={X0 + 10.6 * U} y={194} size={11} tone="clay">on average τ/2 lost</Label>
      <Label x={340} y={220} size={11}>Every save costs C seconds; every failure throws away the work since the last save, plus restart time.</Label>
    </Svg>
  );
}

/* ----------------------------------------------------------------------------
 * 8. Checkpoint interval calculator (Young/Daly first-order model).
 * ------------------------------------------------------------------------- */
function Reliability() {
  const [gpus, setGpus] = useState(16384);
  const [mtbf, setMtbf] = useState(50000);
  const [ckpt, setCkpt] = useState(60);
  const [interval, setIntervalMin] = useState(60);
  const clusterH = mtbf / gpus;
  const M = clusterH * 3600;
  const tau = interval * 60;
  const lost = Math.min(1, ckpt / tau + tau / (2 * M));
  const opt = Math.sqrt(2 * ckpt * M);
  const lostOpt = Math.min(1, ckpt / opt + opt / (2 * M));
  return (
    <div className="space-y-2">
      <Slider label="GPUs in the job" value={gpus} min={1024} max={131072} step={1024} onChange={setGpus} format={(v) => `${(v / 1024).toFixed(0)}K`} />
      <Slider label="Hours between failures, per GPU" value={mtbf} min={10000} max={200000} step={5000} onChange={setMtbf} format={(v) => `${(v / 1000).toFixed(0)}k h`} />
      <Slider label="Time to save a checkpoint" value={ckpt} min={5} max={600} step={5} onChange={setCkpt} format={(v) => `${v} s`} />
      <Slider label="Checkpoint every" value={interval} min={2} max={240} onChange={setIntervalMin} format={(v) => `${v} min`} />
      <Stats items={[
        ["Job interrupted every", clusterH >= 1 ? `${clusterH.toFixed(1)} h` : `${(clusterH * 60).toFixed(0)} min`],
        ["Time lost at your interval", `${(lost * 100).toFixed(1)}%`],
        ["Best interval √(2CM)", `${(opt / 60).toFixed(0)} min`],
        ["Time lost at best interval", `${(lostOpt * 100).toFixed(1)}%`],
      ]} />
      <p className="font-sans text-xs text-muted">
        Model: lost ≈ C/τ + τ/(2M) for save time C, interval τ, and cluster mean time between failures M. It ignores restart time, which adds
        roughly (restart time ÷ M) more. Defaults are close to Meta&rsquo;s Llama 3 run (16K GPUs, an interruption about every 3 hours).
      </p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        A rack joins 72 GPUs. But Meta trained Llama 3 405B on 16,384 H100s, and a job that size has to run across thousands of servers. How do you wire
        them together, and what happens when something breaks? Something always does. During one 54-day stretch of that run, the job was interrupted
        466 times: 47 planned stops and 419 unexpected failures, about one every three hours. A GPU died, a memory stack threw errors, a cable flapped, a switch rebooted. And yet the team
        kept the GPUs doing useful training more than 90% of the time.
      </p>
      <p>
        This chapter explains the two things that made that possible. First, the <strong>network fabric</strong>: how you wire tens of thousands of GPUs
        so a collective never waits on a single overloaded link. Second, <strong>reliability engineering</strong>: how you plan for failure as a routine
        event, with checkpoints, automatic restarts and spare machines. You will be able to size a fat tree from a switch&rsquo;s port count, read a real
        cluster&rsquo;s topology, see why two flows landing on one link slow down a whole job, and pick a checkpoint interval with a one-line formula.
      </p>

      <h2>Three networks, not one</h2>
      <p>
        You know the first network already: the scale-up domain, where GPUs are one hop apart over NVLink. Beyond it, a large AI cluster has two
        more, kept apart on purpose.
      </p>
      <Figure title="Each GPU has its own way onto the network" caption="Notice that each GPU has its own network card into the backend fabric. Storage and control traffic go over a separate frontend network so they never get in the way of a collective.">
        <ThreeNetworks />
      </Figure>
      <ul>
        <li>The <strong>scale-up</strong> network (NVLink) joins GPUs inside a server or rack.</li>
        <li>The <strong>backend</strong> or <strong>scale-out</strong> network joins GPUs across servers. Each GPU gets its own network card
          (<Term tip="Network interface card: the board that connects a computer to the network.">NIC</Term>), typically 400 Gb/s today and 800 Gb/s in the newest systems, so an 8-GPU server has 3.2 Tb/s of network
          bandwidth. It runs either <strong>InfiniBand</strong>, a network built for supercomputers, or <strong>RoCE</strong> (RDMA over Converged
          Ethernet), which carries the same style of direct memory-to-memory transfer over Ethernet switches.</li>
        <li>The <strong>frontend</strong> network is ordinary datacenter Ethernet for loading data, writing checkpoints to storage, logging, and
          logging in.</li>
      </ul>
      <p>
        Both InfiniBand and RoCE use <strong>RDMA</strong> (remote direct memory access): the network card reads from one GPU&rsquo;s memory and
        writes into another GPU&rsquo;s memory without the CPU copying anything. That is what lets NCCL, from <em>Collectives and NCCL</em>, push
        tens of gigabytes per second per GPU with microsecond latencies.
      </p>

      <h2>Building a big network from small switches</h2>
      <p>
        Ideally, every GPU would plug into one enormous switch, so any GPU could talk to any other at full speed. But a switch chip has a fixed number
        of ports, its <strong>radix</strong>. A current top switch chip moves 51.2 Tb/s, which it can expose as 64 ports of 800 Gb/s or 128 ports of
        400 Gb/s. You cannot plug 16,000 GPUs into 128 ports. So you build a tree of switches.
      </p>
      <p>
        The standard shape is a <strong>leaf-spine</strong> network, also called a <strong>Clos</strong> or <strong>fat tree</strong>. GPUs plug into
        <strong> leaf</strong> switches. Every leaf connects to every <strong>spine</strong> switch above it. To go from a GPU on leaf 1 to a GPU on leaf 4,
        traffic climbs to any spine and comes back down: always three switch hops, and there are as many paths as there are spines.
      </p>
      <Figure title="Lose a spine and the network still works" caption="Click a spine to fail it. Leaf 1 can still reach leaf 4 through the other spines: the network loses a quarter of its bandwidth but stays connected.">
        <LeafSpine />
      </Figure>
      <p>
        On a diagram the links are thin lines. In the building they are thousands of cables that run above the racks:
      </p>
      <Picture3D scene="hall" title="The network, seen from above" caption="A small, simplified datacenter hall. Tap the numbers and trace a cable from a rack to the plum switch racks." />
      <p>
        How many GPUs can such a tree hold? Work it out for a switch with <Tex>{"k"}</Tex> ports. For full speed, each leaf uses half its ports for
        GPUs and half for links up to spines, so <Tex>{"k/2"}</Tex> GPUs per leaf. Each spine has <Tex>{"k"}</Tex> ports, one per leaf, so there can be{" "}
        <Tex>{"k"}</Tex> leaves. That gives <Tex>{"k \\times k/2 = k^2/2"}</Tex> GPUs. With <Tex>{"k = 64"}</Tex>, that is 2,048 GPUs. Add a third tier
        of core switches above the spines and it grows to <Tex>{"k^3/4"}</Tex>: 65,536 GPUs with 64-port switches.
      </p>
      <Figure title="A third layer of switches reaches far more GPUs" caption="Drag the radix and switch tiers. Notice how fast capacity grows with a third tier, and how many optical transceivers that takes: every switch-to-switch link needs one at each end.">
        <Radix />
      </Figure>
      <p>
        Those transceiver counts matter. Each optical module at 800 Gb/s costs hundreds of dollars and burns on the order of 15 W, and it is one of the
        components that fails most often. A 64K-GPU network has hundreds of thousands of them.
      </p>

      <h2>How much traffic can cross the network at once?</h2>
      <p>
        One number summarises a fabric, the same one you used for networks inside a chip: its <strong>bisection bandwidth</strong>. Cut the cluster into two halves in the worst possible place, and add up
        the bandwidth of all the links crossing the cut. That is the most traffic half the machines can send to the other half at once. A
        <strong> full-bisection</strong> (non-blocking) fat tree gives every GPU its full NIC speed even when all of them talk across the cut.
      </p>
      <p>
        Full bisection is expensive, so large clusters often <strong>oversubscribe</strong> upper tiers: they put fewer uplinks than downlinks. A 1:7
        oversubscribed tier has one-seventh as much bandwidth going up as coming in from below. If everyone below tries to send upward at once, each
        gets about a seventh of their speed.
      </p>
      <p>Here is a real example, from Meta&rsquo;s Llama 3 paper, describing one of their 24,000-GPU RoCE clusters:</p>
      <Figure title="Full speed inside a pod, less between pods" caption="Notice where the bandwidth is full and where it is cut: full bisection inside a 3,072-GPU pod, 1:7 between pods. The training job was laid out to match.">
        <Llama3Cluster />
      </Figure>
      <p>
        Each rack holds two 8-GPU servers (16 GPUs) under one top-of-rack (ToR) switch. 192 racks join through cluster switches into a pod of 3,072
        GPUs with full bisection bandwidth. Eight pods join through aggregation switches, and that top layer is oversubscribed 1:7. So the job placement
        followed the bandwidth: the chattiest parallelism (tensor) stays inside a server on NVLink, pipeline and data-parallel groups that talk more
        stay inside a pod, and only the least frequent traffic crosses between pods. These are the splits from <em>How big models are trained</em>;
        here they meet the wiring.
      </p>
      <Callout>
        A cluster&rsquo;s network is a hierarchy of bandwidth: NVLink inside, full bisection inside a pod, thinner links above. Good training and
        serving layouts put the heaviest traffic where the bandwidth is fattest. Topology-aware placement is often worth more than a faster switch.
      </Callout>

      <h2>Rails: wiring for the traffic you actually have</h2>
      <p>
        There is one more trick. In collective operations, GPU number 3 in one server mostly talks to GPU number 3 in the other servers: NCCL builds its
        rings and trees that way, and the NVLink inside each server moves data between GPU numbers first. So many AI clusters are
        <strong> rail-optimized</strong>: GPU <em>i</em> of every server plugs into leaf switch <em>i</em>, its <strong>rail</strong>.
      </p>
      <Figure title="Same number, same switch" caption="Follow one colour. All the GPU 0s share a leaf, so their traffic needs one switch hop instead of three; NVLink handles hops between colours inside each server.">
        <Rails />
      </Figure>
      <p>
        A rail design gives same-number GPUs a single-hop path, which cuts latency and keeps traffic off the spines. It works because the scale-up network
        inside each server can shuffle data between GPU numbers almost for free. The fast inner network and the outer network are designed together.
      </p>

      <h2>Traffic jams: when two big flows share a link</h2>
      <p>
        A fat tree has many equal paths. Who chooses which path a stream of packets takes? The classic method is <strong>ECMP</strong> (equal-cost
        multi-path): the switch hashes each flow&rsquo;s addresses and ports into a number and uses it to pick an uplink. For web traffic, with
        millions of small flows, this spreads load nicely. AI traffic is different. A collective is a handful of enormous, long-lived flows, called
        <strong> elephant flows</strong>, all starting at the same moment. With only a few flows, hashing often puts two on the same link while another
        link sits idle.
      </p>
      <Figure title="Unlucky flows share one link" caption="Press “New hash” a few times. Some links nearly always end up with two or three flows; those flows run at half or a third of the speed. Then switch to adaptive routing.">
        <Ecmp />
      </Figure>
      <p>
        Why does one shared link hurt so much? Because a collective finishes only when its <strong>slowest</strong> piece arrives. If one flow out of
        eight runs at half speed, every GPU waits for it, and the whole step runs at half speed. This is the <strong>tail latency</strong> problem: in
        synchronous work, the slowest participant sets the pace for thousands of GPUs.
      </p>
      <p>Fabrics fight this in several ways:</p>
      <ul>
        <li><strong>Adaptive routing and packet spraying:</strong> switches send packets of one flow over many paths, picking the least loaded, and the
          receiving NIC puts them back in order. InfiniBand and newer AI Ethernet (such as NVIDIA Spectrum-X and the Ultra Ethernet Consortium&rsquo;s
          specification) do this.</li>
        <li><strong>Congestion control:</strong> InfiniBand is lossless by design, with credit-based flow control: a sender transmits only when the receiver
          has buffer space. RoCE relies on Ethernet mechanisms (priority flow control and ECN marking) to avoid drops, and must be tuned carefully.</li>
        <li><strong>Many smaller flows:</strong> NCCL can split a collective over several channels and queue pairs, giving the hash more flows to spread.</li>
        <li><strong>Placement:</strong> keep a job&rsquo;s heavy traffic under as few switches as possible.</li>
      </ul>
      <Analogy>
        <p>
          A fat tree is a motorway with eight lanes, and ECMP is a rule that assigns each lorry to a lane by the last digit of its number plate.
          With thousands of cars, the lanes fill evenly. With eight lorries in a convoy, two will often share a lane while another lane is empty,
          and the convoy can only arrive together, so everyone waits for the slow lane. Adaptive routing is a traffic officer waving each lorry into
          the emptiest lane.
        </p>
      </Analogy>
      <Quiz
        q="A training step all-reduces gradients across 1,024 GPUs. 1,023 links run at full speed and one link carries two flows at half speed each. Roughly how fast does the all-reduce run?"
        choices={["About 99.9% of full speed", "About 75%", "About 50% of full speed", "It fails and restarts"]}
        answer={2}
        explain="A collective completes when its last piece arrives, and in a ring or tree every step waits for the slowest link. One link at half speed makes every GPU wait, so the step takes about twice as long. That is why AI fabrics care so much about the worst link, not the average one."
      />

      <h2>With this many parts, failure is routine</h2>
      <p>
        Now the second problem. Suppose one GPU, with its memory, board and share of the network, fails on average once every 50,000 hours, about every
        5.7 years. That sounds reliable. But a job on <Tex>{"N"}</Tex> such GPUs fails whenever <em>any</em> of them fails, so it is interrupted about every
      </p>
      <Tex block>{"M_{\\text{job}} \\approx \\frac{M_{\\text{GPU}}}{N} = \\frac{50{,}000\\ \\text{h}}{16{,}384} \\approx 3.1\\ \\text{hours}."}</Tex>
      <p>
        That matches Meta&rsquo;s experience: 419 unexpected interruptions in 54 days is 1,296 hours ÷ 419 ≈ 3.1 hours. Scale the job to 131,072 GPUs at
        the same reliability and it breaks about every 23 minutes. At this size you do not ask <em>whether</em> something will fail during a run, but
        <em> how many times per day</em>.
      </p>
      <p>What actually broke? Meta listed the root causes of those 419 interruptions:</p>
      <Figure title="GPUs and their memory fail the most" caption="Notice that GPUs and their HBM memory cause about half of all interruptions; the network (switches, cables, NICs) is a smaller but steady share. Counts from the Llama 3 paper, 54-day snapshot.">
        <Bars format={(v) => String(v)} items={[
          { label: "Faulty GPU (including NVLink)", value: 148, tone: "clay" },
          { label: "GPU HBM3 memory", value: 72, tone: "clay" },
          { label: "Software bug", value: 54, tone: "plum" },
          { label: "Network switch or cable", value: 35, tone: "ochre" },
          { label: "Host maintenance", value: 32, tone: "blue" },
          { label: "GPU SRAM", value: 19, tone: "clay" },
          { label: "GPU system processor", value: 17, tone: "clay" },
          { label: "Network card (NIC)", value: 7, tone: "ochre" },
          { label: "NCCL watchdog timeouts", value: 7, tone: "plum" },
          { label: "Silent data corruption", value: 6, tone: "clay" },
        ]} />
      </Figure>
      <p>
        Two more lessons hide in that paper. Temperature mattered: throughput varied by 1–2% over the day as the midday heat changed GPU clock speeds.
        And power mattered: when tens of thousands of GPUs pause together for a checkpoint or a collective, the datacenter&rsquo;s draw swings by tens
        of megawatts in an instant, a problem for the power grid that comes back in the next chapter.
      </p>

      <h2>Checkpoints: saving your game</h2>
      <p>
        The basic defence is a <strong>checkpoint</strong>: every so often, every GPU writes its share of the training state (weights, optimizer state,
        data position) to storage. When something fails, the job restarts on healthy machines from the last checkpoint. Everything computed since then
        is lost and must be redone.
      </p>
      <Figure title="Save often, but not too often" caption="Notice the two costs. Each blue save pauses training for C seconds; each failure throws away the clay stretch since the last save, half an interval on average.">
        <Timeline />
      </Figure>
      <p>
        How big is a checkpoint? Remember that training keeps about 16 bytes of state per parameter. For 405 billion parameters that is about 6.5 TB. Meta reported storage that sustained about 2 TB/s
        (peaking at 7 TB/s), so the raw write is a few seconds at best, and in practice saving takes longer because thousands of GPUs must pause in step
        and coordinate.
      </p>
      <p>
        So how often should you save? Too often, and you waste time writing. Too rarely, and each failure throws away a lot of work. With save time{" "}
        <Tex>{" C"}</Tex>, interval <Tex>{"\\tau"}</Tex> and time between failures <Tex>{"M"}</Tex>, the fraction of time lost is about
      </p>
      <Tex block>{"\\text{lost} \\approx \\frac{C}{\\tau} + \\frac{\\tau}{2M}, \\qquad \\tau_{\\text{best}} = \\sqrt{2CM}."}</Tex>
      <p>
        The first term is saving; the second is redoing half an interval per failure. The best interval, found by Young and refined by Daly, balances
        them. Try it by hand: <Tex>{"C = 60"}</Tex> s and <Tex>{"M = 3.1"}</Tex> h = 11,160 s give <Tex>{"\\tau_{\\text{best}} = \\sqrt{2 \\times 60 \\times 11{,}160} \\approx 1{,}157"}</Tex> s,
        about 19 minutes, and a loss of about 60/1,157 + 1,157/22,320 ≈ 10%. Halving the save time cuts the loss to about 7%.
      </p>
      <Figure title="The bigger the cluster, the more it stops" caption="Start at the defaults, then drag the GPU count up. Failures come faster, the best interval shrinks, and the lost time climbs; then shrink the save time and watch it recover.">
        <Reliability />
      </Figure>
      <p>Because the loss grows with the square root of save time, large training systems work hard to make saving nearly free:</p>
      <ul>
        <li><strong>Asynchronous checkpointing:</strong> copy the state to CPU memory in a second or two, let training continue, and drain it to
          storage in the background.</li>
        <li><strong>Sharded writes:</strong> every GPU writes only its own slice, in parallel, so the storage system sees thousands of writers at once.</li>
        <li><strong>In-memory redundancy:</strong> keep a copy of each GPU&rsquo;s state in a neighbour&rsquo;s memory, so a single failure can recover
          without touching storage at all.</li>
      </ul>
      <Code title="the shape of an asynchronous checkpoint (PyTorch distributed checkpoint)">{`import torch.distributed.checkpoint as dcp

state = {"model": model.state_dict(), "optim": optimizer.state_dict(), "step": step}
if step % ckpt_every == 0:
    # Each rank writes its own shard; the copy to CPU is fast,
    # the upload to storage continues while training goes on.
    future = dcp.async_save(state, checkpoint_id=f"ckpt/{step}")`}</Code>

      <h2>After a failure: detect, evict, restart</h2>
      <p>
        Saving is half the story. The other half is how quickly the system notices a failure and gets going again, because restart time also counts as
        lost time. Of Meta&rsquo;s 419 interruptions, only three needed significant manual work; automation handled the rest. A typical loop:
      </p>

      <Figure title="A spare is always waiting" caption="Step through one failure."><SwapTheBroken /></Figure>
      <ol>
        <li><strong>Detect.</strong> A process crashes, a GPU reports an error (for example an uncorrectable memory error), or a collective hangs. NCCL
          watchdogs time out a stuck collective, and flight recorders log which rank was last to arrive, which points at the faulty machine.</li>
        <li><strong>Evict.</strong> The scheduler marks the bad node unhealthy and removes it.</li>
        <li><strong>Replace.</strong> A <strong>hot spare</strong>, a healthy node kept idle on purpose, takes its place. Holding a few percent of
          the cluster in reserve is cheaper than waiting hours for a repair.</li>
        <li><strong>Restart.</strong> All ranks reload the last checkpoint and continue. Fast restarts need container images and model state cached
          close to the GPUs.</li>
      </ol>
      <p>
        Before any of this, new machines go through <strong>burn-in</strong>: hours of stress tests to catch the GPUs that will fail early. During the
        run, monitoring watches for <strong>stragglers</strong>, GPUs that have not died but run slow because of heat, a flaky link or a failing
        component, since in synchronous training a slow GPU costs as much as a dead one.
      </p>
      <Callout kind="warn" title="Silent data corruption">
        The worst faults crash nothing. A marginal chip can return slightly wrong numbers, which Meta and Google have both documented in their fleets.
        The training loss may spike much later, or the model may quietly get worse. Defences include watching loss and gradient-norm spikes, comparing
        results across replicas from time to time, and running known-answer tests on idle machines.
      </Callout>
      <Picture>
        <p>
          A cluster at scale is like a large ship that is always being repaired at sea. Something is always broken somewhere, so the design question is
          not &ldquo;how do we avoid failure?&rdquo; but &ldquo;how little work do we lose, and how fast do we get back to full speed, each time it
          happens?&rdquo; Checkpoints set how much you lose; detection and spares set how fast you recover.
        </p>
      </Picture>

      <h2>Inference fleets fail differently</h2>
      <p>
        Serving is kinder. A training job is one giant synchronous computation, so one failure stops everything. An inference fleet is many independent
        <strong> replicas</strong>, each a copy of the model on its own group of GPUs. When one fails, the load balancer sends its traffic elsewhere and the
        fleet loses a few percent of capacity, not the whole service. The in-flight requests on that replica must be retried, and their KV caches are
        lost and must be rebuilt by prefill.
      </p>
      <p>
        Rack-scale systems change the arithmetic. If one replica spans a whole NVL72 rack for a huge MoE model, one bad tray can take 72 GPUs out of
        service. This is the <strong>blast radius</strong> trade-off: bigger replicas are faster and use memory better, but each failure removes a larger
        slice of capacity. Capacity plans, as in <em>Capacity planning and cost</em>, add spare replicas to cover that.
      </p>
      <DataTable head={["", "Training job", "Inference fleet"]} rows={[
        ["Unit of failure", "the whole synchronous job", "one replica"],
        ["Effect of one GPU failure", "every GPU stops, roll back to checkpoint", "lose that replica's capacity; retry its requests"],
        ["Main defence", "fast checkpoints, spares, fast restart", "replication, load balancing, spare capacity"],
        ["What hurts most", "stragglers and long restarts", "large replicas (big blast radius) and slow cold starts"],
      ]} />
      <Quiz
        q="A team doubles the number of GPUs in a training job without changing hardware or software. What happens to the best checkpoint interval?"
        choices={[
          "It doubles, because there are more GPUs to save",
          "It stays the same",
          "It shrinks by about √2 (about 30% shorter), because failures come twice as often",
          "It halves exactly",
        ]}
        answer={2}
        explain="Doubling GPUs halves M, the time between job interruptions. Since τ_best = √(2CM), the best interval shrinks by √2 if the save time C stays the same. The lost fraction at the best interval, about √(2C/M), grows by √2 too, which is why big runs invest in faster checkpointing."
      />

      <Recap items={[
        <>An AI cluster has three networks: NVLink scale-up, a backend fabric with one NIC per GPU (InfiniBand or RoCE, using RDMA), and a frontend for storage and control.</>,
        <>A leaf-spine <strong>fat tree</strong> of k-port switches holds k²/2 GPUs in two tiers and k³/4 in three; upper tiers are often <strong>oversubscribed</strong> to save cost.</>,
        <>Place traffic to match the bandwidth hierarchy (Meta: full bisection inside 3,072-GPU pods, 1:7 between pods); <strong>rails</strong> give same-number GPUs a one-hop path.</>,
        <>A collective runs at the speed of its <strong>slowest link</strong>, so ECMP hash collisions and stragglers matter; adaptive routing and congestion control fight them.</>,
        <>Job MTBF ≈ GPU MTBF ÷ N: about 3 hours for 16K GPUs. Checkpoint every √(2CM) and make saving, detection and restart fast.</>,
      ]} />
      <p>
        Next: <em>Energy, power and total cost</em>, because a machine of this size has to be fed with electricity, cooled and paid for.
      </p>
    </>
  );
}
