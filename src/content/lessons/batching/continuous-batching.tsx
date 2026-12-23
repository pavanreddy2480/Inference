"use client";
import { useState } from "react";
import {
  Analogy, Arrow, Box, Callout, Choice, Code, DataTable, Figure, Label, Picture, Quiz, Recap, Slider, Stats, Svg, Tex, Term, palette, type Tone,
} from "@/components/kit";
import { MixedPass } from "@/components/figures/serving";

/* ----------------------------------------------------------------------------
 * Small widget: how much of a static batch is wasted, for a given length mix.
 * Lengths come from a seeded generator so server and browser agree.
 * ------------------------------------------------------------------------- */
function lcg(seed: number) {
  let s = seed;
  return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
}

type Mix = "same" | "mixed" | "chat";
function lengths(mix: Mix, n: number) {
  const r = lcg(11);
  return Array.from({ length: n }, () => {
    const u = r();
    if (mix === "same") return Math.round(180 + 40 * u); // 180-220 tokens
    if (mix === "mixed") return Math.round(20 + 480 * u); // 20-500 tokens, uniform
    return Math.max(5, Math.round(-Math.log(1 - u) * 150)); // long tail, mean about 150
  });
}

function StaticWaste() {
  const [mix, setMix] = useState<Mix>("chat");
  const [b, setB] = useState(16);
  const all = lengths(mix, 256);
  // Cut the stream into consecutive static batches of size b.
  let steps = 0, useful = 0;
  for (let i = 0; i < all.length; i += b) {
    const grp = all.slice(i, i + b);
    steps += Math.max(...grp) * grp.length;
    useful += grp.reduce((a, v) => a + v, 0);
  }
  const util = useful / steps;
  return (
    <div>
      <div className="space-y-3">
        <Choice label="Reply lengths" value={mix} onChange={setMix} options={[
          { value: "same", label: "All similar" },
          { value: "mixed", label: "Spread evenly" },
          { value: "chat", label: "Chat-like long tail" },
        ]} />
        <Slider label="Slots in the batch" value={b} min={2} max={64} onChange={setB} />
      </div>
      <Stats items={[
        ["Useful slot-steps (static)", `${(util * 100).toFixed(0)}%`],
        ["Wasted slot-steps (static)", `${((1 - util) * 100).toFixed(0)}%`],
        ["Useful slot-steps (continuous)", "≈ 100% while the queue is non-empty"],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Figures for the worked example: slot grids, flattening, the loop, CPU/GPU overlap.
 * ------------------------------------------------------------------------- */
const REQ_TONE: Record<string, Tone> = { A: "clay", B: "blue", C: "sage", D: "plum", E: "teal", F: "ochre", G: "blue", H: "sage" };
type Run = { r: string; from: number; len: number }; // from = first step (1-based)

/** One slot per row, one step per column. Cells not covered by a run are drawn as dashed idle boxes. */
function SlotGrid({ x, y, rows, steps, cw, ch, gap = 4, faint = false, idleText = true, joins = false }: {
  x: number; y: number; rows: Run[][]; steps: number; cw: number; ch: number; gap?: number; faint?: boolean; idleText?: boolean; joins?: boolean;
}) {
  return (
    <g opacity={faint ? 0.45 : 1}>
      {rows.map((runs, r) => Array.from({ length: steps }).map((_, c) => {
        const run = runs.find((q) => c + 1 >= q.from && c + 1 < q.from + q.len);
        const cx = x + c * cw, cy = y + r * (ch + gap);
        if (!run) return (
          <g key={`${r}-${c}`}>
            <rect x={cx} y={cy} width={cw - 3} height={ch} rx={4} fill={palette.sunken} stroke={palette.line} strokeDasharray="3 3" />
            {idleText && <text x={cx + (cw - 3) / 2} y={cy + ch / 2 + 4} textAnchor="middle" fontSize={11} fill={palette.muted}>idle</text>}
          </g>
        );
        const first = c + 1 === run.from;
        return (
          <g key={`${r}-${c}`}>
            <rect x={cx} y={cy} width={cw - 3} height={ch} rx={4} fill={palette[REQ_TONE[run.r]]} fillOpacity={0.5} stroke={palette[REQ_TONE[run.r]]} />
            {joins && first && run.from > 1 && <rect x={cx} y={cy} width={4} height={ch} rx={1.5} fill={palette.ink} />}
            {(!faint || first) && <text x={cx + (cw - 3) / 2} y={cy + ch / 2 + 4} textAnchor="middle" fontSize={faint ? 11 : 12} fontWeight={600} fill={palette.ink}>{run.r}</text>}
          </g>
        );
      }))}
    </g>
  );
}

const STATIC_ROWS: Run[][] = [
  [{ r: "A", from: 1, len: 8 }, { r: "E", from: 9, len: 4 }],
  [{ r: "B", from: 1, len: 2 }, { r: "F", from: 9, len: 6 }],
  [{ r: "C", from: 1, len: 5 }, { r: "G", from: 9, len: 2 }],
  [{ r: "D", from: 1, len: 3 }, { r: "H", from: 9, len: 3 }],
];
const CONT_ROWS: Run[][] = [
  [{ r: "A", from: 1, len: 8 }],
  [{ r: "B", from: 1, len: 2 }, { r: "E", from: 3, len: 4 }, { r: "H", from: 7, len: 3 }],
  [{ r: "C", from: 1, len: 5 }, { r: "G", from: 6, len: 2 }],
  [{ r: "D", from: 1, len: 3 }, { r: "F", from: 4, len: 6 }],
];

function StaticGrid() {
  const X0 = 70, CW = 39, CH = 32, Y0 = 44;
  const cut = X0 + 8 * CW - 1.5;
  return (
    <Svg w={640} h={232} label="Static batching grid: 4 slots by 14 steps; batch 1 (A to D) runs 8 steps, batch 2 (E to H) runs 6 steps, short requests leave idle cells">
      <Label x={X0 + 4 * CW} y={14} size={12} tone="ink" bold>batch 1: A B C D</Label>
      <Label x={X0 + 11 * CW} y={14} size={12} tone="ink" bold>batch 2: E F G H</Label>
      {Array.from({ length: 14 }).map((_, c) => <Label key={c} x={X0 + c * CW + 18} y={36} size={11}>{c + 1}</Label>)}
      <Label x={X0 - 10} y={36} anchor="end" size={11}>step</Label>
      {[0, 1, 2, 3].map((r) => <Label key={r} x={X0 - 10} y={Y0 + r * 36 + 20} anchor="end" size={12}>slot {r + 1}</Label>)}
      <SlotGrid x={X0} y={Y0} rows={STATIC_ROWS} steps={14} cw={CW} ch={CH} />
      <line x1={cut} y1={22} x2={cut} y2={Y0 + 4 * 36 + 4} stroke={palette.ink} strokeWidth={3} />
      <Label x={cut} y={Y0 + 4 * 36 + 18} size={11} tone="ink" bold>batch ends</Label>
      <Label x={320} y={224} size={12} tone="ink">56 slot-steps offered · 33 used · 23 idle (41%)</Label>
    </Svg>
  );
}

function ContinuousGrid() {
  const X0 = 150, CW = 35, CH = 28;
  const joins = [["E", "slot 2", 3], ["F", "slot 4", 4], ["G", "slot 3", 6], ["H", "slot 2", 7]] as const;
  return (
    <Svg w={660} h={348} label="Continuous batching grid: the same 8 requests finish in 9 steps; each freed slot is refilled from the queue the next step, shown under a faint copy of the 14-step static grid">
      <Label x={X0} y={16} anchor="start" size={12} tone="muted" bold>static, for comparison</Label>
      <SlotGrid x={X0} y={24} rows={STATIC_ROWS} steps={14} cw={CW} ch={14} gap={3} faint idleText={false} />
      <path d={`M${X0} 100 v6 H${X0 + 14 * CW - 3} v-6`} fill="none" stroke={palette.muted} strokeWidth={1.3} />
      <Label x={X0 + 7 * CW} y={122} size={12} tone="muted" bold>14 steps</Label>

      <Label x={X0} y={146} anchor="start" size={12} tone="ink" bold>continuous</Label>
      {Array.from({ length: 9 }).map((_, c) => <Label key={c} x={X0 + c * CW + 16} y={164} size={11}>{c + 1}</Label>)}
      {[0, 1, 2, 3].map((r) => <Label key={r} x={X0 + 9 * CW + 8} y={172 + r * 32 + 18} anchor="start" size={11}>slot {r + 1}</Label>)}
      <SlotGrid x={X0} y={172} rows={CONT_ROWS} steps={9} cw={CW} ch={CH} joins idleText={false} />
      <path d={`M${X0} 304 v6 H${X0 + 9 * CW - 3} v-6`} fill="none" stroke={palette.clay} strokeWidth={1.5} />
      <Label x={X0 + 4.5 * CW} y={326} size={12} tone="clay" bold>9 steps</Label>
      <Label x={X0 + 9 * CW + 8} y={326} anchor="start" size={12} tone="ink">36 offered · 33 used (92%)</Label>

      <Label x={12} y={146} anchor="start" size={12} tone="ink" bold>queue</Label>
      {joins.map(([r, s, st], k) => (
        <g key={r}>
          <rect x={12} y={160 + k * 36} width={118} height={28} rx={6} fill={palette[REQ_TONE[r]]} fillOpacity={0.18} stroke={palette[REQ_TONE[r]]} />
          <text x={22} y={179 + k * 36} fontSize={12} fontWeight={600} fill={palette.ink}>{r}</text>
          <text x={36} y={179 + k * 36} fontSize={11} fill={palette.ink}>→ {s}, step {st}</text>
        </g>
      ))}
      <rect x={12} y={312} width={4} height={14} rx={1.5} fill={palette.ink} />
      <Label x={22} y={324} anchor="start" size={11}>= joins here</Label>
    </Svg>
  );
}

function FlattenFig() {
  const reqs = [
    { r: "A", pos: "pos 412", n: 1 }, { r: "C", pos: "pos 88", n: 1 }, { r: "D", pos: "pos 1,530", n: 1 }, { r: "E", pos: "pos 0–599", n: 600 },
  ];
  const COLX = 262, COLW = 30, CY = 46;
  const seg = [12, 12, 12, 176]; // drawn heights (A, C, D are 1 row each, exaggerated)
  const segY = seg.map((_, i) => CY + seg.slice(0, i).reduce((a, b) => a + b, 0));
  const offs = [0, 1, 2, 3, 603];
  return (
    <Svg w={680} h={300} label="Four requests' new tokens are concatenated into one 603-row matrix with boundaries 0, 1, 2, 3, 603; linear layers use all rows in one GEMM, attention splits by request">
      <Label x={10} y={22} anchor="start" size={12} tone="ink" bold>new tokens this pass</Label>
      {reqs.map((q, i) => {
        const y = 40 + i * 44;
        const tone = REQ_TONE[q.r];
        return (
          <g key={q.r}>
            <Label x={10} y={y + 19} anchor="start" size={12} tone="ink" bold>{q.r}</Label>
            {q.n === 1
              ? <rect x={28} y={y + 4} width={20} height={22} rx={3} fill={palette[tone]} fillOpacity={0.55} stroke={palette[tone]} />
              : <g>
                  {Array.from({ length: 6 }).map((_, k) => <rect key={k} x={28 + k * 16} y={y + 4} width={14} height={22} rx={3} fill={palette[tone]} fillOpacity={0.55} stroke={palette[tone]} />)}
                  <Label x={134} y={y + 19} size={12} tone="ink">…</Label>
                  {[0, 1].map((k) => <rect key={k} x={146 + k * 16} y={y + 4} width={14} height={22} rx={3} fill={palette[tone]} fillOpacity={0.55} stroke={palette[tone]} />)}
                </g>}
            <Label x={q.n === 1 ? 56 : 28} y={y + 40} anchor="start" size={11}>{q.n === 1 ? `1 decode token, ${q.pos}` : `600 prompt tokens, ${q.pos}`}</Label>
            <Arrow x1={q.n === 1 ? 212 : 184} y1={y + 15} x2={COLX - 4} y2={+(segY[i] + seg[i] / 2).toFixed(1)} />
          </g>
        );
      })}
      {reqs.map((q, i) => (
        <rect key={q.r} x={COLX} y={segY[i]} width={COLW} height={seg[i]} fill={palette[REQ_TONE[q.r]]} fillOpacity={0.55} stroke={palette[REQ_TONE[q.r]]} />
      ))}
      {offs.map((o, i) => {
        const yy = i < 4 ? segY[i] : CY + 212;
        return <g key={o}><line x1={COLX + COLW} y1={yy} x2={COLX + COLW + 6} y2={yy} stroke={palette.ink} /><Label x={COLX + COLW + 9} y={yy + 4} anchor="start" size={11} tone="ink">{o}</Label></g>;
      })}
      <Label x={COLX + 15} y={CY - 10} size={12} tone="ink" bold>603 rows</Label>
      <Label x={10} y={238} anchor="start" size={12} tone="ink">one 603 × 4096 matrix, no padding</Label>
      <Label x={10} y={256} anchor="start" size={12} tone="plum" bold>cu_seqlens = [0, 1, 2, 3, 603]</Label>

      <Arrow x1={COLX + COLW + 34} y1={110} x2={372} y2={84} />
      <Arrow x1={COLX + COLW + 34} y1={180} x2={372} y2={204} />
      <rect x={376} y={30} width={296} height={104} rx={10} fill={palette.card} stroke={palette.blue} strokeWidth={1.5} />
      <Label x={388} y={50} anchor="start" size={12} tone="ink" bold>Linear layers + MLP: one big GEMM</Label>
      <rect x={392} y={60} width={14} height={52} rx={2} fill={palette.clay} fillOpacity={0.45} stroke={palette.clay} />
      <Label x={410} y={126} size={11}>603 rows</Label>
      <Label x={424} y={99} size={14} tone="ink">×</Label>
      <rect x={442} y={66} width={56} height={56} rx={3} fill={palette.blue} fillOpacity={0.25} stroke={palette.blue} />
      <Label x={470} y={98} size={11} tone="ink">W</Label>
      <Label x={510} y={86} anchor="start" size={11} tone="ink">all rows together,</Label>
      <Label x={510} y={102} anchor="start" size={11} tone="ink">weights read once</Label>

      <rect x={376} y={150} width={296} height={140} rx={10} fill={palette.card} stroke={palette.plum} strokeWidth={1.5} />
      <Label x={388} y={170} anchor="start" size={12} tone="ink" bold>Attention: split at the boundaries</Label>
      {[["A", 413], ["C", 89], ["D", 1531], ["E", 600]].map(([r, n], i) => {
        const h = Math.max(6, +(58 * (n as number) / 1531).toFixed(1));
        const x = 400 + i * 66;
        return (
          <g key={r as string}>
            <rect x={x} y={260 - h} width={40} height={h} rx={3} fill={palette[REQ_TONE[r as string]]} fillOpacity={0.3} stroke={palette[REQ_TONE[r as string]]} />
            <Label x={x + 20} y={276} size={11} tone="ink">{r} · {(n as number).toLocaleString("en-US")}</Label>
          </g>
        );
      })}
      <Label x={524} y={190} anchor="middle" size={11}>each reads only its own KV cache</Label>
    </Svg>
  );
}

function LoopFig() {
  const C = [330, 160], RX = 150, RY = 100;
  const steps = [
    { n: "1 Retire", s: "finished seqs, free KV", ang: -90, gpu: false },
    { n: "2 Admit", s: "slots, token budget, KV", ang: 198, gpu: false },
    { n: "3 Flatten", s: "one batch of tokens", ang: 126, gpu: false },
    { n: "4 Forward + sample", s: "one pass on the GPU", ang: 54, gpu: true },
    { n: "5 Stream", s: "new tokens to users", ang: -18, gpu: false },
  ].map((b) => ({ ...b, x: +(C[0] + RX * Math.cos(b.ang * Math.PI / 180)).toFixed(1), y: +(C[1] + RY * Math.sin(b.ang * Math.PI / 180)).toFixed(1) }));
  const BW = 140, BH = 46;
  const edge = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy);
    const t = Math.min(BW / 2 / Math.abs(dx || 1e-9), BH / 2 / Math.abs(dy || 1e-9)) + 6 / L;
    return [+(a.x + dx * t).toFixed(1), +(a.y + dy * t).toFixed(1), +(b.x - dx * t).toFixed(1), +(b.y - dy * t).toFixed(1)];
  };
  return (
    <Svg w={660} h={320} label="The engine loop: retire, admit from the queue, flatten, GPU forward pass, stream tokens to users, then back to retire">
      {steps.map((b, i) => {
        const [x1, y1, x2, y2] = edge(b, steps[(i + 1) % 5]);
        return <Arrow key={i} x1={x1} y1={y1} x2={x2} y2={y2} />;
      })}
      {steps.map((b) => (
        <g key={b.n}>
          <Box x={b.x - BW / 2} y={b.y - BH / 2} w={BW} h={BH} label={b.n} sub={b.s} tone={b.gpu ? "clay" : "plum"} fill={b.gpu} size={13} />
          <Label x={b.n.startsWith("2") ? b.x - BW / 2 + 4 : b.x + BW / 2 - 4} y={b.y - BH / 2 - 4} anchor={b.n.startsWith("2") ? "start" : "end"} size={11} tone={b.gpu ? "clay" : "plum"} bold>{b.gpu ? "GPU" : "CPU"}</Label>
        </g>
      ))}
      <Label x={C[0]} y={C[1] - 4} size={12} tone="ink" bold>whole loop ≈ 5–50 ms</Label>
      <Label x={C[0]} y={C[1] + 14} size={11}>the CPU part must be</Label>
      <Label x={C[0]} y={C[1] + 28} size={11}>a small fraction of it</Label>
      <Label x={44} y={78} size={12} tone="ink" bold>waiting</Label>
      {[0, 1, 2].map((k) => <rect key={k} x={16} y={88 + k * 30} width={56} height={24} rx={5} fill={palette.blue} fillOpacity={0.15} stroke={palette.blue} />)}
      {["req 9", "req 10", "req 11"].map((t, k) => <Label key={t} x={44} y={104 + k * 30} size={11} tone="ink">{t}</Label>)}
      <Arrow x1={74} y1={140} x2={steps[1].x - BW / 2 - 4} y2={steps[1].y} />
      <Label x={614} y={78} size={12} tone="ink" bold>users</Label>
      {["…the", "…42", "…and"].map((t, k) => (
        <g key={t}><rect x={584} y={88 + k * 30} width={60} height={24} rx={12} fill={palette.sage} fillOpacity={0.15} stroke={palette.sage} /><Label x={614} y={104 + k * 30} size={11} tone="ink">{t}</Label></g>
      ))}
      <Arrow x1={steps[4].x + BW / 2 + 4} y1={steps[4].y} x2={580} y2={130} />
    </Svg>
  );
}

function OverlapFig() {
  const X0 = 96, S = 17.5; // px per ms
  const px = (t: number) => +(X0 + t * S).toFixed(1);
  const blk = (y: number, a: number, b: number, tone: Tone, txt: string, key: string) => (
    <g key={key}>
      <rect x={px(a)} y={y} width={+((b - a) * S - 2).toFixed(1)} height={22} rx={4} fill={palette[tone]} fillOpacity={0.4} stroke={palette[tone]} />
      <text x={+((px(a) + px(b)) / 2 - 1).toFixed(1)} y={y + 15} textAnchor="middle" fontSize={11} fontWeight={600} fill={palette.ink}>{txt}</text>
    </g>
  );
  const idle = (y: number, a: number, b: number, key: string) => (
    <rect key={key} x={px(a)} y={y} width={+((b - a) * S - 2).toFixed(1)} height={22} rx={4} fill={palette.ochre} fillOpacity={0.12} stroke={palette.ochre} strokeDasharray="3 2" />
  );
  const lanes = (y: number, title: string) => (
    <g>
      <Label x={10} y={y - 8} anchor="start" size={12} tone="ink" bold>{title}</Label>
      <Label x={X0 - 8} y={y + 15} anchor="end" size={11}>CPU</Label>
      <Label x={X0 - 8} y={y + 43} anchor="end" size={11}>GPU</Label>
    </g>
  );
  const nm = ["n", "n+1", "n+2", "n+3"];
  return (
    <Svg w={640} h={250} label="Timeline from 0 to 30 ms: serially, the GPU idles 2 ms out of every 9 while the CPU schedules; overlapped, the CPU schedules the next step during the current forward pass and the GPU never idles">
      {lanes(30, "serial")}
      {[0, 9, 18, 27].map((t, k) => blk(30, t, t + 2, "plum", nm[k], `sc${k}`))}
      {[0, 9, 18, 27].map((t, k) => idle(58, t, t + 2, `si${k}`))}
      {[2, 11, 20].map((t, k) => blk(58, t, t + 7, "clay", `forward ${nm[k]}`, `sg${k}`))}
      {blk(58, 29, 30, "clay", "", "sg3")}
      <Label x={px(1)} y={96} size={11} tone="ochre" bold>idle</Label>

      {lanes(128, "overlapped")}
      {[[0, "n"], [2, "n+1"], [9, "n+2"], [16, "n+3"], [23, "n+4"]].map(([t, s], k) => blk(128, t as number, (t as number) + 2, "plum", s as string, `oc${k}`))}
      {[2, 9, 16, 23].map((t, k) => blk(156, t, t + 7, "clay", `forward ${nm[k]}`, `og${k}`))}

      <line x1={px(0)} y1={190} x2={px(30)} y2={190} stroke={palette.line} />
      {[0, 5, 10, 15, 20, 25, 30].map((t) => <g key={t}><line x1={px(t)} y1={190} x2={px(t)} y2={195} stroke={palette.line} /><Label x={px(t)} y={208} size={11}>{t} ms</Label></g>)}
      <Label x={320} y={238} size={12} tone="ink" bold>GPU idle: ~22% (2 of every 9 ms) → ~0%</Label>
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        <em>Why batching works</em> ended with a problem. Reading the weights once for many users makes the GPU dozens of times more productive, but the simple way
        of forming batches, grouping whole requests and running them to the end, fits language models badly. A request that wants &ldquo;yes&rdquo; sits in the same
        batch as one writing an essay, and a request that arrives a moment too late waits for the whole essay to finish.
      </p>
      <p>
        This chapter is about the fix that every modern LLM server uses: <strong>continuous batching</strong>. The idea fits in one sentence (re-decide who is in the
        batch after every single step) but it changes how the whole server is built. By the end you will be able to schedule a small batch by hand, explain why the
        model&apos;s matrix multiplications don&apos;t mind that the batch changes every few milliseconds, and read the two settings that control it in vLLM.
      </p>

      <h2>Static batching: the bus that waits for its slowest passenger</h2>
      <p>
        Start with the simplest scheme, called <Term tip="Form a batch of requests, run it until every request in it has finished, then form the next batch.">static batching</Term>{" "}
        (or request-level batching). The server takes a group of requests, runs decode steps until <em>every</em> one of them is done, returns the results, and only
        then looks at the queue again.
      </p>
      <p>
        Recall from <em>Prefill vs decode</em> that a reply is generated one token per step, and nobody knows in advance how many steps a reply will take: the model
        decides when to stop by emitting an end-of-sequence token. So the requests in a batch finish at different times, but the batch lasts as long as its longest
        member.
      </p>

      <h3>A worked example: eight requests, four slots</h3>
      <p>
        Our GPU can hold four sequences at once; call each place a <strong>slot</strong>. Eight requests, A to H, are already waiting in the queue. Their reply
        lengths, which the server cannot know beforehand, are:
      </p>
      <DataTable
        head={["Request", "A", "B", "C", "D", "E", "F", "G", "H"]}
        rows={[["Tokens to generate", "8", "2", "5", "3", "4", "6", "2", "3"]]}
      />
      <p>
        To keep the arithmetic easy, pretend each request&apos;s prompt is processed instantly and one step produces one token for every running sequence. Each step
        costs the same, about one weight read (we saw in <em>Why batching works</em> that the step time barely changes with batch size while decode is memory-bound).
      </p>
      <p>
        <strong>Static:</strong> batch 1 is A, B, C, D. It runs until A finishes, which takes 8 steps. B was done after step 2, D after step 3, C after step 5;
        their slots sit empty for the rest of the batch. Then batch 2 (E, F, G, H) runs for 6 steps, as long as F needs. Total: <strong>14 steps</strong>.
      </p>
      <p>
        Count the work. The batches offered 4 slots × 14 steps = 56 slot-steps, and the requests needed 8 + 2 + 5 + 3 + 4 + 6 + 2 + 3 = 33 tokens. So 23 slot-steps,
        about 41% of the GPU&apos;s capacity, produced nothing. Worse, E, F, G and H could not even start until step 8.
      </p>
      <Figure title="Short requests leave holes in the batch" caption="Notice the staircase of idle cells after each short request: 23 of the 56 slot-steps do nothing, and E to H cannot start until step 9."><StaticGrid /></Figure>

      <h2>The fix: decide the batch at every step</h2>
      <p>
        Look at that grid again and ask a simple question: when B finishes after step 2, why can&apos;t E move into B&apos;s slot for step 3? Nothing in the
        mathematics prevents it. One decode step produces exactly one token per running sequence, and each sequence&apos;s next token depends only on its own
        history. So the server can make a fresh decision after every step: drop the sequences that just finished and fill their slots from the queue.
      </p>
      <p>
        That is <strong>continuous batching</strong>, also called <strong>iteration-level scheduling</strong> (one forward pass is one iteration). The idea was
        introduced by the Orca system (Yu et al., OSDI 2022). NVIDIA&apos;s TensorRT-LLM calls the same thing <strong>in-flight batching</strong>. Today vLLM,
        SGLang, TensorRT-LLM, Hugging Face TGI and llama.cpp&apos;s server all do it.
      </p>
      <p>Replay the example with the new rule:</p>
      <DataTable
        head={["After step", "Who finished", "Who moves in", "Running next step"]}
        rows={[
          ["0 (start)", "", "A, B, C, D", "A B C D"],
          ["2", "B", "E", "A E C D"],
          ["3", "D", "F", "A E C F"],
          ["5", "C", "G", "A E G F"],
          ["6", "E", "H", "A H G F"],
          ["7", "G", "(queue empty)", "A H · F"],
          ["8", "A", "", "· H · F"],
          ["9", "H and F", "", "done"],
        ]}
      />
      <p>
        The same 33 tokens now take <strong>9 steps</strong> instead of 14: 36 slot-steps offered, 33 used, about 92%. The only idle slots are at the very end,
        when the queue is empty. And the late requests start much sooner: E waits 2 steps instead of 8, F waits 3, G 5 and H 6.
      </p>
      <Figure title="Fill each hole at the next step" caption="Notice that every hole is filled the step after it appears, so the same 33 tokens finish in 9 steps instead of 14."><ContinuousGrid /></Figure>
      <Analogy title="A restaurant, not a bus">
        <p>
          Static batching is a tour bus: it leaves with a full load, and nobody new boards until everyone has come back from the last stop. Continuous batching is a
          busy restaurant: the moment a table frees up, the host seats the next party from the line. The kitchen (the GPU) cooks every round of orders for whoever is
          seated right now.
        </p>
        <p>
          The analogy breaks in one useful place. In a restaurant, a bigger room means a longer kitchen round. Here, while decode is memory-bound, adding tables costs
          almost nothing, so the host should keep every table full.
        </p>
      </Analogy>
      <p>
        How much this matters depends on how different the reply lengths are. Real chat traffic has a long tail: most answers are short, a few are very long. Try it:
      </p>
      <Figure title="One long reply makes the batch wait" caption="Pick a mix of reply lengths and a batch size. With all-similar lengths, static batching wastes little. With the chat-like long tail, most slot-steps are wasted, and the waste grows with the batch, because a bigger batch is more likely to contain one very long reply. (256 simulated requests, seeded, illustrative.)">
        <StaticWaste />
      </Figure>
      <p>
        Published numbers show the size of the effect. Orca reported <strong>36.9× higher throughput</strong> than NVIDIA FasterTransformer at the same latency on
        GPT-3 175B. A widely cited 2023 benchmark by Anyscale measured up to about <strong>23×</strong> higher throughput for vLLM than for naive static batching
        with Hugging Face Transformers, though that figure also includes vLLM&apos;s memory management, which you will meet in the next lesson.
      </p>
      <Callout title="The one idea">
        Static batching asks <em>which requests should travel together?</em> once per batch. Continuous batching asks <em>which sequences run in the next step?</em>{" "}
        and answers it again every step, every few milliseconds.
      </Callout>

      <h2>New arrivals need a prefill</h2>
      <p>
        Our toy example pretended prompts cost nothing. They don&apos;t. When E moves into B&apos;s slot, its prompt must first go through a
        <strong> prefill</strong> (<em>Prefill vs decode</em>): all of E&apos;s prompt tokens are processed in one forward pass to build E&apos;s KV cache and
        produce its first output token. Only then does E join the decoders.
      </p>
      <p>
        Early systems ran a prefill as its own iteration, pausing everyone else. Orca, and every engine since, instead runs it <em>in the same iteration</em> as the
        decode steps of the sequences already running. So one forward pass might contain:
      </p>

      <Figure title="A long prompt and three short steps share a pass" caption="Three requests add one word each while a fourth brings its whole prompt."><MixedPass /></Figure>
      <ul>
        <li>A, C and D: <strong>1 token each</strong> (their next decode token),</li>
        <li>E: <strong>all 600 of its prompt tokens</strong> (its prefill).</li>
      </ul>
      <p>
        That is 603 tokens in one pass, from four different requests, at four different positions in four different conversations. How can one matrix multiplication
        handle that?
      </p>

      <h2>How one forward pass serves ragged requests</h2>
      <p>
        Here is the insight that makes it work, which Orca called <strong>selective batching</strong>. Split the layer into two kinds of work:
      </p>
      <ul>
        <li>
          <strong>Token-wise work</strong>: the QKV projection, the output projection, the MLP, the norms. Each token is multiplied by the same weights, and the result
          for one token does not depend on any other token. A matrix multiply does not care which request a row came from.
        </li>
        <li>
          <strong>Attention</strong>: each token must look only at the keys and values of <em>its own</em> conversation, in its own KV cache. This is the only place
          the request boundaries matter.
        </li>
      </ul>
      <p>
        So the engine <strong>flattens</strong> every token in the iteration into one long list, with no padding: the 603 tokens become a single 603 × 4096 activation
        matrix for Llama 3 8B, and every weight matrix is read once and multiplied by all 603 rows. For attention, it passes a small table of where each request&apos;s
        tokens start and end, and the attention kernel treats each request separately.
      </p>
      <Figure title="Only attention needs to know who is who" caption="Notice that only attention needs the request boundaries; every linear layer sees one 603-row matrix and reads its weights once."><FlattenFig /></Figure>
      <p>
        This &ldquo;ragged&rdquo; or &ldquo;variable-length&rdquo; layout is built into the kernels you met in <em>FlashAttention</em>. Its variable-length entry point
        takes the flattened queries and a cumulative-lengths array instead of a padded batch:
      </p>
      <Code title="FlashAttention's variable-length API (flash-attn, Python)">{`# q: [total_q_tokens, n_heads, head_dim]   all requests' new tokens, concatenated
# k, v: [total_k_tokens, n_kv_heads, head_dim]
# cu_seqlens_q = [0, 1, 2, 3, 603]   where each request's queries start and end
out = flash_attn_varlen_func(
    q, k, v,
    cu_seqlens_q=cu_seqlens_q, cu_seqlens_k=cu_seqlens_k,
    max_seqlen_q=600, max_seqlen_k=1530,
    causal=True,
)`}</Code>
      <p>
        Production engines go one step further and keep each request&apos;s K and V in small blocks spread over memory, with a table that says where each block is, and read them from there, so nothing is copied. That is the subject of
        <em> Fragmentation and PagedAttention</em>.
      </p>
      <p>
        Notice what flattening does for the hardware. Padding a static batch of 4 to the longest prompt would multiply hundreds of rows of zeros, burning real
        tensor-core time and memory. The flattened batch does only useful work, and it turns many small requests into one GEMM with enough rows to use the tensor
        cores well (<em>Making a matrix multiply fast</em>).
      </p>
      <Quiz
        q="In one iteration, the engine runs 50 decoding sequences and one 2,000-token prefill. How many times is each weight matrix read from HBM in that iteration?"
        choices={[
          "51 times, once per request",
          "2,050 times, once per token",
          "Once: all 2,050 tokens are flattened into one matrix and multiplied together",
          "Twice: once for the decoders and once for the prefill",
        ]}
        answer={2}
        explain="The token-wise layers don't care which request a row came from, so all 2,050 rows form a single GEMM and each weight matrix streams from HBM once (tiling may re-read pieces from L2, but not from HBM per request). Only attention splits the rows by request."
      />

      <h2>The scheduling loop</h2>
      <p>
        Put it together and a continuous-batching engine is a loop that runs once per forward pass, typically every 5 to 50 ms. Here is its shape, simplified from
        what vLLM and similar engines do:
      </p>
      <Code title="one engine iteration (simplified)">{`while True:
    # 1. Retire: sequences that emitted end-of-sequence or hit max_tokens leave,
    #    and their KV-cache memory is freed.
    running = [s for s in running if not s.finished]

    # 2. Admit: take waiting requests while there is room.
    #    Room means: a free slot (max_num_seqs), a token budget for this pass
    #    (max_num_batched_tokens), and enough free KV-cache memory.
    while waiting and fits(waiting[0], running):
        running.append(waiting.pop(0))      # its prompt is prefilled this pass

    # 3. Build the flattened batch: 1 token per decoder, the prompt per newcomer.
    batch = flatten(running)

    # 4. One forward pass on the GPU, then sample one token per sequence.
    next_tokens = model.forward(batch)

    # 5. Stream the new tokens to users; append them to each sequence.
    stream(next_tokens)`}</Code>
      <Figure title="The GPU does one step of five" caption="Notice that only step 4 runs on the GPU; the other four steps are CPU bookkeeping that must fit inside a few milliseconds."><LoopFig /></Figure>
      <p>Three limits decide whether a request <code>fits</code>, and you will see all three as settings in every engine:</p>
      <DataTable
        head={["Limit", "vLLM setting", "What it protects"]}
        rows={[
          ["Number of running sequences", <code key="a">--max-num-seqs</code>, "Bounds the batch; also sets the batch sizes CUDA graphs are captured for"],
          ["Tokens per forward pass", <code key="b">--max-num-batched-tokens</code>, "Bounds the iteration's length, so a huge prefill can't freeze everyone (next chapter)"],
          ["Free KV-cache memory", <code key="c">--gpu-memory-utilization</code>, "Every running sequence keeps its KV cache in HBM (Why batching works)"],
        ]}
      />
      <Code title="starting vLLM with explicit batching limits">{`vllm serve meta-llama/Llama-3.1-8B-Instruct \\
    --max-num-seqs 256 \\
    --max-num-batched-tokens 8192 \\
    --gpu-memory-utilization 0.90`}</Code>

      <h2>What makes it hard in practice</h2>
      <p>The loop looks simple. Three hardware facts you already know make it hard to run fast.</p>

      <h3>1. The CPU must keep up</h3>
      <p>
        Every iteration, the CPU retires, admits, builds the flattened input and the memory tables, launches the forward pass and turns the new token ids back into text. For Llama 3 8B on
        an H100 a decode step can be well under 10 ms, so even 2 ms of Python bookkeeping would idle the GPU for a fifth of the time. Recall from <em>Launch
        overhead and CUDA graphs</em> that launching hundreds of small kernels one by one is itself slow. Engines therefore capture CUDA graphs for a fixed set of
        batch sizes (for example 1, 2, 4, 8, 16, … up to a limit) and pad each iteration up to the nearest captured size. Newer engines also prepare iteration{" "}
        <Tex>{"n+1"}</Tex> on the CPU while the GPU runs iteration <Tex>{"n"}</Tex>, so the two overlap.
      </p>
      <Figure title="Plan the next step while this one runs" caption="Notice the dashed gaps in the serial GPU lane: preparing step n+1 while step n runs closes them."><OverlapFig /></Figure>

      <h3>2. Memory runs out mid-flight</h3>
      <p>
        When a request is admitted, nobody knows how long its reply will be, so nobody knows how much KV cache it will eventually need. If the engine reserved the
        maximum (say 8,192 tokens × 128 KiB = 1 GB per sequence for Llama 3 8B), only about 56 sequences would fit, most of them reserving space they never use. So
        engines allocate KV memory in small pieces as sequences grow. The risk is that the running sequences together grow past the memory available. Then the
        scheduler must <strong>preempt</strong>: pause a sequence, free its KV cache, and later recompute it (vLLM&apos;s default) or bring it back from CPU memory.
        How memory is carved into pieces is the next lesson, <em>Managing the KV cache</em>; how the scheduler picks the victim is part of <em>Scheduling, queues and SLOs</em>, two chapters from here.
      </p>

      <h3>3. A big prefill freezes the decoders</h3>
      <p>
        Our 603-token iteration hides a problem. While decode-only iterations are memory-bound and take about the time of one weight read, a long prompt makes the
        iteration compute-bound and much longer. If E&apos;s prompt were 8,000 tokens, A, C and D would wait for that entire prefill before getting their next
        token: a visible stutter in their stream. The fix is to cut the prompt into pieces, which is the whole subject of the next chapter.
      </p>
      <Picture>
        <p>
          Picture the GPU as a conveyor belt that leaves every few milliseconds. Each departure carries one token for every conversation on board plus, sometimes, a
          newcomer&apos;s whole prompt. Between departures, a dispatcher takes off the conversations that just finished and loads new ones from the line. The belt
          never waits for anyone in particular, and nobody waits for a stranger&apos;s essay.
        </p>
      </Picture>
      <Callout kind="warn" title="Simplifications">
        The worked example gave every step the same cost and every prompt zero cost. Real iterations vary in length with the number of prefill tokens and with the
        total KV bytes read. The throughput numbers from Orca and Anyscale come from specific models, hardware and traffic, and the gain on your traffic depends on
        how varied your reply lengths are.
      </Callout>
      <Quiz
        q="A team serves a classifier that always outputs exactly one token. Would continuous batching help much compared with static (dynamic) batching?"
        choices={[
          "Yes, about 20×, like for chat",
          "Not much: every request finishes after the same single step, so static batches have no idle slots to fill",
          "No, because continuous batching only works with long prompts",
          "Yes, because it removes the prefill",
        ]}
        answer={1}
        explain="Continuous batching wins by refilling slots freed by requests that finish early. If every request takes exactly the same number of steps, a static batch has no holes, and the classic dynamic batching from the previous chapter is already efficient."
      />

      <Recap items={[
        <>Static batching runs a group of requests until the longest finishes; short replies leave idle slots and late arrivals wait for the whole batch.</>,
        <>Continuous (iteration-level, in-flight) batching re-decides the batch after every forward pass: finished sequences leave, waiting ones join immediately.</>,
        <>In the worked example, the same 33 tokens took 9 steps instead of 14 (92% vs 59% of slots used); Orca reported 36.9× throughput over FasterTransformer.</>,
        <>Selective batching makes ragged batches cheap: token-wise layers run as one flattened GEMM with no padding, and only attention splits tokens by request.</>,
        <>The loop is bounded by a sequence limit, a per-pass token budget and free KV memory, and must run fast enough on the CPU to keep the GPU busy.</>,
      ]} />
      <p>Next: <em>Chunked prefill and mixed batches</em>, because one long prompt can still freeze everybody in the batch.</p>
    </>
  );
}
