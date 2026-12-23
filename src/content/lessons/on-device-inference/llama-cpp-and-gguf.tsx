"use client";
import { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Label, Tex, Code, palette, fmt, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars, Term,
} from "@/components/kit";

/* Seeded pseudo-random numbers (no Math.random in render). */
function lcg(seed: number) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}
function gaussians(n: number, seed: number) {
  const r = lcg(seed);
  return Array.from({ length: n }, () => +((r() + r() + r() + r() - 2) * 0.9).toFixed(3));
}

/* ----------------------------------------------------------------------------
 * 1. The software stack.
 * ------------------------------------------------------------------------- */
const LAYERS = [
  { id: "app", name: "Apps and tools", sub: "llama-cli · llama-server · desktop apps", tone: "teal" as Tone,
    text: <>Command-line chat, an OpenAI-compatible HTTP server, and many desktop apps that bundle the library. They pass in a GGUF file path, a prompt and settings such as context length and how many layers to put on the GPU.</> },
  { id: "llama", name: "libllama", sub: "model graphs · tokenizer · KV cache · sampling", tone: "clay" as Tone,
    text: <>Knows what a Llama, Qwen, Gemma or Mistral layer looks like and builds the computational graph for each step. It also owns the tokenizer, the KV cache, batching of several sequences and the samplers (temperature, top-k, top-p) from <em>From scores to the next word</em>.</> },
  { id: "ggml", name: "ggml", sub: "tensors · graph · quantized types", tone: "plum" as Tone,
    text: <>A small C tensor library by the same author. It defines tensors, the quantized block types you will meet below, and a graph of operations (matmul, add, RMSNorm, RoPE, softmax…) that it schedules onto one or more backends.</> },
  { id: "be", name: "Backends", sub: "CPU (AVX2 · AVX-512 · NEON) · Metal · CUDA · Vulkan · …", tone: "ochre" as Tone,
    text: <>Hand-written kernels for each kind of hardware. The CPU backend uses SIMD intrinsics; Metal runs on Apple GPUs; CUDA and HIP on NVIDIA and AMD; Vulkan on almost anything with a GPU. Operations a backend lacks fall back to the CPU.</> },
  { id: "hw", name: "Hardware", sub: "laptop · phone · desktop GPU · Raspberry Pi", tone: "blue" as Tone,
    text: <>The same model file runs on all of them. What differs is speed, which, as you know by now, mostly tracks memory bandwidth.</> },
];
function Stack() {
  const [sel, setSel] = useState("ggml");
  const cur = LAYERS.find((l) => l.id === sel)!;
  return (
    <div>
      <Svg w={600} h={270} label="The llama.cpp software stack from apps down to hardware; click a layer">
        {LAYERS.map((l, i) => {
          const on = l.id === sel;
          return (
            <g key={l.id} onClick={() => setSel(l.id)} style={{ cursor: "pointer" }}>
              <motion.rect x={60 + i * 6} y={10 + i * 52} width={480 - i * 12} height={44} rx={10} initial={false}
                animate={{ fillOpacity: on ? 0.35 : 0.1, strokeWidth: on ? 2.5 : 1.2 }} fill={palette[l.tone]} stroke={palette[l.tone]} />
              <Label x={300} y={30 + i * 52} size={13} tone="ink" bold>{l.name}</Label>
              <Label x={300} y={46 + i * 52} size={11}>{l.sub}</Label>
            </g>
          );
        })}
      </Svg>
      <div className="mt-3 rounded-xl bg-sunken p-4 text-sm leading-relaxed text-soft"><strong className="text-ink">{cur.name}. </strong>{cur.text}</div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Inside a GGUF file.
 * ------------------------------------------------------------------------- */
const SECTIONS = [
  { id: "hdr", name: "Header", w: 60, tone: "clay" as Tone, size: "24 bytes",
    lines: ["magic          = \"GGUF\"   (4 bytes)", "version        = 3        (uint32)", "tensor_count   = 291      (uint64)", "metadata_count = 30-ish   (uint64)"] },
  { id: "kv", name: "Metadata", w: 150, tone: "teal" as Tone, size: "a few MB (mostly the vocabulary)",
    lines: ["general.architecture     = \"llama\"", "llama.block_count        = 32", "llama.embedding_length   = 4096", "llama.attention.head_count_kv = 8", "llama.context_length     = 8192", "tokenizer.ggml.tokens    = [128256 strings]", "tokenizer.chat_template  = \"{% for message in … %}\"", "general.file_type        = Q4_K_M"] },
  { id: "ti", name: "Tensor index", w: 100, tone: "plum" as Tone, size: "about 30 KB",
    lines: ["name           dims          type   offset", "token_embd.weight  [4096,128256] Q4_K  0", "blk.0.attn_q.weight [4096,4096]  Q4_K  …", "blk.0.attn_v.weight [4096,1024]  Q6_K  …", "blk.0.ffn_down.weight [14336,4096] Q6_K …", "…  (291 entries)"] },
  { id: "pad", name: "pad", w: 30, tone: "line" as Tone, size: "0–31 bytes",
    lines: ["zero bytes up to the alignment (32 by default),", "so tensor data starts on an aligned address", "and can be used directly from memory."] },
  { id: "data", name: "Tensor data", w: 240, tone: "blue" as Tone, size: "≈ 4.9 GB (99.9% of the file)",
    lines: ["raw quantized blocks, tensor after tensor,", "each at the offset given in the index,", "laid out exactly as the kernels want to read them.", "No parsing: the program maps these bytes and", "points its tensors straight at them."] },
];
function GgufLayout() {
  const [sel, setSel] = useState("kv");
  const cur = SECTIONS.find((s) => s.id === sel)!;
  let x = 10;
  return (
    <div>
      <Svg w={620} h={110} label="The sections of a GGUF file laid out left to right; click one to inspect it">
        {SECTIONS.map((s) => {
          const x0 = x; x += s.w;
          const on = s.id === sel;
          return (
            <g key={s.id} onClick={() => setSel(s.id)} style={{ cursor: "pointer" }}>
              <motion.rect x={x0} y={20} width={s.w - 3} height={50} rx={6} initial={false} animate={{ fillOpacity: on ? 0.45 : 0.15 }} fill={palette[s.tone]} stroke={palette[s.tone]} strokeWidth={on ? 2.5 : 1.2} />
              <Label x={x0 + s.w / 2} y={50} size={s.w < 50 ? 11 : 12} tone="ink" bold={on}>{s.name}</Label>
            </g>
          );
        })}
        <Label x={10} y={92} anchor="start" size={11}>byte 0 →</Label>
        <Label x={590} y={92} anchor="end" size={11}>end of file (not to scale)</Label>
      </Svg>
      <div className="mt-2 text-center text-sm text-soft"><strong className="text-ink">{cur.name}</strong> · {cur.size}</div>
      <pre className="mt-2 overflow-x-auto rounded-xl border border-[var(--code-border)] bg-[var(--code-bg)] p-3 font-mono text-[12px] leading-5 text-ink">{cur.lines.join("\n")}</pre>
      <p className="mt-1 text-center text-xs text-muted">Example values for Llama 3 8B Instruct in Q4_K_M; exact keys and counts vary by model and converter version.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. mmap: the file becomes memory, page by page.
 * ------------------------------------------------------------------------- */
function Mmap() {
  const N = 48;
  const steps = [
    { title: "mmap: map the file, read nothing", text: <>The program asks the operating system to map the 4.9 GB file into its address space. This returns instantly: no bytes are read yet. The tensors simply point into that range.</>, loaded: 0, cached: 0 },
    { title: "First token: pages fault in", text: <>When a kernel first touches a weight, the CPU finds the page missing (a <em>page fault</em>), and the OS reads that 4–16 KB page from disk into RAM. The first pass over the model loads it piece by piece, at disk speed.</>, loaded: 18, cached: 0 },
    { title: "All weights resident", text: <>After one full pass, every page is in RAM (the OS <em>page cache</em>). From now on, each token reads the weights at memory speed, just as if they had been loaded with an ordinary read.</>, loaded: N, cached: 0 },
    { title: "Program exits, pages stay", text: <>When llama.cpp exits, the OS keeps the pages in its cache while memory is free. Starting it again with the same file takes well under a second: nothing is read from disk.</>, loaded: 0, cached: N },
    { title: "Memory pressure: pages are evicted", text: <>If other apps need RAM, the OS can drop clean file pages at any time (they can be re-read from disk). That keeps the system alive, but if the model no longer fits, every token faults pages back in, and speed collapses to disk speed.</>, loaded: 30, cached: 0 },
  ];
  return (
    <Stepper steps={steps.map(({ title, text }) => ({ title, text }))} render={(s) => {
      const st = steps[s];
      return (
        <Svg w={620} h={210} label="Pages of a model file on disk being mapped into RAM on demand">
          <Label x={150} y={22} size={12} tone="ink" bold>Model file on disk (SSD)</Label>
          <Label x={470} y={22} size={12} tone="ink" bold>RAM (page cache)</Label>
          {Array.from({ length: N }).map((_, i) => {
            const c = i % 8, r = Math.floor(i / 8);
            const inRam = s === 4 ? (i % 8 < 5) : i < st.loaded || i < st.cached;
            const tone = st.cached > 0 ? palette.sage : palette.blue;
            return (
              <g key={i}>
                <rect x={50 + c * 26} y={34 + r * 26} width={22} height={22} rx={3} fill={palette.ochre} fillOpacity={0.3} stroke={palette.ochre} strokeWidth={0.6} />
                <motion.rect x={370 + c * 26} y={34 + r * 26} width={22} height={22} rx={3} stroke={palette.line} strokeWidth={0.6} initial={false}
                  animate={{ fill: inRam ? tone : palette.sunken, fillOpacity: inRam ? 0.6 : 1 }} transition={{ duration: 0.25, delay: inRam && s === 1 ? i * 0.03 : 0 }} />
              </g>
            );
          })}
          <motion.line x1={262} x2={366} y1={110} y2={110} stroke={palette.ochre} strokeWidth={2} markerEnd="url(#arrow)" initial={false} animate={{ opacity: s === 1 || s === 4 ? 1 : 0.15 }} />
          <Label x={314} y={100} size={11} tone="ochre">{s === 1 || s === 4 ? "page faults" : ""}</Label>
          <Label x={470} y={200} size={11} tone={st.cached ? "sage" : "muted"}>{s === 3 ? "still cached after exit" : s === 4 ? "some pages evicted" : `${Math.round((Math.max(st.loaded, st.cached) / N) * 100)}% resident`}</Label>
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 4. Block quantization: Q8_0 and Q4_0 on one block of 32 weights.
 * ------------------------------------------------------------------------- */
function BlockQuant() {
  const [kind, setKind] = useState<"q8" | "q4">("q4");
  const [outlier, setOutlier] = useState(1);
  const base = useMemo(() => gaussians(32, 7), []);
  const w = base.map((v, i) => (i === 11 ? +(v * outlier + (outlier > 1 ? Math.sign(v || 1) * outlier : 0)).toFixed(3) : v));
  const amaxIdx = w.reduce((bi, v, i) => (Math.abs(v) > Math.abs(w[bi]) ? i : bi), 0);
  let d: number, q: number[], deq: number[];
  if (kind === "q8") {
    d = Math.abs(w[amaxIdx]) / 127;
    q = w.map((v) => Math.round(v / d));
    deq = q.map((k) => k * d);
  } else {
    d = w[amaxIdx] / -8;
    q = w.map((v) => Math.max(0, Math.min(15, Math.round(v / d + 8))));
    deq = q.map((k) => (k - 8) * d);
  }
  const err = Math.sqrt(w.reduce((a, v, i) => a + (v - deq[i]) ** 2, 0) / 32);
  const lim = Math.abs(w[amaxIdx]) * 1.15;
  const W = 640, H = 230, L = 40, R = 10, mid = 100, sy = 80 / lim;
  const X = (i: number) => +(L + (i + 0.5) * ((W - L - R) / 32)).toFixed(1);
  const levels = kind === "q4" ? Array.from({ length: 16 }, (_, k) => (k - 8) * d) : [];
  return (
    <div>
      <Choice label="Format" value={kind} onChange={setKind} options={[{ value: "q8", label: "Q8_0 (8-bit)" }, { value: "q4", label: "Q4_0 (4-bit)" }]} />
      <Svg w={W} h={H} label="Thirty-two weights of one block, the grid of allowed quantized values, and the rounded values">
        {levels.map((v, k) => Math.abs(v) <= lim && (
          <line key={k} x1={L} x2={W - R} y1={+(mid - v * sy).toFixed(1)} y2={+(mid - v * sy).toFixed(1)} stroke={palette.plum} strokeOpacity={0.25} />
        ))}
        <line x1={L} x2={W - R} y1={mid} y2={mid} stroke={palette.line} />
        <Label x={L - 6} y={mid + 4} anchor="end" size={11}>0</Label>
        {w.map((v, i) => (
          <g key={i}>
            <motion.line x1={X(i)} x2={X(i)} y1={mid} initial={false} animate={{ y2: +(mid - v * sy).toFixed(1) }} stroke={i === amaxIdx ? palette.clay : palette.blue} strokeWidth={4} strokeOpacity={0.45} />
            <motion.circle cx={X(i)} r={4} initial={false} animate={{ cy: +(mid - deq[i] * sy).toFixed(1) }} fill={palette.plum} />
          </g>
        ))}
        <Label x={L} y={H - 30} anchor="start" size={11} tone="blue">bars: original FP16 weights</Label>
        <Label x={L + 190} y={H - 30} anchor="start" size={11} tone="plum">dots: after quantize → dequantize</Label>
        <Label x={L + 420} y={H - 30} anchor="start" size={11} tone="clay">red: largest |w| sets the scale</Label>
        <Label x={W / 2} y={H - 8} size={12} tone="ink">stored codes: {q.slice(0, 16).join(" ")} …</Label>
      </Svg>
      <div className="mt-3"><Slider label="Make one weight an outlier" value={outlier} min={1} max={4} step={0.25} onChange={setOutlier} format={(v) => `×${v}`} /></div>
      <Stats items={[["Scale d (stored FP16)", d.toFixed(4)], ["Bytes for 32 weights", kind === "q8" ? "2 + 32 = 34" : "2 + 16 = 18"], ["Bits per weight", kind === "q8" ? "8.5" : "4.5"], ["RMS error", err.toFixed(3)]]} />
      <p className="mt-2 text-center text-xs text-muted">Weights are illustrative (seeded random). Q4_0 uses d = (value with the largest magnitude) ÷ −8 and stores q = round(w / d) + 8, clamped to 0–15.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Bytes in one 256-weight super-block, per type.
 * ------------------------------------------------------------------------- */
const QTYPES = [
  { id: "Q2_K", codes: 64, sub: 16, sup: 4, note: "16 sub-blocks of 16; 4-bit scale and min each" },
  { id: "Q3_K", codes: 96, sub: 12, sup: 2, note: "16 sub-blocks of 16; 6-bit scales" },
  { id: "Q4_0", codes: 128, sub: 16, sup: 0, note: "8 independent blocks of 32, FP16 scale each" },
  { id: "Q4_K", codes: 128, sub: 12, sup: 4, note: "8 sub-blocks of 32; 6-bit scale and min each" },
  { id: "Q5_K", codes: 160, sub: 12, sup: 4, note: "like Q4_K plus one extra bit per weight" },
  { id: "Q6_K", codes: 192, sub: 16, sup: 2, note: "16 sub-blocks of 16; 8-bit scales" },
  { id: "Q8_0", codes: 256, sub: 16, sup: 0, note: "8 blocks of 32, FP16 scale each" },
];
function SuperBlock() {
  const [id, setId] = useState("Q4_K");
  const t = QTYPES.find((x) => x.id === id)!;
  const total = t.codes + t.sub + t.sup;
  const bpw = (total * 8) / 256;
  const W = 640, L = 20, BW = 600, sc = BW / 272;
  const subs = t.id === "Q2_K" || t.id === "Q3_K" || t.id === "Q6_K" ? 16 : 8;
  return (
    <div>
      <Choice value={id} onChange={setId} options={QTYPES.map((x) => ({ value: x.id, label: x.id }))} />
      <Svg w={W} h={190} label="One super-block of 256 weights split into sub-blocks, and a bar of its bytes: codes, sub-block scales and super-block scales">
        <Label x={L} y={22} anchor="start" size={12} tone="ink" bold>256 weights, split into {subs} groups of {256 / subs}</Label>
        {Array.from({ length: subs }).map((_, i) => (
          <motion.rect key={`${subs}-${i}`} x={L + i * (BW / subs)} y={32} width={BW / subs - 3} height={30} rx={4} fill={palette.blue} fillOpacity={0.15 + (i % 2) * 0.12} stroke={palette.blue} strokeWidth={0.8}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.02 }} />
        ))}
        <Label x={L} y={96} anchor="start" size={12} tone="ink" bold>Bytes stored for those 256 weights</Label>
        <motion.rect x={L} y={106} height={34} initial={false} animate={{ width: t.codes * sc }} fill={palette.blue} fillOpacity={0.55} />
        <motion.rect y={106} height={34} initial={false} animate={{ x: L + t.codes * sc, width: t.sub * sc }} fill={palette.ochre} fillOpacity={0.75} />
        <motion.rect y={106} height={34} initial={false} animate={{ x: L + (t.codes + t.sub) * sc, width: t.sup * sc }} fill={palette.clay} fillOpacity={0.85} />
        <rect x={L} y={106} width={BW} height={34} fill="none" stroke={palette.line} strokeDasharray="3 3" rx={4} />
        <Label x={L} y={160} anchor="start" size={11} tone="blue">codes: {t.codes} B</Label>
        <Label x={L + 150} y={160} anchor="start" size={11} tone="ochre">group scales/mins: {t.sub} B</Label>
        <Label x={L + 350} y={160} anchor="start" size={11} tone="clay">super-block FP16: {t.sup} B</Label>
        <Label x={L + BW} y={182} anchor="end" size={11}>dashed outline = 272 B (Q8_0)</Label>
        <Label x={L} y={182} anchor="start" size={11}>{t.note}</Label>
      </Svg>
      <Stats items={[["Total", `${total} bytes`], ["Bits per weight", bpw.toFixed(4).replace(/0+$/, "").replace(/\.$/, "")], ["vs FP16", `${(16 / bpw).toFixed(1)}× smaller`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. File sizes for a real model.
 * ------------------------------------------------------------------------- */
const MIXES = [
  { id: "F16", bpw: 16, tone: "blue" as Tone },
  { id: "Q8_0", bpw: 8.5, tone: "teal" as Tone },
  { id: "Q6_K", bpw: 6.56, tone: "sage" as Tone },
  { id: "Q5_K_M", bpw: 5.7, tone: "sage" as Tone },
  { id: "Q4_K_M", bpw: 4.9, tone: "clay" as Tone },
  { id: "Q3_K_M", bpw: 4.0, tone: "ochre" as Tone },
  { id: "IQ2_XXS", bpw: 2.06, tone: "plum" as Tone },
];
function FileSizes() {
  const [m, setM] = useState("8");
  const P = m === "3" ? 3.21e9 : m === "8" ? 8.03e9 : 70.6e9;
  return (
    <div>
      <Choice label="Model" value={m} onChange={setM} options={[{ value: "3", label: "Llama 3.2 3B" }, { value: "8", label: "Llama 3 8B" }, { value: "70", label: "Llama 3 70B" }]} />
      <div className="mt-4">
        <Bars key={m} format={(v) => fmt(v, "B")} items={MIXES.map((x) => ({ label: `${x.id} · ≈ ${x.bpw} bits/weight`, value: (P * x.bpw) / 8, tone: x.tone }))} />
      </div>
      <p className="mt-3 text-center text-xs text-muted">Size ≈ parameters × average bits per weight ÷ 8. The _M mixes keep some tensors at higher precision, so their averages sit above the base type. IQ2_XXS is 2.06 bits for the main tensors; real files land a little higher.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 7. The Q4_0 × Q8_0 dot product, step by step (8 of 32 values shown).
 * ------------------------------------------------------------------------- */
function VecDot() {
  const qw = [11, 3, 8, 14, 6, 9, 0, 12];
  const qx = [23, -40, 7, 102, -5, 61, -88, 14];
  const dw = 0.031, dx = 0.0094;
  const v = qw.map((k) => k - 8);
  const prods = v.map((k, i) => k * qx[i]);
  const sumi = prods.reduce((a, b) => a + b, 0);
  const steps = [
    { title: "Load one block of each", text: <>Weights arrive as 4-bit codes (two per byte) with an FP16 scale <Tex>{"d_w"}</Tex>. The activation vector was quantized once, per 32 values, to Q8_0: 8-bit integers with its own scale <Tex>{"d_x"}</Tex>.</> },
    { title: "Unpack the nibbles and subtract 8", text: <>A mask (<code>&amp; 0x0F</code>) and a shift (<code>&gt;&gt; 4</code>) split each byte into two codes; subtracting 8 recentres them to −8…7. On SIMD hardware one instruction does this for 32 bytes at once.</> },
    { title: "Integer multiply-accumulate", text: <>Multiply each weight integer by the matching activation integer and add them up in a 32-bit integer. No floating point, no dequantized weights in memory: this is where most of the time goes.</> },
    { title: "Scale once per block", text: <>Only now does floating point appear: the integer sum is multiplied by <Tex>{"d_w \\cdot d_x"}</Tex> and added to the running float result. One float multiply per 32 weights.</> },
  ];
  const cw = 64, x0 = 60;
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={640} h={250} label="The dot product of one Q4_0 weight block and one Q8_0 activation block, done in integers then scaled">
        <Label x={x0 - 8} y={40} anchor="end" size={11} tone="blue">{s === 0 ? "codes" : "w − 8"}</Label>
        <Label x={x0 - 8} y={84} anchor="end" size={11} tone="teal">x (int8)</Label>
        <Label x={x0 - 8} y={128} anchor="end" size={11} tone="ochre">product</Label>
        {qw.map((k, i) => (
          <g key={i}>
            <motion.rect x={x0 + i * cw} y={22} width={cw - 8} height={28} rx={5} fill={palette.blue} initial={false} animate={{ fillOpacity: s >= 1 ? 0.3 : 0.12 }} stroke={palette.blue} strokeWidth={0.8} />
            <Label x={x0 + i * cw + (cw - 8) / 2} y={41} size={12} tone="ink">{s === 0 ? String(k) : String(v[i])}</Label>
            <rect x={x0 + i * cw} y={66} width={cw - 8} height={28} rx={5} fill={palette.teal} fillOpacity={0.15} stroke={palette.teal} strokeWidth={0.8} />
            <Label x={x0 + i * cw + (cw - 8) / 2} y={85} size={12} tone="ink">{qx[i]}</Label>
            <motion.g initial={false} animate={{ opacity: s >= 2 ? 1 : 0.1 }}>
              <rect x={x0 + i * cw} y={110} width={cw - 8} height={28} rx={5} fill={palette.ochre} fillOpacity={0.2} stroke={palette.ochre} strokeWidth={0.8} />
              <Label x={x0 + i * cw + (cw - 8) / 2} y={129} size={12} tone="ink">{prods[i]}</Label>
            </motion.g>
          </g>
        ))}
        <motion.g initial={false} animate={{ opacity: s >= 2 ? 1 : 0.1 }}>
          <Label x={320} y={168} size={13} tone="ink">integer sum (these 8 of 32): <tspan fontWeight={700}>{sumi}</tspan></Label>
        </motion.g>
        <motion.g initial={false} animate={{ opacity: s >= 3 ? 1 : 0.1 }}>
          <Label x={320} y={198} size={13} tone="clay">× d_w · d_x = {sumi} × {dw} × {dx} = <tspan fontWeight={700}>{(sumi * dw * dx).toFixed(4)}</tspan></Label>
          <Label x={320} y={226} size={11}>→ added to the float result; then on to the next block of 32</Label>
        </motion.g>
      </Svg>
    )} />
  );
}

/* ----------------------------------------------------------------------------
 * 8. Threads: decode saturates bandwidth, prefill keeps scaling.
 * ------------------------------------------------------------------------- */
function Threads() {
  const [n, setN] = useState(4);
  const perCoreBw = 18, totalBw = 90, gb = 4.9; // illustrative laptop with dual-channel DDR5
  const perCoreFlops = 0.25e12; // illustrative
  const dec = (k: number) => Math.min(k * perCoreBw, totalBw) / gb;
  const pre = (k: number) => (k * perCoreFlops * 0.6) / (2 * 8.03e9);
  const W = 640, H = 240, L = 50, R = 20, T = 20, B = 40, maxK = 16;
  const X = (k: number) => +(L + ((k - 1) / (maxK - 1)) * (W - L - R)).toFixed(1);
  const Yd = (v: number) => +(T + (1 - v / 25) * (H - T - B)).toFixed(1);
  const Yp = (v: number) => +(T + (1 - v / (pre(maxK) * 1.05)) * (H - T - B)).toFixed(1);
  const ks = Array.from({ length: maxK }, (_, i) => i + 1);
  const pathD = ks.map((k, i) => `${i ? "L" : "M"} ${X(k)} ${Yd(dec(k))}`).join(" ");
  const pathP = ks.map((k, i) => `${i ? "L" : "M"} ${X(k)} ${Yp(pre(k))}`).join(" ");
  return (
    <div>
      <Svg w={W} h={H} label="Decode speed flattens as threads are added while prefill speed keeps growing">
        {[1, 4, 8, 12, 16].map((k) => <g key={k}><line x1={X(k)} x2={X(k)} y1={T} y2={H - B} stroke={palette.line} strokeOpacity={0.3} /><Label x={X(k)} y={H - B + 16} size={11}>{k}</Label></g>)}
        <Label x={(L + W - R) / 2} y={H - 4} size={12} bold>CPU threads</Label>
        <path d={pathP} fill="none" stroke={palette.plum} strokeWidth={2.5} strokeDasharray="6 4" />
        <path d={pathD} fill="none" stroke={palette.clay} strokeWidth={3} />
        <line x1={L} x2={W - R} y1={Yd(totalBw / gb)} y2={Yd(totalBw / gb)} stroke={palette.ochre} strokeDasharray="3 3" />
        <Label x={L + 6} y={Yd(totalBw / gb) - 6} anchor="start" size={11} tone="ochre">memory bandwidth limit ≈ {(totalBw / gb).toFixed(0)} tok/s</Label>
        <Label x={X(10)} y={Yp(pre(10)) + 22} anchor="start" size={11} tone="plum" bold>prefill tok/s (own scale)</Label>
        <Label x={X(3)} y={Yd(dec(3)) + 22} size={11} tone="clay" bold>decode tok/s</Label>
        <motion.circle initial={false} animate={{ cx: X(n), cy: Yd(dec(n)) }} r={7} fill={palette.clay} stroke="var(--card-strong)" strokeWidth={2} />
        <motion.circle initial={false} animate={{ cx: X(n), cy: Yp(pre(n)) }} r={6} fill={palette.plum} stroke="var(--card-strong)" strokeWidth={2} />
      </Svg>
      <div className="mt-3"><Slider label="Threads" value={n} min={1} max={16} onChange={setN} /></div>
      <Stats items={[["Decode", `${dec(n).toFixed(1)} tok/s`], ["Prefill", `${pre(n).toFixed(0)} tok/s`], ["Decode limited by", n * perCoreBw >= totalBw ? "memory" : "cores"]]} />
      <p className="mt-2 text-center text-xs text-muted">Illustrative laptop: 90 GB/s DDR5, each core able to pull about 18 GB/s, an 8B model at Q4_K_M (4.9 GB). Real curves are noisier and can dip when threads land on slow efficiency cores.</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        You have seen the chips in phones and laptops. Now for the program that most people use to run a model on them. In March 2023, a few days after Meta&apos;s LLaMA weights became available to researchers, a developer named Georgi Gerganov posted a small program that ran the 7B model on a MacBook
        CPU, in plain C and C++, with no Python and no GPU required. That program, <strong>llama.cpp</strong>, grew into the most widely used engine for running language models on personal
        hardware, and its file format, <strong>GGUF</strong>, became the standard way to share quantized models for local use.
      </p>
      <p>
        This chapter opens it up. You will see how the software is layered, what is inside a GGUF file, how the model gets into memory almost instantly, what its 4-bit blocks look like down to
        the byte, and how the kernels compute with those 4-bit numbers without ever unpacking the whole matrix. Everything rests on one fact from <em>Why decode is memory-bound</em>: on a laptop,
        speed is bytes, so every trick here is about moving fewer of them.
      </p>

      <h2>The layers of llama.cpp</h2>
      <p>
        llama.cpp is really two libraries and some tools. <strong>ggml</strong> is a small tensor library: tensors, a graph of operations, quantized data types and the kernels for each
        hardware <em>backend</em>. <strong>libllama</strong> sits on top and knows about language models: how to build a Llama or Qwen layer as a ggml graph, how to tokenize, how to manage the KV
        cache and how to sample. The tools on top give you a chat CLI and an HTTP server.
      </p>
      <Figure title="Only the lowest layers know the chip" caption="Click each layer. Notice that only the bottom two layers know anything about hardware: the same model file and the same model code run on a phone CPU, a Mac GPU or an NVIDIA card.">
        <Stack />
      </Figure>
      <p>Running a model looks like this:</p>
      <Code title="terminal">{`# convert Hugging Face weights to a 16-bit GGUF, then quantize it
python convert_hf_to_gguf.py ./Meta-Llama-3-8B-Instruct --outfile llama3-8b-f16.gguf
llama-quantize llama3-8b-f16.gguf llama3-8b-Q4_K_M.gguf Q4_K_M

# chat: 8K context, all layers on the GPU if there is one, 8 CPU threads
llama-cli -m llama3-8b-Q4_K_M.gguf -c 8192 -ngl 99 -t 8 -cnv`}</Code>

      <h2>GGUF: one file holds everything</h2>
      <p>
        A model on Hugging Face is a folder: weights split across several files, a JSON config, a tokenizer file, a chat template. <strong>GGUF</strong> (introduced in August 2023 to replace
        llama.cpp&apos;s earlier GGML format) packs all of it into a single binary file with four parts: a tiny header, a list of typed key-value <em>metadata</em> (architecture, sizes,
        the whole vocabulary, the chat template), an index of every tensor (name, shape, quantization type, offset), and then the raw tensor data.
      </p>
      <Figure title="The file is laid out ready to use" caption="Click each section of a real-world GGUF. Notice that the data section is laid out so the program can use the bytes exactly where they sit, without parsing or converting anything.">
        <GgufLayout />
      </Figure>
      <p>
        Two design choices matter. First, the metadata is self-describing: a new key does not break old readers, and one file is enough to run the model. Second, tensor data is
        <strong> aligned</strong> (to 32 bytes by default) and stored in the same block layout the kernels compute on. That makes the next trick possible.
      </p>

      <h2>Loading without loading: mmap</h2>
      <p>
        Reading a 5 GB file into memory the ordinary way means copying it: disk to the OS cache, then the OS cache to the program&apos;s own buffer. llama.cpp instead uses{" "}
        <Term tip="A system call that makes a file appear as a range of memory addresses. The OS reads pages from disk only when they are first touched.">mmap</Term>: it asks the OS to make the
        file <em>appear</em> in memory, and points its tensors straight at those addresses.
      </p>
      <Figure title="The file loads only when it is read" caption="Step through. Notice that mapping is instant, the first pass loads pages on demand, and a second launch finds the model already in RAM. The last step is the danger: if RAM runs short, pages are evicted and must come back from disk.">
        <Mmap />
      </Figure>
      <Analogy title="A library that shelves books as you ask for them">
        <p>
          Imagine a reading room where the librarian does not fetch the whole encyclopedia up front. You get a catalogue instantly, and each volume is brought from the stacks the first time you
          open it. Once on the desk it stays there, even after you leave, until the room gets crowded. mmap is that librarian; the OS page cache is the desk.
        </p>
      </Analogy>

      <h2>Block quantization: Q8_0 and Q4_0</h2>
      <p>
        Remember from <em>Quantization basics</em> that small groups of weights each get their own scale, so one large weight spoils only its own group. GGUF does this with
        groups of 32, called <strong>blocks</strong>, each with an FP16 scale.
      </p>
      <p>
        <strong>Q4_0</strong> stores each block as an FP16 scale <Tex>{"d"}</Tex> plus 32 four-bit codes <Tex>{"q \\in \\{0,\\dots,15\\}"}</Tex>, and reconstructs{" "}
        <Tex>{"w \\approx d\\,(q - 8)"}</Tex>. The scale is chosen from the weight with the largest magnitude, so that weight lands exactly on the end of the grid. The cost: 2 bytes of scale + 16
        bytes of codes = 18 bytes per 32 weights, or <strong>4.5 bits per weight</strong>. <strong>Q8_0</strong> does the same with 8-bit codes: 34 bytes per 32 weights, 8.5 bits per weight.
      </p>
      <Figure title="One big weight spoils its block" caption="Switch between Q8_0 and Q4_0 and compare the dots with the bars. Then drag the outlier slider: one big weight widens the 16-level grid for the whole block and the error of every other weight grows. Small blocks keep that damage local.">
        <BlockQuant />
      </Figure>
      <Code title="ggml: the Q4_0 block and its reference dequantization (simplified)">{`#define QK4_0 32
typedef struct {
    ggml_half d;            // FP16 scale
    uint8_t   qs[QK4_0/2];  // 32 x 4-bit codes, two per byte
} block_q4_0;               // 18 bytes

for (int j = 0; j < QK4_0/2; ++j) {
    const int x0 = (blk.qs[j] & 0x0F) - 8;   // low nibble  -> weight j
    const int x1 = (blk.qs[j] >>   4) - 8;   // high nibble -> weight j+16
    y[j]      = x0 * d;
    y[j + 16] = x1 * d;
}`}</Code>

      <h2>K-quants: blocks of blocks</h2>
      <p>
        The 0.5 bit per weight spent on FP16 scales is 11% overhead at 4 bits and 20% at 2.5 bits. The <strong>K-quants</strong> (added in mid-2023) cut it with a two-level scheme: a
        <em> super-block</em> of 256 weights has one or two FP16 numbers, and each small group inside it stores its scale (and often a minimum) in just 4, 6 or 8 bits relative to them.
        Q4_K, for example, reconstructs <Tex>{"w \\approx d \\cdot s_g \\cdot q - d_{\\min} \\cdot m_g"}</Tex> with 6-bit <Tex>{"s_g"}</Tex> and <Tex>{"m_g"}</Tex> per group of 32.
        The extra minimum lets the grid sit off-centre, which suits blocks whose values lean positive or negative.
      </p>
      <Figure title="Scales inside scales save space" caption="Pick a type and read the byte bar. Notice how little the blue codes change from Q4_0 to Q4_K while the scale overhead is spent more cleverly; and how Q2_K still spends a quarter of its bytes on scales.">
        <SuperBlock />
      </Figure>
      <p>
        The names you see on download pages, such as <strong>Q4_K_M</strong>, are <em>mixes</em>. The quantizer does not use one type everywhere: tensors that hurt quality most when
        squeezed (for example the attention value projection and part of the MLP down projections) get a bigger type like Q6_K, and the rest get Q4_K. _S, _M and _L mean small, medium and
        large amounts of that extra precision. The newer <strong>IQ</strong> types (such as IQ2_XXS at about 2.06 bits) go further. They store numbers from a small shared table of patterns, and use an <em>importance matrix</em>{" "}
        measured on sample text, which tells the quantizer which weights matter most.
      </p>
      <Figure title="How big is each version?" caption="Choose a model and compare the file sizes. Notice that 70B only drops below 24 GB (one gaming GPU) at around 2–2.5 bits, and that an 8B model at Q4_K_M is smaller than a 3B model in 16 bits.">
        <FileSizes />
      </Figure>
      <Callout>
        Quality falls off gently down to about 4–5 bits per weight and then faster. A common rule of thumb from the llama.cpp community: a larger model at around 4 bits usually beats a smaller model
        at 8 or 16 bits of the same file size, but below about 3 bits even large models degrade noticeably. The checks in <em>Is the faster model still good?</em> tell you where your own model stands.
      </Callout>

      <h2>Computing on 4-bit numbers</h2>
      <p>
        You know the main rule from <em>Running quantized models fast</em>: never write the unpacked weights back to memory. The GPU kernels there expanded each small tile to 16-bit floats
        just before the multiply. ggml&apos;s CPU kernels go one step further and stay in integers, block by block:
      </p>
      <ol>
        <li>Quantize the <em>activation</em> vector once to Q8_0 (it is small: 4,096 numbers).</li>
        <li>For each block, unpack the 4-bit weight codes into 8-bit integers inside SIMD registers.</li>
        <li>Multiply integer by integer and accumulate in 32-bit integers.</li>
        <li>Multiply the block&apos;s integer sum by the two scales and add it to a float accumulator.</li>
      </ol>
      <Figure title="32 weights, one float at the end" caption="Step through one block of the dot product (8 of its 32 values shown). Notice that floating point only appears at the very end, once per 32 weights; the weights never exist as floats anywhere.">
        <VecDot />
      </Figure>
      <Code title="ggml: Q4_0 · Q8_0 dot product, scalar reference (the real one uses AVX2, AVX-512 or NEON)">{`float sumf = 0;
for (int i = 0; i < nblocks; i++) {          // one block = 32 weights
    int sumi = 0;
    for (int j = 0; j < 16; j++) {
        const int v0 = (x[i].qs[j] & 0x0F) - 8;
        const int v1 = (x[i].qs[j] >>   4) - 8;
        sumi += v0 * y[i].qs[j] + v1 * y[i].qs[j + 16];
    }
    sumf += sumi * FP16_TO_FP32(x[i].d) * FP16_TO_FP32(y[i].d);
}`}</Code>
      <p>
        On a CPU with AVX2, one 256-bit register holds 32 bytes, so the unpacking and multiply-adds for a whole block take a handful of instructions. On Arm, NEON and the newer dot-product
        instructions play the same role (you met them in <em>SIMD: one instruction, many numbers</em>). The GPU backends (Metal, CUDA, Vulkan) follow the same pattern with their own kernels; for prefill, where
        each weight is reused across many tokens, they dequantize tiles into fast on-chip memory and run ordinary matrix multiplies.
      </p>

      <h2>Threads, and why more do not always help</h2>
      <p>
        On a CPU, llama.cpp splits each matrix multiply across threads, one slice of rows each. For prefill (compute-bound) more cores mean proportionally more speed. For decode, a few cores are
        already enough to pull data as fast as the memory system can deliver it, and after that extra threads only wait in line.
      </p>
      <Figure title="More threads help reading, not writing" caption="Drag the thread count. Notice the red decode curve flattening at the bandwidth line after a handful of threads, while the purple prefill curve keeps climbing.">
        <Threads />
      </Figure>
      <Picture>
        <p>
          Picture llama.cpp as a careful packer. It packs the model into one file, packs each 32 or 256 weights into a few bytes with their own little ruler (the scale), lets the OS carry the boxes
          in only when they are needed, and never unpacks a box onto the floor: it reads the codes straight out of the box, does integer math, and applies the ruler once at the end. Every step
          exists to read fewer bytes per token.
        </p>
      </Picture>

      <Quiz
        q="How many bytes does one Q4_0 block take, and what does that mean for a 4,096 × 4,096 weight matrix?"
        choices={["16 bytes; 8 MB", "18 bytes; about 9.4 MB", "32 bytes; 16 MB", "34 bytes; about 17.8 MB"]}
        answer={1}
        explain="2 bytes of FP16 scale + 16 bytes of codes = 18 bytes per 32 weights (4.5 bits each). 16.8M weights ÷ 32 × 18 B ≈ 9.4 MB, versus 33.5 MB in FP16."
      />
      <Quiz
        q="Why do ggml's CPU kernels quantize the activation vector to 8 bits instead of dequantizing the weights to floats?"
        choices={[
          "Because activations are less important than weights",
          "So the inner loop is integer multiply-adds on packed data, and the weight matrix is never expanded in memory",
          "Because CPUs cannot multiply floating-point numbers",
          "To make the GGUF file smaller",
        ]}
        answer={1}
        explain="The activation vector is tiny, so quantizing it is cheap. The weights stay packed; SIMD integer instructions process a whole block at once; one float multiply per block applies both scales."
      />
      <Quiz
        q="A laptop has 16 GB of RAM. You run an 8B Q4_K_M model while a browser uses 12 GB. Tokens come out at well under one per second. What is most likely happening?"
        choices={["The CPU has too few threads", "The model pages are being evicted and re-read from the SSD every token", "Q4_K_M is too slow a format", "The GGUF metadata is corrupted"]}
        answer={1}
        explain="With mmap, pages that do not fit are dropped and faulted back in from disk. Decode then runs at SSD speed (a few GB/s) instead of RAM speed. Close the browser or use a smaller model."
      />

      <Recap items={[
        <>llama.cpp = ggml (tensors, quantized types, per-hardware backends) + libllama (model graphs, tokenizer, KV cache, sampling) + tools.</>,
        <>A GGUF file holds header, typed metadata (including the tokenizer and chat template), a tensor index and aligned tensor data, all in one file.</>,
        <>mmap makes loading instant and lets the OS cache the model between runs; if RAM runs short, pages are evicted and speed collapses to disk speed.</>,
        <>Block quantization gives every 32 weights their own scale (Q4_0 = 4.5 bits/weight); K-quants use 256-weight super-blocks with small per-group scales; _S/_M/_L mixes keep sensitive tensors at higher precision.</>,
        <>Kernels never expand the weights: they quantize the activations to 8 bits, do integer dot products per block, and apply the scales once per block.</>,
      ]} />
      <p>Next: <em>Fitting a model in 8 GB</em>, where we put all of this together to plan exactly which model, quantization and context fit a small device, and how fast it will run.</p>
    </>
  );
}
