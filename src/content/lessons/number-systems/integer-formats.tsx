"use client";
import { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Box, Arrow, Label, Tex, DataTable, palette,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars, Term,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * 1. Unsigned 4-bit integers on a number line.
 * ------------------------------------------------------------------------- */
function UnsignedLine() {
  const [v, setV] = useState(11);
  const X = (k: number) => 30 + k * 38.5;
  return (
    <div>
      <Svg w={640} h={130} label="The 16 unsigned 4-bit integers on a number line">
        <line x1={X(0) - 10} x2={X(15) + 10} y1={60} y2={60} stroke={palette.line} strokeWidth={2} />
        {Array.from({ length: 16 }, (_, k) => (
          <g key={k} onClick={() => setV(k)} style={{ cursor: "pointer" }}>
            <motion.circle cx={X(k)} cy={60} r={k === v ? 9 : 5} initial={false} animate={{ fill: k === v ? palette.clay : palette.ink }} />
            <Label x={X(k)} y={40} size={12} tone="ink" bold={k === v}>{k}</Label>
            <text x={X(k)} y={88} textAnchor="middle" fontSize={11} fontFamily="var(--font-code)" fill={k === v ? palette.clay : palette.muted}
              transform={`rotate(-50 ${X(k)} 88)`}>{k.toString(2).padStart(4, "0")}</text>
          </g>
        ))}
      </Svg>
      <p className="text-center font-sans text-sm text-soft">
        <span className="font-mono text-ink">{v.toString(2).padStart(4, "0")}</span> = {[8, 4, 2, 1].filter((p) => v & p).join(" + ") || "0"} = <strong className="text-ink">{v}</strong>
        <span className="text-muted"> · evenly spaced, one step apart, nothing below 0 or above 15</span>
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Two's complement wheel (4-bit).
 * ------------------------------------------------------------------------- */
const signed4 = (k: number) => (k >= 8 ? k - 16 : k);
function TwosWheel() {
  const [k, setK] = useState(5);
  const [mode, setMode] = useState<"unsigned" | "signed">("signed");
  const cx = 230, cy = 170, R = 130, r = 88;
  const ang = (i: number) => -Math.PI / 2 + (i / 16) * Math.PI * 2;
  const val = mode === "signed" ? signed4(k) : k;
  const btn = "min-h-9 cursor-pointer rounded-full bg-sunken px-4 py-1.5 font-sans text-[0.92rem] font-medium text-ink transition hover:bg-hover";
  return (
    <div>
      <Choice value={mode} onChange={setMode} options={[{ value: "unsigned", label: "read as unsigned" }, { value: "signed", label: "read as signed (two's complement)" }]} />
      <Svg w={640} h={345} label="A wheel of the 16 four-bit patterns, read as unsigned or signed numbers">
        {Array.from({ length: 16 }, (_, i) => {
          const a = ang(i), neg = mode === "signed" && i >= 8;
          const x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R;
          const xi = cx + Math.cos(a) * r, yi = cy + Math.sin(a) * r;
          const n = mode === "signed" ? signed4(i) : i;
          return (
            <g key={i} onClick={() => setK(i)} style={{ cursor: "pointer" }}>
              <motion.circle cx={x.toFixed(1)} cy={y.toFixed(1)} r={19} stroke={neg ? palette.clay : palette.blue} strokeWidth={1.6} initial={false}
                animate={{ fill: i === k ? (neg ? palette.clay : palette.blue) : palette.card, fillOpacity: i === k ? 0.45 : 1 }} />
              <text x={x.toFixed(1)} y={(y + 5).toFixed(1)} textAnchor="middle" fontSize={14} fontWeight={700} fill={palette.ink}>{n}</text>
              <text x={xi.toFixed(1)} y={(yi + 4).toFixed(1)} textAnchor="middle" fontSize={11} fontFamily="var(--font-code)" fill={palette.muted}>{i.toString(2).padStart(4, "0")}</text>
            </g>
          );
        })}
        {/* wrap marker */}
        {(() => {
          const a = mode === "signed" ? ang(7.5) : ang(15.5);
          return <line x1={(cx + Math.cos(a) * (r - 18)).toFixed(1)} y1={(cy + Math.sin(a) * (r - 18)).toFixed(1)} x2={(cx + Math.cos(a) * (R + 30)).toFixed(1)} y2={(cy + Math.sin(a) * (R + 30)).toFixed(1)} stroke={palette.ochre} strokeWidth={3} strokeDasharray="6 4" />;
        })()}
        <text x={cx} y={cy - 4} textAnchor="middle" fontSize={26} fontWeight={700} fill={palette.ink}>{val}</text>
        <text x={cx} y={cy + 20} textAnchor="middle" fontSize={13} fontFamily="var(--font-code)" fill={palette.muted}>{k.toString(2).padStart(4, "0")}</text>
        <Label x={420} y={60} anchor="start" size={12} tone="ochre" bold>— — the cliff</Label>
        <Label x={420} y={80} anchor="start" size={12}>{mode === "signed" ? "+1 from 7 lands on −8" : "+1 from 15 lands on 0"}</Label>
        <Label x={420} y={130} anchor="start" size={12} tone="blue" bold>blue: zero or positive</Label>
        {mode === "signed" && <Label x={420} y={150} anchor="start" size={12} tone="clay" bold>red: negative (first bit is 1)</Label>}
        <Label x={420} y={200} anchor="start" size={12}>Range: {mode === "signed" ? "−8 … +7" : "0 … 15"}</Label>
        <Label x={420} y={220} anchor="start" size={12}>Same 16 patterns,</Label>
        <Label x={420} y={238} anchor="start" size={12}>different meaning.</Label>
      </Svg>
      <div className="flex justify-center gap-2 font-sans">
        <button className={btn} onClick={() => setK((k + 15) % 16)}>− 1</button>
        <button className={btn} onClick={() => setK((k + 1) % 16)}>+ 1</button>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Overflow: wrap vs saturate in INT8.
 * ------------------------------------------------------------------------- */
function Overflow() {
  const [a, setA] = useState(100);
  const [b, setB] = useState(100);
  const sum = a + b;
  const wrap = ((sum + 128) % 256 + 256) % 256 - 128;
  const sat = Math.max(-128, Math.min(127, sum));
  const X = (v: number) => 320 + (v / 260) * 290;
  const marks: { v: number; name: string; tone: "ink" | "clay" | "sage" }[] = [
    { v: sum, name: "true answer", tone: "ink" }, { v: wrap, name: "wrap-around", tone: "clay" }, { v: sat, name: "saturate", tone: "sage" },
  ];
  return (
    <div>
      <Svg w={640} h={150} label="An INT8 sum shown against the representable range −128 to 127">
        <rect x={X(-128)} y={50} width={X(127) - X(-128)} height={26} rx={6} fill={palette.blue} fillOpacity={0.12} stroke={palette.blue} />
        <Label x={X(-128)} y={96} size={11}>−128</Label><Label x={X(127)} y={96} size={11}>127</Label><Label x={X(0)} y={96} size={11}>0</Label>
        <Label x={X(0)} y={42} size={11} tone="blue" bold>what INT8 can hold</Label>
        {marks.map((m, i) => (
          <motion.g key={m.name} initial={false} animate={{ x: X(m.v) }}>
            <line x1={0} x2={0} y1={44 + i * 2} y2={82} stroke={palette[m.tone]} strokeWidth={3} />
            <text x={0} y={116 + i * 15} textAnchor="middle" fontSize={11} fontWeight={600} fill={palette[m.tone]}>{m.name}: {m.v}</text>
          </motion.g>
        ))}
      </Svg>
      <div className="mt-2 space-y-2">
        <Slider label="a (INT8)" value={a} min={-128} max={127} onChange={setA} />
        <Slider label="b (INT8)" value={b} min={-128} max={127} onChange={setB} />
      </div>
      <Stats items={[["a + b, exactly", sum], ["INT8 result if it wraps", wrap], ["INT8 result if it saturates", sat]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Quantization, step by step (symmetric INT4).
 * ------------------------------------------------------------------------- */
const WTS = [-0.92, -0.41, -0.07, 0.18, 0.33, 0.6, 0.85, 1.31];
function QuantSteps() {
  const amax = Math.max(...WTS.map(Math.abs));
  const s = amax / 7;
  const q = WTS.map((w) => Math.max(-8, Math.min(7, Math.round(w / s))));
  const deq = q.map((v) => v * s);
  const XR = (v: number) => 320 + (v / 1.45) * 290; // real axis
  const XQ = (k: number) => 320 + (k / 8) * 280; // integer axis
  const steps = [
    { title: "Start with real weights", text: <>Eight weights from a trained layer, anywhere between about −1 and +1.3. We want to store each in just 4 bits (16 levels).</> },
    { title: "Find the biggest magnitude", text: <>The largest |w| is <strong>{amax}</strong>. We decide that this value will map to the top integer, 7.</> },
    { title: "Compute the scale", text: <>Scale <Tex>{`s = ${amax} / 7 \\approx ${s.toFixed(3)}`}</Tex>. Each integer step now stands for {s.toFixed(3)} in real units: the integer grid is laid over the real axis.</> },
    { title: "Divide and round", text: <>Each weight is divided by <Tex>{"s"}</Tex> and snapped to the nearest integer. Only these small integers are stored: {q.join(", ")}.</> },
    { title: "Dequantize and compare", text: <>To use them, multiply back by <Tex>{"s"}</Tex>. The red ticks show the error: never more than half a step (<Tex>{`s/2 \\approx ${(s / 2).toFixed(3)}`}</Tex>).</> },
  ];
  return (
    <Stepper steps={steps} render={(st) => (
      <Svg w={640} h={240} label="Real weights mapped to a 4-bit integer grid by a scale factor">
        <Label x={10} y={54} anchor="start" size={12} tone="ink" bold>real</Label>
        <line x1={XR(-1.45)} x2={XR(1.45)} y1={60} y2={60} stroke={palette.line} strokeWidth={2} />
        {[-1, 0, 1].map((v) => <Label key={v} x={XR(v)} y={40} size={11}>{v}</Label>)}
        {WTS.map((w, i) => (
          <motion.circle key={i} cx={XR(w).toFixed(1)} cy={60} r={6} fill={palette.blue} initial={false} animate={{ opacity: st === 1 && Math.abs(w) !== amax ? 0.3 : 1 }} />
        ))}
        {st >= 1 && <motion.circle initial={{ r: 0 }} animate={{ r: 12 }} cx={XR(amax).toFixed(1)} cy={60} fill="none" stroke={palette.ochre} strokeWidth={2.5} />}
        {st >= 2 && Array.from({ length: 16 }, (_, k) => k - 8).map((k) => (
          <motion.line key={k} initial={{ opacity: 0 }} animate={{ opacity: 0.6 }} transition={{ delay: (k + 8) * 0.02 }}
            x1={XR(k * s).toFixed(1)} x2={XR(k * s).toFixed(1)} y1={50} y2={70} stroke={palette.sage} strokeWidth={1.5} />
        ))}
        <Label x={10} y={164} anchor="start" size={12} tone="ink" bold>INT4</Label>
        <line x1={XQ(-8.5)} x2={XQ(7.5)} y1={170} y2={170} stroke={palette.line} strokeWidth={2} />
        {Array.from({ length: 16 }, (_, k) => k - 8).map((k) => (
          <g key={k}>
            <line x1={XQ(k)} x2={XQ(k)} y1={164} y2={176} stroke={palette.sage} strokeWidth={1.5} />
            <Label x={XQ(k)} y={194} size={11}>{k}</Label>
          </g>
        ))}
        {st >= 2 && Array.from({ length: 16 }, (_, k) => k - 8).filter((k) => k % 2 === 0 || k === 7).map((k) => (
          <motion.line key={`m${k}`} initial={{ opacity: 0 }} animate={{ opacity: 0.25 }} x1={XR(k * s).toFixed(1)} y1={72} x2={XQ(k)} y2={162} stroke={palette.sage} strokeDasharray="3 4" />
        ))}
        {st >= 3 && WTS.map((w, i) => (
          <motion.g key={`p${i}`} initial={{ x: 0, y: 0, opacity: 0 }} animate={{ opacity: 1, x: XQ(q[i]) - XR(w), y: 110 }} transition={{ duration: 0.8, delay: i * 0.08 }}>
            <circle cx={XR(w).toFixed(1)} cy={60} r={6} fill={palette.plum} />
          </motion.g>
        ))}
        {st >= 4 && WTS.map((w, i) => (
          <g key={`e${i}`}>
            <motion.circle initial={{ opacity: 0 }} animate={{ opacity: 1 }} cx={XR(deq[i]).toFixed(1)} cy={60} r={4} fill={palette.clay} />
            <line x1={XR(w).toFixed(1)} x2={XR(deq[i]).toFixed(1)} y1={76} y2={76} stroke={palette.clay} strokeWidth={4} />
          </g>
        ))}
        {st >= 2 && <Label x={630} y={110} anchor="end" size={12} tone="sage" bold>grid spacing s = {s.toFixed(3)}</Label>}
        {st >= 4 && <Label x={630} y={128} anchor="end" size={12} tone="clay" bold>red: rounding error</Label>}
        <Label x={320} y={228} size={11}>stored integers: {st >= 3 ? q.join("  ") : "…"}</Label>
      </Svg>
    )} />
  );
}

const N = 48;
/** Deterministic, roughly bell-shaped data with a positive mean. */
function makeData(outlier: boolean) {
  let seed = 7;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
  return Array.from({ length: N }, (_, i) => {
    if (outlier && i === 20) return 11;
    return 0.5 + (rnd() + rnd() + rnd() + rnd() - 2) * 1.5;
  });
}

function quantGroup(x: number[], bits: number, sym: boolean) {
  if (sym) {
    const qmax = 2 ** (bits - 1) - 1;
    const amax = Math.max(...x.map(Math.abs));
    const s = amax === 0 ? 1 : amax / qmax;
    return { s, deq: x.map((v) => Math.min(qmax, Math.max(-qmax - 1, Math.round(v / s))) * s) };
  }
  const qmax = 2 ** bits - 1;
  const lo = Math.min(0, ...x), hi = Math.max(0, ...x);
  const s = hi === lo ? 1 : (hi - lo) / qmax;
  const z = Math.round(-lo / s);
  return { s, deq: x.map((v) => (Math.min(qmax, Math.max(0, Math.round(v / s) + z)) - z) * s) };
}

function Quantizer() {
  const [bits, setBits] = useState(4);
  const [sym, setSym] = useState(true);
  const [outlier, setOutlier] = useState(false);
  const [group, setGroup] = useState(N);
  const data = useMemo(() => makeData(outlier), [outlier]);
  const { deq, scales } = useMemo(() => {
    const out: number[] = [], sc: number[] = [];
    for (let g = 0; g < N; g += group) {
      const r = quantGroup(data.slice(g, g + group), bits, sym);
      out.push(...r.deq); sc.push(r.s);
    }
    return { deq: out, scales: sc };
  }, [data, bits, sym, group]);
  const mse = data.reduce((a, v, i) => a + (v - deq[i]) ** 2, 0) / N;
  const power = data.reduce((a, v) => a + v * v, 0) / N;
  const sqnr = 10 * Math.log10(power / Math.max(mse, 1e-12));

  const W = 620, H = 230, T = 14, Bm = 22;
  const lo = Math.min(-2.5, ...data) - 0.3, hi = Math.max(3, ...data) + 0.3;
  const Y = (v: number) => T + ((hi - v) / (hi - lo)) * (H - T - Bm);
  const slot = (W - 20) / N;
  const btn = (on: boolean) => `rounded-full border px-3 py-1 text-sm transition ${on ? "border-clay bg-clay/10 text-ink" : "border-line2 text-soft hover:bg-hover"}`;
  return (
    <div>
      <Svg w={W} h={H} label="Original values as dots and their quantized reconstructions as bars">
        <line x1={10} x2={W - 10} y1={Y(0)} y2={Y(0)} stroke={palette.line} />
        {Array.from({ length: Math.ceil(N / group) }, (_, g) => g > 0 && (
          <line key={g} x1={10 + g * group * slot} x2={10 + g * group * slot} y1={T} y2={H - Bm} stroke={palette.line} strokeDasharray="3 4" strokeOpacity={0.6} />
        ))}
        {data.map((v, i) => (
          <g key={i}>
            <rect x={10 + i * slot + slot * 0.2} width={slot * 0.6} y={Math.min(Y(0), Y(deq[i]))} height={Math.abs(Y(deq[i]) - Y(0))} fill={palette.sage} fillOpacity={0.55} />
            <circle cx={10 + i * slot + slot / 2} cy={Y(v)} r={2.6} fill={palette.ink} />
          </g>
        ))}
        <Label x={14} y={H - 6} anchor="start" size={11}>● original value   ▮ value after quantize → dequantize</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Bits" value={bits} min={2} max={8} onChange={setBits} format={(v) => `INT${v}`} />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-soft">
        <button className={btn(sym)} onClick={() => setSym(true)}>Symmetric</button>
        <button className={btn(!sym)} onClick={() => setSym(false)}>Asymmetric (zero-point)</button>
        <span className="mx-1 text-muted">|</span>
        <button className={btn(outlier)} onClick={() => setOutlier(!outlier)}>{outlier ? "Outlier on" : "Add outlier"}</button>
        <span className="mx-1 text-muted">|</span>
        {[N, 16, 8].map((g) => <button key={g} className={btn(group === g)} onClick={() => setGroup(g)}>{g === N ? "per-tensor" : `groups of ${g}`}</button>)}
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3 text-center">
        {[["Step size s", scales.length === 1 ? scales[0].toFixed(3) : `${Math.min(...scales).toFixed(3)}–${Math.max(...scales).toFixed(3)}`], ["SQNR", `${sqnr.toFixed(1)} dB`], ["Bits/value incl. FP16 scales", (bits + (16 * scales.length) / N).toFixed(2)]].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">{k}</div><div className="font-mono text-sm text-ink">{v}</div></div>
        ))}
      </div>
    </div>
  );
}

function Int8Pipeline() {
  return (
    <Svg w={620} h={190} label="INT8 matrix multiply: quantize inputs, integer multiply, 32-bit accumulate, rescale">
      <Box x={10} y={20} w={100} h={46} label="x" sub="FP16 activations" tone="blue" />
      <Box x={10} y={110} w={100} h={46} label="W" sub="INT8 weights" tone="sage" />
      <Box x={150} y={20} w={100} h={46} label="quantize" sub="q = round(x/s)" tone="blue" fill />
      <Box x={290} y={65} w={110} h={56} label="INT8 × INT8" sub="integer MACs" tone="clay" fill />
      <Box x={440} y={65} w={80} h={56} label="INT32" sub="accumulator" tone="ochre" fill />
      <Box x={535} y={65} w={75} h={56} label="× sₓ·s_w" sub="→ FP16" tone="plum" fill />
      <Arrow x1={110} y1={43} x2={150} y2={43} />
      <Arrow x1={250} y1={43} x2={290} y2={85} />
      <Arrow x1={110} y1={133} x2={290} y2={103} />
      <Arrow x1={400} y1={93} x2={440} y2={93} />
      <Arrow x1={520} y1={93} x2={535} y2={93} />
      <Label x={345} y={150} size={12}>products need up to 16 bits, sums of thousands need 32</Label>
      <Label x={345} y={170} size={12}>so accumulation is INT32 and only the final result is rescaled</Label>
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        In the last chapter we saw that <Tex>{"N"}</Tex> bits give <Tex>{"2^N"}</Tex> patterns. Now we decide what those patterns
        <em> mean</em>. The simplest answer is whole numbers, <strong>integers</strong>. Integers are the cheapest numbers for hardware to
        work with, and with one clever trick, a <em>scale</em>, they can stand in for the real-valued weights of a neural network. That
        trick is called <strong>quantization</strong>, and it is one of the biggest levers in AI inference.
      </p>

      <h2>Unsigned integers: just counting</h2>
      <p>
        The first rule to try is the binary counting from the last chapter: pattern <code>0000</code> is 0, <code>0001</code> is 1, and so on up to
        <code> 1111</code> = 15. These are <strong>unsigned</strong> integers, because they have no minus sign. With <Tex>{"N"}</Tex> bits they cover
        <Tex>{"0 \\ldots 2^N - 1"}</Tex>.
      </p>
      <Figure title="Sixteen evenly spaced values" caption="All 16 values of a 4-bit unsigned integer. Click a dot to see its bits. Notice the values are perfectly evenly spaced.">
        <UnsignedLine />
      </Figure>
      <p>
        Two properties of integers will matter all through this lesson. They are <strong>evenly spaced</strong> (the gap between neighbours is always 1),
        and they have a <strong>hard edge</strong>: there is no pattern for 16, or for −1.
      </p>

      <h2>Negative numbers: two&apos;s complement</h2>
      <p>
        Weights are often negative, so we need signed integers. Almost every computer uses a scheme called <strong>two&apos;s complement</strong>.
        It looks odd at first, but the picture is simple: take the 16 patterns, arrange them in a circle like a clock, and call the top half of
        the circle negative. Patterns that start with 1 are now −8 to −1; patterns that start with 0 are 0 to 7.
      </p>
      <Figure title="The same bits read two ways" caption="The same 16 patterns, read two ways. Press +1 repeatedly and watch what happens when you cross the dashed cliff.">
        <TwosWheel />
      </Figure>
      <Analogy>
        <p>
          It is a clock face. Going forward from 11 o&apos;clock by two hours lands on 1 o&apos;clock, not 13. Two&apos;s complement is a clock with
          16 hours where we decided to <em>label</em> the second half −8, −7, … −1. The big win: the circuit that adds unsigned numbers adds
          signed numbers correctly too, with no extra logic. Moving one step back from 0 lands on <code>1111</code>, which is exactly −1.
        </p>
      </Analogy>
      <p>
        So an <Tex>{"N"}</Tex>-bit signed integer covers <Tex>{"-2^{N-1} \\ldots 2^{N-1}-1"}</Tex>. There is one more negative number than positive,
        because zero takes one of the &ldquo;positive&rdquo; slots.
      </p>
      <DataTable
        head={["Format", "Bits", "Range (signed)", "Range (unsigned)"]}
        rows={[
          ["INT4", "4", "−8 … 7", "0 … 15"],
          ["INT8", "8", "−128 … 127", "0 … 255"],
          ["INT16", "16", "−32,768 … 32,767", "0 … 65,535"],
          ["INT32", "32", "about ±2.1 billion", "0 … about 4.3 billion"],
        ]}
      />

      <h2>Falling off the edge: overflow</h2>
      <p>
        What if the answer doesn&apos;t fit? In INT8, 100 + 100 = 200, but the largest INT8 value is 127. The hardware has two choices.
        It can <strong>wrap around</strong>, following the clock past the cliff (200 becomes −56, a disaster for a neural network), or it can
        <strong> saturate</strong>, clamping the result to the nearest value it can hold (127, wrong but close).
      </p>
      <Figure title="Wrap around or stop at the edge" caption="Drag the inputs past the edge of the blue range and compare the two strategies.">
        <Overflow />
      </Figure>
      <Callout kind="warn" title="Why AI hardware accumulates in 32 bits">
        One neuron multiplies its weights and inputs pair by pair and adds up the results. That is called a <strong>dot product</strong>, and in a large model it adds up thousands of products. Each INT8 × INT8 product can be as large as 16,384 and needs
        16 bits on its own, and a sum of thousands needs more. So chips multiply in INT8 but keep the running total in a 32-bit <strong>accumulator</strong>.
        Overflow is avoided by giving the sum enough room, not by hoping.
      </Callout>

      <h2>Integers for real numbers: a scale</h2>
      <p>
        Here is the problem. Trained weights are not whole numbers; they look like 0.0213, −0.47, 1.31. Integers are evenly spaced, one apart.
        The fix is to <em>stretch</em> the integer grid: pick a <strong>scale</strong> <Tex>{"s"}</Tex> and agree that integer <Tex>{"q"}</Tex> means
        the real number <Tex>{"s \\times q"}</Tex>. If <Tex>{"s = 0.01"}</Tex>, then 47 means 0.47 and −3 means −0.03.
      </p>
      <Figure title="Eight weights become 4-bit numbers" caption="Step through symmetric INT4 quantization of eight weights: choose the scale, snap to the grid, then measure the error.">
        <QuantSteps />
      </Figure>
      <p>Written as formulas, storing (quantizing) and reading back (dequantizing) are:</p>
      <Tex block>{"q = \\operatorname{clamp}\\Bigl(\\operatorname{round}\\bigl(\\tfrac{x}{s}\\bigr) + z\\Bigr), \\qquad \\hat x = s\\,(q - z)"}</Tex>
      <ul>
        <li><strong>Symmetric</strong> quantization uses <Tex>{"z = 0"}</Tex> and <Tex>{"s = \\max|x| / (2^{N-1}-1)"}</Tex>. The grid is centred on zero. Simple and fast.</li>
        <li><strong>Asymmetric</strong> quantization adds a <strong>zero-point</strong> <Tex>{"z"}</Tex>, an integer offset, so the grid can cover a lopsided range such as
          0 to 6 (common after ReLU, which never outputs negatives). It uses every level but costs a little extra arithmetic.
          By hand, for INT4: 0 to 6 must cover 15 steps, so <Tex>{"s = 6/15 = 0.4"}</Tex>. We want 0 to land on the lowest integer, −8, so <Tex>{"z = -8"}</Tex>.
          Then 6 becomes 6 ÷ 0.4 − 8 = 7, the highest integer. Nothing is wasted.</li>
      </ul>
      <Picture>
        <p>
          Picture a ruler with only 16 (INT4) or 256 (INT8) tick marks, and you get to choose how long the ruler is. Every real value is
          snapped to its nearest tick. A short ruler gives fine ticks but cannot reach big values; a long ruler reaches everything but its ticks are coarse.
          The scale <Tex>{"s"}</Tex> is the tick spacing.
        </p>
      </Picture>

      <h2>Rounding error, outliers and groups</h2>
      <p>
        Snapping to the nearest tick means every value moves by at most half a tick, <Tex>{"s/2"}</Tex>. Fewer bits means fewer ticks over the same
        range, so bigger ticks and bigger error. Each bit you remove doubles <Tex>{"s"}</Tex>.
      </p>
      <p>
        The real enemy is the <strong>outlier</strong>. One weight of 11 among values near 0 forces the ruler to stretch to 11, and every ordinary weight
        now shares a handful of coarse ticks. The standard defence is to split the values into small <strong>groups</strong> (say 32 to 128 values)
        and give each group its own scale, so an outlier only damages its own neighbours. The price is storing an extra scale per group.
      </p>
      <Figure title="Smaller groups hide an outlier better" caption="48 values, quantized and read back. Lower the bits, add the outlier, then shrink the groups. SQNR is signal-to-noise: higher is better, each +6 dB is about one more bit of accuracy.">
        <Quantizer />
      </Figure>
      <Callout>
        Quantization error depends on two things: how many levels you have (bits) and how wide a range they must cover (set by the largest value in each group).
        Outliers inflate the range; small groups contain the damage.
      </Callout>

      <h2>Doing arithmetic on quantized numbers</h2>
      <p>
        The beauty of a shared scale is that it factors out of a dot product. If <Tex>{"\\hat x_i = s_x q_{x,i}"}</Tex> and <Tex>{"\\hat w_i = s_w q_{w,i}"}</Tex>, then
      </p>
      <Tex block>{"\\sum_i \\hat x_i \\, \\hat w_i \\;=\\; s_x\\, s_w \\sum_i q_{x,i}\\, q_{w,i}"}</Tex>
      <p>
        All the thousands of multiply-adds happen on small integers, and the real-number scale is applied <em>once</em> at the end. That is exactly how
        INT8 matrix multiplication runs on a GPU, or on the small AI chip in a phone:
      </p>
      <Figure title="Integers inside, one float at the end" caption="The expensive inner loop is entirely integer; floating point appears once per output.">
        <Int8Pipeline />
      </Figure>

      <h2>What integers buy you, and where they struggle</h2>
      <p>
        The 16-bit formats in this chart, FP16 and BF16, are what most model weights are stored in today. They are the next chapter&apos;s subject. Here, only their size matters.</p>
      <Figure title="Four bits make 70B much lighter" caption="Bytes to store the weights of a 70-billion-parameter model (group scales add a few percent to INT4).">
        <Bars format={(v) => `${v} GB`} items={[
          { label: "FP16 / BF16 (16 bits)", value: 140, tone: "blue" },
          { label: "INT8 (8 bits)", value: 70, tone: "sage" },
          { label: "INT4 (4 bits)", value: 35, tone: "clay" },
        ]} />
      </Figure>
      <ul>
        <li><strong>Less memory and bandwidth.</strong> Generating each token reads every weight, so 4-bit weights move a quarter of the bytes of 16-bit ones.
          <Term tip="Only the weights are stored as integers; activations stay in FP16/BF16 and the weights are expanded just before the math.">Weight-only quantization</Term> (for example INT4 weights with 16-bit activations) captures this.</li>
        <li><strong>Faster math.</strong> Datacenter GPUs such as the H100 run INT8 matrix math at about twice their FP16 rate, but only when <em>both</em> inputs are INT8.</li>
        <li><strong>Cheaper silicon.</strong> Integer multipliers are much smaller and use less energy than floating-point ones of the same width. The last chapter of this lesson shows why.</li>
      </ul>
      <Callout kind="warn" title="Where integers struggle">
        In large language models, the <em>activations</em> (values flowing between layers) contain a few channels with values far larger than the rest.
        A single INT8 scale for them wastes almost all the levels on the outliers. Per-channel scales, moving the outliers into the weights, and keeping
        sensitive layers in higher precision all exist for this reason. You will meet them in Part D, in the lesson on quantization.
      </Callout>

      <Quiz
        q="In 4-bit two's complement, what is the pattern 1111?"
        choices={["15", "−1", "−7", "−8"]}
        answer={1}
        explain="Patterns starting with 1 are negative. One step back from 0000 (zero) on the wheel is 1111, so it is −1. (1000 is −8.)"
      />
      <Quiz
        q="Symmetric INT8 quantization of a group whose largest magnitude is 2.54. What is the scale?"
        choices={["2.54 / 255 ≈ 0.01", "2.54 / 127 = 0.02", "2.54 / 8 ≈ 0.32", "127 / 2.54 = 50"]}
        answer={1}
        explain="The largest magnitude maps to the top integer, 127, so s = 2.54 / 127 = 0.02. Every integer step is worth 0.02."
      />
      <Quiz
        q="A group of weights gains one huge outlier. What happens to the other weights in that group?"
        choices={["Nothing; each weight is rounded on its own", "Their error grows, because the scale (tick spacing) grows", "They overflow", "They become exactly zero"]}
        answer={1}
        explain="The scale is set by the largest magnitude. A bigger scale means coarser ticks, so every ordinary weight is rounded more roughly (many may round to 0)."
      />

      <Recap items={[
        <><strong>Unsigned</strong> N-bit integers cover 0 … 2ᴺ−1; <strong>signed</strong> (two&apos;s complement) cover −2ᴺ⁻¹ … 2ᴺ⁻¹−1. INT8 is −128 … 127, INT4 is −8 … 7.</>,
        <>Integers are evenly spaced with a hard edge. Results that do not fit <strong>overflow</strong>, so sums are kept in 32-bit accumulators.</>,
        <><strong>Quantization</strong> stores a real value as a small integer times a scale: <Tex>{"x \\approx s\\,(q - z)"}</Tex>.</>,
        <>Rounding error is at most half a step; outliers stretch the step for everyone, so scales are kept per small group.</>,
        <>Integer weights cut memory and bandwidth (INT4 = ¼ of FP16), and integer math is faster and cheaper in silicon.</>,
      ]} />
      <p>Next: <em>Floating point: FP32, FP16, BF16, FP8</em>, because integers have one fixed spacing, and we also need numbers that stay precise whether they are tiny or huge.</p>
    </>
  );
}
