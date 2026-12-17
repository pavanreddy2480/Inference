"use client";
import { motion } from "motion/react";
import { useState } from "react";
import { Callout, Figure, Stepper, Svg, Label, Slider, Tex, palette, fmt } from "@/components/kit";

const NB = 4, QI = 2;
const steps = [
  { title: "Load one block of queries", text: <>Copy block <Tex>{"Q_i"}</Tex> (a few hundred rows) into fast on-chip SRAM. Initialise running statistics: max <Tex>{"m=-\\infty"}</Tex>, sum <Tex>{"\\ell=0"}</Tex>, output <Tex>{"O=0"}</Tex>.</> },
  { title: "K/V block 0", text: <>Load <Tex>{"K_0,V_0"}</Tex>. Compute the small score tile <Tex>{"S=Q_iK_0^\\top"}</Tex> in SRAM. Update <Tex>{"m"}</Tex>, rescale the old <Tex>{"\\ell"}</Tex> and <Tex>{"O"}</Tex> by <Tex>{"e^{m_{old}-m_{new}}"}</Tex>, then add this tile&apos;s contribution. The tile is then discarded.</> },
  { title: "K/V block 1", text: "Same again. The running max may rise; earlier partial results are rescaled so the final softmax is exact, not approximate." },
  { title: "K/V block 2 (diagonal)", text: "The tile that straddles the diagonal gets the causal mask applied inside SRAM." },
  { title: "K/V block 3 is skipped", text: "Fully above the diagonal means fully masked. FlashAttention never loads or computes it, saving about half the work for causal attention." },
  { title: "Normalise and write once", text: <>Compute <Tex>{"O_i/\\ell"}</Tex> and write that single block to HBM. Only <Tex>{"O"}</Tex> (and one small statistic per row) ever reaches slow memory; the <Tex>{"n\\times n"}</Tex> matrix never exists there.</> },
];
const visited = [[], [0], [0, 1], [0, 1, 2], [0, 1, 2], [0, 1, 2]];
const cur = [-1, 0, 1, 2, 3, -1];

function Tiling() {
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={620} h={250} label="Tiled attention: one query block sweeps over key/value blocks">
        <Label x={150} y={18} size={13} tone="ink" bold>Score matrix S (n × n), as tiles</Label>
        <Label x={60} y={50} size={11}>K/V blocks →</Label>
        {Array.from({ length: NB }).map((_, c) => <Label key={c} x={100 + c * 52 + 22} y={46} size={11}>{c}</Label>)}
        {Array.from({ length: NB }).map((_, r) => <Label key={r} x={88} y={78 + r * 52} anchor="end" size={11}>Q{r}</Label>)}
        {Array.from({ length: NB }).flatMap((_, r) => Array.from({ length: NB }).map((_, c) => {
          const masked = c > r;
          const isRow = r === QI;
          const done = isRow && visited[s].includes(c) && cur[s] !== c;
          const now = isRow && cur[s] === c && s !== 4;
          const skipped = isRow && s >= 4 && c === 3;
          return (
            <motion.rect key={`${r}${c}`} x={100 + c * 52} y={58 + r * 52} width={46} height={46} rx={7}
              animate={{ fill: now ? palette.clay : done ? palette.sage : palette.sunken, fillOpacity: now ? 0.7 : done ? 0.5 : masked ? 0.5 : 1 }}
              stroke={isRow ? palette.ink : palette.line} strokeWidth={isRow ? 1.5 : 0.8} strokeDasharray={masked ? "4 3" : undefined}
              transition={{ duration: 0.3 }} />
          );
        }))}
        <Label x={150} y={248} size={11}>dashed = masked (causal)</Label>

        <rect x={350} y={36} width={250} height={80} rx={10} fill={palette.sunken} stroke={palette.line} />
        <Label x={475} y={56} size={12} tone="ink" bold>On-chip SRAM (small, fast)</Label>
        <Label x={475} y={76} size={12}>{s === 0 ? "Q₂ loaded" : s === 5 ? "O₂ = O / ℓ" : `Q₂ · K${Math.min(cur[s], 3)}ᵀ tile`}</Label>
        <Label x={475} y={98} size={12} tone={s === 0 ? "muted" : "clay"}>{["m = −∞, ℓ = 0", "m, ℓ, O updated", "m, ℓ, O updated", "m, ℓ, O updated (masked)", "nothing to do", "final O₂ ready"][s]}</Label>
        <rect x={350} y={146} width={250} height={64} rx={10} fill={palette.plum} fillOpacity={0.12} stroke={palette.plum} />
        <Label x={475} y={166} size={12} tone="ink" bold>HBM (large, slow)</Label>
        <Label x={475} y={186} size={12}>{s === 0 ? "read Q₂" : s >= 1 && s <= 3 ? `read K${cur[s]}, V${cur[s]}` : s === 4 ? "no traffic" : "write O₂ (once)"}</Label>
        <motion.path d="M 475 116 L 475 146" stroke={palette.muted} strokeWidth={1.8} markerEnd="url(#arrow)" animate={{ opacity: s === 4 ? 0.2 : 1 }} />
      </Svg>
    )} />
  );
}

function Memory() {
  const [n, setN] = useState(32768);
  const heads = 32;
  const full = n * n * 2 * heads; // FP16 scores for one layer, all heads
  const flash = n * 128 * 2 * heads; // output block traffic scale
  return (
    <div>
      <Slider label="Sequence length n" value={n} min={1024} max={131072} step={1024} onChange={setN} format={(v) => `${v}`} />
      <div className="mt-3 grid grid-cols-2 gap-3 text-center">
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">Standard: n×n FP16 scores, 32 heads, one layer</div><div className="font-mono text-sm">{fmt(full, "B")}</div></div>
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">FlashAttention: O(n) extra memory (output size)</div><div className="font-mono text-sm">{fmt(flash, "B")}</div></div>
      </div>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Naive attention computes <Tex>{"S=QK^\\top"}</Tex>, writes it to GPU memory, reads it back for softmax, writes the weights, and reads them again to multiply by
        <Tex>{"V"}</Tex>. The arithmetic is cheap; the round trips through slow memory are not. FlashAttention computes exactly the same result while keeping those intermediates on-chip.
      </p>

      <h2>The problem: an n×n matrix in slow memory</h2>
      <p>
        A GPU has a small, very fast on-chip SRAM (tens of MB across the chip, ~100–200 KB per streaming multiprocessor) and a large, much slower HBM.
        Standard attention materialises the <Tex>{"n\\times n"}</Tex> scores per head in HBM, so it is both memory-hungry and memory-bound.
      </p>
      <Figure caption="Memory for the score matrix alone, if materialised. Real implementations process heads in chunks, but the traffic is the same.">
        <Memory />
      </Figure>

      <h2>The trick: tiles and an online softmax</h2>
      <p>
        Softmax needs a whole row before it can normalise, which seems to force materialisation. The fix is the <strong>online softmax</strong>: process the row in chunks while
        keeping a running maximum <Tex>{"m"}</Tex> and running sum <Tex>{"\\ell"}</Tex>. When a new chunk raises the max, rescale what you have accumulated:
      </p>
      <Tex block>{"m' = \\max(m, \\tilde m),\\quad \\ell' = e^{m-m'}\\ell + \\sum_j e^{s_j-m'},\\quad O' = e^{m-m'}O + \\sum_j e^{s_j-m'}v_j"}</Tex>
      <p>Watch one block of queries sweep across the key/value blocks:</p>
      <Figure caption="Each tile is computed in SRAM, folded into running statistics, and thrown away. Result is mathematically identical to standard attention.">
        <Tiling />
      </Figure>

      <Callout>
        FlashAttention is <em>exact</em> and does not reduce FLOPs; it reduces HBM traffic from <Tex>{"O(n^2)"}</Tex> to roughly <Tex>{"O(n^2 d^2 / M)"}</Tex> for SRAM size <Tex>{"M"}</Tex>, and memory use from <Tex>{"O(n^2)"}</Tex> to <Tex>{"O(n)"}</Tex>.
        Training and long-prompt prefill speed up by several times; later versions (FlashAttention-2, -3) improve parallelism and use newer hardware features.
      </Callout>

      <h2>What about decode?</h2>
      <p>
        During decode there is a single query row, so the score vector is only <Tex>{"n"}</Tex> long and nothing big is materialised. The bottleneck is reading the KV cache.
        With few queries, one thread block would sweep the whole cache serially and leave the GPU idle, so decode kernels (&quot;Flash-Decoding&quot;, split-KV) split the
        cache across blocks, each producing partial <Tex>{"(m,\\ell,O)"}</Tex> that are merged with the same rescaling rule.
      </p>
      <Callout kind="warn">The tile size and SRAM budget are hardware specific; a kernel tuned for one GPU generation is not optimal for the next.</Callout>
      <p>Next: techniques that go further and cut attention&apos;s cost for very long contexts.</p>
    </>
  );
}
