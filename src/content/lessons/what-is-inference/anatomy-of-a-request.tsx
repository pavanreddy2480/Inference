"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Box, Arrow, Label, Tex, DataTable, palette, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Term, Packet, usePlay,
} from "@/components/kit";

const r1 = (v: number) => Math.round(v * 10) / 10;

/* ----------------------------------------------------------------------------
 * 1. The map: from your screen to the GPU and back.
 * ------------------------------------------------------------------------- */
function JourneyMap() {
  const [n, btn] = usePlay();
  const play = n > 0;
  const there: [number, number][] = [[60, 110], [170, 110], [300, 110], [420, 110], [560, 70]];
  const back: [number, number][] = [[560, 150], [420, 110], [300, 110], [170, 110], [60, 110]];
  return (
    <div>
      <Svg w={660} h={240} label="A request travels from your device over the internet to a datacenter gateway, a server CPU and a GPU, and the answer streams back">
        <Box x={10} y={80} w={100} h={60} label="Your app" sub="browser / phone" tone="blue" fill />
        <Box x={130} y={80} w={80} h={60} label="Internet" sub="10–100 ms" tone="line" />
        <Box x={235} y={80} w={130} h={60} label="Gateway" sub="login, rate limit, route" tone="ochre" fill />
        <rect x={385} y={20} width={265} height={200} rx={14} fill="none" stroke={palette.line} strokeDasharray="5 4" />
        <Label x={517} y={38} size={11} bold>one inference server</Label>
        <Box x={395} y={80} w={100} h={60} label="CPU" sub="tokenize, schedule" tone="plum" fill />
        <Box x={515} y={50} w={125} h={46} label="GPU: prefill" sub="read the prompt" tone="clay" fill />
        <Box x={515} y={125} w={125} h={46} label="GPU: decode" sub="one token at a time" tone="clay" fill />
        <Arrow x1={110} y1={110} x2={128} y2={110} /><Arrow x1={210} y1={110} x2={233} y2={110} />
        <Arrow x1={365} y1={110} x2={393} y2={110} /><Arrow x1={495} y1={100} x2={513} y2={80} />
        <Arrow x1={577} y1={96} x2={577} y2={123} />
        <motion.path d="M 640 160 C 660 190, 640 200, 600 185" fill="none" stroke={palette.clay} strokeWidth={1.6} strokeDasharray="4 3" markerEnd="url(#arrow)" />
        <Label x={600} y={205} size={11} tone="clay">loop until done</Label>
        <Label x={190} y={180} size={12} tone="sage" bold>words stream back, one by one ←</Label>
        <Packet key={`a${n}`} points={there} play={play} duration={2} tone="blue" label="prompt" />
        {[0, 1, 2, 3].map((k) => <Packet key={`b${n}-${k}`} points={back} play={play} delay={2.1 + k * 0.45} duration={1.6} tone="sage" r={5} />)}
      </Svg>
      <div className="mt-2 flex items-center gap-3">{btn}<span className="font-sans text-xs text-muted">Blue: your prompt going in. Green: answer tokens streaming out.</span></div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Tokenizer playground (illustrative splitter, not a real vocabulary).
 * ------------------------------------------------------------------------- */
const COMMON = new Set(["the", "a", "an", "is", "of", "to", "and", "in", "it", "on", "for", "you", "me", "my", "how", "what", "why", "can", "are", "do", "i", "this", "that", "with", "be", "not", "was", "cat", "sat", "mat", "write", "poem", "about", "explain", "tell"]);
function tokenize(text: string): string[] {
  const out: string[] = [];
  const parts = text.match(/\s*[A-Za-z]+|\s*[0-9]|\s*[^\sA-Za-z0-9]|\s+$/g) ?? [];
  for (const p of parts) {
    const lead = p.match(/^\s*/)?.[0] ?? "", word = p.slice(lead.length);
    if (/^[A-Za-z]+$/.test(word) && word.length > 6 && !COMMON.has(word.toLowerCase())) {
      // split long rare words into ~4-character pieces
      let rest = word, first = true;
      while (rest.length) { const take = rest.length <= 6 ? rest.length : 4; out.push((first ? lead : "") + rest.slice(0, take)); rest = rest.slice(take); first = false; }
    } else out.push(p);
  }
  return out.filter((t) => t.length);
}
const idOf = (t: string) => { let h = 7; for (const ch of t) h = (h * 31 + ch.charCodeAt(0)) % 100000; return 100 + (h % 99800); };
const TONES: Tone[] = ["clay", "blue", "sage", "ochre", "plum", "teal"];

function Tokenizer() {
  const [text, setText] = useState("Explain how inference works on a GPU, please!");
  const toks = tokenize(text);
  const [ids, setIds] = useState(false);
  return (
    <div className="font-sans">
      <input value={text} onChange={(e) => setText(e.target.value.slice(0, 160))}
        className="w-full rounded-xl border border-line bg-[var(--card-strong)] px-4 py-2.5 text-[0.95rem] text-ink outline-none focus:border-[var(--clay)]" />
      <div className="mt-4 flex flex-wrap gap-1.5">
        <AnimatePresence initial={false}>
          {toks.map((t, i) => (
            <motion.span key={`${i}-${t}`} layout initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
              className="rounded-md border px-1.5 py-0.5 font-mono text-[13px] text-ink"
              style={{ borderColor: palette[TONES[i % TONES.length]], background: `color-mix(in srgb, ${palette[TONES[i % TONES.length]]} 14%, transparent)` }}>
              {ids ? idOf(t) : t.replace(/ /g, "·")}
            </motion.span>
          ))}
        </AnimatePresence>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button onClick={() => setIds(!ids)} className="min-h-9 cursor-pointer rounded-full bg-sunken px-4 py-1.5 font-sans text-[0.92rem] font-medium text-ink transition hover:bg-hover">{ids ? "Show pieces" : "Show IDs"}</button>
        <span className="text-xs text-muted">· marks a space, which is usually glued to the start of the next piece</span>
      </div>
      <Stats items={[["Characters", text.length], ["Tokens (this toy splitter)", toks.length], ["Characters per token", toks.length ? (text.length / toks.length).toFixed(1) : "–"]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Queue and batch: requests wait, then join the running batch.
 * ------------------------------------------------------------------------- */
function QueueAndBatch() {
  const steps = [
    { title: "Requests arrive at random times", text: "Users don't coordinate. Requests trickle in: A, then B, then C, D and E almost together." },
    { title: "The GPU is already busy", text: "Two older requests (X and Y) are mid-answer. New requests wait in a queue for a free slot. Time spent here is pure waiting." },
    { title: "The scheduler admits a group", text: "When there is room (memory for their KV cache, a slot in the batch), the scheduler pulls A, B and C in. D and E keep waiting." },
    { title: "Everyone shares each step", text: "Each GPU step now produces one token for every request in the batch: X, Y, A, B and C all move forward together. Sharing the step is what makes serving affordable." },
    { title: "A request finishes, another joins", text: "X has finished its answer and leaves; D slides into its slot right away, without waiting for the others. This is called continuous batching." },
  ];
  const slotX = (i: number) => 360 + i * 56;
  return (
    <Stepper steps={steps} render={(s) => {
      const queue = s === 0 ? ["A", "B", "C", "D", "E"] : s === 1 ? ["A", "B", "C", "D", "E"] : s <= 3 ? ["D", "E"] : ["E"];
      const batch = s <= 1 ? ["X", "Y"] : s <= 3 ? ["X", "Y", "A", "B", "C"] : ["D", "Y", "A", "B", "C"];
      return (
        <Svg w={660} h={220} label="A queue of waiting requests feeding a batch running on the GPU">
          <Label x={130} y={34} size={12} bold tone="ink">Queue (waiting)</Label>
          <rect x={20} y={50} width={230} height={70} rx={12} fill={palette.sunken} stroke={palette.ochre} strokeDasharray="5 4" />
          <AnimatePresence>
            {queue.map((q, i) => (
              <motion.g key={q} layout initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 60 }}>
                <motion.circle animate={{ cx: 220 - i * 44 }} cy={85} r={18} fill={palette.card} stroke={palette.blue} strokeWidth={2} />
                <motion.text animate={{ x: 220 - i * 44 }} y={90} textAnchor="middle" fontSize={13} fontWeight={700} fill={palette.ink}>{q}</motion.text>
              </motion.g>
            ))}
          </AnimatePresence>
          <Arrow x1={256} y1={85} x2={330} y2={85} active={s >= 2} />
          <Label x={293} y={74} size={11}>scheduler</Label>
          <Label x={500} y={34} size={12} bold tone="ink">GPU batch (5 slots)</Label>
          <rect x={335} y={50} width={300} height={70} rx={12} fill="none" stroke={palette.clay} strokeWidth={1.5} />
          {[0, 1, 2, 3, 4].map((i) => (
            <g key={i}>
              <rect x={slotX(i) - 22} y={63} width={44} height={44} rx={8} fill={batch[i] ? palette.card : palette.sunken} stroke={palette.line} />
              <AnimatePresence mode="wait">
                {batch[i] && (
                  <motion.text key={batch[i]} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} x={slotX(i)} y={91} textAnchor="middle" fontSize={14} fontWeight={700}
                    fill={["X", "Y"].includes(batch[i]) ? palette.muted : palette.clay}>{batch[i]}</motion.text>
                )}
              </AnimatePresence>
            </g>
          ))}
          {s >= 3 && [0, 1, 2, 3, 4].map((i) => (
            <motion.rect key={`t${s}-${i}`} x={slotX(i) - 10} width={20} height={10} rx={3} fill={palette.sage}
              initial={{ y: 112, opacity: 0 }} animate={{ y: [112, 140, 150], opacity: [0, 1, 0.9] }} transition={{ duration: 0.8, delay: i * 0.05 }} />
          ))}
          {s >= 3 && <Label x={485} y={185} size={11} tone="sage" bold>one new token per request, per step</Label>}
          {s === 4 && <Label x={slotX(0)} y={210} size={11} tone="clay">X done → D joins</Label>}
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 4. Prefill then decode: the core of the request.
 * ------------------------------------------------------------------------- */
const PROMPT = ["The", " capital", " of", " France", " is"];
const ANSWER = [" Paris", ".", " It", " is", " famous", "…"];
function PrefillDecode() {
  const steps = [
    { title: "Prefill: read the whole prompt at once", text: "All 5 prompt tokens go through the network together in one big pass. Every weight is fetched once and used for all 5 tokens. As a side effect, each layer stores a summary of each token (the KV cache) so it never has to re-read the prompt." },
    { title: "First token pops out", text: "The end of prefill produces scores for every word in the vocabulary; one is picked: ' Paris'. The time until now is the time to first token (TTFT)." },
    ...ANSWER.slice(1, 5).map((w, i) => ({
      title: `Decode step ${i + 1}: '${w.trim() || w}'`,
      text: i === 0
        ? "To get the next token, the model runs a full forward pass for just the newest token, reading all the weights again, plus the KV cache of everything before it. One pass, one token."
        : i === 1 ? "Why not produce many tokens at once? Because each token depends on the one before it. The model cannot know the 3rd word until it has picked the 2nd." : "And again. Each step adds one entry to the KV cache, so the cache grows as the answer grows.",
    })),
  ];
  return (
    <Stepper steps={steps} render={(s) => {
      const nOut = s === 0 ? 0 : s; // tokens generated so far
      const all = [...PROMPT, ...ANSWER.slice(0, nOut)];
      const isPrefill = s === 0;
      return (
        <Svg w={660} h={260} label="Prefill processes the whole prompt in one pass; decode then generates one token per pass">
          {all.map((t, i) => {
            const out = i >= PROMPT.length, newest = i === all.length - 1 && !isPrefill;
            return (
              <motion.g key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <rect x={10 + i * 64} y={20} width={60} height={30} rx={7} fill={out ? palette.sage : palette.blue} fillOpacity={newest ? 0.45 : 0.15}
                  stroke={out ? palette.sage : palette.blue} strokeWidth={newest ? 2.5 : 1} />
                <text x={40 + i * 64} y={40} textAnchor="middle" fontSize={12} fill={palette.ink}>{t.trim() || t}</text>
              </motion.g>
            );
          })}
          {/* the model */}
          <rect x={180} y={95} width={300} height={70} rx={14} fill={palette.card} stroke={palette.clay} strokeWidth={2} />
          <text x={330} y={125} textAnchor="middle" fontSize={14} fontWeight={700} fill={palette.ink}>Model: all layers, all weights</text>
          <text x={330} y={146} textAnchor="middle" fontSize={12} fill={palette.muted}>{isPrefill ? "5 tokens in one pass (matrix × matrix)" : "1 token in this pass (matrix × vector)"}</text>
          {isPrefill
            ? PROMPT.map((_, i) => <motion.line key={`p${i}`} x1={40 + i * 64} y1={52} x2={220 + i * 55} y2={93} stroke={palette.blue} strokeWidth={2} markerEnd="url(#arrow)" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5 }} />)
            : <motion.line key={`d${s}`} x1={40 + (all.length - 2) * 64} y1={52} x2={330} y2={93} stroke={palette.sage} strokeWidth={2.5} markerEnd="url(#arrow)" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5 }} />}
          {/* KV cache */}
          <Label x={20} y={196} anchor="start" size={12} bold tone="ink">KV cache (GPU memory)</Label>
          {all.slice(0, isPrefill ? PROMPT.length : all.length - 1).map((_, i) => (
            <motion.rect key={`kv${i}`} x={20 + i * 34} y={206} width={30} height={22} rx={4} fill={palette.ochre} fillOpacity={0.5}
              initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.3 + (isPrefill ? i * 0.08 : 0) }} />
          ))}
          <Label x={20} y={248} anchor="start" size={11}>one entry per token seen so far, in every layer</Label>
          {!isPrefill && <Label x={560} y={130} size={12} tone="sage" bold>→ next token</Label>}
          {s === 1 && <Label x={560} y={150} size={11} tone="clay" bold>first token: TTFT</Label>}
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 5. The timeline calculator.
 * Rough, derived numbers for an 8B model in BF16 on one H100:
 *  - decode step ≈ 16 GB of weights / 3.35 TB/s ≈ 5 ms, call it 7 ms in practice
 *  - prefill ≈ 2 × 8e9 FLOP/token at ~50% of ~990 TFLOP/s ≈ 0.03 ms/token
 * ------------------------------------------------------------------------- */
function Timeline() {
  const [prompt, setPrompt] = useState(1000);
  const [out, setOut] = useState(300);
  const [queue, setQueue] = useState(50);
  const net = 60, tok = 2, prefill = prompt * 0.032, tpot = 7;
  const ttft = net / 2 + queue + tok + prefill;
  const total = ttft + (out - 1) * tpot + net / 2;
  const segs = [
    { k: "network in", v: net / 2, tone: "line" as Tone },
    { k: "queue", v: queue, tone: "ochre" as Tone },
    { k: "tokenize", v: tok, tone: "plum" as Tone },
    { k: "prefill", v: prefill, tone: "clay" as Tone },
    { k: "decode", v: (out - 1) * tpot, tone: "sage" as Tone },
    { k: "network out", v: net / 2, tone: "line" as Tone },
  ];
  const W = 660, x0 = 10, span = W - 20;
  let x = x0;
  return (
    <div>
      <Svg w={W} h={150} label="Timeline bar of one request split into network, queue, tokenize, prefill and decode">
        {segs.map((sg) => {
          const w = (sg.v / total) * span, sx = x; x += w;
          return (
            <g key={sg.k}>
              <motion.rect y={50} height={40} rx={4} fill={palette[sg.tone]} fillOpacity={sg.tone === "line" ? 0.5 : 0.6}
                animate={{ x: r1(sx), width: r1(Math.max(0.5, w - 1)) }} transition={{ duration: 0.3 }} />
              {w > 46 && <motion.text animate={{ x: r1(sx + w / 2) }} y={75} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.ink}>{sg.k}</motion.text>}
            </g>
          );
        })}
        <motion.line animate={{ x1: r1(x0 + (ttft / total) * span), x2: r1(x0 + (ttft / total) * span) }} y1={38} y2={102} stroke={palette.clay} strokeWidth={2} strokeDasharray="4 3" />
        <motion.text animate={{ x: r1(Math.max(70, Math.min(W - 80, x0 + (ttft / total) * span))) }} y={30} textAnchor="middle" fontSize={12} fontWeight={700} fill={palette.clay}>first word appears</motion.text>
        <Label x={x0} y={124} anchor="start" size={11}>press Enter</Label>
        <Label x={W - 10} y={124} anchor="end" size={11}>last word arrives</Label>
        <Label x={W / 2} y={144} size={11}>{`total ≈ ${(total / 1000).toFixed(2)} s`}</Label>
      </Svg>
      <div className="mt-1 flex flex-wrap justify-center gap-x-4 gap-y-1 font-sans text-xs text-soft">
        {segs.slice(0, 5).map((sg) => <span key={sg.k} className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: palette[sg.tone], opacity: 0.7 }} />{sg.k === "network in" ? "network" : sg.k}</span>)}
      </div>
      <div className="mt-3 space-y-2">
        <Slider label="Prompt length" value={prompt} min={10} max={32000} step={10} onChange={setPrompt} format={(v) => `${v} tok`} />
        <Slider label="Answer length" value={out} min={1} max={2000} onChange={setOut} format={(v) => `${v} tok`} />
        <Slider label="Time in queue" value={queue} min={0} max={2000} step={10} onChange={setQueue} format={(v) => `${v} ms`} />
      </div>
      <Stats items={[["Time to first token", `${Math.round(ttft)} ms`], ["Time per output token", `${tpot} ms`], ["Whole answer", `${(total / 1000).toFixed(2)} s`], ["Share spent decoding", `${Math.round((((out - 1) * tpot) / total) * 100)}%`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Streaming: what the user sees.
 * ------------------------------------------------------------------------- */
const STREAM = "Inference is the forward pass of a trained network. For a chatbot, it runs once for the prompt, then once for every new token, until the answer is complete.".split(/(?=\s)/);
function Streaming() {
  const [n, btn] = usePlay();
  const [tpot, setTpot] = useState(60);
  return (
    <div className="font-sans">
      <div className="min-h-[110px] rounded-xl border border-line bg-[var(--card-strong)] p-4 text-[0.98rem] leading-relaxed text-ink">
        {n === 0 ? <span className="text-muted">Press play to send the prompt.</span> : (
          <span key={n}>
            {STREAM.map((w, i) => (
              <motion.span key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 + (i * tpot) / 1000, duration: 0.05 }}>{w}</motion.span>
            ))}
          </span>
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">{btn}</div>
      <div className="mt-3"><Slider label="Time per token" value={tpot} min={10} max={300} step={10} onChange={setTpot} format={(v) => `${v} ms`} /></div>
      <p className="mt-2 text-xs text-muted">The 0.5 s pause before the first word stands in for the time to first token. Adults read roughly 4 words per second (about 240 words a minute), so a stream faster than that already outruns the reader.</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Training is done and the weights are frozen. Now somebody uses them. You type a question into a chatbot, press Enter, and a moment later words start appearing, one after another, until the answer
        is complete. In those few seconds your request crosses the internet, waits in line, gets chopped into pieces, passes through a
        GPU hundreds of times, and streams back. What happens at each stage, and which stage makes you wait? Once you can picture the whole trip, every trick in this course has a place to live.
      </p>

      <h2>The whole trip at a glance</h2>
      <Figure title="The path of one request" caption="Press play to send a prompt. Only the two GPU boxes run the neural network; everything else is ordinary computing.">
        <JourneyMap />
      </Figure>
      <Analogy>
        <p>
          It is a restaurant. The waiter (gateway) checks you in and passes your order to the kitchen. The order is written in the
          kitchen&apos;s shorthand (tokenizing). It waits on the rail until a cook is free (queue). The cook reads the whole order
          once (prefill), then plates the dish one item at a time, sending each out as soon as it is ready (decode and streaming). The words in brackets are the real names. We now visit them one by one.
        </p>
      </Analogy>

      <h2>Stage 1: getting there</h2>
      <p>
        Your app sends the text, plus settings such as the maximum answer length and the <Term tip="A setting that controls how random the word choice is. Covered in the chapter From scores to the next word, in Part B.">temperature</Term>,
        over the internet as an ordinary web request. In the datacenter a <strong>gateway</strong> checks who you are, enforces rate limits, and
        picks one of many identical copies of the model (called <strong>replicas</strong>) that has room. Network time is usually tens of
        milliseconds each way. It cannot be optimized by a faster GPU, which is one reason fast answers need servers close to users.
      </p>

      <h2>Stage 2: text becomes tokens</h2>
      <p>
        The model does not read letters or whole words. It reads <strong>tokens</strong>: chunks from a fixed vocabulary of roughly 30,000 to
        200,000 pieces, chosen so that common words are one token and rare words are split into a few. In English a token averages about
        4 characters, or about three-quarters of a word. A small program called the <strong>tokenizer</strong> does the split on the CPU, in a millisecond or two.
      </p>
      <Figure title="Text becomes numbered pieces" caption="Type anything. This toy splitter mimics the idea (common words whole, rare long words in pieces); real tokenizers learn their pieces from data, so exact splits and IDs differ.">
        <Tokenizer />
      </Figure>
      <p>
        Tokens are the unit of everything that follows: models are priced per token, speed is measured in tokens per second, and memory use grows per token.
      </p>

      <h2>Stage 3: waiting in line</h2>
      <p>
        A GPU is far too expensive to serve one person at a time, so each server handles many requests at once. A <strong>scheduler</strong> keeps
        a queue and decides when each request joins the group, called the <strong>batch</strong>, that the GPU is working on. If the server is
        busy, your request waits. That waiting is invisible to the user except as a slower first word, and under heavy load it can be the largest delay of all.
      </p>
      <Figure title="Join the batch between steps" caption="Step through how requests are admitted. Modern servers let requests join and leave the batch between any two steps.">
        <QueueAndBatch />
      </Figure>

      <h2>Stage 4: prefill and decode, the heart of it</h2>
      <p>
        Now the GPU runs the neural network. For a language model this happens in two phases that look alike on paper but behave very differently.
      </p>
      <p>
        <strong>Prefill</strong> reads the prompt (your question, and any text sent with it). All prompt tokens go through the network together, in one forward pass. Every weight
        fetched from memory is used for every prompt token, so this phase keeps the GPU&apos;s arithmetic units busy. While it runs, every layer
        saves a compact summary of every token it has seen. That store is the <strong>KV cache</strong>. Think of it as the model&apos;s notes on the text so far: with the notes at hand, it never has to read the prompt again. (Part B shows exactly what is written in them.)
      </p>
      <p>
        <strong>Decode</strong> writes the answer, one token per forward pass. The model produces scores for every token in its vocabulary,
        one is picked, appended to the text, and fed back in to produce the next. Each pass handles just one new token per request, yet still
        reads <em>all</em> of the weights from memory.
      </p>
      <Figure title="Read once, then write token by token" caption="Step through prefill and the first few decode steps. Blue: prompt. Green: generated tokens. Yellow: the KV cache growing.">
        <PrefillDecode />
      </Figure>
      <Picture>
        <p>
          Prefill is a wide, single gulp: many tokens, one pass. Decode is a long, thin straw: one token per pass, hundreds of passes. The
          weights have to be pulled from memory for every sip, which is why decode is usually limited by memory speed rather than arithmetic.
        </p>
      </Picture>
      <Callout>
        Two numbers describe what the user feels. <strong>Time to first token (TTFT)</strong>: network + queue + tokenize + prefill.
        <strong> Time per output token (TPOT)</strong>: the length of one decode step. A long prompt hurts the first; a long answer multiplies the second.
      </Callout>

      <h2>Stage 5: back to text, and streamed</h2>
      <p>
        Each new token ID is turned back into text by the same tokenizer (<strong>detokenizing</strong>) and sent to your app immediately,
        rather than after the whole answer is done. This <strong>streaming</strong> is why answers appear word by word. It doesn&apos;t make
        the full answer faster, but it makes the wait feel much shorter, because you can start reading after the first token. When the
        model emits a special end token or hits the length limit, the request finishes and its KV cache memory is freed for the next one.
      </p>
      <Figure title="What the user sees" caption="What the user experiences. Change the time per token and replay.">
        <Streaming />
      </Figure>

      <h2>Putting numbers on it</h2>
      <p>
        Here is a rough budget for an 8-billion-parameter model on one H100 GPU. Its weights take 2 bytes each, so a decode step must read 16 GB, and the H100&apos;s
        memory delivers about 3.35 TB/s, so a step can never take less than about 16 ÷ 3,350 = 0.005 seconds, or 5 ms; we use 7 ms to allow for real-world overhead. Prefill costs
          about <Tex>{"2N = 16"}</Tex> GFLOPs (16 billion operations) per prompt token. The GPU can do at most roughly 990 TFLOP/s (990 trillion operations per second) on
          numbers of this size. At around half of that peak, one prompt token takes about 0.03 ms.
      </p>
      <Figure title="Where does the time go?" caption="Rough, derived estimates for an 8B model on one H100. Slide the prompt and answer lengths and watch where the time goes.">
        <Timeline />
      </Figure>
      <p>
        Two things stand out. First, for a normal chat answer most of the time is spent in decode, so the speed of a single decode step
        matters enormously. Second, prefill is fast <em>per token</em>, but a very long prompt (a whole document, a big codebase) can still
        push the first word out by a second or more.
      </p>

      <h2>Which part of the machine each stage stresses</h2>
      <DataTable
        head={["Stage", "Runs on", "Limited by", "Made faster by"]}
        rows={[
          ["Network and gateway", "Internet, CPUs", "Distance, routing", "Servers near users"],
          ["Tokenize / detokenize", "CPU", "Barely anything", "Rarely worth optimizing"],
          ["Queue", "Scheduler (CPU)", "How busy the server is", "More GPUs, smarter scheduling"],
          ["Prefill", "GPU", "Arithmetic speed (compute-bound)", "Faster arithmetic, reusing prompts already read"],
          ["Decode", "GPU", "Memory bandwidth (memory-bound)", "Batching, smaller weights, faster memory"],
        ]}
      />

      <Quiz
        q="Why does a chatbot generate its answer one token per forward pass instead of all at once?"
        choices={["GPUs can only output one number at a time", "Each token depends on the tokens before it, so the next one can't be computed until the previous one is chosen", "To save electricity", "Because the tokenizer is slow"]}
        answer={1}
        explain="Language models predict the next token given everything so far. Token 3 depends on token 2, so they must be produced in order. That sequential loop is what makes decode a long chain of small steps."
      />
      <Quiz
        q="A user pastes a 30,000-token document and asks for a one-sentence summary. Which phase dominates their wait?"
        choices={["Decode", "Prefill", "Tokenizing", "Detokenizing"]}
        answer={1}
        explain="The answer is short, so there are few decode steps, but the whole 30,000-token prompt must be read in prefill first. Long input, short output: prefill dominates TTFT and the total."
      />

      <Recap items={[
        <>A request travels: app → internet → gateway → CPU (tokenize, queue) → GPU (prefill, then decode loop) → detokenize → stream back.</>,
        <>Tokens are chunks of text, about 4 characters each in English. They are the unit of price, speed and memory.</>,
        <>Prefill reads the whole prompt in one pass and builds the KV cache. It is compute-heavy and sets the time to first token.</>,
        <>Decode produces one token per pass, re-reading all the weights each time. It is memory-bound and sets the time per output token.</>,
        <>Requests share the GPU in a batch; waiting for a slot in the queue is part of the latency too.</>,
      ]} />
      <p>Next: <em>Latency, throughput and cost</em>, which turns this timeline into the few numbers that tell you whether a service is fast, busy and affordable.</p>
    </>
  );
}
