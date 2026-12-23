"use client";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import {
  Callout, Tex, DataTable, Analogy, Picture, Recap, Quiz, Term,
  Plate, Btn, Range, Draw, Text, Cells, DrawPad, Samples, NetView, useDigit, useEase, num, sign, POS, NEG, LOOK,
} from "@/components/kit";
import { backward, decode, forward, randomNet, rasterize, SAMPLES, update, type Net } from "@/lib/digit-net";

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/* 1. Watch the digit network learn, live. */
type Data = { X: number[][]; Y: number[]; TX: number[][]; TY: number[] };
async function loadDigits(): Promise<Data> {
  const d = (await import("@/lib/digit-net/digits.json")).default;
  return { X: d.x.map(decode), Y: Array.from(d.y, Number), TX: d.tx.map(decode), TY: Array.from(d.ty, Number) };
}
const FRESH = randomNet(), ROUNDS = 40, BATCH = 25, STEPS = 700 / BATCH;

function WatchItLearn() {
  const { x, empty } = useDigit();
  const net = useRef<Net>(FRESH), data = useRef<Data | null>(null);
  const [view, setView] = useState({ net: FRESH, step: 0, score: null as number | null });
  const [hist, setHist] = useState<number[]>([]);
  const [run, setRun] = useState(false);
  const [fail, setFail] = useState(false);
  const total = ROUNDS * STEPS, done = view.step >= total;
  useEffect(() => {
    if (!run) return;
    let live = true, id: ReturnType<typeof setTimeout>, step = view.step;
    const tick = () => {
      if (!live || !data.current) return;
      const { X, Y, TX, TY } = data.current;
      let sum = 0;
      const k = step < 60 ? 2 : 8;
      for (let i = 0; i < k; i++, step++) {
        const a = (step % STEPS) * BATCH, { loss, g } = backward(net.current, X.slice(a, a + BATCH), Y.slice(a, a + BATCH));
        net.current = update(net.current, g, 0.25); sum += loss;
      }
      const score = TX.filter((t, i) => forward(net.current, t).best === TY[i]).length / TX.length;
      setView({ net: net.current, step, score }); setHist((h) => [...h, sum / k]);
      if (step >= total) setRun(false); else id = setTimeout(tick, 70);
    };
    (data.current ? Promise.resolve(data.current) : loadDigits()).then((d) => { data.current = d; tick(); }).catch(() => { if (live) { setFail(true); setRun(false); } });
    return () => { live = false; clearTimeout(id); };
    // the loop owns `step` while it runs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run]);
  const reset = () => { setRun(false); net.current = FRESH; setView({ net: FRESH, step: 0, score: null }); setHist([]); };
  const out = forward(view.net, x), seen = view.step * BATCH, wm = Math.max(0.3, ...view.net.W.flat().map(Math.abs)) * 0.75;
  return (
    <Plate title="Watch the digit reader learn"
      controls={<><Btn main disabled={done} onClick={() => { setFail(false); setRun(!run); }}>{run ? "Pause" : done ? "Training finished" : view.step ? "Keep training" : "Start training"}</Btn><Btn disabled={!view.step} onClick={reset}>Forget everything</Btn></>}
      say={fail ? "The practice digits could not be loaded. Check your connection and try again."
        : run ? <><b>Training.</b> It has practised on {seen.toLocaleString("en-US")} digits, nudging all 910 numbers after every {BATCH}. Watch some of the noise turn into pen strokes.</>
        : done ? <><b>Now its weights are frozen, and every new drawing is inference.</b> Draw something: the answer changes at once, but the 12 patterns do not move.</>
        : view.step ? <>Paused after {seen.toLocaleString("en-US")} digits. The weights stay as they are until you train again.</>
        : <>Every weight starts as a random number, so its reading of your digit is a <b>blind guess</b>. Press start to train it here in your browser.</>}>
      <div className="grid gap-x-6 gap-y-5 sm:grid-cols-[minmax(0,3fr)_minmax(0,4fr)]">
        <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-end gap-4 sm:block sm:space-y-2">
          <DrawPad />
          <div className="space-y-2"><Samples />
            <div className="flex items-baseline gap-3 pt-1 text-ink"><span className="text-[0.95rem] text-muted">Its answer</span><span className="text-[2.6rem] leading-none" style={{ fontFamily: "var(--font-display)" }}>{empty ? "–" : out.best}</span><span className="text-[0.95rem] tabular-nums">{empty ? "" : `${Math.round(out.p[out.best] * 100)}% sure`}</span></div>
          </div>
        </div>
        <div>
          <div className="mb-2 text-[0.95rem] text-ink">What its 12 neurons look for {view.step > 0 && !run && <span className="text-muted">(frozen)</span>}</div>
          <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-4">
            {view.net.W.map((q, i) => <svg key={i} viewBox="0 0 8 8" className="block w-full rounded-[4px]" shapeRendering="crispEdges" role="img" aria-label={`Weights of neuron ${i + 1}`}>{q.map((v, j) => <rect key={j} x={j % 8} y={Math.floor(j / 8)} width={1} height={1} fill={sign(v, wm)} />)}</svg>)}
          </div>
        </div>
      </div>
      <div className="mt-5">
        <Draw h={132} label={`How wrong the network is during training. Latest value ${hist.length ? hist[hist.length - 1].toFixed(2) : "not started"}`}>
          {(w) => {
            const R = w - 132, X = (i: number) => (i / 157) * R, Y = (v: number) => 108 - (Math.min(v, 2.6) / 2.6) * 84;
            return <>
              <Text x={0} y={13} a="start" bold>How wrong it is</Text>
              <path d={`M0 108H${R}`} stroke="var(--line-strong)" strokeWidth={1.5} />
              <path d={`M0 ${Y(2.3)}H${R}`} stroke="var(--muted)" strokeDasharray="3 5" /><Text x={R} y={Y(2.3) - 5} a="end" size={13} c="var(--muted)">pure guessing</Text>
              {hist.length > 1 && <path d={"M" + hist.map((v, i) => `${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join("L")} fill="none" stroke={LOOK} strokeWidth={3} strokeLinejoin="round" />}
              {hist.length > 0 && <circle cx={X(hist.length - 1)} cy={Y(hist[hist.length - 1])} r={5} fill={LOOK} />}
              <Text x={0} y={127} a="start" size={13} c="var(--muted)">digits practised →</Text>
              <text x={w} y={62} textAnchor="end" fontSize={38} fill="var(--ink)" style={{ fontFamily: "var(--font-display)" }}>{view.score === null ? "?" : Math.round(view.score * 100)}<tspan fontSize={20}> / 100</tspan></text>
              <Text x={w} y={84} a="end" size={13}>new digits</Text><Text x={w} y={101} a="end" size={13}>read correctly</Text>
            </>;
          }}
        </Draw>
      </div>
    </Plate>
  );
}

/* 2. Gradient descent on one weight. Drag the ball or let it step. */
const DATA: [number, number][] = [[1, 2.1], [2, 3.9], [3, 6.2], [4, 7.8]]; // best w ≈ 2
const loss = (w: number) => DATA.reduce((a, [x, y]) => a + (w * x - y) ** 2, 0) / DATA.length;
const grad = (w: number) => DATA.reduce((a, [x, y]) => a + 2 * (w * x - y) * x, 0) / DATA.length;
const PACE = [["Tiny steps", 0.008], ["Good steps", 0.03], ["Huge steps", 0.142]] as const;

function RollDownhill() {
  const [trail, setTrail] = useState([0.3]);
  const [pace, setPace] = useState(1);
  const held = useRef(false);
  const w = trail[trail.length - 1], lr = PACE[pace][1], flown = Math.abs(w - 2) > 2.4, atRest = Math.abs(grad(w)) < 0.25;
  const [bw] = useEase([clamp(w, -0.6, 4.6)], held.current ? 0 : 420);
  return (
    <Plate title="Learning is rolling downhill"
      controls={<><Btn main disabled={flown} onClick={() => setTrail([...trail.slice(-14), w - lr * grad(w)])}>Take a step</Btn><Btn onClick={() => setTrail([0.3])}>Start over</Btn><span className="hidden w-2 sm:block" />{PACE.map(([k], i) => <Btn key={k} on={pace === i} onClick={() => { setPace(i); setTrail([0.3]); }}>{k}</Btn>)}</>}
      say={flown ? <><b>It flew out of the valley.</b> Each step jumped past the bottom and landed higher than before. Pick smaller steps and start over.</>
        : atRest ? <><b>The ground is flat, so learning stops.</b> The weight is {num(w, 2)} and the line on the left passes close to every dot.</>
        : <>The weight is <b>{num(w, 2)}</b> and the error is <b>{num(loss(w))}</b>. The ground slopes {grad(w) < 0 ? "down to the right" : "down to the left"}, so the next step goes {grad(w) < 0 ? "right" : "left"}. You can also drag the ball.</>}>
      <div className="grid gap-6 sm:grid-cols-2">
        <Draw h={250} label={`Four dots and the line guess = ${num(w, 2)} times x`}>
          {(W) => {
            const X = (v: number) => 8 + v * ((W - 20) / 4.4), Y = (v: number) => 236 - v * 21.5;
            return <>
              <Text x={0} y={14} a="start" bold>{`Guess = ${num(clamp(w, -99, 99), 2)} × x`}</Text>
              <path d={`M4 236H${W}`} stroke="var(--line-strong)" strokeWidth={1.5} />
              <clipPath id="fit"><rect y={22} width={W} height={228} /></clipPath>
              <g clipPath="url(#fit)">
                {DATA.map(([x, y]) => <path key={x} d={`M${X(x).toFixed(1)} ${Y(y).toFixed(1)}V${Y(bw * x).toFixed(1)}`} stroke={LOOK} strokeWidth={6} opacity={0.55} />)}
                <path d={`M${X(0)} ${Y(0)}L${X(4.4).toFixed(1)} ${Y(bw * 4.4).toFixed(1)}`} stroke="var(--ink)" strokeWidth={4} strokeLinecap="round" />
              </g>
              {DATA.map(([x, y]) => <circle key={x} cx={X(x).toFixed(1)} cy={Y(y).toFixed(1)} r={7} fill="var(--card)" stroke="var(--ink)" strokeWidth={3} />)}
              <Text x={X(2) - 12} y={Y(3.9) - 12} a="end" halo>right answers</Text>
            </>;
          }}
        </Draw>
        <Draw h={250} label={`The error for every weight is a valley. The ball sits at ${num(w, 2)}`}>
          {(W) => {
            const X = (v: number) => ((v + 0.6) / 5.2) * W, Y = (l: number) => 208 - (l / loss(-0.6)) * 172;
            const valley = "M" + range(53).map((i) => -0.6 + i * 0.1).map((v) => `${X(v).toFixed(1)} ${Y(loss(v)).toFixed(1)}`).join("L");
            const move = (e: PointerEvent<SVGElement>) => { if (!held.current) return; const b = e.currentTarget.ownerSVGElement!.getBoundingClientRect(); setTrail([Math.round(clamp(((e.clientX - b.left) / b.width) * 5.2 - 0.6, -0.4, 4.4) * 100) / 100]); };
            const sl = (grad(bw) * -172 / loss(-0.6)) / (W / 5.2), dir = sl > 0 ? 1 : -1, ln = Math.min(46, Math.abs(grad(bw)) * 3), bx = X(bw), by = Y(loss(bw));
            return <>
              <Text x={0} y={14} a="start" bold>Error, for every weight</Text>
              <path d={`${valley}V236H0Z`} fill="var(--bg-sunken)" /><path d={valley} fill="none" stroke="var(--ink)" strokeWidth={3} />
              {range(5).map((v) => <Text key={v} x={X(v)} y={230} c="var(--muted)">{v}</Text>)}
              {trail.slice(0, -1).map((v, i) => Math.abs(v - 2) < 2.5 && <circle key={i} cx={X(v).toFixed(1)} cy={Y(loss(v)).toFixed(1)} r={5} fill={LOOK} opacity={0.4} />)}
              {ln > 6 && !flown && <g transform={`translate(${bx.toFixed(1)} ${by.toFixed(1)}) rotate(${((Math.atan2(dir * sl, dir) * 180) / Math.PI).toFixed(1)})`}><path d={`M0 0H${(ln + 14).toFixed(1)}`} stroke={LOOK} strokeWidth={5} /><path d={`M${(ln + 12).toFixed(1)} -9l15 9l-15 9z`} fill={LOOK} /></g>}
              <circle cx={bx.toFixed(1)} cy={by.toFixed(1)} r={11} fill={LOOK} stroke="var(--card)" strokeWidth={3} />
              <circle cx={bx.toFixed(1)} cy={by.toFixed(1)} r={26} fill="transparent" style={{ cursor: "grab", touchAction: "pan-y" }} onPointerDown={(e) => { held.current = true; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={move} onPointerUp={() => { held.current = false; }} onPointerCancel={() => { held.current = false; }} />
              <Text x={W / 2} y={249} c="var(--muted)" size={13}>weight</Text>
            </>;
          }}
        </Draw>
      </div>
    </Plate>
  );
}

/* 3. One training step on the real network, with real gradients. */
const LESSON = rasterize(SAMPLES[3]), ANSWER = 3;
function OneStep() {
  const [net, setNet] = useState(FRESH);
  const [s, setS] = useState(0);
  const [n, setN] = useState(1);
  const run = forward(net, LESSON), { loss: L, g } = backward(net, [LESSON], [ANSWER]);
  const next = s === 2 ? update(net, g, 0.1) : null;
  const size = net.W.map((_, i) => Math.hypot(...g.W[i]) + Math.hypot(...g.V.map((r) => r[i])));
  const gm = Math.max(1e-6, ...g.W.flat().map(Math.abs));
  const go = () => { if (s === 2) { setNet(next!); setS(3); } else if (s === 3) { setS(0); setN(n + 1); } else setS(s + 1); };
  const names = ["Forward", "Compare", "Backward", "Update"], pct = Math.round(run.p[ANSWER] * 100);
  return (
    <Plate title="One training step, in four moves"
      controls={<><Btn main onClick={go}>{["Compare with the answer", "Send the error back", "Update the weights", "Do another step"][s]}</Btn>{n > 1 || s > 0 ? <Btn onClick={() => { setNet(FRESH); setS(0); setN(1); }}>Start over</Btn> : null}</>}
      say={[
        <>The image goes through, exactly as in inference. The network gives the right answer, 3, only <b>{pct}%</b>. Training also keeps every value in the middle, because it needs them on the way back.</>,
        <>The dashed box shows what it should have said: 3, with 100%. The gap becomes one number, the <b>loss: {L.toFixed(2)}</b>. It would be 0 for a perfect answer.</>,
        <>The error travels back. The pictures now show each weight’s <b>gradient</b>: which way it pushed the loss, and how hard. They look like a 3 because only squares with ink had a say. Thick lines lead to the neurons with the most to fix.</>,
        <>Every weight moved a small step against its gradient. The network now gives 3 a <b>{pct}%</b> chance, and the loss is <b>{L.toFixed(2)}</b>. {n > 5 ? "A real run repeats this millions of times, on many different examples." : "Do another step and watch it climb."}</>,
      ][s]}>
      <div role="list" className="mb-5 grid grid-cols-4 gap-1.5 text-center text-[0.78rem] font-medium sm:text-[0.9rem]">
        {names.map((k, i) => <div role="listitem" key={k} aria-current={i === s ? "step" : undefined} className={`rounded-md py-2 ${i === s ? "bg-[var(--ink)] text-[var(--card)]" : i < s ? "bg-hover text-ink" : "bg-sunken text-muted"}`}>{k}</div>)}
      </div>
      <NetView x={LESSON} net={net} run={run} focus={ANSWER} target={s >= 1 ? ANSWER : undefined} back={s === 2 ? size : undefined} tiles={s === 2 ? g.W : undefined} tileMax={s === 2 ? gm * 0.8 : 0.22} />
      <div className="mt-2 text-[0.95rem] text-muted">Step {n}, on one example: a 3</div>
    </Plate>
  );
}

/* 4. Memory: bytes per parameter, and how many GPUs that fills. */
const KEEP = [2, 2, 4, 4, 4]; // weight, gradient, FP32 master copy, and Adam's two running averages
const TINT = [100, 74, 56, 38, 22];
const tint = (i: number) => `color-mix(in srgb, var(--ochre) ${TINT[i]}%, var(--card-strong))`;
function MemoryRoom() {
  const [b, setB] = useState(70);
  const gpus = (bytes: number) => (b * bytes) / 80;
  const gb = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(2)} TB` : `${v} GB`);
  return (
    <Plate title="Training carries eight times the luggage"
      say={<>With {b} billion parameters, training holds <b>{gb(b * 16)}</b> and needs at least {Math.ceil(gpus(16))} GPU{gpus(16) > 1 ? "s" : ""} of 80 GB. Running the finished model needs <b>{gb(b * 2)}</b>, or {Math.ceil(gpus(2))}. Saved middle values in training, and the KV cache in inference, come on top.</>}>
      <div className="mb-4"><Range label="Model size" min={1} max={405} value={b} onChange={setB} show={`${b}B`} /></div>
      <Draw h={(w) => { const n = w < 440 ? 11 : 18; return 262 + (Math.ceil(Math.ceil(gpus(16)) / n) + 1) * (w / n + 1); }} label="Sixteen bytes per parameter in training against two in inference, and the GPUs each one fills">
        {(w) => {
          const u = w / 16, cols = w < 440 ? 11 : 18, c = w / cols, small = w < 440, rows = Math.ceil(Math.ceil(gpus(16)) / cols);
          let at = 0;
          const room = (y: number, n: number, parts: number[]) => {
            const full = Math.ceil(n - 1e-9), sum = parts.reduce((a, v) => a + v, 0);
            return range(full).map((i) => {
              const x = (i % cols) * c, yy = y + Math.floor(i / cols) * (c + 1), used = Math.min(1, n - i);
              // colour each GPU by the share of the pile it holds
              let acc = 0; const cuts = parts.map((p, k) => { const a0 = acc; acc += (p / sum) * n; return { k, a: clamp(a0 - i, 0, used), z: clamp(acc - i, 0, used) }; });
              return <g key={i}><rect x={x + 1.5} y={yy + 1.5} width={c - 4} height={c - 4} rx={3} fill="var(--bg-sunken)" stroke="var(--ink)" strokeOpacity={0.45} />
                {cuts.map((q) => q.z > q.a && <rect key={q.k} x={x + 3} y={(yy + 3 + (1 - q.z) * (c - 7)).toFixed(1)} width={c - 7} height={((q.z - q.a) * (c - 7)).toFixed(1)} fill={tint(q.k)} />)}</g>;
            });
          };
          return <>
            <Text x={0} y={14} a="start" bold>Training keeps 16 bytes per parameter</Text>
            {KEEP.map((n, i) => {
              const x = at * u; at += n;
              const cut = ["weight", "gradient", "exact copy", small ? "average" : "average gradient", small ? "average²" : "average squared"][i];
              return <g key={i}>{range(n).map((j) => <rect key={j} x={(x + j * u + 1).toFixed(1)} y={26} width={(u - 2).toFixed(1)} height={34} rx={3} fill={tint(i)} />)}
                <Text x={x + 1} y={small && i === 1 ? 92 : 77} a="start" size={small ? 12 : 13}>{cut}</Text></g>;
            })}
            <Text x={0} y={124} a="start" bold>Inference keeps 2</Text>
            {range(2).map((j) => <rect key={j} x={(j * u + 1).toFixed(1)} y={134} width={(u - 2).toFixed(1)} height={34} rx={3} fill={tint(0)} />)}
            <Text x={2 * u + 8} y={156} a="start">only the weight</Text>
            <Text x={0} y={206} a="start" bold>{`GPUs to train it: ${Math.ceil(gpus(16))}`}</Text>
            {room(216, gpus(16), KEEP)}
            <Text x={0} y={rows * (c + 1) + 244} a="start" bold>{`GPUs to run it: ${Math.ceil(gpus(2))}`}</Text>
            {room(rows * (c + 1) + 254, gpus(2), [1])}
          </>;
        }}
      </Draw>
    </Plate>
  );
}

/* 5. Predict when serving has done as much work as training. */
function CatchUp() {
  const [guess, setGuess] = useState(150);
  const [show, setShow] = useState(false);
  const [rate, setRate] = useState(100); // billions of tokens a day
  const held = useRef(false);
  const days = Math.round((6 * 15.6e12) / (2 * rate * 1e9)); // 6N·15.6T over 2N·rate: N cancels
  const [t] = useEase([show ? 1 : 0], show ? 1600 : 0);
  const off = guess / days;
  return (
    <Plate title="When will answering people outweigh training? Place your bet"
      controls={show ? <><Btn onClick={() => { setShow(false); setRate(100); }}>Guess again</Btn><Range label="Tokens a day" min={50} max={1000} step={10} value={rate} onChange={setRate} show={`${rate}B`} /></> : <Btn main onClick={() => setShow(true)}>Show me</Btn>}
      say={!show ? <>Llama 3.1 405B took about 3.8 × 10<sup>25</sup> operations to train. Suppose it then writes 100 billion tokens a day. Drag the flag to the day you think serving has done as much work.</>
        : rate !== 100 ? <>At {rate} billion tokens a day it takes <b>{days} days</b>. More users means an earlier crossing, and the line never stops climbing.</>
        : <><b>Day {days}, about 15 months.</b> {off > 0.8 && off < 1.25 ? "Your bet was very close." : off < 1 ? "You expected it sooner." : "You expected it later."} Training is a mountain climbed once. Serving is a staircase that never ends.</>}>
      <Draw h={300} label={show ? `Serving matches training on day ${days}` : `Your guess is day ${guess}`}>
        {(w) => {
          const X = (d: number) => (d / 1000) * w, base = 262, top = 96, Y = (d: number) => base - (d / days) * (base - top), end = 1000 * t, stop = Math.min(end, days * (1 + (top - 30) / (base - top)));
          const move = (e: PointerEvent<SVGElement>) => { if (!held.current) return; const b = e.currentTarget.ownerSVGElement!.getBoundingClientRect(); setGuess(clamp(Math.round((((e.clientX - b.left) / b.width) * 1000) / 10) * 10, 10, 1000)); };
          return <>
            <rect x={0} y={top} width={w} height={base - top} fill="var(--bg-sunken)" />
            <path d={`M0 ${top}H${w}`} stroke="var(--ink)" strokeWidth={3} />
            <Text x={guess > 600 ? 0 : w} y={top - 10} a={guess > 600 ? "start" : "end"} bold>All the work of training</Text>
            {t > 0 && <path d={`M0 ${base}L${X(stop).toFixed(1)} ${Y(stop).toFixed(1)}V${base}Z`} fill={LOOK} opacity={0.35} />}
            {t > 0 && <path d={`M0 ${base}L${X(stop).toFixed(1)} ${Y(stop).toFixed(1)}`} stroke={LOOK} strokeWidth={5} strokeLinecap="round" />}
            {t > 0.6 && days > 300 && <Text x={X(Math.min(days, 1000) * 0.55) + 12} y={Y(days * 0.35)} a="start" size={14}>work done serving</Text>}
            <path d={`M0 ${base}H${w}`} stroke="var(--line-strong)" strokeWidth={1.5} />
            {(w < 440 ? [0, 500, 1000] : [0, 250, 500, 750, 1000]).map((d) => <Text key={d} x={X(d)} y={base + 20} size={13} a={d === 0 ? "start" : d === 1000 ? "end" : "middle"} c="var(--muted)">{d === 0 ? "launch" : `day ${d}`}</Text>)}
            {show && t > 0.98 && days <= 1000 && <g><circle cx={X(days).toFixed(1)} cy={top} r={8} fill={LOOK} stroke="var(--card)" strokeWidth={3} /><Text x={clamp(X(days), 40, w - 40)} y={top + 28} bold halo>{`Day ${days}`}</Text></g>}
            <g style={{ cursor: show ? undefined : "ew-resize" }} role="slider" tabIndex={show ? -1 : 0} aria-label="Your guess, in days" aria-valuemin={10} aria-valuemax={1000} aria-valuenow={guess} opacity={show ? 0.55 : 1}
              onKeyDown={(e) => { const s = { ArrowRight: 10, ArrowUp: 10, ArrowLeft: -10, ArrowDown: -10 }[e.key]; if (s && !show) { e.preventDefault(); e.stopPropagation(); setGuess(clamp(guess + s, 10, 1000)); } }}>
              <path d={`M${X(guess).toFixed(1)} ${base}V36`} stroke="var(--ink)" strokeWidth={2.5} strokeDasharray={show ? "4 4" : undefined} />
              <path d={guess > 700 ? `M${X(guess).toFixed(1)} 18h-108v28h108z` : `M${X(guess).toFixed(1)} 18h108v28h-108z`} fill="var(--ink)" />
              <Text x={X(guess) + (guess > 700 ? -54 : 54)} y={37} c="var(--card)" bold>{`Bet: day ${guess}`}</Text>
              {!show && <rect x={(X(guess) + (guess > 700 ? -112 : -20)).toFixed(1)} y={8} width={132} height={base - 8} fill="transparent" style={{ touchAction: "pan-y" }} onPointerDown={(e) => { held.current = true; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={move} onPointerUp={() => { held.current = false; }} onPointerCancel={() => { held.current = false; }} />}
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
      <p>
        You can watch both jobs happen. Below is the digit reader from the last chapter, wiped clean: all 910 of its numbers are random.
        It has 700 labelled digits to practise on. Train it, then stop and use it.
      </p>
      <WatchItLearn />
      <p>
        Two things changed on the screen, and both matter. While it trained, the <strong>weights moved</strong> after every small batch of
        examples. Once it stopped, the weights froze and your drawing took a single trip through them. How did it know which way to move
        910 numbers at once? Start with one.
      </p>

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
      <RollDownhill />
      <Picture>
        <p>
          A real network has billions of weights, so the valley has billions of directions instead of one. But the move is the same: find
          the slope for every weight, step every weight a little downhill, repeat. Training is a ball rolling down a landscape with a billion
          dimensions, one tiny step at a time.
        </p>
      </Picture>

      <h2>One training step, in full</h2>
      <p>
        For a real network, each step has four parts. Here is one, on the untrained digit reader and with its real numbers. The first is the same forward pass you met in the last chapter. The other three exist only in training.
      </p>
      <OneStep />
      <p>
        The <strong>backward pass</strong> is the clever part (its formal name is <em>backpropagation</em>). It starts from the error at the output and
          walks backwards, layer by layer, asking each weight &ldquo;how much of this was your fault?&rdquo;. (The tool for that is the chain rule from
          calculus.) One right-to-left sweep gives the gradient of every weight. To do it, it needs the <strong>activations</strong>, the outputs of every layer,
          which were saved during the forward pass.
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
      <MemoryRoom />
      <p>
        For a model with 70 billion parameters (people write 70B), that is 1,120 GB for training and 140 GB for inference. A <strong>GPU</strong>, the
          chip that runs most AI models, may have 80 GB of memory. So that 8× gap is why a 70B model needs a large cluster to train but can be
          served from two such GPUs. It even fits on one, if each weight is rounded to 1 byte, a trick called <strong>quantization</strong>.
      </p>

      <h2>Compute: once versus forever</h2>
      <p>
        Training a frontier model is one of the largest computations people run. Meta reports that Llama 3.1 405B was trained on about
        15.6 trillion tokens (a token is a word or a piece of a word) using roughly <Tex>{"3.8 \\times 10^{25}"}</Tex> FLOPs, on up to 16,000 H100 GPUs (the H100 is an NVIDIA datacenter GPU, and the example chip in much of this course). That matches the rule of thumb:
        <Tex>{"6 \\times 405\\text{B} \\times 15.6\\text{T} \\approx 3.8 \\times 10^{25}"}</Tex>.
      </p>
      <p>
        One generated token costs only <Tex>{"2 \\times 405\\text{B} \\approx 8 \\times 10^{11}"}</Tex> FLOPs, almost nothing by comparison. But
        tokens are generated for every user, every day, for as long as the model is in service.
      </p>
      <CatchUp />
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
          ["Memory per parameter", "About 16 bytes, plus saved activations", "2 bytes or less, plus some working memory per user"],
          ["Batches", "Huge and fixed: you choose them", "Whatever users send, whenever they send it"],
          ["What matters", "Total time to finish (throughput)", "Latency per request and cost per request"],
          ["How long", "Weeks to months, once", "Months to years, continuously"],
          ["Size of each number", "2 bytes, with 4-byte master weights; 1 byte emerging", "2 bytes, 1 byte, half a byte and lower"],
        ]}
      />

      <h3>Why the hardware can differ</h3>
      <ul>
        <li><strong>No backward pass</strong> means no stored activations and no gradients, so inference chips can carry less memory, or spend it on serving more users.</li>
        <li><strong>Frozen weights</strong> can be compressed ahead of time (rounded to 1 byte or half a byte), because nobody needs to nudge them anymore.</li>
        <li><strong>Small, unpredictable batches</strong> mean inference often cannot keep the arithmetic units busy. Memory bandwidth, not raw compute, is usually the limit. You will see exactly why in <em>The roofline model</em>, the last chapter of this part.</li>
        <li><strong>A waiting user</strong> makes latency a first-class goal, which training never has.</li>
      </ul>

      <Quiz
        q="A model has 10 billion parameters. Roughly how much memory do its weights need for inference at 2 bytes each, and for training with Adam?"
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
      <p>Next: <em>Anatomy of a request</em>, where we leave training behind and follow one real question from the moment you press Enter to the last word on your screen.</p>
    </>
  );
}
