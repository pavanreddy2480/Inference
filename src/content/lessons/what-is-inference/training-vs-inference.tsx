"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Box, Arrow, Label, Tex, DataTable, palette, fmt,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars, Term,
} from "@/components/kit";

const r1 = (v: number) => Math.round(v * 10) / 10;
const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
/** 3.8e25 -> "3.8 × 10²⁵" */
const sci = (v: number) => {
  const e = Math.floor(Math.log10(v)), m = v / 10 ** e;
  return `${m.toFixed(1)} × 10${String(e).split("").map((d) => SUP[+d]).join("")}`;
};

/* ----------------------------------------------------------------------------
 * 1. Two jobs: learning a recipe vs cooking from it.
 * ------------------------------------------------------------------------- */
function TwoJobs() {
  const [job, setJob] = useState<"train" | "infer">("train");
  const train = job === "train";
  return (
    <div>
      <Choice value={job} onChange={setJob} options={[{ value: "train", label: "Training: learning the recipe" }, { value: "infer", label: "Inference: cooking from it" }]} />
      <Svg w={660} h={230} label={train ? "Training loop: guess, compare to the right answer, measure the error, nudge the weights, repeat" : "Inference: input goes through frozen weights to an answer, once"}>
        {train ? (
          <g>
            <Box x={10} y={30} w={110} h={56} label="Example" sub="input + right answer" tone="blue" fill />
            <Box x={160} y={30} w={120} h={56} label="Forward pass" sub="make a guess" tone="clay" fill />
            <Box x={320} y={30} w={110} h={56} label="Compare" sub="how wrong? (loss)" tone="ochre" fill />
            <Box x={470} y={30} w={130} h={56} label="Backward pass" sub="who is to blame?" tone="plum" fill />
            <Box x={400} y={140} w={200} h={56} label="Nudge every weight" sub="a tiny step to be less wrong" tone="sage" fill />
            <Arrow x1={120} y1={58} x2={158} y2={58} />
            <Arrow x1={280} y1={58} x2={318} y2={58} />
            <Arrow x1={430} y1={58} x2={468} y2={58} />
            <Arrow x1={535} y1={86} x2={535} y2={138} />
            <motion.path d="M 400 168 H 220 V 90" fill="none" stroke={palette.sage} strokeWidth={2} strokeDasharray="6 4" markerEnd="url(#arrow)"
              animate={{ strokeDashoffset: [0, -20] }} transition={{ duration: 1, repeat: 3, ease: "linear" }} />
            <Label x={300} y={190} size={12} tone="sage" bold>repeat millions of times</Label>
            <Label x={20} y={222} anchor="start" size={11}>weights change on every loop</Label>
          </g>
        ) : (
          <g>
            <Box x={20} y={60} w={120} h={60} label="New input" sub="never seen before" tone="blue" fill />
            <Box x={210} y={60} w={200} h={60} label="Forward pass" sub="one trip, left to right" tone="clay" fill />
            <Box x={480} y={60} w={140} h={60} label="Answer" sub="a word, a label" tone="sage" fill />
            <Arrow x1={140} y1={90} x2={208} y2={90} />
            <Arrow x1={410} y1={90} x2={478} y2={90} />
            <rect x={230} y={160} width={160} height={40} rx={10} fill={palette.sunken} stroke={palette.line} strokeDasharray="4 3" />
            <text x={310} y={185} textAnchor="middle" fontSize={13} fontWeight={600} fill={palette.ink}>🔒 frozen weights</text>
            <Arrow x1={310} y1={160} x2={310} y2={124} dashed />
            <Label x={330} y={30} size={12} tone="muted">no right answer to compare to, no blame, no nudging</Label>
          </g>
        )}
      </Svg>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Gradient descent on one weight: fit y = w·x to a few points.
 * ------------------------------------------------------------------------- */
const DATA: [number, number][] = [[1, 2.1], [2, 3.9], [3, 6.2], [4, 7.8]]; // best w ≈ 2
const loss = (w: number) => DATA.reduce((a, [x, y]) => a + (w * x - y) ** 2, 0) / DATA.length;
const grad = (w: number) => DATA.reduce((a, [x, y]) => a + 2 * (w * x - y) * x, 0) / DATA.length;

function Descent() {
  const [w, setW] = useState(0.2);
  const [lr, setLr] = useState(0.03);
  const [hist, setHist] = useState<number[]>([0.2]);
  const stepOnce = () => { const nw = w - lr * grad(w); setW(nw); setHist((h) => [...h, nw].slice(-25)); };
  const reset = (v = 0.2) => { setW(v); setHist([v]); };

  // left panel: data + line
  const lx = (x: number) => 30 + x * 55, ly = (y: number) => 200 - y * 20;
  // right panel: loss curve over w in [-0.5, 4.5]
  const wx = (v: number) => 330 + ((v + 0.5) / 5) * 300;
  const maxL = loss(-0.5);
  const lyy = (l: number) => 200 - Math.min(1, l / maxL) * 170;
  const curve = Array.from({ length: 101 }, (_, i) => -0.5 + (i * 5) / 100).map((v, i) => `${i ? "L" : "M"} ${r1(wx(v))} ${r1(lyy(loss(v)))}`).join(" ");
  const g = grad(w);
  const clampW = Math.max(-0.5, Math.min(4.5, w));
  const btn = "rounded-full border border-line2 px-3 py-1 text-sm text-soft transition hover:bg-hover";
  return (
    <div>
      <Svg w={660} h={240} label="Left: data points and the model's line. Right: the loss curve with a ball showing the current weight">
        <Label x={150} y={18} size={12} bold tone="ink">The model: guess = w × x</Label>
        <line x1={30} y1={200} x2={290} y2={200} stroke={palette.line} />
        <line x1={30} y1={200} x2={30} y2={30} stroke={palette.line} />
        {DATA.map(([x, y]) => (
          <g key={x}>
            <motion.line x1={lx(x)} x2={lx(x)} y1={ly(y)} animate={{ y2: ly(Math.max(-0.5, Math.min(9, w * x))) }} stroke={palette.clay} strokeDasharray="3 3" />
            <circle cx={lx(x)} cy={ly(y)} r={5} fill={palette.blue} />
          </g>
        ))}
        <motion.line x1={lx(0)} y1={ly(0)} x2={lx(4.6)} animate={{ y2: ly(Math.max(-0.5, Math.min(9, w * 4.6))) }} stroke={palette.ink} strokeWidth={2.5} />
        <Label x={160} y={226} size={11}>blue dots: right answers · dashed red: errors</Label>

        <Label x={480} y={18} size={12} bold tone="ink">The loss: how wrong, for each w</Label>
        <line x1={330} y1={200} x2={630} y2={200} stroke={palette.line} />
        <path d={curve} fill="none" stroke={palette.plum} strokeWidth={2.5} />
        {hist.slice(0, -1).map((h, i) => (
          <circle key={i} cx={r1(wx(Math.max(-0.5, Math.min(4.5, h))))} cy={r1(lyy(loss(h)))} r={3} fill={palette.muted} opacity={0.5} />
        ))}
        <motion.circle r={9} fill={palette.clay} stroke="var(--card-strong)" strokeWidth={2}
          animate={{ cx: r1(wx(clampW)), cy: r1(lyy(loss(clampW)) - 9) }} transition={{ type: "spring", stiffness: 140, damping: 16 }} />
        <Label x={wx(2)} y={216} size={11}>best w ≈ 2</Label>
        <line x1={wx(2)} x2={wx(2)} y1={200} y2={205} stroke={palette.muted} />
        <Label x={480} y={234} size={11}>weight w →</Label>
      </Svg>
      <div className="mt-3 flex flex-wrap items-center gap-2 font-sans">
        <button className={btn} onClick={stepOnce}>Take one training step</button>
        <button className={btn} onClick={() => { let v = w; const hs: number[] = []; for (let i = 0; i < 10; i++) { v = v - lr * grad(v); hs.push(v); } setW(v); setHist((h) => [...h, ...hs].slice(-25)); }}>10 steps</button>
        <button className={btn} onClick={() => reset(0.2)}>Reset left</button>
        <button className={btn} onClick={() => reset(4.2)}>Reset right</button>
      </div>
      <div className="mt-3"><Slider label="Step size (learning rate)" value={lr} min={0.005} max={0.14} step={0.005} onChange={setLr} format={(v) => v.toFixed(3)} /></div>
      <Stats items={[["weight w", w.toFixed(3)], ["loss", loss(w).toFixed(3)], ["slope of loss", g.toFixed(2)], ["next nudge", (-lr * g).toFixed(3)]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. One training step on a small network: forward, loss, backward, update.
 * ------------------------------------------------------------------------- */
function TrainingStep() {
  const col = [90, 280, 470];
  const yIn = [60, 130, 200], yH = [45, 105, 165, 225], yOut = [135];
  const steps = [
    { title: "Forward pass", text: "Exactly the inference you already know: inputs flow left to right through the weights and produce a guess. But training must also remember every intermediate value (the activations), because the backward pass needs them." },
    { title: "Loss", text: "Compare the guess with the right answer. The loss is one number for 'how wrong'. Here the network said 0.3 but the answer was 1.0." },
    { title: "Backward pass", text: "Walk back from the loss, right to left, and work out for every single weight: if I nudged this one up a little, would the loss go up or down, and by how much? That number is the weight's gradient. This costs about twice the forward pass." },
    { title: "Update", text: "Move every weight a small step against its gradient. Then fetch the next batch of examples and do it all again, millions of times." },
  ];
  return (
    <Stepper steps={steps} render={(s) => {
      const fwd = s === 0, back = s === 2, upd = s === 3;
      const lineTone = (on: boolean) => (on ? (back ? palette.plum : upd ? palette.sage : palette.clay) : palette.line);
      return (
        <Svg w={660} h={260} label="A small network during one training step">
          {yIn.map((a, i) => yH.map((b, j) => (
            <motion.line key={`a${i}${j}`} x1={col[0] + 18} y1={a} x2={col[1] - 18} y2={b} stroke={lineTone(fwd || back || upd)}
              animate={{ strokeWidth: upd ? [1.5, 3.5, 1.5] : 1.5, opacity: fwd || back || upd ? 0.8 : 0.3 }} transition={{ duration: 0.8 }} />
          )))}
          {yH.map((a, j) => (
            <motion.line key={`b${j}`} x1={col[1] + 18} y1={a} x2={col[2] - 18} y2={yOut[0]} stroke={lineTone(fwd || back || upd)}
              animate={{ strokeWidth: upd ? [1.5, 3.5, 1.5] : 1.5, opacity: fwd || back || upd ? 0.8 : 0.3 }} transition={{ duration: 0.8 }} />
          ))}
          {fwd && yIn.map((a, i) => <motion.circle key={`f${i}`} r={5} fill={palette.clay} initial={{ cx: col[0], cy: a }} animate={{ cx: [col[0], col[1], col[2]], cy: [a, yH[i + 1], yOut[0]] }} transition={{ duration: 1.4, delay: i * 0.15 }} />)}
          {back && yH.map((a, j) => <motion.circle key={`g${j}`} r={5} fill={palette.plum} initial={{ cx: col[2] + 60, cy: yOut[0] }} animate={{ cx: [col[2] + 60, col[2], col[1], col[0]], cy: [yOut[0], yOut[0], a, yIn[j % 3]] }} transition={{ duration: 1.6, delay: j * 0.12 }} />)}
          {yIn.map((a, i) => <circle key={i} cx={col[0]} cy={a} r={18} fill={palette.card} stroke={palette.blue} strokeWidth={2} />)}
          {yH.map((a, i) => (
            <g key={i}>
              <circle cx={col[1]} cy={a} r={18} fill={palette.card} stroke={palette.plum} strokeWidth={2} />
              <motion.rect x={col[1] - 8} y={a - 30} width={16} height={8} rx={2} fill={palette.ochre} animate={{ opacity: s >= 0 && s <= 2 ? 0.9 : 0 }} />
            </g>
          ))}
          <circle cx={col[2]} cy={yOut[0]} r={20} fill={palette.card} stroke={palette.clay} strokeWidth={2} />
          <text x={col[2]} y={yOut[0] + 4} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.ink}>0.3</text>
          <motion.g animate={{ opacity: s >= 1 && s <= 2 ? 1 : 0.15 }}>
            <rect x={540} y={105} width={110} height={60} rx={10} fill={palette.card} stroke={palette.ochre} strokeWidth={1.5} />
            <text x={595} y={128} textAnchor="middle" fontSize={12} fill={palette.ink}>answer: 1.0</text>
            <text x={595} y={150} textAnchor="middle" fontSize={12} fontWeight={700} fill={palette.ochre}>loss = 0.49</text>
          </motion.g>
          <Label x={col[1]} y={256} size={11} tone="ochre">yellow tags: saved activations (training only)</Label>
          <Label x={col[0]} y={20} size={11} bold>inputs</Label>
          <Label x={col[1]} y={14} size={11} bold>hidden</Label>
          <Label x={col[2]} y={98} size={11} bold>guess</Label>
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 4. Memory: bytes per parameter, training vs inference.
 * ------------------------------------------------------------------------- */
const TRAIN_PARTS = [
  { k: "Weights (BF16)", b: 2, tone: "clay" as const },
  { k: "Gradients (BF16)", b: 2, tone: "plum" as const },
  { k: "FP32 master copy of weights", b: 4, tone: "ochre" as const },
  { k: "Adam: running average of gradients", b: 4, tone: "blue" as const },
  { k: "Adam: running average of squared gradients", b: 4, tone: "teal" as const },
];
function MemoryStack() {
  const [b, setB] = useState(8);
  const P = b * 1e9;
  const train = P * 16, inf = P * 2;
  const W = 660, H = 220, maxBytes = 16;
  const bx = (v: number) => 150 + (v / maxBytes) * 480;
  let acc = 0;
  return (
    <div>
      <Svg w={W} h={H} label="Bytes stored per parameter: 16 for training with Adam, 2 for inference">
        <Label x={140} y={62} anchor="end" size={12} bold tone="ink">Training</Label>
        <Label x={140} y={152} anchor="end" size={12} bold tone="ink">Inference</Label>
        {TRAIN_PARTS.map((p) => {
          const x0 = bx(acc); acc += p.b;
          return (
            <g key={p.k}>
              <motion.rect y={40} height={36} rx={4} fill={p.tone === "teal" ? palette.teal : palette[p.tone]} fillOpacity={0.6}
                initial={{ x: x0, width: 0 }} animate={{ x: x0, width: bx(acc) - x0 - 2 }} transition={{ duration: 0.6 }} />
              <text x={(x0 + bx(acc)) / 2} y={63} textAnchor="middle" fontSize={12} fontWeight={700} fill={palette.ink}>{p.b} B</text>
            </g>
          );
        })}
        <rect x={bx(0)} y={130} width={bx(2) - bx(0) - 2} height={36} rx={4} fill={palette.clay} fillOpacity={0.6} />
        <text x={(bx(0) + bx(2)) / 2} y={153} textAnchor="middle" fontSize={12} fontWeight={700} fill={palette.ink}>2 B</text>
        <Label x={bx(2) + 8} y={153} anchor="start" size={12}>weights only (fewer with INT8 / INT4)</Label>
        {[0, 4, 8, 12, 16].map((v) => <g key={v}><line x1={bx(v)} x2={bx(v)} y1={180} y2={186} stroke={palette.muted} /><Label x={bx(v)} y={200} size={11}>{v}</Label></g>)}
        <Label x={bx(8)} y={216} size={11}>bytes per parameter</Label>
      </Svg>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-sans text-xs text-soft">
        {TRAIN_PARTS.map((p) => <span key={p.k} className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: palette[p.tone], opacity: 0.7 }} />{p.k}</span>)}
      </div>
      <div className="mt-4"><Slider label="Model size" value={b} min={1} max={405} onChange={setB} format={(v) => `${v}B params`} /></div>
      <Stats items={[
        ["Training state", fmt(train, "B")], ["…as 80 GB GPUs", `≥ ${Math.ceil(train / 80e9)}`],
        ["Inference weights", fmt(inf, "B")], ["…as 80 GB GPUs", `≥ ${Math.ceil(inf / 80e9)}`],
      ]} />
      <p className="mt-2 text-center font-sans text-xs text-muted">Not counted: saved activations (training) and the KV cache (inference), which both add more.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Compute: one training run vs serving tokens.
 * ------------------------------------------------------------------------- */
function ComputeBalance() {
  const [perDay, setPerDay] = useState(100); // billions of tokens served per day
  const N = 405e9, D = 15.6e12;
  const trainF = 6 * N * D; // ≈ 3.8e25
  const tokF = 2 * N;
  const days = trainF / (tokF * perDay * 1e9);
  return (
    <div>
      <Bars log format={(v) => `${sci(v)} FLOPs`} items={[
        { label: "One generated token (2 × 405B)", value: tokF, tone: "sage" },
        { label: "One 500-token answer", value: tokF * 500, tone: "sage" },
        { label: "A day of serving at the rate below", value: tokF * perDay * 1e9, tone: "blue" },
        { label: "The whole training run (6 × 405B × 15.6T tokens)", value: trainF, tone: "clay" },
      ]} />
      <div className="mt-4"><Slider label="Tokens served per day" value={perDay} min={1} max={2000} onChange={setPerDay} format={(v) => `${v}B`} /></div>
      <Stats items={[["Training run", `${sci(trainF)} FLOPs`], ["Serving per day", `${sci(tokF * perDay * 1e9)} FLOPs`], ["Days of serving to match training", days > 3650 ? `${(days / 365).toFixed(0)} years` : `${days.toFixed(0)} days`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Lifetime spend: training paid once, inference forever.
 * ------------------------------------------------------------------------- */
function Lifetime() {
  const [traffic, setTraffic] = useState(5);
  const months = 24;
  const trainCost = 100; // arbitrary units, paid in month 0..2
  const inf = (m: number) => traffic * m * 1.6;
  const W = 620, H = 230, L = 50, B = 190;
  const mx = (m: number) => L + (m / months) * (W - L - 20);
  const maxY = Math.max(trainCost * 1.3, inf(months) * 1.1);
  const yy = (v: number) => B - (v / maxY) * 160;
  const cross = trainCost / (traffic * 1.6);
  const infPath = `M ${mx(0)} ${yy(0)} L ${r1(mx(months))} ${r1(yy(inf(months)))}`;
  return (
    <div>
      <Svg w={W} h={H} label="Cumulative spend over two years: a fixed training cost versus inference cost that grows every month">
        <line x1={L} y1={B} x2={W - 20} y2={B} stroke={palette.line} />
        {[0, 6, 12, 18, 24].map((m) => <Label key={m} x={mx(m)} y={B + 16} size={11}>{m === 0 ? "launch" : `${m} mo`}</Label>)}
        <motion.line x1={mx(0)} x2={mx(months)} animate={{ y1: r1(yy(trainCost)), y2: r1(yy(trainCost)) }} stroke={palette.clay} strokeWidth={2.5} />
        <motion.path animate={{ d: infPath }} stroke={palette.blue} strokeWidth={2.5} fill="none" />
        <Label x={mx(0) + 4} y={yy(trainCost) - 8} anchor="start" size={12} tone="clay" bold>training: paid once</Label>
        <motion.text animate={{ x: r1(mx(months) - 30), y: r1(Math.max(30, yy(inf(months))) + 34) }} textAnchor="end" fontSize={12} fontWeight={600} fill={palette.blue}>inference: grows with every user</motion.text>
        {cross <= months && (
          <g>
            <motion.circle r={6} fill={palette.ink} animate={{ cx: r1(mx(cross)), cy: r1(yy(trainCost)) }} />
            <motion.text animate={{ x: r1(mx(cross) + 12), y: r1(yy(trainCost) - 10) }} textAnchor="start" fontSize={11} fontWeight={600} fill={palette.ink}>inference overtakes training</motion.text>
          </g>
        )}
        <Label x={L + 4} y={B + 34} anchor="start" size={11}>cumulative spend (illustrative units)</Label>
      </Svg>
      <Slider label="How popular the model is" value={traffic} min={1} max={20} onChange={setTraffic} format={(v) => `${v}×`} />
    </div>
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
      <Figure caption="Switch between the two jobs. Training is a loop that rewrites the weights; inference is a single trip that only reads them.">
        <TwoJobs />
      </Figure>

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
      <Figure caption="Press the step button and watch the ball roll toward the bottom while the line on the left swings into place. Then try a large step size and see it overshoot.">
        <Descent />
      </Figure>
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
      <Figure caption="Step through one training step. Red flows forward, purple flows backward, green is the update.">
        <TrainingStep />
      </Figure>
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
      <Figure caption="Bytes per parameter with mixed-precision Adam training versus BF16 inference. Drag the model size to see what it means in GPUs.">
        <MemoryStack />
      </Figure>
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
      <Figure caption="FLOPs on a log scale. Drag the daily traffic and see how quickly serving catches up with the whole training run.">
        <ComputeBalance />
      </Figure>
      <Figure caption="Illustrative lifetime spend. Training is a fixed, one-off cost; inference cost keeps growing with usage. For a popular model, inference becomes the bigger bill.">
        <Lifetime />
      </Figure>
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
