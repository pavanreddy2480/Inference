"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Stepper, Svg, Box, Arrow, Label, Slider, Code, palette, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Term,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * 1. The map: one request's journey through the two processes.
 * ------------------------------------------------------------------------- */
const STOPS: { title: string; text: React.ReactNode; at: [number, number] }[] = [
  { title: "The app sends an HTTP request", at: [40, 155], text: <>Your app POSTs JSON to <code>/v1/chat/completions</code> with <code>&quot;stream&quot;: true</code>. Nothing has touched the GPU yet.</> },
  { title: "API server: check and template", at: [195, 90], text: <>A web server (FastAPI in vLLM) checks the fields, then wraps the chat messages in the model&apos;s <em>chat template</em>, the exact text format the model was fine-tuned on.</> },
  { title: "Tokenizer: text becomes numbers", at: [195, 160], text: <>The templated text is split into token IDs. This is plain CPU work, done in the frontend process so it never blocks the GPU loop.</> },
  { title: "Hand-off to the engine core", at: [407, 90], text: <>The token IDs travel over a local socket to a separate process, the <strong>engine core</strong>, and join the scheduler&apos;s <em>waiting</em> queue.</> },
  { title: "KV block manager reserves memory", at: [562, 90], text: <>Before the request may run, the scheduler asks the block manager for enough fixed-size KV blocks to hold this step&apos;s tokens. No memory, no admission.</> },
  { title: "Model runner: one forward pass for the whole batch", at: [562, 190], text: <>The runner packs every scheduled request into one batch, copies the inputs to the GPU and runs the model. Decode batches replay a pre-recorded CUDA graph.</> },
  { title: "Sampler picks each request's next token", at: [407, 190], text: <>The GPU returns one row of logits per request. The sampler applies that request&apos;s own temperature, top-p and other settings and draws one token ID each.</> },
  { title: "Back out: detokenize and stream", at: [195, 230], text: <>The new token ID goes back to the frontend, which turns it into text and pushes it to the app as a server-sent event. Meanwhile the request rejoins the scheduler for its next step.</> },
];

function Journey() {
  return (
    <Stepper steps={STOPS} render={(s) => {
      const on = (k: number) => s === k;
      return (
        <Svg w={660} h={290} label="A request's path: app, API server, tokenizer, scheduler, KV block manager, model runner, sampler, detokenizer, back to the app">
          <rect x={90} y={26} width={210} height={250} rx={14} fill="none" stroke={palette.line} strokeDasharray="5 4" />
          <Label x={195} y={18} size={11} bold>Frontend process (CPU)</Label>
          <rect x={320} y={26} width={330} height={250} rx={14} fill="none" stroke={palette.line} strokeDasharray="5 4" />
          <Label x={485} y={18} size={11} bold>Engine core process (CPU drives GPU)</Label>

          <Box x={8} y={120} w={64} h={70} label="App" sub="client" tone="teal" fill active={s === 0 || s === 7} size={12} />
          <Box x={105} y={65} w={180} h={50} label="API server" sub="validate · chat template" tone="blue" fill active={on(1)} size={12} />
          <Box x={105} y={135} w={180} h={50} label="Tokenizer" sub="text → token IDs" tone="blue" fill active={on(2)} size={12} />
          <Box x={105} y={205} w={180} h={50} label="Detokenizer + stream" sub="IDs → text → SSE" tone="blue" fill active={on(7)} size={12} />
          <Box x={335} y={65} w={145} h={50} label="Scheduler" sub="who runs this step" tone="plum" fill active={on(3)} size={12} />
          <Box x={490} y={65} w={145} h={50} label="KV block manager" sub="paged memory" tone="ochre" fill active={on(4)} size={12} />
          <Box x={490} y={165} w={145} h={50} label="Model runner" sub="forward pass on GPU" tone="clay" fill active={on(5)} size={12} />
          <Box x={335} y={165} w={145} h={50} label="Sampler" sub="logits → token ID" tone="clay" fill active={on(6)} size={12} />

          <Arrow x1={72} y1={140} x2={103} y2={100} active={s >= 1} />
          <Arrow x1={195} y1={115} x2={195} y2={133} active={s >= 2} />
          <Arrow x1={285} y1={160} x2={333} y2={102} active={s >= 3} />
          <Label x={318} y={148} size={11}>socket</Label>
          <Arrow x1={480} y1={90} x2={488} y2={90} active={s >= 4} />
          <Arrow x1={562} y1={115} x2={562} y2={163} active={s >= 5} />
          <Arrow x1={490} y1={190} x2={482} y2={190} active={s >= 6} />
          <Arrow x1={335} y1={200} x2={287} y2={228} active={s >= 7} />
          <Arrow x1={105} y1={230} x2={74} y2={180} active={s >= 7} />
          <motion.path d="M 392 165 L 392 117" fill="none" stroke={palette.plum} strokeWidth={1.8} strokeDasharray="4 3" markerEnd="url(#arrow)"
            animate={{ opacity: s === 7 ? 1 : 0.2 }} />
          <Label x={420} y={146} size={11} tone={s === 7 ? "plum" : "muted"}>next step</Label>

          <motion.circle r={8} fill={palette.clay} stroke="var(--card-strong)" strokeWidth={2} initial={false}
            animate={{ cx: STOPS[s].at[0], cy: STOPS[s].at[1] - (s === 0 ? 0 : 30) }} transition={{ duration: 0.6, ease: "easeInOut" }} />
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 2. Chat template and tokens.
 * ------------------------------------------------------------------------- */
const TOKS: { t: string; id?: number; special?: boolean }[] = [
  { t: "<|begin_of_text|>", id: 128000, special: true }, { t: "<|start_header_id|>", id: 128006, special: true }, { t: "user" },
  { t: "<|end_header_id|>", id: 128007, special: true }, { t: "⏎⏎" }, { t: "Write" }, { t: " a" }, { t: " ha" }, { t: "iku" },
  { t: " about" }, { t: " GPUs" }, { t: "<|eot_id|>", id: 128009, special: true }, { t: "<|start_header_id|>", id: 128006, special: true },
  { t: "assistant" }, { t: "<|end_header_id|>", id: 128007, special: true }, { t: "⏎⏎" },
];

function TemplateView() {
  const [v, setV] = useState<"json" | "text" | "tokens">("json");
  const box = "rounded-xl bg-sunken p-4 font-mono text-[13px] leading-6 text-ink whitespace-pre-wrap break-words";
  return (
    <div>
      <Choice value={v} onChange={setV} options={[{ value: "json", label: "1. What the app sends" }, { value: "text", label: "2. After the chat template" }, { value: "tokens", label: "3. Token IDs" }]} />
      <div className="mt-4 min-h-[150px]">
        {v === "json" && (
          <div className={box}>{`{"model": "llama-3.1-8b-instruct",
 "messages": [{"role": "user", "content": "Write a haiku about GPUs"}],
 "max_tokens": 60, "temperature": 0.7, "stream": true}`}</div>
        )}
        {v === "text" && (
          <div className={box}>
            <span style={{ color: palette.plum }}>{"<|begin_of_text|><|start_header_id|>"}</span>user<span style={{ color: palette.plum }}>{"<|end_header_id|>"}</span>
            {"\n\nWrite a haiku about GPUs"}<span style={{ color: palette.plum }}>{"<|eot_id|><|start_header_id|>"}</span>assistant<span style={{ color: palette.plum }}>{"<|end_header_id|>"}</span>{"\n\n"}
          </div>
        )}
        {v === "tokens" && (
          <div className="flex flex-wrap gap-1.5">
            {TOKS.map((k, i) => (
              <motion.span key={i} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}
                className="rounded-md border px-1.5 py-0.5 font-mono text-xs"
                style={{ borderColor: k.special ? palette.plum : palette.line, background: k.special ? "color-mix(in srgb, var(--plum) 12%, transparent)" : "var(--card)", color: "var(--ink)" }}>
                {k.t}{k.id !== undefined && <span className="ml-1 text-muted">{k.id}</span>}
              </motion.span>
            ))}
          </div>
        )}
      </div>
      <Stats items={[["Characters the user typed", "24"], ["Tokens the model reads", `${TOKS.length}`], ["Of which template tokens", `${TOKS.filter((k) => k.special || k.t === "user" || k.t === "assistant" || k.t === "⏎⏎").length}`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3 + 4. A tiny engine: scheduler with a token budget, paged KV blocks.
 * ------------------------------------------------------------------------- */
type Req = { id: string; tone: Tone; arrive: number; prompt: number; out: number };
const REQS: Req[] = [
  { id: "A", tone: "clay", arrive: 0, prompt: 6, out: 4 },
  { id: "B", tone: "blue", arrive: 1, prompt: 9, out: 3 },
  { id: "C", tone: "sage", arrive: 2, prompt: 3, out: 4 },
  { id: "D", tone: "plum", arrive: 3, prompt: 5, out: 2 },
];
const BUDGET = 8, BLOCK = 4, NBLOCKS = 10;
type RState = { fed: number; gen: number; blocks: number[]; status: "not yet" | "waiting" | "prefill" | "decode" | "done" };
type Snap = { reqs: RState[]; slots: { r: number; kind: "P" | "D" }[]; freed: number[] };

function simulate(): Snap[] {
  const st: RState[] = REQS.map(() => ({ fed: 0, gen: 0, blocks: [], status: "not yet" }));
  const free = Array.from({ length: NBLOCKS }, (_, i) => i);
  const snaps: Snap[] = [];
  for (let step = 0; step < 6; step++) {
    REQS.forEach((r, i) => { if (r.arrive === step) st[i].status = "waiting"; });
    let budget = BUDGET;
    const slots: Snap["slots"] = [];
    const add = new Array(REQS.length).fill(0);
    st.forEach((s, i) => { if (s.status === "decode" && budget > 0) { add[i] = 1; budget--; slots.push({ r: i, kind: "D" }); } });
    st.forEach((s, i) => {
      if ((s.status === "prefill" || s.status === "waiting") && budget > 0) {
        const n = Math.min(budget, REQS[i].prompt - s.fed);
        add[i] = n; budget -= n;
        for (let k = 0; k < n; k++) slots.push({ r: i, kind: "P" });
      }
    });
    const freed: number[] = [];
    st.forEach((s, i) => {
      if (!add[i]) return;
      const wasDecode = s.status === "decode";
      s.fed += add[i];
      const need = Math.ceil(s.fed / BLOCK);
      while (s.blocks.length < need) { free.sort((a, b) => a - b); s.blocks.push(free.shift()!); }
      if (wasDecode) s.gen++;
      else if (s.fed === REQS[i].prompt) { s.gen = 1; s.status = "decode"; }
      else s.status = "prefill";
    });
    const snapReqs = st.map((s) => ({ ...s, blocks: [...s.blocks] }));
    st.forEach((s, i) => {
      if (s.status === "decode" && s.gen >= REQS[i].out) { s.status = "done"; freed.push(...s.blocks); free.push(...s.blocks); s.blocks = []; }
    });
    snaps.push({ reqs: snapReqs.map((s, i) => ({ ...s, status: st[i].status === "done" && s.status === "decode" ? "done" : s.status })), slots, freed });
  }
  return snaps;
}
const SNAPS = simulate();

const SCHED_STEPS = [
  { title: "Step 1: A arrives alone", text: <>A&apos;s whole 6-token prompt fits in the 8-token budget, so it is prefilled in one go. The step that finishes a prompt also produces the first output token.</> },
  { title: "Step 2: B arrives while A decodes", text: <>Running requests are served first: A gets its 1 decode token. That leaves 7 tokens of budget, so B&apos;s 9-token prompt is <em>chunked</em>: 7 tokens now, 2 later.</> },
  { title: "Step 3: C arrives", text: <>A decodes (1), B finishes its prompt (2) and gets its first token, and C&apos;s whole 3-token prompt fits in what is left. Three requests in three different phases share one forward pass.</> },
  { title: "Step 4: A finishes, D slips in", text: <>A, B and C decode one token each, leaving 5 tokens for D&apos;s full prompt. A reaches its 4th output token and leaves; its memory is freed at the end of the step.</> },
  { title: "Step 5: B and D finish", text: <>Only three decode tokens in an 8-token budget. Real engines have budgets of thousands of tokens and hundreds of requests, so the budget is rarely this empty.</> },
  { title: "Step 6: C finishes", text: <>The last request leaves. The engine goes idle until something new arrives. Notice that no request ever waited for another to finish: each step was rebuilt from scratch.</> },
];

const STATUS_TONE: Record<RState["status"], Tone> = { "not yet": "muted", waiting: "ochre", prefill: "clay", decode: "sage", done: "muted" };

function SchedulerSim() {
  return (
    <Stepper steps={SCHED_STEPS} render={(s) => {
      const snap = SNAPS[s];
      return (
        <Svg w={640} h={300} label="Scheduler step: an 8-token budget filled with decode tokens first, then prompt chunks; progress of four requests">
          <Label x={20} y={22} anchor="start" size={12} tone="ink" bold>{`This step's token budget (${BUDGET} tokens)`}</Label>
          {Array.from({ length: BUDGET }).map((_, k) => {
            const sl = snap.slots[k];
            return (
              <g key={k}>
                <motion.rect x={20 + k * 74} y={32} width={70} height={40} rx={6} initial={false}
                  animate={{ fill: sl ? palette[REQS[sl.r].tone] : palette.sunken, fillOpacity: sl ? (sl.kind === "D" ? 0.75 : 0.35) : 1 }}
                  stroke={sl ? palette[REQS[sl.r].tone] : palette.line} />
                <text x={55 + k * 74} y={57} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.ink}>{sl ? `${REQS[sl.r].id} ${sl.kind === "D" ? "decode" : "prompt"}` : "empty"}</text>
              </g>
            );
          })}
          <Label x={20} y={104} anchor="start" size={11}>request</Label>
          <Label x={90} y={104} anchor="start" size={11}>prompt read</Label>
          <Label x={330} y={104} anchor="start" size={11}>tokens written</Label>
          <Label x={520} y={104} anchor="start" size={11}>status</Label>
          {REQS.map((r, i) => {
            const st = snap.reqs[i];
            const y = 116 + i * 44;
            const pr = Math.min(st.fed, r.prompt);
            return (
              <g key={r.id}>
                <text x={36} y={y + 21} textAnchor="middle" fontSize={14} fontWeight={700} fill={palette[r.tone]}>{r.id}</text>
                <Label x={52} y={y + 21} anchor="start" size={11}>{`t=${r.arrive}`}</Label>
                {Array.from({ length: r.prompt }).map((_, k) => (
                  <motion.rect key={k} x={90 + k * 24} y={y + 6} width={20} height={22} rx={3} initial={false}
                    animate={{ fill: k < pr ? palette[r.tone] : palette.sunken, fillOpacity: k < pr ? 0.35 : 1 }} stroke={palette.line} strokeWidth={0.8} />
                ))}
                {Array.from({ length: r.out }).map((_, k) => (
                  <motion.rect key={k} x={330 + k * 24} y={y + 6} width={20} height={22} rx={3} initial={false}
                    animate={{ fill: k < st.gen ? palette[r.tone] : palette.sunken, fillOpacity: k < st.gen ? 0.8 : 1 }} stroke={palette.line} strokeWidth={0.8} />
                ))}
                <text x={520} y={y + 21} fontSize={12} fontWeight={600} fill={palette[STATUS_TONE[st.status]]}>{st.status === "decode" ? "decoding" : st.status === "prefill" ? "prompt half-read" : st.status}</text>
              </g>
            );
          })}
        </Svg>
      );
    }} />
  );
}

function KvSim() {
  return (
    <Stepper steps={SCHED_STEPS.map((x) => ({ title: x.title }))} render={(s) => {
      const snap = SNAPS[s];
      const owner = new Map<number, { r: number; j: number }>();
      snap.reqs.forEach((st, i) => st.blocks.forEach((b, j) => owner.set(b, { r: i, j })));
      return (
        <div>
          <Svg w={640} h={250} label="Ten KV blocks of four token slots each, coloured by the request that owns them, plus each request's block table">
            <Label x={20} y={20} anchor="start" size={12} tone="ink" bold>GPU KV memory: 10 blocks × 4 token slots</Label>
            {Array.from({ length: NBLOCKS }).map((_, b) => {
              const o = owner.get(b);
              const x = 20 + (b % 5) * 122, y = 34 + Math.floor(b / 5) * 70;
              const filled = o ? Math.min(BLOCK, snap.reqs[o.r].fed - o.j * BLOCK) : 0;
              const freedNow = snap.freed.includes(b);
              return (
                <g key={b}>
                  <rect x={x} y={y} width={112} height={56} rx={8} fill={palette.card} stroke={freedNow ? palette.ochre : palette.line} strokeWidth={freedNow ? 2 : 1} strokeDasharray={freedNow ? "4 3" : undefined} />
                  {Array.from({ length: BLOCK }).map((_, k) => (
                    <motion.rect key={k} x={x + 6 + k * 26} y={y + 8} width={22} height={24} rx={3} initial={false}
                      animate={{ fill: o && k < filled ? palette[REQS[o.r].tone] : palette.sunken, fillOpacity: o && k < filled ? 0.6 : 1 }} stroke={palette.line} strokeWidth={0.6} />
                  ))}
                  <text x={x + 56} y={y + 48} textAnchor="middle" fontSize={11} fill={o ? palette[REQS[o.r].tone] : palette.muted} fontWeight={o ? 600 : 400}>
                    {o ? `#${b} · ${REQS[o.r].id}` : freedNow ? `#${b} · freed` : `#${b} · free`}
                  </text>
                </g>
              );
            })}
            <Label x={20} y={196} anchor="start" size={12} tone="ink" bold>Block tables</Label>
            {REQS.map((r, i) => {
              const st = snap.reqs[i];
              const txt = st.blocks.length ? `[${st.blocks.join(", ")}]` : st.status === "done" ? "done" : "–";
              return (
                <g key={r.id}>
                  <text x={20 + i * 155} y={222} fontSize={13} fontWeight={700} fill={palette[r.tone]}>{r.id}</text>
                  <text x={36 + i * 155} y={222} fontSize={12} fill={palette.ink}>{`→ ${txt}`}</text>
                </g>
              );
            })}
            <Label x={20} y={244} anchor="start" size={11}>dashed orange border = returned to the free list at the end of this step</Label>
          </Svg>
        </div>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 5. Padding to a captured CUDA graph size.
 * ------------------------------------------------------------------------- */
const CAPTURED = [1, 2, 4, 8, 16, 24, 32, 40, 48, 56, 64];
function GraphPadding() {
  const [b, setB] = useState(37);
  const p = CAPTURED.find((c) => c >= b) ?? b;
  const cols = 16, cell = 36;
  return (
    <div>
      <Svg w={600} h={190} label="Batch slots: real requests and padding up to the nearest captured graph size">
        {Array.from({ length: 64 }).map((_, k) => {
          const x = 12 + (k % cols) * cell, y = 10 + Math.floor(k / cols) * 40;
          const kind = k < b ? "real" : k < p ? "pad" : "none";
          return (
            <motion.rect key={k} x={x} y={y} width={cell - 4} height={32} rx={5} initial={false}
              animate={{ fill: kind === "real" ? palette.clay : kind === "pad" ? palette.ochre : palette.sunken, fillOpacity: kind === "real" ? 0.6 : kind === "pad" ? 0.25 : 1 }}
              stroke={kind === "pad" ? palette.ochre : palette.line} strokeDasharray={kind === "pad" ? "3 2" : undefined} />
          );
        })}
        <Label x={300} y={186} size={11}>{`captured sizes: ${CAPTURED.join(", ")} …`}</Label>
      </Svg>
      <div className="mt-3"><Slider label="Requests decoding" value={b} min={1} max={64} onChange={setB} /></div>
      <Stats items={[["Real requests", `${b}`], ["Graph replayed", `batch ${p}`], ["Padding slots", `${p - b}`], ["Extra time (memory-bound)", p === b ? "0%" : "≈ 0–1%"]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Eager launches vs graph replay.
 * ------------------------------------------------------------------------- */
const MODELS = {
  "1b": { name: "Llama 3.2 1B", gpuMs: 0.75, kernels: 200 },
  "8b": { name: "Llama 3.1 8B", gpuMs: 4.8, kernels: 400 },
} as const;
function EagerVsGraph() {
  const [m, setM] = useState<"1b" | "8b">("1b");
  const [us, setUs] = useState(10);
  const M = MODELS[m];
  const cpuEager = (M.kernels * us) / 1000;
  const eagerStep = Math.max(cpuEager, M.gpuMs) + 0.02;
  const graphStep = M.gpuMs + 0.03;
  const W = 520, X0 = 100, maxT = Math.max(eagerStep, 2.2, M.gpuMs * 1.15);
  const sx = (t: number) => X0 + (t / maxT) * W;
  const lane = (y: number, label: string, x1: number, x2: number, tone: Tone, op = 0.55) => (
    <g>
      <Label x={X0 - 8} y={y + 16} anchor="end" size={11}>{label}</Label>
      <rect x={X0} y={y} width={W} height={24} rx={4} fill={palette.sunken} />
      <motion.rect y={y} height={24} rx={4} fill={palette[tone]} fillOpacity={op} initial={false} animate={{ x: x1, width: Math.max(2, x2 - x1) }} transition={{ duration: 0.4 }} />
    </g>
  );
  return (
    <div>
      <Choice value={m} onChange={setM} options={[{ value: "1b", label: "Llama 3.2 1B" }, { value: "8b", label: "Llama 3.1 8B" }]} />
      <Svg w={640} h={200} label="Timelines of one decode step: CPU launching kernels one by one versus replaying a CUDA graph">
        <Label x={20} y={20} anchor="start" size={12} tone="ink" bold>Eager: the CPU launches every kernel</Label>
        {lane(30, "CPU", sx(0), sx(cpuEager), "plum")}
        {lane(58, "GPU busy", sx(0.01), sx(Math.max(cpuEager, M.gpuMs)), "clay", cpuEager > M.gpuMs ? 0.25 : 0.55)}
        <Label x={20} y={112} anchor="start" size={12} tone="ink" bold>CUDA graph: one launch replays them all</Label>
        {lane(122, "CPU", sx(0), sx(0.03), "plum")}
        {lane(150, "GPU busy", sx(0.03), sx(graphStep), "clay")}
        {[0, 1, 2, 3, 4, 5].filter((t) => t <= maxT).map((t) => (
          <g key={t}><line x1={sx(t)} x2={sx(t)} y1={178} y2={184} stroke={palette.line} /><Label x={sx(t)} y={196} size={11}>{`${t} ms`}</Label></g>
        ))}
      </Svg>
      <div className="mt-3"><Slider label="CPU cost per launch" value={us} min={2} max={20} onChange={setUs} format={(v) => `${v} µs`} /></div>
      <Stats items={[
        ["GPU work per step", `${M.gpuMs.toFixed(2)} ms`],
        ["Eager step", `${eagerStep.toFixed(2)} ms`],
        ["Graph step", `${graphStep.toFixed(2)} ms`],
        ["GPU busy, eager", `${Math.round((M.gpuMs / eagerStep) * 100)}%`],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 7. Incremental detokenization.
 * ------------------------------------------------------------------------- */
const DETOK: { tok: string; bytes: string; held: string; sent: string; note: string }[] = [
  { tok: "Sil", bytes: "53 69 6C", held: "", sent: "Sil", note: "Complete characters: send at once." },
  { tok: "icon", bytes: "69 63 6F 6E", held: "", sent: "icon", note: "Send." },
  { tok: " hums", bytes: "20 68 75 6D 73", held: "", sent: " hums", note: "Send." },
  { tok: " ⚡ (part 1)", bytes: "20 E2", held: "E2", sent: " ", note: "E2 starts a 3-byte character. Decoding it alone gives �, so hold it back." },
  { tok: "⚡ (part 2)", bytes: "9A A1", held: "", sent: "⚡", note: "E2 9A A1 is ⚡. Now it can be sent." },
  { tok: "⏎", bytes: "0A", held: "⏎", sent: "", note: "Could be the start of the stop string ⏎⏎. Hold it." },
  { tok: "⏎", bytes: "0A", held: "", sent: "", note: "Stop string matched: finish with reason \"stop\" and send nothing more." },
];
function Detok() {
  return (
    <Stepper steps={DETOK.map((d, i) => ({ title: `Token ${i + 1}: ${d.tok}`, text: d.note }))} render={(s) => {
      const streamed = DETOK.slice(0, s + 1).map((d) => d.sent).join("");
      return (
        <Svg w={640} h={220} label="Tokens arriving, bytes held back, and text actually streamed to the user">
          <Label x={20} y={22} anchor="start" size={12} tone="ink" bold>Token IDs from the sampler</Label>
          {DETOK.map((d, i) => (
            <motion.g key={i} animate={{ opacity: i <= s ? 1 : 0.15 }}>
              <rect x={20 + i * 86} y={32} width={80} height={44} rx={6} fill={palette.clay} fillOpacity={i === s ? 0.3 : 0.12} stroke={palette.clay} />
              <text x={60 + i * 86} y={51} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.ink}>{d.tok.replace(/ \(part \d\)/, "")}</text>
              <text x={60 + i * 86} y={68} textAnchor="middle" fontSize={11} fill={palette.muted} fontFamily="var(--font-mono)">{d.bytes}</text>
            </motion.g>
          ))}
          <Label x={20} y={108} anchor="start" size={12} tone="ink" bold>Held back</Label>
          <rect x={120} y={92} width={160} height={26} rx={5} fill={palette.ochre} fillOpacity={DETOK[s].held ? 0.25 : 0.05} stroke={palette.ochre} />
          <text x={200} y={110} textAnchor="middle" fontSize={12} fill={palette.ink} fontFamily="var(--font-mono)">{DETOK[s].held || "(nothing)"}</text>
          <Label x={20} y={152} anchor="start" size={12} tone="ink" bold>Streamed to the app</Label>
          <rect x={20} y={162} width={600} height={34} rx={6} fill={palette.sage} fillOpacity={0.12} stroke={palette.sage} />
          <text x={32} y={184} fontSize={15} fill={palette.ink}>{streamed}<tspan fill={palette.muted}>▍</tspan></text>
          <Label x={20} y={214} anchor="start" size={11}>byte values are real UTF-8; how this tokenizer splits the words is illustrative</Label>
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 8. CPU and GPU overlap.
 * ------------------------------------------------------------------------- */
function Overlap() {
  const [mode, setMode] = useState<"serial" | "overlap">("serial");
  const [cpu, setCpu] = useState(1.5);
  const gpu = 5, steps = 4;
  const period = mode === "serial" ? gpu + cpu : Math.max(gpu, cpu);
  const total = steps * (gpu + 3);
  const W = 520, X0 = 100, sx = (t: number) => X0 + (t / total) * W;
  const bars: { lane: number; t0: number; t1: number; tone: Tone; k: number }[] = [];
  for (let k = 0; k < steps; k++) {
    if (mode === "serial") {
      const t0 = k * period;
      bars.push({ lane: 0, t0, t1: t0 + cpu, tone: "plum", k });
      bars.push({ lane: 1, t0: t0 + cpu, t1: t0 + cpu + gpu, tone: "clay", k });
    } else {
      const g0 = cpu + k * period;
      bars.push({ lane: 0, t0: g0 - cpu, t1: g0, tone: "plum", k });
      bars.push({ lane: 1, t0: g0, t1: g0 + gpu, tone: "clay", k });
    }
  }
  return (
    <div>
      <Choice value={mode} onChange={setMode} options={[{ value: "serial", label: "One thing at a time" }, { value: "overlap", label: "Overlapped" }]} />
      <Svg w={640} h={130} label="CPU scheduling and GPU forward passes, run one after another or overlapped">
        <Label x={X0 - 8} y={38} anchor="end" size={11}>CPU</Label>
        <Label x={X0 - 8} y={78} anchor="end" size={11}>GPU</Label>
        <rect x={X0} y={22} width={W} height={26} rx={4} fill={palette.sunken} />
        <rect x={X0} y={62} width={W} height={26} rx={4} fill={palette.sunken} />
        {bars.filter((b) => b.t0 < total).map((b, i) => (
          <motion.g key={`${mode}-${i}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: b.k * 0.15 }}>
            <rect x={sx(b.t0)} y={22 + b.lane * 40} width={Math.max(2, sx(Math.min(b.t1, total)) - sx(b.t0) - 1)} height={26} rx={4} fill={palette[b.tone]} fillOpacity={0.55} />
            {sx(Math.min(b.t1, total)) - sx(b.t0) > 40 && <text x={(sx(b.t0) + sx(Math.min(b.t1, total))) / 2} y={39 + b.lane * 40} textAnchor="middle" fontSize={11} fill={palette.ink}>{b.lane === 0 ? `plan ${b.k + 1}` : `step ${b.k + 1}`}</text>}
          </motion.g>
        ))}
        {[0, 8, 16, 24, 32].map((t) => <Label key={t} x={sx(t)} y={110} size={11}>{`${t} ms`}</Label>)}
      </Svg>
      <div className="mt-3"><Slider label="CPU work per step" value={cpu} min={0.2} max={4} step={0.1} onChange={setCpu} format={(v) => `${v.toFixed(1)} ms`} /></div>
      <Stats items={[["Time per step", `${period.toFixed(1)} ms`], ["GPU busy", `${Math.round((gpu / period) * 100)}%`], ["Tokens/s per request", `${Math.round(1000 / period)}`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Chapter
 * ------------------------------------------------------------------------- */
export default function Chapter() {
  return (
    <>
      <p>
        You type &quot;Write a haiku about GPUs&quot; into a chat app. A fifth of a second later the first word appears, then the rest
        streams in word by word. At that same moment the same server is writing answers for hundreds of other people, and every one
        of them sees their own words arriving smoothly.
      </p>
      <p>
        The last two lessons gave you the ideas that make that possible: continuous batching, chunked prefill, paged KV memory,
        prefix caching. This chapter adds nothing new to that list. It shows how the pieces fit together inside one real program, a <strong>serving engine</strong> such as vLLM or SGLang,
        running one model on one GPU.
        We follow one request from the moment it reaches the server until its last word leaves, and stop at every station on the way.
        By the end you should be able to sketch the whole engine from memory and say what each part is for, and which part to blame
        when something is slow.
      </p>

      <h2>The map: two processes and eight stops</h2>
      <p>
        A serving engine is mostly ordinary software wrapped around one very expensive function call, the model&apos;s forward pass.
        The trick is to keep that function busy. So the work is split in two. A <strong>frontend</strong> process does the text work: it talks HTTP,
        turns words into tokens and tokens back into words. An <strong>engine core</strong> process runs a tight loop that does nothing but decide
        what to run next, run it on the GPU, and pick tokens. vLLM&apos;s V1 architecture (January 2025) uses exactly this split, and so do most modern engines.
      </p>
      <Figure title="One request, many laps" caption="Press Next to follow one request. The red dot is your request. Notice the dashed arrow at the last stop: every request circles the engine core once per output token.">
        <Journey />
      </Figure>
      <Analogy title="A busy restaurant">
        <p>
          The frontend is the waiter: it takes your order, writes it on a ticket in the kitchen&apos;s shorthand (the tokenizer), and brings dishes back out
          (the detokenizer). The scheduler is the head chef who decides, every few seconds, which tickets go on the stove next. The block manager
          is the person who hands out shelf space for ingredients. The model runner is the stove itself, and the stove cooks for many tables at once.
          The analogy breaks in one place: a restaurant serves each dish once, while an engine serves your &quot;dish&quot; one token at a time, so your ticket goes back to the head chef hundreds of times.
        </p>
      </Analogy>

      <h2>The front door: API server and tokenizer</h2>
      <p>
        Almost every engine speaks the same language at the door: an HTTP API copied from OpenAI&apos;s, with endpoints like <code>/v1/completions</code> and{" "}
        <code>/v1/chat/completions</code>. That is why you can point the same client code at vLLM, SGLang, TensorRT-LLM or llama.cpp. A request is a small JSON document:
      </p>
      <Code title="a streaming chat request">{`curl http://localhost:8000/v1/chat/completions \\
  -H "Content-Type: application/json" \\
  -d '{"model": "llama-3.1-8b-instruct",
       "messages": [{"role": "user", "content": "Write a haiku about GPUs"}],
       "max_tokens": 60, "temperature": 0.7, "stream": true}'`}</Code>
      <p>
        The model, however, never saw JSON during training. A chat model was fine-tuned on text in one exact layout, with special marker tokens
        that say who is speaking. The API server fills in that layout, called the <Term tip="A small template, shipped with the model, that turns a list of chat messages into the exact text layout (with special tokens) the model was fine-tuned on.">chat template</Term>,
        and then the tokenizer turns the result into token IDs (recall <em>Tokens and embeddings</em>).
      </p>
      <Figure title="Your words get wrapped in markers" caption="Click through the three views of the same request. The purple tokens are the template's markers. Notice that a 24-character message became 16 tokens, and half of them are template.">
        <TemplateView />
      </Figure>
      <p>
        Tokenizing a few hundred words takes well under a millisecond of CPU time, so why keep it out of the engine loop? Because the loop runs every few
        milliseconds for <em>all</em> requests. Any CPU work done inside it, even a little per request, is time the GPU sits waiting. We will come back to this at the end.
      </p>

      <h2>The heartbeat: one scheduler step</h2>
      <p>
        The engine core is a loop. Each time round is one <strong>step</strong>, and each step produces at most one new token for each running request.
        At the start of a step the <strong>scheduler</strong> answers one question: <em>which requests run now, and how many of their tokens?</em>{" "}
        Its main limit is a <strong>token budget</strong>, the most tokens one forward pass may process (vLLM calls it <code>max_num_batched_tokens</code>).
      </p>
      <p>
        vLLM&apos;s V1 scheduler makes this beautifully simple. It no longer thinks in &quot;prefill batches&quot; and &quot;decode batches&quot;. Its whole decision
        is a small table: <em>request → number of tokens this step</em>. A request still reading its prompt asks for many tokens; a request that is writing asks for one.
        The rule, from <em>Continuous batching</em> and <em>Chunked prefill and mixed batches</em>, is: running requests first, one decode token each, then fill whatever budget is left with prompt tokens
        from the waiting queue, cutting a prompt into chunks if it does not fit.
      </p>
      <p>
        Here is a toy engine with a budget of 8 tokens, small enough to follow by hand. Four requests arrive at steps 0, 1, 2 and 3. A has a 6-token prompt and will write 4 tokens;
        B has 9 and writes 3; C has 3 and writes 4; D has 5 and writes 2.
      </p>
      <Figure title="Every step mixes old and new work" caption="Step through the toy engine. Pale cells are prompt tokens, solid cells are decode tokens. Watch B's prompt split across steps 2 and 3, and how each step mixes requests in different phases.">
        <SchedulerSim />
      </Figure>
      <p>
        A real engine runs the same rule with numbers that are hundreds of times bigger: budgets of a few thousand tokens, a cap of a few hundred running requests
        (<code>max_num_seqs</code>), and one extra check that the toy hides: <em>memory</em>.
      </p>
      <Quiz
        q="In step 2 of the toy engine, why did B get only 7 of its 9 prompt tokens?"
        choices={[
          "The scheduler always splits prompts in half",
          "A was already running, so its 1 decode token was scheduled first; only 7 tokens of budget were left",
          "B's KV blocks were full",
          "B arrived too late to be scheduled at all",
        ]}
        answer={1}
        explain="Running requests are served first so they keep streaming smoothly. The prompt of a new request gets whatever budget remains, and the rest of it waits for the next step. That is chunked prefill."
      />

      <h2>Memory: the KV block manager</h2>
      <p>
        Every token a request has processed leaves keys and values behind in GPU memory, its KV cache (recall <em>The KV cache</em>). Before the scheduler admits
        tokens, it must reserve room for their KV. The <strong>KV block manager</strong> owns that room. At startup the engine loads the weights, measures what is left of GPU memory
        (vLLM uses 90% of the card by default, <code>gpu_memory_utilization=0.9</code>), and cuts all of it into equal <strong>blocks</strong>. In vLLM a block holds 16 tokens by default.
      </p>
      <p>
        Blocks go to requests one at a time, from a free list, wherever there is a gap. Each request keeps a <strong>block table</strong>, a list of the block numbers that hold its tokens, just as
        an operating system keeps a page table (this is PagedAttention, from <em>Fragmentation and PagedAttention</em>). Here is the same toy run, with blocks of 4 tokens:
      </p>
      <Figure title="Freed blocks go to the next request" caption="Step through the same six steps, now watching memory. At step 5, C needs a second block and gets block #0, which A just gave back. Its blocks are no longer side by side, and that is fine.">
        <KvSim />
      </Figure>
      <p>
        Two numbers make this concrete. For Llama 3.1 8B in BF16 one token of KV is 128 KiB, so a 16-token block is 2 MiB. On an 80 GB H100 with 16 GB of weights and some working space,
        roughly 55 GB is left for KV: about 27,000 blocks, or about 440,000 tokens shared by everyone. When the free list runs dry, the scheduler stops admitting new prompts and, if a running
        request needs a block that is not there, <em>preempts</em> a request: frees its blocks and later recomputes them. The block manager is also where prefix caching lives: a block whose
        tokens match a cached prefix is shared instead of recomputed (<em>Prefix and radix caching</em>).
      </p>
      <Picture>
        <p>
          Picture the engine core as a metronome. On every tick the scheduler writes a small table (&quot;A: 1 token, B: 2 tokens, C: 3 tokens&quot;), the block manager
          makes sure each of those tokens has a slot in a block, and the GPU does one forward pass over all of them. Then the table is thrown away and the next tick starts fresh.
        </p>
      </Picture>

      <h2>The model runner: one forward pass for everyone</h2>
      <p>
        The <strong>model runner</strong> turns the scheduler&apos;s table into GPU work. It does not pad requests to the same length. It lays all scheduled tokens end to end in one long row,
        here A&apos;s 1, B&apos;s 2 and C&apos;s 3 tokens make a row of 6, and builds side tables that say where each request starts, its position numbers, and a <em>slot mapping</em> saying which block and slot each
        token&apos;s new K and V should be written to. The attention kernel reads those tables and keeps each request looking only at its own blocks. The matmuls do not care which request a row
        belongs to: they are one big GEMM over all rows, which is the whole point of batching (<em>Why batching works</em>).
      </p>
      <h3>CUDA graphs and the padding trick</h3>
      <p>
        Recall <em>Launch overhead and CUDA graphs</em>: a decode step is hundreds of small kernels, and launching each one from Python costs the CPU several microseconds.
        For a small model, the CPU cannot launch kernels as fast as the GPU finishes them. Engines fix this by recording the whole decode step as a CUDA graph at startup and replaying it with one launch.
      </p>
      <p>
        A graph is recorded for fixed tensor shapes, so it only fits one batch size. The engine records graphs for a list of sizes and, at run time, <em>pads</em> the batch up to the next recorded size.
        That sounds wasteful, but think about what a decode step costs: it is memory-bound, dominated by reading every weight once (<em>Why decode is memory-bound</em>). Three extra rows of a GEMM add almost no time.
      </p>
      <Figure title="Padding costs little in decode" caption="Drag the number of decoding requests. Orange dashed slots are padding. Notice that padding is almost free in decode, because the step's time is set by reading the weights, not by the number of rows.">
        <GraphPadding />
      </Figure>
      <Figure title="Small models wait for the CPU" caption="Pick the 1B model and look at the eager timeline: the GPU waits on the CPU most of the time. Switch to 8B: its kernels are bigger, so eager launching nearly keeps up. GPU times are the weights divided by 3.35 TB/s on an H100; kernel counts are rough.">
        <EagerVsGraph />
      </Figure>
      <p>
        Real engines refine this. vLLM compiles the model with <code>torch.compile</code> and uses <em>piecewise</em> graphs for mixed prefill-and-decode batches, which leave attention
        outside the graph because its shapes change every step, plus full graphs for pure decode batches. Prefill batches with thousands of tokens have long kernels and gain little from graphs anyway.
      </p>

      <h2>The sampler and the way back out</h2>
      <p>
        The forward pass ends with one row of logits per request: for Llama 3, 128,256 numbers each. The <strong>sampler</strong> turns each row into one token ID, and each row has its
        own settings: one user asked for temperature 0.7, another for greedy decoding, a third for top-p 0.9, a fourth for an answer that must be valid JSON (the next chapter shows how).
        The sampler applies them all in batched GPU operations (recall <em>From scores to the next word</em>), then checks stop conditions: end-of-sequence token, <code>max_tokens</code>, stop strings.
        A finished request hands its blocks back to the free list.
      </p>
      <p>
        The token IDs then travel back to the frontend, where the <strong>detokenizer</strong> turns them into text. This is harder than it sounds. A token is a chunk of <em>bytes</em>, not a whole character,
        and one emoji or Chinese character can be split across two tokens. A stop string might also be half-written. So the detokenizer works incrementally and holds back anything that is not yet safe to show.
      </p>
      <Figure title="Hold back half a character" caption="Step through seven tokens. Watch the ⚡ wait in the orange box until its last byte arrives, and the final line break never reach the user because it completed the stop string.">
        <Detok />
      </Figure>
      <p>Finally, each piece of text goes to the app as a <Term tip="A simple HTTP streaming format: the server keeps the connection open and sends lines starting with data:, one per event.">server-sent event</Term>:</p>
      <Code title="what the app receives">{`data: {"choices":[{"index":0,"delta":{"content":"Sil"}}], ...}
data: {"choices":[{"index":0,"delta":{"content":"icon"}}], ...}
data: {"choices":[{"index":0,"delta":{"content":" hums"}}], ...}
...
data: {"choices":[{"index":0,"delta":{},"finish_reason":"stop"}], ...}
data: [DONE]`}</Code>
      <Quiz
        q="Why does the detokenizer sometimes send nothing at all after receiving a token?"
        choices={[
          "The GPU has not finished the forward pass yet",
          "The token holds only part of a multi-byte character, or might be the start of a stop string, so showing it now could be wrong",
          "Tokens are always sent in pairs",
          "The scheduler paused the request",
        ]}
        answer={1}
        explain="Tokens are byte chunks. Half a UTF-8 character would show up as �, and a text that might be the start of a stop string must not leak out before the engine knows. The detokenizer waits one more token and then sends the safe text."
      />

      <h2>Keeping the GPU fed: overlapping CPU and GPU</h2>
      <p>
        Count the CPU work in one step: the scheduler&apos;s decisions, building the input tables, copying them to the GPU, sampling bookkeeping, stop checks, sending results.
        In Python that can add up to a millisecond or more for a big batch. If the GPU waits for all of it before every forward pass, a slice of every step is wasted.
      </p>
      <Figure title="Plan ahead so the GPU never waits" caption="Drag the CPU work per step with the GPU step fixed at 5 ms. In 'one thing at a time' every millisecond of CPU work is a millisecond of idle GPU. Overlapped, the CPU plans step k+1 while the GPU runs step k.">
        <Overlap />
      </Figure>
      <p>
        This is where much of the recent engine speed has come from, not from faster kernels. vLLM reported that V1 reached up to 1.7× the throughput of its older V0 engine, mainly by cutting CPU overhead:
        tokenizing, detokenizing and streaming moved to the frontend process, the input tensors are kept on the GPU between steps and only updated where they change (a &quot;persistent batch&quot;), and Python loops were replaced by NumPy.
        SGLang&apos;s v0.4 release added a scheduler that plans the next batch while the GPU runs the current one, and its profiles showed no GPU idle time between consecutive decode steps.
      </p>
      <Callout>
        A serving engine is a loop whose only job is to keep the GPU doing useful work. Everything else, tokenizing, templating, detokenizing, streaming, is pushed out of the loop or overlapped with it,
        because every microsecond the loop spends on the CPU is paid by every request in the batch.
      </Callout>
      <Callout kind="warn" title="What this chapter left out">
        Real engines add more machinery around the same loop: a model spread over several GPUs (one worker process per GPU, all told to run the same step; the next two lessons explain how the model is cut up),
        speculative decoding (the sampler verifies several draft tokens at once), image inputs (an encoder runs before prefill), and several full copies of the model with a small load balancer in front, which shares out the requests.
        The step-by-step skeleton stays the same.
      </Callout>

      <Recap items={[
        <>An engine is split into a frontend (HTTP, chat template, tokenize, detokenize, stream) and an engine core (scheduler, KV block manager, model runner, sampler) so text work never stalls the GPU loop.</>,
        <>Each step, the scheduler fills a token budget: one decode token for every running request first, then prompt chunks from the waiting queue.</>,
        <>The KV block manager splits free GPU memory into fixed blocks (16 tokens in vLLM); a request can only run if its new tokens get slots, and finished requests return their blocks.</>,
        <>The model runner packs all scheduled tokens into one row and runs one forward pass; decode steps replay CUDA graphs, padding the batch to a captured size almost for free because decode is memory-bound.</>,
        <>The sampler applies per-request settings, the detokenizer releases only text that is safe to show, and overlapping CPU planning with GPU work is a major source of engine speed.</>,
      ]} />
      <p>Next: <em>Structured output and constrained decoding</em>, a closer look at the sampler stop, where the engine can force every answer into a shape a program can read.</p>
    </>
  );
}
