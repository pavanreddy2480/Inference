"use client";
import { useState, type ReactNode } from "react";
import {
  Analogy, Arrow, Callout, Choice, Code, DataTable, Figure, Label, Picture, Quiz, Recap, Slider, Stats, Svg, Tex, Term, palette, type Tone,
} from "@/components/kit";
import { RereadChunks } from "@/components/figures/serving";

/* Llama 3 8B in BF16 on one H100 SXM, the same ideal model as "Why batching works":
 * step time = max(bytes / bandwidth, FLOPs / peak). Attention FLOPs ignored. */
const P = 8e9;
const WBYTES = 16e9;
const KV_TOK = 131072; // 128 KiB per token
const BW = 3.35e12;
const PEAK = 989e12;
const CTX = 1024; // context of each decoding user

function iter(tokens: number, decoders: number) {
  const tMem = (WBYTES + decoders * CTX * KV_TOK) / BW;
  const tMath = (2 * P * tokens) / PEAK;
  return Math.max(tMem, tMath);
}
const ms = (s: number) => `${(s * 1e3).toFixed(s * 1e3 < 10 ? 1 : 0)} ms`;

function ChunkCalc() {
  const [users, setUsers] = useState(30);
  const [pExp, setPExp] = useState(13); // prompt 2^13 = 8192
  const [bExp, setBExp] = useState(9); // budget 512
  const prompt = 2 ** pExp, budget = 2 ** bExp;
  const decodeStep = iter(users, users);
  // Without chunking: the whole prompt rides in one iteration with the decoders.
  const whole = iter(prompt + users, users);
  // With chunking: each iteration carries all decode tokens first, the rest of the budget is prefill.
  const room = budget - users;
  let ttft = 0, chunks = 0, worst = decodeStep;
  if (room > 0) {
    let left = prompt;
    while (left > 0) {
      const c = Math.min(room, left);
      const t = iter(c + users, users);
      ttft += t; worst = Math.max(worst, t); left -= c; chunks++;
    }
  }
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Users already decoding" value={users} min={1} max={128} onChange={setUsers} />
        <Slider label="Newcomer's prompt" value={pExp} min={10} max={15} onChange={setPExp} format={() => `${prompt.toLocaleString("en-US")} tok`} />
        <Slider label="Token budget per iteration" value={bExp} min={7} max={13} onChange={setBExp} format={() => `${budget.toLocaleString("en-US")} tok`} />
      </div>
      <Stats items={[
        ["Normal decode step", ms(decodeStep)],
        ["Decoders' gap, no chunking", ms(whole)],
        ["Decoders' gap, chunked", room > 0 ? ms(worst) : "budget too small"],
        ["Newcomer's prefill, no chunking", ms(whole)],
        ["Newcomer's prefill, chunked", room > 0 ? `${ms(ttft)} in ${chunks} chunks` : "never finishes"],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Figures: iteration time vs tokens, stall vs chunked timelines, mixed meters, budget packing.
 * ------------------------------------------------------------------------- */
function IterCurve() {
  const [zoom, setZoom] = useState<"full" | "zoom">("full");
  const TMAX = zoom === "full" ? 8192 : 1024, YMAX = zoom === "full" ? 140 : 20;
  const X0 = 64, X1 = 610, Y0 = 236, Y1 = 26;
  const sx = (t: number) => +(X0 + (t / TMAX) * (X1 - X0)).toFixed(1);
  const sy = (v: number) => +(Y0 - (v / YMAX) * (Y0 - Y1)).toFixed(1);
  const pts = Array.from({ length: 161 }, (_, i) => {
    const t = (i / 160) * TMAX;
    return `${i ? "L" : "M"}${sx(t)} ${sy(iter(t, 30) * 1e3)}`;
  }).join(" ");
  const knee = 370;
  const dots = [
    { t: 30, v: iter(30, 30) * 1e3, txt: "decode, 30 users: 6 ms" },
    { t: 512, v: iter(512, 30) * 1e3, txt: "chunk of 512: 8 ms" },
    { t: 8192, v: iter(8222, 30) * 1e3, txt: "whole 8K prompt: 133 ms" },
  ].filter((d) => d.t <= TMAX);
  const xt = zoom === "full" ? [0, 2048, 4096, 6144, 8192] : [0, 256, 512, 768, 1024];
  const yt = zoom === "full" ? [0, 35, 70, 105, 140] : [0, 5, 10, 15, 20];
  return (
    <div>
      <Choice value={zoom} onChange={setZoom} options={[{ value: "full", label: "0 – 8,192 tokens" }, { value: "zoom", label: "Zoom: 0 – 1,024" }]} />
      <Svg w={640} h={280} label="Iteration time against tokens per iteration: flat near 6 ms up to the ridge, then a straight line up to 133 ms at 8,192 tokens">
        {yt.map((v) => <g key={v}><line x1={X0} y1={sy(v)} x2={X1} y2={sy(v)} stroke={palette.line} strokeOpacity={0.4} /><Label x={X0 - 6} y={sy(v) + 4} anchor="end" size={11}>{v}</Label></g>)}
        {xt.map((t) => <Label key={t} x={sx(t)} y={Y0 + 16} size={11}>{t.toLocaleString("en-US")}</Label>)}
        <line x1={X0} y1={Y0} x2={X1} y2={Y0} stroke={palette.muted} />
        <line x1={X0} y1={Y0} x2={X0} y2={Y1} stroke={palette.muted} />
        <Label x={(X0 + X1) / 2} y={Y0 + 36} size={12} tone="ink">tokens in one forward pass</Label>
        <Label x={X0 - 6} y={Y1 - 10} anchor="start" size={12} tone="ink">iteration time (ms)</Label>
        <path d={pts} fill="none" stroke={palette.clay} strokeWidth={2.2} />
        <line x1={sx(knee)} y1={sy(iter(knee, 30) * 1e3) - 6} x2={sx(knee)} y2={Y0} stroke={palette.plum} strokeDasharray="4 3" />
        {zoom === "full" ? (
          <>
            <Label x={128} y={228} anchor="start" size={11} tone="ochre">← memory-bound below the ridge (≈ 300 tokens): flat ≈ 6 ms</Label>
            <Label x={sx(4200) + 4} y={sy(70) + 20} anchor="start" size={11} tone="clay">compute-bound: each token adds ≈ 16 µs</Label>
          </>
        ) : (
          <>
            <Label x={sx(knee) + 6} y={Y0 - 10} anchor="start" size={11} tone="plum" bold>ridge ≈ 300–370 tokens</Label>
            <Label x={sx(150)} y={sy(6) - 12} size={11} tone="ochre">memory-bound: flat</Label>
            <Label x={sx(760)} y={sy(iter(760, 30) * 1e3) + 34} size={11} tone="clay">compute-bound: +16 µs / token</Label>
          </>
        )}
        {dots.map((d, i) => {
          const x = sx(d.t), y = sy(d.v);
          const full = zoom === "full";
          const lx = full ? [x + 22, x + 24, x - 10][i] : [x + 10, x - 10, x][i];
          const ly = full ? [116, 146, y + 4][i] : [y - 30, y - 34, y][i];
          const anchor = (full && i === 2) || (!full && i === 1) ? "end" : "start";
          return (
            <g key={d.t}>
              {full && i < 2 && <line x1={x + 2} y1={y - 5} x2={lx - 2} y2={ly + 4} stroke={palette.muted} strokeWidth={1} />}
              {!full && <line x1={x} y1={y - 5} x2={x} y2={ly + 4} stroke={palette.muted} strokeWidth={1} />}
              <circle cx={x} cy={y} r={5} fill={palette.clay} stroke={palette.card} strokeWidth={1.5} />
              <Label x={lx} y={ly} anchor={anchor} size={11} tone="ink" bold>{d.txt}</Label>
            </g>
          );
        })}
      </Svg>
    </div>
  );
}

/* Timeline helper shared by the stall and chunked pictures. Iterations: [start, end, decode share 0..1, label?]. */
type It = { a: number; b: number; dee: boolean; label?: string };
const TX0 = 92, TPX = 2.6; // px per ms, 0–200 ms
const tx = (t: number) => +(TX0 + t * TPX).toFixed(1);
function Timeline({ its, deeFirst, gap, label, footer }: { its: It[]; deeFirst: number; gap?: [number, number]; label: string; footer: ReactNode }) {
  const rows = ["User 1", "User 2", "… User 30", "Dee"];
  const RY = 58, RH = 30;
  return (
    <Svg w={640} h={248} label={label}>
      <Label x={10} y={36} anchor="start" size={11} tone="ink" bold>iterations</Label>
      {its.map((it, k) => {
        const w = +((it.b - it.a) * TPX - 1.5).toFixed(1);
        const d = it.dee ? Math.max(3, +(w * 30 / 512).toFixed(1)) : w;
        return (
          <g key={k}>
            <rect x={tx(it.a)} y={22} width={d} height={20} rx={2} fill={palette.blue} fillOpacity={0.45} stroke={palette.blue} strokeWidth={0.6} />
            {it.dee && <rect x={+(tx(it.a) + d).toFixed(1)} y={22} width={+(w - d).toFixed(1)} height={20} rx={2} fill={palette.ochre} fillOpacity={0.5} stroke={palette.ochre} strokeWidth={0.6} />}
            {it.label && <text x={+(tx(it.a) + w / 2).toFixed(1)} y={36} textAnchor="middle" fontSize={11} fontWeight={600} fill={palette.ink}>{it.label}</text>}
            {it.dee && w > 100 && <rect x={tx(it.a)} y={RY - 6} width={w} height={4 * RH + 2} rx={4} fill={palette.ochre} fillOpacity={0.08} />}
          </g>
        );
      })}
      {rows.map((r, i) => {
        const y = RY + i * RH;
        const ticks = i < 3 ? its.map((it) => it.b) : [deeFirst];
        return (
          <g key={r}>
            <Label x={10} y={y + 15} anchor="start" size={11} tone={i === 3 ? "ochre" : "ink"} bold={i === 3}>{r}</Label>
            <line x1={tx(0)} y1={y + 11} x2={tx(200)} y2={y + 11} stroke={palette.line} strokeOpacity={0.5} />
            {ticks.filter((t) => t <= 200).map((t, k) => <line key={k} x1={tx(t) - 1} y1={y + 3} x2={tx(t) - 1} y2={y + 19} stroke={palette[i === 3 ? "ochre" : "clay"]} strokeWidth={i === 3 ? 3 : 1.8} />)}
          </g>
        );
      })}
      <Label x={tx(deeFirst) + 6} y={RY + 3 * RH + 15} anchor="start" size={11} tone="ochre" bold>first token</Label>
      {gap && (
        <g>
          <path d={`M${tx(gap[0])} ${RY + 2 * RH + 26} v6 H${tx(gap[1]) - 1} v-6`} fill="none" stroke={palette.clay} strokeWidth={1.8} />
          <Label x={(tx(gap[0]) + tx(gap[1])) / 2} y={RY + 2 * RH + 46} size={12} tone="clay" bold>stall: 133 ms gap in every stream</Label>
        </g>
      )}
      <line x1={tx(0)} y1={RY + 4 * RH + 8} x2={tx(200)} y2={RY + 4 * RH + 8} stroke={palette.muted} />
      {[0, 50, 100, 150, 200].map((t) => <g key={t}><line x1={tx(t)} y1={RY + 4 * RH + 8} x2={tx(t)} y2={RY + 4 * RH + 13} stroke={palette.muted} /><Label x={tx(t)} y={RY + 4 * RH + 26} size={11}>{t} ms</Label></g>)}
      <Label x={320} y={238} size={12} tone="ink" bold>{footer}</Label>
    </Svg>
  );
}
const decodeRun = (from: number, to: number, step: number): It[] => {
  const out: It[] = [];
  for (let t = from; t + step <= to + 0.01; t += step) out.push({ a: +t.toFixed(2), b: +(t + step).toFixed(2), dee: false });
  return out;
};
const STALL_ITS: It[] = [...decodeRun(0, 30, 6), { a: 30, b: 163, dee: true, label: "Dee's prefill: 8,192 tokens, 133 ms" }, ...decodeRun(163, 200, 6)];
const CHUNK_ITS: It[] = [
  ...decodeRun(0, 30, 6),
  ...Array.from({ length: 17 }, (_, k) => ({ a: +(30 + k * 141 / 17).toFixed(2), b: +(30 + (k + 1) * 141 / 17).toFixed(2), dee: true, label: k === 0 ? "1" : k === 16 ? "17" : undefined })),
  ...decodeRun(171, 200, 6),
];
function StallFig() {
  return <Timeline its={STALL_ITS} deeFirst={163} gap={[30, 163]} label="Timeline 0 to 200 ms: users get a token every 6 ms until Dee's 133 ms prefill iteration, during which no user gets any token"
    footer="max inter-token latency: 6 ms → 133 ms" />;
}
function ChunkedFig() {
  return (
    <div>
      <Timeline its={CHUNK_ITS} deeFirst={171} label="Timeline 0 to 200 ms with 512-token chunks: 17 iterations of 8.3 ms, each 30 decode plus 482 prefill tokens; users keep getting a token every 8.3 ms and Dee's first token comes at 171 ms"
        footer="max ITL: 133 ms → 8.3 ms · Dee's prefill: 133 ms → 141 ms" />
      <div className="mt-2 flex flex-wrap justify-center gap-4 text-xs text-muted">
        <span><span className="mr-1 inline-block h-3 w-3 rounded-sm align-middle" style={{ background: palette.blue, opacity: 0.6 }} />30 decode tokens</span>
        <span><span className="mr-1 inline-block h-3 w-3 rounded-sm align-middle" style={{ background: palette.ochre, opacity: 0.6 }} />482 prefill tokens (Dee), chunks 1 … 17</span>
      </div>
    </div>
  );
}

function MixedMeters() {
  const cols = [
    { t: "Decode only", s: "30 users, 6 ms", mem: 1, comp: 0.08 },
    { t: "Prefill only", s: "8K prompt, 133 ms", mem: 0.04, comp: 1 },
    { t: "Mixed", s: "30 decode + 340 prefill, 6 ms", mem: 1, comp: 0.98 },
  ];
  const BH = 120, BY = 66;
  return (
    <Svg w={640} h={290} label="Three iterations with two meters each: decode only fills memory bandwidth but uses 8% of compute; prefill only fills compute but uses 4% of memory bandwidth; mixed fills both">
      {cols.map((c, i) => {
        const cx = 110 + i * 210;
        return (
          <g key={c.t}>
            <Label x={cx} y={22} size={13} tone="ink" bold>{`(${i + 1}) ${c.t}`}</Label>
            <Label x={cx} y={40} size={11}>{c.s}</Label>
            {[["memory BW", c.mem, "ochre"], ["tensor cores", c.comp, "clay"]].map(([n, v, tone], k) => {
              const x = cx - 52 + k * 62, h = +(BH * (v as number)).toFixed(1);
              return (
                <g key={n as string}>
                  <rect x={x} y={BY} width={42} height={BH} rx={4} fill={palette.sunken} stroke={palette.line} />
                  <rect x={x} y={BY + BH - h} width={42} height={h} rx={4} fill={palette[tone as Tone]} fillOpacity={0.55} stroke={palette[tone as Tone]} />
                  <Label x={x + 21} y={BY - 6} size={11} tone="ink" bold>{`${Math.round((v as number) * 100)}%`}</Label>
                  <Label x={x + 21} y={BY + BH + 16} size={11}>{(n as string).split(" ")[0]}</Label>
                  <Label x={x + 21} y={BY + BH + 30} size={11}>{(n as string).split(" ")[1]}</Label>
                </g>
              );
            })}
          </g>
        );
      })}
      <path d={`M530 ${BY + BH + 40} V${BY + BH + 52}`} stroke={palette.muted} strokeWidth={1.5} markerEnd="url(#arrow)" transform={`rotate(180 530 ${BY + BH + 46})`} />
      <Label x={630} y={256} anchor="end" size={11} tone="ink">the prefill tokens used the idle compute;</Label>
      <Label x={630} y={272} anchor="end" size={11} tone="ink">the decode tokens used the weight read the prefill needed anyway</Label>
    </Svg>
  );
}

function BudgetPack() {
  const X0 = 20, W = 600, sx = (n: number) => +(X0 + (n / 2048) * W).toFixed(1);
  const segs = [
    { a: 0, n: 64, tone: "blue" as Tone },
    { a: 64, n: 1200, tone: "ochre" as Tone },
    { a: 1264, n: 784, tone: "sage" as Tone },
  ];
  return (
    <Svg w={640} h={262} label="One iteration's 2,048-token budget packed in order: 64 decode tokens, 1,200 tokens finishing request P's prompt, and 784 tokens starting request Q's prompt; Q's rest and request R wait">
      <Label x={X0} y={18} anchor="start" size={12} tone="ink" bold>one iteration: token budget = 2,048</Label>
      {segs.map((s) => <rect key={s.a} x={sx(s.a)} y={62} width={+(sx(s.a + s.n) - sx(s.a) - 1.5).toFixed(1)} height={40} rx={4} fill={palette[s.tone]} fillOpacity={0.45} stroke={palette[s.tone]} />)}
      <line x1={sx(32)} y1={60} x2={sx(32)} y2={44} stroke={palette.blue} />
      <Label x={X0} y={38} anchor="start" size={11} tone="ink" bold>① 64 decode tokens (one per running user), always first</Label>
      <Label x={(sx(64) + sx(1264)) / 2} y={87} size={12} tone="ink" bold>② 1,200: end of P&apos;s prompt</Label>
      <Label x={(sx(64) + sx(1264)) / 2} y={120} size={11}>P&apos;s last chunk (unfinished prefill)</Label>
      <Label x={(sx(1264) + sx(2048)) / 2} y={87} size={12} tone="ink" bold>③ 784: start of Q</Label>
      <Label x={(sx(1264) + sx(2048)) / 2} y={120} size={11}>Q&apos;s chunk 1 of 3 (new prefill)</Label>
      <line x1={sx(2048)} y1={54} x2={sx(2048)} y2={110} stroke={palette.ink} strokeWidth={2.5} />
      <Label x={sx(2048)} y={50} anchor="end" size={11} tone="ink">budget full</Label>

      <Label x={X0} y={160} anchor="start" size={12} tone="ink" bold>still waiting</Label>
      <rect x={sx(1264)} y={170} width={+(sx(2048) - sx(1264) - 1.5).toFixed(1)} height={30} rx={4} fill={palette.sunken} stroke={palette.sage} strokeDasharray="4 3" />
      <Label x={(sx(1264) + sx(2048)) / 2} y={190} size={11} tone="ink">rest of Q: chunks 2–3, next iterations</Label>
      <Arrow x1={(sx(1264) + sx(2048)) / 2} y1={168} x2={(sx(1264) + sx(2048)) / 2} y2={128} dashed />
      <rect x={X0} y={170} width={120} height={30} rx={4} fill={palette.sunken} stroke={palette.line} strokeDasharray="4 3" />
      <Label x={X0 + 60} y={190} size={11} tone="ink">R: waiting</Label>
      <Label x={320} y={240} size={12} tone="ink">order every iteration: ① decode → ② unfinished prefills → ③ new prefills</Label>
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        <em>Continuous batching</em> ended with a warning. Thirty people are happily streaming replies, one token every few milliseconds, when a new user pastes an
        8,000-token document and asks for a summary. The engine admits the newcomer and runs its whole prompt through the model in the next iteration. For about a
        tenth of a second, all thirty streams freeze.
      </p>
      <p>
        This chapter is about the fix that every major engine now uses by default: <strong>chunked prefill</strong>, cutting long prompts into pieces and mixing
        each piece with everyone else&apos;s decode tokens. You will see why the freeze happens using the roofline, work out with real numbers how big the pieces
        should be, and discover a pleasant surprise: mixing prefill and decode in one pass doesn&apos;t just avoid the freeze, it fills compute the GPU was wasting
        anyway.
      </p>

      <h2>Two kinds of iteration</h2>
      <p>
        Recall from <em>Prefill vs decode</em> and <em>Why decode is memory-bound</em> the two personalities of a forward pass. Use the running example from
        <em> Why batching works</em>: Llama 3 8B in BF16 on one H100 SXM (about 989 TFLOP/s dense BF16 and 3.35 TB/s of HBM bandwidth).
      </p>
      <ul>
        <li>
          <strong>A decode iteration</strong> with 30 users processes 30 tokens. It must stream all 16 GB of weights plus each user&apos;s KV cache (30 × 1,024
          tokens × 128 KiB ≈ 4 GB), about 20 GB in total, which takes about <strong>6 ms</strong>. The math, 30 tokens × 16 GFLOP, would take only 0.5 ms. Memory-bound.
        </li>
        <li>
          <strong>A prefill iteration</strong> for an 8,192-token prompt processes 8,192 tokens. The weights are read once, but the math is 8,192 × 16 GFLOP ≈ 131
          TFLOP, about <strong>133 ms</strong> at peak. Compute-bound, by a lot.
        </li>
      </ul>
      <p>
        The step time follows the roofline rule you have used since <em>The roofline model</em>:
      </p>
      <Tex block>{"t_{\\text{iter}} \\approx \\max\\!\\left(\\frac{\\text{weight bytes} + \\text{KV bytes}}{\\text{BW}},\\ \\frac{2P \\cdot T}{\\text{peak}}\\right)"}</Tex>
      <p>
        where <Tex>{"T"}</Tex> is the number of tokens in the iteration, all requests together. The two terms cross when <Tex>{"T"}</Tex> reaches about 300 tokens
        for this model and GPU: the ridge point (about 295 FLOP per byte on an H100) shows up again, this time counted in tokens per iteration.
      </p>
      <Figure title="A few extra tokens are almost free" caption="Notice the long flat part, where extra tokens are almost free, and how far up the line the whole 8K prompt sits. Switch to the zoom to see the knee."><IterCurve /></Figure>

      <h2>The stall: one prefill freezes thirty streams</h2>
      <p>
        Without any special care, a continuous-batching engine admits the newcomer, call her Dee, and puts her whole 8,192-token prompt into the next iteration,
        together with the 30 decode tokens. That iteration has 8,222 tokens and takes about 133 ms.
      </p>
      <p>
        From the point of view of the 30 decoding users, the gap between two of their tokens, the <Term tip="Inter-token latency: the time between two consecutive output tokens of one request, as the user sees it in the stream.">inter-token latency</Term>{" "}
        (ITL), jumps from about 6 ms to about 133 ms: more than 20 times longer. If prompts like Dee&apos;s arrive every second, every stream on the server
        stutters every second. This is called a <strong>generation stall</strong>, and it is the main way prefill and decode <em>interfere</em> with each other.
      </p>
      <Figure title="One long prompt freezes everyone" caption="Notice the hole that opens in every stream at once while Dee's prompt runs as one long iteration."><StallFig /></Figure>
      <p>
        Older engines tried a policy choice instead: <strong>prefill-first</strong> (admit new prompts as soon as possible, which gives good time-to-first-token but
        causes stalls) or <strong>decode-first</strong> (finish decoding before taking new prompts, which keeps streams smooth but leaves newcomers waiting in the
        queue). The Sarathi-Serve paper (Agrawal et al., OSDI 2024) called this the <em>throughput-latency trade-off</em> and showed that you don&apos;t have to pick
        one side.
      </p>

      <h2>Chunked prefill: cut the prompt into pieces</h2>
      <p>
        The idea: give every iteration a fixed <strong>token budget</strong>, say 512 tokens. Each iteration first takes one decode token from every running user,
        then fills the rest of the budget with a slice of the waiting prompt. Dee&apos;s prompt is processed over several iterations, one <strong>chunk</strong> at a time:
      </p>
      <DataTable
        head={["Iteration", "Decode tokens", "Dee's prefill tokens", "Total", "Time (ideal)"]}
        rows={[
          ["1", "30", "482 (positions 0–481)", "512", "≈ 8.3 ms"],
          ["2", "30", "482 (positions 482–963)", "512", "≈ 8.3 ms"],
          ["…", "…", "…", "…", "…"],
          ["17", "30", "480 (the last piece)", "510", "≈ 8.3 ms"],
          ["18", "31 (Dee is decoding now)", "0", "31", "≈ 6 ms"],
        ]}
      />
      <p>
        Do the sums. The 30 users now get a token every 8.3 ms instead of every 6 ms: a little slower, but no 133 ms freeze. Dee&apos;s prompt takes 17 iterations ×
        8.3 ms ≈ 141 ms instead of 133 ms: about 6% longer. Nobody stalls, and the cost of smoothness is small.
      </p>
      <p>
        Why is the price so small? Because both of the iterations are near or above the ridge. Chunking does not create extra arithmetic: Dee&apos;s 8,192 tokens
        still need 131 TFLOP of math. It only spreads that math over 17 iterations, and the 30 decode tokens ride along in each one.
      </p>
      <p>
        How does chunk 2 know about chunk 1? Each chunk writes its keys and values into Dee&apos;s KV cache (<em>The KV cache</em>). When chunk 2 runs, its 482
        query tokens attend to the 482 cached keys from chunk 1 plus their own, with the causal mask. The result is mathematically the same as processing the whole
        prompt at once. Only the last chunk&apos;s final position produces Dee&apos;s first output token.
      </p>
      <Figure title="Small slices keep the ticks coming" caption="Notice that the ticks never stop: each 8.3 ms iteration carries the 30 decode tokens plus one slice of Dee's prompt, and she starts only 8 ms later than before."><ChunkedFig /></Figure>
      <Analogy title="One oven, many dishes">
        <p>
          A kitchen has one big oven that goes in for a fixed round every few minutes. Thirty tables each need a small reheated plate every round. A banquet order
          arrives that would fill the oven for an hour. Put it in all at once and thirty tables go hungry for an hour. Instead, the chef cooks the banquet in
          trays: each round carries the thirty small plates plus one banquet tray. The banquet finishes a little later than it would alone, and nobody else misses a round.
        </p>
      </Analogy>

      <h2>Choosing the token budget</h2>
      <p>
        The budget is the one knob that controls this trade-off. Try it with the calculator below; the numbers use the same ideal roofline model as
        <em> Why batching works</em>.
      </p>
      <Figure title="Pick a slice size" caption="Change the budget and watch the two prefill times and the decoders' gap. Around 256 tokens (below the ridge) the gap is the bare decode step, but the prompt needs many iterations and the newcomer waits longest. From about 512 upward each extra token costs the same, so the newcomer's prefill time barely changes while the decoders' gap grows with the budget. Ideal peak numbers; attention FLOPs ignored.">
        <ChunkCalc />
      </Figure>
      <p>Three regions appear, and each connects to something you already know:</p>
      <DataTable
        head={["Budget", "Iteration is…", "Decoders' gap", "Newcomer's prefill"]}
        rows={[
          ["Below ≈ 300 tokens", "memory-bound: the weight read sets the time", "≈ bare decode step (6 ms)", "Slow: many iterations, each paying a full weight read for few tokens"],
          ["Around 300–1,000", "just past the ridge", "Slightly above the decode step", "Close to the unchunked time"],
          ["Several thousand", "strongly compute-bound", "Grows with the budget (33 ms at 2,048)", "About the unchunked time"],
        ]}
      />
      <p>
        So the sweet spot sits a little above the ridge point, measured in tokens. Below it, chunks waste the weight read: each iteration streams 16 GB to do a
        few hundred tokens of work, and the prompt drags across many iterations. Far above it, each iteration is long again and the decoders feel it. Real
        engines pick the budget by profiling the actual model and GPU, because real kernels reach the compute roof later than the ideal model says.
      </p>
      <Callout title="The one idea">
        A token budget turns every iteration into a near-constant-length step. Decode tokens always go in first, prefill fills the remaining room, and no single
        prompt can make one iteration long enough to stall the streams.
      </Callout>

      <h2>The surprise: decode rides free in prefill, and prefill rides free in decode</h2>
      <p>
        Look at the plain decode iteration again. With 30 users it takes about 6 ms because it streams 20 GB, but the tensor cores could finish its arithmetic in
        0.5 ms. More than 90% of the compute in that iteration is wasted. How many extra tokens could we add before the iteration gets any longer?
      </p>
      <p>
        The memory time is fixed at about 6 ms. In 6 ms, at 16 GFLOP per token, the tensor cores can process about 6 ms × 989 TFLOP/s ÷ 16 GFLOP ≈ 370 tokens.
        The 30 decode tokens use 30 of them, so about <strong>340 prefill tokens fit for free</strong>: the iteration takes the same time with or without them.
      </p>
      <DataTable
        head={["Users decoding (1,024-token contexts)", "Decode step (ideal)", "Prefill tokens that ride for free"]}
        rows={[
          ["8", "≈ 5.1 ms", "≈ 300"],
          ["30", "≈ 6.0 ms", "≈ 340"],
          ["64", "≈ 7.3 ms", "≈ 390"],
          ["128", "≈ 9.9 ms", "≈ 480"],
        ]}
      />
      <p>
        It works the other way too. In a compute-bound prefill iteration, the 30 decode tokens add only 30 × 16 µs ≈ 0.5 ms of math to a long step: the decoders
        <em> piggyback</em> on the prefill. This was the observation of the first Sarathi paper (2023), which called it &ldquo;piggybacking decodes with chunked
        prefills&rdquo;. A mixed batch fills both halves of the roofline: the memory traffic of decode and the arithmetic of prefill overlap in the same pass.
      </p>
      <Figure title="Mixing both jobs fills the whole chip" caption="Notice that each pure iteration leaves one meter nearly empty, while the mixed iteration fills both in the same 6 ms."><MixedMeters /></Figure>
      <p>
        This is why chunked prefill is not only a latency fix. Sarathi-Serve, which combined chunked prefills with what it called <strong>stall-free
        scheduling</strong> (decode tokens are always admitted first, and prefill chunks only use the leftover budget), reported <strong>2.6× higher serving
        capacity</strong> than vLLM for Mistral-7B on one A100, up to <strong>3.7×</strong> for Yi-34B on two A100s, and up to <strong>5.6×</strong> for Falcon-180B
        spread over several GPUs, all while keeping even the slowest few percent of requests within a time limit. DeepSpeed-FastGen published a closely related scheme called <em>Dynamic SplitFuse</em> in late 2023.
      </p>

      <h2>Chunked prefill in real engines</h2>
      <p>
        The idea is now the default almost everywhere. vLLM&apos;s current engine (V1) enables chunked prefill whenever it can. Its documentation describes the policy
        in one line: the scheduler batches all pending decode requests first, then spends the remaining <code>max_num_batched_tokens</code> on pending prefills.
        Prompts that don&apos;t fit are split.
      </p>
      <Code title="vLLM: the token budget is max_num_batched_tokens">{`from vllm import LLM

# Smaller budget (e.g. 2048): smoother streams, better inter-token latency.
# Larger budget (8192 or more): better time to first token and throughput,
#   recommended by the vLLM docs especially for small models on large GPUs.
llm = LLM(
    model="meta-llama/Llama-3.1-8B-Instruct",
    max_num_batched_tokens=2048,
)`}</Code>
      <p>
        The other engines have the same knob under their own names: SGLang exposes a chunked-prefill size, and TensorRT-LLM supports chunked context together with
        its in-flight batching. In all of them the shape is identical: a per-iteration token budget, decode first, prefill in slices.
      </p>
      <Figure title="Running answers get their place first" caption="Notice the fixed-size bar and the order it is filled in: decode tokens, then unfinished prefills, then new prefills."><BudgetPack /></Figure>

      <h2>What chunking costs</h2>
      <p>Chunking is not entirely free. Three costs are worth knowing:</p>

      <Figure title="Later chunks read the early ones again" caption="Add chunks and watch the triangle grow."><RereadChunks /></Figure>
      <ul>
        <li>
          <strong>Re-reading the prompt&apos;s KV.</strong> Chunk <Tex>{"k"}</Tex> attends to the keys and values of all <Tex>{"k-1"}</Tex> earlier chunks, so those
          are read from HBM again for every chunk. With 17 chunks, the early part of Dee&apos;s KV cache is read up to 16 times. For moderate prompts this is small next
          to the weight traffic; for very long prompts with small chunks it adds up.
        </li>
        <li>
          <strong>Longer time to first token for the big prompt.</strong> Each of its chunks shares the iteration with decoders, and a too-small budget stretches it
          across many weight reads, as the calculator showed.
        </li>
        <li>
          <strong>It does not remove interference, only bounds it.</strong> Decoders still run a bit slower while a prefill is in progress (8.3 ms instead of 6 ms in
          our example). Workloads with very strict inter-token targets and very long prompts go further and put prefill and decode on <em>different GPUs</em>, the
          subject of <em>Disaggregated prefill and decode</em>.
        </li>
      </ul>
      <Callout kind="warn" title="Simplifications">
        All timings here are ideal roofline numbers at vendor peak, ignoring attention FLOPs (which grow with prompt length), kernel launch overhead and imperfect
        overlap. Real iterations are longer and the ridge sits higher in tokens. The decoders&apos; context is fixed at 1,024 tokens. Use the numbers for the
        shape of the trade-off, not for capacity planning.
      </Callout>
      <Picture>
        <p>
          Every iteration is a box of fixed size leaving the station every few milliseconds. The scheduler first puts in one token for every user who is mid-reply,
          then fills the empty space with slices of waiting prompts. A huge prompt never gets its own box; it travels in slices, a box at a time, and no box ever
          leaves late because of it.
        </p>
      </Picture>
      <Quiz
        q="An engine serves Llama 3 8B on an H100 with a token budget of 128. Streams are smooth, but users who paste long documents complain that the first token takes much longer than it used to. Why?"
        choices={[
          "Chunks of 128 make the attention result slightly wrong, so it must be recomputed",
          "128 is below the ridge (about 300 tokens here), so each iteration pays a full weight read for very few prefill tokens and the prompt needs many iterations",
          "The decoders get fewer tokens per iteration",
          "Chunked prefill disables the KV cache",
        ]}
        answer={1}
        explain="Below the ridge, an iteration's time is set by the weight read (about 5–6 ms) no matter how few tokens it carries. With room for only about 100 prefill tokens per iteration, an 8,192-token prompt needs about 80 iterations, roughly 0.5 s, versus about 0.14 s with a 512-token budget."
      />
      <Quiz
        q="With 30 users decoding, why can the engine add about 340 prefill tokens to a decode iteration without making it longer?"
        choices={[
          "Because prefill tokens don't need the weights",
          "Because the decode iteration is memory-bound: the tensor cores sit mostly idle while the weights stream, and those idle cycles can process prefill tokens",
          "Because prefill tokens are processed on the CPU",
          "Because the KV cache of the new prompt is already in memory",
        ]}
        answer={1}
        explain="The iteration's length is set by streaming about 20 GB from HBM (about 6 ms). In 6 ms the tensor cores could do about 370 tokens' worth of math, and the decoders use only 30. Extra prefill tokens fill that idle compute until the math time catches up with the memory time."
      />

      <Recap items={[
        <>Decode iterations are memory-bound (about 6 ms for 30 users here); a long prefill makes an iteration compute-bound and long (about 133 ms for 8,192 tokens).</>,
        <>Putting a whole long prompt into one iteration stalls every decoding stream for that long: the decoders&apos; inter-token latency jumps more than 20×.</>,
        <>Chunked prefill gives each iteration a token budget: decode tokens first, then slices of waiting prompts, so every iteration stays short.</>,
        <>The best budget sits a little above the ridge point in tokens; below it each chunk wastes a weight read, far above it the decoders slow down.</>,
        <>Mixed batches fill both halves of the roofline; Sarathi-Serve&apos;s stall-free scheduling reported 2.6–5.6× more serving capacity than vLLM under latency limits.</>,
      ]} />
      <p>Next: <em>Scheduling, queues and SLOs</em>, where we decide whose tokens go into each iteration when there isn&apos;t room for everyone.</p>
    </>
  );
}
