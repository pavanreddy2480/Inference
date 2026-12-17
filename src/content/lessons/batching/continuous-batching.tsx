"use client";
import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { Callout, Code, Figure, Svg, Label, Slider, palette, type Tone } from "@/components/kit";

const SLOTS = 4;
const OUT = [3, 8, 2, 5, 4, 6, 2, 7]; // decode tokens per request; each request also needs 1 prefill step
const tones: Tone[] = ["clay", "ochre", "sage", "blue", "plum", "teal"];

type Cell = { req: number; kind: "P" | "D" } | null;

function schedule(continuous: boolean): { grid: Cell[][]; steps: number } {
  const lens = OUT.map((o) => o + 1);
  const grid: Cell[][] = Array.from({ length: SLOTS }, () => []);
  const put = (slot: number, t: number, c: Cell) => { grid[slot][t] = c; };
  if (continuous) {
    const free = Array(SLOTS).fill(0);
    OUT.forEach((_, r) => {
      const s = free.indexOf(Math.min(...free));
      for (let k = 0; k < lens[r]; k++) put(s, free[s] + k, { req: r, kind: k === 0 ? "P" : "D" });
      free[s] += lens[r];
    });
  } else {
    let t0 = 0;
    for (let g = 0; g < OUT.length; g += SLOTS) {
      const group = OUT.map((_, i) => i).slice(g, g + SLOTS);
      group.forEach((r, s) => { for (let k = 0; k < lens[r]; k++) put(s, t0 + k, { req: r, kind: k === 0 ? "P" : "D" }); });
      t0 += Math.max(...group.map((r) => lens[r]));
    }
  }
  const steps = Math.max(...grid.map((row) => row.length));
  grid.forEach((row) => { for (let i = 0; i < steps; i++) if (!row[i]) row[i] = null; });
  return { grid, steps };
}

function Timeline({ title, sched, t }: { title: string; sched: ReturnType<typeof schedule>; t: number }) {
  const cw = 31, L = 66, rowH = 34;
  const total = 17;
  return (
    <Svg w={L + total * cw + 10} h={SLOTS * rowH + 58} label={`${title}: GPU batch slots over time`}>
      <Label x={L} y={14} anchor="start" size={13} tone="ink" bold>{title}</Label>
      {sched.grid.map((row, s) => (
        <g key={s}>
          <Label x={L - 8} y={42 + s * rowH + 4} anchor="end" size={11}>slot {s}</Label>
          {Array.from({ length: total }).map((_, i) => {
            const c = row[i] ?? null;
            const done = i < t;
            if (!c) return <rect key={i} x={L + i * cw} y={26 + s * rowH} width={cw - 3} height={rowH - 6} rx={5} fill="none" stroke={palette.line} strokeOpacity={0.35} strokeDasharray="3 3" />;
            const tone = tones[c.req % tones.length];
            return (
              <g key={i}>
                <motion.rect x={L + i * cw} y={26 + s * rowH} width={cw - 3} height={rowH - 6} rx={5} fill={palette[tone]} stroke={palette[tone]}
                  animate={{ fillOpacity: done ? (c.kind === "P" ? 0.75 : 0.45) : 0.05, strokeOpacity: done ? 1 : 0.2 }} transition={{ duration: 0.2 }} />
                <motion.text x={L + i * cw + (cw - 3) / 2} y={26 + s * rowH + 17} textAnchor="middle" fontSize={11} fill={palette.ink} animate={{ opacity: done ? 1 : 0 }}>
                  {c.kind === "P" ? "P" : ""}{c.kind === "P" ? "" : c.req + 1}
                </motion.text>
              </g>
            );
          })}
        </g>
      ))}
      <motion.line animate={{ x1: L + t * cw - 2, x2: L + t * cw - 2 }} y1={22} y2={26 + SLOTS * rowH - 4} stroke={palette.ink} strokeWidth={2} />
      <Label x={L} y={SLOTS * rowH + 48} anchor="start" size={11}>iteration (one forward pass over the whole batch) →</Label>
    </Svg>
  );
}

function stats(sched: ReturnType<typeof schedule>, t: number) {
  let busy = 0, cap = 0, finished = 0;
  sched.grid.forEach((row) => {
    for (let i = 0; i < Math.min(t, sched.steps); i++) { cap++; if (row[i]) busy++; }
    const last = row.map((c, i) => (c ? i : -1)).reduce((a, b) => Math.max(a, b), -1);
    void last;
  });
  OUT.forEach((_, r) => {
    let end = 0;
    sched.grid.forEach((row) => row.forEach((c, i) => { if (c?.req === r) end = Math.max(end, i + 1); }));
    if (end <= t) finished++;
  });
  return { util: cap ? busy / cap : 0, finished };
}

function Demo() {
  const stat = useMemo(() => schedule(false), []);
  const cont = useMemo(() => schedule(true), []);
  const maxT = Math.max(stat.steps, cont.steps);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    if (t >= maxT) { setPlaying(false); return; }
    const id = setTimeout(() => setT((x) => x + 1), 600);
    return () => clearTimeout(id);
  }, [playing, t, maxT]);
  const a = stats(stat, t), b = stats(cont, t);
  const btn = "rounded-full border border-line2 px-3 py-1 text-sm text-soft transition hover:bg-hover";
  return (
    <div>
      <p className="mb-3 text-center text-sm text-muted">8 requests wait in a queue; the GPU batch holds 4. <b>P</b> = prefill iteration; numbers = the request generating a token.</p>
      <Timeline title="Static batching" sched={stat} t={t} />
      <div className="mt-1 text-center text-sm text-soft">Finished {a.finished}/8 · slot utilization so far {(a.util * 100).toFixed(0)}% · needs {stat.steps} iterations total</div>
      <div className="h-5" />
      <Timeline title="Continuous batching" sched={cont} t={t} />
      <div className="mt-1 text-center text-sm text-soft">Finished {b.finished}/8 · slot utilization so far {(b.util * 100).toFixed(0)}% · needs {cont.steps} iterations total</div>
      <div className="mt-4 flex items-center gap-2">
        <button className={btn} onClick={() => { if (t >= maxT) setT(0); setPlaying(!playing); }}>{playing ? "Pause" : t >= maxT ? "Replay" : "Play"}</button>
        <button className={btn} onClick={() => { setPlaying(false); setT(0); }}>Reset</button>
        <div className="flex-1"><Slider label="Iteration" value={t} min={0} max={maxT} onChange={(v) => { setPlaying(false); setT(v); }} /></div>
      </div>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Simple batching groups requests, runs them to completion, then starts the next group. But requests do not finish together: one wants 2 tokens, another 8.
        <strong> Continuous batching</strong> (also called iteration-level or in-flight batching) changes the batch <em>between every decode step</em>.
      </p>

      <h2>The problem with static batches</h2>
      <p>
        A static batch lasts as long as its longest request. Finished sequences leave empty slots that sit idle until the whole batch ends, and new arrivals wait for the next batch.
        Generation lengths vary widely, so much of the GPU's capacity is wasted.
      </p>

      <h2>Schedule at the iteration, not the request</h2>
      <p>
        Because one decode iteration generates exactly one token per sequence, a sequence can leave after any iteration, and a waiting request can take its place on the next one.
        This was introduced in the Orca system (2022) and is now standard in vLLM, TensorRT-LLM, SGLang and others. Press play to compare the two policies on identical work.
      </p>
      <Figure caption="Same 8 requests, 4 slots. Dashed boxes are idle slot-iterations. Continuous batching finishes the same work in fewer iterations.">
        <Demo />
      </Figure>

      <h3>The loop</h3>
      <Code title="scheduler (simplified)">{`while True:
    # 1. retire sequences that hit EOS or max length, freeing their KV memory
    running = [r for r in running if not r.finished]
    # 2. admit waiting requests while memory and batch limits allow
    while waiting and kv_blocks_free(waiting[0]) and len(running) < MAX_SEQS:
        running.append(waiting.pop(0))      # its prompt is processed this iteration
    # 3. one forward pass: prefill tokens for new requests + 1 decode token for the rest
    step(running)`}</Code>
      <p>
        Two details make this work in practice. First, <strong>sequences in a batch have different lengths</strong>, so attention must handle ragged inputs; engines flatten all tokens into one stream and track per-sequence boundaries instead of padding.
        Second, <strong>memory must be allocated per sequence on demand</strong>, because nobody knows in advance how long each output will be; that is what paged KV memory (next lesson) provides.
      </p>
      <Callout kind="warn">
        In the animation a prefill takes one iteration. In reality a long prompt is thousands of tokens and a much bigger iteration, which stalls everyone else's decoding. Engines split long prefills into chunks; the next chapter covers that trade-off.
      </Callout>
      <Callout>
        Static batching asks “which requests go together?”. Continuous batching asks “which requests run in the <em>next step</em>?”, and answers it again every step.
      </Callout>
    </>
  );
}
