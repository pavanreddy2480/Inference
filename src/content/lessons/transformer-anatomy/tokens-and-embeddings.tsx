"use client";
import { motion } from "motion/react";
import { useState } from "react";
import { Callout, Figure, Stepper, Svg, Box, Arrow, Label, Slider, Tex, palette, fmt } from "@/components/kit";

const pieces = ["In", "ference", " is", " un", "believ", "ably", " fast"];
const ids = [644, 5441, 374, 653, 24739, 4501, 5043]; // illustrative ids, not from a real tokenizer
const vec = (id: number) => [1.3, 2.1, 3.7, 4.9].map((k) => Math.sin(id * k) * 0.9);

function Pipeline() {
  const steps = [
    { title: "Raw text", text: "The model never sees characters. It sees integers, so the first job is turning text into a sequence of them." },
    { title: "Tokenize", text: "A tokenizer (usually byte-pair encoding) splits text into pieces from a fixed vocabulary. Common words are one token; rare words split into several." },
    { title: "Look up ids", text: "Each piece maps to an integer id: its row number in the vocabulary. (Ids here are illustrative.)" },
    { title: "Embedding lookup", text: "The embedding table E has one row per vocabulary entry. Indexing row id gives that token's vector of length d_model. No arithmetic, just a gather." },
  ];
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={660} h={290} label="Pipeline from text to token ids to embedding vectors">
        <Label x={330} y={22} size={15} tone="ink" bold>“Inference is unbelievably fast”</Label>
        {pieces.map((p, k) => (
          <motion.g key={k} animate={{ opacity: s >= 1 ? 1 : 0 }}>
            <Box x={8 + k * 92} y={44} w={84} h={34} label={`${p.replace(" ", "·")}`} tone="blue" fill />
            <Arrow x1={50 + k * 92} y1={78} x2={50 + k * 92} y2={96} active={s >= 2} />
          </motion.g>
        ))}
        {pieces.map((_, k) => (
          <motion.g key={k} animate={{ opacity: s >= 2 ? 1 : 0 }}>
            <Box x={8 + k * 92} y={98} w={84} h={30} label={String(ids[k])} tone="ochre" fill size={13} />
          </motion.g>
        ))}
        <motion.g animate={{ opacity: s >= 3 ? 1 : 0.15 }}>
          <rect x={8} y={156} width={644} height={44} rx={10} fill={palette.plum} fillOpacity={0.14} stroke={palette.plum} strokeWidth={1.5} />
          <Label x={330} y={176} size={13} tone="ink" bold>Embedding table E  (vocab V × d_model)</Label>
          <Label x={330} y={192} size={12}>row 644 · row 5441 · row 374 · …</Label>
          {pieces.map((_, k) => <Arrow key={k} x1={50 + k * 92} y1={128} x2={50 + k * 92} y2={156} tone="plum" />)}
          {pieces.map((_, k) => <Arrow key={`o${k}`} x1={50 + k * 92} y1={200} x2={50 + k * 92} y2={218} tone="plum" />)}
          {pieces.map((p, k) => (
            <g key={`v${k}`}>
              {vec(ids[k]).map((v, j) => (
                <rect key={j} x={12 + k * 92 + j * 19} y={220} width={17} height={30} rx={3} fill={v > 0 ? palette.clay : palette.blue} fillOpacity={0.25 + Math.abs(v) * 0.6} />
              ))}
              <Label x={50 + k * 92} y={266} size={11}>[… d_model]</Label>
            </g>
          ))}
        </motion.g>
      </Svg>
    )} />
  );
}

function EmbedCalc() {
  const [vocab, setVocab] = useState(128256);
  const [d, setD] = useState(4096);
  const p = vocab * d;
  return (
    <div className="space-y-2">
      <Slider label="Vocabulary size V" value={vocab} min={16000} max={260000} step={1000} onChange={setVocab} format={(v) => fmt(v)} />
      <Slider label="Hidden size d_model" value={d} min={1024} max={8192} step={256} onChange={setD} />
      <div className="mt-3 grid grid-cols-3 gap-3 text-center">
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">Embedding params</div><div className="font-mono text-sm">{fmt(p)}</div></div>
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">FP16 size</div><div className="font-mono text-sm">{fmt(p * 2, "B")}</div></div>
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">With untied output head</div><div className="font-mono text-sm">{fmt(p * 2)} params</div></div>
      </div>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        A transformer is a function from lists of numbers to lists of numbers. Before any attention happens, text has to become
        numbers, and that conversion decides both what the model can express and how much work each request costs.
      </p>

      <h2>From text to tokens</h2>
      <p>
        A <strong>token</strong> is the unit the model reads and writes: a word, a word fragment, or a few bytes. The
        <strong> vocabulary</strong> (size <Tex>{"V"}</Tex>, typically 32K–256K entries) is learned once, before training, by an
        algorithm such as byte-pair encoding: start from bytes and repeatedly merge the most frequent adjacent pair.
        English averages roughly 0.75 words per token; code, numbers and non-Latin scripts usually take more tokens per character.
      </p>
      <Figure caption="Step through the pipeline. Token splits and ids are illustrative; real tokenizers differ.">
        <Pipeline />
      </Figure>

      <h2>Embeddings: ids become vectors</h2>
      <p>
        An id is just a label; there is no meaning in 5441 being near 5442. The <strong>embedding table</strong> is a learned matrix
        <Tex>{"E \\in \\mathbb{R}^{V \\times d_{model}}"}</Tex>. Token <Tex>{"i"}</Tex> becomes row <Tex>{"E_i"}</Tex>. Training pushes tokens used in similar
        contexts toward similar vectors. From here on the model works with a matrix <Tex>{"X \\in \\mathbb{R}^{n \\times d_{model}}"}</Tex>:
        one row per token, <Tex>{"n"}</Tex> being the sequence length.
      </p>
      <p>
        Attention on its own is blind to order, so position must be injected. Early models added a position vector to each embedding.
        Most modern LLMs instead rotate queries and keys by an angle that depends on position (RoPE), applied inside attention, so
        the embedding step stays a pure lookup.
      </p>

      <h2>The same table, reversed</h2>
      <p>
        At the far end the model must turn a final vector back into a probability for each of the <Tex>{"V"}</Tex> tokens. That output
        head is another <Tex>{"V \\times d_{model}"}</Tex> matrix. Some models reuse the embedding table for it (<em>tied</em> weights);
        Llama-style models keep them separate.
      </p>
      <Figure caption="Defaults match Llama 3 8B (V ≈ 128K, d_model = 4096): about 0.5B parameters per table, a few percent of the model.">
        <EmbedCalc />
      </Figure>

      <Callout kind="warn" title="Why this matters for serving">
        Cost is per <em>token</em>, not per word. A bigger vocabulary shortens sequences (less attention and KV cache per sentence) but
        enlarges the table and the output layer, which is computed for every generated token.
      </Callout>
      <p>Next: what the model does with these vectors, starting with self-attention.</p>
    </>
  );
}
