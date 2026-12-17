"use client";
import { useState } from "react";
import { Callout, Figure, Slider, Svg, Label, Tex, DataTable, Box, MatrixGrid, palette, fmt, type Tone } from "@/components/kit";

function Hierarchy() {
  const lv = [
    { n: "Registers", s: "~1 KB", t: "0–1 cycle", w: 120, tone: "clay" as Tone },
    { n: "L1 cache", s: "32–48 KB / core", t: "~4–5 cycles", w: 220, tone: "ochre" as Tone },
    { n: "L2 cache", s: "0.5–2 MB / core", t: "~14 cycles", w: 320, tone: "sage" as Tone },
    { n: "L3 cache", s: "tens of MB, shared", t: "~40–70 cycles", w: 420, tone: "blue" as Tone },
    { n: "DRAM", s: "100s of GB", t: "~200+ cycles (~80–100 ns)", w: 520, tone: "plum" as Tone },
  ];
  return (
    <Svg w={600} h={250} label="CPU memory hierarchy: bigger levels are slower">
      {lv.map((l, i) => (
        <g key={l.n}>
          <Box x={300 - l.w / 2} y={10 + i * 46} w={l.w} h={38} label={l.n} tone={l.tone} fill size={13} />
          {i > 0 && <Label x={300 + l.w / 2 - 10} y={10 + i * 46 + 24} anchor="end" size={11}>{l.s}</Label>}
          {i > 0 && <Label x={300 - l.w / 2 + 10} y={10 + i * 46 + 24} anchor="start" size={11}>{l.t}</Label>}
        </g>
      ))}
      <Label x={300} y={246} size={11}>Typical modern server core; figures are approximate.</Label>
    </Svg>
  );
}

function Blocking() {
  const N = 1024;
  const [T, setT] = useState(32);
  const l1 = 32 * 1024, elem = 4;
  const ws = 3 * T * T * elem; // one tile each of A, B, C
  const fits = ws <= l1;
  // Words loaded from the next level: naive ~ N^3 (B re-read); tiled ~ 2*N^3/T (A and B tiles reloaded) if fits
  const naive = 2 * N ** 3 * elem;
  const tiled = fits ? (2 * N ** 3 * elem) / T : naive;
  return (
    <div>
      <Svg w={600} h={150} label="Matrix multiply split into square tiles that fit in L1 cache">
        {[["A", 40], ["B", 210], ["C", 380]].map(([name, x]) => (
          <MatrixGrid key={name as string} x={x as number} y={30} rows={6} cols={6} cell={22}
            hl={(r, c) => (name === "A" ? (r < 2 ? "blue" : undefined) : name === "B" ? (c < 2 ? "sage" : undefined) : r < 2 && c < 2 ? "clay" : undefined)}
            label={name as string} />
        ))}
        <Label x={190} y={100} size={18} tone="ink">×</Label>
        <Label x={360} y={100} size={18} tone="ink">=</Label>
        <Label x={300} y={146} size={12}>Compute one C tile by streaming a row of A tiles and a column of B tiles through L1.</Label>
      </Svg>
      <div className="mt-3"><Slider label="Tile size T×T" value={Math.log2(T)} min={2} max={8} onChange={(v) => setT(2 ** v)} format={() => `${T}×${T}`} /></div>
      <div className="mt-4 grid grid-cols-3 gap-3 text-center">
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">3 tiles (FP32)</div><div className="font-mono text-sm">{fmt(ws, "B")}</div></div>
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">Fits 32 KB L1?</div><div className="font-mono text-sm" style={{ color: fits ? palette.sage : palette.clay }}>{fits ? "yes" : "no: spills"}</div></div>
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">Traffic from L2/L3 (N=1024)</div><div className="font-mono text-sm">{fmt(tiled, "B")} <span className="text-muted">({(naive / tiled).toFixed(0)}× less)</span></div></div>
      </div>
      <p className="mt-3 text-center text-sm text-muted">Bigger tiles reuse each loaded value more, until the working set no longer fits and reuse collapses.</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        A core can do hundreds of FLOPs in the time one DRAM access takes. Programs run fast on CPUs when almost every operand comes
        from a nearby cache. For matrix multiplication this is achieved by reorganizing the loops, not by changing the maths.
      </p>

      <h2>The hierarchy</h2>
      <Figure caption="Each level is roughly 3–10× larger and slower than the one above.">
        <Hierarchy />
      </Figure>
      <p>
        Data moves between levels in <strong>cache lines</strong> (64 bytes on x86 and most Arm cores). Touching one float loads its
        15 neighbours too, so walking memory in order is nearly free while jumping by large strides wastes most of each line.
        Hardware <strong>prefetchers</strong> detect sequential or constant-stride streams and fetch ahead, hiding latency, but they cannot guess irregular
        patterns such as pointer chasing.
      </p>

      <h2>Blocking a matmul</h2>
      <p>
        The textbook triple loop computing <Tex>{"C = AB"}</Tex> with <Tex>{"N \\times N"}</Tex> matrices reads a whole column of <Tex>{"B"}</Tex> for each
        output element. For large <Tex>{"N"}</Tex>, that column is evicted before reuse, so every multiply-add costs a cache miss.
        <strong> Blocking</strong> (tiling) splits the loops so each step works on small tiles that stay resident. With a tile of size <Tex>{"T"}</Tex>, each
        loaded value is reused about <Tex>{"T"}</Tex> times, cutting traffic by roughly <Tex>{"T"}</Tex>.
      </p>
      <Figure caption="Drag the tile size. The three tiles must fit in L1 together (about 3T² elements).">
        <Blocking />
      </Figure>

      <Callout>
        Arithmetic intensity is not fixed by the algorithm alone: it depends on how much of the data you can keep close. Blocking
        raises it from ~1 to ~<Tex>{"T"}</Tex> FLOP per loaded byte-pair, moving the kernel from memory-bound toward compute-bound.
      </Callout>

      <p>
        Production GEMM libraries nest this idea: an outer block sized for L2/L3, an inner one for L1, and a tiny <strong>micro-kernel</strong> holding a
        register tile (for example 6×16 outputs) updated with FMA instructions. They also <strong>pack</strong> tiles into contiguous buffers so the
        micro-kernel reads sequentially.
      </p>

      <h2>Data layout</h2>
      <DataTable
        head={["Choice", "Why it matters"]}
        rows={[
          ["Row- vs column-major", "Inner loop should walk the contiguous dimension."],
          ["NCHW vs NHWC (convs)", "NHWC keeps channels contiguous, which suits SIMD across channels."],
          ["Blocked / interleaved weights", "Pre-pack weights offline into the micro-kernel's read order (e.g. groups of 16 output channels)."],
          ["Alignment and padding", "Align to 64 B; pad dimensions to the vector width to avoid scalar tails."],
        ]}
      />
      <Callout kind="warn">
        Power-of-two leading dimensions (e.g. 4096-float rows) can map many rows to the same cache set and cause conflict misses; padding
        a row by a few elements sometimes speeds a kernel up noticeably.
      </Callout>
      <p>The GPU lessons next replace "a few big cores with caches" with thousands of lightweight threads that hide latency instead.</p>
    </>
  );
}
