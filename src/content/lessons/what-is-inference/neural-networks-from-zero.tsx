"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Box, Arrow, Label, MatrixGrid, Tex, palette, fmt,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars, Term,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * 1. Everything is numbers: a tiny image and a sentence turned into numbers.
 * ------------------------------------------------------------------------- */
const SMILE = [
  "00111100",
  "01000010",
  "10100101",
  "10000001",
  "10100101",
  "10011001",
  "01000010",
  "00111100",
];
function EverythingIsNumbers() {
  const [show, setShow] = useState<"picture" | "numbers">("picture");
  const words = [["The", 791], ["cat", 8415], ["sat", 7731], ["on", 389], ["the", 279], ["mat", 5634]] as const;
  return (
    <div>
      <Choice value={show} onChange={setShow} options={[{ value: "picture", label: "What you see" }, { value: "numbers", label: "What the computer sees" }]} />
      <Svg w={640} h={250} label="An 8 by 8 smiley image as pixels or as zeros and ones, and a sentence as token numbers">
        <MatrixGrid x={30} y={36} rows={8} cols={8} cell={24}
          hl={(r, c) => (SMILE[r][c] === "1" && show === "picture" ? "ink" as never : undefined)}
          values={show === "numbers" ? (r, c) => SMILE[r][c] : undefined} label="A tiny 8×8 image" />
        <Label x={126} y={244} size={11}>{show === "picture" ? "64 pixels" : "64 numbers: 1 = dark, 0 = light"}</Label>
        <Label x={460} y={28} size={12} bold tone="ink">A sentence</Label>
        {words.map(([w, id], i) => (
          <g key={w + i}>
            <motion.rect x={300 + (i % 3) * 112} y={52 + Math.floor(i / 3) * 86} width={100} height={60} rx={10}
              fill={palette.card} stroke={palette.blue} strokeWidth={1.5} />
            <motion.text key={show} initial={{ opacity: 0 }} animate={{ opacity: 1 }} x={350 + (i % 3) * 112} y={88 + Math.floor(i / 3) * 86}
              textAnchor="middle" fontSize={show === "numbers" ? 16 : 18} fontWeight={600} fill={palette.ink}
              fontFamily={show === "numbers" ? "var(--font-code)" : undefined}>
              {show === "picture" ? w : id}
            </motion.text>
          </g>
        ))}
        <Label x={460} y={244} size={11}>{show === "picture" ? "6 words" : "6 token IDs (each word looked up in a fixed dictionary)"}</Label>
      </Svg>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. One neuron, fully interactive.
 * ------------------------------------------------------------------------- */
const relu = (z: number) => Math.max(0, z);
const step = (z: number) => (z > 0 ? 1 : 0);

function Neuron() {
  const names = ["Is it sunny?", "Are friends free?", "Homework left?"];
  const [x, setX] = useState([1, 1, 0.5]);
  const [w, setW] = useState([1.5, 2, -3]);
  const [b, setB] = useState(-1);
  const [act, setAct] = useState<"step" | "relu">("step");
  const terms = x.map((xi, i) => xi * w[i]);
  const z = terms.reduce((a, c) => a + c, 0) + b;
  const y = act === "step" ? step(z) : relu(z);
  const ys = [50, 125, 200];
  return (
    <div>
      <Svg w={660} h={260} label="A neuron: three inputs, each multiplied by a weight, summed with a bias, then passed through an activation">
        {ys.map((yy, i) => {
          const pos = w[i] >= 0;
          return (
            <g key={i}>
              <Label x={8} y={yy - 22} anchor="start" size={11}>{names[i]}</Label>
              <circle cx={46} cy={yy} r={20} fill={palette.card} stroke={palette.blue} strokeWidth={1.5} />
              <text x={46} y={yy + 5} textAnchor="middle" fontSize={13} fontWeight={600} fill={palette.ink}>{x[i].toFixed(1)}</text>
              <motion.line x1={66} y1={yy} x2={318} y2={125} stroke={pos ? palette.sage : palette.clay}
                animate={{ strokeWidth: 1 + Math.abs(w[i]) * 2.2, opacity: x[i] === 0 ? 0.25 : 0.85 }} />
              <rect x={150} y={yy + (125 - yy) * 0.33 - 12} width={74} height={22} rx={11} fill={palette.card} stroke={pos ? palette.sage : palette.clay} />
              <text x={187} y={yy + (125 - yy) * 0.33 + 3} textAnchor="middle" fontSize={11} fill={palette.ink}>× {w[i].toFixed(1)}</text>
            </g>
          );
        })}
        <circle cx={350} cy={125} r={38} fill={palette.card} stroke={palette.ink} strokeWidth={2} />
        <text x={350} y={118} textAnchor="middle" fontSize={20} fill={palette.ink}>Σ</text>
        <text x={350} y={140} textAnchor="middle" fontSize={12} fontFamily="var(--font-code)" fill={palette.ink}>{z.toFixed(2)}</text>
        <Label x={350} y={185} size={11}>sum + bias ({b >= 0 ? "+" : ""}{b.toFixed(1)})</Label>
        <Arrow x1={390} y1={125} x2={444} y2={125} />
        <rect x={448} y={95} width={86} height={60} rx={10} fill={palette.card} stroke={palette.plum} strokeWidth={1.5} />
        {act === "step"
          ? <path d="M 458 140 H 491 V 110 H 524" fill="none" stroke={palette.plum} strokeWidth={2} />
          : <path d="M 458 140 H 491 L 524 108" fill="none" stroke={palette.plum} strokeWidth={2} />}
        <Label x={491} y={172} size={11}>{act === "step" ? "step: yes/no" : "ReLU: max(0, z)"}</Label>
        <Arrow x1={536} y1={125} x2={584} y2={125} />
        <motion.circle cx={616} cy={125} r={26} stroke={palette.clay} strokeWidth={2}
          animate={{ fill: y > 0 ? palette.clay : palette.card, fillOpacity: y > 0 ? Math.min(0.25 + y * 0.2, 0.8) : 1 }} />
        <text x={616} y={130} textAnchor="middle" fontSize={14} fontWeight={700} fill={palette.ink}>{y.toFixed(act === "step" ? 0 : 2)}</text>
        <Label x={616} y={172} size={11} tone="clay" bold>{act === "step" ? (y ? "go to the park" : "stay home") : "output"}</Label>
      </Svg>
      <div className="mt-4 space-y-2">
        {names.map((n, i) => (
          <Slider key={"x" + i} label={`input: ${n.replace("?", "")}`} value={x[i]} min={0} max={1} step={0.1}
            onChange={(v) => setX(x.map((o, k) => (k === i ? v : o)))} format={(v) => v.toFixed(1)} />
        ))}
        {names.map((n, i) => (
          <Slider key={"w" + i} label={`weight ${i + 1}`} value={w[i]} min={-4} max={4} step={0.1}
            onChange={(v) => setW(w.map((o, k) => (k === i ? v : o)))} format={(v) => v.toFixed(1)} />
        ))}
        <Slider label="bias" value={b} min={-4} max={4} step={0.1} onChange={setB} format={(v) => v.toFixed(1)} />
        <Choice label="activation" value={act} onChange={setAct} options={[{ value: "step", label: "step" }, { value: "relu", label: "ReLU" }]} />
      </div>
      <p className="mt-3 text-center font-mono text-xs text-muted">
        z = {terms.map((t, i) => `${x[i].toFixed(1)}×${w[i].toFixed(1)}`).join(" + ")} {b >= 0 ? "+" : "−"} {Math.abs(b).toFixed(1)} = {z.toFixed(2)}
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Why the activation matters: lines vs bends.
 * ------------------------------------------------------------------------- */
function WhyBend() {
  const [n, setN] = useState(3);
  // Sum of n ReLU "hinges" approximating a bump-shaped curve.
  const W = 600, H = 200, L = 30, B = 170;
  const target = (t: number) => Math.sin(t * Math.PI) * 0.9 + 0.05; // t in [0,1]
  const pc = n + 1; // n bends -> n+1 straight pieces
  const knots = Array.from({ length: pc + 1 }, (_, i) => i / pc);
  const vals = knots.map(target);
  const approx = (t: number) => {
    const i = Math.min(pc - 1, Math.floor(t * pc));
    const f = (t - knots[i]) * pc;
    return vals[i] * (1 - f) + vals[i + 1] * f;
  };
  const X = (t: number) => L + t * (W - L - 10), Y = (v: number) => B - v * 150;
  const path = (f: (t: number) => number) => Array.from({ length: 121 }, (_, i) => i / 120).map((t, i) => `${i ? "L" : "M"} ${X(t).toFixed(1)} ${Y(f(t)).toFixed(1)}`).join(" ");
  return (
    <div>
      <Svg w={W} h={H + 40} label="A curve approximated by straight pieces; more ReLU neurons give more bends">
        <line x1={L} y1={B} x2={W - 10} y2={B} stroke={palette.line} />
        <path d={path(target)} fill="none" stroke={palette.muted} strokeWidth={2} strokeDasharray="5 4" />
        <motion.path animate={{ d: path(approx) }} fill="none" stroke={palette.clay} strokeWidth={3} />
        {knots.slice(1, -1).map((k) => <circle key={k} cx={X(k)} cy={Y(target(k))} r={4} fill={palette.plum} />)}
        <Label x={L} y={B + 24} anchor="start" size={12}>dashed: the pattern we want</Label>
        <Label x={W - 10} y={B + 24} anchor="end" size={12} tone="clay" bold>solid: what {n} bending neuron{n > 1 ? "s" : ""} can draw</Label>
      </Svg>
      <Slider label="ReLU neurons" value={n} min={1} max={15} onChange={setN} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. A layer is a matrix: stepper doing the matrix-vector product row by row.
 * ------------------------------------------------------------------------- */
const Wm = [[2, 0, 1], [-1, 3, 0], [0, 1, -2], [1, 1, 1]];
const xv = [1, 2, 3];
const outv = Wm.map((r) => r.reduce((a, w, i) => a + w * xv[i], 0));

function LayerAsMatrix() {
  const steps = [
    { title: "Weights in a grid", text: <>A layer with 4 neurons reading 3 inputs has 4 × 3 = 12 weights. Write each neuron&apos;s weights as one <strong>row</strong>: that grid is the weight <strong>matrix</strong>.</> },
    ...Wm.map((r, i) => ({
      title: `Neuron ${i + 1}`,
      text: <>Multiply row {i + 1} by the inputs, pair by pair, then add: {r.map((w, k) => `${w}×${xv[k]}`).join(" + ")} = <strong>{outv[i]}</strong>. That is 3 multiplies and 3 adds.</>,
    })),
    { title: "Done: one matrix-vector multiply", text: <>All 4 outputs came from the same recipe. 12 multiply-adds, and every weight was read exactly once. Hardware for AI is, at heart, a machine for doing this very fast.</> },
  ];
  return (
    <Stepper steps={steps} render={(s) => {
      const row = s >= 1 && s <= 4 ? s - 1 : -1;
      return (
        <Svg w={600} h={170} label="Matrix-vector multiply, one row at a time">
          <MatrixGrid x={60} y={40} rows={4} cols={3} cell={30} values={(r, c) => Wm[r][c]} label="weights (4×3)"
            hl={(r) => (r === row ? "clay" : undefined)} />
          <Label x={175} y={105} size={18} tone="ink">×</Label>
          <MatrixGrid x={200} y={55} rows={3} cols={1} cell={30} values={(r) => xv[r]} label="inputs"
            hl={() => (row >= 0 ? "blue" : undefined)} />
          <Label x={265} y={105} size={18} tone="ink">=</Label>
          <MatrixGrid x={290} y={40} rows={4} cols={1} cell={30} label="outputs"
            values={(r) => (s > r ? outv[r] : "")} hl={(r) => (r === row ? "clay" : s > r ? "sage" : undefined)} />
          {row >= 0 && (
            <g>
              <Label x={350} y={60} anchor="start" size={12} tone="ink" bold>row {row + 1} · inputs</Label>
              {Wm[row].map((w, k) => (
                <motion.text key={`${row}-${k}`} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: k * 0.25 }}
                  x={350} y={84 + k * 20} fontSize={13} fontFamily="var(--font-code)" fill={palette.ink}>
                  {`${w} × ${xv[k]} = ${w * xv[k]}`}
                </motion.text>
              ))}
              <motion.text initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }} x={350} y={150} fontSize={13} fontWeight={700}
                fontFamily="var(--font-code)" fill={palette.clay}>{`sum = ${outv[row]}`}</motion.text>
            </g>
          )}
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 5. A full forward pass through a 3-4-2 network.
 * ------------------------------------------------------------------------- */
const W1 = [[0.8, -0.5, 0.3], [0.2, 0.9, -0.4], [-0.6, 0.4, 0.7], [0.5, 0.5, 0.5]];
const W2 = [[1.0, -0.8, 0.6, 0.4], [-0.7, 1.1, 0.3, -0.2]];
const IN = [1.0, 0.5, 0.8];
const H1 = W1.map((r) => relu(r.reduce((a, w, i) => a + w * IN[i], 0)));
const OUT = W2.map((r) => r.reduce((a, w, i) => a + w * H1[i], 0));

function ForwardPass() {
  const col = [90, 300, 510];
  const yIn = [55, 125, 195], yH = [35, 95, 155, 215], yOut = [85, 165];
  const steps = [
    { title: "Inputs arrive", text: "Three numbers come in. For a picture they would be pixel brightness; for text, numbers describing a word." },
    { title: "Layer 1 multiplies and adds", text: "Every hidden neuron reads all three inputs through its own weights (12 lines, 12 weights), adds them up and applies ReLU." },
    { title: "Hidden values are ready", text: "Four new numbers. Nobody told the network what they mean; training made them useful." },
    { title: "Layer 2 multiplies and adds", text: "Each output neuron reads all four hidden values through 8 more weights." },
    { title: "Answer", text: "Two scores come out. The bigger one is the network's answer. That trip, left to right, is one forward pass, and running it is inference." },
  ];
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={600} h={250} label="A small network: 3 inputs, 4 hidden neurons, 2 outputs, with values flowing left to right">
        {yIn.map((a, i) => yH.map((bb, j) => (
          <motion.line key={`a${i}${j}`} x1={col[0] + 20} y1={a} x2={col[1] - 20} y2={bb}
            stroke={W1[j][i] >= 0 ? palette.sage : palette.clay} strokeWidth={1 + Math.abs(W1[j][i]) * 2}
            animate={{ opacity: s === 1 ? 0.9 : s > 1 ? 0.35 : 0.12 }} />
        )))}
        {yH.map((a, i) => yOut.map((bb, j) => (
          <motion.line key={`b${i}${j}`} x1={col[1] + 20} y1={a} x2={col[2] - 20} y2={bb}
            stroke={W2[j][i] >= 0 ? palette.sage : palette.clay} strokeWidth={1 + Math.abs(W2[j][i]) * 2}
            animate={{ opacity: s === 3 ? 0.9 : s > 3 ? 0.35 : 0.12 }} />
        )))}
        {s === 1 && yIn.map((a, i) => yH.map((bb, j) => (
          <motion.circle key={`p${i}${j}`} r={4} fill={palette.clay} initial={{ cx: col[0] + 20, cy: a, opacity: 1 }} animate={{ cx: col[1] - 20, cy: bb, opacity: [1, 1, 0] }} transition={{ duration: 0.9, delay: i * 0.1 }} />
        )))}
        {s === 3 && yH.map((a, i) => yOut.map((bb, j) => (
          <motion.circle key={`q${i}${j}`} r={4} fill={palette.clay} initial={{ cx: col[1] + 20, cy: a, opacity: 1 }} animate={{ cx: col[2] - 20, cy: bb, opacity: [1, 1, 0] }} transition={{ duration: 0.9, delay: i * 0.08 }} />
        )))}
        {yIn.map((a, i) => (
          <g key={`i${i}`}><circle cx={col[0]} cy={a} r={20} fill={palette.card} stroke={palette.blue} strokeWidth={2} />
            <text x={col[0]} y={a + 4} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.ink}>{IN[i].toFixed(1)}</text></g>
        ))}
        {yH.map((a, i) => (
          <g key={`h${i}`}><motion.circle cx={col[1]} cy={a} r={20} stroke={palette.plum} strokeWidth={2} animate={{ fill: s >= 2 ? palette.plum : palette.card, fillOpacity: s >= 2 ? 0.2 : 1 }} />
            <text x={col[1]} y={a + 4} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.ink}>{s >= 2 ? H1[i].toFixed(2) : "?"}</text></g>
        ))}
        {yOut.map((a, i) => (
          <g key={`o${i}`}><motion.circle cx={col[2]} cy={a} r={22} stroke={palette.clay} strokeWidth={2}
            animate={{ fill: s >= 4 ? palette.clay : palette.card, fillOpacity: s >= 4 ? (OUT[i] === Math.max(...OUT) ? 0.45 : 0.12) : 1 }} />
            <text x={col[2]} y={a + 4} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.ink}>{s >= 4 ? OUT[i].toFixed(2) : "?"}</text>
            <Label x={col[2] + 32} y={a + 4} anchor="start" size={11}>{i === 0 ? "cat" : "dog"}</Label></g>
        ))}
        <Label x={col[0]} y={244} size={11} bold>inputs</Label>
        <Label x={col[1]} y={244} size={11} bold>hidden layer</Label>
        <Label x={col[2]} y={244} size={11} bold>outputs</Label>
      </Svg>
    )} />
  );
}

/* ----------------------------------------------------------------------------
 * 6. Count the parameters of a fully connected network.
 * ------------------------------------------------------------------------- */
function ParamCounter() {
  const [inp, setInp] = useState(784);
  const [hid, setHid] = useState(512);
  const [layers, setLayers] = useState(2);
  const [out, setOut] = useState(10);
  const sizes = [inp, ...Array(layers).fill(hid), out];
  let params = 0;
  for (let i = 0; i < sizes.length - 1; i++) params += sizes[i] * sizes[i + 1] + sizes[i + 1];
  const shown = sizes.map((s) => Math.min(8, Math.max(2, Math.round(Math.log2(s)))));
  const W = 600, H = 170;
  const cx = (i: number) => 40 + (i * (W - 80)) / (sizes.length - 1);
  return (
    <div>
      <Svg w={W} h={H} label="Diagram of a fully connected network whose size follows the sliders">
        {shown.slice(0, -1).map((n, i) => Array.from({ length: n }).flatMap((_, a) => Array.from({ length: shown[i + 1] }).map((__, b) => (
          <line key={`${i}-${a}-${b}`} x1={cx(i)} y1={20 + ((a + 0.5) * 120) / n} x2={cx(i + 1)} y2={20 + ((b + 0.5) * 120) / shown[i + 1]} stroke={palette.line} strokeOpacity={0.5} />
        ))))}
        {shown.map((n, i) => (
          <g key={i}>
            {Array.from({ length: n }).map((_, a) => <circle key={a} cx={cx(i)} cy={20 + ((a + 0.5) * 120) / n} r={6} fill={palette.card} stroke={i === 0 ? palette.blue : i === shown.length - 1 ? palette.clay : palette.plum} strokeWidth={1.5} />)}
            <Label x={cx(i)} y={162} size={11}>{sizes[i]}</Label>
          </g>
        ))}
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Inputs" value={inp} min={4} max={4096} step={4} onChange={setInp} />
        <Slider label="Hidden layers" value={layers} min={1} max={6} onChange={setLayers} />
        <Slider label="Neurons per hidden layer" value={hid} min={4} max={8192} step={4} onChange={setHid} />
        <Slider label="Outputs" value={out} min={1} max={1000} onChange={setOut} />
      </div>
      <Stats items={[["Parameters (weights + biases)", params.toLocaleString("en-US")], ["Memory at 2 bytes each", fmt(params * 2, "B")], ["Multiply-adds per input", params.toLocaleString("en-US")]]} />
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Every chatbot, image generator and voice assistant you have used is, underneath, a <strong>neural network</strong>.
        Before we can talk about making them fast, we need a clear picture of what one actually is and what a computer
        must do to run it. The good news: it is built from one tiny operation, repeated an enormous number of times.
        By the end of this chapter you will be able to draw a neural network, compute one by hand, and count how much
        work it takes.
      </p>

      <h2>Step 0: everything becomes numbers</h2>
      <p>
        A computer cannot look at a cat or read a sentence. It can only store and combine numbers. So the very first step of any
        AI system is to turn the input into a list of numbers:
      </p>
      <ul>
        <li>An <strong>image</strong> is a grid of pixels, and each pixel is a number for how bright it is (three numbers for red, green and blue in a colour photo).</li>
        <li><strong>Text</strong> is cut into pieces called <Term tip="A word or piece of a word, like 'cat' or 'ing'. Models have a fixed dictionary of roughly 30,000 to 200,000 of them.">tokens</Term>, and each token is looked up in a fixed dictionary that gives it an ID number.</li>
        <li><strong>Sound</strong> is a list of numbers measuring air pressure thousands of times per second.</li>
      </ul>
      <Figure caption="Flip between what you see and what the computer sees. (Token IDs here are illustrative.)">
        <EverythingIsNumbers />
      </Figure>
      <p>
        The output is numbers too: a score for "cat" versus "dog", or a score for every possible next word. A neural network is
        simply a machine that turns <em>input numbers</em> into <em>output numbers</em>. Everything interesting is in how it does that.
      </p>

      <h2>Step 1: one neuron is a weighted vote</h2>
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
      <Figure caption="Play with it. Line thickness is the weight's size; green lines push the output up, red lines push it down.">
        <Neuron />
      </Figure>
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
      <Figure caption="Each ReLU neuron contributes one bend. Add more neurons and the straight pieces hug the curve more tightly.">
        <WhyBend />
      </Figure>

      <h2>Step 2: a layer is many neurons side by side</h2>
      <p>
        One neuron makes one small decision. To capture richer patterns we put many neurons next to each other, all reading the
        <em> same</em> inputs but each with its own weights. That group is a <strong>layer</strong>. If a layer has 4 neurons and
        3 inputs, it has <Tex>{"4 \\times 3 = 12"}</Tex> weights.
      </p>
      <p>
        Here is the key move for everything that follows. Write each neuron&apos;s weights as a row, stack the rows into a grid, and you have
        a <strong>matrix</strong>. Computing the whole layer is then one operation: <strong>multiply the weight matrix by the input vector</strong>.
      </p>
      <Figure caption="Step through it. Each output is one row of weights times the input column: a dot product.">
        <LayerAsMatrix />
      </Figure>
      <Picture>
        <p>
          Picture a layer as a spreadsheet of weights. The input slides down it row by row; each row produces one output number.
          The bigger the spreadsheet, the more multiply-adds, and the more weights that must be fetched from memory.
        </p>
      </Picture>

      <h2>Step 3: stack layers to make a network</h2>
      <p>
        The outputs of one layer become the inputs of the next. Early layers find simple patterns (edges in an image, common word pairs);
        later layers combine them into complex ones (faces, meaning). Layers between the input and the output are called
        <strong> hidden layers</strong>, because you never see their values directly.
      </p>
      <p>
        Pushing an input all the way through, layer by layer, until the output appears is called the <strong>forward pass</strong>.
        Running the forward pass on new data is what <strong>inference</strong> means.
      </p>
      <Figure caption="A complete forward pass through a tiny 3 → 4 → 2 network. Press Play or step through.">
        <ForwardPass />
      </Figure>
      <Callout>
        Inference is the forward pass: read the input, then for each layer, multiply by its weight matrix, add the bias and apply the
        activation. Nothing more mysterious happens, even inside a chatbot. There are just far more layers and far bigger matrices.
      </Callout>

      <h2>Where do the weights come from?</h2>
      <p>
        Nobody sets the weights by hand. They start as random numbers and are nudged, millions of times, until the network&apos;s answers
        match known examples. That process is <strong>training</strong>, and it is the subject of the next chapter. For now, the important
        fact is that after training, the weights are <strong>frozen</strong>. Inference only reads them.
      </p>
      <p>
        The weights (and biases) together are called the model&apos;s <strong>parameters</strong>. When you hear "an 8-billion-parameter
        model", it means 8 billion of these numbers, which together <em>are</em> the model. The file you download is basically one long list of them.
      </p>

      <h2>How big do networks get?</h2>
      <p>
        In a fully connected layer, every input connects to every neuron, so the count is (inputs × neurons) weights plus one bias per neuron.
        Try building a classic handwritten-digit recogniser: 784 inputs (a 28×28 image), a couple of hidden layers, 10 outputs.
      </p>
      <Figure caption="Count the parameters of a fully connected network. The drawing shows the shape, not every neuron.">
        <ParamCounter />
      </Figure>
      <p>
        Each parameter is used for exactly one multiply-add per input, so <strong>parameters ≈ MACs per input</strong> for this kind of
        network. A digit recogniser has under a million. Modern language models are vastly larger:
      </p>
      <Figure caption="Parameter counts, log scale (each tick is 10× more). Language-model sizes are the published figures for each family.">
        <Bars log format={(v) => fmt(v)} items={[
          { label: "Our tiny 3→4→2 network", value: 26, tone: "blue" },
          { label: "Digit recogniser (784→512→512→10)", value: 669706, tone: "blue" },
          { label: "ResNet-50 image classifier (2015)", value: 25.6e6, tone: "sage" },
          { label: "GPT-2 (2019)", value: 1.5e9, tone: "ochre" },
          { label: "Llama 3 8B", value: 8e9, tone: "clay" },
          { label: "Llama 3 70B", value: 70e9, tone: "clay" },
          { label: "Llama 3.1 405B", value: 405e9, tone: "clay" },
        ]} />
      </Figure>
      <p>
        Now think about what running one of these means. To produce <em>one</em> word, a 70-billion-parameter model must do roughly
        70 billion multiply-adds, and it must <strong>read all 70 billion weights from memory</strong>. Stored at 2 bytes each, that is
        140 GB of data moved for a single word. A chatbot answer is hundreds of words.
      </p>

      <h2>The two costs that this whole course is about</h2>
      <p>Everything you just saw boils down to two kinds of work, and every later chapter is about one or both:</p>
      <ul>
        <li><strong>Arithmetic:</strong> doing the multiply-adds. Hardware measures this in operations per second.</li>
        <li><strong>Data movement:</strong> getting the weights (and inputs) from memory to where the arithmetic happens. Hardware measures this in bytes per second.</li>
      </ul>
      <p>
        A surprising lesson you will meet again and again: for large models, the second cost usually dominates. The arithmetic units sit
        idle, waiting for numbers to arrive. Most of the clever engineering in AI inference, from batching to quantization to special
        chips, is about feeding those units faster or needing fewer bytes.
      </p>

      <Quiz
        q="A layer has 1,000 inputs and 4,000 neurons. How many multiply-adds does it need for one input (ignoring the bias)?"
        choices={["5,000", "4,000", "4,000,000", "1,000"]}
        answer={2}
        explain="Every neuron reads every input: 1,000 × 4,000 = 4,000,000 weights, and each weight is used in one multiply-add."
      />
      <Quiz
        q="Why does a network need an activation function like ReLU?"
        choices={["To make the arithmetic faster", "Without a bend, many layers collapse into one straight-line function", "To store the weights in less memory", "To turn text into numbers"]}
        answer={1}
        explain="Multiplying and adding only ever produces straight-line (linear) functions, no matter how many layers you stack. The bend is what lets depth add power."
      />

      <Recap items={[
        <>A neural network turns input numbers into output numbers. Images, text and sound are all converted to numbers first.</>,
        <>A neuron multiplies each input by a weight, adds them up with a bias, and applies a bend (activation) such as ReLU.</>,
        <>A layer is many neurons reading the same inputs. Computing it is one <strong>matrix × vector</strong> multiply.</>,
        <>Inference is the forward pass: layer after layer of multiply-adds using frozen weights.</>,
        <>Parameters ≈ multiply-adds per input, and every parameter must be read from memory. Arithmetic and data movement are the two costs.</>,
      ]} />
      <p>Next: where those weights come from, and why learning them is such a different job from using them.</p>
    </>
  );
}
