"use client";
import { useState } from "react";
import {
  Callout, Code, DataTable, Figure, Stats, Choice, Tex, Analogy, Picture, Recap, Quiz, Svg, Arrow, Label, palette, type Tone,
} from "@/components/kit";
import { LoopAroundModel } from "@/components/figures/serving";

/* ----------------------------------------------------------------------------
 * File size of one model in different packagings.
 * Bits per weight include block scales (GGUF Q8_0 = 8.5, Q4_0 = 4.5, Q4_K_M ≈ 4.9
 * average because it mixes block types). Embedding/output layers and metadata
 * are ignored, so sizes are approximate.
 * ------------------------------------------------------------------------- */
type M = "8b" | "70b";
const MODELS: Record<M, { label: string; params: number }> = {
  "8b": { label: "Llama 3.1 8B (8.03B params)", params: 8.03e9 },
  "70b": { label: "Llama 3.1 70B (70.6B params)", params: 70.6e9 },
};
type F = "bf16" | "fp8" | "q8" | "q4km" | "q4_0";
const FORMATS: Record<F, { label: string; bpw: number; file: string; runtime: string }> = {
  bf16: { label: "BF16 safetensors", bpw: 16, file: "safetensors shards", runtime: "vLLM, SGLang, Transformers" },
  fp8: { label: "FP8 safetensors", bpw: 8, file: "safetensors + scales", runtime: "vLLM, SGLang, TensorRT-LLM on Hopper/Blackwell" },
  q8: { label: "GGUF Q8_0", bpw: 8.5, file: "one .gguf file", runtime: "llama.cpp, Ollama, LM Studio" },
  q4km: { label: "GGUF Q4_K_M", bpw: 4.9, file: "one .gguf file", runtime: "llama.cpp, Ollama, LM Studio" },
  q4_0: { label: "GGUF Q4_0", bpw: 4.5, file: "one .gguf file", runtime: "llama.cpp, Ollama, LM Studio" },
};
function SizeCalc() {
  const [m, setM] = useState<M>("8b");
  const [f, setF] = useState<F>("bf16");
  const gb = (MODELS[m].params * FORMATS[f].bpw) / 8 / 1e9;
  const fits = (cap: number) => (gb < cap * 0.85 ? "yes" : gb < cap ? "barely (no room for KV cache)" : "no");
  return (
    <div>
      <Choice value={m} onChange={setM} options={(Object.keys(MODELS) as M[]).map((k) => ({ value: k, label: MODELS[k].label }))} />
      <div className="mt-2" />
      <Choice value={f} onChange={setF} options={(Object.keys(FORMATS) as F[]).map((k) => ({ value: k, label: FORMATS[k].label }))} />
      <Stats items={[
        ["Bits per weight (with scales)", `${FORMATS[f].bpw}`],
        ["File size", `about ${gb.toFixed(1)} GB`],
        ["Packaged as", FORMATS[f].file],
        ["Typical runtime", FORMATS[f].runtime],
        ["Fits in a 24 GB GPU?", fits(24)],
        ["Fits in an 80 GB GPU?", fits(80)],
      ]} />
      <p className="mt-2 font-sans text-sm text-muted">Size ≈ parameters × bits per weight ÷ 8. Approximate: real files keep some layers at higher precision and add metadata.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Static figures.
 * ------------------------------------------------------------------------- */

/** A file icon with a folded corner; `kind` picks what is drawn inside. */
function FileIcon({ x, y, name, tone, kind, w = 46, h = 58 }: {
  x: number; y: number; name: string; tone: Tone; kind: "weights" | "graph" | "chip" | "plan"; w?: number; h?: number;
}) {
  const f = 12;
  return (
    <g>
      <path d={`M${x},${y} h${w - f} l${f},${f} v${h - f} h${-w} z`} fill={palette[tone]} fillOpacity={0.14} stroke={palette[tone]} strokeWidth={1.4} />
      <path d={`M${x + w - f},${y} v${f} h${f}`} fill="none" stroke={palette[tone]} strokeWidth={1.2} />
      {kind === "weights" && [0, 1, 2, 3].map((i) => (
        <line key={i} x1={x + 8} x2={x + w - 10 - (i % 2) * 8} y1={y + 22 + i * 8} y2={y + 22 + i * 8} stroke={palette[tone]} strokeWidth={2} />
      ))}
      {kind === "graph" && (
        <g stroke={palette[tone]} strokeWidth={1.3}>
          <line x1={x + w / 2} y1={y + 22} x2={x + 13} y2={y + 42} />
          <line x1={x + w / 2} y1={y + 22} x2={x + w - 13} y2={y + 42} />
          <circle cx={x + w / 2} cy={y + 22} r={4.5} fill={palette.card} />
          <circle cx={x + 13} cy={y + 42} r={4.5} fill={palette.card} />
          <circle cx={x + w - 13} cy={y + 42} r={4.5} fill={palette.card} />
        </g>
      )}
      {(kind === "chip" || kind === "plan") && (
        <g stroke={palette[tone]} strokeWidth={1.3}>
          <rect x={x + w / 2 - 10} y={y + 22} width={20} height={20} rx={3} fill={palette.card} />
          {[0, 1, 2].map((i) => (
            <g key={i}>
              <line x1={x + w / 2 - 6 + i * 6} x2={x + w / 2 - 6 + i * 6} y1={y + 17} y2={y + 22} />
              <line x1={x + w / 2 - 6 + i * 6} x2={x + w / 2 - 6 + i * 6} y1={y + 42} y2={y + 47} />
            </g>
          ))}
        </g>
      )}
      {kind === "plan" && <Lock x={x + w - 8} y={y + h - 6} />}
      <Label x={x + w / 2} y={y + h + 16} size={11} tone="ink">{name}</Label>
    </g>
  );
}

function Lock({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <path d={`M${x - 4},${y - 6} v-4 a4,4 0 0 1 8,0 v4`} fill="none" stroke={palette.ink} strokeWidth={1.6} />
      <rect x={x - 7} y={y - 6} width={14} height={11} rx={2} fill={palette.ink} />
    </g>
  );
}

function FormatSpectrum() {
  const groups: { cx: number; title: string; tone: Tone; kind: "weights" | "graph" | "chip"; files: string[]; note: string[]; work: number; workLabel: string }[] = [
    { cx: 100, title: "weights only", tone: "blue", kind: "weights", files: ["safetensors", "GGUF"], note: ["runtime must know", "the architecture"], work: 0, workLabel: "none" },
    { cx: 330, title: "portable graph", tone: "plum", kind: "graph", files: ["ONNX", ".pte", ".tflite", "Core ML"], note: ["graph + weights; any runtime", "with the operators can run it"], work: 0.45, workLabel: "export" },
    { cx: 562, title: "compiled engine", tone: "clay", kind: "chip", files: ["TensorRT .plan", "AOTInductor .so"], note: ["one GPU type,", "one runtime version"], work: 1, workLabel: "full compile" },
  ];
  return (
    <Svg w={660} h={268} label="Model file formats along an axis from portable to fast: weights-only files, portable graphs, and compiled engines">
      {groups.map((g) => {
        const step = g.files.length === 4 ? 54 : g.cx > 400 ? 96 : 60;
        const x0 = g.cx - ((g.files.length - 1) * step) / 2 - 23;
        return (
          <g key={g.title}>
            <Label x={g.cx} y={22} size={12} tone="ink" bold>{g.title}</Label>
            {g.files.map((f, i) => <FileIcon key={f} x={x0 + i * step} y={36} name={f} tone={g.tone} kind={g.kind} />)}
            {g.note.map((l, i) => <Label key={i} x={g.cx} y={130 + i * 14} size={11}>{l}</Label>)}
            <Label x={g.cx} y={174} size={11}>{`work before deploying: ${g.workLabel}`}</Label>
            <rect x={g.cx - 60} y={182} width={120} height={10} rx={5} fill={palette.sunken} stroke={palette.line} strokeWidth={0.6} />
            {g.work > 0 && <rect x={g.cx - 60} y={182} width={120 * g.work} height={10} rx={5} fill={palette.clay} fillOpacity={0.6} />}
          </g>
        );
      })}
      <line x1={20} x2={640} y1={222} y2={222} stroke={palette.muted} strokeWidth={1.8} markerEnd="url(#arrow)" markerStart="url(#arrow)" />
      <Label x={20} y={244} anchor="start" size={12} tone="ink" bold>portable, flexible</Label>
      <Label x={640} y={244} anchor="end" size={12} tone="ink" bold>fast, locked to one target</Label>
      <Label x={330} y={262} size={11}>more work ahead of time buys speed and costs portability</Label>
    </Svg>
  );
}

/* Byte layout of a safetensors file and a GGUF file. */
function Seg({ x, w, y, tone, label, dashed }: { x: number; w: number; y: number; tone: Tone; label?: string; dashed?: boolean }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={40} rx={4} fill={palette[tone]} fillOpacity={tone === "muted" ? 0.15 : 0.22} stroke={palette[tone]} strokeDasharray={dashed ? "4 3" : undefined} />
      {label && <Label x={x + w / 2} y={y + 24} size={12} tone="ink" bold>{label}</Label>}
    </g>
  );
}

function SubNote({ x, y, lines }: { x: number; y: number; lines: string[] }) {
  return <g>{lines.map((l, i) => <Label key={i} x={x} y={y + i * 14} size={11}>{l}</Label>)}</g>;
}

function FileAnatomy() {
  const S = 50, G = 178;
  return (
    <Svg w={660} h={340} label="Two byte strips: safetensors is a length, a JSON header and raw tensor bytes; GGUF is a header, metadata, tensor infos, padding and quantized blocks">
      <Label x={20} y={S - 12} anchor="start" size={13} tone="ink" bold>safetensors</Label>
      <Seg x={20} w={36} y={S} tone="muted" label="8 B" />
      <Seg x={56} w={130} y={S} tone="blue" label="JSON header" />
      <Seg x={186} w={284} y={S} tone="ochre" label="raw tensor bytes" />
      <SubNote x={38} y={S + 56} lines={["length"]} />
      <SubNote x={121} y={S + 56} lines={["names, dtypes,", "shapes, offsets"]} />
      <rect x={492} y={S - 8} width={148} height={56} rx={8} fill={palette.card} stroke={palette.muted} strokeDasharray="4 3" />
      <Label x={566} y={S + 10} size={11} tone="ink">config.json</Label>
      <Label x={566} y={S + 25} size={11} tone="ink">tokenizer.json</Label>
      <Label x={566} y={S + 40} size={11}>(separate files)</Label>

      <Label x={20} y={G - 12} anchor="start" size={13} tone="ink" bold>GGUF</Label>
      <Seg x={20} w={70} y={G} tone="muted" label="header" />
      <Seg x={90} w={150} y={G} tone="plum" label="metadata" />
      <Seg x={240} w={120} y={G} tone="blue" label="tensor infos" />
      <Seg x={360} w={8} y={G} tone="muted" dashed />
      <Seg x={368} w={272} y={G} tone="ochre" />
      <Label x={480} y={G + 24} size={12} tone="ink" bold>quantized blocks</Label>
      <rect x={614} y={G + 2} width={14} height={36} rx={2} fill={palette.ochre} fillOpacity={0.6} stroke={palette.ink} strokeWidth={1.2} />
      <SubNote x={55} y={G + 56} lines={["magic GGUF,", "version, counts"]} />
      <SubNote x={165} y={G + 56} lines={["architecture, hyperparams,", "tokenizer, chat template"]} />
      <SubNote x={300} y={G + 56} lines={["name, shape,", "quant type, offset"]} />
      <Label x={364} y={G - 6} size={11}>pad to 32 B</Label>
      <line x1={614} y1={G + 40} x2={380} y2={272} stroke={palette.muted} strokeDasharray="3 3" />
      <line x1={628} y1={G + 40} x2={640} y2={272} stroke={palette.muted} strokeDasharray="3 3" />
      <rect x={380} y={272} width={260} height={40} rx={6} fill={palette.card} stroke={palette.muted} />
      <rect x={386} y={278} width={34} height={28} rx={3} fill={palette.plum} fillOpacity={0.3} stroke={palette.plum} />
      <Label x={403} y={296} size={11} tone="ink">FP16</Label>
      {Array.from({ length: 32 }).map((_, i) => (
        <rect key={i} x={424 + (i % 16) * 13.5} y={278 + Math.floor(i / 16) * 15} width={12} height={13} rx={1.5} fill={palette.ochre} fillOpacity={0.45} stroke={palette.ochre} strokeWidth={0.6} />
      ))}
      <Label x={510} y={330} size={11} tone="ink">one Q4_0 block: 1 FP16 scale + 32 × 4-bit values = 18 B</Label>
    </Svg>
  );
}

/* What the TensorRT builder does. */
const ONNX_NODES = ["Conv", "BatchNorm", "ReLU", "Conv", "Add", "ReLU", "Pool"];

function Pill({ x, y, w, tone, label, h = 22, fill = 0.18 }: { x: number; y: number; w: number; tone: Tone; label: string; h?: number; fill?: number }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={6} fill={palette[tone]} fillOpacity={fill} stroke={palette[tone]} strokeWidth={1.3} />
      <Label x={x + w / 2} y={y + h / 2 + 4} size={11} tone="ink">{label}</Label>
    </g>
  );
}

function TrtBuild() {
  const rows = [70, 132, 194, 256];
  return (
    <Svg w={680} h={318} label="An ONNX graph goes into the TensorRT builder, which fuses layers, picks precisions, times candidate kernels and plans memory, producing a plan file locked to one GPU and TensorRT version">
      <Label x={70} y={22} size={12} tone="ink" bold>ONNX graph</Label>
      {ONNX_NODES.map((n, i) => (
        <g key={i}>
          <Pill x={20} y={36 + i * 38} w={100} tone="blue" label={n} />
          {i < 6 && <Arrow x1={70} y1={59 + i * 38} x2={70} y2={72 + i * 38} />}
        </g>
      ))}
      <path d="M120,123 C150,140 150,180 122,188" fill="none" stroke={palette.muted} strokeWidth={1.5} markerEnd="url(#arrow)" />
      <line x1={154} x2={208} y1={160} y2={160} stroke={palette.muted} strokeWidth={6} />
      <path d="M206,151 l14,9 l-14,9 z" fill={palette.muted} />
      <Label x={180} y={190} size={11} tone="ink" bold>builder</Label>
      <Label x={180} y={204} size={11}>minutes, on</Label>
      <Label x={180} y={218} size={11}>the target GPU</Label>
      <rect x={228} y={36} width={290} height={272} rx={12} fill={palette.sunken} fillOpacity={0.6} stroke={palette.line} />
      {["1. fuse", "2. pick precision", "3. time tactics", "4. plan memory"].map((t, i) => (
        <Label key={t} x={240} y={rows[i] - 14} anchor="start" size={12} tone="ink" bold>{t}</Label>
      ))}
      {/* fuse */}
      <Pill x={240} y={rows[0]} w={46} tone="blue" label="Conv" />
      <Pill x={290} y={rows[0]} w={36} tone="blue" label="BN" />
      <Pill x={330} y={rows[0]} w={40} tone="blue" label="ReLU" />
      <Arrow x1={374} y1={rows[0] + 11} x2={392} y2={rows[0] + 11} />
      <Pill x={396} y={rows[0]} w={112} tone="clay" label="Conv+BN+ReLU" fill={0.3} />
      {/* precision */}
      <Pill x={240} y={rows[1]} w={112} tone="clay" label="Conv+BN+ReLU" fill={0.3} />
      <Pill x={356} y={rows[1]} w={40} tone="ochre" label="INT8" />
      <Pill x={410} y={rows[1]} w={54} tone="clay" label="Add" fill={0.3} />
      <Pill x={468} y={rows[1]} w={40} tone="ochre" label="FP16" />
      {/* tactics */}
      {[["41 µs", false], ["33 µs ✓", true], ["52 µs", false]].map(([t, best], i) => (
        <g key={i}>
          <Pill x={240 + i * 90} y={rows[2]} w={82} tone={best ? "sage" : "line"} label={String(t)} fill={best ? 0.3 : 0.1} />
        </g>
      ))}
      {/* memory */}
      <rect x={240} y={rows[3]} width={268} height={22} rx={4} fill={palette.card} stroke={palette.line} />
      {[[240, 90, 0], [330, 110, 0], [240, 60, 1], [300, 120, 1], [440, 68, 0]].map(([x, w, r], i) => (
        <rect key={i} x={x + 1} y={rows[3] + 1 + r * 10} width={w - 2} height={10} rx={2} fill={palette.plum} fillOpacity={0.25 + (i % 3) * 0.15} />
      ))}
      <Label x={374} y={rows[3] + 38} size={11}>tensors share one arena</Label>
      <Arrow x1={524} y1={160} x2={560} y2={160} />
      <FileIcon x={570} y={110} name="model.plan" tone="clay" kind="plan" w={70} h={86} />
      <Label x={605} y={230} size={11} tone="clay" bold>H100 + TensorRT</Label>
      <Label x={605} y={244} size={11} tone="clay" bold>10.x only</Label>
      <Label x={605} y={270} size={11}>timings illustrative</Label>
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        The last chapter made a model fast inside one Python program. How does that model get to another machine, and what exactly do you send?
      </p>
      <p>
        Training ends with a model that lives inside a Python process: tensors in GPU memory and a class whose <code>forward</code> method says what to do
        with them. To run it anywhere else, on a server farm, a laptop or a phone, the model has to become <strong>files</strong>, and something on the
        other side has to turn those files back into computation. The files are the <strong>model format</strong>; the program that executes them is the
        <strong> runtime</strong>.
      </p>
      <p>
        Download Llama 3.1 8B and you can get it as a folder of <code>.safetensors</code> files, as a single 4.9 GB <code>.gguf</code> file, as an
        <code> .onnx</code> graph, or as a TensorRT engine that runs on only one kind of GPU. Same model, very different packages. This chapter explains what
        each one contains, what it leaves out, and why. By the end you will be able to pick a format for a deployment and know which runtime goes with it.
      </p>

      <h2>What a model package has to hold</h2>
      <p>To run a model you need three things:</p>
      <ol>
        <li><strong>The weights</strong>: billions of numbers, with their names, shapes and data types (and, for quantized models, their scales).</li>
        <li><strong>The computation</strong>: which operations to apply to the weights and inputs, in which order. In PyTorch this is Python code.</li>
        <li><strong>Metadata</strong>: everything else needed to use it correctly: the tokenizer and its vocabulary, the chat template, hyperparameters such
          as the number of layers and the RoPE base, and the special token IDs.</li>
      </ol>
      <p>
        Formats differ mainly in the second item. Some store the computation inside the file; others store only weights and trust the runtime to already
        know the architecture. That one choice gives three families:
      </p>
      <DataTable
        head={["Family", "Contains", "Examples", "Who supplies the computation"]}
        rows={[
          ["Weights only", "tensors + metadata", "safetensors (Hugging Face), GGUF (llama.cpp)", "the runtime’s own code for each architecture (“this is a llama”)"],
          ["Portable graph", "a graph of standard operators + weights", "ONNX, PyTorch ExportedProgram (.pt2), ExecuTorch (.pte), LiteRT (.tflite), Core ML, OpenVINO IR", "the file; any runtime that implements the operators can run it"],
          ["Compiled engine", "kernels already chosen and tuned for one target", "TensorRT engine (.plan), AOTInductor package (.pt2)", "the file, as machine code for one GPU type"],
        ]}
      />
      <Figure title="Do more work early, run faster later" caption="Notice that each step to the right does more work before deployment (none, an export, a full compile) and buys speed by giving up portability.">
        <FormatSpectrum />
      </Figure>
      <Analogy title="Ingredients, a recipe, or a ready meal">
        <p>
          Back to the kitchen from Part A. A <strong>weights-only</strong> file is a box of ingredients with a label saying “lasagne”: only a chef who already
          knows the lasagne recipe can use it. A <strong>portable graph</strong> is the ingredients plus a written recipe in standard steps (“chop”, “simmer”,
          “bake at 200°”): any kitchen with the usual equipment can follow it. A <strong>compiled engine</strong> is a ready meal sealed for one particular
          oven: the fastest to serve, but useless in a different kitchen. The analogy breaks a little for weights-only formats: the “chefs” (vLLM,
          llama.cpp) are often faster than any generic kitchen, precisely because they specialize in a few dishes.
        </p>
      </Analogy>

      <h2>Weights only: safetensors</h2>
      <p>
        The most common format on Hugging Face is <strong>safetensors</strong>. It replaced PyTorch’s older <code>.bin</code>/<code>.pt</code> files,
        which were Python <em>pickles</em>. Unpickling can run arbitrary code, so opening a stranger’s checkpoint was a security risk, and it was slow
        because objects were rebuilt one by one. Safetensors is deliberately boring:
      </p>
      <ol>
        <li>8 bytes: a little-endian unsigned integer <Tex>{"N"}</Tex>, the length of the header.</li>
        <li><Tex>{"N"}</Tex> bytes: a JSON header listing each tensor’s name, dtype, shape and byte range in the data section (plus an optional
          <code> __metadata__</code> entry of strings).</li>
        <li>The data: raw tensor bytes, back to back.</li>
      </ol>
      <p>Work one out by hand. Store two tensors: a bias <code>b</code> of 3 float32 values and a weight <code>w</code> of shape [2, 3] in float16. The header is:</p>
      <Code title="the JSON header (112 bytes)">{`{"b":{"dtype":"F32","shape":[3],"data_offsets":[0,12]},"w":{"dtype":"F16","shape":[2,3],"data_offsets":[12,24]}}`}</Code>
      <DataTable
        head={["Bytes", "Contents", "Why that size"]}
        rows={[
          ["0–7", "N = 112", "8-byte length field"],
          ["8–119", "the JSON header", "112 characters (the format pads with spaces to a multiple of 8; 112 already is)"],
          ["120–131", "b: 3 × float32", "3 × 4 = 12 bytes, offsets [0, 12) in the data section"],
          ["132–143", "w: 6 × float16", "6 × 2 = 12 bytes, offsets [12, 24)"],
        ]}
      />
      <p>
        The whole file is 8 + 112 + 24 = 144 bytes. To find <code>w</code>, a loader reads the first 8 bytes, parses 112 bytes of JSON, and jumps to byte
        120 + 12 = 132. Nothing else needs to be read or executed, which allows two tricks: the loader can <strong>memory-map</strong> the file (ask the
        operating system to treat the file as memory and fetch pages only when touched), and it can read just the tensors one GPU needs when the model is
        split across several (recall <em>Tensor parallelism</em>). You can read a header in five lines of Python:
      </p>
      <Code title="read a safetensors header without loading any weights">{`import json, struct

with open("model-00001-of-00004.safetensors", "rb") as f:
    n = struct.unpack("<Q", f.read(8))[0]       # header length, little-endian u64
    header = json.loads(f.read(n))
for name, t in list(header.items())[:3]:
    print(name, t.get("dtype"), t.get("shape"))
# model.embed_tokens.weight BF16 [128256, 4096]
# model.layers.0.input_layernorm.weight BF16 [4096]
# model.layers.0.mlp.down_proj.weight BF16 [4096, 14336]`}</Code>
      <p>
        Notice what is <em>not</em> in the file: any description of what to do with these tensors. A Hugging Face model is therefore a <strong>folder</strong>:
      </p>
      <DataTable
        head={["File", "Role"]}
        rows={[
          [<code key="1">config.json</code>, "architecture name (LlamaForCausalLM) and hyperparameters: layers, hidden size, heads, KV heads, RoPE settings"],
          [<code key="2">model-0000X-of-0000Y.safetensors</code>, "the weights, split into shards of a few GB (Llama 3.1 8B in BF16: about 16 GB in 4 shards)"],
          [<code key="3">model.safetensors.index.json</code>, "which tensor lives in which shard"],
          [<code key="4">tokenizer.json, tokenizer_config.json</code>, "vocabulary, merges, special tokens, and the chat template"],
          [<code key="5">generation_config.json</code>, "default sampling settings and end-of-sequence tokens"],
        ]}
      />
      <p>
        The computation lives in the runtime. Transformers, vLLM and SGLang each contain a hand-written implementation of the Llama architecture, and
        <code> config.json</code> tells them which one to instantiate. This is the format most GPU serving engines load, and the model’s FP8 or 4-bit variants
        use the same container with extra tensors for scales.
      </p>
      <Callout kind="warn" title="trust_remote_code">
        If a model’s architecture is too new for the runtime, its folder may include Python files that define it, and loading requires
        <code> trust_remote_code=True</code>. That runs the author’s code on your machine: the same risk safetensors was designed to remove. Read it first.
      </Callout>

      <h2>Weights only, all in one file: GGUF</h2>
      <p>
        You met <strong>GGUF</strong> in <em>llama.cpp and GGUF</em>. It is still weights only (llama.cpp has its own code for each architecture), but it packs
        <em> everything else</em> into the same file, so one download is enough to chat:
      </p>
      <ol>
        <li>A header: the magic bytes <code>GGUF</code>, a version number, the tensor count and the metadata count.</li>
        <li>Key–value metadata, typed: <code>general.architecture = &quot;llama&quot;</code>, <code>llama.block_count = 32</code>,
          <code> llama.context_length</code>, <code>llama.rope.freq_base</code>, the whole tokenizer vocabulary and merges, special token IDs, and usually the chat template.</li>
        <li>Tensor descriptions: name, shape, quantization type (F16, Q8_0, Q4_K, …) and offset.</li>
        <li>Tensor data, aligned (32 bytes by default) so it can be memory-mapped and used in place.</li>
      </ol>
      <p>
        The quantization formats live inside the file as block types, which is why one model comes in a dozen GGUF files of different sizes. The difference
        between packagings is mostly bits per weight. Try it:
      </p>
      <Figure title="Will the file fit your GPU?" caption="Pick a model and a packaging. Notice that 8B fits a 24 GB card at any precision, while 70B needs 4-bit to fit one 80 GB card with room left for the KV cache; and that the GGUF rows go with a different runtime family from the safetensors rows.">
        <SizeCalc />
      </Figure>
      <Figure title="One file or a whole folder" caption="Notice that a GGUF file carries its architecture, tokenizer and chat template inside, while safetensors holds only tensors and needs the folder of config files around it. Sizes are not to scale; the small parts are enlarged.">
        <FileAnatomy />
      </Figure>

      <h2>A portable graph: ONNX</h2>
      <p>
        Now the second family. <strong>ONNX</strong> (Open Neural Network Exchange, started by Microsoft and Facebook in 2017) stores the computation too: a
        graph of nodes, each one operator from a standard list (<code>MatMul</code>, <code>Add</code>, <code>Relu</code>, <code>Softmax</code>,
        <code> Conv</code>, about two hundred in all), with the weights stored as constant inputs called <em>initializers</em>. The operator list is versioned
        as an <strong>opset</strong>: each ONNX release can add operators or change their definitions, and a model records which opset it needs. The file is a
        protobuf message, a compact binary encoding.
      </p>
      <p>This is the computational graph from <em>Models as computational graphs</em>, written down. Export a tiny network and look at it:</p>
      <Code title="export a 58-parameter MLP to ONNX and run it with ONNX Runtime">{`import torch, onnx, onnxruntime as ort

model = torch.nn.Sequential(torch.nn.Linear(4, 8), torch.nn.ReLU(), torch.nn.Linear(8, 2))
x = torch.randn(1, 4)
torch.onnx.export(model, (x,), "mlp.onnx", dynamo=True,
                  dynamic_shapes=({0: "batch"},))      # batch size may vary at runtime

g = onnx.load("mlp.onnx").graph
print([n.op_type for n in g.node])                     # e.g. ['Gemm', 'Relu', 'Gemm']
print([i.name for i in g.initializer])                 # the 4 weight/bias tensors

sess = ort.InferenceSession("mlp.onnx", providers=["CUDAExecutionProvider", "CPUExecutionProvider"])
print(sess.run(None, {sess.get_inputs()[0].name: x.numpy()}))`}</Code>
      <p>
        The graph has three nodes (depending on the exporter version, each <code>Linear</code> may appear as one <code>Gemm</code> or as a <code>MatMul</code>{" "}
        followed by an <code>Add</code>) and four initializers holding <Tex>{"4\\cdot 8 + 8 + 8 \\cdot 2 + 2 = 58"}</Tex> numbers. Notice that Python is gone:
        any program that implements <code>Gemm</code> and <code>Relu</code> can run this file, in C++, C#, Java, JavaScript or on a phone.
      </p>
      <h3>ONNX Runtime and execution providers</h3>
      <p>
        The main runtime is <strong>ONNX Runtime</strong>. On loading it runs graph-level optimizations, the same ideas as in <em>How a compiler steps down</em>: constant folding, removing redundant nodes, and fusing common patterns (for example a MatMul plus Add plus GELU into one node). It then
        splits the graph among <strong>execution providers</strong>, back ends that each claim the nodes they can run:
      </p>
      <DataTable
        head={["Execution provider", "Runs on"]}
        rows={[
          ["CPU (default)", "any CPU, using its own optimized kernels"],
          ["CUDA, TensorRT", "NVIDIA GPUs (TensorRT also compiles the subgraphs it takes)"],
          ["ROCm / MIGraphX", "AMD GPUs"],
          ["OpenVINO", "Intel CPUs, GPUs and NPUs"],
          ["DirectML", "any DirectX 12 GPU on Windows"],
          ["Core ML", "Apple silicon, including the Neural Engine"],
          ["QNN", "Qualcomm Snapdragon NPUs"],
        ]}
      />
      <p>
        Nodes a provider cannot run fall back to the next one in the list, usually the CPU. That fallback is convenient and dangerous: one unsupported
        operator in the middle of a GPU graph means two copies across PCIe on every call.
      </p>
      <h3>The other graph formats</h3>
      <p>Each ecosystem has its own portable graph, usually tied to its own runtime:</p>
      <DataTable
        head={["Format", "Produced by", "Runtime and typical target"]}
        rows={[
          ["ExportedProgram (.pt2)", "torch.export", "a clean, Python-free ATen graph; the starting point for AOTInductor and ExecuTorch"],
          ["ExecuTorch (.pte)", "torch.export → ExecuTorch lowering", "ExecuTorch on phones and microcontrollers, with delegates for NPUs"],
          ["LiteRT (.tflite)", "TensorFlow / JAX converters", "LiteRT (formerly TensorFlow Lite) on Android and embedded devices"],
          ["Core ML (.mlpackage)", "coremltools", "Core ML on iPhone and Mac, scheduling across CPU, GPU and Neural Engine"],
          ["OpenVINO IR (.xml + .bin)", "OpenVINO converter", "OpenVINO on Intel hardware"],
          ["StableHLO", "JAX, TensorFlow, PyTorch/XLA", "XLA on TPUs and GPUs (see XLA, TVM and MLIR)"],
        ]}
      />

      <h2>Compiled engines: TensorRT</h2>
      <p>
        The third family goes all the way. <strong>TensorRT</strong> is NVIDIA’s inference compiler and runtime. You give it a graph (usually ONNX), and its
        <em> builder</em> does at deploy time what the last few chapters described:
      </p>
      <ol>
        <li><strong>Parse and simplify</strong> the graph: constant folding, removing no-ops.</li>
        <li><strong>Fuse layers</strong>: a convolution or matmul with its bias, activation and sometimes the following elementwise ops become one kernel.</li>
        <li><strong>Choose precisions</strong> per layer from what you allow (FP32, FP16, BF16, INT8, FP8, FP4 on recent GPUs), using calibration data or the scales stored in the model.</li>
        <li><strong>Time tactics</strong>: for each layer, it runs the candidate kernels (“tactics”) on the actual GPU and keeps the fastest, autotuning as in
          <em> What compilers speed up</em>.</li>
        <li><strong>Plan memory</strong> so intermediate tensors share buffers.</li>
        <li><strong>Serialize</strong> the result as an <em>engine</em> (a <code>.plan</code> or <code>.engine</code> file).</li>
      </ol>
      <Code title="build and benchmark an engine from ONNX with trtexec">{`# build: allow FP16, and give the shape range the engine must support
trtexec --onnx=model.onnx --saveEngine=model.plan --fp16 \\
        --minShapes=input:1x3x224x224 --optShapes=input:8x3x224x224 --maxShapes=input:32x3x224x224

# run the saved engine and report latency and throughput
trtexec --loadEngine=model.plan`}</Code>
      <p>
        Because the builder picked kernels by timing them on one GPU, the engine is specific to that GPU architecture and, by default, to the TensorRT version
        that built it: an engine built on an H100 will not load on an L4, and an upgrade means a rebuild. (TensorRT has opt-in hardware- and
        version-compatibility modes that relax this at some cost in speed.) Dynamic shapes are handled with <strong>optimization profiles</strong>: you
        declare a minimum, typical and maximum shape, and the builder tunes for the typical one while staying valid across the range. Builds take minutes,
        so they happen once, before deployment.
      </p>
      <p>
        PyTorch’s equivalent is <strong>AOTInductor</strong>: <code>torch.export</code> captures the graph, Inductor compiles it ahead of time (the same fused
        Triton kernels as <code>torch.compile</code>, from the previous chapter), and the result is packaged as a <code>.pt2</code> file with a shared library inside, runnable from C++
        without Python. Like a TensorRT engine, it is compiled for one kind of device.
      </p>
      <Figure title="The builder tries every kernel on your GPU" caption="Notice that the builder times real kernels on the real GPU and keeps the fastest; that measurement is exactly why the finished plan is locked to one GPU and one TensorRT version. Timings are illustrative.">
        <TrtBuild />
      </Figure>
      <Quiz
        q="A team builds a TensorRT engine on their H100 workstation, copies the .plan file to an edge box with an NVIDIA Jetson Orin, and it refuses to load. What is the right fix?"
        choices={[
          "Re-export the PyTorch model to ONNX with a newer opset",
          "Copy the ONNX file to the Jetson and build the engine there (or for that target), because engines hold kernels chosen and timed for one GPU architecture",
          "Convert the engine to GGUF",
          "Turn off FP16 when building",
        ]}
        answer={1}
        explain="An engine is the output of a compile that picked and timed kernels on the H100 (Hopper). The Jetson Orin has an Ampere-generation GPU with different kernels and limits. The portable artifact is the ONNX file; build the engine on, or for, each target."
      />

      <h2>Why LLMs mostly skip the graph formats</h2>
      <p>
        If portable graphs are so convenient, why does nearly every LLM ship as safetensors or GGUF, and run in vLLM, SGLang, TensorRT-LLM or llama.cpp
        rather than in ONNX Runtime? Because an LLM in production is more than one forward pass:
      </p>

      <Figure title="The model is one box in a bigger loop" caption="Follow the arrows. Everything outside the red box is the engine's job."><LoopAroundModel /></Figure>
      <ul>
        <li><strong>State between calls.</strong> The KV cache outlives each step, and serving engines manage it in pages (<em>Fragmentation and
          PagedAttention</em>), share it between requests (<em>Prefix and radix caching</em>) and move it around. A static graph has no natural place for that.</li>
        <li><strong>A loop around the model.</strong> Prefill, then decode one token at a time, with sampling, stop conditions and constrained decoding
          between steps, and continuous batching changing the batch every iteration.</li>
        <li><strong>Shapes that never stop changing.</strong> Batch size, sequence length and cache length all vary per step.</li>
        <li><strong>Custom kernels.</strong> Paged attention, fused MoE routing and 4-bit matmuls are not in any standard operator list.</li>
        <li><strong>Speed of change.</strong> New architectures appear monthly; adding a model to an engine is a few hundred lines of Python, while waiting for
          operators to be standardized takes much longer.</li>
      </ul>
      <p>
        So LLM engines keep the computation in their own code and load weights-only files. TensorRT-LLM started by compiling a TensorRT engine per model and
        GPU, and its recent versions center on a PyTorch-based workflow with custom kernels, for exactly these reasons. Graph formats remain the right tool where
        models are smaller, shapes are stable and targets are many: vision models, speech, embedding models, recommendation, and almost everything on phones
        and embedded devices.
      </p>
      <Picture title="Where the knowledge lives">
        <p>
          Every deployment has to put the knowledge of “how to compute this model” somewhere. Put it in the <strong>file</strong> (a graph or an engine), and
          any compatible runtime can execute the model without knowing what it is. Put it in the <strong>runtime</strong> (weights-only files), and the runtime
          must know each architecture, but it can manage state, loops and custom kernels as freely as it likes. LLM serving chose the second; edge and classic
          deep learning mostly chose the first.
        </p>
      </Picture>

      <h2>Choosing, and what goes wrong</h2>
      <DataTable
        head={["Deployment", "Format", "Runtime"]}
        rows={[
          ["LLM serving on NVIDIA or AMD GPUs", "safetensors (BF16, FP8 or 4-bit with scales)", "vLLM, SGLang, TensorRT-LLM"],
          ["LLM on a laptop, Mac or CPU", "GGUF", "llama.cpp, Ollama, LM Studio (or MLX on Mac)"],
          ["Vision or embedding model on NVIDIA, lowest latency", "ONNX → TensorRT engine", "TensorRT, often inside Triton Inference Server"],
          ["One model, many kinds of client hardware", "ONNX", "ONNX Runtime with the right execution provider"],
          ["iPhone / Android app", "Core ML / ExecuTorch / LiteRT", "the platform runtime, using the NPU"],
          ["PyTorch model deployed from C++ on a known GPU", "AOTInductor .pt2", "the AOTInductor runtime"],
        ]}
      />
      <p>Conversions are where things break. The usual suspects:</p>
      <ul>
        <li><strong>Missing operators.</strong> The exporter or target runtime does not support an op (or the opset version you need), so the export fails or a node falls back to the CPU.</li>
        <li><strong>Numerics.</strong> Fusions and lower precision change results slightly. Always compare outputs against the original on real inputs, with a tolerance, before shipping.</li>
        <li><strong>Frozen shapes.</strong> An export traced with batch 1 may silently hard-code batch 1. Declare dynamic dimensions explicitly.</li>
        <li><strong>Size limits.</strong> Protobuf messages are limited to 2 GB, so ONNX models larger than that store their weights in separate “external data” files next to the <code>.onnx</code>.</li>
        <li><strong>The tokenizer and chat template.</strong> The weights can be perfect and the output still garbage if the template or special tokens are wrong. GGUF carries them inside; a Hugging Face folder carries them in separate files that must travel with the weights.</li>
      </ul>
      <Callout title="The big idea">
        A model format decides where the computation is described: nowhere (weights only, the runtime knows the architecture), in a portable graph (any
        runtime with the operators can run it), or as a compiled engine (fastest, locked to one target). LLMs ship weights-only and run in specialised
        engines; smaller fixed-shape models ship as graphs or engines.
      </Callout>
      <Quiz
        q="Why can a serving engine read only its own slice of a 140 GB safetensors checkpoint without parsing the rest?"
        choices={[
          "Because safetensors compresses each tensor separately",
          "Because the JSON header lists every tensor’s byte offsets, so the loader can memory-map the file and read only the ranges it needs",
          "Because safetensors stores one tensor per file",
          "Because the weights are stored as a graph",
        ]}
        answer={1}
        explain="The 8-byte length plus JSON header is a table of contents: name, dtype, shape and [start, end) offsets. A loader parses that small header, then reads (or memory-maps) only the byte ranges for the tensors assigned to its GPU. No pickle, no code, no full read."
      />

      <Recap items={[
        <>A deployable model needs weights, a description of the computation, and metadata (tokenizer, chat template, hyperparameters).</>,
        <>Weights-only formats (safetensors, GGUF) leave the computation to the runtime; GGUF also packs the tokenizer and settings into one memory-mappable file.</>,
        <>Portable graphs (ONNX and friends) store standard operators plus weights; ONNX Runtime optimizes the graph and hands pieces to execution providers.</>,
        <>Compiled engines (TensorRT, AOTInductor) pick and time kernels for one GPU ahead of time: fastest, but tied to that target and version.</>,
        <>LLMs ship weights-only because KV-cache state, decode loops, changing shapes and custom kernels fit badly in a static graph.</>,
      ]} />
      <p>
        Next: <em>Software stacks and lock-in</em>, which puts the compilers, libraries and runtimes you have met into one picture and asks how hard it is to change chips.
      </p>
    </>
  );
}
