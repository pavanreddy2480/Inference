"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, palette, DataTable, Code, type Tone,
  Analogy, Picture, Recap, Stats, Choice,
} from "@/components/kit";
import { Draw, Text } from "@/components/kit/plate";

const tint = (t: Tone, p = 18) => `color-mix(in srgb, ${palette[t]} ${p}%, transparent)`;
const int = (v: number) => Math.round(v).toLocaleString("en-US");

/* ----------------------------------------------------------------------------
 * 1. Bigger batches. Llama 3 8B FP16 on H100, 2,000 tokens of context per request.
 * ------------------------------------------------------------------------- */
const stepMs = (b: number) => ((16.06e9 + b * 2000 * 131072) / 3.35e12) * 1e3;
function BatchSize() {
  const [b, setB] = useState(16);
  const ms = stepMs(b), tps = (b / ms) * 1e3, best = (200 / stepMs(200)) * 1e3;
  const chat = ms <= 10;
  return (
    <div>
      <div className="space-y-3 text-sm">
        {([["Tokens per second, everyone together", tps / best, int(tps), "sage"], ["Wait between two words of one answer", ms / stepMs(200), `${ms.toFixed(1)} ms`, "ochre"]] as [string, number, string, Tone][]).map(([l, f, v, t]) => (
          <div key={l}>
            <div className="mb-1 flex justify-between gap-3 text-soft"><span>{l}</span><strong className="whitespace-nowrap tabular-nums text-ink">{v}</strong></div>
            <div className="h-7 rounded-md bg-sunken"><motion.div className="h-full rounded-md" initial={false} animate={{ width: `${Math.min(100, f * 100).toFixed(1)}%` }} transition={{ duration: 0.25 }} style={{ background: palette[t], opacity: 0.7 }} /></div>
          </div>
        ))}
      </div>
      <div className="mt-5"><Slider label="Requests at once" value={b} min={1} max={200} onChange={setB} /></div>
      <div className="mt-4 grid grid-cols-2 gap-3 text-center text-sm font-medium text-ink">
        <div className="rounded-xl px-3 py-3" style={{ background: tint(chat ? "sage" : "clay", 22) }}>Chat, 10 ms promise: {chat ? "kept" : "broken"}</div>
        <div className="rounded-xl px-3 py-3" style={{ background: tint("sage", 22) }}>Batch job: does not mind</div>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Order the pile: same document together. A small cache, last used stays.
 * ------------------------------------------------------------------------- */
const DOCS: Tone[] = ["clay", "blue", "sage", "plum"];
const MIXED = [0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3], SORTED = [0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3];
function hits(order: number[], size: number) {
  let cache: number[] = [];
  return order.map((d) => { const hit = cache.includes(d); cache = [d, ...cache.filter((x) => x !== d)].slice(0, size); return hit; });
}
function OrderPile() {
  const [o, setO] = useState<"mixed" | "sorted">("mixed");
  const [size, setSize] = useState(2);
  const order = o === "mixed" ? MIXED : SORTED, h = hits(order, size), reads = h.filter((x) => !x).length;
  return (
    <div>
      <Choice value={o} onChange={setO} options={[{ value: "mixed", label: "As they came" }, { value: "sorted", label: "Same document together" }]} />
      <div className="mt-4 grid grid-cols-6 gap-2 sm:grid-cols-12">
        {order.map((d, i) => (
          <div key={i} className="text-center">
            <motion.div initial={false} animate={{ backgroundColor: tint(DOCS[d], 45) }} className="grid h-11 place-items-center rounded-lg font-semibold text-ink">{"ABCD"[d]}</motion.div>
            <div className="mt-1 text-xs" style={{ color: h[i] ? palette.sage : palette.clay }}>{h[i] ? "reuse" : "read"}</div>
          </div>
        ))}
      </div>
      <div className="mt-4"><Slider label="Documents the cache can hold" value={size} min={1} max={4} onChange={setSize} /></div>
      <Stats items={[["Documents read", `${reads} times`], ["If each has 10,000 tokens", `${int(reads * 10000)} tokens`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. The long one at the end.
 * ------------------------------------------------------------------------- */
const JOBS = [2, 3, 2, 3, 2, 2, 3, 9];
function lanes(jobs: number[]) {
  const end = [0, 0, 0, 0], out: { lane: number; at: number; len: number }[] = [];
  jobs.forEach((len) => { const lane = end.indexOf(Math.min(...end)); out.push({ lane, at: end[lane], len }); end[lane] += len; });
  return { out, total: Math.max(...end) };
}
function LongLast() {
  const [o, setO] = useState<"last" | "first">("last");
  const { out, total } = lanes(o === "last" ? JOBS : [...JOBS].sort((a, b) => b - a));
  const busy = JOBS.reduce((a, b) => a + b, 0) / (4 * total);
  return (
    <div>
      <Choice value={o} onChange={setO} options={[{ value: "last", label: "Long one happens to be last" }, { value: "first", label: "Long ones first" }]} />
      <div className="mt-4">
        <Draw h={188} label={`Eight answers in four places finish after ${total} minutes`}>
          {(w) => {
            const u = w / 12.6;
            return (
              <>
                {[0, 1, 2, 3].map((l) => <rect key={l} x={0} y={l * 38} width={w} height={32} rx={6} fill={palette.sunken} />)}
                {out.map((j, i) => (
                  <motion.rect key={`${o}${i}`} initial={{ opacity: 0 }} animate={{ opacity: 0.75 }} transition={{ delay: i * 0.06 }}
                    x={(j.at * u + 1).toFixed(1)} y={j.lane * 38 + 3} width={(j.len * u - 3).toFixed(1)} height={26} rx={5} fill={j.len === 9 ? palette.clay : palette.blue} />
                ))}
                <line x1={(total * u).toFixed(1)} x2={(total * u).toFixed(1)} y1={0} y2={156} stroke={palette.ink} strokeWidth={2} />
                <Text x={Math.min(total * u, w)} y={176} size={13} a="end" bold>{`done at minute ${total}`}</Text>
              </>
            );
          }}
        </Draw>
      </div>
      <Stats items={[["Finished after", `${total} minutes`], ["Places in use", `${(busy * 100).toFixed(0)}% of the time`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Fill the night.
 * ------------------------------------------------------------------------- */
const CHAT = [22, 16, 12, 10, 10, 14, 24, 40, 58, 72, 80, 84, 82, 84, 88, 90, 86, 80, 74, 70, 64, 52, 40, 30];
function Night() {
  const [n, setN] = useState(0);
  let left = n;
  const fill = CHAT.map(() => 0);
  // Pour work into the quiet hours first, never above 90% of the fleet.
  for (let level = 11; level <= 90 && left > 0; level++) CHAT.forEach((c, i) => { if (left > 0 && c + fill[i] < level) { const add = Math.min(left, level - c - fill[i]); fill[i] += add; left -= add; } });
  const used = (CHAT.reduce((a, b) => a + b, 0) + n - left) / 24;
  return (
    <div>
      <Draw h={230} label={`Chat traffic over a day, with ${n} GPU-hours of batch work placed in the quiet hours`}>
        {(w) => {
          const b = w / 24, H = 180;
          return (
            <>
              <line x1={0} x2={w} y1={20} y2={20} stroke={palette.muted} strokeDasharray="4 4" />
              <Text x={0} y={13} a="start" size={12} c="var(--muted)">all 100 GPUs</Text>
              {CHAT.map((c, i) => (
                <g key={i}>
                  <rect x={(i * b + 1).toFixed(1)} width={(b - 2).toFixed(1)} y={(20 + H - c * 1.8).toFixed(1)} height={(c * 1.8).toFixed(1)} fill={palette.blue} fillOpacity={0.6} />
                  <motion.rect x={(i * b + 1).toFixed(1)} width={(b - 2).toFixed(1)} initial={false} animate={{ y: 20 + H - (c + fill[i]) * 1.8, height: fill[i] * 1.8 }} transition={{ duration: 0.3 }} fill={palette.clay} fillOpacity={0.7} />
                </g>
              ))}
              {[0, 6, 12, 18].map((h) => <Text key={h} x={h * b + 2} y={218} a="start" size={12} c="var(--muted)">{`${String(h).padStart(2, "0")}:00`}</Text>)}
            </>
          );
        }}
      </Draw>
      <div className="mb-3 flex flex-wrap gap-4 text-sm text-soft"><span><i className="mr-2 inline-block size-3 rounded-sm" style={{ background: palette.blue }} />chat</span><span><i className="mr-2 inline-block size-3 rounded-sm" style={{ background: palette.clay }} />batch work</span></div>
      <Slider label="Batch work, GPU-hours" value={n} min={0} max={850} step={10} onChange={setN} />
      <Stats items={[["GPUs in use, daily average", `${used.toFixed(0)}%`], ["Extra GPUs rented", "0"]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Interruptions.
 * ------------------------------------------------------------------------- */
function Interrupted() {
  const [m, setM] = useState(5);
  const cut = 47, saved = Math.floor(cut / m) * m;
  return (
    <div>
      <Draw h={84} label={`Interrupted at minute ${cut}. Work saved up to minute ${saved}, ${cut - saved} minutes lost`}>
        {(w) => {
          const u = w / 60;
          return (
            <>
              <rect x={0} y={10} width={w} height={36} rx={7} fill={palette.sunken} />
              <motion.rect x={0} y={10} height={36} rx={7} initial={false} animate={{ width: saved * u }} fill={palette.sage} fillOpacity={0.65} />
              <motion.rect y={10} height={36} initial={false} animate={{ x: saved * u, width: (cut - saved) * u }} fill={palette.clay} fillOpacity={0.65} />
              {Array.from({ length: Math.floor(60 / m) }, (_, i) => <line key={i} x1={((i + 1) * m * u).toFixed(1)} x2={((i + 1) * m * u).toFixed(1)} y1={10} y2={46} stroke={palette.card} strokeWidth={1.5} />)}
              <line x1={(cut * u).toFixed(1)} x2={(cut * u).toFixed(1)} y1={2} y2={54} stroke={palette.ink} strokeWidth={2.5} />
              <Text x={cut * u} y={74} size={13} bold>machine taken away</Text>
            </>
          );
        }}
      </Draw>
      <div className="mt-3"><Slider label="Save results every" value={m} min={1} max={60} onChange={setM} format={(v) => `${v} min`} /></div>
      <Stats items={[["Work kept", `${saved} minutes`], ["Work to do again", `${cut - saved} minutes`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. The bill for the reviews.
 * ------------------------------------------------------------------------- */
function Bill() {
  const [k, setK] = useState(2000);
  const [cache, setCache] = useState<"no" | "yes">("no");
  const [g, setG] = useState(1);
  const n = k * 1000, read = (n * (cache === "yes" ? 100 : 400)) / 30000 / 3600, write = (n * 20) / 8000 / 3600, h = read + write;
  return (
    <div>
      <Choice label="Read the shared instructions" value={cache} onChange={setCache} options={[{ value: "no", label: "Every time" }, { value: "yes", label: "Once, then reuse" }]} />
      <div className="mt-4 flex h-10 overflow-hidden rounded-lg bg-sunken">
        <motion.div initial={false} animate={{ width: `${(read / h) * 100}%` }} style={{ background: tint("ochre", 60) }} />
        <motion.div initial={false} animate={{ width: `${(write / h) * 100}%` }} style={{ background: tint("blue", 50) }} />
      </div>
      <div className="mt-2 flex justify-between text-sm text-soft"><span><i className="mr-2 inline-block size-3 rounded-sm" style={{ background: palette.ochre }} />reading, {read.toFixed(1)} h</span><span><i className="mr-2 inline-block size-3 rounded-sm" style={{ background: palette.blue }} />writing, {write.toFixed(1)} h</span></div>
      <div className="mt-4 space-y-2">
        <Slider label="Reviews" value={k} min={500} max={10000} step={500} onChange={setK} format={(v) => `${v / 1000} million`} />
        <Slider label="GPUs" value={g} min={1} max={16} onChange={setG} />
      </div>
      <Stats items={[["GPU time", `${h.toFixed(1)} hours`], ["Finished after", `${(h / g).toFixed(1)} hours`], ["Cost", `$${(h * 3).toFixed(0)}`]]} />
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        A web shop has two million customer reviews. By tomorrow morning it wants each one labelled: happy, unhappy, or about delivery. A language model can do that. But notice what is missing. Nobody is looking at a screen. Nobody cares whether review number 713 is labelled at 21:04 or at 03:17.
      </p>
      <p>
        So far, this part of the course has worked hard to keep a waiting person happy. Take that person away and almost every rule changes. This is called <strong>offline batch inference</strong>, and it is the cheapest way there is to run a model. In this chapter you will see where the savings come from and work out the bill for the
        two million reviews.
      </p>

      <h2>One promise instead of thousands</h2>
      <p>
        A chat service makes a promise to every user: the first word soon, and then a steady stream. A batch job makes a single promise for the whole pile: <strong>all of it done by the deadline</strong>. The one thing to measure is total tokens per second, or better, tokens per dollar.
      </p>
      <DataTable head={["", "Chat", "Batch job"]} rows={[
        ["Who is waiting", "A person", "Nobody, until the deadline"],
        ["The promise", "First word and speed, for each request", "The whole pile by a certain time"],
        ["When work arrives", "Whenever people type", "All at once, known in advance"],
        ["If one request is slow", "Someone notices", "Nobody notices"],
      ]} />
      <p>That gives you four freedoms. We will take them one at a time.</p>

      <h2>Freedom 1: fill the GPU to the brim</h2>
      <p>
        You know from <em>Why batching works</em> that more requests at once means more tokens per second, but a longer wait between the words of each answer. A chat service has to stop where people start to notice. A batch job can keep going until memory is full.
      </p>
      <Figure title="Without a speed promise, the batch can grow" caption="Drag to the right. The chat promise breaks at about 67 requests, but total output keeps rising. Llama 3 8B in 16-bit on an H100 with 2,000 tokens per request, best case: only the time to read weights and caches is counted.">
        <BatchSize />
      </Figure>
      <p>
        At 32 requests the GPU could write about 4,400 tokens per second. At 200 it could write about 9,800. The same machine and the same model give more than twice the work, because nobody minds waiting 20 ms per word.
      </p>

      <h2>Freedom 2: choose the order</h2>
      <p>
        Chat requests arrive in whatever order people send them. A batch job has the whole pile on the table before it starts, so it can sort it. Two kinds of sorting pay off.
      </p>
      <h3>Put requests that share text together</h3>
      <p>
        Say you have many questions about a few long documents. The prefix cache from <em>Prefix and radix caching</em> keeps recent documents, but it has limited room. If the questions are mixed, each document is thrown out just before it is needed again.
      </p>
      <Figure title="Sort the pile and read each document once" caption="Twelve questions about four documents. Switch the order, then change the size of the cache. Once sorted, a cache with room for a single document is enough.">
        <OrderPile />
      </Figure>
      <h3>Do not leave the longest for last</h3>
      <p>
        Near the end of a job the pile runs out, and the batch gets emptier and emptier. If a very long answer starts late, the whole GPU stays on for that one request.
      </p>
      <Figure title="One long answer can hold up the finish" caption="Eight answers and room for four at a time. Switch the order. The work is the same, but starting the long one first ends the job three minutes earlier.">
        <LongLast />
      </Figure>
      <p>
        You rarely know the exact length of an answer in advance, but a rough guess is often enough: &quot;summarise this report&quot; will be longer than &quot;yes or no&quot;.
      </p>
      <Analogy title="A bakery at night">
        <p>
          In the daytime a baker serves whoever is at the counter, one roll at a time. At night, with a list of everything the morning needs, the baker fills every shelf of the oven, bakes all the rye loaves together so the oven is set only once, and puts the slowest bread in first. The oven is the same. The list makes the
          difference.
        </p>
      </Analogy>

      <h2>Freedom 3: choose the time</h2>
      <p>
        In <em>Capacity planning and cost</em> you saw that a fleet built for the afternoon sits half empty at night. Autoscaling gives back some of those GPUs. Batch work offers another answer: keep them and give them something to do.
      </p>
      <Figure title="Batch work fills the quiet hours" caption="Drag to add batch work. It flows into the night first, and no hour goes above 90 of the 100 GPUs, so chat keeps some spare room. The traffic curve is illustrative.">
        <Night />
      </Figure>
      <p>
        Batch work can even share a GPU with chat at the same moment. Give chat requests high priority and batch requests low priority, as in <em>Scheduling, queues and SLOs</em>. The batch requests take the empty places, and when chat gets busy they are paused. A research system called Echo did this with careful planning of the
        cache, and reported up to 3.3 times more batch output while the chat requests still met their targets.
      </p>

      <h2>Freedom 4: accept machines that may be taken away</h2>
      <p>
        Cloud companies rent out their spare machines at a discount. The catch is that they can take them back at short notice. These are called <strong>spot</strong> machines. For chat, that means cut-off answers. For a batch job it is a small nuisance, as long as you save finished answers as you go.
      </p>
      <Figure title="Save often, and an interruption costs little" caption="The machine disappears at minute 47. Drag to change how often results are saved. Green work is safe, terracotta work must be done again.">
        <Interrupted />
      </Figure>
      <p>
        The unit of work here is kind to you. Each request stands alone, so there is no complicated state to save. Write each answer to storage with its request&apos;s name, and after a restart skip every name that already has an answer.
      </p>
      <Callout>
        Waiting is something you can sell. A job that accepts a later finish gets fuller batches, a better order, idle hours and cheaper machines, for <strong>the same answers</strong>.
      </Callout>

      <h2>The bill for two million reviews</h2>
      <p>Now the shop&apos;s job. Each request has 300 tokens of instructions, the same every time, and a review of about 100 tokens. The answer is about 20 tokens. We use Llama 3 8B on H100s at $3 per hour.</p>
      <ul>
        <li><strong>Reading.</strong> The chip&apos;s peak would allow about 61,000 tokens per second (989 TFLOP/s ÷ 16 GFLOP per token). Assume we get half, about 30,000. Two million requests × 400 tokens = 800 million tokens: about 7.4 hours.</li>
        <li><strong>Writing.</strong> 2 million × 20 = 40 million tokens. At a careful 8,000 per second: about 1.4 hours.</li>
      </ul>
      <p>
        Together that is just under 9 GPU-hours, or about $26. Now look at the reading. Three quarters of it is the same 300 tokens of instructions, again and again. Reuse them from the prefix cache and reading falls to 200 million tokens, or 1.9 hours. The bill falls to about $10.
      </p>
      <Figure title="Two million reviews for about ten dollars" caption="Turn on reuse and watch the reading shrink. Then add GPUs: the job ends sooner, and the cost stays the same. The speeds are the assumptions from the text.">
        <Bill />
      </Figure>
      <p>
        The last point is worth a second look. Ten GPUs for one hour cost the same as one GPU for ten hours. If the pile can be split, finishing early is free, apart from the few minutes each extra machine needs to load the model.
      </p>

      <h2>Doing it in practice</h2>
      <p>
        If you use a hosted model, many providers sell this directly. OpenAI and Anthropic both offer a batch service at <strong>half the normal price</strong>, with results within 24 hours. You upload the requests and collect the answers later.
      </p>
      <p>If you run your own model, vLLM reads the same kind of file: one request per line, each with a name.</p>
      <Code title="A batch job with vLLM">{`
# reviews.jsonl, one request per line
{"custom_id": "review-713", "method": "POST", "url": "/v1/chat/completions",
 "body": {"model": "meta-llama/Meta-Llama-3-8B-Instruct",
          "messages": [{"role": "system", "content": "Label the review ..."},
                       {"role": "user", "content": "Arrived two weeks late."}],
          "max_completion_tokens": 20}}

# run the whole file, then stop (each request must be on a single line)
vllm run-batch -i reviews.jsonl -o labels.jsonl \\
    --model meta-llama/Meta-Llama-3-8B-Instruct
`}</Code>
      <p>Three habits save trouble:</p>
      <ul>
        <li><strong>Match answers by name, not by position.</strong> Results can come back in a different order.</li>
        <li><strong>Try 100 requests first.</strong> A mistake in the instructions costs cents on 100 and the whole bill on two million.</li>
        <li><strong>Expect a few failures.</strong> Collect the requests that failed and run them again as a small second job.</li>
      </ul>
      <Callout kind="warn" title="Is nobody really waiting?">
        &quot;Within 24 hours&quot; may be five minutes today and most of a day tomorrow. If a person is waiting, or if step two of the job needs the result of step one, those waits add up. An agent that makes 30 calls in a row cannot use a service that may take a day for each.
      </Callout>
      <Picture>
        <p>
          Chat is a taxi: it leaves at once, often half empty, and you pay for that. A batch job is a freight train: it waits until every wagon is full, travels at night, and moves each box for far less.
        </p>
      </Picture>

      <Recap items={[
        <>A batch job makes one promise, that the whole pile is finished by the deadline, so only total throughput matters.</>,
        <>With no promise per word, batches can grow until memory is full.</>,
        <>The whole pile is known in advance: put requests with shared text together, and start the long ones first.</>,
        <>Batch work fills quiet hours and runs well on machines that may be taken away, if finished answers are saved.</>,
        <>Hosted batch services charge about half price for results within a day.</>,
      ]} />
      <p className="text-[0.9rem]">Sources: <a href="https://arxiv.org/pdf/2504.03651" target="_blank" rel="noreferrer">Echo</a>, <a href="https://help.openai.com/en/articles/9197833-batch-api-faq" target="_blank" rel="noreferrer">OpenAI&apos;s batch service</a>, <a href="https://claude.com/blog/message-batches-api" target="_blank" rel="noreferrer">Anthropic&apos;s batch service</a>, <a href="https://docs.vllm.ai/en/stable/examples/features/openai_batch/" target="_blank" rel="noreferrer">batch files in vLLM</a>.</p>
      <p>Next: <em>Observability and debugging</em>, because a fleet that grows, shrinks and works through the night needs someone to notice when it is unwell, and to find out why.</p>
    </>
  );
}
