"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Svg, Label, Tex, DataTable, Box, palette, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Term, Code, Stepper,
} from "@/components/kit";

const r1 = (v: number) => +v.toFixed(1);

/* ----------------------------------------------------------------------------
 * 1. Latency staircase: how far away is your data?
 * ------------------------------------------------------------------------- */
const LEVELS = [
  { name: "L1", size: 48 * 1024, ns: 1.2, cyc: 5, tone: "clay" as Tone },
  { name: "L2", size: 1024 * 1024, ns: 3.5, cyc: 14, tone: "sage" as Tone },
  { name: "L3", size: 32 * 1024 * 1024, ns: 12.5, cyc: 50, tone: "blue" as Tone },
  { name: "DRAM", size: Infinity, ns: 110, cyc: 440, tone: "ochre" as Tone },
];
const fmtB = (b: number) => (b >= 1 << 30 ? `${(b / (1 << 30)).toFixed(0)} GB` : b >= 1 << 20 ? `${(b / (1 << 20)).toFixed(0)} MB` : `${(b / 1024).toFixed(0)} KB`);

function Staircase() {
  const [lg, setLg] = useState(14); // log2 bytes
  const ws = 2 ** lg;
  const lvl = LEVELS.find((l) => ws <= l.size)!;
  const W = 640, H = 250, L = 58, R = 18, T = 18, B = 44;
  const xmin = 12, xmax = 30; // 4 KB .. 1 GB
  const X = (l2: number) => r1(L + ((l2 - xmin) / (xmax - xmin)) * (W - L - R));
  const ymin = Math.log10(0.8), ymax = Math.log10(200);
  const Y = (ns: number) => r1(T + (1 - (Math.log10(ns) - ymin) / (ymax - ymin)) * (H - T - B));
  let d = "";
  let prev = xmin;
  LEVELS.forEach((l, i) => {
    const end = l.size === Infinity ? xmax : Math.log2(l.size);
    d += `${i ? "L" : "M"}${X(prev)},${Y(l.ns)} L${X(end)},${Y(l.ns)} `;
    prev = end;
  });
  return (
    <div>
      <Svg w={W} h={H} label="Latency of a random memory access versus working-set size: a staircase with one step per cache level">
        {[1, 10, 100].map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke={palette.line} strokeOpacity={0.3} />
            <Label x={L - 8} y={Y(v) + 4} anchor="end" size={11}>{`${v} ns`}</Label>
          </g>
        ))}
        {[12, 16, 20, 24, 28, 30].map((v) => <Label key={v} x={X(v)} y={H - B + 16} size={11}>{fmtB(2 ** v)}</Label>)}
        <Label x={(L + W - R) / 2} y={H - 8} size={12} bold>working set (log scale)</Label>
        {LEVELS.slice(0, 3).map((l) => (
          <g key={l.name}>
            <line x1={X(Math.log2(l.size))} x2={X(Math.log2(l.size))} y1={T} y2={H - B} stroke={palette[l.tone]} strokeDasharray="3 4" />
            <Label x={X(Math.log2(l.size)) - 4} y={T + 10} anchor="end" size={11} tone={l.tone}>{`${l.name} ${fmtB(l.size)}`}</Label>
          </g>
        ))}
        <path d={d} fill="none" stroke={palette.ink} strokeWidth={2.2} />
        <motion.circle r={8} fill={palette[lvl.tone]} stroke="var(--card-strong)" strokeWidth={2} initial={false} animate={{ cx: X(lg), cy: Y(lvl.ns) }} />
      </Svg>
      <div className="mt-3"><Slider label="Working set" value={lg} min={12} max={30} onChange={setLg} format={() => fmtB(ws)} /></div>
      <Stats items={[["Data lives in", lvl.name], ["Latency", `≈ ${lvl.ns} ns`], ["Cycles at 4 GHz", `≈ ${lvl.cyc}`], ["FMA slots lost per miss", `≈ ${lvl.cyc * 2}`]]} />
      <p className="mt-2 text-center text-xs text-muted">Approximate figures for a recent server core with 48 KB L1, 1 MB L2 and a 32 MB L3 shared by 8 cores (AMD Zen 5-like). Intel cores have 2 MB L2 and a larger, slower shared L3.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Cache lines and stride.
 * ------------------------------------------------------------------------- */
function Stride() {
  const [s, setS] = useState(4);
  const lines = 8, per = 16, cell = 34;
  const x0 = 60, y0 = 18;
  const used = (lines * per) / s;
  return (
    <div>
      <Choice label="Stride (floats)" value={s} onChange={setS} options={[1, 2, 4, 8, 16].map((v) => ({ value: v, label: String(v) }))} />
      <Svg w={640} h={lines * 24 + 60} label="Memory drawn as cache lines of sixteen floats; the elements a strided loop reads are highlighted">
        {Array.from({ length: lines }).map((_, l) => (
          <g key={l}>
            <Label x={x0 - 8} y={y0 + l * 24 + 15} anchor="end" size={11}>{`line ${l}`}</Label>
            {Array.from({ length: per }).map((_, i) => {
              const idx = l * per + i;
              const hit = idx % s === 0;
              return (
                <motion.rect key={i} x={x0 + i * cell} y={y0 + l * 24} width={cell - 3} height={20} rx={3}
                  initial={false} animate={{ fill: hit ? palette.clay : palette.ochre, fillOpacity: hit ? 0.7 : 0.15 }} stroke={palette.line} strokeWidth={0.5} />
              );
            })}
          </g>
        ))}
        <Label x={x0} y={y0 + lines * 24 + 22} anchor="start" size={12} tone="ink">
          {`All ${lines} lines (${lines * 64} bytes) must be fetched to read ${used} useful floats (${used * 4} bytes).`}
        </Label>
      </Svg>
      <Stats items={[["Useful share of each line", `${(100 / s).toFixed(s > 8 ? 1 : 0)}%`], ["Effective bandwidth (of 614 GB/s)", `${(614 / s).toFixed(0)} GB/s`]]} />
      <p className="mt-2 text-center text-xs text-muted">Clay = elements the loop uses; pale ochre = bytes fetched anyway because they share a 64-byte line. Stride 16 is what walking down a column of a row-major matrix looks like.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Set conflicts: power-of-two row lengths.
 * ------------------------------------------------------------------------- */
function Conflicts() {
  const [row, setRow] = useState(4096);
  const [n, setN] = useState(16);
  const SETS = 64, WAYS = 12;
  const counts = Array.from({ length: SETS }, () => 0);
  for (let r = 0; r < n; r++) counts[Math.floor((r * row * 4) / 64) % SETS]++;
  const evicted = counts.reduce((a, c) => a + Math.max(0, c - WAYS), 0);
  const cw = 36, ch = 4, x0 = 34, y0 = 40;
  return (
    <div>
      <div className="space-y-3">
        <Choice label="Row length" value={row} onChange={setRow} options={[{ value: 4096, label: "4096 floats" }, { value: 4112, label: "4112 floats (padded by 16)" }]} />
      </div>
      <Svg w={640} h={y0 + 4 * (WAYS * ch + 24)} label="The 64 sets of a 12-way L1 cache; bars show how many of the column's lines land in each set">
        <Label x={x0} y={16} anchor="start" size={11}>{"64 sets × 12 ways (48 KB L1). Each bar is one set; each segment one cache line stored in it."}</Label>
        {counts.map((c, i) => {
          const gx = x0 + (i % 16) * cw, gy = y0 + Math.floor(i / 16) * (WAYS * ch + 24);
          return (
            <g key={i}>
              <rect x={gx} y={gy} width={cw - 6} height={WAYS * ch} rx={3} fill={palette.sunken} stroke={palette.line} strokeWidth={0.5} />
              {Array.from({ length: Math.min(c, WAYS) }).map((_, k) => (
                <rect key={k} x={gx + 2} y={gy + WAYS * ch - (k + 1) * ch + 1} width={cw - 10} height={ch - 2} rx={1.5} fill={palette.sage} fillOpacity={0.7} />
              ))}
              {c > WAYS && <text x={gx + (cw - 6) / 2} y={gy - 3} textAnchor="middle" fontSize={11} fontWeight={700} fill={palette.clay}>{`+${c - WAYS}`}</text>}
              {i % 16 === 0 && <Label x={gx - 6} y={gy + WAYS * ch} anchor="end" size={11}>{i}</Label>}
            </g>
          );
        })}
      </Svg>
      <div className="mt-3"><Slider label="Rows in the column" value={n} min={1} max={48} onChange={setN} /></div>
      <Stats items={[["Lines that want to stay", String(n)], ["Sets used", String(counts.filter((c) => c > 0).length)], ["Lines evicted (conflict misses)", String(evicted)]]} />
      <p className="mt-2 text-center text-xs text-muted">The loop reads element 0 of each row. A set is picked by address bits 6–11, so addresses 4 KB apart always share a set.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Prefetchers.
 * ------------------------------------------------------------------------- */
const PATTERNS = [
  { id: "seq", label: "Sequential", miss: [1, 1, 0, 0, 0, 0, 0, 0, 0, 0] },
  { id: "stride", label: "Constant stride", miss: [1, 1, 1, 0, 0, 0, 0, 0, 0, 0] },
  { id: "chase", label: "Pointer chasing", miss: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
];

function Prefetch() {
  const [pid, setPid] = useState("seq");
  const p = PATTERNS.find((x) => x.id === pid)!;
  const HIT = 1, MISS = 9;
  const durs = p.miss.map((m) => (m ? MISS : HIT));
  const total = durs.reduce((a, b) => a + b, 0);
  const W = 640, L = 20, R = 20, maxT = 10 * MISS;
  const sc = (W - L - R) / maxT;
  let t = 0;
  return (
    <div>
      <Choice label="Access pattern" value={pid} onChange={setPid} options={PATTERNS.map((x) => ({ value: x.id, label: x.label }))} />
      <Svg w={W} h={130} label="Timeline of ten memory accesses; misses are long, prefetched accesses are short">
        {durs.map((d, i) => {
          const x = L + t * sc;
          t += d;
          return (
            <motion.g key={`${pid}-${i}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.06 }}>
              <rect x={r1(x)} y={30} width={r1(d * sc - 2)} height={34} rx={4} fill={palette[p.miss[i] ? "ochre" : "sage"]} fillOpacity={0.5} stroke={palette[p.miss[i] ? "ochre" : "sage"]} />
              {d * sc > 20 && <text x={r1(x + (d * sc) / 2)} y={51} textAnchor="middle" fontSize={11} fill={palette.ink}>{p.miss[i] ? "miss" : ""}</text>}
            </motion.g>
          );
        })}
        <Label x={L} y={20} anchor="start" size={11}>time →</Label>
        <Label x={L} y={92} anchor="start" size={12} bold tone={total < 40 ? "sage" : "clay"}>{`10 accesses take ${total} time units (a miss is ${MISS}, a prefetched hit is ${HIT})`}</Label>
        <Label x={L} y={114} anchor="start" size={11}>
          {pid === "chase" ? "Each address is read from the previous element, so nothing can be fetched early." : "After a few misses the prefetcher recognises the pattern and fetches ahead."}
        </Label>
      </Svg>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. The GEMM loop nest (Goto / BLIS), step by step.
 * ------------------------------------------------------------------------- */
function LoopNest({ step }: { step: number }) {
  // Layout: B on top (K x N), A on left (M x K), C bottom right (M x N).
  const ax = 40, ay = 110, aw = 150, ah = 170; // A: M x K
  const bx = 230, by = 14, bw = 380, bh = 80; // B: K x N
  const cx = bx, cy = ay, cw = bw, chh = ah; // C: M x N
  const kc0 = 0.25, kc1 = 0.6; // kc slice of K as fractions
  const nc0 = 0, nc1 = 0.55; // nc panel
  const mc0 = 0.3, mc1 = 0.65;
  const nr0 = 0.15, nr1 = 0.2;
  const mr0 = 0.38, mr1 = 0.45;
  const rect = (x: number, y: number, w: number, h: number, tone: Tone, show: boolean, op = 0.35) => (
    <motion.rect x={r1(x)} y={r1(y)} width={r1(w)} height={r1(h)} rx={2} fill={palette[tone]} stroke={palette[tone]} strokeWidth={1.2}
      initial={false} animate={{ opacity: show ? 1 : 0, fillOpacity: op }} />
  );
  return (
    <Svg w={640} h={300} label="Matrices A, B and C with nested blocks highlighted: a B panel for L3, an A block for L2, a B micro-panel for L1 and a C micro-tile in registers">
      <rect x={ax} y={ay} width={aw} height={ah} fill={palette.sunken} stroke={palette.line} />
      <rect x={bx} y={by} width={bw} height={bh} fill={palette.sunken} stroke={palette.line} />
      <rect x={cx} y={cy} width={cw} height={chh} fill={palette.sunken} stroke={palette.line} />
      <Label x={ax + aw / 2} y={ay + ah + 16} size={12} bold tone="ink">A (M × K)</Label>
      <Label x={bx - 8} y={by + bh / 2 + 4} anchor="end" size={12} bold tone="ink">B (K × N)</Label>
      <Label x={cx + cw / 2} y={cy + chh + 16} size={12} bold tone="ink">C (M × N)</Label>
      {/* B panel kc x nc  -> L3 */}
      {rect(bx + nc0 * bw, by + kc0 * bh, (nc1 - nc0) * bw, (kc1 - kc0) * bh, "blue", step >= 1)}
      {/* A block mc x kc -> L2 */}
      {rect(ax + kc0 * aw, ay + mc0 * ah, (kc1 - kc0) * aw, (mc1 - mc0) * ah, "sage", step >= 2)}
      {/* B micro-panel kc x nr -> L1 */}
      {rect(bx + nr0 * bw, by + kc0 * bh, (nr1 - nr0) * bw, (kc1 - kc0) * bh, "clay", step >= 3, 0.6)}
      {/* A micro-panel mr x kc streams */}
      {rect(ax + kc0 * aw, ay + mr0 * ah, (kc1 - kc0) * aw, (mr1 - mr0) * ah, "plum", step >= 4, 0.6)}
      {/* C micro-tile mr x nr -> registers */}
      {rect(cx + nr0 * cw, cy + mr0 * chh, (nr1 - nr0) * cw, (mr1 - mr0) * chh, "plum", step >= 4, 0.9)}
      {/* C region touched by the A block x B panel */}
      {rect(cx + nc0 * cw, cy + mc0 * chh, (nc1 - nc0) * cw, (mc1 - mc0) * chh, "line", step >= 2, 0.15)}
      {step >= 1 && <Label x={bx + nc1 * bw + 6} y={by + kc0 * bh + 14} anchor="start" size={11} tone="blue" bold>B panel → L3</Label>}
      {step >= 2 && <Label x={ax + aw + 4} y={ay - 6} anchor="end" size={11} tone="sage" bold>A block → L2</Label>}
      {step >= 3 && <Label x={bx + nr0 * bw} y={by + bh + 12} anchor="middle" size={11} tone="clay" bold>micro-panel → L1</Label>}
      {step >= 4 && <Label x={cx + nr1 * cw + 6} y={cy + mr1 * chh - 1} anchor="start" size={11} tone="plum" bold>C micro-tile → registers</Label>}
      {step >= 5 && (
        <g>
          <rect x={cx + 230} y={cy + 120} width={148} height={44} rx={8} fill={palette.card} stroke={palette.plum} />
          <Label x={cx + 304} y={cy + 138} size={11} tone="ink">{"for k in 0..kc:"}</Label>
          <Label x={cx + 304} y={cy + 154} size={11} tone="ink">{"C_tile += a_k ⊗ b_k"}</Label>
        </g>
      )}
    </Svg>
  );
}

/* ----------------------------------------------------------------------------
 * 6. The register tile: how big can the micro-kernel be?
 * ------------------------------------------------------------------------- */
function RegisterTile() {
  const [mr, setMr] = useState(6);
  const [nv, setNv] = useState(2);
  const acc = mr * nv;
  const regs = acc + nv + 1;
  const ok = regs <= 32;
  const flops = 2 * mr * nv * 16;
  const bytes = (nv * 16 + mr) * 4;
  const W = 640, cell = 13, x0 = 30, y0 = regs > 40 ? 134 : 108;
  const H = y0 + mr * 14 + 8;
  return (
    <div>
      <Svg w={W} h={H} label="The C micro-tile held in vector registers, and a bar of the 32 AVX-512 registers it uses">
        <Label x={x0} y={y0 - 10} anchor="start" size={12} bold tone="ink">{`C micro-tile: ${mr} rows × ${nv * 16} columns`}</Label>
        {Array.from({ length: mr }).map((_, r) => Array.from({ length: nv }).map((_, v) => (
          <motion.rect key={`${r}-${v}`} x={x0 + v * (16 * cell + 6)} y={y0 + r * 14} width={16 * cell} height={12} rx={3}
            fill={palette.plum} fillOpacity={0.45} stroke={palette.plum} initial={{ opacity: 0 }} animate={{ opacity: 1 }} />
        )))}
        <Label x={x0 + nv * (16 * cell + 6) + 4} y={y0 + 10} anchor="start" size={11}>{nv < 3 ? "each bar = one 16-float register" : ""}</Label>
        {/* register file */}
        <Label x={x0} y={16} anchor="start" size={11} tone="ink">32 AVX-512 registers</Label>
        {Array.from({ length: Math.max(32, regs) }).map((_, i) => {
          const kind = i < acc ? "plum" : i < acc + nv ? "sage" : i < regs ? "blue" : "line";
          const over = i >= 32;
          return (
            <rect key={i} x={r1(x0 + (i % 40) * 14.6)} y={24 + Math.floor(i / 40) * 26} width={12} height={22} rx={2}
              fill={over ? palette.clay : kind === "line" ? palette.sunken : palette[kind as Tone]} fillOpacity={over ? 0.8 : kind === "line" ? 1 : 0.55}
              stroke={over ? palette.clay : palette.line} strokeWidth={0.5} />
          );
        })}
        <Label x={x0} y={regs > 40 ? 90 : 64} anchor="start" size={11}>{`purple: ${acc} accumulators · green: ${nv} B vector${nv > 1 ? "s" : ""} · blue: 1 broadcast A value${regs > 32 ? ` · clay: ${regs - 32} too many → spills to memory` : ""}`}</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Rows mr" value={mr} min={1} max={16} onChange={setMr} />
        <Slider label="Column vectors" value={nv} min={1} max={4} onChange={setNv} format={(v) => `${v * 16} floats`} />
      </div>
      <Stats items={[
        ["Registers used", <span key="r" style={{ color: ok ? undefined : palette.clay }}>{`${regs} / 32`}</span>],
        ["Independent accumulators", <span key="a" style={{ color: acc >= 8 ? undefined : palette.clay }}>{`${acc}${acc < 8 ? " (< 8)" : ""}`}</span>],
        ["FLOP per byte loaded from L1", (flops / bytes).toFixed(1)],
      ]} />
      <p className="mt-2 text-center text-xs text-muted">Each step of k loads {nv} vector{nv > 1 ? "s" : ""} of B and broadcasts {mr} values of A, then does {acc} FMAs. A good tile uses most registers, keeps at least 8 accumulators and maximises FLOPs per load.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 7. Packing: reorder the data into the micro-kernel's read order.
 * ------------------------------------------------------------------------- */
function Packing() {
  const [packed, setPacked] = useState(false);
  const rows = 8, cols = 32, nr = 4; // B is 8 x 32 floats (row-major): each row = 2 cache lines
  const lineCells = 16, cell = 17, x0 = 100, y0 = 26;
  // read order for micro-panel: k = 0..7, j = 0..3 -> element (k, j)
  const order = (line: number, pos: number) => {
    if (packed) { const idx = line * lineCells + pos; return idx < rows * nr ? idx : -1; }
    const flat = line * lineCells + pos, k = Math.floor(flat / cols), j = flat % cols;
    return j < nr ? k * nr + j : -1;
  };
  const nLines = 16;
  let touched = 0;
  for (let l = 0; l < nLines; l++) { let any = false; for (let p = 0; p < lineCells; p++) if (order(l, p) >= 0) any = true; if (any) touched++; }
  return (
    <div>
      <Choice value={packed ? "p" : "u"} onChange={(v) => setPacked(v === "p")} options={[{ value: "u", label: "As stored (row-major B)" }, { value: "p", label: "Packed micro-panels" }]} />
      <Svg w={640} h={y0 + nLines * 18 + 34} label="Memory as cache lines; numbers show the order in which the micro-kernel reads a 8-by-4 micro-panel">
        {Array.from({ length: nLines }).map((_, l) => (
          <g key={l}>
            <Label x={x0 - 8} y={y0 + l * 18 + 13} anchor="end" size={11}>{`line ${l}`}</Label>
            {Array.from({ length: lineCells }).map((_, p) => {
              const o = order(l, p);
              return (
                <g key={p}>
                  <motion.rect x={x0 + p * (cell + 15)} y={y0 + l * 18} width={cell + 13} height={16} rx={3} initial={false}
                    animate={{ fill: o >= 0 ? palette.clay : palette.sunken, fillOpacity: o >= 0 ? 0.55 : 1 }} stroke={palette.line} strokeWidth={0.5} />
                  {o >= 0 && <text x={x0 + p * (cell + 15) + 15} y={y0 + l * 18 + 12} textAnchor="middle" fontSize={11} fill={palette.ink}>{o + 1}</text>}
                </g>
              );
            })}
          </g>
        ))}
        <Label x={x0} y={16} anchor="start" size={11}>{packed ? "packed buffer: the 32 values the micro-kernel needs, in exactly the order it reads them" : "B stored row by row (32 floats per row = 2 lines); the micro-kernel needs columns 0–3 of each row"}</Label>
        <Label x={x0} y={y0 + nLines * 18 + 20} anchor="start" size={12} bold tone={packed ? "sage" : "clay"}>{`${touched} cache lines touched for 32 useful floats (${Math.round((32 / (touched * 16)) * 100)}% of fetched bytes used)`}</Label>
      </Svg>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Chapter
 * ------------------------------------------------------------------------- */
export default function Chapter() {
  return (
    <>
      <p>
        The last chapter gave one CPU core a big appetite: about 205 GFLOP/s, if its lanes are always full. Now the question is what feeds it. An FMA needs its operands in registers <em>this cycle</em>. If an operand has to come from DRAM, the core waits about 100 ns, long enough for two
        FMA pipes to have done roughly 800 vector FMAs. Two loops that do exactly the same arithmetic can run at very different speeds, depending only on
        where their numbers happen to be when they are needed.
      </p>
      <p>
        You met the memory hierarchy and the idea of locality in <em>Memory hierarchy and the von Neumann bottleneck</em>, and tiling in
        <em> Matrix multiplication, the core operation</em>. This chapter makes them concrete on a real core: how big and how far each level is, how
        memory moves in fixed chunks, what prefetchers can and cannot guess, how a production matrix-multiply kernel is built, loop by loop, around all
        of it, and one trap that waits at round numbers.
      </p>

      <h2>How far away is your data?</h2>
      <p>
        A cache is a small, fast memory that keeps copies of recently used data. Each core has its own L1 (split into an instruction and a data cache) and L2;
        a larger L3 is shared by a group of cores. A load goes to L1 first; if the data is not there (a <strong>miss</strong>) it asks L2, then L3, then DRAM,
        each step slower. The simplest way to see the hierarchy is to measure how long one random access takes as the amount of data you touch grows.
      </p>
      <Figure title="Each level is a step slower" caption="Drag the working set from 4 KB to 1 GB. Notice the staircase: as long as the data fits in a level, accesses are cheap; one byte past the edge, you pay the next level's price.">
        <Staircase />
      </Figure>
      <p>
        Two numbers to remember: an L1 hit costs about 5 cycles, a DRAM miss about 400. Out-of-order execution and prefetching can hide some of that, but a
        kernel that misses to DRAM on every operand runs at a tiny fraction of peak. Now compare with inference: Llama 3 8B has 16 GB of BF16 weights. Even
        a 504 MB L3 (the largest Xeon 6) holds about 3% of them. For decode, the weights stream through from DRAM every token no matter what, which is
        why <em>Why decode is memory-bound</em> was all about bandwidth. Caches matter where there <em>is</em> reuse: prefill, batched decode, attention over the KV cache,
        and every matmul with more than one row of activations.
      </p>

      <h2>Cache lines: memory moves in 64-byte chunks</h2>
      <p>
        Caches never move single numbers. They move <strong>cache lines</strong>: aligned 64-byte blocks on x86 and most Arm cores (128 bytes on Apple&apos;s
        M-series). Read one float and you get its 15 neighbours for free. Read them next and they are already in L1; skip them and you paid for bytes you
        threw away.
      </p>
      <Figure title="Big jumps waste most of each line" caption="Change the stride. Notice that the number of lines fetched never changes, but the useful share falls. At stride 16, only 1 float in 16 is used and the effective bandwidth drops 16×.">
        <Stride />
      </Figure>
      <p>
        This is why matrix layout matters. In C and PyTorch, a matrix is stored <strong>row-major</strong>: each row is contiguous. Walking along a row is
        stride 1; walking down a column is a stride of a whole row, so every element lives in a different line. The rule: make the innermost loop walk the
        contiguous dimension, and if an algorithm needs the other direction, store (or copy) the data transposed.
      </p>

      <h2>Prefetchers: guessing the next address</h2>
      <p>
        A <strong>hardware prefetcher</strong> watches the stream of misses and, when it sees a pattern, requests the next lines before the program asks for
        them. Modern cores have several: one that fetches the line after the current one, one that detects a constant stride per instruction, and others at
        L2. When they work, a streaming loop sees almost no miss latency at all; the misses still happen, but early enough to overlap with computation.
      </p>
      <Figure title="The CPU fetches ahead if it can guess" caption="Switch between the access patterns. Notice that sequential and constant-stride streams become cheap after a couple of misses, while pointer chasing pays full latency every time.">
        <Prefetch />
      </Figure>
      <p>
        Inference is mostly friendly to prefetchers: weights are read in long sequential streams. The troublemakers are indirect accesses, where the next
        address comes from data: an embedding lookup by token id, a paged KV cache whose blocks are scattered (you will meet <em>PagedAttention</em> in Part E),
        or MoE routing that jumps to a different expert. Kernels can help with explicit <strong>software prefetch</strong> instructions, issuing the load
        for the next block while computing on the current one.
      </p>

      <h2>Blocking a matmul for every level</h2>
      <p>
        Recall from <em>Matrix multiplication, the core operation</em> that each element of <Tex>{"A"}</Tex> and <Tex>{"B"}</Tex> is used many times, and that
        tiling keeps a tile close while it is reused. A real CPU has three caches and a register file, so production libraries tile <em>for each level</em>.
        The standard design, due to Kazushige Goto and used by OpenBLAS, BLIS, oneDNN and many others, wraps five loops around a tiny
        <strong> micro-kernel</strong>.
      </p>
      <Figure title="Cut the problem to fit each cache" caption="Step through the loop nest from the outside in. Each step picks a smaller block sized for a closer, faster level, until the innermost tile lives entirely in registers.">
        <Stepper
          steps={[
            { title: "The whole problem", text: <>Compute <Tex>{"C = AB"}</Tex>. A prefill matmul in Llama 3 8B might be 2,048 tokens × 4,096 inputs × 14,336 outputs: far bigger than any cache.</> },
            { title: "A panel of B for L3", text: "Take a slice of K (kc, a few hundred) and a wide range of columns (nc, thousands). This panel of B is copied into a contiguous buffer sized to stay in L3 while it is used against all of A." },
            { title: "A block of A for L2", text: "Take a block of A: mc rows by the same kc. It is packed and sized to sit in L2 (about 1–2 MB per core). It will be reused against every micro-panel of the B panel." },
            { title: "A micro-panel of B for L1", text: "Within the B panel, take nr columns (one register tile wide). This kc × nr micro-panel is small enough to stay in L1 while the kernel sweeps down the A block." },
            { title: "A micro-tile of C in registers", text: "Take mr rows of the A block. The mr × nr tile of C is held entirely in vector registers for the whole kc loop: it is loaded once and stored once." },
            { title: "The micro-kernel", text: <>For each k: load one row of the B micro-panel (nr floats, as vectors), broadcast mr values of A (copy each one into every lane of a register), and do mr × nr/16 FMAs into the accumulators. This loop is where all the FLOPs happen, and it touches only L1 and registers.</> },
          ]}
          render={(s) => <LoopNest step={s} />}
        />
      </Figure>
      <Code title="the five loops around the micro-kernel (Goto / BLIS)">{`
for jc in 0..N step nc:          // 5: panel of B columns
  for pc in 0..K step kc:        // 4: K slice, pack B panel  (L3)
    for ic in 0..M step mc:      // 3: pack block of A        (L2)
      for jr in 0..nc step nr:   // 2: B micro-panel kc x nr  (L1)
        for ir in 0..mc step mr: // 1: A micro-panel mr x kc
          micro_kernel(...)      // C tile mr x nr: registers`}</Code>
      <Picture>
        <p>
          Picture a set of nested workbenches. The far warehouse (DRAM) sends a crate to the storeroom (L3); from it you carry a box to the shelf beside you (L2),
          a tray to your desk (L1), and a handful of pieces into your hands (registers). You only walk back to a farther level when you have used up
          everything on the nearer one. Each level&apos;s block is chosen so that it is reused as many times as possible before it is replaced.
        </p>
      </Picture>

      <h2>The innermost tile: registers</h2>
      <p>
        The micro-kernel is where the previous chapter meets this one. Its accumulators are the &ldquo;independent running sums&rdquo; that keep
        the FMA pipes full (you need at least about 8), and every one of them occupies a register. AVX-512 has 32 vector registers; AVX2 has only 16. For each
        step of <Tex>{"k"}</Tex> the kernel loads <Tex>{"n_r"}</Tex> floats of B and <Tex>{"m_r"}</Tex> values of A, and does <Tex>{"m_r \\times n_r"}</Tex>{" "}
        multiply-adds:
      </p>
      <Tex block>{"\\frac{\\text{FLOPs}}{\\text{bytes from L1}} = \\frac{2\\, m_r n_r}{4\\,(m_r + n_r)}"}</Tex>
      <p>
        A bigger, squarer tile reuses each loaded value more, but must fit in the register file. The classic AVX2 kernel in BLIS is 6 × 16: 12 accumulator
        registers, 2 for B and 1 for a broadcast A value, 15 of 16 used.
      </p>
      <Figure title="The best tile just fits the registers" caption="Change the tile shape. Notice that the reuse number rises with tile size, but the register bar overflows past 32, and very thin tiles have too few accumulators to hide FMA latency.">
        <RegisterTile />
      </Figure>

      <h2>Data layout: pack once, read many times</h2>
      <p>
        Even with perfect blocking, the micro-kernel needs its tile of B as <Tex>{"n_r"}</Tex> consecutive values per row, while the matrix in memory has whole
        rows of thousands of values. Reading a narrow column band straight from a row-major matrix touches a new cache line for every row and uses only a
        sliver of it. <strong>Packing</strong> copies each block into a small buffer in exactly the order the micro-kernel will read it.
      </p>
      <Figure title="Pack the values you need side by side" caption="Switch to the packed layout. Notice that the same 32 values go from being scattered over 8 lines, each a quarter used, to filling 2 lines completely, in reading order.">
        <Packing />
      </Figure>
      <p>
        For general GEMM, packing is a cost paid on every call. Inference has a big advantage: <strong>the weights never change</strong>. So engines pack them
        <em> once</em>, when the model is loaded, into the layout the kernel wants. oneDNN calls this a weight &ldquo;reorder&rdquo; into a blocked format;
        llama.cpp repacks quantized blocks for particular instruction sets (interleaving several rows so one vector load feeds several outputs); KTransformers, an engine for mixture-of-experts models, cuts expert weights into small aligned blocks that fit the CPU&apos;s matrix unit (two chapters from now).
      </p>
      <DataTable
        head={["Layout choice", "What it buys"]}
        rows={[
          ["Row-major vs column-major", "Innermost loop walks contiguous memory: full use of every cache line, prefetcher-friendly."],
          ["Pre-packed (blocked) weights", "Micro-kernel reads one sequential stream; done once at load time, free afterwards."],
          ["Interleaved rows (e.g. 4 or 8 output rows together)", "One vector load supplies several dot products at once (matrix-vector kernels for decode)."],
          ["Quantized blocks (e.g. 32 weights + one scale)", "Scale sits next to the weights it scales: one stream, no second lookup."],
          ["Alignment to 64 bytes, padded leading dimension", "No load straddles two lines; avoids the 4 KB conflicts in the next section."],
          ["NHWC instead of NCHW (convolutions)", "Channels contiguous, so SIMD runs across channels."],
        ]}
      />
      <Analogy title="Setting out ingredients before cooking">
        <p>
          A cook who fetches each ingredient from the pantry the moment the recipe mentions it spends the evening walking. A cook who first lays out everything
          in the order it will be used (<em>mise en place</em>) cooks without stopping. Packing is mise en place for the micro-kernel. And since an inference
          engine cooks the same dish millions of times with the same weights, it lays them out once and keeps them that way.
        </p>
      </Analogy>

      <h2>Sets and ways: why 4096 can be a bad number</h2>
      <p>
        One trap is left, and it catches even well-blocked code. A cache is not one big bag of lines. To find a line quickly, the hardware uses a few bits of the address to pick a <strong>set</strong>, and the line
        can only live in one of that set&apos;s few slots, called <strong>ways</strong>. A 48 KB L1 with 64-byte lines and 12 ways has 48 KB ÷ 64 B ÷ 12 = 64
        sets, and the set is picked by address bits 6 to 11. That has an awkward consequence: any two addresses exactly 4 KB apart (or 8 KB, 16 KB…) land in
        the same set. Once 13 such lines are needed at once, they evict each other even though the rest of the cache is empty. This is a
        <strong> conflict miss</strong>.
      </p>
      <Figure title="Bad spacing fills one set and wastes the rest" caption="Read down a column of a matrix whose rows are 4096 floats (16 KB). Notice all lines pile into set 0 and overflow its 12 ways. Switch to the padded row length: the same column spreads over many sets and nothing is evicted.">
        <Conflicts />
      </Figure>
      <Callout kind="warn" title="Power-of-two strides">
        Model dimensions are very often powers of two (4,096 and 8,192 are common hidden sizes). A row length that is a large power of two in bytes makes
        column-wise access, and some blocked kernels, hit the same few sets over and over. Libraries avoid it by padding the leading dimension by a cache
        line or two, or by packing, as above. If a kernel is mysteriously slow at exactly 4096 and fine at 4000, suspect this.
      </Callout>

      <Quiz
        q="An AVX-512 micro-kernel uses a 4 × 16 tile (4 accumulators). It is well blocked for every cache. What will most likely limit it?"
        choices={[
          "DRAM bandwidth",
          "Conflict misses in L1",
          "Too few independent accumulators to hide FMA latency, and little reuse per load",
          "Running out of vector registers",
        ]}
        answer={2}
        explain="4 accumulators can keep at most 4 of the 8 needed FMAs in flight (about 50% of peak), and the tile does only 2·4·16 / (4·(4+16)) = 1.6 FLOP per byte from L1. It uses 4 + 1 + 1 = 6 registers, far below 32: a taller or wider tile would be much better."
      />
      <Quiz
        q="Why do inference engines pack weights at load time instead of inside each matmul call, as general BLAS libraries do?"
        choices={[
          "Packing changes the numerical result",
          "The weights are constant, so a one-time reorder is reused for every token, while activations change each call",
          "Packing needs a GPU",
          "Packed weights take less memory",
        ]}
        answer={1}
        explain="A general GEMM sees new matrices each call, so it packs on the fly. Weights in inference never change, so the packing cost is paid once and every later call reads the ideal layout directly."
      />

      <Recap items={[
        <>Each level costs roughly: L1 ≈ 5 cycles, L2 ≈ 14, L3 ≈ 50, DRAM ≈ 400. A kernel is fast only if almost every operand comes from L1 or registers.</>,
        <>Memory moves in 64-byte lines: walk contiguous memory, or you pay for bytes you throw away. Sets and ways mean 4 KB-apart addresses compete; pad power-of-two rows.</>,
        <>Prefetchers hide latency for sequential and constant-stride streams, not for pointer chasing or data-dependent jumps.</>,
        <>Production GEMM blocks for every level: a B panel in L3, an A block in L2, a micro-panel in L1, and an mr × nr tile of C in registers.</>,
        <>Pick the register tile to use most registers, keep ≥ 8 accumulators and maximise reuse; pack data in reading order, and for inference pack weights once at load time.</>,
      ]} />
      <p>Next: <em>Using all the cores</em>, because one well-fed core is still only one of a hundred or more on the chip.</p>
    </>
  );
}
