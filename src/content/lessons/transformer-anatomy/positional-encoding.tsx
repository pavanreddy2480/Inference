"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Svg, Label, Tex, palette,
  Analogy, Picture, Recap, Quiz, Stats, Choice,
} from "@/components/kit";
import { Picture3D } from "@/components/kit/picture3d";

const f1 = (v: number) => v.toFixed(1);
const f2 = (v: number) => (Math.abs(v) < 0.005 ? 0 : v).toFixed(2);

/* ----------------------------------------------------------------------------
 * 1. Attention is order-blind: "dog bites man" vs "man bites dog".
 * ------------------------------------------------------------------------- */
const WVEC: Record<string, number[]> = { dog: [1.0, 0.3], bites: [0.1, 1.0], man: [0.7, -0.5] };
const ORDERS = { a: ["dog", "bites", "man"], b: ["man", "bites", "dog"] } as const;
/** A bare-bones attention: every word scores every word with a dot product, softmax, then averages the vectors. */
function attendFor(word: string, sent: readonly string[]) {
  const q = WVEC[word];
  const s = sent.map((w) => WVEC[w][0] * q[0] + WVEC[w][1] * q[1]);
  const m = Math.max(...s); const e = s.map((v) => Math.exp(v - m)); const z = e.reduce((a, b) => a + b, 0);
  const wts = e.map((v) => v / z);
  const out = [0, 1].map((j) => sent.reduce((acc, w, i) => acc + wts[i] * WVEC[w][j], 0));
  return { wts, out };
}

function OrderBlind() {
  const [o, setO] = useState<"a" | "b">("a");
  const sent = ORDERS[o];
  const { wts, out } = attendFor("dog", sent);
  const order = ["dog", "bites", "man"];
  return (
    <div>
      <Choice value={o} onChange={setO} options={[{ value: "a", label: "dog bites man" }, { value: "b", label: "man bites dog" }]} />
      <Svg w={660} h={250} label="Attention without position information gives the word dog exactly the same result in both sentences">
        <Label x={20} y={28} anchor="start" size={12} tone="ink" bold>the sentence</Label>
        {sent.map((w, i) => (
          <motion.g key={w} initial={false} animate={{ x: i * 96 }} transition={{ type: "spring", stiffness: 200, damping: 22 }}>
            <rect x={20} y={42} width={86} height={38} rx={8} fill={w === "dog" ? palette.clay : palette.blue} fillOpacity={0.15} stroke={w === "dog" ? palette.clay : palette.blue} strokeWidth={1.5} />
            <text x={63} y={66} textAnchor="middle" fontSize={15} fontWeight={600} fill={palette.ink}>{w}</text>
          </motion.g>
        ))}
        {[0, 1, 2].map((i) => <Label key={i} x={63 + i * 96} y={98} size={11}>{`slot ${i + 1}`}</Label>)}
        <Label x={20} y={136} anchor="start" size={12} tone="ink" bold>how much “dog” listens to each word</Label>
        {order.map((w, k) => {
          const i = (sent as readonly string[]).indexOf(w);
          return (
            <g key={w}>
              <text x={70} y={163 + k * 28} textAnchor="end" fontSize={12} fill={palette.ink}>{w}</text>
              <motion.rect x={78} y={151 + k * 28} height={18} rx={4} fill={palette.clay} fillOpacity={0.6} animate={{ width: +(wts[i] * 220).toFixed(1) }} />
              <text x={+(84 + wts[i] * 220).toFixed(1)} y={164 + k * 28} fontSize={12} fontFamily="var(--font-code)" fill={palette.ink}>{f2(wts[i])}</text>
            </g>
          );
        })}
        <line x1={400} y1={20} x2={400} y2={240} stroke={palette.line} />
        <Label x={420} y={28} anchor="start" size={12} tone="ink" bold>what “dog” gets out</Label>
        {out.map((v, j) => (
          <g key={j}>
            <rect x={420} y={44 + j * 34} width={110} height={28} rx={6} fill={palette.plum} fillOpacity={0.15} stroke={palette.plum} />
            <text x={475} y={63 + j * 34} textAnchor="middle" fontSize={14} fontFamily="var(--font-code)" fill={palette.ink}>{f2(v)}</text>
          </g>
        ))}
        <Label x={420} y={140} anchor="start" size={12}>Flip the order. These numbers</Label>
        <Label x={420} y={158} anchor="start" size={12}>do not change at all: the</Label>
        <Label x={420} y={176} anchor="start" size={12}>model sees a bag of words,</Label>
        <Label x={420} y={194} anchor="start" size={12}>not a sentence.</Label>
        <Label x={420} y={226} anchor="start" size={12} tone="clay" bold>same output in both orders</Label>
      </Svg>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Learned absolute positions: add a position vector to each slot.
 * ------------------------------------------------------------------------- */
const W4: Record<string, number[]> = { dog: [0.9, 0.2, -0.3, 0.5], bites: [0.1, 0.8, 0.4, -0.2], man: [0.6, -0.4, 0.3, 0.7] };
const P4 = [[0.3, -0.2, 0.1, 0.0], [-0.1, 0.3, -0.3, 0.2], [0.2, 0.1, 0.4, -0.4]];
function Cells({ x, y, v, tone }: { x: number; y: number; v: number[]; tone: "clay" | "ochre" | "plum" }) {
  return (
    <g>
      {v.map((n, j) => (
        <g key={j}>
          <rect x={x + j * 44} y={y} width={41} height={24} rx={4} fill={palette[tone]} fillOpacity={0.08 + Math.abs(n) * 0.4} stroke={palette.line} strokeWidth={0.8} />
          <text x={x + j * 44 + 20.5} y={y + 16} textAnchor="middle" fontSize={11} fontFamily="var(--font-code)" fill={palette.ink}>{f1(n)}</text>
        </g>
      ))}
    </g>
  );
}
function LearnedPositions() {
  const [o, setO] = useState<"a" | "b">("a");
  const sent = ORDERS[o];
  return (
    <div>
      <Choice value={o} onChange={setO} options={[{ value: "a", label: "dog bites man" }, { value: "b", label: "man bites dog" }]} />
      <Svg w={680} h={232} label="Learned position vectors are added to the word vectors, so the same word in a different slot gets a different input">
        <Label x={150} y={24} size={12} tone="ink" bold>word vector</Label>
        <Label x={360} y={24} size={12} tone="ink" bold>position vector</Label>
        <Label x={578} y={24} size={12} tone="ink" bold>what the model gets</Label>
        {sent.map((w, i) => {
          const sum = W4[w].map((v, j) => v + P4[i][j]);
          return (
            <motion.g key={`${o}-${i}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.1 }}>
              <text x={6} y={58 + i * 64} fontSize={13} fontWeight={600} fill={w === "dog" ? palette.clay : palette.ink}>{w}</text>
              <Label x={6} y={74 + i * 64} anchor="start" size={11}>{`slot ${i + 1}`}</Label>
              <Cells x={62} y={42 + i * 64} v={W4[w]} tone="clay" />
              <Label x={248} y={59 + i * 64} size={16} tone="ink">+</Label>
              <Cells x={272} y={42 + i * 64} v={P4[i]} tone="ochre" />
              <Label x={458} y={59 + i * 64} size={16} tone="ink">=</Label>
              <Cells x={490} y={42 + i * 64} v={sum} tone="plum" />
            </motion.g>
          );
        })}
        <Label x={340} y={226} size={11}>Position row i is the same for every sentence; only the word in that slot changes.</Label>
      </Svg>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Sinusoidal encoding as clock hands.
 * ------------------------------------------------------------------------- */
const DS = 16;
const omega = (i: number, base = 10000, d = DS) => Math.pow(base, (-2 * i) / d);
const sinPE = (p: number) => Array.from({ length: DS }, (_, j) => { const w = omega(Math.floor(j / 2)); return j % 2 === 0 ? Math.sin(p * w) : Math.cos(p * w); });

function Dial({ cx, cy, r, angle, tone = "clay", label, sub, wedge, angle2, tone2 = "blue" }: {
  cx: number; cy: number; r: number; angle: number; tone?: "clay" | "blue" | "plum"; label?: string; sub?: string; wedge?: number; angle2?: number; tone2?: "clay" | "blue";
}) {
  // angle measured counter-clockwise from the positive x axis (maths convention).
  const hx = cx + r * 0.85 * Math.cos(angle), hy = cy - r * 0.85 * Math.sin(angle);
  const h2 = angle2 !== undefined ? [cx + r * 0.85 * Math.cos(angle2), cy - r * 0.85 * Math.sin(angle2)] : null;
  let wedgePath = "";
  if (wedge !== undefined) {
    if (wedge >= 2 * Math.PI) wedgePath = "full";
    else {
      const ex = cx + r * Math.cos(wedge), ey = cy - r * Math.sin(wedge);
      wedgePath = `M ${cx} ${cy} L ${f1(cx + r)} ${cy} A ${r} ${r} 0 ${wedge > Math.PI ? 1 : 0} 0 ${f1(ex)} ${f1(ey)} Z`;
    }
  }
  return (
    <g>
      {wedgePath === "full" ? <circle cx={cx} cy={cy} r={r} fill={palette.sage} fillOpacity={0.25} /> : wedgePath && <path d={wedgePath} fill={palette.sage} fillOpacity={0.35} />}
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={palette.line} strokeWidth={1.5} />
      <line x1={cx + r - 4} y1={cy} x2={cx + r} y2={cy} stroke={palette.muted} />
      {h2 && <line x1={cx} y1={cy} x2={f1(h2[0])} y2={f1(h2[1])} stroke={palette[tone2]} strokeWidth={3} strokeLinecap="round" />}
      <line x1={cx} y1={cy} x2={f1(hx)} y2={f1(hy)} stroke={palette[tone]} strokeWidth={3} strokeLinecap="round" />
      <circle cx={cx} cy={cy} r={3} fill={palette.ink} />
      {label && <Label x={cx} y={cy + r + 16} size={11} tone="ink" bold>{label}</Label>}
      {sub && <Label x={cx} y={cy + r + 30} size={11}>{sub}</Label>}
    </g>
  );
}

function SinClocks() {
  const [p, setP] = useState(3);
  const pe = sinPE(p);
  return (
    <div>
      <Svg w={660} h={196} label="Eight clock hands, each turning at its own speed; the position sets every hand's angle">
        {Array.from({ length: DS / 2 }).map((_, i) => {
          const w = omega(i);
          const period = (2 * Math.PI) / w;
          return (
            <Dial key={i} cx={42 + i * 82} cy={50} r={32} angle={p * w} label={`pair ${i + 1}`}
              sub={period < 100 ? `turn: ${period.toFixed(1)}` : `turn: ${Math.round(period).toLocaleString("en-US")}`} />
          );
        })}
        <Label x={330} y={136} size={12} tone="ink" bold>{`the 16 numbers added for position ${p}  (sin, cos of each hand)`}</Label>
        {pe.map((v, j) => (
          <g key={j}>
            <rect x={10 + j * 40.5} y={148} width={38} height={28} rx={4} fill={v > 0 ? palette.clay : palette.blue} fillOpacity={+(0.1 + Math.abs(v) * 0.5).toFixed(3)} stroke={palette.line} strokeWidth={0.8} />
            <text x={29 + j * 40.5} y={166} textAnchor="middle" fontSize={11} fontFamily="var(--font-code)" fill={palette.ink}>{f2(v)}</text>
          </g>
        ))}
      </Svg>
      <Slider label="Position" value={p} min={0} max={400} onChange={setP} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Heatmap of sinusoidal encodings + similarity depends only on distance.
 * ------------------------------------------------------------------------- */
const NP = 120;
const PE_ALL = Array.from({ length: NP }, (_, p) => sinPE(p));
const dotPE = (a: number, b: number) => PE_ALL[a].reduce((s, v, j) => s + v * PE_ALL[b][j], 0);
function SinHeatmap() {
  const [p, setP] = useState(40);
  const cw = 5, ch = 8, X0 = 50, Y0 = 20;
  const sims = Array.from({ length: NP }, (_, q) => dotPE(p, q));
  const GY = 262, GH = 80;
  const path = sims.map((s, q) => `${q ? "L" : "M"} ${f1(X0 + q * cw + cw / 2)} ${f1(GY - (s / (DS / 2)) * GH)}`).join(" ");
  return (
    <div>
      <Svg w={680} h={316} label="Heatmap of sinusoidal position encodings and the similarity of one position to all others">
        <text x={14} y={Y0 + (DS * ch) / 2} fontSize={11} fill={palette.muted} textAnchor="middle" transform={`rotate(-90 14 ${Y0 + (DS * ch) / 2})`}>16 numbers</text>
        {PE_ALL.map((col, q) => col.map((v, j) => (
          <rect key={`${q}-${j}`} x={X0 + q * cw} y={Y0 + j * ch} width={cw} height={ch} fill={v > 0 ? palette.clay : palette.blue} fillOpacity={+(Math.abs(v) * 0.75).toFixed(3)} />
        )))}
        <rect x={X0 + p * cw - 1} y={Y0 - 3} width={cw + 2} height={DS * ch + 6} fill="none" stroke={palette.ink} strokeWidth={1.5} />
        <Label x={X0 + (NP * cw) / 2} y={Y0 + DS * ch + 14} size={11}>position 0 → 119 (each column is one position; fast pairs on top, slow pairs below)</Label>
        <line x1={X0} y1={GY} x2={X0 + NP * cw} y2={GY} stroke={palette.line} />
        <line x1={X0} y1={GY - GH} x2={X0 + NP * cw} y2={GY - GH} stroke={palette.line} strokeDasharray="3 3" />
        <Label x={X0 - 6} y={GY - GH + 4} anchor="end" size={11}>high</Label>
        <Label x={X0 - 6} y={GY + 4} anchor="end" size={11}>0</Label>
        <motion.path animate={{ d: path }} fill="none" stroke={palette.plum} strokeWidth={2} />
        <line x1={X0 + p * cw + cw / 2} y1={GY - GH - 4} x2={X0 + p * cw + cw / 2} y2={GY + 6} stroke={palette.ink} strokeDasharray="3 3" />
        <Label x={X0 + (NP * cw) / 2} y={GY + 26} size={11}>{`similarity (dot product) of position ${p} with every other position`}</Label>
        <Label x={X0 + (NP * cw) / 2} y={GY + 42} size={11} tone="plum" bold>{`${p} vs ${p + 5}: ${dotPE(p, Math.min(NP - 1, p + 5)).toFixed(2)}   ·   ${p} vs ${p + 20}: ${p + 20 < NP ? dotPE(p, p + 20).toFixed(2) : "—"}`}</Label>
      </Svg>
      <Slider label="Pick a position" value={p} min={0} max={NP - 25} onChange={setP} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. RoPE in 2D: rotate q and k by position; the score depends only on the gap.
 * ------------------------------------------------------------------------- */
const TH = (20 * Math.PI) / 180; // toy: 20 degrees per position
const Q0 = [1.0, 0.25], K0 = [0.85, 0.55];
const rot = (v: number[], a: number) => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)];
function RopePlane() {
  const [m, setM] = useState(5);
  const [n, setN] = useState(2);
  const [log, setLog] = useState<{ m: number; n: number; s: number }[]>([]);
  const q = rot(Q0, m * TH), k = rot(K0, n * TH);
  const score = q[0] * k[0] + q[1] * k[1];
  const C = [160, 130], S = 100;
  const pt = (v: number[]) => [f1(C[0] + v[0] * S), f1(C[1] - v[1] * S)];
  const [qx, qy] = pt(q), [kx, ky] = pt(k);
  const record = (mm: number, nn: number) => {
    const qq = rot(Q0, mm * TH), kk = rot(K0, nn * TH);
    setLog((l) => [{ m: mm, n: nn, s: qq[0] * kk[0] + qq[1] * kk[1] }, ...l].slice(0, 6));
  };
  const shift = () => { const mm = Math.min(30, m + 3), nn = Math.min(30, n + 3); if (mm - nn === m - n) { setM(mm); setN(nn); record(mm, nn); } };
  return (
    <div>
      <Svg w={660} h={266} label="A query arrow and a key arrow, each rotated by an angle proportional to its position">
        <circle cx={C[0]} cy={C[1]} r={S} fill="none" stroke={palette.line} strokeDasharray="3 4" />
        <line x1={C[0] - S - 15} y1={C[1]} x2={C[0] + S + 15} y2={C[1]} stroke={palette.line} />
        <line x1={C[0]} y1={C[1] - S - 15} x2={C[0]} y2={C[1] + S + 15} stroke={palette.line} />
        <line x1={C[0]} y1={C[1]} x2={qx} y2={qy} stroke={palette.clay} strokeWidth={3.5} strokeLinecap="round" />
        <line x1={C[0]} y1={C[1]} x2={kx} y2={ky} stroke={palette.blue} strokeWidth={3.5} strokeLinecap="round" />
        <circle cx={qx} cy={qy} r={5} fill={palette.clay} />
        <circle cx={kx} cy={ky} r={5} fill={palette.blue} />
        <text x={+qx + 8} y={+qy - 6} fontSize={12} fontWeight={700} fill={palette.clay}>{`q @ ${m}`}</text>
        <text x={+kx + 8} y={+ky + 14} fontSize={12} fontWeight={700} fill={palette.blue}>{`k @ ${n}`}</text>
        <Label x={340} y={34} anchor="start" size={13} tone="ink" bold>{`gap m − n = ${m - n}`}</Label>
        <Label x={340} y={56} anchor="start" size={12}>{`query turned ${m} × 20° = ${m * 20}°`}</Label>
        <Label x={340} y={74} anchor="start" size={12}>{`key turned ${n} × 20° = ${n * 20}°`}</Label>
        <Label x={340} y={92} anchor="start" size={12}>{`score q·k = ${score.toFixed(3)}`}</Label>
        <Label x={340} y={124} anchor="start" size={12} tone="ink" bold>scores you have recorded</Label>
        {log.length === 0 && <Label x={340} y={146} anchor="start" size={11}>press “Record” or “Shift both +3”</Label>}
        {log.map((e, i) => (
          <text key={i} x={340} y={146 + i * 18} fontSize={12} fontFamily="var(--font-code)" fill={palette.ink}>
            {`q@${String(e.m).padStart(2)}  k@${String(e.n).padStart(2)}  gap ${String(e.m - e.n).padStart(3)}  →  ${e.s.toFixed(3)}`}
          </text>
        ))}
      </Svg>
      <div className="space-y-2">
        <Slider label="Query position m" value={m} min={0} max={30} onChange={setM} />
        <Slider label="Key position n" value={n} min={0} max={30} onChange={setN} />
      </div>
      <div className="mt-3 flex flex-wrap gap-2 font-sans text-sm">
        <button onClick={() => record(m, n)} className="min-h-9 cursor-pointer rounded-full bg-sunken px-4 py-1.5 font-sans text-[0.92rem] font-medium text-ink transition hover:bg-hover">Record this score</button>
        <button onClick={shift} className="min-h-9 cursor-pointer rounded-full bg-sunken px-4 py-1.5 font-sans text-[0.92rem] font-medium text-ink transition hover:bg-hover">Shift both +3</button>
        <button onClick={() => setLog([])} className="min-h-9 cursor-pointer rounded-full bg-sunken px-4 py-1.5 font-sans text-[0.92rem] font-medium text-ink transition hover:bg-hover">Clear</button>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. RoPE with several pairs at different speeds.
 * ------------------------------------------------------------------------- */
function RopePairs() {
  const [m, setM] = useState(12);
  const [n, setN] = useState(9);
  const d = 12; // 6 pairs for the drawing
  const speeds = Array.from({ length: d / 2 }, (_, i) => omega(i, 10000, d));
  return (
    <div>
      <Svg w={660} h={184} label="Six pairs of a query and key vector, each pair rotating at its own speed">
        {speeds.map((w, i) => {
          const qa = 0.3 + m * w, ka = 0.9 + n * w;
          const gapDeg = ((((m - n) * w) * 180) / Math.PI) % 360;
          return (
            <g key={i}>
              <Label x={56 + i * 110} y={14} size={11}>{`${w >= 0.1 ? w.toFixed(2) : w.toPrecision(2)} rad / step`}</Label>
              <Dial cx={56 + i * 110} cy={68} r={42} angle={qa} angle2={ka} label={`pair ${i + 1}`} sub={`gap: ${gapDeg.toFixed(1)}°`} />
            </g>
          );
        })}
        <Label x={330} y={178} size={11}>red hand: query pair at position m · blue hand: key pair at position n</Label>
      </Svg>
      <div className="space-y-2">
        <Slider label="Query position m" value={m} min={0} max={500} onChange={setM} />
        <Slider label="Key position n" value={n} min={0} max={500} onChange={setN} />
      </div>
      <Stats items={[["Gap m − n", m - n], ["Fastest pair sees", "nearby detail"], ["Slowest pair sees", "far distances"]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 7. Context limit: angles the slow hands never saw in training.
 * ------------------------------------------------------------------------- */
const TRAIN = 8192;
const SLOW = [32, 40, 48, 56, 63];
const llamaW = (i: number) => Math.pow(500000, (-2 * i) / 128);
function ContextLimit() {
  const [p, setP] = useState(4096);
  const beyond = p > TRAIN;
  return (
    <div>
      <Svg w={660} h={190} label="Five slow RoPE pairs of Llama 3; green shows the angles reached during 8K-token training">
        {SLOW.map((i, k) => {
          const w = llamaW(i);
          const seen = TRAIN * w;
          const a = p * w;
          const outside = a > seen && seen < 2 * Math.PI;
          return (
            <Dial key={i} cx={66 + k * 132} cy={70} r={50} angle={a} tone={outside ? "clay" : "blue"} wedge={seen}
              label={`pair ${i + 1} of 64`} sub={seen >= 2 * Math.PI ? "all angles seen" : `seen: 0–${((seen * 180) / Math.PI).toFixed(1)}°`} />
          );
        })}
        <Label x={330} y={180} size={12} tone={beyond ? "clay" : "sage"} bold>
          {beyond ? `position ${p.toLocaleString("en-US")}: some hands point where training never went` : `position ${p.toLocaleString("en-US")}: every hand is inside familiar territory`}
        </Label>
      </Svg>
      <Slider label="Position" value={p} min={0} max={131072} step={512} onChange={setP} format={(v) => v.toLocaleString("en-US")} />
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
        You have now computed attention by hand, first with one head and then with many. Look back at that recipe and notice what is missing. The
        vector for “dog” is the same row of the embedding table whether “dog” is the first word or the fiftieth, and no step of attention ever
        asked <em>where</em> a word sits. That is a serious gap: “dog bites man” and “man bites dog” use the same three words and mean very different things.
        This chapter shows why the model cannot see order on its own, and the three main ways it is taught to.
      </p>

      <h2>The problem: attention sees a bag of words</h2>
      <p>
        Remember the four moves: score, scale, softmax, blend. Every one of them treats the words as a <em>set</em>, a bag with no order. The dot
        product between the query of “dog” and the key of “man” does not care which word came first. Softmax gives each score its share, wherever
        it stands in the row. And a weighted sum does not care about the order of its terms: 2 + 3 is 3 + 2.
      </p>
      <Figure title="Without positions, order is invisible" caption="Flip between the two sentences. The words move, but what “dog” computes (weights and output) does not change by even one digit.">
        <OrderBlind />
      </Figure>
      <p>
        Mathematicians call this <strong>permutation equivariance</strong>: shuffle the input words and each word gets back exactly the same answer, just
        in a shuffled slot. The parts of the layer after attention work on each word separately, so they cannot recover the order either. If we want the model to know that the dog did the biting, we must put the position into the numbers ourselves.
      </p>
      <p>
        Does the causal mask save us? Not really. It hides the words that come later, but among the words a token <em>can</em> see, attention
        still cannot tell the one next door from the one fifty places back.
      </p>

      <h2>Fix 1: learn a vector for every position</h2>
      <p>
        The simplest idea: make a second table, this one with one row per <em>position</em>. Row 0 is a vector for “first slot”, row 1 for “second
        slot”, and so on. Before the first layer, add the position&apos;s row to the word&apos;s row. Now “dog in slot 1” and “dog in slot 3” are different
        vectors, and attention can tell the two sentences apart.
      </p>
      <Figure title="Add a position and order matters" caption="Flip the order again. The position rows (yellow) stay put while the words move, so the sums (purple) for “dog” now differ between the sentences. Numbers are made up.">
        <LearnedPositions />
      </Figure>
      <p>
        These position rows are ordinary weights, learned during training like everything else. That is how GPT-2 (1,024 positions) and BERT
        (512 positions) work. It has two weaknesses:
      </p>
      <ul>
        <li><strong>A hard wall.</strong> The table has a fixed number of rows. GPT-2 simply has no vector for position 1,025.</li>
        <li><strong>No built-in idea of distance.</strong> Row 7 and row 8 are learned separately. Nothing in the design says they are neighbours, or that the gap from 7 to 8 is the same as from 107 to 108. The model has to discover that from data, for every pair of rows.</li>
      </ul>

      <h2>Fix 2: clock hands at different speeds</h2>
      <p>
        The original Transformer paper (2017) used a fixed formula instead of a learned table. It is easiest to understand as a set of clocks.
      </p>
      <Analogy title="Think of a clock">
        <p>
          A clock tells the time with hands turning at different speeds. The second hand alone repeats every minute, so it cannot tell 3:00 from 3:01.
          The hour hand alone moves too slowly to tell 3:00 from 3:01. Together, fast and slow hands pin down any time uniquely.
        </p>
        <p>
          Sinusoidal position encoding does the same thing with many hands. Each hand is a pair of numbers, the hand&apos;s cosine and sine, so it always
          has length 1. Moving one position forward turns every hand by its own fixed angle. The analogy breaks only in the details: there are many
          more hands than three, and each is slower than the last by a constant factor rather than by 60.
        </p>
      </Analogy>
      <Figure title="Position as a set of clock hands" caption="Drag the position. Pair 1 spins fast (a full turn every 6.3 positions); pair 8 barely moves. The 16 numbers below (each hand's sine and cosine) are added to the word vector.">
        <SinClocks />
      </Figure>
      <p>Written as a formula, for position <Tex>{"p"}</Tex> and hand number <Tex>{"i"}</Tex> in a vector of length <Tex>{"d"}</Tex>:</p>
      <Tex block>{"\\text{PE}(p, 2i) = \\sin\\!\\left(\\frac{p}{10000^{2i/d}}\\right), \\qquad \\text{PE}(p, 2i+1) = \\cos\\!\\left(\\frac{p}{10000^{2i/d}}\\right)"}</Tex>
      <p>
        The number 10000 is the <strong>base</strong>: it sets how slow the slowest hand is. Because each hand turns by the same angle per step,
        moving from position 7 to 8 looks exactly like moving from 107 to 108: every hand turns by the same amount. So the similarity between two
        positions depends on how far apart they are, not on where they are.
      </p>
      <Figure title="Every position has its own pattern" caption="Top: each column is one position's encoding (red positive, blue negative). Bottom: how similar the chosen position is to every other. Slide it and watch the curve keep its shape: only distance matters.">
        <SinHeatmap />
      </Figure>
      <p>
        That is a lovely property, but the encoding is still <em>added</em> to the word vector at the very bottom of the model. The word and the
        position are mixed into one vector, and every layer above has to untangle them before it can use the distance. Modern models found a cleaner way.
      </p>

      <h2>Fix 3: RoPE, rotate instead of add</h2>
      <p>
        Most large language models today, including Llama, Qwen, Mistral and Gemma, use <strong>rotary position embedding</strong> (RoPE). It keeps the
        clock idea but changes where and how it is applied.
      </p>

      <Picture3D scene="turning" title="Position is a twist" caption="Drag to look along the lines. Each step through the text turns every pair by its own fixed angle." />
      <p>
        Remember that the match between word A and word B is the dot product of A&apos;s <strong>query</strong> and B&apos;s <strong>key</strong>. That
        score is the place where position matters, so that is where RoPE puts it. RoPE does not touch the word vector at the bottom. Instead, inside every attention layer, it takes the query and the key, splits each
        into pairs of numbers, treats every pair as an arrow on a flat plane, and <strong>rotates</strong> that arrow by an angle proportional to
        the word&apos;s position.
      </p>
      <p>
        Why rotate? Because of one simple fact about dot products of arrows: the score depends only on the arrows&apos; lengths and on the angle
        <em> between</em> them. Turn both arrows by the same extra amount and the angle between them does not change, so neither does the score.
      </p>
      <Figure title="Only the gap between words counts" caption="Move the two positions. Press “Shift both +3” a few times, or record several pairs with the same gap: the score depends only on m − n. (Toy setting: 20° per position.)">
        <RopePlane />
      </Figure>
      <p>
        Put in symbols: the query at position <Tex>{"m"}</Tex> is turned by <Tex>{"m\\theta"}</Tex>, the key at position <Tex>{"n"}</Tex> by{" "}
        <Tex>{"n\\theta"}</Tex>. The angle between them changes by <Tex>{"(m-n)\\theta"}</Tex>, so
      </p>
      <Tex block>{"\\big(R_{m\\theta}\\, q\\big) \\cdot \\big(R_{n\\theta}\\, k\\big) \\;=\\; q \\cdot \\big(R_{(n-m)\\theta}\\, k\\big)"}</Tex>
      <p>
        The score sees only the gap <Tex>{"m-n"}</Tex>. The model gets <strong>relative</strong> position for free, at every layer, without any
        position vector being mixed into the word itself. And it adds no weights at all: the rotation angles come from a formula.
      </p>
      <p>
        A real attention head has 128 numbers, so 64 pairs, and each pair turns at its own speed, exactly like the sinusoidal clock hands:{" "}
        <Tex>{"\\theta_i = \\text{base}^{-2i/d}"}</Tex>. Fast pairs notice the difference between neighbouring words. Slow pairs change only over
        thousands of tokens, so they can tell “a little way back” from “very far back”.
      </p>
      <Figure title="Every pair turns at its own speed" caption="Drag both positions. In every dial the angle between the red (query) and blue (key) hands is set by the gap alone. Fast pairs (left) wrap around quickly; slow pairs (right) need large gaps to move.">
        <RopePairs />
      </Figure>
      <Picture>
        <p>
          Picture every query and key as a row of little clocks. A word&apos;s position sets all its clock hands. When two words meet in attention, what
          matters is how far apart their hands are, which is just how far apart the words are.
        </p>
      </Picture>
      <Callout kind="note" title="Where RoPE sits">
        RoPE is applied to queries and keys only, never to values, in every attention layer, right before the scores are computed. The base differs by model:
        10,000 in the original RoPE paper and Llama 2, 500,000 in Llama 3. A bigger base makes the slowest hands slower.
      </Callout>

      <h2>How long can a sentence be?</h2>
      <p>
        Every scheme has a limit set by training. With learned positions it is a hard wall: no row, no vector. With RoPE there is no wall, but there is a cliff.
        Llama 3 was pre-trained on sequences of 8,192 tokens. In that range the fast hands spin round many times and see every angle, but the
        slowest hands turn only a degree or so. Go past 8,192 and those slow hands point in directions the model never saw during training,
        and quality falls apart quickly.
      </p>
      <Figure title="Past the training length, new angles appear" caption="Five of Llama 3's 64 RoPE pairs (base 500,000). Green: angles reached during 8K-token training. Drag past 8,192 and the slow hands (right) leave the green and turn red.">
        <ContextLimit />
      </Figure>
      <p>
        This is why “context length” is a property of a trained model, not just of the code. Llama 3.1 stretched the same model family to 128K tokens by
        rescaling these rotation speeds and training a little more on long text. How those tricks work, and what long contexts cost in memory and
        compute, is the subject of the <em>Long context techniques</em> chapter in Part D.
      </p>
      <Callout>
        Attention by itself cannot see word order. Position is added either as a learned or sinusoidal vector at the bottom of the model, or, in most
        modern LLMs, by RoPE: rotating each pair of numbers in the queries and keys by an angle proportional to position, so attention scores depend on the
        distance between words.
      </Callout>

      <Quiz
        q="Without any position information (and with no mask), what does attention compute for the word “dog” in “man bites dog” compared with “dog bites man”?"
        choices={["Something completely different", "Exactly the same result", "The same result, but only if the sentence is short", "An error"]}
        answer={1}
        explain="Dot products, softmax and weighted averages all ignore order. Same words in, same answer for each word out."
      />
      <Quiz
        q="With RoPE, a query at position 10 meets a key at position 7. Which pair gives exactly the same score (same word vectors)?"
        choices={["Query at 7, key at 10", "Query at 103, key at 100", "Query at 20, key at 14", "Query at 10, key at 70"]}
        answer={1}
        explain="Only the gap m − n matters. 10 − 7 = 3 and 103 − 100 = 3. Swapping them gives a gap of −3, which is a turn the other way and usually a different score."
      />
      <Quiz
        q="GPT-2 uses a learned table of 1,024 position vectors. What happens with a 2,000-token input?"
        choices={["It works, just slower", "Positions beyond 1,024 have no vector, so the model cannot handle them as trained", "It automatically switches to RoPE", "The extra tokens are given position 0"]}
        answer={1}
        explain="A learned table is a hard wall. Inputs longer than the table must be cut or the model must be changed and retrained."
      />

      <Recap items={[
        <>Attention compares words as a set, so without help a transformer cannot tell “dog bites man” from “man bites dog”.</>,
        <><strong>Learned absolute positions</strong> add a trained vector per slot (GPT-2, BERT). Simple, but there is a hard length limit and no built-in notion of distance.</>,
        <><strong>Sinusoidal encodings</strong> are clock hands at many speeds: a fixed formula where similarity depends on distance.</>,
        <><strong>RoPE</strong> rotates each pair of numbers in queries and keys by an angle proportional to position. The dot product then depends only on the gap between words. No extra weights.</>,
        <>Models work well only up to the length they were trained on; beyond it, slow RoPE hands reach unfamiliar angles. Stretching that limit comes later.</>,
      ]} />
      <p>Next: <em>MLP blocks, norms and residuals</em>, because attention is now complete, but it is only half of a transformer layer.</p>
    </>
  );
}
