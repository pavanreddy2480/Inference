"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Stepper, Svg, Box, Arrow, Label, Slider, DataTable, palette, fmt, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * 1. Chat vs agent on a timeline.
 * ------------------------------------------------------------------------- */
type Seg = { kind: "prefill" | "decode" | "tool" | "wait"; len: number; label?: string };
const CHAT: Seg[] = [{ kind: "prefill", len: 0.4 }, { kind: "decode", len: 5, label: "answer streams out" }];
const AGENT: Seg[] = [
  { kind: "prefill", len: 0.4 }, { kind: "decode", len: 0.8 }, { kind: "tool", len: 2.5, label: "web search" },
  { kind: "prefill", len: 0.6 }, { kind: "decode", len: 0.6 }, { kind: "tool", len: 3, label: "run code" },
  { kind: "prefill", len: 0.8 }, { kind: "decode", len: 0.6 }, { kind: "tool", len: 1.5, label: "read file" },
  { kind: "prefill", len: 1.0 }, { kind: "decode", len: 3, label: "final answer" },
];
const SEG_TONE: Record<Seg["kind"], Tone> = { prefill: "clay", decode: "ochre", tool: "teal", wait: "line" };

function Timeline() {
  const [mode, setMode] = useState<"chat" | "agent">("agent");
  const segs = mode === "chat" ? CHAT : AGENT;
  const total = AGENT.reduce((a, s) => a + s.len, 0);
  const W = 600, X = (t: number) => 20 + (t / total) * W;
  let t = 0;
  return (
    <div>
      <Choice value={mode} onChange={setMode} options={[{ value: "chat", label: "Chatbot turn" }, { value: "agent", label: "Agent task" }]} />
      <Svg w={640} h={170} label="Timeline of model work and tool time for a chat turn versus an agent task">
        <line x1={20} x2={620} y1={90} y2={90} stroke={palette.line} />
        {segs.map((s, i) => {
          const x = X(t); t += s.len;
          const w = X(t) - x;
          return (
            <motion.g key={mode + i} initial={{ opacity: 0, scaleX: 0 }} animate={{ opacity: 1, scaleX: 1 }} style={{ originX: `${x}px` }} transition={{ delay: i * 0.12, duration: 0.3 }}>
              <rect x={x} y={s.kind === "tool" ? 96 : 56} width={Math.max(w - 1, 2)} height={30} rx={4}
                fill={palette[SEG_TONE[s.kind]]} fillOpacity={s.kind === "tool" ? 0.3 : 0.6} stroke={palette[SEG_TONE[s.kind]]} />
              {s.label && <Label x={x + w / 2} y={s.kind === "tool" ? 144 : 46} size={11}>{s.label}</Label>}
            </motion.g>
          );
        })}
        <rect x={20} y={8} width={12} height={12} rx={3} fill={palette.clay} fillOpacity={0.6} /><Label x={38} y={18} anchor="start" size={11}>prefill (read the context)</Label>
        <rect x={200} y={8} width={12} height={12} rx={3} fill={palette.ochre} fillOpacity={0.6} /><Label x={218} y={18} anchor="start" size={11}>decode (write tokens)</Label>
        <rect x={360} y={8} width={12} height={12} rx={3} fill={palette.teal} fillOpacity={0.3} /><Label x={378} y={18} anchor="start" size={11}>tool running, GPU not needed</Label>
        <Label x={20} y={165} anchor="start" size={11}>time →</Label>
      </Svg>
      <p className="mt-2 text-center text-sm text-soft">
        {mode === "chat" ? "One model call: read the prompt once, then stream the answer." : "Four model calls, three tool calls. Every model call starts by re-reading a longer history."}
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. The agent loop.
 * ------------------------------------------------------------------------- */
function Loop() {
  const steps = [
    { title: "Model call", text: "The model reads the task plus everything that has happened so far, and decides: answer now, or call a tool." },
    { title: "Tool call", text: "It writes a short, structured request, for example {\"tool\": \"search\", \"query\": \"…\"}. A program outside the model runs it. Meanwhile the GPU has nothing to do for this task." },
    { title: "Result appended", text: "The tool's output (a web page, a code error, a file) is pasted onto the end of the history. The context just got longer, often by thousands of tokens." },
    { title: "Model call again", text: "The model is called again with the whole, longer history. Almost all of it is identical to what it read last time." },
    { title: "Repeat, then answer", text: "This may loop a handful of times or dozens. Only the final call produces the answer the user sees." },
  ];
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={600} h={210} label="Agent loop: model call, tool call, result appended, model call again">
        <Box x={20} y={74} w={130} h={60} label="Model call" sub="read history, decide" tone="clay" fill active={s === 0 || s >= 3} />
        <Box x={235} y={14} w={130} h={56} label="Tool" sub="search · code · API" tone="teal" fill active={s === 1} />
        <Box x={235} y={138} w={130} h={56} label="History grows" sub="+ tool result" tone="blue" fill active={s === 2} />
        <Box x={450} y={74} w={130} h={60} label="Model call" sub="longer history" tone="clay" fill active={s >= 3} />
        <Arrow x1={150} y1={92} x2={233} y2={50} active={s >= 1} />
        <Arrow x1={300} y1={72} x2={300} y2={136} active={s >= 2} />
        <Arrow x1={367} y1={164} x2={448} y2={118} active={s >= 3} />
        <motion.path d="M 515 74 C 515 0, 85 0, 85 72" fill="none" stroke={palette.muted} strokeWidth={1.6} strokeDasharray="5 4" markerEnd="url(#arrow)" animate={{ opacity: s === 4 ? 1 : 0.15 }} />
        <Label x={300} y={207} size={12} tone={s === 1 ? "teal" : "muted"} bold={s === 1}>{s === 1 ? "GPU idle for this task while the tool runs" : s === 4 ? "loop until done" : ""}</Label>
      </Svg>
    )} />
  );
}

/* ----------------------------------------------------------------------------
 * 3. The context as a growing stack of blocks.
 * ------------------------------------------------------------------------- */
const BLOCKS: { label: string; tok: number; tone: Tone }[] = [
  { label: "System prompt + tool descriptions", tok: 2500, tone: "plum" },
  { label: "User's task", tok: 300, tone: "blue" },
  { label: "Model: call search", tok: 80, tone: "ochre" },
  { label: "Search results", tok: 3000, tone: "teal" },
  { label: "Model: call code runner", tok: 250, tone: "ochre" },
  { label: "Code output + error", tok: 1200, tone: "teal" },
  { label: "Model: fix and re-run", tok: 300, tone: "ochre" },
  { label: "Code output", tok: 800, tone: "teal" },
  { label: "Model: final answer", tok: 400, tone: "ochre" },
];
function ContextStack() {
  const steps = [
    { title: "Start", text: "Before the agent does anything, the context already holds a long system prompt and descriptions of every tool, plus the task." },
    { title: "First decision", text: "The model writes a short tool call: only about 80 tokens of output." },
    { title: "First tool result", text: "Search results come back: 3,000 tokens of input for the next call." },
    { title: "Second step", text: "Another short call, another big chunk of tool output." },
    { title: "Third step", text: "A fix and a re-run. Notice how small the yellow (model-written) slices are." },
    { title: "Final answer", text: "In total the model wrote about 1,000 tokens but had to read a context of almost 9,000, four separate times." },
  ];
  const upto = [2, 3, 4, 6, 8, 9];
  return (
    <Stepper steps={steps} render={(s) => {
      const n = upto[s];
      const total = BLOCKS.slice(0, n).reduce((a, b) => a + b.tok, 0);
      const scale = 230 / 8830;
      let y = 250;
      const written = BLOCKS.slice(0, n).filter((b) => b.tone === "ochre").reduce((a, b) => a + b.tok, 0);
      return (
        <Svg w={600} h={270} label="The context grows as tool results and model outputs are appended">
          {BLOCKS.slice(0, n).map((b, i) => {
            const h = Math.max(b.tok * scale, 10);
            y -= h;
            return (
              <motion.g key={i} initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
                <rect x={60} y={y} width={180} height={h - 1} rx={3} fill={palette[b.tone]} fillOpacity={0.45} stroke={palette[b.tone]} />
                <line x1={242} x2={268} y1={y + h / 2} y2={y + h / 2} stroke={palette.line} />
                <Label x={272} y={y + h / 2 + 4} anchor="start" size={11} tone="ink">{`${b.label} (${b.tok.toLocaleString("en-US")})`}</Label>
              </motion.g>
            );
          })}
          <Label x={150} y={266} size={12} tone="ink" bold>{`context: ${total.toLocaleString("en-US")} tokens`}</Label>
          <Label x={590} y={250} anchor="end" size={11} tone="ochre" bold>{`written by the model: ${written.toLocaleString("en-US")}`}</Label>
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 4. Prefix caching: work with and without.
 * ------------------------------------------------------------------------- */
function PrefixCache() {
  const [steps, setSteps] = useState(10);
  const [added, setAdded] = useState(1500);
  const base = 3000, out = 150;
  let noCache = 0, cache = base;
  const ctxs: number[] = [];
  for (let i = 0; i < steps; i++) {
    const ctx = base + i * (added + out);
    ctxs.push(ctx);
    noCache += ctx;
    if (i > 0) cache += added + out;
  }
  const W = 600, H = 180, L = 10, bw = (W - 2 * L) / 30;
  const maxCtx = base + 29 * (4000 + out);
  return (
    <div>
      <Svg w={W} h={H} label="Context length at each model call; the reused prefix is blue and the new part is red">
        {ctxs.map((c, i) => {
          const h = (c / maxCtx) * (H - 34);
          const nh = i === 0 ? h : ((added + out) / maxCtx) * (H - 34);
          return (
            <g key={i}>
              <motion.rect x={L + i * bw + 1} width={bw - 2} rx={2} fill={palette.blue} fillOpacity={0.35} initial={false} animate={{ y: H - 24 - h, height: h }} />
              <motion.rect x={L + i * bw + 1} width={bw - 2} rx={2} fill={palette.clay} fillOpacity={0.8} initial={false} animate={{ y: H - 24 - h, height: Math.min(h, nh) }} />
            </g>
          );
        })}
        <Label x={W / 2} y={H - 6} size={11}>one bar per model call · blue = prefix already seen · red = new tokens</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Agent steps" value={steps} min={1} max={30} onChange={setSteps} />
        <Slider label="Tool output per step" value={added} min={100} max={4000} step={100} onChange={setAdded} format={(v) => `${v} tok`} />
      </div>
      <Stats items={[
        ["Final context", `${fmt(base + (steps - 1) * (added + out))} tok`],
        ["Tokens prefilled, no cache", `${fmt(noCache)}`],
        ["With prefix cache", `${fmt(cache)}`],
        ["Work saved", `${((1 - cache / noCache) * 100).toFixed(0)}%`],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. KV cache size for long contexts.
 * ------------------------------------------------------------------------- */
const MODELS = {
  "8b": { name: "Llama 3 8B", layers: 32, kvHeads: 8, dim: 128 },
  "70b": { name: "Llama 3 70B", layers: 80, kvHeads: 8, dim: 128 },
} as const;
function KvSize() {
  const [m, setM] = useState<"8b" | "70b">("8b");
  const [ctx, setCtx] = useState(100);
  const spec = MODELS[m];
  const perTok = 2 * spec.layers * spec.kvHeads * spec.dim * 2; // K and V, FP16
  const bytes = perTok * ctx * 1000;
  return (
    <div>
      <Choice value={m} onChange={setM} options={[{ value: "8b", label: "Llama 3 8B" }, { value: "70b", label: "Llama 3 70B" }]} />
      <div className="mt-3"><Slider label="Context length" value={ctx} min={4} max={128} step={4} onChange={setCtx} format={(v) => `${v}k tokens`} /></div>
      <div className="mt-4">
        <Bars max={80e9} format={(v) => fmt(v, "B")} items={[
          { label: `KV cache for one ${ctx}k-token agent session`, value: bytes, tone: "clay", note: `${(perTok / 1024).toFixed(0)} KiB per token × ${ctx}k tokens (FP16)` },
          { label: "Whole memory of one 80 GB GPU", value: 80e9, tone: "blue" },
        ]} />
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Latency compounds across steps.
 * ------------------------------------------------------------------------- */
function Compound() {
  const [n, setN] = useState(15);
  const [tool, setTool] = useState(2);
  const ttft = 0.6, outTok = 150, tpot = 0.025;
  const model = n * (ttft + outTok * tpot);
  const tools = (n - 1) * tool;
  const p99 = 1 - 0.99 ** n;
  return (
    <div>
      <div className="space-y-2"><Slider label="Model calls" value={n} min={1} max={50} onChange={setN} />
      <Slider label="Seconds per tool call" value={tool} min={0} max={10} step={0.5} onChange={setTool} format={(v) => `${v} s`} /></div>
      <div className="mt-4">
        <Bars format={(v) => `${v.toFixed(0)} s`} max={Math.max(60, model + tools)} items={[
          { label: "Time in the model", value: model, tone: "clay", note: "each call: ~0.6 s to first token + 150 tokens at 25 ms each" },
          { label: "Time in tools", value: tools, tone: "teal" },
          { label: "Total task time", value: model + tools, tone: "ink" as Tone },
        ]} />
      </div>
      <Stats items={[["Chance at least one call is a slow (top 1%) outlier", `${(p99 * 100).toFixed(0)}%`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 7. Where does the KV cache wait during a tool call?
 * ------------------------------------------------------------------------- */
function WhereToPark() {
  const [opt, setOpt] = useState<"keep" | "offload" | "drop">("keep");
  const info = {
    keep: { title: "Keep it on the GPU", good: "Next call starts instantly", bad: "Occupies scarce GPU memory while doing nothing", y: 40, tone: "clay" as Tone },
    offload: { title: "Move it to CPU memory or SSD", good: "Frees GPU memory for other users", bad: "Must be copied back (seconds for many GB)", y: 110, tone: "ochre" as Tone },
    drop: { title: "Throw it away", good: "Costs no memory", bad: "Next call must re-read the whole history (full prefill)", y: 180, tone: "plum" as Tone },
  }[opt];
  return (
    <div>
      <Choice value={opt} onChange={setOpt} options={[{ value: "keep", label: "Keep" }, { value: "offload", label: "Offload" }, { value: "drop", label: "Drop" }]} />
      <Svg w={600} h={230} label="Memory tiers where an idle KV cache can wait"><g transform="translate(150 0)">
        <Box x={20} y={24} w={170} h={50} label="GPU memory (HBM)" sub="fast, tens of GB, shared" tone="clay" fill active={opt === "keep"} />
        <Box x={20} y={94} w={170} h={50} label="CPU memory (DRAM)" sub="slower, hundreds of GB" tone="ochre" fill active={opt === "offload"} />
        <Box x={20} y={164} w={170} h={50} label="SSD / network storage" sub="slowest, TBs" tone="line" active={opt === "offload"} />
        <motion.g animate={{ y: info.y - 40 }} transition={{ type: "spring", stiffness: 120, damping: 16 }}>
          <rect x={210} y={34} width={90} height={30} rx={6} fill={palette.plum} fillOpacity={opt === "drop" ? 0.1 : 0.35} stroke={palette.plum} strokeDasharray={opt === "drop" ? "4 3" : undefined} />
          <text x={255} y={54} textAnchor="middle" fontSize={11} fontWeight={600} fill={palette.ink}>{opt === "drop" ? "gone" : "KV cache"}</text>
        </motion.g>
        </g>
      </Svg>
      <div className="mt-2 rounded-xl bg-sunken p-4 text-sm leading-relaxed text-soft">
        <div className="font-semibold text-ink">{info.title}</div>
        <div style={{ color: palette.sage }}>+ {info.good}</div>
        <div style={{ color: palette.clay }}>− {info.bad}</div>
      </div>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        You can now design a service for a chatbot. But every plan so far pictured inference as one question in, one answer out. This last lesson of the part looks at workloads with a different shape, and asks what each one does to the plan. More and more AI use no longer looks like that. An{" "}
        <strong>agent</strong> is a model that works on a task in steps: it thinks, uses a tool (searches the web, runs code, reads a file,
        calls an API), looks at the result, and goes again, sometimes dozens of times, before it answers. To the hardware and the serving
        software, this is a very different workload, and by the end of this chapter you will be able to say why.
      </p>

      <h2>A chatbot answers; an agent works</h2>
      <Analogy>
        <p>
          Asking a chatbot is like asking a librarian a question across the desk: they think, then talk. Using an agent is like hiring a research
          assistant. They walk to the shelves, read, come back, scribble notes, run to the computer, read the notes again, and only at the end
          hand you a report. Most of their time is spent <em>between</em> bursts of thinking, and each burst starts with re-reading a growing pile of notes.
        </p>
      </Analogy>
      <Figure title="An agent works in short bursts" caption="Toggle between a single chat turn and an agent task. The agent's work is chopped into many model calls separated by tool time.">
        <Timeline />
      </Figure>

      <h2>The agent loop</h2>
      <p>
        Under the hood, the model is not "running continuously". Each step is a completely separate model call. The only memory between steps is
        the text of the history, which gets sent in again, a little longer each time.
      </p>
      <Figure title="Every step reads the whole story again" caption="Step through one loop. Each pass is a fresh model call over a longer history.">
        <Loop />
      </Figure>

      <h2>The context is a growing pile, mostly input</h2>
      <p>
        Remember the two phases: prefill reads the whole input at once, and decode writes the output one token at a time. A chatbot reads a short question and writes a long answer. An agent
        is the other way round: it reads enormous contexts (tool outputs are long) and writes short tool calls.
      </p>
      <Figure title="The history keeps growing" caption="Step through one agent task and watch the context pile up. Yellow slices are what the model writes; everything else it has to read.">
        <ContextStack />
      </Figure>
      <Picture>
        <p>
          Picture an agent&apos;s context as a stack of paper that only grows. Every model call reads the whole stack from the bottom.
          The model&apos;s own contributions are thin slips; tool results are thick reports.
        </p>
      </Picture>

      <h2>Don&apos;t re-read what you already read: prefix caching</h2>
      <p>
        Here is the waste: call 7 contains everything call 6 contained, plus a bit. Without help, the server re-processes the entire history
        each time. Count it for ten calls that start at 3,000 tokens and grow by 1,000 each time: 3,000 + 4,000 + … + 12,000 = 75,000 tokens read,
        for a history that is only 12,000 tokens long. The total grows roughly with the <em>square</em> of the number of steps.
      </p>
      <p>
        <em>Prefix and radix caching</em> showed the cure: keep the KV cache of the shared beginning and prefill only what is new. Then the same ten calls read 12,000 tokens in all.
        It works only while nothing earlier in the history changes, so a well-built agent adds to the end and never edits the middle.
      </p>
      <Figure title="A cache saves most of the reading" caption="Illustrative: a 3,000-token starting prompt, 150 model-written tokens per step, plus the tool output you choose.">
        <PrefixCache />
      </Figure>

      <h2>The price: memory that waits</h2>
      <p>
        Caching swaps computation for memory. The KV cache for a long agent session is large. For a model like Llama 3 8B it is
        about 128 KiB per token in FP16; for Llama 3 70B about 320 KiB per token. Slide the context up and compare it with a whole GPU:
      </p>
      <Figure title="One long session fills gigabytes" caption="KV cache for one session = 2 (K and V) × layers × KV heads × head size × 2 bytes, per token. Both models use 8 KV heads of size 128.">
        <KvSize />
      </Figure>
      <p>
        A single long session on a 70B model can need tens of gigabytes, and a server wants to run many sessions at once. Worse, during a tool call
        that memory sits idle. The server has to decide where it waits:
      </p>
      <Figure title="Where should the cache wait?" caption="Pick a strategy. Real serving systems mix all three, depending on how soon the next call is expected.">
        <WhereToPark />
      </Figure>

      <h2>Latency adds up, and so does bad luck</h2>
      <p>
        A chat user waits for one model call. An agent user waits for all of them, plus every tool. If each call has a 1% chance of being a slow
        outlier (a busy server, a long queue), then over many calls a slow one becomes almost certain. Small per-call delays that nobody would notice in chat become the
        whole story for agents.
      </p>
      <Figure title="Many steps make a slow one likely" caption="Rough numbers for a mid-size model. Total time grows with every step; the chance of hitting at least one slow call grows too.">
        <Compound />
      </Figure>

      <h2>What changes for the system</h2>
      <DataTable
        head={["Property", "Chat", "Agent", "Effect on the system"]}
        rows={[
          ["Model calls per task", "1", "Often 5–50+", "Latency multiplies; slow outliers compound"],
          ["Context length", "Hundreds to thousands of tokens", "Tens to hundreds of thousands", "Large KV caches, long prefills"],
          ["Read : write ratio", "Balanced or write-heavy", "Heavily read-dominated", "Prefill cost matters more than decode"],
          ["Gaps between calls", "None", "Seconds of tool time", "Idle KV cache must be kept, moved or recomputed"],
          ["Output format", "Free text", "Structured tool calls (JSON)", "Constrained decoding, parsing errors cost a retry"],
          ["Routing", "Any server will do", "Best on the server that holds its cache", "Cache-aware scheduling"],
        ]}
      />
      <Callout>
        Agents shift the pressure from "write tokens fast" to <strong>read long contexts, hold big KV caches and reuse them</strong>. Batching,
        memory tiers and request routing all get redesigned because of it. The earlier lessons of this part covered those serving techniques; agents push all of them at once.
      </Callout>
      <Callout kind="warn" title="Simplification">
        The prefix-cache figure assumes every call hits the cache perfectly. In practice caches get evicted, histories get edited or summarised,
        and tool results inserted mid-context break reuse from that point on.
      </Callout>

      <Quiz
        q="An agent's 10th model call has a 40,000-token context, of which 39,000 tokens were in the 9th call. With prefix caching, how many tokens must be prefilled?"
        choices={["40,000", "39,000", "About 1,000", "0"]}
        answer={2}
        explain="The KV cache for the shared 39,000-token prefix is reused; only the roughly 1,000 new tokens need to be processed."
      />
      <Quiz
        q="Why is an agent workload 'read-heavy' compared with a chatbot?"
        choices={["Agents use bigger models", "Tool results are long inputs, while the model's own outputs (tool calls) are short", "Agents decode faster", "Agents don't use a KV cache"]}
        answer={1}
        explain="Each step adds thousands of tokens of tool output that must be read, but the model writes only short structured calls."
      />

      <Recap items={[
        <>An agent is a loop of separate model calls interleaved with tool calls; the only state carried between them is the growing history.</>,
        <>Agent contexts are long and mostly input, so prefill (reading) dominates over decode (writing).</>,
        <>Prefix caching reuses the KV cache of the shared history, saving most of the repeated work, as long as the prefix does not change.</>,
        <>The cost is memory: tens of GB of KV cache per long session, which must be kept, offloaded or dropped while tools run.</>,
        <>Latency and tail risk compound across many calls, so per-call delays matter far more than in chat.</>,
      ]} />
      <p>Next: <em>Reasoning models and test-time compute</em>, the opposite shape: instead of reading a lot over many calls, they write a lot inside a single one.</p>
    </>
  );
}
