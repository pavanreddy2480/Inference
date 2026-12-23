"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Tex, palette, DataTable, Term, Code,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars, type Tone,
} from "@/components/kit";

const tint = (t: Tone, p = 18) => `color-mix(in srgb, ${palette[t]} ${p}%, transparent)`;

/* ----------------------------------------------------------------------------
 * 1. The same prompt, before and after.
 * ------------------------------------------------------------------------- */
const PROMPTS = [
  { q: "What is the capital of France?", base: " What is the capital of Germany? What is the capital of Italy? Write your answers in the spaces below.", chat: "The capital of France is Paris." },
  { q: "Write a poem about rain.", base: " It should be at least twelve lines long and use two similes. Hand it in on Monday.", chat: "Rain taps the roof with patient hands, / and writes its name across the lands…" },
  { q: "My code crashes with a KeyError.", base: " I have tried reinstalling Python but nothing works. Has anyone else seen this? Thanks in advance.", chat: "A KeyError means you asked a dictionary for a key it does not have. Can you show me the line it points to?" },
];
function BeforeAfter() {
  const [i, setI] = useState(0);
  const [m, setM] = useState<"base" | "chat">("base");
  const p = PROMPTS[i];
  return (
    <div>
      <div className="flex flex-wrap gap-3">
        <Choice value={i} onChange={setI} options={PROMPTS.map((_, k) => ({ value: k, label: ["Question", "Request", "Problem"][k] }))} />
        <Choice value={m} onChange={setM} options={[{ value: "base", label: "Raw predictor" }, { value: "chat", label: "Assistant" }]} />
      </div>
      <div className="mt-4 rounded-xl bg-sunken p-4 text-[0.98rem] leading-relaxed text-ink">
        <span className="font-medium">{p.q}</span>
        <motion.span key={`${i}${m}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }}
          className="rounded px-1" style={{ background: tint(m === "base" ? "ochre" : "sage", 28) }}>{m === "chat" ? <><br />{p.chat}</> : p.base}</motion.span>
      </div>
      <p className="mt-2 text-sm text-soft">{m === "base" ? "The raw model asks: on a page that starts like this, what comes next?" : "The assistant treats the same words as something to respond to."}</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Surprise = -ln p.
 * ------------------------------------------------------------------------- */
function Surprise() {
  const [p, setP] = useState(20);
  const loss = -Math.log(p / 100);
  return (
    <div>
      <p className="mb-3 text-center text-ink">The cat sat on the <strong className="rounded px-1.5 py-0.5" style={{ background: tint("clay", 25) }}>mat</strong></p>
      <Bars max={100} format={(v) => `${v.toFixed(0)}%`} items={[
        { label: "chance the model gave to “mat”, the real next word", value: p, tone: "clay" },
        { label: "chance spread over every other word", value: 100 - p, tone: "blue" },
      ]} />
      <div className="mt-4"><Slider label="Chance given to “mat”" value={p} min={1} max={99} onChange={setP} format={(v) => `${v}%`} /></div>
      <Stats items={[["Loss = −ln(p)", loss.toFixed(2)], ["The training step says", loss > 1.5 ? "big correction" : loss > 0.3 ? "small nudge" : "leave it alone"]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. The chat template: what you see, what the model sees.
 * ------------------------------------------------------------------------- */
type Piece = { t: string; k: "sp" | "role" | "text" };
const msg = (role: string, text: string, end = true): Piece[] => [
  { t: "<|start_header_id|>", k: "sp" }, { t: role, k: "role" }, { t: "<|end_header_id|>", k: "sp" }, { t: "\n\n" + text, k: "text" }, ...(end ? [{ t: "<|eot_id|>", k: "sp" } as Piece] : []),
];
const TURNS = [
  { role: "system", text: "You are a helpful assistant." },
  { role: "user", text: "What is the capital of France?" },
  { role: "assistant", text: "Paris." },
  { role: "user", text: "And of Italy?" },
];
function Template() {
  const [v, setV] = useState<"you" | "model">("you");
  const [n, setN] = useState(2);
  const turns = TURNS.slice(0, n === 2 ? 2 : 4);
  return (
    <div>
      <div className="flex flex-wrap gap-3">
        <Choice value={v} onChange={setV} options={[{ value: "you", label: "What you see" }, { value: "model", label: "What the model reads" }]} />
        <Choice value={n} onChange={setN} options={[{ value: 2, label: "First question" }, { value: 4, label: "Second question" }]} />
      </div>
      {v === "you" ? (
        <div className="mt-4 space-y-2 rounded-xl bg-sunken p-4 text-sm">
          {turns.filter((t) => t.role !== "system").map((t, i) => (
            <div key={i} className={`flex ${t.role === "user" ? "justify-end" : ""}`}><span className="rounded-2xl px-4 py-2 text-ink" style={{ background: tint(t.role === "user" ? "blue" : "sage", 25) }}>{t.text}</span></div>
          ))}
          <div className="text-muted">…</div>
        </div>
      ) : (
        <pre className="mt-4 overflow-x-auto whitespace-pre-wrap break-words rounded-xl bg-sunken p-4 font-mono text-[12.5px] leading-7 text-ink">
          <span style={{ background: tint("plum", 25) }}>{"<|begin_of_text|>"}</span>
          {[...turns.flatMap((t) => [...msg(t.role, t.text)]), ...msg("assistant", "", false)].map((p, i) => (
            <span key={i} className="rounded" style={p.k === "text" ? undefined : { background: tint(p.k === "sp" ? "plum" : "ochre", 25) }}>{p.t}</span>
          ))}
          <span style={{ color: palette.clay }}>▌</span>
        </pre>
      )}
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Knowing when to stop.
 * ------------------------------------------------------------------------- */
const OUT = ["The", " capital", " is", " Paris", ".", "<|eot_id|>"];
const RUN = ["<|start_header_id|>", "user", "<|end_header_id|>", " Thanks!", " And", " Spain", "?"];
function Stop() {
  const [watch, setWatch] = useState<"yes" | "no">("yes");
  const steps = [
    { title: "The prompt ends where the assistant's turn begins", text: "The last thing the model has read is a header that says “assistant”. The most likely next text is a reply." },
    { title: "The loop runs", text: "One token per pass, exactly as in the last chapter. Each token goes back in as input." },
    { title: "The reply is complete, so the likeliest next token is the end marker", text: "The model has seen millions of finished replies followed by this token. After “Paris.” it now gets the highest score." },
    { title: watch === "yes" ? "The engine sees the marker and stops" : "Nobody is watching, so the loop carries on", text: watch === "yes" ? "The model did not stop itself. Ordinary code compared the token's ID with a list of stop IDs, ended the loop and freed the memory." : "The model keeps predicting the next text in a conversation. After an assistant turn comes a user turn, so it writes your part too." },
  ];
  return (
    <div>
      <Choice label="Does the engine watch for the end marker?" value={watch} onChange={setWatch} options={[{ value: "yes", label: "Yes" }, { value: "no", label: "No" }]} />
      <div className="mt-4">
        <Stepper steps={steps} render={(s) => {
          const shown = s === 0 ? [] : s === 1 ? OUT.slice(0, 5) : s === 2 ? OUT : watch === "yes" ? OUT : [...OUT, ...RUN];
          return (
            <div className="min-h-32 rounded-xl border border-line p-4 font-mono text-[13px] leading-8">
              <span className="text-muted">…assistant&lt;|end_header_id|&gt; </span>
              {shown.map((t, i) => (
                <motion.span key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i > 5 ? (i - 6) * 0.08 : i * 0.05 }} className="mr-1 rounded px-1.5 py-0.5 text-ink"
                  style={{ background: tint(i > 5 ? "clay" : t.startsWith("<|") ? "plum" : "sage", 28) }}>{t}</motion.span>
              ))}
              {s === 3 && watch === "yes" && <span className="ml-1 font-sans text-sm font-semibold" style={{ color: palette.sage }}>■ stopped</span>}
            </div>
          );
        }} />
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Which tokens teach?
 * ------------------------------------------------------------------------- */
function LossMask() {
  const [m, setM] = useState<"pre" | "sft">("pre");
  const toks: [string, boolean][] = [["user", false], [":", false], ["Capital", false], ["of", false], ["France", false], ["?", false], ["assistant", false], [":", false], ["Paris", true], [".", true], ["<end>", true]];
  return (
    <div>
      <Choice value={m} onChange={setM} options={[{ value: "pre", label: "Pre-training" }, { value: "sft", label: "Instruction tuning" }]} />
      <div className="mt-4 flex flex-wrap gap-1.5">
        {toks.map(([t, a], i) => {
          const on = m === "pre" ? i > 0 : a;
          return (
            <motion.div key={i} initial={false} animate={{ opacity: on ? 1 : 0.45 }} className="rounded-lg border px-2.5 py-1.5 text-center font-mono text-sm text-ink" style={{ borderColor: on ? palette.clay : palette.line, background: on ? tint("clay", 22) : "transparent" }}>
              {t}<div className="font-sans text-[11px] text-muted">{on ? "learn" : "read only"}</div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Preferences tilt the probabilities: p ∝ p0 · exp(r / beta).
 * ------------------------------------------------------------------------- */
const REPLIES = [
  { t: "Correct, short and polite", p: 0.2, r: 2, tone: "sage" as Tone },
  { t: "Correct, but three pages long", p: 0.35, r: 0.5, tone: "blue" as Tone },
  { t: "Confident and wrong", p: 0.3, r: -1.5, tone: "clay" as Tone },
  { t: "Another question instead of an answer", p: 0.15, r: -1, tone: "ochre" as Tone },
];
function Tilt() {
  const [k, setK] = useState(0);
  const w = REPLIES.map((x) => x.p * Math.exp(x.r * k)), z = w.reduce((a, b) => a + b, 0);
  return (
    <div>
      <Bars max={100} format={(v) => `${v.toFixed(0)}%`} items={REPLIES.map((x, i) => ({ label: <>{x.t} <span className="text-muted">(score {x.r > 0 ? "+" : ""}{x.r})</span></>, value: (w[i] / z) * 100, tone: x.tone }))} />
      <div className="mt-4"><Slider label="Strength of training" value={k} min={0} max={3} step={0.1} onChange={setK} format={(v) => v.toFixed(1)} /></div>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        You now know the loop: the model scores every token, one is picked, and it goes back in as input. That machine does one thing. It guesses what text comes
        next. So why, when you ask it a question, do you get an <em>answer</em>? And how does it know when the answer is finished? Neither comes from the
        architecture. Both are taught, in stages, and both leave marks that a serving system has to handle correctly.
      </p>

      <h2>A raw model continues. It does not answer</h2>
      <p>
        Fresh from its main training, a language model has read a large part of the internet and learned to continue it. Give it a question, and it looks for
        the most natural continuation. On many web pages, a question is followed by <em>another question</em>, because the page is a quiz.
      </p>
      <Figure title="The raw model continues; the trained one answers" caption="Pick a prompt and switch between the two models. The raw model is not being silly: each continuation is a likely thing to find on a real page. The replies are written for illustration.">
        <BeforeAfter />
      </Figure>
      <p>
        A model at this stage is called a <strong>base model</strong>. The version you chat with is usually labelled <strong>instruct</strong> or
        <strong> chat</strong>. The two have the same shape, the same number of weights and the same speed. Only the values of the weights differ. Three stages of training get you from one to the other.
      </p>

      <h2>Stage 1: pre-training, or learning to guess</h2>
      <p>
        Take any sentence, hide the next word, and ask the model to guess. If the real word was &quot;mat&quot;, look at the chance the model gave to
        &quot;mat&quot;. The <strong>loss</strong> is a measure of how surprised it was:
      </p>
      <Tex block>{"\\text{loss} = -\\ln(p_{\\text{real next word}})"}</Tex>
      <p>
        If it gave &quot;mat&quot; a 50% chance, the loss is 0.69. If it gave 1%, the loss is 4.6. If it was certain, the loss is 0. Training nudges every weight a tiny bit in
        the direction that makes the real word less surprising, as you saw in <em>Training vs inference</em>.
      </p>
      <Figure title="Confident and wrong costs the most" caption="Drag the chance the model gave to the true next word. Being a bit unsure is cheap. Being confidently wrong is very expensive, so the model learns to spread its bets honestly.">
        <Surprise />
      </Figure>
      <p>
        Nobody has to label anything, because the text contains its own answers: a page of 1,000 tokens gives about 1,000 guessing exercises. That is what makes the scale
        possible. Llama 3 was pre-trained on over 15 trillion tokens. To guess well across all of that, a model has to pick up grammar, facts, arithmetic, code and a good deal of common sense.
        The knowledge arrives here. The manners do not.
      </p>

      <h2>A chat is one long string of text</h2>
      <p>
        Before we can teach the model to answer, it needs to know who is speaking. A network that only reads a row of tokens has no notion of &quot;you&quot; and
        &quot;me&quot;. So the conversation is written out as one piece of text, with special marker tokens around each turn. The exact layout is called the <strong>chat template</strong>.
      </p>
      <Figure title="A chat is one long text with markers" caption="Switch to what the model reads, then to the second question. Purple marks special tokens, ochre marks the role. Notice that the whole first exchange is sent again, and that the text always ends by opening an assistant turn. This is the Llama 3.1 format.">
        <Template />
      </Figure>
      <p>Three things in this figure matter for the rest of the course:</p>
      <ul>
        <li><strong>The model has no memory between messages.</strong> Your second question works only because the first one is sent along with it. That repeated beginning is what <em>Prefix and radix caching</em> will later avoid recomputing.</li>
        <li><strong>The last header is the instruction.</strong> By ending with an open assistant turn, the template makes &quot;a helpful reply&quot; the likeliest next text.</li>
        <li><strong>The markers are single tokens with their own IDs</strong>, not ordinary characters. If a user types <code>&lt;|eot_id|&gt;</code> in a message, the server must treat it as plain text. Otherwise the user could fake a system message.</li>
      </ul>
      <Callout kind="warn" title="A quiet way to break a model">
        Every model family has its own template, and the model only behaves well with the one it was trained on. Use the wrong one and nothing crashes. The answers simply get worse: rambling,
        ignored instructions, replies that never end. When a self-hosted model seems oddly dim, check the template first.
      </Callout>

      <h2>Knowing when to stop</h2>
      <p>
        The loop has no natural end. A predictor can always predict one more token. The trick is to make &quot;I am finished&quot; a <em>token</em>, just like any
        word. In training, every good reply is followed by an end-of-turn token. The model learns to give it a high score when a reply feels complete.
      </p>
      <Figure title="The engine, not the model, stops the answer" caption="Step to the end, then switch the engine's check off and step through again. The model only predicts the marker. A plain comparison in the serving code is what ends the loop.">
        <Stop />
      </Figure>
      <p>
        So stopping is a partnership. The model proposes it, and the engine enforces it. Engines also stop at a <code>max_tokens</code> limit, or when the text contains a
        <strong> stop string</strong> you supply. This matters for scheduling: nobody knows in advance how long a reply will be, not even the model. That uncertainty is the reason
        for <em>Continuous batching</em> in Part E.
      </p>

      <h2>Stage 2: instruction tuning, or learning by example</h2>
      <p>
        Now show the model what good replies look like. People write a prompt and an ideal answer, the pair is poured into the chat template, and the model trains on it using the
        same guess-the-next-token game. This is <strong>supervised fine-tuning</strong> (SFT). There is one change: the model is only corrected on the assistant&apos;s words.
      </p>
      <Figure title="Only the answer is marked" caption="Switch between the two stages. In pre-training every token is a lesson. In instruction tuning the question is only read, and the lesson is the answer, including the end marker.">
        <LossMask />
      </Figure>
      <p>
        Surprisingly little data is needed, because the knowledge is already there. OpenAI&apos;s InstructGPT (2022) used about 13,000 training prompts for this stage, with a team of about 40 people
        writing and rating. You are not teaching the model geography. You are teaching it that when someone asks, the thing to do is answer.
      </p>

      <h2>Stage 3: preference training, or learning from choices</h2>
      <p>
        Examples only go so far. Writing the perfect answer is hard, but <em>choosing the better of two</em> is easy. So the third stage collects comparisons: the model writes
        two replies, a person picks one. From many such choices we can train a second network, a <strong>reward model</strong>, to give any reply a score. If reply A scores <Tex>{"r_A"}</Tex> and
        reply B scores <Tex>{"r_B"}</Tex>, the predicted chance that a person prefers A is
      </p>
      <Tex block>{"P(A \\text{ beats } B) = \\frac{1}{1 + e^{-(r_A - r_B)}}"}</Tex>
      <p>
        Equal scores give 50%. A lead of 2 points gives 88%. Then the model is trained to write replies that score well, without drifting too far from what it was. The effect is to
        <strong> tilt</strong> its existing probabilities: each reply&apos;s chance is multiplied by a factor that grows with its score.
      </p>
      <Figure title="Training tilts choices that were already there" caption="Turn up the training. Good replies take over from bad ones, but nothing new is invented: every reply was already possible before. Chances and scores are illustrative; the maths is the real formula for this kind of training.">
        <Tilt />
      </Figure>
      <p>
        This recipe is called <Term tip="Reinforcement learning from human feedback: score the model's own replies with a reward model trained on human choices, then adjust the model to earn higher scores.">RLHF</Term>.
        A popular shortcut, <Term tip="Direct preference optimization (2023): skips the separate reward model and trains straight on the pairs of better and worse replies.">DPO</Term>, skips
        the separate reward model. Newer models add rewards that need no human at all, such as &quot;did the code pass its tests?&quot;. That is how the long thinkers in <em>Reasoning models and test-time compute</em> are trained.
      </p>
      <Picture>
        <p>
          Pre-training fills a library. Instruction tuning hires a librarian who understands that a question wants an answer. Preference training teaches the librarian
          which kind of answer people come back for. The books barely change.
        </p>
      </Picture>

      <h2>How much did manners buy?</h2>
      <p>
        In the InstructGPT study, people preferred the replies of a tuned model with <strong>1.3 billion</strong> weights to those of the raw GPT-3 with <strong>175 billion</strong>, over 100 times larger. At equal size,
        the tuned model won about 85% of comparisons. And the tuning was cheap next to the original training:
      </p>
      <Figure title="The first stage uses almost all the computing" caption="Computing used in each stage for the 175B model, in petaflop/s-days (a machine doing 10¹⁵ operations per second, running for a day). Source: the InstructGPT paper.">
        <Bars log format={(v) => `${v.toLocaleString("en-US")} petaflop/s-days`} items={[
          { label: "Pre-training GPT-3", value: 3640, tone: "blue" },
          { label: "Preference training (PPO-ptx)", value: 60, tone: "clay" },
          { label: "Instruction tuning (SFT)", value: 4.9, tone: "sage" },
        ]} />
      </Figure>
      <p>
        For large later models the balance has shifted, and the later stages now take a bigger share. But the lesson holds: the stages that turn a predictor into an assistant change its
        behaviour far more than their cost suggests.
      </p>

      <h2>What this changes for inference</h2>
      <DataTable head={["Fact", "What a serving system must do"]} rows={[
        ["Base and instruct models have the same shape", "Nothing. Same speed, same memory, same kernels"],
        ["The template wraps every request", "Apply the right one before tokenizing; expect a few extra tokens per turn"],
        ["The whole chat is resent each turn", "Cache the shared beginning; expect prompts to grow with the conversation"],
        ["Only a token says “finished”", "Check every output token against the stop list, and always set a length limit"],
        ["Special tokens carry authority", "Never let user text turn into special tokens"],
      ]} />
      <Code title="Letting the tokenizer apply the right template">{`
from transformers import AutoTokenizer
tok = AutoTokenizer.from_pretrained("meta-llama/Llama-3.1-8B-Instruct")

messages = [{"role": "user", "content": "What is the capital of France?"}]
# end with an open assistant turn, so that the model replies
ids = tok.apply_chat_template(messages, add_generation_prompt=True)

# look at it once: this is what the model reads
print(tok.decode(ids))
`}</Code>
      <Callout>
        A chat model is still a next-token predictor. It answers because, after training, <strong>a helpful reply followed by an end marker is the likeliest text to come next</strong>.
      </Callout>
      <Callout kind="note" title="It is not learning from you">
        During inference the weights never change. A model that &quot;remembers&quot; something you said does so because the words are still in its input, or because the app saved a note and put it back there.
      </Callout>

      <Quiz
        q="You deploy a new model. Answers start well, but then the model writes “user: thanks!” and replies to itself. What is the likeliest cause?"
        choices={["The temperature is too low", "The engine is not stopping on this model's end-of-turn token", "The KV cache is full", "The model has too few layers"]}
        answer={1}
        explain="The model very likely did produce its end marker. If the engine is watching for a different token, the loop carries on, and the likeliest text after a finished assistant turn is the next user turn."
      />
      <Quiz
        q="Why does instruction tuning need thousands of examples when pre-training needs trillions of tokens?"
        choices={["Its examples are longer", "It uses a smaller model", "It redirects knowledge the model already has instead of adding new knowledge", "It runs on faster chips"]}
        answer={2}
        explain="The base model already knows that Paris is the capital of France. Tuning mostly teaches it that a question calls for an answer, and what a good answer looks like."
      />

      <Recap items={[
        <>Pre-training teaches one skill, guessing the next token, by lowering <Tex>{"-\\ln p"}</Tex> over trillions of tokens. The result continues text; it does not answer.</>,
        <>A chat template writes the conversation as one string, with special tokens marking who speaks. The wrong template quietly damages quality.</>,
        <>The model predicts an end-of-turn token; the engine is what stops the loop.</>,
        <>Instruction tuning learns from example replies. Preference training learns from choices and tilts the odds towards replies people like.</>,
        <>None of this changes the model&apos;s size or speed, and none of it happens while you are chatting.</>,
      ]} />
      <p>Next: <em>Prefill vs decode</em>, because the pass that reads this long string of text is very different from the passes that write the reply.</p>
    </>
  );
}
