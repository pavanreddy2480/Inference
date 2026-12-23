"use client";
import { useState } from "react";
import {
  Callout, Figure, Slider, Tex, Code, DataTable, Term, Analogy, Picture, Recap, Quiz, Stats, Choice, Svg, Label, Stepper,
  palette, type Tone,
} from "@/components/kit";
import { Picture3D } from "@/components/kit/picture3d";
import { motion } from "motion/react";

/* ----------------------------------------------------------------------------
 * The one small widget: the alpha-beta cost of a ring all-reduce.
 * Per-step latencies (alpha) are assumed round numbers, labelled as such.
 * ------------------------------------------------------------------------- */
const LINKS = {
  nvlink: { label: "NVLink (H100)", beta: 450, alpha: 1.5 },
  pcie: { label: "PCIe Gen5", beta: 64, alpha: 3 },
  ib: { label: "InfiniBand 400 Gb/s", beta: 50, alpha: 5 },
} as const;
type LinkId = keyof typeof LINKS;

function fmtBytes(b: number) {
  if (b >= 1 << 30) return `${(b / (1 << 30)).toFixed(1)} GiB`;
  if (b >= 1 << 20) return `${(b / (1 << 20)).toFixed(1)} MiB`;
  if (b >= 1024) return `${(b / 1024).toFixed(0)} KiB`;
  return `${b.toFixed(0)} B`;
}
function fmtTime(us: number) {
  if (us >= 1000) return `${(us / 1000).toFixed(2)} ms`;
  return `${us.toFixed(us < 10 ? 2 : 1)} µs`;
}

function AlphaBeta() {
  const [exp, setExp] = useState(17); // 2^17 B = 128 KiB, a decode-sized message
  const [n, setN] = useState(8);
  const [link, setLink] = useState<LinkId>("nvlink");
  const L = LINKS[link];
  const S = 2 ** exp;
  const lat = 2 * (n - 1) * L.alpha; // µs
  const bw = ((2 * (n - 1)) / n) * S / (L.beta * 1e9) * 1e6; // µs
  const crossover = n * L.alpha * 1e-6 * L.beta * 1e9; // bytes
  const latShare = lat / (lat + bw);
  return (
    <div>
      <Choice value={link} onChange={setLink} options={(Object.keys(LINKS) as LinkId[]).map((k) => ({ value: k, label: LINKS[k].label }))} />
      <div className="mt-3 space-y-2">
        <Slider label="Message size per GPU" value={exp} min={10} max={32} onChange={setExp} format={(v) => fmtBytes(2 ** v)} />
        <Slider label="GPUs in the ring" value={n} min={2} max={64} onChange={setN} />
      </div>
      <Stats items={[
        ["Latency term 2(N−1)α", fmtTime(lat)],
        ["Bandwidth term", fmtTime(bw)],
        ["Total", fmtTime(lat + bw)],
        ["Dominated by", latShare > 0.5 ? `latency (${(latShare * 100).toFixed(0)}%)` : `bandwidth (${((1 - latShare) * 100).toFixed(0)}%)`],
        ["Crossover size N·α·β", fmtBytes(crossover)],
      ]} />
      <p className="mt-2 font-sans text-xs text-muted">
        Assumed per-step latency α: {LINKS.nvlink.alpha} µs on NVLink, {LINKS.pcie.alpha} µs on PCIe, {LINKS.ib.alpha} µs on InfiniBand (round numbers for illustration).
        Bandwidth β is the per-direction peak; real transfers reach roughly 80–90% of it.
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Figures. Shared toy vectors: A, B, C, D hold ones, tens, hundreds, thousands.
 * ------------------------------------------------------------------------- */
const TOY = [[1, 2, 3, 4], [10, 20, 30, 40], [100, 200, 300, 400], [1000, 2000, 3000, 4000]];
const GPUS = ["A", "B", "C", "D"];
type Cell = { v?: number; t?: Tone };

/** One GPU's vector as a row of cells. Sage = summed, blue = copied, grey = own data, dashed = empty. */
function CellRow({ x, y, cells, w = 34, h = 20, name }: { x: number; y: number; cells: Cell[]; w?: number; h?: number; name?: string }) {
  return (
    <g>
      {name && <Label x={x - 6} y={y + h / 2 + 4} anchor="end" size={11} tone="ink" bold>{name}</Label>}
      {cells.map((c, i) => (
        <g key={i}>
          <motion.rect x={x + i * w} y={y} width={w - 3} height={h} rx={3} initial={false}
            animate={{ fill: c.t ? palette[c.t] : palette.sunken, fillOpacity: c.t ? 0.3 : 1 }}
            stroke={c.v === undefined ? palette.line : c.t ? palette[c.t] : palette.line} strokeWidth={1}
            strokeDasharray={c.v === undefined ? "3 2" : undefined} />
          {c.v !== undefined && <text x={x + i * w + (w - 3) / 2} y={y + h / 2 + 4} textAnchor="middle" fontSize={11} fill={palette.ink}>{c.v}</text>}
        </g>
      ))}
    </g>
  );
}

const own = (r: number, c: number): Cell => ({ v: TOY[r][c] });
const SUM = [1111, 2222, 3333, 4444];
const PANELS: { name: string; note: string; before: (r: number, c: number) => Cell; after: (r: number, c: number) => Cell }[] = [
  { name: "Broadcast", note: "A's vector copied to all", before: own, after: (r, c) => (r === 0 ? own(0, c) : { v: TOY[0][c], t: "blue" }) },
  { name: "All-to-all", note: "the table is transposed", before: own, after: (r, c) => (r === c ? own(c, r) : { v: TOY[c][r], t: "blue" }) },
  { name: "Reduce-scatter", note: "each GPU gets ¼ of the sum", before: own, after: (r, c) => (r === c ? { v: SUM[c], t: "sage" } : {}) },
  { name: "All-gather", note: "everyone's piece, everywhere", before: (r, c) => (r === c ? own(r, c) : {}), after: (r, c) => (r === c ? own(c, c) : { v: TOY[c][c], t: "blue" }) },
  { name: "All-reduce", note: "= reduce-scatter, then all-gather", before: own, after: (_r, c) => ({ v: SUM[c], t: "sage" }) },
];

function FiveCollectives() {
  const PW = 330, PH = 142;
  return (
    <Svg w={660} h={3 * PH + 34} label="The five collectives on four GPUs A to D, each shown before and after">
      {PANELS.map((p, k) => {
        const ox = (k % 2) * PW, oy = Math.floor(k / 2) * PH;
        const hl = k >= 2 && k <= 4;
        return (
          <g key={p.name} transform={`translate(${ox} ${oy})`}>
            <rect x={4} y={4} width={PW - 12} height={PH - 10} rx={10} fill="none" stroke={hl ? palette.sage : palette.line} strokeWidth={hl ? 1.4 : 0.8} />
            <Label x={16} y={24} anchor="start" size={13} tone="ink" bold>{p.name}</Label>
            <Label x={PW - 18} y={24} anchor="end" size={11}>{p.note}</Label>
            <Label x={89} y={42} size={11}>before</Label>
            <Label x={248} y={42} size={11}>after</Label>
            {GPUS.map((g, r) => (
              <g key={g}>
                <CellRow x={28} y={48 + r * 21} h={18} w={31} name={g} cells={[0, 1, 2, 3].map((c) => p.before(r, c))} />
                <CellRow x={186} y={48 + r * 21} h={18} w={31} cells={[0, 1, 2, 3].map((c) => p.after(r, c))} />
              </g>
            ))}
            <line x1={156} y1={88} x2={180} y2={88} stroke={palette.muted} strokeWidth={1.8} markerEnd="url(#arrow)" />
          </g>
        );
      })}
      <g transform={`translate(${PW} ${2 * PH})`}>
        <Label x={20} y={30} anchor="start" size={12} tone="ink" bold>Read the middle row, then the bottom-left:</Label>
        <Label x={20} y={52} anchor="start" size={12}>reduce-scatter leaves ¼ of the sum on each GPU,</Label>
        <Label x={20} y={70} anchor="start" size={12}>all-gather shares the quarters, and together</Label>
        <Label x={20} y={88} anchor="start" size={12}>they give the all-reduce.</Label>
      </g>
      <g transform={`translate(16 ${3 * PH + 10})`}>
        <rect width={12} height={12} rx={2} fill={palette.sunken} stroke={palette.line} /><Label x={18} y={10} anchor="start" size={11}>own data</Label>
        <rect x={110} width={12} height={12} rx={2} fill={palette.blue} fillOpacity={0.3} stroke={palette.blue} /><Label x={128} y={10} anchor="start" size={11}>copied in</Label>
        <rect x={220} width={12} height={12} rx={2} fill={palette.sage} fillOpacity={0.3} stroke={palette.sage} /><Label x={238} y={10} anchor="start" size={11}>summed</Label>
        <rect x={320} width={12} height={12} rx={2} fill="none" stroke={palette.line} strokeDasharray="3 2" /><Label x={338} y={10} anchor="start" size={11}>empty</Label>
      </g>
    </Svg>
  );
}

/* ---------------------------- naive star all-reduce ---------------------------- */
function StarPanel({ cx, cy, inward, title }: { cx: number; cy: number; inward: boolean; title: string }) {
  const R = 100;
  const pts = Array.from({ length: 7 }, (_, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 7;
    return [+(cx + R * Math.cos(a)).toFixed(1), +(cy + R * Math.sin(a)).toFixed(1), a] as const;
  });
  return (
    <g>
      <Label x={cx} y={cy - R - 32} size={13} tone="ink" bold>{title}</Label>
      {/* idle links between the outer GPUs */}
      {pts.map(([x, y], i) => {
        const [x2, y2] = pts[(i + 1) % 7];
        return <line key={`i${i}`} x1={x} y1={y} x2={x2} y2={y2} stroke={palette.line} strokeWidth={1} strokeDasharray="3 3" />;
      })}
      {pts.map(([x, y, a], i) => {
        const r0 = 26, r1 = R - 18;
        const ax = (r: number) => +(cx + r * Math.cos(a)).toFixed(1), ay = (r: number) => +(cy + r * Math.sin(a)).toFixed(1);
        const [x1, y1, x2, y2] = inward ? [ax(r1), ay(r1), ax(r0), ay(r0)] : [ax(r0), ay(r0), ax(r1), ay(r1)];
        return (
          <g key={i}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={palette.clay} strokeWidth={3} markerEnd="url(#arrow)" />
            <circle cx={x} cy={y} r={15} fill={palette.card} stroke={palette.line} strokeWidth={1.2} />
            <text x={x} y={y + 4} textAnchor="middle" fontSize={11} fill={palette.muted}>{"BCDEFGH"[i]}</text>
          </g>
        );
      })}
      <circle cx={cx} cy={cy} r={22} fill={palette.clay} fillOpacity={0.2} stroke={palette.clay} strokeWidth={3} />
      <text x={cx} y={cy + 5} textAnchor="middle" fontSize={14} fontWeight={700} fill={palette.ink}>A</text>
      <Label x={cx} y={cy + R + 28} size={12} tone="clay" bold>{inward ? "7 × 1 GB in" : "7 × 1 GB out"}</Label>
    </g>
  );
}

function NaiveStar() {
  const X0 = 60, S = 560 / 35; // px per ms
  return (
    <Svg w={660} h={414} label="Naive all-reduce on eight GPUs: seven GPUs send 1 GB each into GPU A, then A sends the sum back out">
      <StarPanel cx={170} cy={150} inward title="Phase 1: everyone sends to A" />
      <StarPanel cx={490} cy={150} inward={false} title="Phase 2: A sends the sum back" />
      <Label x={330} y={150} size={11}>then</Label>
      <Label x={330} y={304} size={11}>dashed links between the other GPUs: mostly idle</Label>
      <g transform="translate(0 330)">
        <Label x={X0} y={0} anchor="start" size={12} tone="ink" bold>A's link at 450 GB/s</Label>
        <rect x={X0} y={10} width={+(15.6 * S).toFixed(1)} height={24} rx={4} fill={palette.clay} fillOpacity={0.35} stroke={palette.clay} />
        <rect x={+(X0 + 15.6 * S).toFixed(1)} y={10} width={+(15.6 * S).toFixed(1)} height={24} rx={4} fill={palette.clay} fillOpacity={0.6} stroke={palette.clay} />
        <Label x={+(X0 + 7.8 * S).toFixed(1)} y={27} size={12} tone="ink">in: 15.6 ms</Label>
        <Label x={+(X0 + 23.4 * S).toFixed(1)} y={27} size={12} tone="ink">out: 15.6 ms</Label>
        <Label x={+(X0 + 31.2 * S + 8).toFixed(1)} y={27} anchor="start" size={12} tone="clay" bold>≈ 31 ms</Label>
        {[0, 10, 20, 30].map((t) => <Label key={t} x={+(X0 + t * S).toFixed(1)} y={52} size={11}>{t} ms</Label>)}
      </g>
    </Svg>
  );
}

/* ---------------------------- ring all-reduce, 6 rounds ---------------------------- */
type RingFrame = { cells: Cell[][]; sends: { from: number; chunk: number; v: number }[] };
function ringFrames(): RingFrame[] {
  const vals = TOY.map((r) => r.slice());
  const done = (v: number) => SUM.includes(v);
  const snap = (recv: Set<string>): Cell[][] => vals.map((row, g) => row.map((v, c) => ({
    v, t: done(v) ? "sage" : recv.has(`${g}-${c}`) || v !== TOY[g][c] ? "blue" : undefined,
  } as Cell)));
  const out: RingFrame[] = [{ cells: snap(new Set()), sends: [] }];
  for (let r = 1; r <= 6; r++) {
    const sends = [0, 1, 2, 3].map((g) => {
      const chunk = r <= 3 ? (((g - (r - 1)) % 4) + 4) % 4 : (((g + 1 - (r - 4)) % 4) + 4) % 4;
      return { from: g, chunk, v: vals[g][chunk] };
    });
    const recv = new Set<string>();
    sends.forEach(({ from, chunk, v }) => {
      const to = (from + 1) % 4;
      vals[to][chunk] = r <= 3 ? vals[to][chunk] + v : v;
      recv.add(`${to}-${chunk}`);
    });
    out.push({ cells: snap(recv), sends });
  }
  return out;
}
const RING = ringFrames();
// row positions: A top, B right, C bottom, D left (clockwise ring)
const RPOS: [number, number][] = [[240, 40], [430, 130], [240, 220], [50, 130]];
const RW = 40;

function RingView({ step }: { step: number }) {
  const fr = RING[step];
  // arrows: A→B, B→C, C→D, D→A drawn between row ends
  const arrows: [number, number, number, number, number, number][] = [
    [405, 55, 470, 124, 480, 85], [470, 158, 405, 226, 480, 200], [235, 226, 170, 158, 160, 200], [170, 124, 235, 55, 160, 85],
  ];
  return (
    <Svg w={640} h={290} label="Four GPUs on a ring, each holding four chunks; one chunk crosses every link in every round">
      <Label x={20} y={20} anchor="start" size={12} tone="ink" bold>
        {step === 0 ? "Start" : step <= 3 ? `Reduce-scatter, round ${step} of 3` : `All-gather, round ${step} (${step - 3} of 3)`}
      </Label>
      {[0, 1, 2, 3].map((g) => (
        <g key={g}>
          <CellRow x={RPOS[g][0]} y={RPOS[g][1]} w={RW} h={22} name={GPUS[g]} cells={fr.cells[g]} />
        </g>
      ))}
      {[0, 1, 2, 3].map((g) => {
        const [x1, y1, x2, y2, lx, ly] = arrows[g];
        const s = fr.sends[g];
        return (
          <g key={`a${g}`}>
            <motion.line x1={x1} y1={y1} x2={x2} y2={y2} stroke={s ? palette.clay : palette.line} strokeWidth={s ? 2.4 : 1.2}
              markerEnd="url(#arrow)" initial={false} animate={{ opacity: s ? 1 : 0.5 }} />
            {s && (
              <motion.g key={`${step}-${g}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>
                <rect x={lx - 30} y={ly - 12} width={60} height={18} rx={9} fill={palette.card} stroke={palette.clay} strokeWidth={1} />
                <text x={lx} y={ly + 1} textAnchor="middle" fontSize={11} fill={palette.clay} fontWeight={600}>{`#${s.chunk + 1}: ${s.v}`}</text>
              </motion.g>
            )}
          </g>
        );
      })}
      <g transform="translate(20 270)">
        <rect width={12} height={12} rx={2} fill={palette.blue} fillOpacity={0.3} stroke={palette.blue} /><Label x={18} y={10} anchor="start" size={11}>partial sum or just received</Label>
        <rect x={210} width={12} height={12} rx={2} fill={palette.sage} fillOpacity={0.3} stroke={palette.sage} /><Label x={228} y={10} anchor="start" size={11}>complete sum</Label>
        <Label x={340} y={10} anchor="start" size={11}>label on a link = chunk number : value sent</Label>
      </g>
    </Svg>
  );
}

const RING_STEPS = [
  { title: "Start: four vectors, four chunks each", text: <>Each GPU sends only to its right-hand neighbour: A → B → C → D → A.</> },
  { title: "Round 1: every link carries one chunk", text: <>A sends chunk 1 to B (11), B sends chunk 2 to C (220), C sends chunk 3 to D (3300), D sends chunk 4 to A (4004). The receiver adds.</> },
  { title: "Round 2: forward what you just received", text: <>Each GPU passes on the partial sum it got last round, so the sums grow: 3303, 4044, 111, 2220.</> },
  { title: "Round 3: one finished chunk per GPU", text: <>A holds 2222, B 3333, C 4444, D 1111. That is a reduce-scatter, after N − 1 = 3 rounds.</> },
  { title: "Round 4: all-gather begins", text: <>The finished chunks travel the same way, but now the receiver overwrites instead of adding.</> },
  { title: "Round 5", text: <>Every GPU now holds three of the four finished chunks.</> },
  { title: "Round 6: done", text: <>Every GPU holds [1111, 2222, 3333, 4444] after 2(N − 1) = 6 rounds, and every link was busy in every round.</> },
];

function RingRounds() {
  return <Stepper steps={RING_STEPS} render={(s) => <RingView step={s} />} />;
}

/* ---------------------------- alpha-beta, two regimes ---------------------------- */
function TwoRegimes() {
  const X0 = 70, X1 = 620, Y0 = 290, Y1 = 30;
  const lx = (b: number) => +(X0 + ((Math.log2(b) - 10) / 20) * (X1 - X0)).toFixed(1); // 1 KiB .. 1 GiB
  const ly = (s: number) => +(Y0 - ((Math.log10(s) + 6) / 4) * (Y0 - Y1)).toFixed(1); // 1 µs .. 10 ms
  const a = 1.5e-6, B = 450e9, N = 8;
  const ring = (b: number) => 2 * (N - 1) * a + (2 * (N - 1) / N) * b / B;
  const nvls = (b: number) => 2 * a + b / B;
  const path = (f: (b: number) => number) => Array.from({ length: 81 }, (_, i) => 2 ** (10 + i / 4)).map((b, i) => `${i ? "L" : "M"}${lx(b)} ${ly(f(b))}`).join(" ");
  const knee = N * a * B; // ≈ 5.4 MB
  return (
    <Svg w={660} h={340} label="Log-log plot of ring all-reduce time against message size on 8 GPUs over NVLink, flat then rising">
      {[1, 1e1, 1e2, 1e3, 1e4].map((us, i) => (
        <g key={us}>
          <line x1={X0} x2={X1} y1={ly(us * 1e-6)} y2={ly(us * 1e-6)} stroke={palette.line} strokeWidth={0.5} />
          <Label x={X0 - 6} y={ly(us * 1e-6) + 4} anchor="end" size={11}>{["1 µs", "10 µs", "100 µs", "1 ms", "10 ms"][i]}</Label>
        </g>
      ))}
      {[[10, "1 KiB"], [15, "32 KiB"], [20, "1 MiB"], [25, "32 MiB"], [30, "1 GiB"]].map(([p, s]) => (
        <g key={s as string}>
          <line x1={lx(2 ** (p as number))} x2={lx(2 ** (p as number))} y1={Y1} y2={Y0} stroke={palette.line} strokeWidth={0.5} />
          <Label x={lx(2 ** (p as number))} y={Y0 + 16} size={11}>{s}</Label>
        </g>
      ))}
      <Label x={(X0 + X1) / 2} y={Y0 + 34} size={11}>message size (log)</Label>
      <path d={path(nvls)} fill="none" stroke={palette.plum} strokeWidth={1.8} strokeDasharray="6 4" />
      <path d={path(ring)} fill="none" stroke={palette.clay} strokeWidth={2.4} />
      <Label x={lx(2 ** 11)} y={ly(21e-6) - 10} anchor="start" size={12} tone="clay" bold>ring, 8 GPUs: flat at 2(N−1)α ≈ 21 µs</Label>
      <Label x={lx(2 ** 11)} y={ly(3e-6) + 18} anchor="start" size={11} tone="plum">fewer steps (one-shot, NVLS): ≈ 2α, lower floor</Label>
      <line x1={lx(knee)} x2={lx(knee)} y1={ly(42e-6) - 4} y2={Y0} stroke={palette.plum} strokeWidth={1} strokeDasharray="3 3" />
      <circle cx={lx(knee)} cy={ly(ring(knee))} r={4} fill={palette.plum} />
      <Label x={lx(knee) - 6} y={ly(42e-6) - 10} anchor="end" size={11} tone="plum">knee S* = N·α·β ≈ 5 MB</Label>
      <Label x={lx(2 ** 23.6)} y={ly(ring(2 ** 26)) - 14} anchor="end" size={11} tone="clay">bandwidth-bound:</Label>
      <Label x={lx(2 ** 23.6)} y={ly(ring(2 ** 26))} anchor="end" size={11} tone="clay">≈ 2S/β</Label>
      <circle cx={lx(131072)} cy={ly(ring(131072))} r={6} fill={palette.ochre} stroke={palette.card} strokeWidth={1.5} />
      <Label x={lx(131072)} y={ly(ring(131072)) + 22} size={11} tone="ochre" bold>decode TP all-reduce, 128 KiB</Label>
      <Label x={lx(131072)} y={ly(ring(131072)) + 36} size={11} tone="ochre">latency-bound</Label>
      <circle cx={lx(1e9)} cy={ly(ring(1e9))} r={6} fill={palette.blue} stroke={palette.card} strokeWidth={1.5} />
      <Label x={lx(1e9) - 10} y={ly(ring(1e9)) + 4} anchor="end" size={11} tone="blue" bold>training bucket, 1 GB: 3.9 ms</Label>
    </Svg>
  );
}

/* ---------------------------- ring vs tree vs NVLS ---------------------------- */
function Node({ x, y, n }: { x: number; y: number; n: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={11} fill={palette.card} stroke={palette.ink} strokeWidth={1.2} />
      <text x={x} y={y + 4} textAnchor="middle" fontSize={11} fill={palette.ink}>{n}</text>
    </g>
  );
}
/** A line between two points shortened by r at both ends, offset sideways by off. */
function Link({ a, b, off = 0, tone, r = 14 }: { a: [number, number]; b: [number, number]; off?: number; tone: Tone; r?: number }) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
  const ox = -uy * off, oy = ux * off;
  return <line x1={+(a[0] + ux * r + ox).toFixed(1)} y1={+(a[1] + uy * r + oy).toFixed(1)} x2={+(b[0] - ux * r + ox).toFixed(1)} y2={+(b[1] - uy * r + oy).toFixed(1)}
    stroke={palette[tone]} strokeWidth={1.6} markerEnd="url(#arrow)" />;
}

function RingTreeNvls() {
  const ring = Array.from({ length: 8 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 4;
    return [+(110 + 70 * Math.cos(a)).toFixed(1), +(130 + 70 * Math.sin(a)).toFixed(1)] as [number, number];
  });
  const tree: [number, number][] = [[330, 62], [285, 112], [375, 112], [262, 162], [308, 162], [352, 162], [398, 162], [262, 212]];
  const parent = [-1, 0, 0, 1, 1, 2, 2, 3];
  const nv = Array.from({ length: 8 }, (_, i) => [458 + i * 24, 210] as [number, number]);
  const Cap = ({ x, l1, l2 }: { x: number; l1: string; l2: string }) => (
    <g><Label x={x} y={258} size={12} tone="ink" bold>{l1}</Label><Label x={x} y={275} size={11}>{l2}</Label></g>
  );
  return (
    <Svg w={660} h={290} label="The same eight GPUs routed three ways: ring, binary tree and NVLink SHARP through the switch">
      <Label x={110} y={24} size={13} tone="ink" bold>Ring</Label>
      <Label x={330} y={24} size={13} tone="ink" bold>Tree</Label>
      <Label x={550} y={24} size={13} tone="ink" bold>NVLS (in-switch)</Label>
      {ring.map((p, i) => <Link key={i} a={p} b={ring[(i + 1) % 8]} tone="clay" />)}
      {ring.map((p, i) => <Node key={i} x={p[0]} y={p[1]} n={i} />)}
      <Cap x={110} l1="2(N−1) = 14 steps" l2="each GPU sends ≈ 2S" />
      {tree.map((p, i) => parent[i] >= 0 && (
        <g key={i}><Link a={p} b={tree[parent[i]]} off={-3.5} tone="sage" /><Link a={tree[parent[i]]} b={p} off={-3.5} tone="blue" /></g>
      ))}
      {tree.map((p, i) => <Node key={i} x={p[0]} y={p[1]} n={i} />)}
      <Label x={290} y={205} anchor="start" size={11} tone="sage">↑ reduce</Label>
      <Label x={290} y={221} anchor="start" size={11} tone="blue">↓ broadcast</Label>
      <Cap x={330} l1="≈ 2·log₂8 = 6 steps" l2="up the tree, then down" />
      <rect x={480} y={56} width={140} height={44} rx={8} fill={palette.plum} fillOpacity={0.15} stroke={palette.plum} strokeWidth={1.5} />
      <Label x={550} y={76} size={12} tone="ink" bold>NVSwitch</Label>
      <Label x={550} y={92} size={12} tone="plum" bold>+ adds in the switch</Label>
      {nv.map((p, i) => (
        <g key={i}>
          <line x1={p[0] - 4} y1={p[1] - 14} x2={p[0] - 4} y2={104} stroke={palette.sage} strokeWidth={1.4} markerEnd="url(#arrow)" />
          <line x1={p[0] + 4} y1={104} x2={p[0] + 4} y2={p[1] - 14} stroke={palette.blue} strokeWidth={1.4} markerEnd="url(#arrow)" />
          <Node x={p[0]} y={p[1]} n={i} />
        </g>
      ))}
      <Label x={516} y={238} size={11} tone="sage">↑ S each</Label>
      <Label x={588} y={238} size={11} tone="blue">↓ sum</Label>
      <Cap x={550} l1="≈ 2 steps" l2="the switch does the adding" />
    </Svg>
  );
}

/* ---------------------------- ring vs one-shot timeline ---------------------------- */
function OneShotVsRing() {
  const X0 = 90, S = 22; // px per µs
  const a = 1.5, d = 0.036;
  const lat = (x: number, y: number, w: number, k: string) => <rect key={k} x={+x.toFixed(1)} y={y} width={+(w - 0.6).toFixed(1)} height={26} rx={2} fill={palette.ochre} fillOpacity={0.45} stroke={palette.ochre} strokeWidth={0.6} />;
  const dat = (x: number, y: number, w: number, k: string) => <rect key={k} x={+x.toFixed(1)} y={y} width={+Math.max(2, w).toFixed(1)} height={26} rx={1} fill={palette.blue} fillOpacity={0.8} />;
  return (
    <Svg w={640} h={250} label="Timelines for a 128 KiB all-reduce on 8 GPUs: ring takes 14 steps, one-shot takes one synchronisation and one wider data block">
      <Label x={X0 - 10} y={50} anchor="end" size={12} tone="ink" bold>ring</Label>
      <Label x={X0 - 10} y={64} anchor="end" size={11}>14 steps</Label>
      {Array.from({ length: 14 }).flatMap((_, i) => {
        const x = X0 + i * (a + d) * S;
        return [lat(x, 40, a * S, `l${i}`), dat(x + a * S - 1, 40, d * S, `d${i}`)];
      })}
      <Label x={+(X0 + 14 * (a + d) * S + 6).toFixed(1)} y={58} anchor="start" size={12} tone="ink" bold>≈ 21 µs</Label>
      <Label x={X0 + 16} y={30} anchor="start" size={11}>each step: 1.5 µs latency + 0.04 µs of data (16 KiB)</Label>
      <Label x={X0 - 10} y={124} anchor="end" size={12} tone="ink" bold>one-shot</Label>
      <Label x={X0 - 10} y={138} anchor="end" size={11}>1 step</Label>
      {lat(X0, 114, a * S, "ls")}
      {dat(X0 + a * S, 114, 2 * S, "ds")}
      <Label x={+(X0 + a * S + 2 * S + 6).toFixed(1)} y={132} anchor="start" size={12} tone="ink" bold>≈ 3.5 µs</Label>
      <Label x={X0} y={160} anchor="start" size={11}>1 sync, then read all 7 peers: 7 × 128 KiB ≈ 2 µs</Label>
      <Label x={X0} y={178} anchor="start" size={12} tone="clay" bold>7× more bytes, 14× fewer steps</Label>
      <line x1={X0} x2={X0 + 22 * S} y1={192} y2={192} stroke={palette.line} />
      {[0, 5, 10, 15, 20].map((t) => <Label key={t} x={X0 + t * S} y={208} size={11}>{t} µs</Label>)}
      <g transform="translate(90 226)">
        <rect width={12} height={12} rx={2} fill={palette.ochre} fillOpacity={0.45} stroke={palette.ochre} /><Label x={18} y={10} anchor="start" size={11}>latency</Label>
        <rect x={90} width={12} height={12} rx={2} fill={palette.blue} fillOpacity={0.8} /><Label x={108} y={10} anchor="start" size={11}>data</Label>
      </g>
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Llama 3 70B split across eight GPUs has a strange rhythm. Each GPU works on its own slice of a layer, and then all eight stop and do the same
        thing: each holds a vector of 8,192 partial sums, and each needs the <em>total</em> of all eight vectors before it can go on. Then the next layer,
        and the same again. That happens 160 times for every token the model writes.
      </p>
      <p>
        Why partial sums? Take one output of a matrix multiply, 1×5 + 2×6 + 3×7 + 4×8 = 70. Let GPU 0 do the first two products and GPU 1 the last two. GPU 0 gets 17 and GPU 1 gets 53.
        Neither number is any use alone. They must add them, and both need the answer, 70, to start the next layer.
      </p>
      <p>
        In the last chapter you met the wires. This chapter is about the conversations that run over them. Group conversations
        like “everyone add up your vectors and everyone get the answer” are called <strong>collectives</strong>, and almost every multi-GPU trick in the
        rest of this part is built from four or five of them. You will learn what each one does with a toy example you can check by hand, how the
        classic <strong>ring</strong> algorithm makes the most common one fast, a two-term formula that predicts how long any collective takes, why the
        small messages of decode behave completely differently from the big messages of training, and what NVIDIA’s library <strong>NCCL</strong> does under the hood.
      </p>

      <h2>Talking as a group</h2>
      <p>
        The simplest way for two GPUs to exchange data is <strong>point-to-point</strong>: GPU 0 calls <code>send</code>, GPU 1 calls <code>recv</code>,
        and a buffer moves from one to the other. That is enough when one GPU does the first layers of a model and hands its result to the GPU that does the rest.
      </p>
      <p>
        A <strong>collective</strong> is different: every GPU in a group calls the same operation at the same time, each one puts something in, and each
        one gets something out. The group is fixed in advance and every member is numbered; that number is its <strong>rank</strong> (rank 0, rank 1, …).
        Because the library sees the whole group at once, it can choose a clever route for the data instead of letting everyone shout at once.
      </p>
      <p>
        We will use one tiny example through the whole chapter. Four GPUs, called A, B, C and D, each hold a vector of four numbers:
      </p>
      <DataTable
        head={["GPU", "Its vector", ""]}
        rows={[
          ["A", "[1, 2, 3, 4]", "ones"],
          ["B", "[10, 20, 30, 40]", "tens"],
          ["C", "[100, 200, 300, 400]", "hundreds"],
          ["D", "[1000, 2000, 3000, 4000]", "thousands"],
        ]}
      />
      <p>
        The numbers are chosen so you can always read off who contributed: <code>3303</code> means “D’s and A’s third numbers have been added, B’s and
        C’s have not”. The sum of all four vectors is <code>[1111, 2222, 3333, 4444]</code>.
      </p>

      <h2>Five collectives and where inference uses them</h2>
      <p>Here is what each collective does to the toy vectors. “Reduce” means combine element by element, almost always by adding.</p>
      <p>
        The last column names three ways to cut up a model. The next lesson explains each in full; for now one line is enough. <strong>Tensor parallelism</strong> cuts every layer into slices, one per GPU.{" "}
        <strong>Pipeline parallelism</strong> gives each GPU some of the layers. <strong>Expert parallelism</strong> puts different experts of a mixture-of-experts (MoE) model on different GPUs.
      </p>
      <DataTable
        head={["Collective", "What each GPU ends up with", "In inference"]}
        rows={[
          [<strong key="b">Broadcast</strong>, "A copy of one rank’s vector (say A’s [1, 2, 3, 4]) on every GPU", "Rank 0 sends the batch’s token ids or scheduling decisions to the other workers"],
          [<strong key="ag">All-gather</strong>, "Everyone’s pieces glued together: if A holds [1], B holds [20], C holds [300], D holds [4000], all end with [1, 20, 300, 4000]", "Assembling a vocabulary-split output layer into full logits"],
          [<strong key="rs">Reduce-scatter</strong>, "One quarter of the sum each: A gets [1111], B gets [2222], C gets [3333], D gets [4444]", "The first half of a fast all-reduce, as you will see below"],
          [<strong key="ar">All-reduce</strong>, "The whole sum [1111, 2222, 3333, 4444] on every GPU", "Tensor parallelism: twice per transformer layer"],
          [<strong key="a2a">All-to-all</strong>, "A different piece from every GPU: A’s k-th number goes to the k-th GPU, and so on, like transposing a 4×4 table", "Expert parallelism: sending tokens to the GPUs that hold their experts, and back"],
        ]}
      />
      <Figure title="Five ways for GPUs to share" caption={<>Notice that reduce-scatter leaves one finished quarter of the sum on each GPU, and that sharing those quarters (all-gather) produces exactly the all-reduce.</>}>
        <FiveCollectives />
      </Figure>
      <p>
        Look at the reduce-scatter and the all-gather rows together. If every GPU first gets one quarter of the sum (reduce-scatter) and then everyone
        shares their quarter (all-gather), every GPU ends up with the whole sum. So
      </p>
      <Tex block>{"\\text{all-reduce} = \\text{reduce-scatter} + \\text{all-gather}"}</Tex>
      <p>
        That identity is not a curiosity. It is exactly how the fastest all-reduce algorithm works, and it is why engines sometimes replace one
        all-reduce with its two halves and do useful work in between.
      </p>
      <Quiz
        q="An MoE layer must send each token to whichever GPU holds the expert the router picked, and different tokens go to different GPUs. Which collective is that?"
        choices={["All-reduce", "Broadcast", "All-to-all", "All-gather"]}
        answer={2}
        explain="Every GPU has a different set of tokens for every other GPU, so each pair exchanges a different piece: that is all-to-all. All-gather would send the same data to everyone; all-reduce would add the tokens together, which makes no sense for routing."
      />

      <h2>The obvious all-reduce, and why it is slow</h2>
      <p>
        Since all-reduce is the workhorse, start there. The obvious way: everybody sends their vector to A, A adds them up, and A sends the total back to
        everybody. Count the traffic. With <Tex>{"N"}</Tex> GPUs and a vector of <Tex>{"S"}</Tex> bytes, A has to receive <Tex>{"(N-1)\\,S"}</Tex> bytes and then
        send <Tex>{"(N-1)\\,S"}</Tex> bytes. Everyone else sends and receives only <Tex>{"S"}</Tex>, and spends most of the time waiting.
      </p>
      <p>
        Put numbers on it with a big message, the kind training produces: eight H100s, 1 GB each, NVLink at about 450 GB/s each way per GPU. A must take
        in 7 GB, which takes about 15.6 ms, and then push out 7 GB, another 15.6 ms: about 31 ms in total. Meanwhile seven of the eight GPUs’ links sit almost idle.
        The bottleneck is not the wires in general; it is <em>one GPU’s</em> wires.
      </p>
      <Figure title="One GPU in the middle becomes the jam" caption={<>Notice that every arrow touches A: A’s link carries 7 GB each way while the links between the other GPUs sit idle.</>}>
        <NaiveStar />
      </Figure>

      <h2>Ring all-reduce, step by step</h2>
      <p>
        The fix is to make <em>every</em> link busy all the time. Arrange the GPUs in a ring, A → B → C → D → A, where each GPU sends only to its right-hand
        neighbour and receives only from its left. Then cut every vector into <Tex>{"N"}</Tex> chunks; with four GPUs that is four chunks of one number each.
        The algorithm has two phases, and you already know their names.
      </p>

      <Picture3D scene="ringsum" title="Six steps until everyone has the sum" caption="Drag from step 0 to 6. The first three steps add up, and the last three hand out the results." />
      <h3>Phase 1: reduce-scatter</h3>
      <p>
        In every round, each GPU sends one chunk to its right neighbour, and the neighbour <em>adds</em> it to its own copy of that chunk. The trick is
        which chunk: in round 1, GPU number <Tex>{"g"}</Tex> sends chunk <Tex>{"g"}</Tex>; in each later round it forwards the chunk it just received. Follow the numbers:
      </p>
      <DataTable
        head={["", "chunk 1", "chunk 2", "chunk 3", "chunk 4"]}
        rows={[
          [<strong key="s">Start</strong>, "", "", "", ""],
          ["A", "1", "2", "3", "4"],
          ["B", "10", "20", "30", "40"],
          ["C", "100", "200", "300", "400"],
          ["D", "1000", "2000", "3000", "4000"],
          [<strong key="r1">After round 1</strong>, "A→B sends chunk 1", "B→C sends chunk 2", "C→D sends chunk 3", "D→A sends chunk 4"],
          ["A", "1", "2", "3", <strong key="x">4004</strong>],
          ["B", <strong key="x">11</strong>, "20", "30", "40"],
          ["C", "100", <strong key="x">220</strong>, "300", "400"],
          ["D", "1000", "2000", <strong key="x">3300</strong>, "4000"],
          [<strong key="r2">After round 2</strong>, "", "", "", ""],
          ["A", "1", "2", <strong key="x">3303</strong>, "4004"],
          ["B", "11", "20", "30", <strong key="x">4044</strong>],
          ["C", <strong key="x">111</strong>, "220", "300", "400"],
          ["D", "1000", <strong key="x">2220</strong>, "3300", "4000"],
          [<strong key="r3">After round 3</strong>, "", "", "", ""],
          ["A", "1", <strong key="x">2222 ✓</strong>, "3303", "4004"],
          ["B", "11", "20", <strong key="x">3333 ✓</strong>, "4044"],
          ["C", "111", "220", "300", <strong key="x">4444 ✓</strong>],
          ["D", <strong key="x">1111 ✓</strong>, "2220", "3300", "4000"],
        ]}
      />
      <p>
        After <Tex>{"N-1 = 3"}</Tex> rounds, each GPU owns one chunk that holds the complete sum (four digits all filled in): A has 2222, B has 3333, C has 4444,
        D has 1111. That is a reduce-scatter. Notice that in every round all four links carried one chunk at the same time. Nobody waited.
      </p>
      <h3>Phase 2: all-gather</h3>
      <p>
        Now the finished chunks travel around the ring the same way, but the receiver <em>overwrites</em> instead of adding. Round 4: A sends 2222 to B,
        B sends 3333 to C, C sends 4444 to D, D sends 1111 to A. Two more rounds and every GPU holds <code>[1111, 2222, 3333, 4444]</code>. The all-reduce
        is done after <Tex>{"2(N-1) = 6"}</Tex> rounds.
      </p>
      <Figure title="Pass one piece at a time around the ring" caption={<>Step through the six rounds. Notice that all four links carry one chunk in every round, and that after round 3 each GPU owns one finished (sage) chunk.</>}>
        <RingRounds />
      </Figure>
      <Analogy title="Four clerks tallying four columns">
        <p>
          Four clerks sit around a round table, each with a tally sheet of four columns. Every minute, each clerk tears off one column, passes it to the
          right, and adds the column they receive onto their own. After three minutes each clerk holds one column with everyone’s votes added in.
          Then they pass the finished columns around for three more minutes so everyone has a full copy. No clerk ever has a pile of sheets on their desk;
          everyone passes and receives one strip at a time. The analogy holds well: the clerks are GPUs, the strips are chunks, and the table is the ring.
        </p>
      </Analogy>

      <h3>Why the ring is so good</h3>
      <p>
        Count what one GPU sends. In each of the <Tex>{"2(N-1)"}</Tex> rounds it sends one chunk of size <Tex>{"S/N"}</Tex>, so in total
      </p>
      <Tex block>{"\\text{bytes sent per GPU} = 2\\,\\frac{N-1}{N}\\,S"}</Tex>
      <p>
        For our 1 GB on eight H100s, that is 1.75 GB per GPU, about 3.9 ms at 450 GB/s, against 31 ms for the naive version: eight times faster, on the
        same wires. Even better, the amount hardly depends on <Tex>{"N"}</Tex>: it approaches <Tex>{"2S"}</Tex> whether you have 8 GPUs or 800. One can prove no
        all-reduce over point-to-point links can send less, because every GPU must at least send out its own data and receive everyone else’s
        contribution to the parts it ends up with. The ring is <strong>bandwidth-optimal</strong>.
      </p>
      <p>
        It has one weakness, and it is the one that matters most for inference: it takes <Tex>{"2(N-1)"}</Tex> rounds, one after another, and each round pays
        a fixed start-up cost no matter how small the chunk.
      </p>

      <h2>A two-term formula for any collective</h2>
      <p>
        Every message pays two prices. A fixed <strong>latency</strong> <Tex>{"\\alpha"}</Tex>: the time to launch the step, cross the switch and tell the receiver
        that data has arrived, even if the message is one byte. And a <strong>bandwidth</strong> price: bytes divided by the link speed <Tex>{"\\beta"}</Tex>.
        This is called the <Term tip="A simple model of communication time: each message costs a fixed latency α plus its size divided by the bandwidth β.">alpha-beta model</Term>.
        For a ring all-reduce:
      </p>
      <Tex block>{"T \\approx \\underbrace{2(N-1)\\,\\alpha}_{\\text{latency}} \\; + \\; \\underbrace{2\\,\\frac{N-1}{N}\\,\\frac{S}{\\beta}}_{\\text{bandwidth}}"}</Tex>
      <p>
        Now compare two messages on eight H100s, using an assumed <Tex>{"\\alpha \\approx 1.5"}</Tex> µs per step on NVLink.
      </p>
      <ul>
        <li>
          <strong>Training</strong>, 1 GB of gradients: latency term 14 × 1.5 µs = 21 µs; bandwidth term 3.9 ms. Latency is half a percent.
          This message is <strong>bandwidth-bound</strong>.
        </li>
        <li>
          <strong>Decode</strong> with tensor parallelism, Llama 3 70B, 8 requests in the batch: each all-reduce carries 8 tokens × 8,192 values × 2 bytes
          = 128 KiB. Bandwidth term: 1.75 × 128 KiB ÷ 450 GB/s ≈ 0.5 µs. Latency term: still 21 µs. Latency is 97% of the time.
          This message is <strong>latency-bound</strong>.
        </li>
      </ul>
      <p>
        Where is the crossover? Setting the two terms equal gives a size <Tex>{"S^{*} = N\\,\\alpha\\,\\beta"}</Tex>. With eight GPUs, 1.5 µs and 450 GB/s,
        that is about 5 MB. Below it, making the link faster barely helps; you have to cut the number of steps or the cost of each step.
        Try it with different links and message sizes:
      </p>
      <Figure title="Small messages wait, big messages flow" caption="Start at 128 KiB (a decode step) on NVLink: latency is almost all of the time. Drag the size up to 1 GiB (a training gradient bucket) and watch bandwidth take over. Then raise the GPU count and notice that only the latency term grows.">
        <AlphaBeta />
      </Figure>
      <Figure title="A faster link does not help a tiny message" caption={<>Notice that the decode message sits on the flat, latency-bound floor, where a faster link would change nothing; only fewer steps lower that floor.</>}>
        <TwoRegimes />
      </Figure>
      <Callout>
        Collectives live in two regimes. Big messages (training gradients, prefill activations) are limited by bandwidth, and the ring is ideal for them.
        Small messages (decode activations) are limited by the number of steps and the fixed cost of each, so inference engines care more about
        latency than about link speed.
      </Callout>

      <h2>NCCL: the library that does this for you</h2>
      <p>
        Nobody writes these algorithms by hand. On NVIDIA GPUs the standard library is <strong>NCCL</strong> (NVIDIA Collective Communications Library,
        pronounced “nickel”); AMD’s equivalent is RCCL, which keeps the same interface. PyTorch’s <code>torch.distributed</code>, vLLM, SGLang and
        TensorRT-LLM all call it. The interface is small: create a <strong>communicator</strong> (the group of ranks), then call a collective on a buffer and a
        CUDA stream.
      </p>
      <Code title="NCCL in C, and the same all-reduce from PyTorch">{`// C / CUDA: every rank runs this with its own rank number
ncclComm_t comm;
ncclCommInitRank(&comm, nRanks, uniqueId, myRank);      // join the group
ncclAllReduce(sendbuf, recvbuf, count, ncclBfloat16,    // add up 'count' BF16 values
              ncclSum, comm, stream);                   // queued on a CUDA stream, like a kernel

# Python: torch.distributed wraps the same call
import torch.distributed as dist
dist.init_process_group("nccl")
dist.all_reduce(partial_sums, op=dist.ReduceOp.SUM)     # in place, on the GPU`}</Code>
      <p>
        Two details matter for what follows. First, a collective is queued on a CUDA stream exactly like a kernel, and in fact it <em>is</em> a kernel: NCCL
        runs its copy-and-add loops on the GPU’s own SMs, a few thread blocks per <Term tip="NCCL splits a collective into several parallel 'channels', each driven by one thread block and using its own share of the links.">channel</Term>.
        Communication therefore borrows some compute. Second, NCCL decides <em>how</em> to run each call on its own, after reading the machine’s topology
        (which GPUs share NVLink, which PCIe switch, which network card is closest) when the communicator is created.
      </p>
      <h3>Algorithms: ring, tree and in-switch</h3>
      <DataTable
        head={["Algorithm", "Idea", "Steps for N GPUs", "Good for"]}
        rows={[
          ["Ring", "The algorithm above", "2(N−1)", "Large messages; bandwidth-optimal"],
          ["Tree", "Reduce up a binary tree, broadcast back down (NCCL uses two trees at once so every link stays busy)", "about 2 log₂N", "Many GPUs across servers, small and medium messages"],
          ["NVLS", "NVLink SHARP: GPUs send data into the NVSwitch, which adds it up and sends the sum back", "about 2 (to the switch and back)", "Inside an H100/B200 NVSwitch domain"],
          ["CollNet", "The same idea inside InfiniBand switches (SHARP)", "few", "Large clusters with SHARP-capable switches"],
        ]}
      />
      <p>
        NVLS deserves a second look, because it breaks the ring’s rule. In a ring every GPU sends about <Tex>{"2S"}</Tex>. With the switch doing the adding,
        each GPU sends its <Tex>{"S"}</Tex> bytes once and receives the result once. NVIDIA says this cuts the memory operations of an all-reduce from about{" "}
        <Tex>{"4N "}</Tex> to <Tex>{"2N+2"}</Tex>, roughly half, and quotes about 450 GB/s of reduction bandwidth for an 8-GPU H100 system. It also needs
        far fewer steps, which helps the small messages too.
      </p>
      <Figure title="Fewer steps matter most for decode" caption={<>Notice that the number of steps, the cost decode cares about, drops from 14 to about 6 to about 2 from left to right.</>}>
        <RingTreeNvls />
      </Figure>
      <h3>Protocols: how a receiver knows data has arrived</h3>
      <p>
        Below the algorithm sits a <strong>protocol</strong>, which decides how the receiving GPU finds out a chunk is ready. NCCL has three. <strong>Simple</strong>{" "}
        moves big blocks and then sets a flag; it reaches full bandwidth but each handshake costs microseconds. <strong>LL</strong> (low latency) packs
        a flag into every 8-byte word, so the receiver can use data the moment it lands; half of every word is flag, so it gets only about half the bandwidth.{" "}
        <strong>LL128</strong> puts one flag in every 128-byte line, keeping low latency at most of the bandwidth on NVLink. NCCL picks the algorithm and
        protocol per call with a built-in cost model, which is the alpha-beta idea again.
      </p>
      <Code title="seeing (and overriding) NCCL's choices">{`$ NCCL_DEBUG=INFO python serve.py        # prints the topology, rings and trees NCCL built
$ NCCL_ALGO=Ring NCCL_PROTO=Simple ...    # force a choice, for experiments only`}</Code>

      <h2>Measuring a collective</h2>
      <p>
        The standard benchmark is <strong>nccl-tests</strong>. It runs a collective over a range of message sizes and prints two speeds for each.{" "}
        <strong>Algorithm bandwidth</strong> is <Tex>{"S"}</Tex> divided by the time. <strong>Bus bandwidth</strong> corrects for how much data the
        algorithm really has to move per GPU, so that it can be compared with the link’s peak: for all-reduce it is algorithm bandwidth × <Tex>{"2(N-1)/N"}</Tex>.
      </p>
      <Code title="all-reduce from 8 bytes to 8 GB on the 8 GPUs of one server">{`$ ./build/all_reduce_perf -b 8 -e 8G -f 2 -g 8
#  size(B)   count  type   redop    time(us)   algbw(GB/s)   busbw(GB/s)
#        8       2  float    sum       ...        ...            ...
#      ...
#  8589934592 ...                      ...        ...            ...`}</Code>
      <p>
        When you run it, you see the two regimes from the formula. For small sizes, the time column barely changes as the size doubles: that flat floor is the
        latency term, typically some microseconds to tens of microseconds within one server. For large sizes, the time doubles when the size doubles and the
        bus bandwidth levels off at a plateau below the link’s peak. The size where the time starts to climb is the crossover <Tex>{"S^{*}"}</Tex>. Inference
        engineers should read the left half of that table; training engineers read the right half.
      </p>

      <h2>Collectives in inference, and how engines make them faster</h2>
      <p>
        Put the pieces together. Every way of splitting a model across GPUs uses a particular collective
        with a particular message size:
      </p>
      <DataTable
        head={["Split", "Collective", "Per decode step (example)", "Message size"]}
        rows={[
          ["Tensor parallel, Llama 3 70B, 8 GPUs", "all-reduce", "160 (2 per layer × 80 layers)", "batch × 8,192 × 2 B = 16 KiB per token in the batch"],
          ["Pipeline parallel, 2 stages", "send / recv", "1 per stage boundary", "batch × 16 KiB"],
          ["Expert parallel, DeepSeek-V3", "all-to-all", "116 (2 per MoE layer × 58)", "each token’s 7,168 values, to up to 8 experts"],
          ["Vocabulary-split output layer", "all-gather (or gather)", "1", "batch × vocabulary slice"],
        ]}
      />
      <p>
        Almost all of these are small and frequent, so they sit on the flat, latency-bound part of the curve. That explains the tricks engines use:
      </p>
      <ul>
        <li>
          <strong>One-shot all-reduce.</strong> Inside one NVLink server, every GPU can read the other GPUs’ memory directly. So instead of 14 ring steps,
          each GPU writes its 128 KiB where the others can see it, waits once, then reads all seven peers’ vectors and adds them itself. It moves 7 × 128 KiB,
          about seven times the ring’s traffic, but at 450 GB/s that is only about 2 µs, and there is only one synchronisation instead of 14. vLLM and
          TensorRT-LLM ship such custom all-reduce kernels for small messages and fall back to NCCL for large ones; a <strong>two-shot</strong> variant
          (a reduce-scatter then an all-gather, each done in one step) covers the middle sizes. NCCL itself added symmetric-memory kernels in version 2.27 and
          reports up to 9× lower latency for small all-reduces.
        </li>
        <li>
          <strong>Fusion.</strong> After an all-reduce in a transformer always comes a residual add and an RMSNorm. Engines fuse the three into one kernel so
          the result is normalised while it arrives, saving a kernel launch and a round-trip to HBM (recall <em>Models as computational graphs</em>).
        </li>
        <li>
          <strong>CUDA graphs.</strong> NCCL calls can be captured inside a CUDA graph with the rest of the decode step, removing the CPU launch cost of 160
          separate calls (recall <em>Launch overhead and CUDA graphs</em>).
        </li>
        <li>
          <strong>Overlap.</strong> Communication that runs while the GPU computes something else costs nothing. In training, gradient all-reduces overlap
          with the backward pass. In decode it is harder, because each layer needs the previous all-reduce’s result; engines split the batch in two so one
          half communicates while the other computes, as you will see in <em>Serving a mixture of experts</em>.
        </li>
      </ul>
      <Figure title="Send everything once and finish sooner" caption={<>Notice that the ring’s time is almost all ochre latency; one-shot moves seven times the bytes and still finishes about six times sooner.</>}>
        <OneShotVsRing />
      </Figure>
      <Picture>
        <p>
          Picture every collective as a number of rounds, each with a fixed toll at the gate and a road whose width sets how fast the cargo moves. Big cargo
          (training) cares about the width of the road, so you use the ring, which keeps every road full. Small cargo (decode) is mostly paying tolls, so you
          want as few gates as possible: one-shot kernels, trees, or a switch that does the adding for you.
        </p>
      </Picture>
      <Quiz
        q="You double the NVLink bandwidth of a server that runs Llama 3 70B decode with tensor parallelism at batch 8. What happens to the time spent in all-reduces?"
        choices={[
          "It halves, because all-reduce is bandwidth-bound",
          "It barely changes, because 128 KiB messages are dominated by per-step latency",
          "It doubles, because more bandwidth means more steps",
          "It disappears, because NVLink is faster than HBM",
        ]}
        answer={1}
        explain="With 128 KiB per all-reduce the bandwidth term is well under a microsecond while the latency term is tens of microseconds. Doubling β halves the tiny part. To speed this up you need fewer or cheaper steps: one-shot kernels, NVLS, fusion, CUDA graphs."
      />

      <Recap items={[
        <>A collective is a group operation that every rank calls together; inference mainly uses all-reduce (tensor parallel), all-to-all (expert parallel), all-gather and broadcast.</>,
        <>All-reduce = reduce-scatter + all-gather, and the ring algorithm does exactly that in 2(N−1) rounds with every link busy.</>,
        <>The ring sends about 2S bytes per GPU regardless of N, which is the minimum: it is bandwidth-optimal.</>,
        <>Time ≈ 2(N−1)α + 2(N−1)/N · S/β: big messages are bandwidth-bound, small ones (decode, around 100 KiB) are latency-bound, with the crossover near N·α·β.</>,
        <>NCCL picks ring, tree or in-switch (NVLS) algorithms and LL, LL128 or Simple protocols per call; inference engines add one-shot kernels, fusion and CUDA graphs to cut the latency of small all-reduces.</>,
      ]} />
      <p>You now know the wires between GPUs and the group conversations that run over them. That is everything needed to cut up a model.</p>
      <p>Next: <em>Tensor parallelism</em>, where you split every layer of a model across GPUs and see exactly where those 160 all-reduces per token come from.</p>
    </>
  );
}
