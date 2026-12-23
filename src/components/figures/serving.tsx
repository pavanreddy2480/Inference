"use client";
/** Small drawings for cheaper models and for serving many people. */
import { useState } from "react";
import { Arrow, Bars, Box, Choice, Label, palette, Slider, Stats, Stepper, Svg, type Tone, usePlay } from "@/components/kit";
import { motion } from "motion/react";

const seq = (n: number) => Array.from({ length: n }, (_, i) => i);
const soft = (t: Tone, on = true, strong = 0.6) => ({ fill: on ? palette[t] : palette.sunken, fillOpacity: on ? strong : 1 });
const yes = (v: boolean, a: string, b: string) => [{ value: "false", label: a }, { value: "true", label: b }] as { value: string; label: string }[];

export function RereadChunks() {
  const [n, setN] = useState(6);
  const c = Math.min(26, 230 / n), again = (n * (n - 1)) / 2;
  return (
    <>
      <Svg w={600} h={250} label={`With ${n} chunks, earlier chunks are read again ${again} times`}>
        {seq(n).flatMap((r) => seq(r + 1).map((k) => <rect key={`${r}-${k}`} x={40 + k * c} y={10 + r * c} width={c - 2} height={c - 2} rx={3} {...soft(k === r ? "blue" : "ochre", true, k === r ? 0.75 : 0.45)} />))}
        <rect x={330} y={60} width={14} height={14} rx={3} {...soft("blue", true, 0.75)} /><Label x={352} y={72} anchor="start" size={13} tone="ink">new chunk, computed now</Label>
        <rect x={330} y={86} width={14} height={14} rx={3} {...soft("ochre", true, 0.45)} /><Label x={352} y={98} anchor="start" size={13} tone="ink">earlier chunk, its cache read again</Label>
        <Label x={330} y={134} anchor="start" size={12}>Each row is one step of the engine.</Label>
      </Svg>
      <Slider label="Chunks in the prompt" value={n} min={1} max={17} onChange={setN} />
      <Stats items={[["Times the first chunk is read again", n - 1], ["Chunk reads added in total", again]]} />
    </>
  );
}

export function MixedPass() {
  const P: [string, number, string, Tone][] = [["A", 1, "next word", "blue"], ["C", 1, "next word", "sage"], ["D", 1, "next word", "plum"], ["E", 600, "whole prompt", "clay"]];
  return (
    <Svg w={660} h={214} label="One forward pass holds one token each from A, C and D, and all 600 prompt tokens of E">
      <rect x={6} y={6} width={648} height={170} rx={10} fill={palette.sunken} />
      {P.map(([n, k, t, c], i) => <g key={n}><Label x={24} y={36 + i * 40} anchor="start" size={14} tone="ink" bold>{n}</Label>
        {k === 1 ? <rect x={50} y={20 + i * 40} width={9} height={24} rx={2} {...soft(c, true, 0.85)} /> : seq(44).map((j) => <rect key={j} x={50 + j * 9.7} y={20 + i * 40} width={8} height={24} rx={2} {...soft(c, true, 0.7)} />)}
        <Label x={k === 1 ? 70 : 486} y={37 + i * 40} anchor="start" size={12} tone="ink">{k} token{k > 1 ? "s" : ""}, {t}</Label></g>)}
      <Label x={330} y={202} size={13} tone="ink" bold>One forward pass: 603 tokens from four conversations</Label>
      <Label x={640} y={26} anchor="end" size={11}>E is drawn shorter than it is</Label>
    </Svg>
  );
}

export function DoorPolicy() {
  const [cap, setCap] = useState("false");
  const on = cap === "true", n = 40;
  return (
    <>
      <Choice value={cap} onChange={setCap} options={yes(on, "Let everyone in", "Close the line at 10")} />
      <Svg w={660} h={170} label={on ? "Ten wait, the rest are sent elsewhere at once" : "Forty wait and nearly all are late"}>
        <Box x={10} y={36} w={90} h={76} label="Server" sub="98% busy" tone="clay" fill />
        {seq(n).map((i) => { const out = on && i >= 10, late = !on && i >= 10; return <motion.circle key={i} initial={false} animate={{ cx: out ? 500 + ((i - 10) % 6) * 24 : 130 + (i % 14) * 24, cy: out ? 28 + Math.floor((i - 10) / 6) * 24 : 50 + Math.floor(i / 14) * 24 }} r={8} fill={out ? palette.muted : late ? palette.clay : palette.sage} fillOpacity={out ? 0.35 : 0.75} transition={{ duration: 0.5 }} />; })}
        <Label x={130} y={140} anchor="start" size={12} tone="ink">green: answered in time</Label><Label x={300} y={140} anchor="start" size={12} tone="ink">red: answered too late</Label>
        {on && <Label x={560} y={160} size={12} tone="ink">told at once: try another server (429)</Label>}
      </Svg>
      <Stats items={[["In time", 10], ["Too late", on ? 0 : 30], ["Sent elsewhere quickly", on ? 30 : 0]]} />
    </>
  );
}

export function DoesItMatter() {
  const R: [string, string, Tone][] = [["Chatting with a user", "No. Both answers are good.", "sage"], ["A test that compares text", "Change the test, not the engine.", "ochre"], ["Hunting a bug", "Yes. Turn exact repeats on.", "clay"], ["Reinforcement learning", "Yes. Small mismatches add up.", "clay"]];
  return <div className="grid gap-2 sm:grid-cols-2">{R.map(([a, b, t]) => <div key={a} className="rounded-xl p-4" style={{ background: `color-mix(in srgb, ${palette[t]} 16%, transparent)` }}><div className="font-semibold text-ink">{a}</div><div className="mt-1 text-[0.95rem] text-soft">{b}</div></div>)}</div>;
}

export function MemoryOverTime() {
  const X = (t: number) => 60 + t * 250;
  return (
    <Svg w={680} h={216} label="A language model's memory grows during a request, a diffusion model's stays flat">
      {([["Language model", 0], ["Image model", 330]] as const).map(([n, o], k) => <g key={n} transform={`translate(${o} 0)`}>
        <Label x={X(0.5)} y={20} size={14} tone="ink" bold>{n}</Label>
        <rect x={X(0)} y={120} width={250} height={60} {...soft("teal", true, 0.4)} /><Label x={X(0.5)} y={154} size={12} tone="ink">weights</Label>
        {k === 0 ? <><path d={`M${X(0)},120 L${X(0)},108 L${X(1)},48 L${X(1)},120 Z`} {...soft("plum", true, 0.55)} /><Label x={X(0.72)} y={104} size={12} tone="ink">KV cache</Label></> : seq(8).map((i) => <g key={i}><rect x={X(i / 8) + 1} y={96} width={29} height={23} rx={2} {...soft("clay", true, 0.6)} /></g>)}
        {k === 1 && <Label x={X(0.5)} y={86} size={12} tone="ink">the same work in every step</Label>}
        <line x1={X(0)} x2={X(1)} y1={180} y2={180} stroke={palette.line} /><Label x={X(0.5)} y={200} size={12}>{k ? "a known number of steps" : "nobody knows how long the answer will be"}</Label>
      </g>)}
    </Svg>
  );
}

export function GreenDashboard() {
  const [q, setQ] = useState("false");
  const on = q === "true", C: [string, string, boolean][] = [["Speed", on ? "52 tok/s" : "31 tok/s", true], ["Errors", "0%", true], ["Memory", on ? "9 GB" : "16 GB", true], ["Right answers", on ? "not measured" : "not measured", false]];
  return (
    <>
      <Choice value={q} onChange={setQ} options={yes(on, "Original model", "Badly quantized model")} />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{C.map(([a, b, ok]) => <div key={a} className="rounded-xl p-3" style={{ background: `color-mix(in srgb, ${ok ? palette.sage : palette.ochre} 18%, transparent)` }}><div className="text-[0.85rem] text-soft">{a}</div><div className="font-semibold text-ink">{b}</div></div>)}</div>
      <div className="mt-3 rounded-xl bg-sunken p-4 text-[1rem] text-ink"><div className="mb-1 text-[0.85rem] text-soft">When did the first person walk on the Moon?</div>Neil Armstrong stepped onto the Moon on <span className="rounded px-1" style={{ background: `color-mix(in srgb, ${on ? palette.clay : palette.sage} 30%, transparent)` }}>{on ? "20 July 1971" : "20 July 1969"}</span>.</div>
    </>
  );
}

export function SwapTheOrder() {
  const [s, setS] = useState<"one" | "both">("one");
  const rows = s === "one" ? [["Old", "New", 58]] as const : [["Old", "New", 58], ["New", "Old", 42]] as const;
  return (
    <>
      <Choice value={s} onChange={setS} options={[{ value: "one", label: "Old always first" }, { value: "both", label: "Both orders" }]} />
      <Svg w={600} h={150} label="A judge that favours the first reply looks fair only when both orders are shown">
        {rows.map(([a, b, w], i) => <g key={i}><Label x={10} y={36 + i * 50} anchor="start" size={13} tone="ink">shown first: {a}</Label><rect x={150} y={16 + i * 50} width={w * 4.2} height={32} rx={3} {...soft(a === "Old" ? "blue" : "clay", true, 0.6)} /><rect x={152 + w * 4.2} y={16 + i * 50} width={(100 - w) * 4.2} height={32} rx={3} {...soft(b === "Old" ? "blue" : "clay", true, 0.6)} />
          <Label x={160} y={37 + i * 50} anchor="start" size={12} tone="ink">{a} wins {a === "Old" ? w : 58}%</Label><Label x={562} y={37 + i * 50} anchor="end" size={12} tone="ink">{b} wins {a === "Old" ? 100 - w : 42}%</Label></g>)}
        <Label x={10} y={136} anchor="start" size={12}>{s === "one" ? "The old model seems better. But was it only the order?" : "Together each model wins half. The order caused the difference."}</Label>
      </Svg>
    </>
  );
}

export function PoolRunsOut() {
  const S: [number, number, number, number][] = [[7, 6, 5, 0], [9, 8, 7, 0], [9, 8, 0, 7], [11, 10, 0, 7]], T: Tone[] = ["blue", "sage", "plum"];
  return <Stepper steps={[{ title: "Everyone fits", text: "Three requests share 24 blocks. Six are free." }, { title: "The pool is full", text: "All three kept writing. The next token has nowhere to go." }, { title: "One is paused", text: "The scheduler frees every block of request C at once. Half a cache would be useless." }, { title: "The others go on", text: "C waits in CPU memory, or is computed again later, and then continues." }]} render={(s) => {
    const own = [...seq(S[s][0]).map(() => 0), ...seq(S[s][1]).map(() => 1), ...seq(S[s][2]).map(() => 2)];
    return (
      <Svg w={620} h={170} label="A pool of 24 cache blocks shared by three requests">
        <Label x={10} y={18} anchor="start" size={13} tone="ink" bold>GPU memory: 24 blocks</Label>
        {seq(24).map((i) => <g key={i}><rect x={10 + (i % 8) * 46} y={28 + Math.floor(i / 8) * 44} width={42} height={40} rx={5} {...soft(T[own[i] ?? 0], own[i] !== undefined, 0.55)} style={{ transition: "fill .4s" }} />{own[i] !== undefined && <Label x={31 + (i % 8) * 46} y={53 + Math.floor(i / 8) * 44} size={13} tone="ink" bold>{"ABC"[own[i]]}</Label>}</g>)}
        <Label x={420} y={18} anchor="start" size={13} tone="ink" bold>CPU memory</Label><rect x={420} y={28} width={190} height={128} rx={8} fill={palette.sunken} />
        {seq(S[s][3]).map((i) => <g key={i}><rect x={430 + (i % 4) * 44} y={38 + Math.floor(i / 4) * 44} width={40} height={38} rx={5} {...soft("plum", true, 0.35)} /><Label x={450 + (i % 4) * 44} y={62 + Math.floor(i / 4) * 44} size={13} tone="ink">C</Label></g>)}
      </Svg>
    );
  }} />;
}

export function WhichCopy() {
  const [a, setA] = useState("false");
  const on = a === "true", home = 6, sent = on ? [6, 6, 6, 6] : [2, 8, 6, 4];
  return (
    <>
      <Choice value={a} onChange={setA} options={yes(on, "Send at random", "Send to the copy that remembers")} />
      <Svg w={660} h={200} label={on ? "All four messages reach the copy with the cache" : "Only one of four messages reaches the copy with the cache"}>
        {seq(4).map((i) => <g key={i}><rect x={210 + i * 62} y={8} width={54} height={30} rx={8} {...soft(sent[i] === home ? "sage" : "clay", true, 0.5)} /><Label x={237 + i * 62} y={28} size={12} tone="ink">msg {i + 2}</Label><motion.line initial={false} animate={{ x2: 41 + sent[i] * 64 }} x1={237 + i * 62} y1={40} y2={118} stroke={sent[i] === home ? palette.sage : palette.clay} strokeWidth={2.5} strokeOpacity={0.7} /></g>)}
        {seq(10).map((i) => <g key={i}><rect x={12 + i * 64} y={120} width={58} height={48} rx={7} fill={palette.sunken} />{i === home && <rect x={18 + i * 64} y={128} width={46} height={16} rx={3} {...soft("plum", true, 0.7)} />}<Label x={41 + i * 64} y={161} size={11}>copy {i + 1}</Label></g>)}
        <Label x={41 + home * 64} y={186} size={12} tone="plum" bold>holds the chat</Label>
      </Svg>
      <Stats items={[["Chance of a hit with 10 copies", on ? "almost 100%" : "10%"], ["A miss means", "reading the whole chat again"]]} />
    </>
  );
}

export function QuestionBuilder() {
  const [t, setT] = useState("our chat logs"), [l, setL] = useState("500 ms"), [w, setW] = useState("the client");
  const o = (v: string[]) => v.map((x) => ({ value: x, label: x }));
  return (
    <>
      <Choice label="Traffic" value={t} onChange={setT} options={o(["our chat logs", "long documents", "random text"])} />
      <Choice label="First token within" value={l} onChange={setL} options={o(["200 ms", "500 ms", "2 s"])} />
      <Choice label="Clock runs at" value={w} onChange={setW} options={o(["the client", "the GPU"])} />
      <div className="mt-4 rounded-xl bg-sunken p-5 text-[1.05rem] leading-relaxed text-ink">How many requests per second can this engine serve on one H100, with <b>{t}</b>, while 99% of users wait less than <b>{l}</b> for the first token, measured at <b>{w}</b>?</div>
      {(t === "random text" || w === "the GPU") && <p className="mt-3 text-[0.95rem] text-soft">{t === "random text" ? "Random text hides shared prompts, so a prefix cache looks useless. " : ""}{w === "the GPU" ? "A clock at the GPU misses queueing, tokenizing and the network, and users feel all three." : ""}</p>}
    </>
  );
}

export function WarmOrNot() {
  const [m, setM] = useState(30);
  const X = (v: number) => 60 + (v / 120) * 540, f = 100, s = 78, warm = 0.5, y = (v: number) => 200 - (v / 12000) * 170, a = Math.max(0, m - warm) * f, b = m * s;
  return (
    <>
      <Svg w={640} h={240} label="Skipping the warm-up wins only for very short lives">
        <line x1={60} x2={600} y1={200} y2={200} stroke={palette.line} />
        <line x1={X(warm)} y1={y(0)} x2={X(120)} y2={y((120 - warm) * f)} stroke={palette.sage} strokeWidth={3} /><line x1={X(0)} y1={y(0)} x2={X(120)} y2={y(120 * s)} stroke={palette.ochre} strokeWidth={3} />
        <circle cx={X(m)} cy={y(a)} r={7} fill={palette.sage} /><circle cx={X(m)} cy={y(b)} r={7} fill={palette.ochre} />
        <Label x={X(78)} y={y(9100)} anchor="end" size={13} tone="sage" bold>records graphs first (30 s)</Label><Label x={X(88)} y={y(5400)} anchor="start" size={13} tone="ochre" bold>starts at once, runs slower</Label>
        <Label x={330} y={224} size={12}>life of the replica: 0 to 120 minutes (illustrative numbers)</Label>
      </Svg>
      <Slider label="Life of the replica" value={m} min={1} max={120} onChange={setM} format={(v) => `${v} min`} />
      <Stats items={[["Work done with warm-up", Math.round(a).toLocaleString("en-US")], ["Work done without", b.toLocaleString("en-US")], ["Better choice", a > b ? "Warm up" : "Skip it"]]} />
    </>
  );
}

const REPLY = "Your order left our shop this morning and should arrive on Friday. Would you like a tracking link?".split(" ");
export function FeelTheSpeed() {
  const [ms, setMs] = useState(40), [n, btn] = usePlay();
  return (
    <>
      <div className="min-h-[6em] rounded-xl bg-sunken p-5 text-[1.1rem] leading-relaxed text-ink">
        {REPLY.map((w, i) => <motion.span key={`${n}-${ms}-${i}`} initial={{ opacity: n ? 0 : 1 }} animate={{ opacity: 1 }} transition={{ duration: 0.01, delay: n ? 0.6 + i * 1.3 * (ms / 1000) : 0 }}>{w} </motion.span>)}
      </div>
      <div className="mt-4 flex items-center gap-4">{btn}<div className="min-w-0 flex-1"><Slider label="Time per token" value={ms} min={10} max={300} step={10} onChange={setMs} format={(v) => `${v} ms`} /></div></div>
      <Stats items={[["Tokens per second", (1000 / ms).toFixed(0)], ["Our promise of 40 ms", ms <= 40 ? "Kept" : "Broken"]]} />
    </>
  );
}

export function FindTheEdge() {
  const [r, setR] = useState(4);
  const w = (v: number) => 0.22 + 0.09 * v / (1 - v / 14), X = (v: number) => 60 + (v / 14) * 540, Y = (v: number) => 210 - Math.min(v, 3) / 3 * 180, max = seq(130).map((i) => i / 10).filter((v) => w(v) <= 1).pop()!;
  return (
    <>
      <Svg w={640} h={256} label={`At ${r} requests per second the slowest one percent wait ${w(r).toFixed(2)} seconds`}>
        <rect x={60} y={Y(1)} width={540} height={210 - Y(1)} {...soft("sage", true, 0.14)} /><Label x={70} y={Y(1) - 8} anchor="start" size={12} tone="ink">our promise: 1 second</Label><line x1={60} x2={600} y1={Y(1)} y2={Y(1)} stroke={palette.sage} strokeWidth={2} />
        <polyline points={seq(130).map((i) => i / 10).filter((v) => w(v) < 3).map((v) => `${X(v)},${Y(w(v))}`).join(" ")} fill="none" stroke={palette.ink} strokeWidth={2.5} /><line x1={60} x2={600} y1={210} y2={210} stroke={palette.line} />
        <circle cx={X(r)} cy={Y(w(r))} r={8} fill={w(r) <= 1 ? palette.sage : palette.clay} />
        <Label x={330} y={234} size={12}>requests per second sent to one replica (illustrative curve)</Label><Label x={66} y={24} anchor="start" size={12}>wait for the first word, slowest 1%</Label>
      </Svg>
      <Slider label="Requests per second" value={r} min={1} max={9.5} step={0.5} onChange={setR} />
      <Stats items={[["Slowest 1% wait", `${w(r).toFixed(2)} s`], ["Promise", w(r) <= 1 ? "Kept" : "Broken"], ["Highest safe rate", `${max.toFixed(0)} per second`]]} />
    </>
  );
}

export function SlowSwitch() {
  const share = [0, 5, 25, 100];
  return <Stepper steps={[{ title: "Shadow", text: "The new system answers copies of real requests. Customers still see the old answers." }, { title: "Canary: 5%", text: "One customer in twenty gets the new system. Compare the two groups." }, { title: "Widen: 25%", text: "Nothing looks wrong, so more people move over." }, { title: "Everyone", text: "The old system stays ready until the new one has survived a full week." }]} render={(s) => (
    <Svg w={620} h={176} label={`${share[s]} percent of customers use the new system`}>
      {seq(100).map((i) => { const on = (i * 37) % 100 < share[s]; return <circle key={i} cx={22 + (i % 20) * 19} cy={26 + Math.floor(i / 20) * 28} r={7.5} fill={on ? palette.clay : palette.blue} fillOpacity={0.7} style={{ transition: "fill .5s" }} />; })}
      <Box x={440} y={12} w={168} h={58} label="Old system" sub={s === 3 ? "kept ready" : "answers"} tone="blue" fill /><Box x={440} y={88} w={168} h={58} label="New system" sub={s ? "answers" : "practises on copies"} tone="clay" fill />
      <Label x={202} y={168} size={12}>100 customers</Label>
    </Svg>
  )} />;
}

export function SplitLimits() {
  const [e, setE] = useState(2);
  const n = 2 ** e, w = (k: number) => 42 / k, c = (k: number) => (k === 1 ? 0 : 1.2 + 0.07 * k), tot = w(n) + c(n);
  return (
    <>
      <Svg w={640} h={222} label={`With ${n} GPUs a step takes ${tot.toFixed(1)} milliseconds`}>
        {seq(6).map((i) => { const k = 2 ** i, H = (v: number) => (v / 45) * 170, x = 50 + i * 95, on = i === e; return <g key={i} opacity={on ? 1 : 0.55}><rect x={x} y={190 - H(w(k))} width={60} height={H(w(k))} {...soft("teal", true, 0.65)} /><rect x={x} y={190 - H(w(k)) - H(c(k)) - 1} width={60} height={H(c(k))} {...soft("clay", true, 0.8)} /><Label x={x + 30} y={208} size={12} tone="ink" bold={on}>{k} GPU{k > 1 ? "s" : ""}</Label></g>; })}
        <rect x={400} y={20} width={14} height={14} rx={2} {...soft("teal", true, 0.65)} /><Label x={422} y={32} anchor="start" size={12} tone="ink">reading weights (shrinks)</Label><rect x={400} y={44} width={14} height={14} rx={2} {...soft("clay", true, 0.8)} /><Label x={422} y={56} anchor="start" size={12} tone="ink">talking to each other (does not)</Label>
      </Svg>
      <Slider label="GPUs" value={e} min={0} max={5} onChange={setE} format={(v) => String(2 ** v)} />
      <Stats items={[["Time per step", `${tot.toFixed(1)} ms`], ["Speed-up", `${(42 / tot).toFixed(1)}×`], ["Spent talking", `${Math.round((c(n) / tot) * 100)}%`]]} />
    </>
  );
}

export function ScoreDrop() {
  return <Bars max={100} format={(v) => `${v}%`} items={[{ label: "MMLU-Pro with FP8", value: 85, tone: "blue" }, { label: "MMLU-Pro with NVFP4", value: 84, tone: "clay" }, { label: "GPQA Diamond with FP8", value: 81, tone: "blue" }, { label: "GPQA Diamond with NVFP4", value: 80, tone: "clay" }]} />;
}

export function AlmostAlways() {
  const [p, setP] = useState(1), [n, setN] = useState(200);
  const ok = (1 - p / 1000) ** n, good = Math.round(ok * 100);
  return (
    <>
      <Svg w={600} h={136} label={`${good} of 100 replies are valid`}>
        {seq(100).map((i) => <rect key={i} x={20 + (i % 25) * 22.6} y={12 + Math.floor(i / 25) * 28} width={19} height={24} rx={3} {...soft((i * 37) % 100 < good ? "sage" : "clay", true, (i * 37) % 100 < good ? 0.45 : 0.85)} />)}
      </Svg>
      <Slider label="Bad token chance" value={p} min={0} max={20} onChange={setP} format={(v) => `${(v / 10).toFixed(1)}%`} />
      <Slider label="Tokens in the reply" value={n} min={10} max={500} step={10} onChange={setN} />
      <Stats items={[["Valid replies out of 100", good], ["Broken replies", 100 - good]]} />
    </>
  );
}

export function LoopAroundModel() {
  return (
    <Svg w={680} h={240} label="An engine loops around the model: schedule, run the model, pick a word, check if finished">
      <rect x={6} y={6} width={668} height={228} rx={12} fill={palette.sunken} /><Label x={22} y={28} anchor="start" size={13} tone="ink" bold>The serving engine</Label>
      <Box x={24} y={64} w={140} h={56} label="Choose who runs" sub="batch changes" tone="blue" fill /><Arrow x1={166} x2={194} y1={92} y2={92} />
      <Box x={198} y={56} w={140} h={72} label="The model" sub="one forward pass" tone="clay" fill size={15} /><Arrow x1={340} x2={368} y1={92} y2={92} />
      <Box x={372} y={64} w={130} h={56} label="Pick a word" sub="follow the rules" tone="ochre" fill /><Arrow x1={504} x2={532} y1={92} y2={92} />
      <Box x={536} y={64} w={122} h={56} label="Finished?" sub="send the word" tone="sage" fill />
      <path d="M597 122 V206 H94 V126" fill="none" stroke={palette.muted} strokeWidth={1.6} markerEnd="url(#arrow)" /><Label x={440} y={200} size={12}>again for every word</Label>
      <Box x={198} y={150} w={140} h={44} label="KV cache" tone="plum" fill /><Arrow x1={250} x2={250} y1={148} y2={131} /><Arrow x1={286} x2={286} y1={130} y2={147} />
      <Label x={268} y={48} size={11}>a graph file holds only this box</Label>
    </Svg>
  );
}
