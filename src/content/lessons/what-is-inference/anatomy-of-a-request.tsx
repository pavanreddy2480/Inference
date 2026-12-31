"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Callout, Figure, Slider, Svg, Label, Tex, DataTable, palette, type Tone,
  Analogy, Picture, Recap, Stats, Term, usePlay,
} from "@/components/kit";
import { RequestTrip } from "@/components/figures/anatomy/trip";
import { TokenCutter } from "@/components/figures/anatomy/cutter";
import { WaitingInLine } from "@/components/figures/anatomy/queue";
import { ReadOnceThenWrite } from "@/components/figures/anatomy/readwrite";

const r1 = (v: number) => Math.round(v * 10) / 10;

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
      <RequestTrip />
      <p>
        Follow the blue letter out and the green words back. The red blocks are the weights. They sit on two machines only, because only prefill and decode run the neural network.
      </p>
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
      <p>Pick a sentence and cut it. Watch which words stay whole.</p>
      <TokenCutter />
      <p>Now try it with your own text.</p>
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
      <WaitingInLine />
      <p>
        Letting requests join and leave between any two steps is called <strong>continuous batching</strong>. The number of seats did not change. The seats were empty less often.
      </p>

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
      <p>Press the button a few times. Watch how many tokens go under the press, and how often the weights make the trip.</p>
      <ReadOnceThenWrite />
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
