"use client";
import { useState } from "react";
import {
  Callout, Choice, Code, DataTable, Figure, Slider, Stats, Tex, Term,
  Analogy, Picture, Recap, Quiz, ImageSlot,
} from "@/components/kit";

const EFF = 0.55 * 989e12; // achieved FLOP/s on an H100 for large compute-bound passes (assumption)
const HBM = 3.35e12; // H100 SXM bandwidth
const CPU_BW = 200e9; // a two-socket server CPU's DRAM bandwidth, roughly

/* ----------------------------------------------------------------------------
 * Figure 1: how many tokens is a picture?
 * One visual token per 28 × 28 pixels (Qwen2-VL: 14-px patches merged 2 × 2;
 * Anthropic's documented formula uses the same 28-px blocks).
 * ------------------------------------------------------------------------- */
function ImageTokens() {
  const [w, setW] = useState(1000);
  const [h, setH] = useState(1000);
  const [n, setN] = useState(1);
  const tok = Math.ceil(w / 28) * Math.ceil(h / 28);
  const patches = tok * 4; // 14-px patches the vision encoder sees
  const encFlops = 2 * 675e6 * patches + patches * patches * 32 * 2 * 1280; // 675M-param ViT, 32 layers, width 1280
  const llmFlops = 2 * 7.6e9 * tok; // a 7B-class language model
  const totalMs = ((encFlops + llmFlops) * n) / EFF * 1000;
  const kvMB = (tok * n * 131072) / 1e6; // 128 KiB per token, Llama 3 8B-like
  const words = Math.round(tok * n * 0.75);
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Image width" value={w} min={224} max={3000} step={28} onChange={setW} format={(v) => `${v} px`} />
        <Slider label="Image height" value={h} min={224} max={3000} step={28} onChange={setH} format={(v) => `${v} px`} />
        <Slider label="Images in the prompt" value={n} min={1} max={20} onChange={setN} />
      </div>
      <Stats items={[
        ["Visual tokens per image", tok.toLocaleString("en-US")],
        ["Total prompt tokens from images", (tok * n).toLocaleString("en-US")],
        ["Same as about this many words", words.toLocaleString("en-US")],
      ]} />
      <Stats items={[
        ["Vision encoder work", `${((encFlops * n) / 1e12).toFixed(1)} TFLOP`],
        ["Language-model prefill work", `${((llmFlops * n) / 1e12).toFixed(1)} TFLOP`],
        ["Prefill time / KV memory", `${totalMs.toFixed(0)} ms · ${kvMB >= 1000 ? (kvMB / 1000).toFixed(1) + " GB" : kvMB.toFixed(0) + " MB"}`],
      ]} />
      <p className="mt-2 text-center text-xs text-muted">
        One token per 28 × 28 pixels, no resizing (real APIs cap and downscale large images). Encoder modelled on Qwen2-VL&rsquo;s 675M-parameter ViT with full attention; language model 7B-class with 128 KiB of KV per token; one H100 at 55% of peak. Rough estimates.
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Figure 2: what does a vector index cost?
 * ------------------------------------------------------------------------- */
type Prec = "fp32" | "fp16" | "int8" | "binary";
const BYTES: Record<Prec, number> = { fp32: 4, fp16: 2, int8: 1, binary: 1 / 8 };
function VectorIndex() {
  const [exp, setExp] = useState(7); // 10^exp vectors
  const [dim, setDim] = useState<number>(768);
  const [prec, setPrec] = useState<Prec>("fp16");
  const n = 10 ** exp;
  const bytes = n * dim * BYTES[prec];
  const gpuMs = (bytes / HBM) * 1000;
  const cpuMs = (bytes / CPU_BW) * 1000;
  const fmtB = (b: number) => (b >= 1e12 ? `${(b / 1e12).toFixed(1)} TB` : b >= 1e9 ? `${(b / 1e9).toFixed(1)} GB` : `${(b / 1e6).toFixed(0)} MB`);
  const fmtT = (ms: number) => (ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : ms >= 10 ? `${ms.toFixed(0)} ms` : `${ms.toFixed(2)} ms`);
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Chunks in the corpus" value={exp} min={4} max={10} step={0.5} onChange={setExp}
          format={(v) => { const x = 10 ** v; return x >= 1e9 ? `${(x / 1e9).toFixed(1)} B` : x >= 1e6 ? `${(x / 1e6).toFixed(1)} M` : `${(x / 1e3).toFixed(0)} K`; }} />
      </div>
      <div className="mt-3 space-y-3">
        <Choice label="Embedding size" value={dim} onChange={setDim} options={[{ value: 256, label: "256" }, { value: 768, label: "768" }, { value: 1024, label: "1024" }, { value: 4096, label: "4096" }]} />
        <Choice label="Stored as" value={prec} onChange={setPrec} options={[{ value: "fp32", label: "FP32" }, { value: "fp16", label: "FP16" }, { value: "int8", label: "INT8" }, { value: "binary", label: "1 bit" }]} />
      </div>
      <Stats items={[
        ["Index size", fmtB(bytes)],
        ["Brute-force scan, one H100", fmtT(gpuMs)],
        ["Brute-force scan, server CPU", fmtT(cpuMs)],
      ]} />
      <p className="mt-2 text-center text-xs text-muted">
        A brute-force search reads every stored vector once per query, so its time ≈ index size ÷ memory bandwidth (3.35 TB/s for H100 HBM, about 200 GB/s for a server CPU, both peak). Approximate indexes, below, read only a small fraction.
      </p>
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
        Everything so far in Part E has assumed one kind of request: text goes in, text comes out, one token at a time. Plenty of real traffic looks different.
        A user pastes a screenshot and asks what is wrong with it. A call-centre system transcribes thousands of hours of phone calls a day. A voice assistant must answer before the silence becomes awkward.
        A search system turns every document in a company into a list of numbers so that the right paragraph can be found in milliseconds.
      </p>
      <p>
        These workloads reuse the same building blocks you know (transformers, prefill, decode, the KV cache, the roofline), but in different proportions, so their bottlenecks land in different places.
        This chapter takes three of them in turn: <strong>vision</strong> (images into a language model), <strong>speech</strong> (audio in, audio out) and <strong>embeddings and retrieval</strong> (the engine behind RAG). For each, you will work out where the time goes.
      </p>

      <h2>Pictures become tokens</h2>
      <p>
        A language model only reads tokens. So a <strong>vision-language model</strong> (VLM) needs a translator that turns an image into something that looks like tokens. That translator is a <strong>vision encoder</strong>, almost always a <Term tip="Vision Transformer: a transformer that cuts an image into small square patches and treats each patch as one token.">ViT</Term>.
      </p>
      <p>Follow one 1,000 × 1,000-pixel screenshot through Qwen2-VL, a widely used open VLM:</p>
      <ol>
        <li><strong>Cut into patches.</strong> The image is cut into 14 × 14-pixel squares. 1,000 ÷ 14 ≈ 72 per side, so about 5,200 patches. Each patch&rsquo;s 14 × 14 × 3 colour values are flattened and projected into a vector, like an embedding lookup for a word.</li>
        <li><strong>Encode.</strong> A 675-million-parameter ViT runs over all the patches at once, with full attention between them. This is one big, non-causal pass, a prefill with nothing to decode.</li>
        <li><strong>Merge.</strong> A small MLP merges each 2 × 2 group of neighbouring patches into one token, cutting the count by 4. Each final token now covers 28 × 28 pixels: about <strong>1,300 visual tokens</strong>.</li>
        <li><strong>Hand over.</strong> Those 1,300 vectors are placed into the prompt, between the text tokens, and the language model prefills them like any other tokens. From here on it is ordinary LLM inference.</li>
      </ol>
      <ImageSlot
        id="vlm-pipeline"
        title="From pixels to prompt tokens"
        brief={<>A left-to-right pipeline. (1) A square screenshot labelled &ldquo;1,000 × 1,000 px&rdquo;, overlaid with a fine grid, one cell magnified: &ldquo;14 × 14 px patch&rdquo;. (2) A tall box &ldquo;vision encoder (ViT, 675M params): about 5,200 patch tokens, full attention&rdquo;. (3) A small box &ldquo;merge 2 × 2 → 1&rdquo; with four small squares becoming one. (4) A row of tokens entering a long box &ldquo;language model&rdquo;: a few text tokens (&ldquo;What&rsquo;s wrong with&rdquo;), then a long run of about 1,300 image tokens in a different colour, then text tokens (&ldquo;this page?&rdquo;). (5) Output text coming out on the right, one token at a time. Annotate step (2)+(4) as &ldquo;compute-bound, prefill-like&rdquo; and (5) as &ldquo;memory-bound decode&rdquo;. The reader should notice that the picture becomes a long stretch of prompt.</>}
      />
      <p>
        The same arithmetic shows up in commercial APIs. Anthropic documents that an image costs one visual token per 28 × 28-pixel block, so a 1,000 × 1,000 image is 36 × 36 = <strong>1,296 tokens</strong>; larger images are downscaled to a cap.
        A picture really is worth about a thousand words, roughly a page and a half of text.
      </p>
      <Figure caption="Drag the image size and the number of images. Notice that tokens grow with the area, so doubling the width and height quadruples the cost, and that a handful of screenshots quickly adds up to a long prompt and gigabytes of KV cache.">
        <ImageTokens />
      </Figure>
      <h3>What this does to a serving system</h3>
      <ul>
        <li><strong>Images inflate the prefill.</strong> A chat with five screenshots carries about 6,500 visual tokens before the user types anything. Everything you learned about long prefills applies: <em>Chunked prefill and mixed batches</em> keeps one image-heavy prompt from stalling everyone else&rsquo;s decode.</li>
        <li><strong>The encoder is a second model to schedule.</strong> In the estimate above the vision encoder does roughly a third of the image&rsquo;s compute. It runs before the language model can start, so it adds straight to time to first token. Engines like vLLM batch encoder work separately and keep an <strong>encoder cache</strong> so an image is encoded once even if its prompt is chunked. Some large deployments go further and run encoders on separate GPUs (encode, prefill and decode disaggregation).</li>
        <li><strong>Prefix caching needs to see the pixels.</strong> Two prompts with different images but the same text tokens around them must not share KV. That is why, as you saw in <em>Prefix and radix caching</em>, vLLM folds a hash of each image into the block hash.</li>
        <li><strong>Resolution is a cost knob.</strong> Servers cap pixels per image (Qwen2-VL&rsquo;s processor has <code>min_pixels</code> and <code>max_pixels</code>) and images per prompt, because one 4K image could otherwise cost more than a long document.</li>
      </ul>
      <Code title="capping image cost when serving a VLM with vLLM">{`vllm serve Qwen/Qwen2-VL-7B-Instruct \\
  --limit-mm-per-prompt '{"image": 4}' \\
  --mm-processor-kwargs '{"max_pixels": 1003520}'   # 1280 × 28 × 28: at most 1,280 visual tokens per image`}</Code>
      <p>
        <strong>Video</strong> multiplies all of this by time. Qwen2-VL samples video at 2 frames per second and merges each pair of frames, so a 448 × 448 clip costs (448 ÷ 28)² = 256 tokens for every second. A 10-minute video would be over 150,000 tokens,
        which is why video models sample fewer frames, shrink them, and cap the total (Qwen2-VL caps a video at 16,384 tokens). For video, token count, not FLOPs per token, is the problem to solve.
      </p>
      <Quiz
        q="A product team doubles the resolution of the screenshots they send (from 1,000 × 1,000 to 2,000 × 2,000 pixels, with no downscaling). Roughly how does the vision part of the prompt change?"
        choices={["2× more tokens", "4× more tokens, and somewhat more than 4× more encoder compute", "No change: the encoder always outputs a fixed number of tokens", "16× more tokens"]}
        answer={1}
        explain="Tokens scale with area: 4× the pixels gives 4× the 28 × 28 blocks, about 5,200 instead of 1,300. The encoder's attention grows with the square of its patch count, so its compute grows by more than 4×. (Many APIs cap resolution precisely so this cannot run away.)"
      />

      <h2>Speech in: transcription with an encoder and a decoder</h2>
      <p>
        Automatic speech recognition (ASR) turns audio into text. The best-known open model is OpenAI&rsquo;s <strong>Whisper</strong>, and its design shows the typical shape: an <strong>encoder–decoder</strong> transformer, the original transformer layout from 2017.
      </p>
      <ol>
        <li><strong>Sound to a picture.</strong> Audio is resampled to 16,000 samples per second and turned into a <Term tip="A picture of sound: time runs left to right, pitch bands bottom to top, and each cell says how much energy the sound has in that band at that moment. 'Mel' spacing matches how human hearing spaces pitches.">log-Mel spectrogram</Term>: one column of frequency energies every 10 ms (128 frequency bands in Whisper large-v3). Whisper always works on 30-second windows, so that is 3,000 columns.</li>
        <li><strong>Encode once.</strong> Two convolution layers halve the time axis to 1,500 positions, and a 32-layer transformer encoder processes all of them in one pass. Like the vision encoder, this is a compute-bound, prefill-like pass of fixed size.</li>
        <li><strong>Decode text.</strong> A transformer decoder writes the transcript token by token. Each step attends to its own previous tokens (a normal KV cache) and, through <Term tip="Attention where the queries come from the decoder but the keys and values come from the encoder's output.">cross-attention</Term>, to the 1,500 encoder outputs, whose keys and values are computed once per window and reused at every step.</li>
      </ol>
      <ImageSlot
        id="whisper-pipeline"
        title="Whisper: 30 seconds of audio to text"
        brief={<>Left: a waveform strip labelled &ldquo;30 s of audio, 16 kHz&rdquo;. Arrow to a spectrogram (time horizontal, 128 mel bands vertical) labelled &ldquo;3,000 frames × 128 bands&rdquo;. Arrow to a tall &ldquo;encoder: 32 layers, 1,500 positions, one pass&rdquo; box (compute-bound tag). The encoder output feeds a side store &ldquo;cross-attention K/V: computed once&rdquo;. On the right, a &ldquo;decoder&rdquo; box looping on itself, emitting text tokens one at a time (&ldquo;Hello&rdquo;, &ldquo;,&rdquo;, &ldquo;thanks&rdquo;, &ldquo;for&rdquo; &hellip;) with a &ldquo;memory-bound decode&rdquo; tag and dashed arrows to the cross-attention store. The reader should notice the fixed-size encoder pass versus the many small decoder steps.</>}
      />
      <p>
        Where does the time go? Whisper large-v3 has about 1.55 billion parameters, split roughly evenly between encoder and decoder. The encoder pass over one 30-second window costs about 2 × 0.64 billion × 1,500 ≈ 2 TFLOP, a few milliseconds on an H100.
        But 30 seconds of speech is about 75–100 words, so the decoder must take on the order of 100 steps, and each one reads all of the decoder&rsquo;s weights for a handful of tokens. Recall from <em>Why decode is memory-bound</em> that such steps are limited by bandwidth and fixed overheads, not FLOPs.
        So the decoder, not the encoder, dominates the time for a single stream. OpenAI&rsquo;s <strong>large-v3-turbo</strong> acted on exactly that: it cut the decoder from 32 layers to 4 (809 million parameters in total) and became several times faster with little loss in accuracy.
      </p>
      <p>
        Batch transcription jobs (call archives, subtitles for a video library) are measured by the <strong>real-time factor</strong>: seconds of compute per second of audio. Because each 30-second window is independent, they batch beautifully: many windows share each encoder pass and each decoder weight read,
        exactly the batching argument from <em>Why batching works</em>, and a single GPU can transcribe hundreds of hours of audio per hour.
      </p>

      <h2>Speech out, and the race against silence</h2>
      <p>
        Speaking back is the reverse problem. Modern text-to-speech (TTS) and speech-to-speech models often <em>are</em> language models: a <strong>neural audio codec</strong> turns sound into a stream of discrete audio tokens, and a transformer generates those tokens autoregressively, like words.
        Kyutai&rsquo;s Moshi, a full-duplex speech model, is a clear example: its Mimi codec describes audio with 12.5 frames per second, each frame made of 8 codebook tokens, and a 7B-parameter transformer generates one frame per step.
      </p>
      <p>That changes what &ldquo;fast enough&rdquo; means. For text, a slow token is an annoyance. For audio, it is a glitch.</p>
      <ul>
        <li><strong>A hard throughput floor per stream.</strong> At 12.5 frames per second, every stream needs a new frame at least every 80 ms, forever. If the server batches too many streams and a step takes 90 ms, every listener hears stutter. Recall the time-per-output-token targets from <em>Scheduling, queues and SLOs</em>: in audio they are deadlines, not averages.</li>
        <li><strong>Time to first audio.</strong> The speech equivalent of TTFT. Moshi reports a theoretical latency of 160 ms and about 200 ms in practice.</li>
      </ul>
      <p>
        That 200 ms is not an arbitrary target. In conversations across many languages, the typical gap between one person finishing and the other starting is around 200 milliseconds. A voice agent built as a chain of separate models must fit everything into a budget not much bigger than that:
      </p>
      <DataTable
        head={["Stage of a cascaded voice agent", "What it waits for", "Typical share of the budget"]}
        rows={[
          ["Voice activity detection", "Deciding the user has stopped talking (a short silence)", "100–300 ms"],
          ["Streaming ASR", "The last words to be transcribed", "tens to a few hundred ms"],
          ["Language model", "Prefill of the conversation, first sentence of decode", "100–500 ms (TTFT plus a few tokens)"],
          ["TTS", "First audio chunk", "100–200 ms"],
          ["Network", "Round trips to the user", "tens of ms each way"],
        ]}
      />
      <ImageSlot
        id="voice-latency-budget"
        title="Where a voice agent's half-second goes"
        brief={<>A horizontal timeline starting at &ldquo;user stops speaking&rdquo; (t = 0) and ending at &ldquo;user hears the reply&rdquo;. Consecutive coloured segments with rough widths: &ldquo;end-of-speech detection 200 ms&rdquo;, &ldquo;final ASR 100 ms&rdquo;, &ldquo;LLM time to first sentence 250 ms&rdquo;, &ldquo;TTS first audio 150 ms&rdquo;, &ldquo;network 50 ms&rdquo;: total about 750 ms. Above it, a short green bar labelled &ldquo;typical human turn gap: about 200 ms&rdquo;. Below, a second, much shorter timeline for an end-to-end speech model (&ldquo;audio in → audio out, about 200 ms&rdquo;). The reader should notice that the LLM is only one slice and every stage must stream.</>}
      />
      <p>
        So voice systems are built to <strong>stream</strong> at every stage: ASR emits partial transcripts while the user is still talking, the language model starts decoding on the partial text, and TTS speaks the first sentence while the rest is still being written.
        End-to-end speech-to-speech models collapse the chain into one model that listens and speaks at the same time, removing most of the hand-off delays.
      </p>
      <Quiz
        q="A TTS model generates 12.5 audio frames per second of speech, one frame per decode step. A server can run a step for a batch of 64 streams in 60 ms, or a batch of 128 streams in 95 ms. Which batch can it use?"
        choices={["128: it doubles throughput", "64: at 128 each step takes longer than the 80 ms a frame lasts, so every stream falls behind real time", "Either, since the average is what matters", "Neither: TTS cannot be batched"]}
        answer={1}
        explain="Each stream needs one frame every 1 ÷ 12.5 = 80 ms. A 95 ms step produces frames more slowly than they play, so every listener hears gaps. The 64-stream batch, at 60 ms, keeps ahead with 20 ms to spare. Real-time audio turns the per-token latency target into a hard deadline."
      />

      <h2>Embeddings: one pass, no decode</h2>
      <p>
        The third workload never generates a word. An <strong>embedding model</strong> reads a piece of text and returns a single vector, perhaps 768 or 1,024 numbers, placed so that texts with similar meaning land close together.
        Under the hood it is a transformer encoder (BERT-style) or a language model whose final hidden states are averaged or pooled into one vector. A widely used small one, BGE-base, has about 110 million parameters and outputs 768 numbers; larger ones built from LLMs reach several billion parameters and 4,096 numbers.
      </p>
      <p>
        For inference the important fact is the shape: <strong>one forward pass, all tokens at once, then done</strong>. No decode, no KV cache kept after the request, nothing autoregressive. An embedding request is a pure prefill, and prefill is compute-bound. That makes embedding servers look more like the diffusion servers of the previous chapter than like chat servers.
      </p>
      <ul>
        <li><strong>Throughput is tokens per second, and batching is easy.</strong> Requests have no &ldquo;decode phase&rdquo; to keep waiting, so the server packs as many tokens as fit into each pass.</li>
        <li><strong>Padding is the main waste.</strong> Texts in a batch have different lengths. Padding them all to the longest one wastes compute; good servers (Hugging Face&rsquo;s Text Embeddings Inference, vLLM) instead concatenate texts into one packed sequence and use variable-length attention kernels, so no FLOP is spent on padding.</li>
      </ul>
      <p>
        <strong>A worked example: indexing a company&rsquo;s documents.</strong> Say the corpus is 10 million chunks of 512 tokens, 5.1 billion tokens in all. With BGE-base, each token costs about 2 × 110 million FLOPs, so the whole job is about 2 × 110 × 10⁶ × 5.1 × 10⁹ ≈ <strong>1.1 × 10¹⁸ FLOP</strong>.
        At 540 TFLOP/s that is about 35 minutes on one H100 in theory; small models rarely reach that efficiency, so a few hours is realistic. The same job with an 8-billion-parameter embedding model costs about 73 times more: days of GPU time.
        Model size is the main cost lever for indexing, and it is paid again every time the corpus is re-embedded with a new model.
      </p>

      <h2>Retrieval: searching millions of vectors</h2>
      <p>
        Embeddings exist to be searched. In <strong>retrieval-augmented generation</strong> (RAG), the user&rsquo;s question is embedded, the closest document chunks are found in a <strong>vector index</strong>, and those chunks are pasted into the language model&rsquo;s prompt.
        &ldquo;Closest&rdquo; usually means the largest dot product, so the simplest search computes the question&rsquo;s dot product with every stored vector and keeps the top few.
      </p>
      <p>
        That brute-force search is a matrix–vector product, and you know what that means from <em>BLAS levels</em> and <em>The roofline model</em>: two FLOPs per number read, so it is completely memory-bound.
        Ten million vectors of 768 numbers in FP16 is 15.4 GB. Every query must stream all of it: about 4.6 ms from an H100&rsquo;s HBM, and closer to 80 ms from a server CPU&rsquo;s DRAM.
      </p>
      <Figure caption="Drag the corpus size and try the embedding sizes and storage formats. Notice that the scan time tracks the index size exactly, because brute-force search is memory-bound, and how 1-bit storage shrinks a 15 GB index to about 1 GB.">
        <VectorIndex />
      </Figure>
      <p>Three ideas make retrieval cheaper, and each one maps onto something you have already learned:</p>
      <ul>
        <li><strong>Batch the queries.</strong> Search for many questions at once and the matrix–vector product becomes a matrix–matrix product. With a batch of <Tex>{"B"}</Tex> queries, each stored number is used <Tex>{"B"}</Tex> times, so the arithmetic intensity is about <Tex>{"B"}</Tex> FLOP per byte in FP16, the same story as batched decode. Past a few hundred queries an H100 becomes compute-bound.</li>
        <li><strong>Store fewer bits.</strong> Exactly the logic of <em>Quantization basics</em>: INT8 halves the FP16 index, 1-bit (binary) embeddings shrink it 16×, and <Term tip="Product quantization: split each vector into many short pieces and replace each piece with the index of its nearest entry in a small learned codebook, so a 768-number vector can be stored in about 96 bytes.">product quantization</Term> compresses each vector to tens of bytes. Some models are trained so a vector can be truncated to its first 256 numbers with little loss (Matryoshka embeddings). A coarse search on compressed vectors, followed by re-scoring the best few hundred at full precision, recovers most of the accuracy.</li>
        <li><strong>Do not look at everything.</strong> <em>Approximate nearest neighbour</em> (ANN) indexes read only a small fraction of the vectors. An <strong>IVF</strong> index clusters the vectors, say into 4,096 groups, and scans only the few groups nearest the question (probing 32 groups reads less than 1% of the data). A <strong>graph index</strong> such as HNSW links each vector to its near neighbours and walks the graph toward the question, touching a few thousand vectors instead of millions. GPU libraries (FAISS, NVIDIA cuVS with its CAGRA graph index) build and search these in parallel.</li>
      </ul>
      <ImageSlot
        id="vector-search-three-ways"
        title="Three ways to find the nearest vectors"
        brief={<>Three panels, each a 2-D scatter of about 200 grey dots with one star (&ldquo;query&rdquo;). Panel 1 &ldquo;brute force&rdquo;: every dot has a faint line to the star; caption &ldquo;read 100% of vectors, exact&rdquo;. Panel 2 &ldquo;IVF&rdquo;: dots coloured by cluster (about 8 Voronoi cells drawn); only the 2 cells nearest the star are highlighted and scanned; caption &ldquo;read about 1–5%, may miss a neighbour just across a border&rdquo;. Panel 3 &ldquo;graph (HNSW)&rdquo;: dots joined by short edges; a highlighted path of about 6 hops runs from an entry point to the star&rsquo;s neighbourhood; caption &ldquo;touch a few thousand of millions&rdquo;. The reader should notice the trade: less data read for a small chance of missing the true nearest neighbour (recall below 100%).</>}
      />
      <p>
        The price of approximation is <strong>recall</strong>: the fraction of the true nearest neighbours the index actually returns. Production systems tune the index (how many clusters to probe, how wide to search the graph) until recall is high enough, usually 90–99%, at the latency they can afford.
      </p>

      <h2>The whole RAG request</h2>
      <p>Now put the pieces in order and follow one question through a RAG system to see where its time goes.</p>
      <ol>
        <li><strong>Embed the question</strong>: one short prefill on a small model, a few milliseconds.</li>
        <li><strong>Search the index</strong>: ANN search returns, say, the 100 most similar chunks in a few milliseconds.</li>
        <li><strong>Rerank</strong>: a <Term tip="A model that reads the question and one candidate document together and outputs a relevance score. More accurate than comparing two separate embeddings, but it needs one forward pass per candidate.">cross-encoder reranker</Term> reads the question together with each of the 100 candidates and scores them. With a 568-million-parameter reranker (such as bge-reranker-v2-m3) and about 300 tokens per pair, that is 30,000 tokens of prefill, about 34 TFLOP, tens of milliseconds even on an H100. Often the costliest retrieval step.</li>
        <li><strong>Generate</strong>: the top 5 chunks (about 2,500 tokens) go into the LLM&rsquo;s prompt, and the LLM prefills them and decodes the answer.</li>
      </ol>
      <ImageSlot
        id="rag-request-timeline"
        title="One RAG request, stage by stage"
        brief={<>A horizontal flow of five boxes with a time bar underneath each: &ldquo;embed question (110M model): about 5 ms&rdquo; → &ldquo;ANN search over 10 M vectors: about 5 ms&rdquo; → &ldquo;rerank 100 candidates (568M cross-encoder, 30,000 tokens): about 60 ms&rdquo; → &ldquo;LLM prefill of 2,500 retrieved tokens + question&rdquo; → &ldquo;LLM decode of the answer (longest bar)&rdquo;. Tag boxes 1, 3 and 4 &ldquo;compute-bound prefill&rdquo;, box 2 &ldquo;memory-bound scan&rdquo;, box 5 &ldquo;memory-bound decode&rdquo;. The reader should notice that retrieval adds tens of milliseconds while the LLM&rsquo;s long, ever-changing prompt is the largest cost.</>}
      />
      <p>
        Two consequences for the LLM server. First, RAG prompts are long and mostly retrieved text, so prefill cost per request goes up. Second, they are hard to cache: the retrieved chunks change from question to question and appear in a different order, so after the system prompt the prefix match from <em>Prefix and radix caching</em> stops.
        Research systems such as CacheBlend reuse the stored KV of each chunk even when it is not at the start of the prompt, recomputing only a small fraction of tokens to repair the cross-chunk attention. The simpler fix is in the prompt: keep the instructions first and the retrieved chunks after them.
      </p>

      <h2>Same blocks, different bottlenecks</h2>
      <p>Here is the whole chapter, and the chat baseline, in one table.</p>
      <DataTable
        head={["Workload", "Input → output", "Main phase", "Bound by", "KV cache", "Metric that matters"]}
        rows={[
          ["Chat LLM", "text → text", "decode", "memory bandwidth", "grows, kept per request", "TTFT, time per output token"],
          ["Vision-language", "image + text → text", "big prefill (encoder + LLM), then decode", "compute, then memory", "large (image tokens)", "TTFT; tokens per image"],
          ["Speech to text (ASR)", "audio → text", "fixed encoder pass, short decode", "compute (encoder), memory and overhead (decoder)", "small; cross-attention K/V fixed", "real-time factor; streaming delay"],
          ["Text to speech", "text → audio tokens", "decode at a fixed rate", "memory, under a hard deadline", "grows per stream", "time to first audio; never miss a frame"],
          ["Embeddings", "text → one vector", "prefill only", "compute", "none kept", "tokens per second, cost per million tokens"],
          ["Vector search", "vector → top-k ids", "scan or graph walk", "memory bandwidth (batch it to become compute-bound)", "n/a", "latency at a target recall"],
        ]}
      />
      <Picture>
        <p>
          Every workload in this chapter is a mix of two kinds of pass you already know. <strong>Encoders</strong> (vision, audio, embedding, reranking) are big, parallel, compute-bound passes that run once per input, like a prefill.
          <strong>Decoders</strong> (text or audio tokens) are small, sequential, memory-bound steps. Find the mix, and you know where the time goes and which tricks from Parts C–E will help.
        </p>
      </Picture>
      <Analogy title="One kitchen, different menus">
        <p>
          Return to the kitchen from Part A. Chat orders are like a tasting menu served one small course at a time: the chef keeps walking to the pantry (memory) for each course. An embedding job is a catering order: one huge batch of identical work, all prep, no waiting between courses, so the stove (compute) is the limit.
          A voice order is a dish that must leave the pass every 80 ms without fail. Same kitchen, same chef, but a good manager plans each menu differently.
        </p>
      </Analogy>
      <Callout kind="warn" title="Simplifications">
        The FLOP estimates leave out attention in places, layer norms, the audio front end and network time, and assume 55% of an H100&rsquo;s peak, which small models rarely reach. Encoder sizes and token counts vary a lot between models; image token formulas differ between providers and change over time.
        Use the numbers for orders of magnitude and for the shape of the trade-offs, not as benchmarks.
      </Callout>
      <Quiz
        q="Why does an embedding server benefit far less from W4A16 weight-only quantization than a chat server does?"
        choices={[
          "Embedding models cannot be quantized.",
          "Embedding requests are pure prefill, which is compute-bound; shrinking weights mostly helps memory-bound decode.",
          "Embedding vectors must stay in FP32.",
          "Embedding servers have no weights to read.",
        ]}
        answer={1}
        explain="Recall from Quantized kernels that 4-bit weights with 16-bit math cut the bytes read per step, which helps when weight reads are the bottleneck (decode). An embedding pass processes thousands of tokens per weight read, so it is limited by arithmetic; lower-precision math (FP8 or INT8 activations) or a smaller model help more."
      />
      <Recap items={[
        <>A vision-language model turns an image into tokens with a ViT encoder (about one token per 28 × 28 pixels in Qwen2-VL and Claude), so images make long, compute-heavy prefills; video multiplies that by time.</>,
        <>Whisper-style ASR runs a fixed, compute-bound encoder pass per 30-second window and a memory-bound decoder; the decoder dominates, which is why large-v3-turbo cut it from 32 layers to 4.</>,
        <>Speech output is decoding against a clock: each stream must produce frames in real time (every 80 ms for a 12.5 Hz codec), and voice agents must stream every stage to stay near human turn-taking gaps.</>,
        <>Embedding models are pure prefill: compute-bound, easy to batch, wasteful only through padding; indexing cost scales with model size times corpus tokens.</>,
        <>Brute-force vector search is a memory-bound scan; batching queries, fewer bits and approximate indexes (IVF, HNSW, CAGRA) trade a little recall for large speedups, and rerankers often cost more than the search.</>,
      ]} />
      <p>Next part: <em>Accelerators and co-design</em>, starting with <em>How a systolic array computes</em>, where chips are built around the matrix multiplications that every one of these workloads shares.</p>
    </>
  );
}
