"use client";
import { useState } from "react";
import {
  Callout, Figure, Code, DataTable, Slider, Stats, Choice, Tex, Analogy, Picture, Recap, Quiz, Term, ImageSlot,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * Widget 1: a masked sampling step, step by step.
 * Target answer: {"name": "Ada Lovelace", "age": 36}
 * Probabilities are illustrative.
 * ------------------------------------------------------------------------- */
type Cand = { tok: string; p: number; ok: boolean; why?: string };
const STEPS: { label: string; sofar: string; note: string; cands: Cand[] }[] = [
  {
    label: "1. Start", sofar: "", note: "The model's favourite is a friendly sentence. The grammar says the answer must begin with {, so only tokens that start with { survive. Two different tokens do: { alone and {\" together.",
    cands: [
      { tok: "Sure", p: 0.46, ok: false, why: "not JSON" }, { tok: "{", p: 0.22, ok: true }, { tok: "Here", p: 0.14, ok: false, why: "not JSON" },
      { tok: "{\"", p: 0.08, ok: true }, { tok: "```", p: 0.07, ok: false, why: "not JSON" }, { tok: "(others)", p: 0.03, ok: false },
    ],
  },
  {
    label: "2. A key", sofar: "{", note: "The schema requires the key \"name\" first. \"name and a lone \" are both prefixes of \"name\":, so both are allowed. \"Name is a different key, and } would close an object that is missing required fields.",
    cands: [
      { tok: "\"name", p: 0.8, ok: true }, { tok: "\"", p: 0.1, ok: true }, { tok: "\"Name", p: 0.05, ok: false, why: "wrong key" },
      { tok: "}", p: 0.03, ok: false, why: "fields missing" }, { tok: "⏎", p: 0.02, ok: false, why: "whitespace not allowed here" },
    ],
  },
  {
    label: "3. Inside a string", sofar: "{\"name\": \"", note: "Inside a string almost anything goes, so the mask removes very little. Only a raw line break is banned, because JSON strings may not contain one unescaped.",
    cands: [
      { tok: "Ada", p: 0.88, ok: true }, { tok: "A", p: 0.04, ok: true }, { tok: " Ada", p: 0.05, ok: true }, { tok: "⏎", p: 0.03, ok: false, why: "raw newline in string" },
    ],
  },
  {
    label: "4. A number", sofar: "{\"name\": \"Ada Lovelace\", \"age\": ", note: "The schema says age is an integer. Writing \"36\" with quotes would make it a string, and \"thirty\" is not a number at all. Only digits survive.",
    cands: [
      { tok: "36", p: 0.7, ok: true }, { tok: "\"", p: 0.2, ok: false, why: "string, not integer" }, { tok: "thirty", p: 0.05, ok: false, why: "not a number" }, { tok: "3", p: 0.05, ok: true },
    ],
  },
  {
    label: "5. The end", sofar: "{\"name\": \"Ada Lovelace\", \"age\": 36", note: "The schema has no more fields and forbids extra ones, so a comma is banned. More digits would still be a valid integer, so they stay allowed; the model prefers to close.",
    cands: [
      { tok: "}", p: 0.7, ok: true }, { tok: ",", p: 0.25, ok: false, why: "no more fields allowed" }, { tok: "0", p: 0.05, ok: true },
    ],
  },
];

function MaskStep() {
  const [s, setS] = useState(0);
  const st = STEPS[s];
  const kept = st.cands.filter((c) => c.ok).reduce((a, c) => a + c.p, 0);
  return (
    <div>
      <Choice value={s} onChange={setS} options={STEPS.map((x, i) => ({ value: i, label: x.label }))} />
      <div className="mt-4 rounded-xl bg-sunken p-3 font-mono text-[13px] text-ink break-words">
        <span className="text-muted">so far: </span>{st.sofar || "(nothing yet)"}<span className="text-muted">▍</span>
      </div>
      <div className="mt-3">
        <DataTable
          head={["Candidate token", "Model's probability", "Grammar", "After the mask"]}
          rows={st.cands.map((c) => [
            <code key="t">{c.tok}</code>,
            `${Math.round(c.p * 100)}%`,
            c.ok ? "allowed" : `blocked${c.why ? ` (${c.why})` : ""}`,
            c.ok ? `${Math.round((c.p / kept) * 100)}%` : "0%",
          ])}
        />
      </div>
      <p className="mt-2 font-sans text-sm leading-relaxed text-soft">{st.note}</p>
      <p className="mt-1 font-sans text-xs text-muted">Probabilities are illustrative; the token splits are typical of a modern BPE tokenizer.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Widget 2: can mask generation hide behind the forward pass?
 * ------------------------------------------------------------------------- */
function MaskBudget() {
  const [batch, setBatch] = useState(64);
  const [logUs, setLogUs] = useState(1.7); // log10 microseconds per mask
  const us = Math.pow(10, logUs);
  const threads = 8;
  const gpuMs = 12; // illustrative decode step for a mid-size model at this batch
  const cpuMs = (batch * us) / threads / 1000;
  const hidden = cpuMs <= gpuMs;
  const step = Math.max(gpuMs, cpuMs);
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Requests with a grammar in the batch" value={batch} min={1} max={256} onChange={setBatch} />
        <Slider label="CPU time to build one mask" value={logUs} min={1} max={4} step={0.1} onChange={setLogUs}
          format={(v) => { const x = Math.pow(10, v); return x >= 1000 ? `${(x / 1000).toFixed(1)} ms` : `${Math.round(x)} µs`; }} />
      </div>
      <Stats items={[
        ["GPU forward pass", `${gpuMs} ms`],
        [`Mask work (${threads} CPU threads)`, `${cpuMs.toFixed(2)} ms`],
        ["Hidden behind the GPU?", hidden ? "yes" : "no"],
        ["Step time", `${step.toFixed(1)} ms${hidden ? "" : ` (+${Math.round((step / gpuMs - 1) * 100)}%)`}`],
      ]} />
      <p className="mt-3 font-sans text-xs text-muted">
        Illustrative: a 12 ms decode step and 8 CPU threads building masks while the GPU runs. Checking all 128,256 tokens one by one in Python takes milliseconds per mask;
        precomputed and cached masks take tens of microseconds.
      </p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Your app asks the model to read an email and return the sender&rsquo;s name and age as JSON, so the next line of code can do <code>json.loads(reply)</code>.
        The model is good at this. It answers correctly 99.5% of the time. The other 0.5% of the time it starts with &ldquo;Sure! Here is the JSON:&rdquo;, or wraps the answer in a code fence,
        or forgets a closing brace because it ran out of tokens, or writes <code>&quot;age&quot;: &quot;thirty-six&quot;</code>. At a million requests a day, that is five thousand crashes.
      </p>
      <p>
        This chapter shows how a serving engine makes such failures <em>impossible</em> rather than rare. The trick is small and happens inside the sampler: before each token is chosen,
        every token that would break the required format gets its probability set to zero. You will see how a JSON schema becomes a machine that knows which tokens are legal,
        why doing that fast for a 128,000-token vocabulary is the hard part, and how engines hide the cost and even use the grammar to skip work.
      </p>

      <h2>Why asking nicely is not enough</h2>
      <p>
        Recall from <em>From scores to the next word</em> how a token is chosen: the model outputs a score (a <em>logit</em>) for every token in the vocabulary, softmax turns the scores into
        probabilities, and the sampler draws one. Nothing in that process knows about JSON. A good prompt makes the right tokens very likely, but &ldquo;very likely&rdquo; is not &ldquo;always&rdquo;.
        At temperature 0.7, a token with 2% probability will be picked about once in fifty times it is offered, and an answer offers hundreds of such chances.
      </p>
      <p>
        The usual workarounds are all costly. Retrying a failed request pays for the whole generation again and adds latency. Repairing broken JSON with clever parsing works sometimes and silently
        changes meaning other times. Fine-tuning the model on the format makes failures rarer but never zero. What we want is a guarantee.
      </p>

      <h2>The idea: forbid wrong tokens before sampling</h2>
      <p>
        At each step, the engine knows the text generated so far and the format it must follow. So it can ask, for every token in the vocabulary: <em>if this token came next, could the text still
        end up valid?</em> Tokens that fail get their logit set to <Tex>{"-\\infty"}</Tex>. After softmax, <Tex>{"e^{-\\infty} = 0"}</Tex>, so they have probability zero, and the remaining probability is shared out among the legal tokens in the same proportions as before:
      </p>
      <Tex block>{"p'_i = \\frac{p_i \\cdot m_i}{\\sum_j p_j \\cdot m_j}, \\qquad m_i = \\begin{cases} 1 & \\text{token } i \\text{ keeps the output valid} \\\\ 0 & \\text{otherwise} \\end{cases}"}</Tex>
      <p>
        This is called <strong>constrained decoding</strong> (also guided decoding or structured output). The vector <Tex>{"m"}</Tex> is the <strong>token mask</strong>.
        The model still does all the thinking: it chooses the name, the age and the wording. The mask only removes choices that would break the format.
      </p>
      <p>Walk through one answer. The schema asks for an object with a string <code>name</code> and an integer <code>age</code>, in that order, with nothing else:</p>
      <Figure caption="Click through the five moments. In each, compare the model's own probabilities with what is left after the mask. Notice step 1: the model's favourite token, 'Sure', is removed, and the 30% of probability on legal tokens is scaled up to 100%.">
        <MaskStep />
      </Figure>
      <ImageSlot
        id="logit-mask-bars"
        title="Masking logits before sampling"
        brief={<>Two bar charts stacked, same x-axis of six candidate tokens: &ldquo;Sure&rdquo;, &ldquo;{"{"}&rdquo;, &ldquo;Here&rdquo;, &ldquo;{"{\""}&rdquo;, &ldquo;```&rdquo;, &ldquo;others&rdquo;.
          Top chart &ldquo;model&rsquo;s probabilities&rdquo;: 46%, 22%, 14%, 8%, 7%, 3%. A row of tick/cross marks between the charts labelled &ldquo;mask from the grammar&rdquo;: only the two brace tokens get a tick.
          Bottom chart &ldquo;after masking and renormalising&rdquo;: crossed bars flat at 0, brace bars at 73% and 27%. The reader should notice that blocked bars vanish and the survivors keep their relative sizes.</>}
      />
      <Analogy title="A form with input rules">
        <p>
          Think of a paper form with boxes: a box for the name, and a box for the age that only has room for digits. You can write anything you like in the name box, but you cannot write
          &ldquo;thirty-six&rdquo; in the age box or add a paragraph between the boxes. Constrained decoding turns the model&rsquo;s free text into filling in that form, one pen stroke at a time.
          Where the analogy breaks: on paper you see the whole form at once, while the engine must decide after every single token which strokes are still allowed.
        </p>
      </Analogy>

      <h2>From schema to a machine that tracks the format</h2>
      <p>
        To build the mask, the engine needs to know, after any prefix, what may come next. For a simple format the right tool is a regular expression. Our schema, with fixed spacing, is this pattern:
      </p>
      <Code title="the schema written as a regular expression">{`\\{"name": "([^"\\\\\\x00-\\x1f]|\\\\.)*", "age": -?(0|[1-9][0-9]*)\\}`}</Code>
      <p>
        Read it left to right: a brace, the exact text <code>&quot;name&quot;: &quot;</code>, any run of characters that are not quotes, backslashes or control characters (or are escaped),
        a closing quote, the exact text <code>, &quot;age&quot;: </code>, an optional minus sign and digits without a leading zero, then the closing brace.
      </p>
      <p>
        Any regular expression can be turned into a <Term tip="A machine with a fixed set of states. It reads one character at a time and moves from state to state along labelled arrows. Some states are marked 'accept'.">finite-state machine</Term> (FSM):
        a set of numbered states with arrows between them, each arrow labelled with the characters that may come next. The machine starts in state 0, follows one arrow per character, and the text is
        valid if it ends in an accepting state. If no arrow fits a character, that character is illegal right now. The engine keeps one current state per request and moves it forward after every token.
      </p>
      <ImageSlot
        id="schema-fsm"
        title="The schema as a state machine"
        brief={<>A left-to-right chain of circles (states). Long forced stretches can be drawn as one fat arrow labelled with the literal text: state 0 →&ldquo;{"{\"name\": \""}&rdquo;→ state 1.
          State 1 has a self-loop labelled &ldquo;any char except &quot; \ or control&rdquo; and an arrow &ldquo;&quot;&rdquo; to state 2. State 2 →&ldquo;{", \"age\": "}&rdquo;→ state 3. State 3 →&ldquo;- (optional)&rdquo;→ state 4,
          state 3/4 → &ldquo;1–9&rdquo; → state 5 with a self-loop &ldquo;0–9&rdquo;, and a separate arrow &ldquo;0&rdquo; to state 6. States 5 and 6 →&ldquo;{"}"}&rdquo;→ a double-circled accept state.
          Highlight the current state for the prefix <code>{"{\"name\": \"Ada"}</code> (state 1). The reader should notice that most of the machine is forced text, and freedom exists only inside the string and the number.</>}
      />

      <h2>The hard part: tokens are not characters</h2>
      <p>
        The FSM reads characters, but the model emits tokens, and a token can be several characters: <code>{"{\""}</code>, <code>&quot;name</code>, <code>&quot;:</code>, <code> Lovelace</code>.
        To know whether a token is legal, the engine must run the FSM over all of the token&rsquo;s characters and check it never falls off. A token like <code>{"\","}</code> crosses from inside the string, past the closing quote, into the comma.
        And it must do this for every token in the vocabulary, since the mask has one entry per token. For Llama 3 that is 128,256 checks per request per step.
      </p>
      <p>
        Do the arithmetic. If each check takes about 0.1 µs, one mask takes about 13 ms. A decode step for a mid-size model takes roughly 10 to 30 ms for the <em>whole batch</em>.
        With 64 requests each needing a mask, a naive approach would make the CPU, not the GPU, the bottleneck by a factor of tens. The question of structured output is really a question of speed.
      </p>
      <h3>Precompute: an index from state to allowed tokens</h3>
      <p>
        The key insight, published by the authors of the Outlines library (Willard and Louf, 2023), is that the set of legal tokens depends only on the FSM state, not on how the text got there.
        A regex FSM has a modest number of states. So before generation starts, the engine walks every state, tries every token once, and stores the result: <em>state → allowed tokens</em>.
        At run time, building a mask is a table lookup. The expensive work happens once per schema, and engines cache compiled schemas so that the second request with the same schema pays nothing.
      </p>
      <ImageSlot
        id="token-index"
        title="Precomputing which tokens each state allows"
        brief={<>Left: the same small FSM, reduced to four labelled states (0 start, 1 inside string, 3 expecting number, 5 inside number). Middle: an arrow labelled &ldquo;once per schema: try all 128,256 tokens from each state&rdquo;.
          Right: a table with one row per state and a long thin bit-strip per row (128,256 bits), mostly dark (blocked) with a few light cells. Row 0 lights only tokens starting with {"{"}; row 1 is almost all light;
          row 3 lights digits and &ldquo;-&rdquo;; row 5 lights digits and {"}"}. Below: &ldquo;at run time: mask = table[state] (a lookup)&rdquo;. The reader should notice that the hard work moved from every step to once per schema.</>}
      />

      <h2>Nesting needs a stack: context-free grammars</h2>
      <p>
        Regular expressions have one big limit: they cannot count. Real JSON nests objects inside lists inside objects, to any depth. To know whether a <code>{"}"}</code> or a <code>]</code> may come next, you must remember
        every bracket still open, in order. No machine with a fixed number of states can do that for unlimited depth. That kind of language needs a <Term tip="A grammar made of rules that can refer to themselves, like 'value = object | array | string', where an object contains values. It describes nested structure. Programming languages and JSON are context-free.">context-free grammar</Term>,
        and the matching machine is a <strong>pushdown automaton</strong>: an FSM plus a stack. Opening a bracket pushes onto the stack; closing one pops.
      </p>
      <p>
        Here is a context-free grammar for our person object in GBNF, the grammar format of llama.cpp. Each rule names a piece and says what it is made of:
      </p>
      <Code title="person.gbnf (llama.cpp grammar)">{`root   ::= "{" ws "\\"name\\":" ws string "," ws "\\"age\\":" ws int ws "}"
string ::= "\\"" ( [^"\\\\] | "\\\\" . )* "\\""
int    ::= "-"? ( "0" | [1-9] [0-9]* )
ws     ::= [ \\t\\n]?

# use it:  llama-server -m model.gguf --grammar-file person.gbnf`}</Code>
      <p>
        The stack makes precomputing harder, since the legal tokens now depend on what is on the stack, and the stack can be anything. <strong>XGrammar</strong> (Dong et al., 2024, from the MLC and CMU groups) solved this
        with one observation: for most tokens, the answer depends only on the current position in the grammar, not on the rest of the stack. It calls those <em>context-independent</em> tokens and precomputes their answers
        for every grammar position. Only the small minority of <em>context-dependent</em> tokens, typically ones that could close a bracket and climb up the stack, are checked at run time.
        Together with a stack that shares structure between alternatives and a fast C++ implementation, the paper reported up to 100 times speedup over earlier solutions. XGrammar is now a default backend in vLLM, SGLang and TensorRT-LLM;
        Microsoft&rsquo;s llguidance, written in Rust, is the other common choice, and vLLM can use either.
      </p>
      <Quiz
        q="Why can't a regular expression (a finite-state machine) enforce arbitrary nested JSON?"
        choices={[
          "Regular expressions do not support the { character",
          "Checking that every bracket is closed in the right order needs memory that grows with nesting depth; a machine with a fixed number of states cannot remember unlimited depth",
          "Regular expressions are too slow on GPUs",
          "JSON uses Unicode",
        ]}
        answer={1}
        explain="To accept { { { } } } but reject { { } you must count how many brackets are open, and of which kind. A finite-state machine can only count up to its number of states. A pushdown automaton adds a stack, which grows as deep as the nesting needs."
      />

      <h2>Inside the engine: one mask per request, every step</h2>
      <p>
        Now place this in the engine from <em>Inside a serving engine</em>. Each request in the batch may have its own schema, or none. For each one, the engine keeps a grammar matcher holding the current state and stack.
        Every step:
      </p>
      <ol>
        <li>The scheduler builds the batch, and the GPU starts the forward pass.</li>
        <li><strong>While the GPU runs</strong>, CPU threads build the mask for each constrained request from its matcher&rsquo;s current state.</li>
        <li>The masks are copied to the GPU as <strong>bitmasks</strong>: one bit per token, 128,256 bits ≈ 16 KB per request. Even for 256 requests that is about 4 MB, a trivial copy.</li>
        <li>A small kernel sets the masked logits to <Tex>{"-\\infty"}</Tex>, and the sampler draws as usual (temperature, top-p and so on still apply to the survivors).</li>
        <li>Each matcher advances by the token that was chosen, ready for the next step.</li>
      </ol>
      <p>
        Step 2 is the important one, and it is the same CPU-GPU overlap you saw at the end of the last chapter: the mask is not needed until the logits come out, so its cost is hidden if it is shorter than the forward pass.
      </p>
      <Figure caption="Drag the CPU time per mask from 10 µs to 10 ms. Notice that precomputed masks (tens of µs) hide completely behind the GPU even at batch 256, while millisecond masks make every request in the batch wait.">
        <MaskBudget />
      </Figure>
      <ImageSlot
        id="mask-overlap-timeline"
        title="Building masks while the GPU computes"
        brief={<>A two-lane timeline over two decode steps. Lane &ldquo;GPU&rdquo;: long bars &ldquo;forward pass k&rdquo;, then a thin sliver &ldquo;apply mask + sample&rdquo;, then &ldquo;forward pass k+1&rdquo;.
          Lane &ldquo;CPU&rdquo;: short bars &ldquo;build masks for step k (64 requests)&rdquo; starting at the same moment as forward pass k and ending well before it, then a tiny bar &ldquo;advance matchers&rdquo; after sampling.
          A dashed arrow from the end of the CPU mask bar to the &ldquo;apply mask&rdquo; sliver labelled &ldquo;16 KB bitmask per request&rdquo;. Second version below, labelled &ldquo;slow masks&rdquo;: the CPU bar is longer than
          the forward pass and the GPU lane shows a gap &ldquo;GPU idle&rdquo;. The reader should notice the mask is free only when it fits inside the forward pass.</>}
      />

      <h2>Free tokens: jumping over forced text</h2>
      <p>
        The grammar does more than block tokens. Look at the FSM again: after the first brace, the next characters must be exactly <code>&quot;name&quot;: &quot;</code>. After the name closes, the next characters must be exactly
        <code>, &quot;age&quot;: </code>. In our answer <code>{"{\"name\": \"Ada Lovelace\", \"age\": 36}"}</code>, 19 of the 35 characters were never a choice. Yet a plain engine still runs one full forward pass,
        reading every weight from memory, for each of those tokens, only to have the mask leave a single option.
      </p>
      <p>
        <strong>Jump-forward decoding</strong>, introduced by SGLang in early 2024 together with a &ldquo;compressed&rdquo; FSM that merges chains of single-option states, skips that. When the grammar allows only one continuation,
        the engine appends the whole forced string at once and processes those tokens in the next forward pass together, like a small chunk of prefill. Recall from <em>Prefill vs decode</em> that processing several tokens in one pass
        costs about the same as one in memory-bound decode, so a forced stretch of 5 tokens costs one step instead of five. SGLang reported up to about 2× lower latency for JSON decoding.
      </p>
      <p>
        There is a catch, and it is the same token-boundary problem as before. The model might naturally have written <code>&quot;:</code> as one token and <code> &quot;</code> as another; if the engine tokenizes the forced string differently,
        the model sees a token split it rarely saw in training. Careful implementations re-tokenize at the boundary so the text looks the way the model would have produced it.
      </p>
      <ImageSlot
        id="jump-forward"
        title="Normal constrained decoding versus jump-forward"
        brief={<>Two rows of token boxes for the same output <code>{"{\"name\": \"Ada Lovelace\", \"age\": 36}"}</code>. Top row &ldquo;normal&rdquo;: every token is its own box, each with a small
          &ldquo;1 forward pass&rdquo; tick underneath; forced tokens shaded grey with the label &ldquo;only one legal choice&rdquo;. Bottom row &ldquo;jump-forward&rdquo;: forced stretches merged into single wide grey boxes
          (&ldquo;{"{\"name\": \""}&rdquo;, &ldquo;{"\", \"age\": "}&rdquo;) with one tick each; the free tokens (Ada, Lovelace, 36, {"}"}) keep their own ticks. Count of ticks at the right of each row (for example 13 vs 7).
          The reader should notice that forced text needs no sampling, only a cheap prefill.</>}
      />

      <h2>Using it</h2>
      <p>
        Most engines accept the OpenAI form of the request: you send a JSON Schema in <code>response_format</code>.
      </p>
      <Code title="request a schema with the OpenAI-style API (works with vLLM, SGLang, TensorRT-LLM)">{`from openai import OpenAI
client = OpenAI(base_url="http://localhost:8000/v1", api_key="none")

schema = {
    "type": "object",
    "properties": {"name": {"type": "string"}, "age": {"type": "integer"}},
    "required": ["name", "age"],
    "additionalProperties": False,
}
r = client.chat.completions.create(
    model="meta-llama/Llama-3.1-8B-Instruct",
    messages=[{"role": "user", "content": "Ada Lovelace, 36, wrote to us. Extract name and age."}],
    response_format={"type": "json_schema",
                     "json_schema": {"name": "person", "schema": schema, "strict": True}},
)
print(r.choices[0].message.content)   # {"name": "Ada Lovelace", "age": 36}`}</Code>
      <p>
        vLLM also takes simpler constraints through its own <code>structured_outputs</code> field: a fixed list of choices, a regex, or a full grammar. A list of choices is the cheapest classifier there is:
      </p>
      <Code title="vLLM: constrain the answer to one of a few strings">{`r = client.chat.completions.create(
    model="meta-llama/Llama-3.1-8B-Instruct",
    messages=[{"role": "user", "content": "Is this review positive or negative? 'Battery died in a day.'"}],
    extra_body={"structured_outputs": {"choice": ["positive", "negative"]}},
)
# server side, the backend is picked with  --structured-outputs-config.backend  (default: auto)`}</Code>
      <p>
        <strong>Tool calling</strong> uses the same machinery. When a model decides to call a function, its arguments must match the function&rsquo;s parameter schema, and engines can enforce that with a grammar so a tool call never arrives as broken JSON.
        You will see why this matters so much in <em>Agentic and multi-step workloads</em>.
      </p>
      <Picture>
        <p>
          Picture a sieve held under the model&rsquo;s output at every step. The model pours out its probabilities over 128,000 tokens; the sieve, shaped by the grammar and the text so far, lets through only the tokens that keep the answer valid.
          The sieve is precomputed so it costs almost nothing, it is built while the GPU is busy, and when the sieve has only one hole, the engine does not bother pouring at all.
        </p>
      </Picture>
      <Callout>
        Constrained decoding turns a format from a request into a guarantee by setting illegal tokens&rsquo; probabilities to zero before sampling. Its real engineering problem is speed: a mask over 128,000 tokens per request per step
        must be precomputed per grammar and built while the GPU runs, or the CPU becomes the bottleneck.
      </Callout>

      <h2>What constraints cannot fix</h2>
      <p>
        A guarantee of valid JSON is not a guarantee of a good answer. Keep these in mind:
      </p>
      <ul>
        <li><strong>Valid but wrong.</strong> The mask ensures <code>age</code> is an integer, not that it is the right integer. Garbage in a valid shape is still garbage.</li>
        <li><strong>Forced too early, thinking is cut short.</strong> Some studies (for example &ldquo;Let Me Speak Freely?&rdquo;, Tam et al., 2024) found that strict formats can lower accuracy on reasoning tasks, because the model must commit to an answer immediately.
          Two fixes: put a free-text <code>&quot;reasoning&quot;</code> field <em>before</em> the answer field in the schema, so the model thinks first; or use a reasoning model and apply the grammar only after its thinking ends
          (vLLM does this when you pass a <code>--reasoning-parser</code>).</li>
        <li><strong>Field order matters.</strong> The model fills fields in schema order. Put the fields that depend on others last.</li>
        <li><strong>Running out of tokens.</strong> If <code>max_tokens</code> is reached in the middle of the object, the output is cut off and invalid anyway. Leave enough room, and check the finish reason.</li>
        <li><strong>Endless whitespace.</strong> If the grammar allows any amount of whitespace between fields, a confused model can emit newlines forever, all perfectly &ldquo;valid&rdquo;. Engines restrict whitespace by default; be careful when you loosen it.</li>
        <li><strong>Unsupported schema features.</strong> Some JSON Schema keywords (complex patterns, conditional schemas) are not supported by every backend. Test your schema on the engine you deploy.</li>
      </ul>
      <Callout kind="warn" title="The mask changes the distribution">
        Renormalising over the legal tokens is not the same as asking what the model would say if it &ldquo;wanted&rdquo; to write this format. When the model&rsquo;s favourite tokens are all blocked, the survivors may be odd low-probability tokens.
        A good prompt that already makes the format likely, plus the mask as a safety net, gives better answers than the mask alone.
      </Callout>
      <Quiz
        q="A batch of 128 requests all use the same JSON schema. Which part of the work is done once, and which part is done for every request at every step?"
        choices={[
          "Everything is done once for the whole batch",
          "Compiling the schema into an automaton and precomputing token masks is done once (and cached); tracking each request's state and building its mask from that state is done per request per step",
          "Each request recompiles the schema at every step",
          "Masks are computed on the GPU, so nothing runs per request",
        ]}
        answer={1}
        explain="The compiled grammar and its token tables depend only on the schema, so they are built once and shared. But each request is at a different point in its output (one is in the name, another is writing digits), so each has its own state and needs its own mask every step. That per-step part is what must be fast and overlapped with the forward pass."
      />
      <Recap items={[
        <>Prompting makes valid output likely, not certain; constrained decoding makes it certain by setting the logits of format-breaking tokens to <Tex>{"-\\infty"}</Tex> before sampling.</>,
        <>A schema or regex becomes a finite-state machine; nested JSON needs a context-free grammar and a pushdown automaton (FSM plus stack).</>,
        <>Tokens span several characters and the vocabulary has about 128,000 entries, so masks are precomputed per grammar state (Outlines) or mostly precomputed with a few run-time checks (XGrammar).</>,
        <>In the engine, each request keeps its own grammar state; masks are built on the CPU while the GPU runs the forward pass and sent as 16 KB bitmasks.</>,
        <>Forced stretches of text can be appended without sampling (jump-forward), and the format guarantee does not make the content right: let the model reason before it answers.</>,
      ]} />
      <p>Next: the lesson <em>Operating inference in production</em> begins with <em>Request routing and load balancing</em>, where we decide which of many engine replicas should receive each request.</p>
    </>
  );
}
