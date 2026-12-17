"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Code, Figure, Slider, Stepper, Svg, Label, Tex, palette, fmt, type Tone } from "@/components/kit";

type Owner = "A" | "B" | "C";
type Blk = { o: Owner; fill: number; li: number } | null;
const tone: Record<Owner, Tone> = { A: "clay", B: "blue", C: "sage" };
const BS = 4; // tokens per block in the animation

// state after each step: physical pool (12 blocks) + block tables
const states: { pool: Record<number, Blk>; tables: Record<Owner, number[]> }[] = [
  { pool: {}, tables: { A: [], B: [], C: [] } },
  { pool: { 3: { o: "A", fill: 4, li: 0 }, 7: { o: "A", fill: 2, li: 1 } }, tables: { A: [3, 7], B: [], C: [] } },
  { pool: { 3: { o: "A", fill: 4, li: 0 }, 7: { o: "A", fill: 2, li: 1 }, 1: { o: "B", fill: 4, li: 0 }, 5: { o: "B", fill: 1, li: 1 } }, tables: { A: [3, 7], B: [1, 5], C: [] } },
  { pool: { 3: { o: "A", fill: 4, li: 0 }, 7: { o: "A", fill: 4, li: 1 }, 1: { o: "B", fill: 4, li: 0 }, 5: { o: "B", fill: 1, li: 1 } }, tables: { A: [3, 7], B: [1, 5], C: [] } },
  { pool: { 3: { o: "A", fill: 4, li: 0 }, 7: { o: "A", fill: 4, li: 1 }, 10: { o: "A", fill: 1, li: 2 }, 1: { o: "B", fill: 4, li: 0 }, 5: { o: "B", fill: 1, li: 1 } }, tables: { A: [3, 7, 10], B: [1, 5], C: [] } },
  { pool: { 3: { o: "A", fill: 4, li: 0 }, 7: { o: "A", fill: 4, li: 1 }, 10: { o: "A", fill: 1, li: 2 } }, tables: { A: [3, 7, 10], B: [], C: [] } },
  { pool: { 3: { o: "A", fill: 4, li: 0 }, 7: { o: "A", fill: 4, li: 1 }, 10: { o: "A", fill: 1, li: 2 }, 5: { o: "C", fill: 4, li: 0 }, 1: { o: "C", fill: 3, li: 1 } }, tables: { A: [3, 7, 10], B: [], C: [5, 1] } },
];

const steps = [
  { title: "An empty pool", text: "GPU KV memory is carved into fixed-size physical blocks (here 4 tokens each; vLLM defaults to 16). Each request owns a small block table: logical block → physical block." },
  { title: "Request A arrives with a 6-token prompt", text: "It needs 2 blocks. The allocator hands out any free blocks (here 3 and 7); they need not be adjacent. The table records the mapping." },
  { title: "Request B arrives with a 5-token prompt", text: "Same again. B gets blocks 1 and 5. Only B's last block has unused slots, and at most one partial block per request is ever wasted." },
  { title: "A generates 2 tokens", text: "They append into block 7's spare slots. No allocation needed." },
  { title: "A generates one more token", text: "Block 7 is full, so a new block is allocated on demand: physical 10 becomes A's logical block 2. Memory grows with the sequence, one block at a time." },
  { title: "B finishes", text: "Its blocks go straight back to the free list. No compaction or copying." },
  { title: "Request C arrives with a 7-token prompt", text: "It receives freed blocks 5 and 1, in that order. Scattered, reused, and perfectly fine: attention kernels read K and V through the block table." },
];

function Pool({ s }: { s: number }) {
  const st = states[s];
  const owners: Owner[] = ["A", "B", "C"];
  const rowY: Record<Owner, number> = { A: 10, B: 112, C: 112 };
  return (
    <Svg w={640} h={230} label="Per-request block tables on the left mapping logical blocks to physical blocks in the GPU memory pool on the right">
      <Label x={20} y={8} anchor="start" size={11}>block tables (per request)</Label>
      <Label x={270} y={8} anchor="start" size={11}>physical KV pool: 12 blocks × 4 tokens</Label>
      {owners.map((o) => {
        const t = st.tables[o];
        if (!t.length) return null;
        return (
          <g key={o}>
            <Label x={20} y={rowY[o] + 24} anchor="start" size={12} tone={tone[o]} bold>Request {o}</Label>
            <Label x={20} y={rowY[o] + 40} anchor="start" size={10.5}>logical → physical</Label>
            {t.map((p, li) => (
              <motion.g key={`${o}-${li}-${p}`} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}>
                <rect x={150} y={rowY[o] + 14 + li * 26} width={92} height={22} rx={5} fill={palette[tone[o]]} fillOpacity={0.3} stroke={palette[tone[o]]} />
                <Label x={196} y={rowY[o] + 29 + li * 26} size={12} tone="ink" bold>{li} → {p}</Label>
              </motion.g>
            ))}
          </g>
        );
      })}
      {Array.from({ length: 12 }).map((_, id) => {
        const col = id % 4, row = Math.floor(id / 4);
        const x = 270 + col * 90, y = 18 + row * 70;
        const b = st.pool[id] ?? null;
        return (
          <g key={id}>
            <motion.rect x={x} y={y} width={82} height={50} rx={8} strokeWidth={1.5}
              animate={{ fill: b ? palette[tone[b.o]] : palette.sunken, fillOpacity: b ? 0.14 : 1, stroke: b ? palette[tone[b.o]] : palette.line }} />
            <Label x={x + 6} y={y + 14} anchor="start" size={11} tone={b ? "ink" : "muted"} bold={!!b}>{b ? `${b.o}${b.li}` : "free"}</Label>
            {Array.from({ length: BS }).map((_, k) => (
              <motion.rect key={k} x={x + 5 + k * 19} y={y + 24} width={17} height={18} rx={3}
                animate={{ fill: b && k < b.fill ? palette[tone[b.o]] : "rgba(0,0,0,0)", fillOpacity: b && k < b.fill ? 0.65 : 0, stroke: palette.line }} strokeWidth={0.8} />
            ))}
            <Label x={x + 41} y={y + 63} size={11}>#{id}</Label>
          </g>
        );
      })}
    </Svg>
  );
}

function WasteCalc() {
  const [bsExp, setBsExp] = useState(4);
  const [mean, setMean] = useState(400);
  const MAX = 4096, perTok = 131072, pool = 40e9; // 128 KiB/token (8B model), 40 GB of KV space
  const bs = 2 ** bsExp;
  const pagedWaste = (bs - 1) / 2;
  const contiguousFit = Math.floor(pool / perTok / MAX);
  const pagedFit = Math.floor(pool / perTok / (mean + pagedWaste));
  const bar = (label: string, used: number, total: number, y: number) => (
    <g>
      <Label x={20} y={y - 6} anchor="start" size={12} tone="ink" bold>{label}</Label>
      <rect x={20} y={y} width={560} height={22} rx={6} fill={palette.clay} fillOpacity={0.25} stroke={palette.clay} />
      <motion.rect x={20} y={y} height={22} rx={6} fill={palette.sage} fillOpacity={0.7} animate={{ width: (used / total) * 560 }} />
      <Label x={580} y={y + 38} anchor="end" size={11}>{((1 - used / total) * 100).toFixed(1)}% wasted</Label>
    </g>
  );
  return (
    <div>
      <Svg w={600} h={150} label="Bars showing used versus wasted KV memory per request for contiguous and paged allocation">
        {bar(`Contiguous: reserve ${MAX} tokens`, mean, MAX, 28)}
        {bar(`Paged: ${bs}-token blocks`, mean, mean + pagedWaste, 98)}
      </Svg>
      <div className="mt-2 space-y-2">
        <Slider label="Actual tokens/request" value={mean} min={50} max={2000} step={10} onChange={setMean} format={(v) => `${v}`} />
        <Slider label="Block size" value={bsExp} min={0} max={7} onChange={setBsExp} format={() => `${bs} tok`} />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 text-center">
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">Concurrent requests in 40 GB (contiguous)</div><div className="font-mono text-sm">{contiguousFit}</div></div>
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">Concurrent requests in 40 GB (paged)</div><div className="font-mono text-sm">{pagedFit}</div></div>
      </div>
      <p className="mt-2 text-center text-xs text-muted">8B-class model, 128 KiB of KV per token ({fmt(pool, "B")} of cache space).</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Batching more requests needs more KV cache, and the cache is where memory goes to waste. <strong>PagedAttention</strong>, introduced by the vLLM project, applies the operating-system idea of virtual memory to fix that.
      </p>

      <h2>The waste in contiguous allocation</h2>
      <p>
        A simple server gives each request one contiguous buffer. But the output length is unknown, so the buffer must be sized for the maximum, say 4096 tokens, even if the request ends after 300.
        That causes three kinds of waste:
      </p>
      <ul>
        <li><strong>Reservation</strong>: slots reserved for tokens that may never be generated.</li>
        <li><strong>Internal fragmentation</strong>: the over-sized buffer's unused tail.</li>
        <li><strong>External fragmentation</strong>: free space split into gaps too small for the next request's contiguous buffer.</li>
      </ul>
      <p>The vLLM paper measured that existing systems used only a minority of KV memory for actual tokens (waste roughly 60–80%), which directly capped batch size.</p>

      <h2>Fixed-size blocks and a block table</h2>
      <p>
        PagedAttention splits the cache into small fixed-size <strong>blocks</strong> and gives every request a <strong>block table</strong>, exactly like a page table maps virtual pages to physical frames.
        A sequence is logically contiguous but physically scattered. Blocks are allocated only when the previous one fills.
      </p>
      <Figure caption="Step through three requests. Watch the block tables, and which physical blocks get allocated, freed and reused.">
        <Stepper steps={steps} render={(s) => <Pool s={s} />} />
      </Figure>
      <p>
        The attention kernel is rewritten to gather: for each logical block of the sequence it looks up the physical block id and reads K and V from there.
        Compared with a contiguous layout, it adds one table lookup per block, a modest cost.
      </p>
      <Code title="what the kernel does for one query token (conceptually)">{`for logical_blk in range(num_blocks(seq)):
    phys = block_table[seq][logical_blk]
    K, V = kv_pool[phys]                 # BLOCK_SIZE tokens of keys and values
    scores = q @ K.T
    ...                                  # online softmax across blocks`}</Code>

      <h2>What it buys</h2>
      <p>
        Waste is now at most one partially filled block per request, about <Tex>{"(b-1)/2"}</Tex> tokens on average for block size <Tex>{"b"}</Tex>, so the pool holds many more concurrent sequences.
      </p>
      <Figure caption="Contiguous allocation reserves the maximum length. Paged allocation wastes about half a block. Tune the sliders to see the batch capacity change.">
        <WasteCalc />
      </Figure>
      <Callout kind="warn">
        Block size is a trade-off. Large blocks mean more internal waste and coarser sharing; tiny blocks mean bigger tables and less efficient memory access in the kernel.
        vLLM's default of 16 tokens is a common compromise.
      </Callout>
      <Callout>
        Paging does not make the cache smaller. It makes the waste small, and it makes blocks shareable, which is what the next chapter exploits.
      </Callout>
    </>
  );
}
