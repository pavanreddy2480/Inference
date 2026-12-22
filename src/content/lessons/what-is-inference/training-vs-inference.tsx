"use client";
import { useEffect, useRef, useState } from "react";
import {
  Callout, Tex, DataTable, Analogy, Picture, Recap, Quiz, Term, fmt,
  Scene, Stage, T, SButton, SRow, SPick, SSlider, Sentence, DragNumber, PlainBars, Tour, Block, Track, useTween, face, hue, iso, rgb, SW, type RGB,
} from "@/components/kit";

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/* ----------------------------------------------------------------------------
 * 1. Two jobs on one network: the training wires light up, or stay dark.
 * ------------------------------------------------------------------------- */
const HOT = "#ff5da2", COLD = "#4b7bf0", OFF = "#3d3d4a";

function TwoJobs() {
  const [train, setTrain] = useState(true);
  const [w, setW] = useState(0.5);
  const [runs, setRuns] = useState(0);
  const [ph, setPh] = useState(0); // 0 idle, 1 forward, 2 compare, 3 nudge back, 4 finished
  const last = useRef({ guess: 1.5, from: 0.5, to: 0.5 });
  useEffect(() => {
    if (ph === 0 || ph === 4) return;
    const id = setTimeout(() => {
      if (ph === 3) setW(last.current.to);
      setPh(!train ? 4 : ph + 1);
    }, 750);
    return () => clearTimeout(id);
  }, [ph, train]);
  const send = () => { last.current = { guess: 3 * w, from: w, to: w + 0.18 * (6 - 3 * w) }; setRuns(runs + 1); setPh(1); };
  const sw = (t: boolean) => { setTrain(t); setPh(0); };
  const guess = last.current.guess, ran = ph > 0;
  const fwd = ran ? HOT : OFF, cmp = train && ph >= 2 ? HOT : OFF, back = train && ph >= 3 ? COLD : OFF;
  const dark = train ? 1 : 0.35, busy = ran && ph < 4;
  const wire = (d: string, c: string, o = 1) => <path d={d} fill="none" stroke={c} strokeWidth={16} opacity={o} style={{ transition: "stroke .3s" }} />;
  return (
    <Scene ground="night" title="Same network, two jobs" hint="Pink carries the guess forward and blue carries the correction back. Send a few examples in each job and watch the weight."
      controls={<><SPick value={train ? 1 : 0} onChange={(v) => sw(v === 1)} options={[[1, "Training"], [0, "Inference"]]} />
        <SRow><SButton onClick={send} disabled={busy}>{train ? "Send an example" : "Send a question"}</SButton><SButton disabled={busy} onClick={() => { setW(0.5); setRuns(0); setPh(0); }}>Reset weight</SButton></SRow></>}
      say={!ran ? (train ? "The right answer is 6, so the perfect weight is 2. The network does not know that yet." : `The weight is locked at ${w.toFixed(2)}. Questions only read it.`)
        : ph === 1 ? `Forward: 3 × ${last.current.from.toFixed(2)} = ${guess.toFixed(2)}.`
        : !train ? `Out came ${guess.toFixed(2)}, and that is the whole job. The weight is still ${w.toFixed(2)}, ready for the next question.`
        : ph === 2 ? `Compare: the answer should be 6, so the guess is off by ${(6 - guess).toFixed(2)}.`
        : ph === 3 ? "Backward: the error travels back to the weight that caused it."
        : `The weight moved from ${last.current.from.toFixed(2)} to ${w.toFixed(2)}. ${runs > 5 ? "The steps are tiny now, because the guess is almost right." : "Send another example to get closer to 2."}`}>
      <Stage ground="night" h={300} label="Input, weight and guess in a row, with a correction loop below that is active only in training">
        {wire("M120 88H214", fwd)}{wire("M326 88H424", fwd)}
        {wire("M470 120V222", cmp, dark)}{wire("M400 238H270V130", back, dark)}
        <rect x={14} y={54} width={116} height={68} rx={4} fill="#fff" />
        <T x={72} y={82} size={20} fill="#101014">{train ? "Example" : "Question"}</T><T x={72} y={109} size={24} fill="#101014">3</T>
        <rect x={210} y={38} width={120} height={100} rx={4} fill={ph === 3 ? "#fff" : "#101014"} stroke="#fff" strokeWidth={3} strokeDasharray={train ? undefined : "2 5"} style={{ transition: "fill .3s" }} />
        <T x={270} y={68} size={20} fill={ph === 3 ? "#101014" : "#fff"}>Weight</T><T x={270} y={108} size={36} fill={ph === 3 ? "#101014" : "#fff"}>{w.toFixed(2)}</T>
        <T x={270} y={26} size={19} fill="#fff">{train ? "Can change" : "Locked"}</T>
        <rect x={414} y={54} width={112} height={68} rx={4} fill={ran ? HOT : "#1b1b22"} stroke={ran ? HOT : "#8a8a98"} strokeWidth={2} style={{ transition: "all .3s" }} />
        <T x={470} y={82} size={20} fill="#fff">Guess</T><T x={470} y={110} size={24} fill="#fff">{ran ? guess.toFixed(2) : "?"}</T>
        <g opacity={dark}>
          <rect x={390} y={204} width={136} height={68} rx={4} fill="#1b1b22" stroke={cmp === HOT ? HOT : "#8a8a98"} strokeWidth={2} />
          <T x={458} y={232} size={20} fill="#fff">Should be 6</T><T x={458} y={260} size={22} fill="#fff">{train && ph >= 2 ? `off by ${(6 - guess).toFixed(2)}` : "off by ?"}</T>
        </g>
        <T x={train ? 252 : 14} y={train ? 212 : 230} a={train ? "end" : "start"} size={20} fill={train ? "#fff" : "#c9c9d4"}>{train ? "Nudge the weight" : "No answer to compare"}</T>
        {!train && <T x={14} y={254} a="start" size={20} fill="#c9c9d4">with, so this loop is off</T>}
        {train && <T x={14} y={286} a="start" size={20} fill="#c9c9d4">{`Examples seen: ${runs}`}</T>}
      </Stage>
    </Scene>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Gradient descent on one weight, on three rungs.
 * ------------------------------------------------------------------------- */
const DATA: [number, number][] = [[1, 2.1], [2, 3.9], [3, 6.2], [4, 7.8]]; // best w ≈ 2
const loss = (w: number) => DATA.reduce((a, [x, y]) => a + (w * x - y) ** 2, 0) / DATA.length;
const grad = (w: number) => DATA.reduce((a, [x, y]) => a + 2 * (w * x - y) * x, 0) / DATA.length;
const trail = (w0: number, lr: number, n: number) => { const h = [w0]; for (let i = 0; i < n; i++) h.push(h[i] - lr * grad(h[i])); return h; };
const LRS = range(20).map((i) => 0.0075 * (i + 1)), STARTS = range(11).map((i) => -0.5 + i * 0.5);
const HEAT = STARTS.map((s) => LRS.map((l) => { const v = loss(trail(s, l, 10)[10]); return Math.round(clamp((Math.log10(v) + 1.6) / 4, 0, 1) * 100); }));

function Descent() {
  const [rung, setRung] = useState(1);
  const [w0, setW0] = useState(0);
  const [li, setLi] = useState(1);
  const [n, setN] = useState(0);
  const lr = LRS[li], h = trail(w0, lr, n), w = h[n], cw = clamp(w, -0.6, 4.6), lost = Math.abs(w - 2) > 2.8;
  const [ax] = useTween([cw], 450);
  const lx = (x: number) => 50 + x * 104, ly = (y: number) => 286 - y * 25;
  const vx = (v: number) => 34 + ((v + 0.6) / 5.2) * 472, vy = (l: number) => 270 - Math.min(1, l / loss(-0.6)) * 205;
  const cell = 22.6, mx = (i: number) => 76 + i * cell, my = (j: number) => 252 - j * 19.5;
  const hot = "#e8367c", ink = "#30305a";
  return (
    <Scene ground="paper" title="Roll downhill to the right weight" hint="Climb from one guess, to every possible weight, to every way of training. Take steps on any rung."
      controls={<>
        <SPick value={rung} onChange={setRung} options={[[0, "One guess"], [1, "Every weight"], [2, "Every step size"]]} />
        <SRow><SButton onClick={() => setN(Math.min(20, n + 1))} disabled={n >= 20}>Take a step</SButton><SButton onClick={() => setN(0)}>Start again</SButton></SRow>
        <SSlider label="Step size" value={li} min={0} max={19} onChange={(v) => setLi(v)} show={lr.toFixed(3)} />
        <SSlider label="Starting weight" value={w0} min={-0.5} max={4.5} step={0.5} onChange={(v) => { setW0(v); setN(0); }} show={w0.toFixed(1)} />
      </>}
      say={rung === 2 ? (lr > 0.133 ? "This step size is too big. Every step overshoots by more than the last, so training blows up from any start." : `Dark is a good result after 10 steps, and pink is a bad one. From here, 10 steps leave a loss of ${loss(trail(w0, lr, 10)[10]).toFixed(2)}. Click any square to try it.`)
        : lost && n > 0 ? "The ball overshot and flew off the chart. Choose a smaller step size."
        : n === 0 ? `The weight is ${w.toFixed(2)} and the loss is ${loss(w).toFixed(2)}. Press “Take a step” to move downhill.`
        : `After ${n} step${n > 1 ? "s" : ""} the weight is ${w.toFixed(2)} and the loss is ${loss(w).toFixed(2)}. ${Math.abs(grad(w)) < 0.3 ? "The ground is almost flat here, so you have reached the bottom." : `The slope is ${grad(w).toFixed(1).replace("-", "−")}, so the next step goes ${grad(w) < 0 ? "right" : "left"}.`}`}>
      <Stage ground="paper" h={330} label="Training one weight: a line fitted to four points, the loss valley, or a map of step sizes">
        {rung === 0 && <>
          <T x={26} y={38} a="start" size={24} fill="#15151c">{`Guess = ${w.toFixed(2).replace("-", "−")} × x`}</T>
          <path d="M50 286H510" stroke="#15151c" strokeWidth={2} />
          {DATA.map(([x, y]) => <path key={x} d={`M${lx(x)} ${ly(y)}V${clamp(ly(ax * x), 0, 330).toFixed(1)}`} stroke={hot} strokeWidth={4} strokeDasharray="4 5" />)}
          <path d={`M${lx(0)} ${ly(0)}L${lx(4.4).toFixed(1)} ${ly(ax * 4.4).toFixed(1)}`} stroke={ink} strokeWidth={6} strokeLinecap="round" />
          {DATA.map(([x, y]) => <circle key={x} cx={lx(x)} cy={ly(y).toFixed(1)} r={10} fill="#ff963c" stroke="#fff" strokeWidth={3} />)}
          <T x={lx(3) - 14} y={ly(6.2) - 16} a="end" size={20} fill="#a34c00" halo="#f1f1f7">Right answers</T>
          <T x={280} y={318} size={20} fill="#c01f61">Pink gaps are the errors</T>
        </>}
        {rung === 1 && <>
          <T x={26} y={38} a="start" size={24} fill="#15151c">Loss for every weight</T>
          <path d={"M" + range(105).map((i) => -0.6 + i * 0.05).map((v) => `${vx(v).toFixed(1)} ${vy(loss(v)).toFixed(1)}`).join("L")} fill="none" stroke={ink} strokeWidth={6} strokeLinejoin="round" />
          <path d="M34 280H506" stroke="#15151c" strokeWidth={2} />
          {range(5).map((v) => <T key={v} x={vx(v)} y={304} size={20} fill="#15151c">{v}</T>)}
          <T x={270} y={325} size={20} fill="#15151c">Weight</T>
          <path d={`M${vx(2).toFixed(1)} 262V190`} stroke="#15151c" strokeWidth={2} strokeDasharray="4 5" /><T x={vx(2)} y={180} size={20} fill="#15151c">Best weight, 2.0</T>
          {h.slice(0, -1).map((v, i) => Math.abs(v - 2) < 2.7 && <circle key={i} cx={vx(v).toFixed(1)} cy={vy(loss(v)).toFixed(1)} r={6} fill="#fff" stroke={hot} strokeWidth={3} />)}
          <circle cx={vx(ax).toFixed(1)} cy={vy(loss(ax)).toFixed(1)} r={13} fill={hot} stroke="#fff" strokeWidth={4} />
        </>}
        {rung === 2 && <>
          <T x={26} y={34} a="start" size={24} fill="#15151c">Loss after 10 steps</T>
          {HEAT.flatMap((row, j) => row.map((p, i) => <rect key={`${i}-${j}`} x={mx(i).toFixed(1)} y={my(j).toFixed(1)} width={cell - 0.8} height={18.7} fill={`color-mix(in srgb, ${hot} ${p}%, ${ink})`} style={{ cursor: "pointer" }} onClick={() => { setLi(i); setW0(STARTS[j]); setN(0); }} />))}
          <rect x={mx(li).toFixed(1)} y={my(STARTS.indexOf(w0)).toFixed(1)} width={cell} height={19.5} fill="none" stroke="#fff" strokeWidth={4} />
          <T x={mx(7)} y={164} size={21} fill="#fff">Works well</T><T x={mx(18) + 14} y={48} size={20} fill="#c01f61">Blows up</T>
          {[0, 1, 2, 3, 4].map((v) => <T key={v} x={64} y={my(1 + v * 2) + 16} size={19} fill="#15151c">{v}</T>)}
          {[3, 7, 11, 15, 19].map((i) => <T key={i} x={mx(i) + cell / 2} y={292} size={19} fill="#15151c">{LRS[i].toFixed(2)}</T>)}
          <T x={302} y={318} size={20} fill="#15151c">Step size</T>
          <text transform="translate(38 162) rotate(-90)" textAnchor="middle" fontSize={20} fill="#15151c">Starting weight</text>
        </>}
      </Stage>
    </Scene>
  );
}

/* ----------------------------------------------------------------------------
 * 3. One training step as a camera tour.
 * ------------------------------------------------------------------------- */
const A1 = [[0.8, 0.4, 0.6], [0.3, 0.9, 0.5], [0.7, 0.5, 0.2], [0.5, 0.6, 0.8]], A2 = [[0.6, 0.9, 0.4, 0.7]];
const DARK = "#3a0f28", PINKS = "#fbeaf2";

function WeightSlab({ x, m, o, grad: g, moved }: { x: number; m: number[][]; o: number; grad: boolean; moved: boolean }) {
  return <g opacity={o}>{m[0].flatMap((_, c) => m.map((row, r) => {
    const y = (r - m.length / 2) * 1.5, d = ((r * 2 + c) % 3) - 1, h = 0.4 + row[c] * 0.6 + (moved ? d * 0.3 : 0);
    return <g key={`${r}-${c}`}><Block x={x + c * 1.5} y={y} w={1.5} d={1.5} h={h} c={hue.weight} />{g && <Block x={x + c * 1.5 + 0.35} y={y + 0.35} z={h} w={0.8} d={0.8} h={0.35 + ((r + c * 2) % 3) * 0.2} c={hue.slope} />}</g>;
  }))}</g>;
}
const Column = ({ x, n, c, o, h = 0.9 }: { x: number; n: number; c: RGB; o: number; h?: number }) =>
  <g opacity={o}>{range(n).map((i) => <Block key={i} x={x} y={(i - (n - 1) / 2) * 1.9 - 0.7} w={1.4} d={1.4} h={h} c={c} />)}</g>;

function TrainingStep() {
  return (
    <Tour title="Walk through one training step" hint="Orange is saved values, purple is weights, red is the error and yellow is the correction for each weight." h={350}
      label="An isometric network during a training step: forward, loss, backward and update"
      stops={[
        { at: [1, 0, 0.4], w: 540, say: "The same kind of network as before. Inference uses only a left-to-right trip. Training adds three more jobs after it." },
        { at: [-3, 0, 0.5], w: 400, say: "Stop 1, forward pass: exactly the inference you know. But training must also keep every orange value in memory, because the backward pass needs them." },
        { at: [11, 0, 0.8], w: 260, say: "Stop 2, loss: the network said 0.3 and the answer was 1.0. The loss squares that gap: 0.7 × 0.7 = 0.49. One number for how wrong it was." },
        { at: [0, 0, 0.6], w: 420, say: "Stop 3, backward pass: walk right to left and give every weight its own yellow block, its gradient. It says how the loss changes if that weight goes up a little. This costs about twice the forward pass." },
        { at: [0, 0, 0.6], w: 420, say: "Stop 4, update: every weight moves a small step against its gradient, so some blocks grew and some shrank. Then the next batch arrives, and it all repeats millions of times." },
      ]}
      render={(s, k) => {
        const lab = (x: number, y: number, h: number, t: string, dy = 0, fill = DARK) => { const [a, b] = iso(x, y, h); return <T x={a} y={b + dy * k} size={20 * k} fill={fill} halo={PINKS} hw={6 * k}>{t}</T>; };
        const g = s === 3, up = s === 4, dim = s === 2 ? 0.35 : 1, saved = s < 4 ? hue.input : hue.idle, tc = g ? hue.slope : hue.input;
        return <>
          <Block x={-12} y={-5} z={-0.6} w={27.5} d={10} h={0.5} c={[222, 210, 226]} gap={0} />
          {!up && <><Track from={[-8.7, 0]} to={[-6.7, 0]} c={tc} o={dim} /><Track from={[-1.6, 0]} to={[0.5, 0]} c={tc} o={dim} /><Track from={[3, 0]} to={[4.2, 0]} c={tc} o={dim} /><Track from={[10.8, 0]} to={[12.6, 0]} c={s === 3 ? hue.slope : hue.error} /></>}
          <Column x={-10.4} n={3} c={saved} o={dim} />
          <WeightSlab x={-6.4} m={A1} o={dim} grad={g} moved={up} />
          <Column x={1.1} n={4} c={saved} o={dim} />
          <WeightSlab x={4.4} m={A2} o={s === 2 ? 0.6 : 1} grad={g} moved={up} />
          <g opacity={up ? 0.35 : 1}><Block x={10.6} y={-0.7} w={1.4} d={1.4} h={0.8} c={hue.result} /></g>
          <g opacity={s === 1 || up ? 0.35 : 1}><Block x={13} y={-0.9} w={1.8} d={1.8} h={2} c={hue.error} /></g>
          {(s === 0 || s === 1) && <>{lab(-10.4, -2.8, 1.4, "Inputs", -12)}{lab(1.1, -3.6, 1.4, s ? "Saved values" : "Hidden values", -10)}</>}
          {(s === 0 || s === 1 || up) && lab(-4.2, -3, 1.4, up ? "Weights, nudged" : "Weights", -14)}
          {g && lab(-4.2, -3, 1.8, "One gradient per weight", -22)}
          {s === 0 && <>{lab(11.2, 0.9, 0, "Guess", 30)}{lab(13.6, -1, 2.4, "Loss", -10)}</>}
          {s === 2 && <>{lab(11.2, 1.2, 0, "Guess 0.3", 34)}{lab(13.4, -0.9, 2, "Loss 0.49", -18, "#a52a1b")}</>}
        </>;
      }} />
  );
}

/* ----------------------------------------------------------------------------
 * 4. Memory per parameter as two towers you can turn and pull apart.
 * ------------------------------------------------------------------------- */
const PARTS: { k: string; b: number; c: RGB }[] = [
  { k: "Weight", b: 2, c: hue.weight },
  { k: "Gradient", b: 2, c: hue.slope },
  { k: "Exact copy", b: 4, c: [178, 150, 240] },
  { k: "Average slope", b: 4, c: [255, 150, 90] },
  { k: "Average slope²", b: 4, c: [255, 104, 74] },
];
function MemoryStack() {
  const [b, setB] = useState(8);
  const [gap, setGap] = useState(0.2);
  const [yaw, setYaw] = useState(0.5);
  const [pit, setPit] = useState(0.35);
  const drag = useRef<number[] | null>(null);
  const ca = Math.cos(yaw), sa = Math.sin(yaw), cb = Math.cos(pit), sb = Math.sin(pit), K = 32;
  const V = [-sa * cb, sb, ca * cb]; // direction toward the viewer
  const pr = (x: number, y: number, z: number): [number, number] => [352 + K * (x * ca + z * sa), 293 - K * (x * sa * sb + y * cb - z * ca * sb)];
  const box = (key: string, m: number[], M: number[], c: RGB) => (
    <g key={key}>{[0, 1, 2].filter((a) => Math.abs(V[a]) > 1e-6).map((a) => {
      const [u, v] = [0, 1, 2].filter((j) => j !== a), pos = V[a] > 0, light = [-0.45, 0.8, 0.4][a] * (pos ? 1 : -1);
      const pts = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([p, q]) => { const o = [0, 0, 0]; o[a] = (pos ? M : m)[a]; o[u] = (p ? M : m)[u]; o[v] = (q ? M : m)[v]; return pr(o[0], o[1], o[2]); });
      return <path key={a} d={face(pts)} fill={rgb(c, 0.68 + 0.42 * Math.max(0, light))} />;
    })}</g>
  );
  let y = 0;
  const layers = PARTS.map((p) => { const y0 = y; y += p.b * 0.36 + gap; return { ...p, y0, y1: y0 + p.b * 0.36 }; });
  const leftX = Math.min(...[-3.4, -1].flatMap((x) => [-1.2, 1.2].map((z) => pr(x, 0, z)[0])));
  const P = b * 1e9, gb = (v: number) => fmt(v, "B").replace(/([GTM]B)$/, " $1"), gpus = (v: number) => { const q = Math.ceil(v / 80e9); return `at least ${q} GPU${q > 1 ? "s" : ""}`; };
  const top = pr(-2.2, y, 0), itop = pr(2.4, 0.72, 0);
  return (
    <Scene ground="sky" title="What one parameter weighs" hint="Each tower is the memory kept for a single parameter. Drag to turn them, or pull the layers apart. The two average layers belong to Adam."
      controls={<>
        <SSlider label="Model size" value={b} min={1} max={405} onChange={setB} show={`${b}B`} />
        <SSlider label="Pull apart" value={gap} min={0} max={0.4} step={0.02} onChange={setGap} show={`${Math.round(gap * 250)}%`} />
        <SSlider label="Turn" value={yaw} min={-0.7} max={0.7} step={0.02} onChange={setYaw} show={`${Math.round((yaw * 180) / Math.PI)}°`.replace("-", "−")} />
      </>}
      say={`${b === 8 || b === 11 || b === 18 || (b >= 80 && b < 90) ? "An" : "A"} ${b}B model needs ${gb(P * 16)} to train, which is ${gpus(P * 16)} of 80 GB, but only ${gb(P * 2)} to run, on ${gpus(P * 2)}. Saved activations in training and the KV cache in inference come on top.`}>
      <Stage ground="sky" h={350} label="A tall tower of five memory layers for training beside a short single layer for inference" style={{ touchAction: "pan-y", cursor: "grab" }}
        onPointerDown={(e) => { drag.current = [e.clientX, e.clientY, yaw, pit]; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { const d = drag.current; if (!d) return; setYaw(clamp(d[2] - (e.clientX - d[0]) / 180, -0.7, 0.7)); setPit(clamp(d[3] + (e.clientY - d[1]) / 220, 0.15, 0.6)); }}
        onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
        {box("floor", [-4.4, -0.35, -2], [4.4, 0, 2], [226, 236, 246])}
        {(yaw > 0 ? [1, 0] : [0, 1]).map((t) => t ? box("inf", [1.2, 0, -1.2], [3.6, 0.72, 1.2], hue.weight) : <g key="train">{layers.map((l) => box(l.k, [-3.4, l.y0, -1.2], [-1, l.y1, 1.2], l.c))}</g>)}
        {layers.map((l) => { const yy = pr(-3.4, (l.y0 + l.y1) / 2, sa > 0 ? -1.2 : 1.2)[1]; return (
          <g key={l.k}><path d={`M172 ${yy.toFixed(1)}H${(leftX + 6).toFixed(1)}`} stroke="#10203a" strokeWidth={2} /><T x={14} y={yy + 6} a="start" size={19} fill="#10203a">{l.k}</T><T x={166} y={yy + 6} a="end" size={19} fill="#10203a">{l.b} B</T></g>
        ); })}
        <T x={top[0]} y={top[1] - 26} size={21} fill="#10203a" halo="#e8f2ff">Training, 16 bytes</T>
        <T x={clamp(itop[0], 60, 462)} y={itop[1] - 46} size={21} fill="#10203a" halo="#e8f2ff">Inference,</T><T x={clamp(itop[0], 60, 462)} y={itop[1] - 24} size={21} fill="#10203a" halo="#e8f2ff">2 bytes</T>
      </Stage>
    </Scene>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Guess how many days of serving equal the whole training run.
 * ------------------------------------------------------------------------- */
function ComputeBalance() {
  const [rate, setRate] = useState(100); // billions of tokens served per day
  const [g, setG] = useState(60);
  const [seen, setSeen] = useState(false);
  // training 6·N·15.6T FLOPs over serving 2·N·rate FLOPs per day: N cancels
  const days = Math.round((6 * 15.6e12) / (2 * rate * 1e9)), c = 9.4;
  const cells = Math.max(g, seen ? days : 0), off = Math.max(g, days) / Math.min(g, days);
  const len = (d: number) => (d > 730 ? `${(d / 365).toFixed(1)} years` : d > 90 ? `${Math.round(d / 30.4)} months` : `${Math.round(d / 7)} weeks`);
  return (
    <Scene ground="yellow" title="When does serving catch up with training?" hint={<>Training Llama 3.1 405B took about 3.8 × 10<sup>25</sup> operations. Each square is one day of answering users. Guess how many days add up to the same work.</>}
      controls={<>
        <SSlider label="Tokens a day" value={rate} min={50} max={2000} step={10} onChange={(v) => { setRate(v); setSeen(false); }} show={rate >= 1000 ? `${(rate / 1000).toFixed(2)}T` : `${rate}B`} />
        <SSlider label="Your guess" value={g} min={10} max={1000} step={10} onChange={setG} show={`${g} days`} />
        <SRow><SButton onClick={() => setSeen(!seen)}>{seen ? "Hide the answer" : "Check my guess"}</SButton></SRow>
      </>}
      say={seen ? `${off < 1.25 ? "Very close." : g > days ? "It is sooner than you guessed." : "It takes longer than you guessed."} After ${days} days, about ${len(days)}, serving has done as much work as the whole training run. And it keeps going.`
        : "One token costs almost nothing next to a training run. But they never stop coming."}>
      <Stage ground="yellow" h={350} label="A calendar of day squares comparing your guess with the real number of days">
        {range(1020).map((i) => {
          const x = 22 + (i % 30) * c, y = 16 + Math.floor(i / 30) * c, inG = i < g, inD = seen && i < days;
          return <rect key={i} x={x.toFixed(1)} y={y.toFixed(1)} width={c - 1.4} height={c - 1.4} fill={inD ? (inG ? "#e0381f" : "#f07a4e") : inG ? "#fff" : "#f3d064"} opacity={i < cells ? 1 : 0.7} />;
        })}
        <g fill="#1c1600">
          <T x={330} y={44} a="start" size={21}>You guess</T><T x={330} y={82} a="start" size={34}>{g} days</T>
          <T x={330} y={146} a="start" size={21} fill={seen ? "#b3260f" : "#1c1600"}>Really</T><T x={330} y={184} a="start" size={34} fill={seen ? "#b3260f" : "#1c1600"}>{seen ? `${days} days` : "?"}</T>
          <T x={330} y={310} a="start" size={20}>One row is 30 days</T>
        </g>
      </Stage>
    </Scene>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Lifetime spend as a sentence you can drag.
 * ------------------------------------------------------------------------- */
function Lifetime() {
  const [cost, setCost] = useState(100), [tok, setTok] = useState(500), [price, setPrice] = useState(1), [mo, setMo] = useState(24);
  const perMonth = (tok * 1e9 / 1e6) * price * 30 / 1e6, cross = cost / perMonth, total = perMonth * mo; // millions of dollars
  const usd = (m: number) => (m >= 1000 ? `$${(m / 1000).toFixed(1)} billion` : m >= 10 ? `$${Math.round(m)} million` : `$${m.toFixed(1)} million`);
  return (
    <Scene ground="coral" title="Paid once, or paid forever" hint="Drag the black numbers sideways, or use the arrow keys. The prices are made up, so try your own."
      say={total > cost ? `Inference is the bigger bill: ${(total / cost).toFixed(1)}× the training cost, and it grows every month the model stays popular.` : "Training is still the bigger bill. Add more users or keep the model running longer, and that flips."}>
      <Sentence>
        A model costs <DragNumber label="Training cost" options={[1, 5, 10, 25, 50, 100, 200, 500, 1000]} value={cost} onChange={setCost} format={(v) => (v >= 1000 ? "$1 billion" : `$${v} million`)} /> to train, once. It then writes <DragNumber label="Tokens per day" options={[1, 5, 10, 50, 100, 200, 500, 1000, 2000]} value={tok} onChange={setTok} format={(v) => (v >= 1000 ? `${v / 1000} trillion` : `${v} billion`)} /> tokens a day at <DragNumber label="Cost per million tokens" options={[0.1, 0.25, 0.5, 1, 2, 5, 10]} value={price} onChange={setPrice} format={(v) => `$${v.toFixed(2)}`} /> per million. That is {usd(perMonth)} a month, so inference overtakes training after {cross < 1 ? "less than a month" : cross > 120 ? `${Math.round(cross / 12).toLocaleString("en-US")} years` : `${cross.toFixed(1)} months`}.
      </Sentence>
      <PlainBars items={[{ label: `Training, once: ${usd(cost)}`, value: cost }, { label: `Inference over ${mo} month${mo > 1 ? "s" : ""}: ${usd(total)}`, value: total }]} />
      <div className="mt-3"><SSlider label="Months online" value={mo} min={1} max={48} onChange={setMo} /></div>
    </Scene>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        In the last chapter we ran a network: numbers went in, flowed through layers of weights, and an answer came out. But we skipped a
        question. Where did those weights come from? The answer splits the life of every AI model into two completely different jobs.
        <strong> Training</strong> finds the weights. <strong>Inference</strong> uses them. Same network, same multiply-adds, yet the two jobs
        need different amounts of memory, different amounts of compute, and even different hardware. This chapter shows why.
      </p>

      <h2>Two jobs, one network</h2>
      <Analogy>
        <p>
          Training is a chef inventing a dish: cook it, taste it, adjust the salt, cook it again, hundreds of times, until it is right. The
          result is a recipe. Inference is a restaurant cooking that dish from the finished recipe for every customer who orders it, all day,
          every day. Inventing happens once in a test kitchen. Cooking happens forever, and customers are waiting.
        </p>
      </Analogy>
      <TwoJobs />

      <h2>How a network learns: rolling downhill</h2>
      <p>
        Start with the simplest model there is: one weight <Tex>{"w"}</Tex>, and the guess is <Tex>{"w \\times x"}</Tex>. We have four
        examples where we know the right answer. For any choice of <Tex>{"w"}</Tex> we can measure how wrong the guesses are; that
        measurement is called the <strong>loss</strong> (here, the average squared error).
      </p>
      <p>
        Plot the loss for every possible <Tex>{"w"}</Tex> and you get a valley. Training is finding the bottom of the valley. We do not need
        to see the whole valley to do it: at the current spot, check which way is downhill (the <Term tip="How steeply the loss changes when you nudge the weight. Positive means 'increasing w makes things worse', so you should decrease w.">slope</Term>, or
        <strong> gradient</strong>), and take a small step that way. Repeat. This is called <strong>gradient descent</strong>.
      </p>
      <Tex block>{"w_{\\text{new}} = w - \\underbrace{\\eta}_{\\text{step size}} \\times \\underbrace{\\frac{\\partial\\,\\text{loss}}{\\partial w}}_{\\text{slope}}"}</Tex>
      <Descent />
      <Picture>
        <p>
          A real network has billions of weights, so the valley has billions of directions instead of one. But the move is the same: find
          the slope for every weight, step every weight a little downhill, repeat. Training is a ball rolling down a landscape with a billion
          dimensions, one tiny step at a time.
        </p>
      </Picture>

      <h2>One training step, in full</h2>
      <p>
        For a real network, each step has four parts. The first is the same forward pass you met in the last chapter. The other three exist only in training.
      </p>
      <TrainingStep />
      <p>
        The <strong>backward pass</strong> is the clever part (its formal name is <em>backpropagation</em>). Using the chain rule from calculus,
        it computes the gradient of all weights in a single right-to-left sweep, reusing the activations saved during the forward pass.
        It costs about twice the forward pass, which gives a famous rule of thumb:
      </p>
      <Tex block>{"\\text{training FLOPs per token} \\approx 6N \\qquad \\text{inference FLOPs per token} \\approx 2N"}</Tex>
      <p>
        where <Tex>{"N"}</Tex> is the number of parameters. The 2 is one multiply plus one add per weight (one MAC is 2 FLOPs, "floating-point
        operations"). Training adds 4N more for the backward pass.
      </p>

      <h2>Memory: the clearest difference</h2>
      <p>
        Inference needs to keep only the weights in memory. Training needs much more for every parameter: its gradient, a high-precision
        master copy of the weight (small nudges vanish when added to a low-precision number), and two running averages kept by the popular
        <strong> Adam</strong> optimizer to choose a good step size for each weight. Add it up and it is about 16 bytes per parameter, versus 2 for inference.
      </p>
      <MemoryStack />
      <p>
        That 8× gap is why a 70B model needs a large cluster to train but can be served from two 80 GB GPUs (and from one, once its weights are quantized to 8 bits).
      </p>

      <h2>Compute: once versus forever</h2>
      <p>
        Training a frontier model is one of the largest computations people run. Meta reports that Llama 3.1 405B was trained on about
        15.6 trillion tokens using roughly <Tex>{"3.8 \\times 10^{25}"}</Tex> FLOPs, on up to 16,000 H100 GPUs. That matches the rule of thumb:
        <Tex>{"6 \\times 405\\text{B} \\times 15.6\\text{T} \\approx 3.8 \\times 10^{25}"}</Tex>.
      </p>
      <p>
        One generated token costs only <Tex>{"2 \\times 405\\text{B} \\approx 8 \\times 10^{11}"}</Tex> FLOPs, almost nothing by comparison. But
        tokens are generated for every user, every day, for as long as the model is in service.
      </p>
      <ComputeBalance />
      <Lifetime />
      <Callout>
        Training cost is paid once and is about raw throughput on huge, predictable batches. Inference cost is paid on every request,
        forever, while someone waits. That is why inference deserves its own hardware, software and this whole course.
      </Callout>

      <h2>Side by side</h2>
      <DataTable
        head={["", "Training", "Inference"]}
        rows={[
          ["What happens", "Forward + loss + backward + update", "Forward pass only"],
          ["Weights", "Change every step", "Frozen, read-only"],
          ["Compute per token", <>about <Tex>{"6N"}</Tex> FLOPs</>, <>about <Tex>{"2N"}</Tex> FLOPs</>],
          ["Memory per parameter", "About 16 bytes, plus saved activations", "2 bytes or less, plus the KV cache for LLMs"],
          ["Batches", "Huge and fixed: you choose them", "Whatever users send, whenever they send it"],
          ["What matters", "Total time to finish (throughput)", "Latency per request and cost per request"],
          ["How long", "Weeks to months, once", "Months to years, continuously"],
          ["Number formats", "BF16 with FP32 master weights; FP8 emerging", "BF16, FP8, INT8, INT4 and lower"],
        ]}
      />

      <h3>Why the hardware can differ</h3>
      <ul>
        <li><strong>No backward pass</strong> means no stored activations and no gradients, so inference chips can carry less memory, or spend it on serving more users.</li>
        <li><strong>Frozen weights</strong> can be compressed ahead of time (quantized to 8 or 4 bits), because nobody needs to nudge them anymore.</li>
        <li><strong>Small, unpredictable batches</strong> mean inference often cannot keep the arithmetic units busy. Memory bandwidth, not raw compute, is usually the limit. You will see exactly why in the roofline chapter.</li>
        <li><strong>A waiting user</strong> makes latency a first-class goal, which training never has.</li>
      </ul>

      <Quiz
        q="A model has 10 billion parameters. Roughly how much memory do its weights need for inference in BF16 (2 bytes each), and for mixed-precision Adam training?"
        choices={["20 GB and 40 GB", "20 GB and 160 GB", "10 GB and 20 GB", "160 GB and 20 GB"]}
        answer={1}
        explain="2 bytes × 10B = 20 GB for inference. Training keeps about 16 bytes per parameter: 16 × 10B = 160 GB, before counting activations."
      />
      <Quiz
        q="In the gradient descent demo, what happens when the step size is too large?"
        choices={["Training gets more accurate", "The ball overshoots the bottom and can bounce or fly away", "The loss curve changes shape", "Nothing; step size only affects speed"]}
        answer={1}
        explain="Each step jumps past the bottom of the valley. A little too big and it zig-zags; much too big and the loss grows every step. Choosing the step size is a big part of training well."
      />

      <Recap items={[
        <>Training finds the weights; inference uses them. Inference is just the forward pass with frozen weights.</>,
        <>Training is gradient descent: measure the loss, compute every weight&apos;s slope with a backward pass, step downhill, repeat millions of times.</>,
        <>Training costs about <Tex>{"6N"}</Tex> FLOPs per token, inference about <Tex>{"2N"}</Tex>.</>,
        <>Training keeps about 16 bytes per parameter (weights, gradients, master copy, optimizer state); inference needs 2 or fewer.</>,
        <>Training is paid once; inference is paid on every request, forever, so for popular models it becomes the larger cost.</>,
      ]} />
      <p>Next, we follow one inference request, from the moment you press Enter to the last word on your screen.</p>
    </>
  );
}
