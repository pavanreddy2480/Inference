"use client";
import { Watch } from "@/components/reader/Watch";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { 
  Callout, Tex, Analogy, Picture, Recap, Term,
  Plate, Btn, Range, Draw, Text, Cells, DrawPad, Samples, NetView, useDigit, useEase, ink, sign, num, POS, NEG, LOOK,
} from "@/components/kit";
import { Picture3D } from "@/components/kit/picture3d";
import { NeuronBalance } from "@/components/figures/anatomy/balance";
import { DigitPins } from "@/components/figures/anatomy/pins";
import { LayerMachine } from "@/components/figures/anatomy/layer";
import { FetchVersusMath } from "@/components/figures/anatomy/fetch";
import { forward, PARAMS, TRAINED } from "@/lib/digit-net";

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/* 1. Draw a digit; the computer receives 64 numbers. */
function DrawADigit() {
  const { x, empty } = useDigit();
  const full = x.filter((v) => v > 0).length;
  return (
    <Plate title="Draw a digit. The computer gets 64 numbers."
      say={empty ? "A blank page is 64 zeros." : <>Your drawing is centred, shrunk to 8 × 8 squares, and measured: <b>0 is bare paper and 16 is solid ink</b>. {full} of the 64 squares caught some ink. The network in this chapter sees only these numbers.</>}>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2"><DrawPad /><Samples /></div>
        <Draw h={(w) => w} label="The same drawing as an 8 by 8 grid of ink amounts from 0 to 16">
          {(w) => <Cells x={0} y={0} s={w} data={x} gap={2} numbers={(v) => Math.round(v * 16)} />}
        </Draw>
      </div>
    </Plate>
  );
}

/* 2. One neuron as a walk along a number line. */
const REASONS = ["Sunny", "Friends are free", "Homework left"];
function WeightedVote() {
  const [on, setOn] = useState([true, true, true]);
  const [w, setW] = useState([1.5, 2, -3]);
  const [b, setB] = useState(-1);
  const drag = useRef<number | null>(null);
  const vals = [b, ...w.map((v, i) => (on[i] ? v : 0))], ends: number[] = [];
  vals.reduce((a, v, i) => (ends[i] = Math.round((a + v) * 10) / 10), 0);
  const total = ends[3], go = total > 0;
  const set = (i: number, v: number) => { const q = clamp(Math.round(v * 10) / 10, -4, 4); if (i === 0) setB(q); else setW(w.map((o, k) => (k === i - 1 ? q : o))); };
  return (
    <Plate title="A neuron walks along a line, one reason at a time"
      controls={<>{REASONS.map((r, i) => <Btn key={r} on={on[i]} onClick={() => setOn(on.map((o, k) => (k === i ? !o : o)))}>{r}</Btn>)}</>}
      say={<>It ends at <b>{num(total)}</b>, {go ? <>right of zero, so you <b>go to the park</b>.</> : <>{total === 0 ? "exactly on" : "left of"} zero, so you <b>stay home</b>.</>} Drag an arrow’s round tip to change how much that reason matters.</>}>
      <Draw h={322} label={`Arrows for the bias and three reasons, laid end to end, finishing at ${num(total)}`}>
        {(W) => {
          const X = (v: number) => W / 2 + clamp(v, -6.4, 6.4) * (W / 13.4), Y = (i: number) => 66 + i * 58, row = (i: number) => (i ? REASONS[i - 1] : "Bias, your mood today");
          const move = (i: number) => (e: PointerEvent<SVGCircleElement>) => {
            if (drag.current !== i) return;
            const box = e.currentTarget.ownerSVGElement!.getBoundingClientRect();
            set(i, ((e.clientX - box.left) * (W / box.width) - W / 2) / (W / 13.4) - (i ? ends[i - 1] : 0));
          };
          return <>
            <rect x={W / 2} y={28} width={W / 2} height={254} fill={POS} opacity={go ? 0.13 : 0.04} style={{ transition: "opacity .3s" }} />
            <rect x={0} y={28} width={W / 2} height={254} fill={NEG} opacity={go ? 0.04 : 0.13} style={{ transition: "opacity .3s" }} />
            <Text x={W / 4} y={18} c={NEG} bold>Stay home</Text><Text x={W * 0.75} y={18} c={POS} bold>Go to the park</Text>
            <path d={`M${W / 2} 28V282`} stroke="var(--ink)" strokeWidth={1.5} />
            {vals.map((v, i) => {
              const a = X(i ? ends[i - 1] : 0), z = X(ends[i]), c = v >= 0 ? POS : NEG, off = i > 0 && !on[i - 1], left = Math.min(a, z), lx = clamp(left, 0, W - 182);
              return (
                <g key={i} opacity={off ? 0.4 : 1}>
                  {i < 3 && <path d={`M${z.toFixed(1)} ${Y(i)}V${Y(i + 1)}`} stroke="var(--ink)" strokeOpacity={0.35} strokeDasharray="2 4" />}
                  <path d={`M${a.toFixed(1)} ${Y(i)}H${z.toFixed(1)}`} stroke={c} strokeWidth={9} />
                  <Text x={lx} y={Y(i) - 14} a="start" halo>{row(i)}<tspan fontWeight={650} fill={c}>{off ? "  not today" : `  ${v > 0 ? "+" : ""}${num(v)}`}</tspan></Text>
                  {!off && <circle cx={z.toFixed(1)} cy={Y(i)} r={9} fill="var(--card)" stroke={c} strokeWidth={4} />}
                  {!off && <circle cx={z.toFixed(1)} cy={Y(i)} r={22} fill="transparent" role="slider" tabIndex={0} aria-label={`Weight of ${row(i)}`} aria-valuemin={-4} aria-valuemax={4} aria-valuenow={v} style={{ cursor: "ew-resize", touchAction: "pan-y" }}
                    onPointerDown={(e) => { drag.current = i; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={move(i)} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
                    onKeyDown={(e: KeyboardEvent) => { const s = { ArrowRight: 0.1, ArrowUp: 0.1, ArrowLeft: -0.1, ArrowDown: -0.1 }[e.key]; if (s) { e.preventDefault(); e.stopPropagation(); set(i, v + s); } }} />}
                </g>
              );
            })}
            <path d={`M${X(total).toFixed(1)} ${Y(3) + 14}V288`} stroke="var(--ink)" strokeWidth={2} />
            <path d={`M${(X(total) - 7).toFixed(1)} 288h14l-7 11z`} fill="var(--ink)" />
            <Text x={clamp(X(total), 40, W - 40)} y={318} bold size={16}>Total {num(total)}</Text>
          </>;
        }}
      </Draw>
    </Plate>
  );
}

/* 3. A real neuron: the reader's digit times 64 learned weights. */
function NeuronLooks() {
  const { x } = useDigit();
  const [k, setK] = useState(8);
  const [pick, setPick] = useState<number | null>(3);
  const w = TRAINED.W[k], prod = w.map((v, i) => v * x[i]);
  const up = prod.reduce((a, v) => a + Math.max(0, v), 0), down = prod.reduce((a, v) => a + Math.min(0, v), 0), z = up + down + TRAINED.b[k];
  return (
    <Plate title="A real neuron looks at your digit"
      say={<>{pick != null && <>In the marked square, ink {x[pick].toFixed(2)} × weight {num(w[pick], 2)} = <b>{num(prod[pick], 2)}</b>. </>}Add up all 64 squares and the bias, and the total is <b>{num(z)}</b>. {z > 0 ? "It is above zero, so this neuron speaks up." : "It is not above zero, so ReLU makes this neuron output 0."}</>}>
      <Draw h={(W) => (W - 56) / 3 + 124} label="Your digit multiplied square by square with one neuron's weights, then added up">
        {(W) => {
          const s = (W - 56) / 3, X = [0, s + 28, 2 * s + 56], y = 26, m = Math.max(3, up, -down) * 1.05, c = W / 2, L = (v: number) => c + (v / m) * (W / 2), by = y + s + 40;
          return <>
            {["Your digit", W < 440 ? "Weights" : "What it looks for", W < 440 ? "Result" : "What it found"].map((t, i) => <Text key={t} x={X[i] + s / 2} y={14} bold>{t}</Text>)}
            <Cells x={X[0]} y={y} s={s} data={x} gap={1} pick={pick} onPick={setPick} />
            <Text x={s + 14} y={y + s / 2 + 8} size={22}>×</Text>
            <Cells x={X[1]} y={y} s={s} data={w} kind="sign" max={0.9} gap={1} pick={pick} onPick={setPick} />
            <Text x={2 * s + 42} y={y + s / 2 + 8} size={22}>=</Text>
            <Cells x={X[2]} y={y} s={s} data={prod} kind="sign" max={0.7} gap={1} pick={pick} onPick={setPick} />
            <rect x={L(down).toFixed(1)} y={by} width={(c - L(down)).toFixed(1)} height={18} fill={NEG} style={{ transition: "all .25s" }} /><rect x={c} y={by} width={(L(up) - c).toFixed(1)} height={18} fill={POS} style={{ transition: "all .25s" }} />
            <path d={`M${c} ${by - 7}V${by + 25}`} stroke="var(--ink)" strokeWidth={1.5} />
            <path d={`M${L(z).toFixed(1)} ${by + 21}l-7 11h14z`} fill="var(--ink)" />
            <Text x={0} y={by - 9} a="start" c={NEG}>Against {num(down)}</Text><Text x={W} y={by - 9} a="end" c={POS}>For +{num(up)}</Text>
            <Text x={clamp(L(z), 60, W - 60)} y={by + 49} bold>Total {num(z)}</Text>
          </>;
        }}
      </Draw>
      <div className="mt-5 text-[0.95rem] text-ink">Clay squares want ink there and blue squares do not. Try another neuron:</div>
      <div className="mt-2 grid grid-cols-6 gap-2 sm:grid-cols-12">
        {TRAINED.W.map((q, i) => (
          <button key={i} type="button" onClick={() => setK(i)} aria-label={`Neuron ${i + 1}`} aria-pressed={i === k} className={`overflow-hidden rounded-md ${i === k ? "outline-3 outline-offset-2 outline-[var(--ochre)]" : "opacity-75 hover:opacity-100"}`}>
            <svg viewBox="0 0 8 8" className="block w-full" shapeRendering="crispEdges">{q.map((v, j) => <rect key={j} x={j % 8} y={Math.floor(j / 8)} width={1} height={1} fill={sign(v, 0.9)} />)}</svg>
          </button>
        ))}
      </div>
    </Plate>
  );
}

/* 4. Why the bend matters: neurons with and without ReLU, added up. */
const curveAt = (t: number) => 0.2 + 0.5 * t + 0.3 * Math.sin(7.54 * t);
const TS = range(97).map((i) => i / 96);
const FIT = (() => { const n = TS.length, mt = 0.5, my = TS.reduce((a, t) => a + curveAt(t), 0) / n; const s = TS.reduce((a, t) => a + (t - mt) * (curveAt(t) - my), 0) / TS.reduce((a, t) => a + (t - mt) ** 2, 0); return { s, c: my - s * mt }; })();
const SHARE = [1.7, -0.9, 1.4, -1.2, 0.8, 1.1, -0.7, 0.9];
function WhyBend() {
  const [n, setN] = useState(4);
  const [bend, setBend] = useState(true);
  const kn = range(n).map((i) => i / n), slope = kn.map((k) => (curveAt(k + 1 / n) - curveAt(k)) * n), jump = slope.map((s, i) => s - (i ? slope[i - 1] : 0));
  const share = SHARE.slice(0, n), sum = share.reduce((a, b) => a + b, 0);
  const part = (i: number, t: number) => (bend ? jump[i] * Math.max(0, t - kn[i]) : (FIT.s * share[i] * t) / sum);
  const whole = (t: number) => (bend ? curveAt(0) : FIT.c) + range(n).reduce((a, i) => a + part(i, t), 0);
  return (
    <Plate title="Without the bend, a hundred neurons are still one straight line"
      controls={<><Btn on={bend} onClick={() => setBend(true)}>With ReLU</Btn><Btn on={!bend} onClick={() => setBend(false)}>Without</Btn><Range label="Neurons" min={1} max={8} value={n} onChange={setN} /></>}
      say={bend ? <>Each small box is one neuron: flat, then a bend. <b>Added together, {n} of them {n === 1 ? "draws" : "draw"} {n} straight piece{n > 1 ? "s" : ""}</b>, and the pieces follow the curve.</> : <>Straight lines added together make a straight line. <b>However many neurons you add, this is the best they can do.</b></>}>
      <Draw h={(w) => 250 + (w - 7 * 8) / 8} label="A target curve, the sum of the neurons, and each neuron's own line below">
        {(w) => {
          const X = (t: number) => 4 + t * (w - 8), Y = (v: number) => 226 - v * 200, b = (w - 56) / 8;
          const line = (f: (t: number) => number) => "M" + TS.map((t) => `${X(t).toFixed(1)} ${Y(f(t)).toFixed(1)}`).join("L");
          return <>
            <path d={line(curveAt)} fill="none" stroke="var(--ink)" strokeOpacity={0.25} strokeWidth={9} strokeLinecap="round" />
            <path d={line(whole)} fill="none" stroke={LOOK} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />
            {bend && kn.map((k) => <circle key={k} cx={X(k).toFixed(1)} cy={Y(curveAt(k)).toFixed(1)} r={6} fill="var(--card)" stroke={LOOK} strokeWidth={3} />)}
            <Text x={X(0.27)} y={Y(0.72)} c="var(--muted)" a="start">the shape we want</Text>
            {range(n).map((i) => {
              const x0 = i * (b + 8), y0 = 246, q = (t: number) => clamp(y0 + b / 2 - part(i, t) * b * 0.2, y0 + 2, y0 + b - 2);
              return <g key={i}><rect x={x0} y={y0} width={b} height={b} rx={5} fill="var(--bg-sunken)" /><path d={"M" + TS.filter((_, j) => j % 4 === 0).map((t) => `${(x0 + 3 + t * (b - 6)).toFixed(1)} ${q(t).toFixed(1)}`).join("L")} fill="none" stroke={part(i, 1) >= 0 ? POS : NEG} strokeWidth={3} strokeLinejoin="round" /></g>;
            })}
          </>;
        }}
      </Draw>
    </Plate>
  );
}

/* 5. A layer is a matrix: one row of weights per output. */
const Wm = [[2, 0, 1], [-1, 3, 0], [0, 1, -2], [1, 1, 1]], xv = [1, 2, 3], outv = Wm.map((r) => r.reduce((a, w, i) => a + w * xv[i], 0));
function LayerAsMatrix() {
  const [r, setR] = useState(0);
  return (
    <Plate title="One row of weights makes one output"
      controls={<><Btn main onClick={() => setR((r + 1) % 4)}>{r === 3 ? "Start again" : "Next neuron"}</Btn><span className="text-[0.95rem] text-muted">or click any row</span></>}
      say={<><b>Neuron {r + 1}:</b> {Wm[r].map((w, i) => `${w < 0 ? `(${num(w, 0)})` : w} × ${xv[i]}`).join(" + ")} = <b>{num(outv[r], 0)}</b>. {r === 3 ? "All four outputs are done: 4 rows × 3 inputs = 12 multiply-adds." : "That is 3 multiply-adds."}</>}>
      <Draw h={250} label="A 4 by 3 grid of weights times 3 inputs gives 4 outputs">
        {(w) => {
          const c = Math.min(54, (w - 98) / 5), x0 = (w - 5 * c - 76) / 2, y = 30, wx = x0, ix = x0 + 3 * c + 38, ox = ix + c + 38, cy = (i: number) => y + i * c, iy = y + c / 2;
          const cell = (X: number, Y: number, v: string, fill: string, fg = "var(--ink)") => <><rect x={X + 1.5} y={Y + 1.5} width={c - 3} height={c - 3} rx={6} fill={fill} style={{ transition: "fill .25s" }} /><Text x={X + c / 2} y={Y + c / 2 + 7} size={20} bold c={fg}>{v}</Text></>;
          return <>
            <Text x={wx + 1.5 * c} y={16} bold>Weights</Text><Text x={ix + c / 2} y={16} bold>Inputs</Text><Text x={ox + c / 2} y={16} bold>Outputs</Text>
            {Wm.map((row, i) => (
              <g key={i} onClick={() => setR(i)} style={{ cursor: "pointer" }} opacity={i === r ? 1 : 0.55}>
                {row.map((v, j) => <g key={j}>{cell(wx + j * c, cy(i), num(v, 0), sign(v, 5))}</g>)}
                <rect x={ox - 30} y={cy(i)} width={c + 30} height={c} fill="transparent" />
                {cell(ox, cy(i), i <= r ? num(outv[i], 0) : "", i === r ? "var(--ink)" : "var(--bg-sunken)", i === r ? "var(--card)" : "var(--ink)")}
              </g>
            ))}
            {xv.map((v, j) => <g key={j}>{cell(ix, iy + j * c, String(v), ink(v / 9))}</g>)}
            <Text x={ix - 19} y={y + 2 * c + 7} size={22}>×</Text><Text x={ox - 19} y={y + 2 * c + 7} size={22}>=</Text>
            <rect x={wx - 2} y={cy(r) - 2} width={3 * c + 4} height={c + 4} rx={9} fill="none" stroke={LOOK} strokeWidth={3} style={{ transition: "y .25s" }} />
            <rect x={ix - 2} y={iy - 2} width={c + 4} height={3 * c + 4} rx={9} fill="none" stroke={LOOK} strokeWidth={3} />
          </>;
        }}
      </Draw>
    </Plate>
  );
}

/* 6. The whole network reads the reader's digit. */
function WholeNetwork() {
  const { x, strokes, empty } = useDigit();
  const run = forward(TRAINED, x);
  const [why, setWhy] = useState<number | null>(null);
  const [stage, setStage] = useState(3);
  useEffect(() => { setWhy(null); }, [strokes]);
  useEffect(() => { if (stage >= 3) return; const id = setTimeout(() => setStage(stage + 1), 650); return () => clearTimeout(id); }, [stage]);
  const f = why ?? run.best, push = run.h.map((h, i) => h * TRAINED.V[f][i]), pro = push.filter((v) => v > 0.05).length, con = push.filter((v) => v < -0.05).length;
  return (
    <Plate title="Now the whole network reads your digit"
      controls={<Btn main onClick={() => setStage(0)}>Run it slowly</Btn>}
      say={empty ? "Draw something for the network to read." : stage < 3 ? ["The ink enters.", "Each of the 12 neurons compares it with the pattern it learned.", "The active neurons vote for and against every answer."][stage]
        : why !== null && why !== run.best ? <><b>Why not {why}?</b> {pro} neuron{pro === 1 ? "" : "s"} pushed for it (clay) and {con} pushed against it (blue). The {run.best} collected more support, so {why} ended at {run.p[why] < 0.01 ? "under 1" : Math.round(run.p[why] * 100)}%.</>
        : <>It says <b>{run.best}</b>, and is {Math.round(run.p[run.best] * 100)}% sure. Clay lines voted for that answer and blue lines against. Click another answer to ask “why not?”</>}>
      <div className="mb-5 grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-end gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,3fr)]">
        <DrawPad />
        <Samples />
      </div>
      <NetView x={x} net={TRAINED} run={run} stage={stage} focus={f} onFocus={setWhy} />
    </Plate>
  );
}

/* 7. Powers of ten: how far this network is from a language model. */
const SIZES = [
  { n: PARAMS, k: "Our digit reader", a: "1 mm², a grain of sand" },
  { n: 25.6e6, k: "ResNet-50, sees photos", a: "a bathroom tile" },
  { n: 1.5e9, k: "GPT-2", a: "a small table" },
  { n: 8e9, k: "Llama 3 8B", a: "a small bedroom" },
  { n: 70e9, k: "Llama 3 70B", a: "a small flat" },
  { n: 405e9, k: "Llama 3.1 405B", a: "a basketball court" },
];
const WALL = [...TRAINED.W.flat(), ...TRAINED.b, ...TRAINED.V.flat(), ...TRAINED.c]; // all 910 numbers, 35 × 26
const count = (n: number) => (n >= 1e9 ? `${+(n / 1e9).toFixed(1)} billion` : n >= 1e6 ? `${+(n / 1e6).toFixed(1)} million` : n.toLocaleString("en-US"));
function StepBack() {
  const [i, setI] = useState(0);
  const [lg] = useEase([Math.log10(SIZES[i].n)], 1400);
  const m = SIZES[i], times = m.n / PARAMS;
  return (
    <Plate title="Step back until the network disappears"
      controls={<><Btn main onClick={() => setI((i + 1) % SIZES.length)}>{i === SIZES.length - 1 ? "Back to our network" : "Step back"}</Btn><Btn disabled={i === 0} onClick={() => setI(i - 1)}>Closer</Btn></>}
      say={i === 0 ? <>This is the whole network you just used, all <b>{PARAMS} weights and biases</b>. Suppose it covers one square millimetre.</> : <><b>{m.k.split(",")[0]} has {count(m.n)} parameters</b>, about {count(+times.toPrecision(2))} times ours. At the same scale it would cover {m.a}. {i === 5 && "Every one of those numbers is read to produce each word."}</>}>
      <Draw h={(w) => Math.min(w * 0.72, 430)} label={`Nested squares drawn to scale, now showing ${m.k}`}>
        {(w, h) => {
          const S = h - 10, wall = S * 10 ** ((Math.log10(PARAMS) - lg) / 2);
          return <>
            <defs><clipPath id="stepback"><rect width={w} height={h} rx={10} /></clipPath></defs>
            <rect width={w} height={h} rx={10} fill="var(--bg-sunken)" />
            <g clipPath="url(#stepback)">
              {[...SIZES].reverse().map((q, r) => {
                const j = SIZES.length - 1 - r, s = S * 10 ** ((Math.log10(q.n) - lg) / 2);
                if (s > S * 40 || s < 0.4) return null;
                return <g key={j}><rect x={0} y={(h - s).toFixed(1)} width={s.toFixed(1)} height={s.toFixed(1)} fill={`color-mix(in srgb, var(--ochre) ${[100, 74, 58, 44, 30, 18][j]}%, var(--card))`} stroke="var(--ink)" strokeOpacity={0.25} />
                  {j > 0 && s > 34 && s < S * 1.2 && <Text x={s > S * 0.9 ? 14 : s + 9} y={s > S * 0.9 ? h - s + 28 : h - s + 14} a="start" size={s > S * 0.9 ? 17 : 14} bold={s > S * 0.9}>{q.k}</Text>}</g>;
              })}
              {wall > 90 && WALL.map((v, q) => <rect key={q} x={((q % 35) * wall / 35).toFixed(1)} y={(h - wall + Math.floor(q / 35) * wall / 26).toFixed(1)} width={(wall / 35 - 1).toFixed(1)} height={(wall / 26 - 1).toFixed(1)} fill={sign(v, 1)} />)}
              {i > 0 && <><circle cx={7} cy={h - 7} r={15} fill="none" stroke="var(--ink)" strokeWidth={2} /><Text x={30} y={h - 9} a="start" bold>{wall < 0.4 ? "ours is in here, too small to see" : "ours"}</Text></>}
            </g>
          </>;
        }}
      </Draw>
    </Plate>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        You have seen the map of the course. Now we take the first step on it, and it is the most basic question of all: what <em>is</em> the
          thing we want to run? Every chatbot, image generator and voice assistant you have used is, underneath, a <strong>neural network</strong>.
          The good news: it is built from one tiny operation, repeated an enormous number of times.
        By the end of this chapter you will be able to draw a neural network, compute one by hand, and count how much
        work it takes.
      </p>
      <p>
        To keep things concrete, we will use a real one. It is tiny, it reads handwritten digits, and it runs right here in the page.
        Draw a digit in the first figure, and the rest of the chapter will follow your own drawing through the network.
      </p>

      <h2>First, everything becomes numbers</h2>
      <p>
        A computer cannot look at a cat or read a sentence. It can only store and combine numbers. So the very first step of any
        AI system is to turn the input into a list of numbers:
      </p>
      <ul>
        <li>An <strong>image</strong> is a grid of pixels, and each pixel is a number for how bright it is (three numbers for red, green and blue in a colour photo).</li>
        <li><strong>Text</strong> is cut into pieces called <Term tip="A word or piece of a word, like 'cat' or 'ing'. Models have a fixed dictionary of roughly 30,000 to 200,000 of them.">tokens</Term>, and each token is looked up in a fixed dictionary that gives it an ID number.</li>
        <li><strong>Sound</strong> is a list of numbers measuring air pressure thousands of times per second.</li>
      </ul>
      <DrawADigit />
      <p>
        Here is the same drawing as an object. Each square becomes a pin, and the more ink in the square, the higher the pin stands. Lay the rows end to end and you see what the network really receives: one list of 64 numbers.
      </p>
      <DigitPins />
      <p>
        Text works the same way: in one common dictionary "cat" might be number 8415, and a sentence becomes a short list of such numbers.
        The output is numbers too: a score for "cat" versus "dog", or a score for every possible next word. A neural network is a machine that turns <em>input numbers</em> into <em>output numbers</em>. Everything interesting is in how it does that.
      </p>

      <h2>One neuron is a weighted vote</h2>
      <p>
        Imagine deciding whether to go to the park. You consider a few things: is it sunny, are your friends free, do you have
        homework? Not all of them matter equally. Sunshine helps a bit, friends being free helps a lot, homework counts
        <em> against</em> going. You give each reason an importance, add them up, and if the total is high enough, you go.
      </p>
      <p>That is exactly what an artificial <strong>neuron</strong> does:</p>
      <ol>
        <li>It receives some <strong>inputs</strong> (numbers), <Tex>{"x_1, x_2, x_3"}</Tex>.</li>
        <li>Each input is multiplied by a <strong>weight</strong> <Tex>{"w_1, w_2, w_3"}</Tex>: how much that input matters. A negative weight means "this counts against".</li>
        <li>The results are added together, plus one extra number called the <strong>bias</strong> <Tex>{"b"}</Tex>: how eager the neuron is to fire regardless of inputs.</li>
        <li>The total goes through an <strong>activation function</strong> that decides the output.</li>
      </ol>
      <Tex block>{"y = f\\bigl(\\;w_1 x_1 + w_2 x_2 + w_3 x_3 + b\\;\\bigr)"}</Tex>
      <WeightedVote />
      <p>
        The neurons in our digit reader do the same thing, only with 64 inputs instead of 3: one for each square of the image. Its 64 weights
        can be drawn as a picture of what it is looking for. Nobody chose these patterns. They were learned, which is the next chapter&apos;s story.
      </p>
      <NeuronLooks />
      <Analogy>
        <p>
          A neuron is a judge with a scorecard. Each input is a piece of evidence; each weight says how much the judge trusts that kind
          of evidence; the bias is the judge&apos;s mood before the case starts. The judge adds up the score and gives a verdict.
        </p>
      </Analogy>
      <p>
        Notice the core operation: <strong>multiply a pair of numbers, add the result to a running total</strong>. Engineers call this a
        <strong> multiply-accumulate</strong>, or <strong>MAC</strong>. Hold on to that word. Every piece of AI hardware in this course,
        from phone chips to datacenter GPUs, is ultimately judged by how many MACs it can do per second and how fast it can feed them numbers.
      </p>

      <h3>Why the activation function matters</h3>
      <p>
        If neurons only multiplied and added, then stacking them would be pointless: a sum of sums of multiplications is still just one
        big multiply-and-add. The whole network could only ever draw straight lines through the data. The activation function adds a
        <strong> bend</strong>. The most common one today is <strong>ReLU</strong>: "if the total is negative, output 0; otherwise pass it through".
        It is about the simplest bend possible, and it is enough. With many bending neurons working together, a network can trace out any shape it needs.
      </p>
      <p>
        Here is the whole neuron as a machine you can touch. Each stack of discs is one input, and its place on the board is its weight. More discs,
        or a place further out, means a harder push: that is the <strong>multiply</strong>. The board feels all the pushes at once: that is the <strong>add</strong>.
        The stop under the left end is the <strong>bend</strong>. (The bias is left out here. It would be one more disc that never leaves the board.)
      </p>
      <NeuronBalance />
      <WhyBend />

      <h2>A layer is many neurons side by side</h2>
      <p>
        One neuron makes one small decision. To capture richer patterns we put many neurons next to each other, all reading the
        <em> same</em> inputs but each with its own weights. That group is a <strong>layer</strong>. If a layer has 4 neurons and
        3 inputs, it has <Tex>{"4 \\times 3 = 12"}</Tex> weights.
      </p>
      <p>
        Here is a layer as a machine. One tray of inputs stops at four neurons, and each neuron has its own dials.
      </p>
      <LayerMachine />
      <p>
        Here is the key move for everything that follows. Write each neuron&apos;s weights as a row, stack the rows into a grid, and you have
        a <strong>matrix</strong>. The inputs are one plain list of numbers, which is
          called a <strong>vector</strong>. Computing the whole layer is then one operation: <strong>multiply the weight matrix by the input vector</strong>.
          Each row is multiplied, number by number, with the input list, and the results are added up. For a row (2, 1, 3) and an
          input (1, 4, 2) that is 2×1 + 1×4 + 3×2 = 12.
      </p>
      <LayerAsMatrix />
      <p>
        Our digit reader&apos;s first layer is the same thing at a larger size: 12 neurons reading 64 inputs, so a grid of 12 rows and 64 columns.
      </p>
      <Picture>
        <p>
          Picture a layer as a spreadsheet of weights. The input slides down it row by row; each row produces one output number.
          The bigger the spreadsheet, the more multiply-adds, and the more weights that must be fetched from memory.
        </p>
      </Picture>

      <h2>Stack layers to make a network</h2>
      <p>
        The outputs of one layer become the inputs of the next. Early layers find simple patterns (edges in an image, common word pairs);
        later layers combine them into complex ones (faces, meaning). Layers between the input and the output are called
        <strong> hidden layers</strong>, because you never see their values directly.
      </p>
      <p>
        Pushing an input all the way through, layer by layer, until the output appears is called the <strong>forward pass</strong>.
        Running the forward pass on new data is what <strong>inference</strong> means.
      </p>
      <WholeNetwork />
      <Callout>
        Inference is the forward pass: read the input, then for each layer, multiply by its weight matrix, add the bias and apply the
        activation. Nothing more mysterious happens, even inside a chatbot. There are just far more layers and far bigger matrices.
      </Callout>

      <Watch id="aircAruvnKk" />

      <h2>Where do the weights come from?</h2>
      <p>
        Nobody sets the weights by hand. They start as random numbers and are nudged, millions of times, until the network&apos;s answers
        match known examples. That process is <strong>training</strong>, and it is the subject of the next chapter. For now, the important
        fact is that after training, the weights are <strong>frozen</strong>. Inference only reads them.
      </p>

      <Picture3D scene="landscape" title="Training rolls the weights downhill" caption="Drag the slider to train. Only two weights are drawn. A real network has billions, but it learns the same way." />
      <p>
        The weights (and biases) together are called the model&apos;s <strong>parameters</strong>. When you hear "an 8-billion-parameter
        model", it means 8 billion of these numbers, which together <em>are</em> the model. The file you download is basically one long list of them.
      </p>

      <Watch id="IHZwWFHWa-w" />

      <h2>How big do networks get?</h2>
      <p>
        In a fully connected layer, every input connects to every neuron, so the count is (inputs × neurons) weights plus one bias per neuron.
        Our digit reader has 64 inputs, 12 neurons and 10 answers, so it has (64 × 12 + 12) + (12 × 10 + 10) = <strong>910 parameters</strong>. You could print them on one page.
      </p>
      <p>
        Each parameter is used for exactly one multiply-add per input, so <strong>parameters ≈ MACs per input</strong> for this kind of
        network. Ours needs under a thousand. Modern language models are vastly larger:
      </p>
      <StepBack />
      <p>
        Now think about what running one of these means. To produce <em>one</em> word, a 70-billion-parameter model must do roughly
        70 billion multiply-adds, and it must <strong>read all 70 billion weights from memory</strong>. Stored at 2 bytes each, that is
        140 GB of data moved for a single word. A chatbot answer is hundreds of words.
      </p>

      <h2>The two costs that this whole course is about</h2>
      <p>Everything you just saw boils down to two kinds of work, and every later chapter is about one or both:</p>

      <p>
        Watch both costs for one word. Each peg is the time the chip needs for all of the math. To keep the picture simple, the math waits until all the fetching is done.
      </p>
      <FetchVersusMath />
      <ul>
        <li><strong>Arithmetic:</strong> doing the multiply-adds. Hardware measures this in operations per second.</li>
        <li><strong>Data movement:</strong> getting the weights (and inputs) from memory to where the arithmetic happens. Hardware measures this in bytes per second.</li>
      </ul>
      <p>
        A surprising lesson you will meet again and again: for large models, the second cost usually dominates. The arithmetic units sit
        idle, waiting for numbers to arrive. Most of the clever engineering in AI inference is about feeding those units faster or needing fewer bytes.
      </p>

      <Recap items={[
        <>A neural network turns input numbers into output numbers. Images, text and sound are all converted to numbers first.</>,
        <>A neuron multiplies each input by a weight, adds them up with a bias, and applies a bend (activation) such as ReLU.</>,
        <>A layer is many neurons reading the same inputs. Computing it is one <strong>matrix × vector</strong> multiply.</>,
        <>Inference is the forward pass: layer after layer of multiply-adds using frozen weights.</>,
        <>Parameters ≈ multiply-adds per input, and every parameter must be read from memory. Arithmetic and data movement are the two costs.</>,
      ]} />
      <p className="text-[0.85em]">
        The digit reader was trained on scans from the UCI <em>Optical Recognition of Handwritten Digits</em> dataset plus some generated pen
        drawings. It reads about 95 in 100 scans it has never seen, so it will sometimes misread yours.
      </p>
      <p>Next: <em>Training vs inference</em>, because we still have to see where those weights come from, and why learning them is such a different job from using them.</p>
    </>
  );
}
