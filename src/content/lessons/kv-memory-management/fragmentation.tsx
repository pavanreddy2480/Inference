"use client";
import { useEffect, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import {
  Callout, Code, Figure, Slider, Stepper, Svg, Label, Tex, palette, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Term, usePlay,
} from "@/components/kit";
import { PoolRunsOut } from "@/components/figures/serving";

/* Shared numbers: Llama 3 8B on one H100 SXM. */
const KV_PER_TOK = 131072; // 128 KiB per token in FP16 (32 layers x 8 KV heads x 128 x 2 (K,V) x 2 bytes)
const WEIGHTS = 16e9; // 8.03B params x 2 bytes
const KV_POOL = 54e9; // about 80 GB x 0.9 minus weights minus a few GB of activations (illustrative)
const BW = 3.35e12; // H100 SXM HBM3
const PEAK = 989e12; // H100 dense BF16

type R = "A" | "B" | "C" | "D";
const TONE: Record<R, Tone> = { A: "clay", B: "blue", C: "sage", D: "plum" };

/* ----------------------------------------------------------------------------
 * 1. Contiguous allocation: reserve the maximum, leave holes.
 * ------------------------------------------------------------------------- */
type Res = { r: R; start: number; reserve: number; used: number };
const SLOTS = 32;
const contSteps: { title: string; text: ReactNode; res: Res[]; waiting?: Res }[] = [
  { title: "32 empty slots", text: <>A toy GPU with room for the keys and values of 32 tokens. In a real H100 serving Llama 3 8B the same picture holds about 400,000 slots.</>, res: [] },
  { title: "A arrives: 3-token prompt, may write up to 7 more", text: <>The server cannot know how long A's answer will be, so it reserves the worst case: 3 + 7 = 10 slots in a row. Only 3 hold anything.</>,
    res: [{ r: "A", start: 0, reserve: 10, used: 3 }] },
  { title: "B and C arrive", text: <>B (2-token prompt, up to 6 more) reserves 8 slots. C (4-token prompt, up to 6 more) reserves 10. Only 4 slots are left over at the end.</>,
    res: [{ r: "A", start: 0, reserve: 10, used: 3 }, { r: "B", start: 10, reserve: 8, used: 2 }, { r: "C", start: 18, reserve: 10, used: 4 }] },
  { title: "Two decode steps later", text: <>Each request has written 2 more tokens. 15 slots hold real keys and values, 13 are reserved but empty, 4 are free. Less than half of the memory is doing useful work.</>,
    res: [{ r: "A", start: 0, reserve: 10, used: 5 }, { r: "B", start: 10, reserve: 8, used: 4 }, { r: "C", start: 18, reserve: 10, used: 6 }] },
  { title: "B finishes early", text: <>B produced its end-of-sequence token after 4 tokens, well short of its worst case. Its 8 slots are released, leaving a hole in the middle.</>,
    res: [{ r: "A", start: 0, reserve: 10, used: 6 }, { r: "C", start: 18, reserve: 10, used: 7 }] },
  { title: "D arrives and must wait", text: <>D needs 5 + 7 = 12 slots in a row. Exactly 12 slots are free, but they are split into gaps of 8 and 4. D waits in the queue even though the memory exists.</>,
    res: [{ r: "A", start: 0, reserve: 10, used: 6 }, { r: "C", start: 18, reserve: 10, used: 7 }], waiting: { r: "D", start: 10, reserve: 12, used: 5 } },
];

function ContiguousStrip({ s }: { s: number }) {
  const st = contSteps[s];
  const X0 = 28, W = 18;
  const owner = (i: number) => st.res.find((q) => i >= q.start && i < q.start + q.reserve);
  const stored = st.res.reduce((a, q) => a + q.used, 0);
  const reserved = st.res.reduce((a, q) => a + q.reserve, 0);
  return (
    <div>
      <Svg w={640} h={190} label="A strip of 32 KV slots with contiguous reservations for requests A, B, C and a waiting request D">
        <Label x={X0} y={20} anchor="start" size={12} tone="ink" bold>GPU KV memory (one slot = one token)</Label>
        {st.res.map((q) => (
          <motion.g key={q.r} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <path d={`M${X0 + q.start * W + 1} 50 V42 H${X0 + (q.start + q.reserve) * W - 3} V50`} fill="none" stroke={palette[TONE[q.r]]} strokeWidth={1.5} />
            <Label x={X0 + (q.start + q.reserve / 2) * W - 1} y={36} size={12} tone={TONE[q.r]} bold>{q.r} reserves {q.reserve}</Label>
          </motion.g>
        ))}
        {Array.from({ length: SLOTS }).map((_, i) => {
          const q = owner(i);
          const used = q && i < q.start + q.used;
          return (
            <motion.rect key={i} x={X0 + i * W} y={56} width={W - 3} height={34} rx={3} initial={false}
              animate={{ fill: q ? palette[TONE[q.r]] : palette.sunken, fillOpacity: q ? (used ? 0.7 : 0.13) : 1 }}
              stroke={q ? palette[TONE[q.r]] : palette.line} strokeWidth={1} strokeDasharray={q && !used ? "3 2" : undefined} />
          );
        })}
        {[0, 8, 16, 24, 31].map((i) => <Label key={i} x={X0 + i * W + 7} y={104} size={11}>{i}</Label>)}
        {st.waiting && (
          <motion.g initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}>
            <rect x={X0 + 10 * W} y={122} width={12 * W - 3} height={26} rx={5} fill={palette.plum} fillOpacity={0.12} stroke={palette.plum} strokeDasharray="4 3" />
            <Label x={X0 + 16 * W} y={139} size={12} tone="plum" bold>D needs 12 in a row</Label>
            <Label x={X0 + 22.5 * W} y={139} anchor="start" size={12} tone="clay" bold>✗ largest gap is 8</Label>
          </motion.g>
        )}
        <g transform="translate(28 168)">
          <rect width={12} height={12} rx={2} fill={palette.clay} fillOpacity={0.7} /><Label x={18} y={10} anchor="start" size={11}>holds a token</Label>
          <rect x={130} width={12} height={12} rx={2} fill={palette.clay} fillOpacity={0.13} stroke={palette.clay} strokeDasharray="3 2" /><Label x={148} y={10} anchor="start" size={11}>reserved, empty</Label>
          <rect x={270} width={12} height={12} rx={2} fill={palette.sunken} stroke={palette.line} /><Label x={288} y={10} anchor="start" size={11}>free</Label>
        </g>
      </Svg>
      <Stats items={[["Slots holding tokens", `${stored} / ${SLOTS}`], ["Reserved but empty", `${reserved - stored}`], ["Free", `${SLOTS - reserved}`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Paged allocation: same scenario, blocks of 4 tokens.
 * ------------------------------------------------------------------------- */
const BS = 4;
type PState = { tables: Partial<Record<R, [number, number][]>> }; // per request: [physical block, filled slots]
const pagedSteps: { title: string; text: ReactNode; st: PState }[] = [
  { title: "8 empty blocks of 4 slots", text: <>The same 32 slots, cut into 8 fixed-size <strong>blocks</strong> of 4 tokens. Every request gets a small <strong>block table</strong> that lists which physical blocks hold its tokens, in order.</>, st: { tables: {} } },
  { title: "A arrives: 3-token prompt", text: <>A needs one block, not ten slots. The allocator hands out any free block (here #5) and writes the mapping &ldquo;logical 0 → physical 5&rdquo; into A&rsquo;s table. Nothing is reserved for the future.</>,
    st: { tables: { A: [[5, 3]] } } },
  { title: "B and C arrive", text: <>B gets block #1, C gets block #6. They are not next to each other, and they do not need to be.</>,
    st: { tables: { A: [[5, 3]], B: [[1, 2]], C: [[6, 4]] } } },
  { title: "Two decode steps later", text: <>A and C filled their first block, so each was given one more block (#2 and #0) only at the moment it was needed. B still fits in its first block.</>,
    st: { tables: { A: [[5, 4], [2, 1]], B: [[1, 4]], C: [[6, 4], [0, 2]] } } },
  { title: "B finishes", text: <>B&rsquo;s single block goes back on the free list. No copying, no compaction.</>,
    st: { tables: { A: [[5, 4], [2, 2]], C: [[6, 4], [0, 3]] } } },
  { title: "D arrives and starts at once", text: <>D&rsquo;s 5-token prompt needs two blocks. It gets #1 and #3, which are scattered across memory, and starts immediately. The only empty slots in use are the unfilled tails of each request&rsquo;s last block.</>,
    st: { tables: { A: [[5, 4], [2, 2]], C: [[6, 4], [0, 3]], D: [[1, 4], [3, 1]] } } },
];

function PagedPool({ s }: { s: number }) {
  const { tables } = pagedSteps[s].st;
  const owners: R[] = ["A", "B", "C", "D"];
  const phys: Record<number, { r: R; li: number; fill: number }> = {};
  owners.forEach((r) => tables[r]?.forEach(([p, f], li) => { phys[p] = { r, li, fill: f }; }));
  const stored = Object.values(phys).reduce((a, b) => a + b.fill, 0);
  const inUse = Object.keys(phys).length;
  return (
    <div>
      <Svg w={640} h={250} label="Block tables for requests A to D on the left, pointing into a pool of 8 physical blocks on the right">
        <Label x={16} y={18} anchor="start" size={12} tone="ink" bold>block tables</Label>
        <Label x={300} y={18} anchor="start" size={12} tone="ink" bold>physical KV pool: 8 blocks × 4 slots</Label>
        {owners.map((r, k) => {
          const t = tables[r];
          const y = 34 + k * 52;
          return (
            <g key={r}>
              <Label x={16} y={y + 26} anchor="start" size={12} tone={t ? TONE[r] : "muted"} bold={!!t}>{r}</Label>
              {t ? t.map(([p], li) => (
                <motion.g key={`${r}-${li}-${p}`} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}>
                  <rect x={40 + li * 104} y={y + 8} width={96} height={28} rx={6} fill={palette[TONE[r]]} fillOpacity={0.18} stroke={palette[TONE[r]]} />
                  <Label x={88 + li * 104} y={y + 27} size={12} tone="ink">logical {li} → #{p}</Label>
                </motion.g>
              )) : <Label x={40} y={y + 26} anchor="start" size={11}>{s === 0 || (r === "D" && s < 5) || (r !== "D" && r !== "A" && s < 2) ? "not yet arrived" : "finished"}</Label>}
            </g>
          );
        })}
        {Array.from({ length: 8 }).map((_, id) => {
          const col = id % 4, row = Math.floor(id / 4);
          const x = 300 + col * 84, y = 34 + row * 100;
          const b = phys[id];
          return (
            <g key={id}>
              <motion.rect x={x} y={y} width={76} height={64} rx={8} strokeWidth={1.5} initial={false}
                animate={{ fill: b ? palette[TONE[b.r]] : palette.sunken, fillOpacity: b ? 0.12 : 1, stroke: b ? palette[TONE[b.r]] : palette.line }} />
              <Label x={x + 8} y={y + 18} anchor="start" size={12} tone={b ? TONE[b.r] : "muted"} bold>#{id}</Label>
              <Label x={x + 68} y={y + 18} anchor="end" size={11} tone={b ? "ink" : "muted"}>{b ? `${b.r}, logical ${b.li}` : "free"}</Label>
              {Array.from({ length: BS }).map((_, k) => (
                <motion.rect key={k} x={x + 6 + k * 17} y={y + 30} width={15} height={24} rx={3} initial={false}
                  animate={{ fill: b && k < b.fill ? palette[TONE[b.r]] : palette.card, fillOpacity: b && k < b.fill ? 0.7 : 1 }} stroke={palette.line} strokeWidth={0.8} />
              ))}
            </g>
          );
        })}
      </Svg>
      <Stats items={[["Slots holding tokens", `${stored} / 32`], ["Empty slots in used blocks", `${inUse * BS - stored}`], ["Free blocks", `${8 - inUse}`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. The kernel gathers K and V through the block table.
 * ------------------------------------------------------------------------- */
function Gather() {
  const table = [7, 2, 9, 4];
  const [n, btn] = usePlay();
  const [k, setK] = useState(-1);
  useEffect(() => {
    if (n === 0) return;
    setK(0);
    const ts = [1, 2, 3, 4].map((i) => setTimeout(() => setK(i), i * 800));
    return () => ts.forEach(clearTimeout);
  }, [n]);
  const done = k >= 4;
  const cur = k >= 0 && k < 4 ? k : -1;
  return (
    <div>
      <Svg w={640} h={260} label="A decode step reads the block table entry by entry and fetches each physical block of keys and values from the pool">
        <Label x={20} y={20} anchor="start" size={12} tone="ink" bold>block table of one request</Label>
        {table.map((p, li) => {
          const on = li === cur, past = k > li;
          return (
            <g key={li}>
              <motion.rect x={20} y={34 + li * 46} width={130} height={36} rx={6} initial={false}
                animate={{ fill: on ? palette.clay : palette.card, fillOpacity: on ? 0.25 : 1 }} stroke={past || on ? palette.clay : palette.line} />
              <Label x={85} y={57 + li * 46} size={12} tone="ink">logical {li} → #{p}</Label>
            </g>
          );
        })}
        <Label x={420} y={20} size={12} tone="ink" bold>HBM: physical KV pool</Label>
        {Array.from({ length: 12 }).map((_, id) => {
          const x = 250 + (id % 4) * 86, y = 34 + Math.floor(id / 4) * 62;
          const li = table.indexOf(id);
          const on = li >= 0 && li === cur, ours = li >= 0;
          return (
            <g key={id}>
              <motion.rect x={x} y={y} width={78} height={50} rx={7} initial={false}
                animate={{ fill: ours ? palette.clay : palette.sunken, fillOpacity: on ? 0.45 : ours ? 0.14 : 1 }}
                stroke={ours ? palette.clay : palette.line} strokeWidth={on ? 2.5 : 1} />
              <Label x={x + 39} y={y + 22} size={12} tone={ours ? "ink" : "muted"} bold={ours}>#{id}</Label>
              <Label x={x + 39} y={y + 39} size={11}>{ours ? `tokens ${li * 16}–${li * 16 + 15}` : "other request"}</Label>
            </g>
          );
        })}
        {cur >= 0 && (() => {
          const id = table[cur];
          const x = 250 + (id % 4) * 86, y = 34 + Math.floor(id / 4) * 62;
          return <motion.line key={cur} x1={150} y1={52 + cur * 46} x2={x} y2={y + 25} stroke={palette.clay} strokeWidth={2} markerEnd="url(#arrow)"
            initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.4 }} />;
        })()}
        <rect x={20} y={226} width={600} height={28} rx={7} fill={palette.plum} fillOpacity={0.08} stroke={palette.plum} />
        <Label x={320} y={245} size={12} tone="ink">
          {k < 0 ? "Press Play: the kernel walks the table, one block at a time" : done ? "All 4 blocks read: attention over 64 tokens done (online softmax across blocks)" : `Reading block #${table[cur]}: scores for tokens ${cur * 16}–${cur * 16 + 15}, running softmax updated`}
        </Label>
      </Svg>
      <div className="mt-3 flex justify-center">{btn}</div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. How many requests fit: contiguous vs paged.
 * ------------------------------------------------------------------------- */
function Capacity() {
  const [maxLen, setMaxLen] = useState(8192);
  const [mean, setMean] = useState(600);
  const [bsExp, setBsExp] = useState(4);
  const bs = 2 ** bsExp;
  const pagedPer = Math.ceil(mean / bs) * bs; // whole blocks per request (a single typical request)
  const pagedAvg = mean + (bs - 1) / 2; // average over many requests
  const contFit = Math.floor(KV_POOL / KV_PER_TOK / maxLen);
  const pagedFit = Math.floor(KV_POOL / KV_PER_TOK / pagedAvg);
  const contUse = mean / maxLen, pagedUse = mean / pagedAvg;
  const bar = (label: string, use: number, y: number, tone: Tone) => (
    <g>
      <Label x={20} y={y - 8} anchor="start" size={12} tone="ink" bold>{label}</Label>
      <rect x={20} y={y} width={560} height={24} rx={6} fill={palette.sunken} stroke={palette.line} />
      <motion.rect x={20} y={y} height={24} rx={6} fill={palette[tone]} fillOpacity={0.7} initial={false} animate={{ width: Math.max(2, use * 560) }} />
      <Label x={580} y={y + 42} anchor="end" size={11}>{(use * 100).toFixed(use < 0.1 ? 1 : 0)}% of each request&rsquo;s memory holds real tokens</Label>
    </g>
  );
  return (
    <div>
      <Svg w={600} h={170} label="Share of reserved KV memory that holds real tokens under contiguous and paged allocation">
        {bar(`Contiguous: reserve ${maxLen.toLocaleString("en-US")} tokens per request`, contUse, 30, "ochre")}
        {bar(`Paged: ${bs}-token blocks (${pagedPer.toLocaleString("en-US")} slots for a ${mean}-token request)`, pagedUse, 104, "sage")}
      </Svg>
      <div className="mt-2 space-y-2">
        <Slider label="Max length reserved" value={maxLen} min={1024} max={32768} step={1024} onChange={setMaxLen} format={(v) => `${v / 1024}K tok`} />
        <Slider label="Actual tokens/request" value={mean} min={100} max={4000} step={50} onChange={setMean} format={(v) => `${v}`} />
        <Slider label="Block size" value={bsExp} min={0} max={8} onChange={setBsExp} format={() => `${bs} tok`} />
      </div>
      <Stats items={[["Requests that fit (contiguous)", contFit], ["Requests that fit (paged)", pagedFit], ["Gain", `${(pagedFit / Math.max(1, contFit)).toFixed(1)}×`]]} />
      <p className="mt-2 text-center text-xs text-muted">Llama 3 8B, 128 KiB of KV per token, about 54 GB of an H100 left for KV after weights and overheads (illustrative).</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Bigger batch, more tokens per second (roofline view).
 * ------------------------------------------------------------------------- */
function Throughput() {
  const [ctx, setCtx] = useState(600);
  const MAXR = 8192, BLK = 16;
  const tps = (b: number) => {
    const t = Math.max((WEIGHTS + b * ctx * KV_PER_TOK) / BW, (2 * 8.03e9 * b) / PEAK);
    return b / t;
  };
  const contB = Math.max(1, Math.floor(KV_POOL / KV_PER_TOK / MAXR));
  const pagedB = Math.max(1, Math.floor(KV_POOL / KV_PER_TOK / (ctx + (BLK - 1) / 2)));
  const X0 = 60, X1 = 600, Y0 = 210, Y1 = 20;
  const lx = (b: number) => X0 + (Math.log2(b) / 11) * (X1 - X0);
  const yMax = 60000;
  const ly = (v: number) => Y0 - (Math.min(v, yMax) / yMax) * (Y0 - Y1);
  const pts = Array.from({ length: 111 }, (_, i) => 2 ** (i / 10)).filter((b) => b <= pagedB || b <= 2);
  const path = pts.map((b, i) => `${i ? "L" : "M"}${lx(b).toFixed(1)} ${ly(tps(b)).toFixed(1)}`).join(" ");
  const dot = (b: number, tone: Tone, label: string, up: boolean) => (
    <motion.g initial={false} animate={{ x: lx(b), y: ly(tps(b)) }}>
      <circle r={6} fill={palette[tone]} stroke={palette.card} strokeWidth={1.5} />
      <text x={up ? -8 : 10} y={up ? -12 : 18} textAnchor={up ? "end" : "start"} fontSize={12} fontWeight={600} fill={palette[tone]}>{label}</text>
    </motion.g>
  );
  return (
    <div>
      <Svg w={640} h={250} label="Decode throughput versus batch size on an H100 for Llama 3 8B, with the batch caps for contiguous and paged allocation marked">
        {[0, 20000, 40000, 60000].map((v) => (
          <g key={v}>
            <line x1={X0} x2={X1} y1={ly(v)} y2={ly(v)} stroke={palette.line} strokeOpacity={0.5} />
            <Label x={X0 - 6} y={ly(v) + 4} anchor="end" size={11}>{v / 1000}k</Label>
          </g>
        ))}
        {[1, 4, 16, 64, 256, 1024].map((b) => <Label key={b} x={lx(b)} y={Y0 + 16} size={11}>{b}</Label>)}
        <Label x={(X0 + X1) / 2} y={Y0 + 34} size={11}>batch size (requests decoding together, log scale)</Label>
        <Label x={X0} y={12} anchor="start" size={11}>tokens/s</Label>
        <path d={path} fill="none" stroke={palette.clay} strokeWidth={2.5} />
        {dot(contB, "ochre", `contiguous: ${contB} req`, false)}
        {dot(pagedB, "sage", `paged: ${pagedB} req`, true)}
      </Svg>
      <div className="mt-2"><Slider label="Avg tokens/request" value={ctx} min={200} max={4000} step={50} onChange={setCtx} /></div>
      <Stats items={[
        ["Contiguous (8K reserved)", `${Math.round(tps(contB)).toLocaleString("en-US")} tok/s`],
        ["Paged (16-token blocks)", `${Math.round(tps(pagedB)).toLocaleString("en-US")} tok/s`],
        ["Speed-up", `${(tps(pagedB) / tps(contB)).toFixed(1)}×`],
      ]} />
      <p className="mt-2 text-center text-xs text-muted">Roofline upper bound: each step reads 16 GB of weights plus every request&rsquo;s KV at 3.35 TB/s. Real engines reach less, but the shape holds.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Sharing blocks with reference counts and copy-on-write.
 * ------------------------------------------------------------------------- */
type CB = { id: number; label: string; fill: number; ref: number; tone: Tone; note?: string };
const cowSteps: { title: string; text: ReactNode; s1: number[]; s2: number[]; blocks: CB[] }[] = [
  { title: "One prompt, two samples", text: <>The user asks for two different answers to the same 6-token prompt (parallel sampling). The prompt is prefilled once into blocks #0 (4 tokens) and #1 (2 tokens).</>,
    s1: [0, 1], s2: [0, 1], blocks: [{ id: 0, label: "prompt 1–4", fill: 4, ref: 2, tone: "blue" }, { id: 1, label: "prompt 5–6", fill: 2, ref: 2, tone: "blue" }] },
  { title: "Both tables point at the same blocks", text: <>Each block keeps a <strong>reference count</strong>: how many block tables point at it. Both are at 2. Two samples, but the prompt is stored once.</>,
    s1: [0, 1], s2: [0, 1], blocks: [{ id: 0, label: "prompt 1–4", fill: 4, ref: 2, tone: "blue" }, { id: 1, label: "prompt 5–6", fill: 2, ref: 2, tone: "blue" }] },
  { title: "Sample 1 writes its first token: copy-on-write", text: <>Sample 1 wants to append into block #1, but #1 is shared (count 2), and writing would change sample 2&rsquo;s view. So the engine copies #1 into a fresh block #2, points sample 1 at the copy, and writes there. #1 drops to count 1.</>,
    s1: [0, 2], s2: [0, 1], blocks: [{ id: 0, label: "prompt 1–4", fill: 4, ref: 2, tone: "blue" }, { id: 1, label: "prompt 5–6", fill: 2, ref: 1, tone: "blue" }, { id: 2, label: "copy + sample 1", fill: 3, ref: 1, tone: "clay", note: "copied" }] },
  { title: "Sample 2 writes its first token in place", text: <>Block #1 now has count 1, so sample 2 owns it alone and writes directly, no copy. Block #0 stays shared for as long as both samples live: 3 blocks instead of 4.</>,
    s1: [0, 2], s2: [0, 1], blocks: [{ id: 0, label: "prompt 1–4", fill: 4, ref: 2, tone: "blue" }, { id: 1, label: "prompt + sample 2", fill: 3, ref: 1, tone: "sage" }, { id: 2, label: "copy + sample 1", fill: 3, ref: 1, tone: "clay" }] },
];

function CopyOnWrite({ s }: { s: number }) {
  const st = cowSteps[s];
  const bx = (id: number) => 330 + id * 100;
  const row = (name: string, t: number[], y: number, tone: Tone) => (
    <g>
      <Label x={20} y={y + 20} anchor="start" size={12} tone={tone} bold>{name}</Label>
      {t.map((p, li) => (
        <g key={li}>
          <rect x={100 + li * 92} y={y} width={84} height={30} rx={6} fill={palette[tone]} fillOpacity={0.15} stroke={palette[tone]} />
          <Label x={142 + li * 92} y={y + 20} size={12} tone="ink">{li} → #{p}</Label>
          <motion.line initial={false} animate={{ x2: bx(p) + 44 }} x1={142 + li * 92} y1={y + (y < 100 ? 30 : 0)} y2={y < 100 ? 118 : 172} stroke={palette[tone]} strokeOpacity={0.6} strokeWidth={1.5} />
        </g>
      ))}
    </g>
  );
  return (
    <Svg w={660} h={230} label="Two samples' block tables pointing at shared prompt blocks with reference counts, and a copy-on-write">
      {row("sample 1", st.s1, 30, "clay")}
      {row("sample 2", st.s2, 190, "sage")}
      {st.blocks.map((b) => (
        <motion.g key={b.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <rect x={bx(b.id)} y={118} width={88} height={54} rx={8} fill={palette[b.tone]} fillOpacity={0.14} stroke={palette[b.tone]} strokeWidth={1.5} />
          <Label x={bx(b.id) + 8} y={134} anchor="start" size={11} tone="ink" bold>#{b.id}</Label>
          <motion.g initial={false} animate={{ opacity: 1 }}>
            <circle cx={bx(b.id) + 74} cy={130} r={9} fill={b.ref > 1 ? palette.plum : palette.card} stroke={palette.plum} />
            <text x={bx(b.id) + 74} y={134} textAnchor="middle" fontSize={11} fontWeight={700} fill={b.ref > 1 ? palette.card : palette.plum}>{b.ref}</text>
          </motion.g>
          {Array.from({ length: 4 }).map((_, k) => (
            <rect key={k} x={bx(b.id) + 8 + k * 19} y={142} width={16} height={12} rx={2} fill={k < b.fill ? palette[b.tone] : palette.card} fillOpacity={k < b.fill ? 0.7 : 1} stroke={palette.line} strokeWidth={0.8} />
          ))}
          <Label x={bx(b.id) + 44} y={167} size={11}>{b.label}</Label>
        </motion.g>
      ))}
      <Label x={20} y={150} anchor="start" size={11}>circle = reference count</Label>
    </Svg>
  );
}

/* ----------------------------------------------------------------------------
 * Chapter
 * ------------------------------------------------------------------------- */
export default function Chapter() {
  return (
    <>
      <p>
        The last lesson showed that the more requests share one read of the weights, the more tokens per second the GPU produces.
        So a serving engine wants the biggest batch it can get, and the batch is limited by one thing above all: <strong>room for the KV cache</strong>.
      </p>
      <p>
        Here is the puzzle. An H100 serving Llama 3 8B has about 54 GB left over after the weights. At 128 KiB of keys and values per token (from <em>The KV cache</em>), that is room for roughly 400,000 tokens.
        If an average conversation uses 600 tokens, about 680 requests should fit. A simple server fits about 50. This chapter is about where the other 90% of the memory goes, and how <strong>PagedAttention</strong>, the idea at the heart of vLLM, gets it back by borrowing a trick from operating systems.
      </p>

      <h2>Where KV memory goes to waste</h2>
      <p>
        The simplest design gives each request one <strong>contiguous</strong> buffer: a single run of memory addresses with no gaps, because attention kernels like to read K and V as one long array.
        The trouble is that a request&rsquo;s final length is unknown when it arrives. The model decides when to stop. So the server must reserve room for the worst case, the prompt plus the maximum number of new tokens the user allowed.
      </p>
      <p>Follow three requests through a toy GPU with 32 token slots, then watch a fourth one arrive.</p>
      <Figure title="Enough free slots, but no room" caption="Step through the scenario. Watch the dashed (reserved but empty) slots, then the hole B leaves behind. At the last step 12 slots are free, yet D cannot start.">
        <Stepper steps={contSteps.map(({ title, text }) => ({ title, text }))} render={(s) => <ContiguousStrip s={s} />} />
      </Figure>
      <p>The toy shows all three kinds of waste that the vLLM authors identified:</p>
      <ul>
        <li><strong>Reservation</strong>: slots held for tokens that have not been written yet. They will be used eventually, but they block other requests in the meantime.</li>
        <li><strong>Internal fragmentation</strong>: slots that are never used, because the request stopped before its worst case (B&rsquo;s last 4 slots).</li>
        <li><strong>External fragmentation</strong>: free memory split into gaps too small for the next request, like D&rsquo;s 8 + 4.</li>
      </ul>
      <p>
        This is not a toy-sized problem. When the vLLM team measured earlier serving systems (Kwon et al., SOSP 2023), only <strong>20.4% to 38.2%</strong> of the KV cache memory held actual token states. The rest was reserved, fragmented or wasted.
      </p>

      <h2>Borrowing an idea from operating systems</h2>
      <p>
        Operating systems hit the same problem decades ago with programs that need memory of unpredictable size. Their answer is <Term tip="Each program sees a tidy, contiguous range of addresses, but the hardware maps each fixed-size page of that range to any free physical frame of RAM.">virtual memory</Term>:
        cut memory into fixed-size <strong>pages</strong>, hand them out one at a time, and keep a <strong>page table</strong> that records where each page really lives. A program sees one long, contiguous range; the physical pages can be anywhere.
      </p>
      <Analogy title="A ring binder instead of a bound notebook">
        <p>
          The contiguous server is like giving every writer a bound notebook with as many pages as their longest possible story. Most stories are short, so most pages stay blank, and nobody else can use them.
          PagedAttention is a ring binder with a shared stack of loose pages. A writer takes one page at a time from the stack, and keeps a contents list saying which page holds chapter 1, chapter 2 and so on. When the story ends, the pages go back on the stack.
        </p>
        <p>
          Where it breaks: a reader of the binder must look at the contents list before every page. The GPU pays a similar small cost, as you will see below.
        </p>
      </Analogy>
      <p>
        PagedAttention applies this directly to the KV cache. GPU memory for KV is cut into <strong>blocks</strong>, each holding the keys and values of a fixed number of tokens (16 by default in vLLM). Each request has a <strong>block table</strong> that maps its <em>logical</em> blocks (its 1st, 2nd, 3rd chunk of tokens) to <em>physical</em> blocks in the pool.
        A new block is allocated only when the previous one is full. Here is the same scenario again, with blocks of 4 slots.
      </p>
      <Figure title="Any free block will do" caption="Step through the same arrivals as before. Notice that nothing is reserved ahead, that blocks land anywhere, and that D starts immediately at the last step.">
        <Stepper steps={pagedSteps.map(({ title, text }) => ({ title, text }))} render={(s) => <PagedPool s={s} />} />
      </Figure>
      <p>
        At the end, 18 of the 32 slots hold real tokens and only 6 sit empty inside used blocks, compared with D stuck in the queue before. The waste per request is now bounded: at most one partly filled block, the last one.
        With block size <Tex>{"b"}</Tex>, that is on average about <Tex>{"(b-1)/2"}</Tex> empty slots per request: 7.5 tokens for vLLM&rsquo;s default of 16.
      </p>
      <Picture>
        <p>
          A request&rsquo;s KV cache is no longer a long reserved strip. It is a short list of block numbers that grows by one entry every 16 tokens, pointing into a shared pool of identical blocks.
          Memory is handed out on demand and returned in whole blocks, so it never needs to be shuffled or compacted.
        </p>
      </Picture>

      <h2>Reading K and V through a block table</h2>
      <p>
        Recall from <em>Self-attention step by step</em> that each new token&rsquo;s query must be scored against every cached key, then used to weight every cached value. With paging, those keys and values are scattered.
        So the attention kernel is rewritten to <em>gather</em>: for each logical block, look up the physical block number, load that block&rsquo;s K and V from HBM, and fold its scores into a running softmax, exactly the online softmax you met in <em>FlashAttention</em>.
      </p>
      <Figure title="The table finds the scattered blocks" caption="Press Play. Follow one decode step as it walks the block table and fetches each physical block. Notice that the blocks it reads are scattered across the pool, and that it never needs them to be adjacent.">
        <Gather />
      </Figure>
      <Code title="what the paged attention kernel does for one query (conceptually)">{`m, l, acc = -inf, 0, 0                      # online-softmax state
for logical in range(num_blocks(seq)):
    phys = block_table[seq][logical]        # one extra lookup per block
    K, V = k_pool[phys], v_pool[phys]       # BLOCK_SIZE tokens, one contiguous read each
    s = q @ K.T / sqrt(d)
    m_new = max(m, s.max())
    l   = l * exp(m - m_new) + exp(s - m_new).sum()
    acc = acc * exp(m - m_new) + exp(s - m_new) @ V
    m = m_new
out = acc / l`}</Code>
      <p>
        Why blocks of 16 tokens and not single tokens? Recall from <em>GPU memory hierarchy</em> that HBM is fast only when threads read long, contiguous runs. For Llama 3 8B, one block of 16 tokens holds 16 × 8 KV heads × 128 numbers × 2 bytes = <strong>32 KiB of keys per layer</strong> (and as much again for values): plenty for a full-speed read.
        The cost of indirection is small but real: the vLLM paper measured its attention kernel at 20&ndash;26% higher latency than the contiguous kernel of FasterTransformer, an older NVIDIA engine. Attention is only part of each step, so end to end the bigger batch wins easily.
      </p>

      <h2>What it buys: bigger batches</h2>
      <p>
        Now scale the toy up to a real GPU. Contiguous allocation pays for every request&rsquo;s worst case. Paged allocation pays for what was actually written, plus half a block.
      </p>
      <Figure title="Reserve the maximum and few requests fit" caption="Drag the sliders. Raise the reserved maximum and watch the contiguous count collapse; change the block size and see that paging barely cares until blocks get very large.">
        <Capacity />
      </Figure>
      <p>
        More requests in memory only matters if it turns into tokens per second. Use the roofline picture from <em>Why decode is memory-bound</em>: one decode step reads the 16 GB of weights plus every running request&rsquo;s KV, at 3.35 TB/s.
        A batch of 50 spreads the weight read across 50 tokens; a batch of 680 spreads it across 680.
      </p>
      <Figure title="More requests fit, more tokens flow" caption="Drag the average request length. The orange dot is the largest batch contiguous allocation allows, the green dot the largest paged batch. Notice the throughput gap, and how it shrinks as KV reads start to dominate for long requests.">
        <Throughput />
      </Figure>
      <p>
        The published numbers agree with this back-of-envelope picture. vLLM reported <strong>2&ndash;4× higher throughput</strong> than FasterTransformer and Orca at the same latency, with larger gains for longer sequences and bigger models.
        Today every major engine (vLLM, SGLang, TensorRT-LLM, llama.cpp&rsquo;s server and others) manages its KV cache in blocks.
      </p>
      <Callout kind="warn" title="Block size is a trade-off">
        Large blocks waste more space in each request&rsquo;s last block and share less precisely. Tiny blocks mean longer block tables, more lookups and short, inefficient memory reads.
        In the vLLM paper, blocks of 16 to 128 tokens worked best on long ShareGPT conversations, while on short Alpaca prompts anything above 32 hurt. That is why 16 became the default.
      </Callout>
      <Quiz
        q="A server reserves 8,192 tokens per request, and requests average 600 tokens. Switching to paged allocation with 16-token blocks raises the batch from 50 to about 680. Why is the speed-up in tokens per second smaller than 13×?"
        choices={[
          "Paging makes the attention kernel 13× slower.",
          "Each decode step must still read every request's KV cache, so step time grows with the batch; only the weight read is shared.",
          "The GPU runs out of compute at a batch of 50.",
          "Block tables take up most of the freed memory.",
        ]}
        answer={1}
        explain="The weights (16 GB) are read once per step no matter the batch, but each request's KV (600 × 128 KiB ≈ 79 MB) is read separately. At a batch of 680 that is about 54 GB of KV per step, more than three times the weights, so step time grows and the gain is about 4×, not 13×. Compute is nowhere near its limit, and block tables are tiny."
      />

      <h2>Sharing blocks</h2>
      <p>
        Block tables give a second gift. Two tables can point at the <em>same</em> physical block. This matters whenever several sequences start from identical text, for example when a user asks for several alternative answers to one prompt (<Term tip="Generating several independent continuations of the same prompt, as when an API is called with n > 1.">parallel sampling</Term>) or in beam search (keeping the few best unfinished answers at each step and extending all of them).
        To make sharing safe, each block carries a <strong>reference count</strong>, and a shared block is copied only at the moment someone needs to write into it: <strong>copy-on-write</strong>, another operating-system trick.
      </p>
      <Figure title="Share the blocks, copy only when they change" caption="Step through two samples of one prompt. Watch the reference counts (circles), and notice that only the partly filled block is ever copied.">
        <Stepper steps={cowSteps.map(({ title, text }) => ({ title, text }))} render={(s) => <CopyOnWrite s={s} />} />
      </Figure>
      <p>
        In the paper, sharing saved 6.1&ndash;9.8% of KV memory for parallel sampling on Alpaca and 37.6&ndash;55.2% for beam search, where many beams share long histories. The same mechanism, applied across <em>different requests</em> that share a system prompt, is the subject of the next chapter.
      </p>

      <h2>When the pool runs out</h2>
      <p>
        Paging removes waste, but it also removes the guarantee. A contiguous server reserved the worst case up front, so a running request could never run out of room. A paged server admits requests optimistically, and if they all keep growing, the free list can empty mid-generation.
      </p>

      <Figure title="When memory is full, someone must wait" caption="Step through what happens."><PoolRunsOut /></Figure>
      <p>
        Then the scheduler has to <strong>preempt</strong> someone, as you saw in <em>Scheduling, queues and SLOs</em>. With paging, it frees all of the victim&rsquo;s blocks at once, since half a KV cache is useless.
        Later it swaps them back from CPU memory or recomputes them. The vLLM paper found the two comparable for blocks of 16&ndash;64 tokens; swapping suffers with small blocks because many tiny PCIe transfers are slow. Moving KV out of HBM on purpose, not only in emergencies, is the topic of <em>Offloading and compression</em>.
      </p>
      <Callout kind="warn" title="What paging does not do">
        Paging does not make any token&rsquo;s KV smaller; 128 KiB per token is still 128 KiB. It removes the waste around the cache. To shrink the cache itself you need fewer KV heads (<em>MHA, MQA and GQA</em>), compression (<em>Multi-head latent attention</em>) or lower precision (<em>KV cache quantization</em>).
        Also, paging is not the only way to avoid fragmentation: Microsoft&rsquo;s vAttention keeps the cache contiguous in <em>virtual</em> addresses and lets the GPU&rsquo;s own page tables map physical memory on demand, so unmodified kernels can be used.
      </Callout>

      <Quiz
        q="With paged allocation, which memory can still be wasted while a request is running?"
        choices={[
          "Space reserved for its maximum possible output length.",
          "Gaps between its blocks, because blocks must be adjacent.",
          "The unfilled slots of its last block, fewer than one block's worth.",
          "Nothing: paging stores exactly one slot per token with zero overhead.",
        ]}
        answer={2}
        explain="Blocks are allocated only when needed and may live anywhere, so there is no reservation and no external fragmentation. The only waste is the unfilled tail of the current last block, on average (b−1)/2 slots, plus a tiny block table."
      />
      <Recap items={[
        <>Decode throughput rises with batch size, and batch size is limited by KV cache memory, so wasted KV memory is lost throughput.</>,
        <>Contiguous allocation must reserve each request&rsquo;s worst-case length; earlier systems used only 20&ndash;38% of KV memory for real tokens.</>,
        <>PagedAttention cuts the cache into fixed-size blocks (16 tokens in vLLM) and gives each request a block table, like virtual memory pages.</>,
        <>The attention kernel gathers K and V through the table; it costs a little per kernel but lets far more requests run, for 2&ndash;4× higher throughput.</>,
        <>Reference counts and copy-on-write let several sequences share blocks; when memory runs out, the engine preempts a request and swaps or recomputes it.</>,
      ]} />
      <p>Next: <em>Prefix and radix caching</em>, which shares blocks across different requests so that a common prompt is computed once and reused many times.</p>
    </>
  );
}
