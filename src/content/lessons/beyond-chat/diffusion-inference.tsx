"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Stepper, Svg, Box, Arrow, Label, Slider, Code, Tex, palette, fmt, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars,
  Term,
} from "@/components/kit";
import { VideoBox } from "@/components/figures/solids";
import { Picture3D } from "@/components/kit/picture3d";
import { MemoryOverTime } from "@/components/figures/serving";

/* ----------------------------------------------------------------------------
 * Deterministic "random" numbers (no Math.random in render).
 * ------------------------------------------------------------------------- */
function lcg(seed: number) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}
const N = 12;
// Target picture: a sun over a hill, values 0..1.
const TARGET = Array.from({ length: N * N }, (_, i) => {
  const r = Math.floor(i / N), c = i % N;
  const sun = (r - 3) ** 2 + (c - 8) ** 2 <= 4.5 ? 1 : 0;
  const hill = r >= 8 - Math.round(2 * Math.sin((c / (N - 1)) * Math.PI)) ? 0.75 : 0;
  return Math.max(sun, hill, 0.08);
});
const NOISE = (() => { const g = lcg(7); return Array.from({ length: N * N }, () => g()); })();
const T_STEPS = 5;
function mix(t: number) {
  // t = 0 (pure noise) .. T_STEPS (clean)
  const a = t / T_STEPS;
  return TARGET.map((v, i) => +(a * v + (1 - a) * NOISE[i]).toFixed(2));
}

function Grid({ x, y, vals, tone, cell = 13 }: { x: number; y: number; vals: number[]; tone: Tone; cell?: number }) {
  return (
    <g>
      {vals.map((v, i) => (
        <motion.rect key={i} x={x + (i % N) * cell} y={y + Math.floor(i / N) * cell} width={cell - 1} height={cell - 1} rx={1.5}
          fill={palette[tone]} initial={false} animate={{ fillOpacity: Math.max(0.04, v) }} transition={{ duration: 0.4 }} />
      ))}
    </g>
  );
}

/* ----------------------------------------------------------------------------
 * 1. The denoising loop.
 * ------------------------------------------------------------------------- */
function Denoise() {
  const steps = [
    { title: "Start from pure noise", text: "The picture begins as random numbers. The text prompt has already been turned into vectors by a text encoder; it will steer every step." },
    { title: "Step 1: predict the noise", text: "The whole canvas goes through the big network once. It outputs its guess of which part of the canvas is noise. The guess is rough, but it already hints at bright areas." },
    { title: "Step 2: remove a little, repeat", text: "The sampler subtracts part of the predicted noise and the canvas gets a bit cleaner. Then the whole canvas goes through the network again." },
    { title: "Step 3", text: "Same network, same size of input, a cleaner canvas. Every step costs the same, because every step processes the whole image." },
    { title: "Step 4", text: "Shapes are clear now; the late steps add fine detail." },
    { title: "Done: decode to pixels", text: "After the last step the canvas is clean. In real models it is a small 'latent' image, and a decoder (the VAE) turns it into full-size pixels once at the end." },
  ];
  return (
    <Stepper steps={steps} render={(s) => {
      const cur = mix(s);
      const pred = cur.map((v, i) => +Math.abs(v - TARGET[i]).toFixed(2));
      return (
        <Svg w={620} h={232} label="A noisy canvas becomes a picture of a sun over a hill over several denoising steps">
          <Label x={98} y={18} size={12} tone="ink" bold>{s === 0 ? "canvas: pure noise" : s === 5 ? "canvas: clean" : `canvas after step ${s}`}</Label>
          <Grid x={20} y={30} vals={cur} tone="ink" />
          <Arrow x1={182} y1={108} x2={238} y2={108} active={s > 0 && s < 5} />
          <Box x={240} y={78} w={130} h={60} label="Denoiser" sub="U-Net or transformer" tone="clay" fill active={s > 0 && s < 5} />
          <Arrow x1={372} y1={108} x2={428} y2={108} active={s > 0 && s < 5} />
          <motion.g animate={{ opacity: s > 0 && s < 5 ? 1 : 0.15 }}>
            <Label x={508} y={18} size={12} tone="ink" bold>predicted noise</Label>
            <Grid x={430} y={30} vals={pred} tone="plum" />
          </motion.g>
          <motion.path d="M 508 190 C 508 226, 98 226, 98 192" fill="none" stroke={palette.muted} strokeWidth={1.5} strokeDasharray="5 4" markerEnd="url(#arrow)"
            animate={{ opacity: s > 0 && s < 5 ? 1 : 0.1 }} />
          <Label x={305} y={226} size={11}>{s > 0 && s < 5 ? "subtract part of it, go again" : ""}</Label>
          <Label x={305} y={60} size={11} tone="muted">{`step ${s} of ${T_STEPS - 1}`}</Label>
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 2. Pixels -> latent -> tokens.
 * ------------------------------------------------------------------------- */
const LATENT = {
  sd15: { name: "Stable Diffusion 1.5, 512×512", px: 512 * 512 * 3, lat: 64 * 64 * 4, tok: 64 * 64, latNote: "64×64×4 (8× smaller each side)", tokNote: "4,096 positions in the U-Net's top level" },
  flux: { name: "FLUX.1, 1024×1024", px: 1024 * 1024 * 3, lat: 128 * 128 * 16, tok: 64 * 64, latNote: "128×128×16", tokNote: "2×2 latent patches → 64×64 = 4,096 tokens" },
  wan: { name: "Wan 2.1, 81 frames of 1280×720 (5 s)", px: 81 * 1280 * 720 * 3, lat: 21 * 90 * 160 * 16, tok: 21 * 45 * 80, latNote: "21×90×160×16 (4× fewer frames, 8× smaller each side)", tokNote: "1×2×2 patches → 21×45×80 = 75,600 tokens" },
} as const;
function Latents() {
  const [m, setM] = useState<keyof typeof LATENT>("flux");
  const d = LATENT[m];
  return (
    <div>
      <Choice value={m} onChange={setM} options={[{ value: "sd15", label: "SD 1.5" }, { value: "flux", label: "FLUX.1" }, { value: "wan", label: "Wan 2.1 video" }]} />
      <div className="mt-4">
        <Bars log max={3e8} format={(v) => fmt(v)} items={[
          { label: "Pixel values the user sees", value: d.px, tone: "blue", note: d.name },
          { label: "Latent values the denoiser works on", value: d.lat, tone: "plum", note: d.latNote },
          { label: "Tokens per denoising step", value: d.tok, tone: "clay", note: d.tokNote },
        ]} />
      </div>
      <Stats items={[["Compression, pixels → latent", `${(d.px / d.lat).toFixed(0)}×`], ["Tokens per step", d.tok.toLocaleString("en-US")]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Roofline: decode vs a diffusion step.
 * ------------------------------------------------------------------------- */
function Roof() {
  const [tok, setTok] = useState(4608);
  const W = 620, H = 250, L = 56, R = 16, T = 16, B = 40;
  const lx = (i: number) => L + ((Math.log10(i) - 0) / 5) * (W - L - R); // 1..1e5
  const ly = (f: number) => T + (1 - (Math.log10(f) - 12) / 3.3) * (H - T - B); // 1e12..2e15
  const peak = 989e12, bw = 3.35e12;
  const perf = (i: number) => Math.min(peak, i * bw);
  const roof = Array.from({ length: 51 }, (_, k) => 10 ** (k / 10)).map((i) => `${lx(i).toFixed(1)},${ly(perf(i)).toFixed(1)}`).join(" ");
  const dots: { i: number; label: string; tone: Tone; dy: number }[] = [
    { i: 1, label: "LLM decode, 1 user", tone: "ochre", dy: -12 },
    { i: 64, label: "LLM decode, batch 64", tone: "ochre", dy: -12 },
    { i: tok, label: "one diffusion step", tone: "clay", dy: tok < 295 ? 22 : -12 },
  ];
  const util = perf(tok) / peak;
  return (
    <div>
      <Svg w={W} h={H} label="Roofline of an H100 with LLM decode and a diffusion step placed on it">
        {[1, 10, 100, 1000, 10000, 100000].map((i) => (
          <g key={i}><line x1={lx(i)} x2={lx(i)} y1={T} y2={H - B} stroke={palette.line} strokeOpacity={0.35} />
            <Label x={lx(i)} y={H - B + 15} size={11}>{i >= 1000 ? `${i / 1000}k` : String(i)}</Label></g>
        ))}
        {[1e12, 1e13, 1e14, 1e15].map((f) => (
          <g key={f}><line x1={L} x2={W - R} y1={ly(f)} y2={ly(f)} stroke={palette.line} strokeOpacity={0.35} />
            <Label x={L - 6} y={ly(f) + 4} anchor="end" size={11}>{f >= 1e15 ? "1 P" : `${f / 1e12} T`}</Label></g>
        ))}
        <Label x={(L + W - R) / 2} y={H - 6} size={11}>FLOP per byte of weights read (≈ tokens per pass, BF16)</Label>
        <Label x={L + 4} y={T + 12} anchor="start" size={11}>FLOP/s</Label>
        <polyline points={roof} fill="none" stroke={palette.ink} strokeWidth={2} />
        <line x1={lx(295)} x2={lx(295)} y1={ly(peak)} y2={H - B} stroke={palette.plum} strokeDasharray="4 4" />
        <Label x={lx(295) + 4} y={H - B - 8} anchor="start" size={11} tone="plum">ridge ≈ 295</Label>
        {dots.map((d) => (
          <motion.g key={d.label} initial={false} animate={{ x: lx(d.i), y: ly(perf(d.i)) }} transition={{ duration: 0.4 }}>
            <circle r={7} fill={palette[d.tone]} stroke="var(--card-strong)" strokeWidth={2} />
            <text x={d.i > 3000 ? -10 : 10} y={d.dy} textAnchor={d.i > 3000 ? "end" : "start"} fontSize={11} fontWeight={600} fill={palette[d.tone]}>{d.label}</text>
          </motion.g>
        ))}
      </Svg>
      <div className="mt-3"><Slider label="Tokens per step" value={tok} min={16} max={80000} step={16} onChange={setTok} format={(v) => v.toLocaleString("en-US")} /></div>
      <Stats items={[["Arithmetic intensity", `≈ ${fmt(tok)} FLOP/B`], ["Bound by", tok < 295 ? "memory" : "compute"], ["Attainable share of peak", `${(util * 100).toFixed(0)}%`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Image time calculator (FLUX.1-sized transformer on one H100).
 * ------------------------------------------------------------------------- */
function ImageTime() {
  const [res, setRes] = useState<512 | 1024 | 2048>(1024);
  const [steps, setSteps] = useState(28);
  const [cfg, setCfg] = useState<"distilled" | "cfg">("distilled");
  const [mfu, setMfu] = useState(50);
  const imgTok = (res / 16) ** 2, n = imgTok + 512;
  const linear = 2 * 12e9 * n;
  const attn = 57 * 4 * n * n * 3072;
  const passes = cfg === "cfg" ? 2 : 1;
  const perStep = (linear + attn) * passes;
  const stepS = perStep / (989e12 * (mfu / 100));
  return (
    <div>
      <div className="flex flex-wrap gap-3">
        <Choice value={res} onChange={setRes} options={[{ value: 512, label: "512²" }, { value: 1024, label: "1024²" }, { value: 2048, label: "2048²" }]} />
        <Choice value={cfg} onChange={setCfg} options={[{ value: "distilled", label: "1 pass per step" }, { value: "cfg", label: "CFG: 2 passes" }]} />
      </div>
      <div className="mt-3 space-y-2">
        <Slider label="Denoising steps" value={steps} min={1} max={50} onChange={setSteps} />
        <Slider label="Share of peak used" value={mfu} min={20} max={80} step={5} onChange={setMfu} format={(v) => `${v}%`} />
      </div>
      <div className="mt-4">
        <Bars max={Math.max(perStep * 1.05, 1)} format={(v) => `${fmt(v)}FLOP`} items={[
          { label: "Linear layers per step (2 × 12B × tokens × passes)", value: linear * passes, tone: "clay" },
          { label: "Attention per step (grows with tokens²)", value: attn * passes, tone: "plum" },
        ]} />
      </div>
      <Stats items={[
        ["Tokens (image + text)", n.toLocaleString("en-US")],
        ["Per step", `${(stepS * 1000).toFixed(0)} ms`],
        ["Whole image", `${(stepS * steps).toFixed(1)} s`],
        ["Attention share", `${((attn / (linear + attn)) * 100).toFixed(0)}%`],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Classifier-free guidance: two passes per step.
 * ------------------------------------------------------------------------- */
function Cfg() {
  const [w, setW] = useState(5);
  const [mode, setMode] = useState<"cfg" | "dist">("cfg");
  const on = mode === "cfg";
  return (
    <div>
      <Choice value={mode} onChange={setMode} options={[{ value: "cfg", label: "Classifier-free guidance" }, { value: "dist", label: "Guidance-distilled model" }]} />
      <Svg w={620} h={200} label="Classifier-free guidance runs the denoiser with and without the prompt and extrapolates">
        <Box x={10} y={74} w={100} h={50} label="canvas" sub="step t" tone="ink" />
        <Arrow x1={112} y1={92} x2={198} y2={46} />
        <motion.g animate={{ opacity: on ? 1 : 0.15 }}><Arrow x1={112} y1={108} x2={198} y2={152} /></motion.g>
        <Box x={200} y={18} w={170} h={56} label="Denoiser + prompt" sub={on ? "conditional pass" : `guidance w = ${w} as an input`} tone="clay" fill />
        <Box x={200} y={126} w={170} h={56} label="Denoiser, empty prompt" sub="unconditional pass" tone="clay" fill active={on} />
        <Arrow x1={372} y1={46} x2={448} y2={90} />
        <motion.g animate={{ opacity: on ? 1 : 0.15 }}><Arrow x1={372} y1={154} x2={448} y2={110} /></motion.g>
        <Box x={450} y={70} w={160} h={60} label={on ? "u + w·(c − u)" : "use c directly"} sub="noise estimate" tone="plum" fill />
        <Label x={310} y={106} size={11} tone="ink" bold>{on ? "batch of 2, every step" : "one pass per step"}</Label>
      </Svg>
      <div className="mt-2"><Slider label="Guidance scale w" value={w} min={1} max={10} step={0.5} onChange={setW} /></div>
      <p className="mt-2 text-center text-sm text-soft">
        {on
          ? `With w = ${w}, the step pushes ${w}× as far in the direction "prompt minus no prompt" as the prompt alone would. Cost: two network passes per step.`
          : "The model was trained to imitate the guided result in a single pass, with w given as an input. Half the compute per step."}
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Fewer steps over the years.
 * ------------------------------------------------------------------------- */
function StepHistory() {
  return (
    <Bars log format={(v) => `${v} steps`} items={[
      { label: "DDPM (2020): the original sampler", value: 1000, tone: "line", note: "one network pass per training noise level" },
      { label: "DDIM (2020): skip noise levels deterministically", value: 50, tone: "ochre" },
      { label: "DPM-Solver++ and similar ODE solvers (2022)", value: 20, tone: "ochre" },
      { label: "FLUX.1 [dev] default in diffusers", value: 28, tone: "plum", note: "the pipeline's docs suggest about 50 for best quality" },
      { label: "Latent consistency models (2023)", value: 4, tone: "sage" },
      { label: "FLUX.1 [schnell], timestep-distilled", value: 4, tone: "sage" },
      { label: "SDXL Turbo, adversarial distillation (2023)", value: 1, tone: "sage" },
    ]} />
  );
}

/* ----------------------------------------------------------------------------
 * 7. Video: tokens explode, attention takes over.
 * ------------------------------------------------------------------------- */
const RES = { "480p": [832, 480], "720p": [1280, 720] } as const;
function Video() {
  const [sec, setSec] = useState(5);
  const [r, setR] = useState<keyof typeof RES>("720p");
  const [gpus, setGpus] = useState(1);
  const [w, h] = RES[r];
  const frames = sec * 16 + 1;
  const latF = 1 + Math.floor((frames - 1) / 4);
  const tok = latF * (h / 16) * (w / 16);
  const linear = 2 * 14e9 * tok;
  const attn = 40 * 4 * tok * tok * 5120;
  const total = (linear + attn) * 2 * 50; // CFG (2 passes) × 50 steps
  const secs = total / (989e12 * 0.5 * gpus * 0.9 ** Math.log2(gpus));
  return (
    <div>
      <Choice value={r} onChange={setR} options={[{ value: "480p", label: "480p" }, { value: "720p", label: "720p" }]} />
      <div className="mt-3 space-y-2">
        <Slider label="Video length" value={sec} min={1} max={10} onChange={setSec} format={(v) => `${v} s`} />
        <Slider label="GPUs (sequence-parallel)" value={gpus} min={1} max={8} step={1} onChange={(v) => setGpus(2 ** Math.round(Math.log2(v)))} />
      </div>
      <div className="mt-4">
        <Bars max={(linear + attn) * 1.02} format={(v) => `${fmt(v)}FLOP`} items={[
          { label: "Linear layers, one pass (2 × 14B × tokens)", value: linear, tone: "clay" },
          { label: "Attention, one pass (40 layers × 4 × tokens² × 5120)", value: attn, tone: "plum" },
        ]} />
      </div>
      <Stats items={[
        ["Tokens per step", tok.toLocaleString("en-US")],
        ["Attention share", `${((attn / (linear + attn)) * 100).toFixed(0)}%`],
        ["50 steps × 2 passes", `${fmt(total)}FLOP`],
        ["Time (rough)", secs >= 120 ? `≈ ${(secs / 60).toFixed(0)} min` : `≈ ${secs.toFixed(0)} s`],
      ]} />
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Everything so far in this course has been about models that write text one token at a time. Image and video generators work completely
        differently. A <strong>diffusion model</strong> starts from a canvas of random noise and cleans it up in a series of steps, each of which runs a
        large network over the <em>whole</em> canvas. There is no KV cache, no decode phase, and the bottleneck flips from memory bandwidth to raw
        arithmetic. This chapter follows one image through that loop, counts its cost with real models, and shows how engines make it cheaper.
      </p>

      <h2>Generating by removing noise</h2>
      <p>
        During training, a diffusion model is shown real images with different amounts of random noise added, and learns one thing: given a noisy
        image (and a caption), predict the noise. At inference time we run that skill in reverse. Start from pure noise, ask the network what noise it
        sees, subtract some of it, and repeat. The piece of code that decides how much to subtract at each step is called the <strong>sampler</strong>{" "}
        (or scheduler).
      </p>

      <Picture3D scene="denoise" title="A heart comes out of the noise" caption="Drag from 0 to 8. The height of a bar is the brightness of one pixel. Each step removes some of the noise." />
      <Figure title="Noise becomes a picture, step by step" caption="Step through a toy denoising run on a 12 × 12 canvas. Notice that every step sends the whole canvas through the network, so every step costs the same. The picture and noise are illustrative.">
        <Denoise />
      </Figure>
      <Analogy title="Drawing in passes, not in words">
        <p>
          An LLM is a writer: one word, then the next, each depending on the last. A diffusion model is an artist who sketches the whole drawing
          faintly, then goes over <em>all of it</em> again, and again, each pass sharper. The number of passes is fixed in advance (tens, not thousands),
          and each pass touches every part of the picture at once. Where the analogy breaks: a real artist can focus on one corner; the network always
          redoes the full canvas.
        </p>
      </Analogy>

      <h2>Shrinking the canvas: latent diffusion</h2>
      <p>
        Running a billion-parameter network over every pixel of a 1024 × 1024 image tens of times would be very expensive. Almost every modern image
        model is therefore a <strong>latent diffusion</strong> model. A separate small network, a <Term tip="Variational autoencoder: an encoder that compresses an image into a small grid of numbers, and a decoder that turns that grid back into pixels.">VAE</Term>,
        compresses the image by 8× along each side into a small &quot;latent&quot; grid with a few channels. All the denoising happens on that grid, and
        the VAE decoder turns the final latent into pixels once at the end.
      </p>
      <p>
        Newer models also replaced the convolutional <strong>U-Net</strong> backbone with a <strong>diffusion transformer</strong> (DiT): the latent grid is
        cut into small patches, each patch becomes a token, and the tokens go through transformer blocks much like the ones in Part B. FLUX.1, a
        12-billion-parameter DiT, turns a 1024 × 1024 image into a 128 × 128 × 16 latent and then into 64 × 64 = 4,096 tokens, joined by up to 512 text tokens
        from the prompt. Video models such as Wan 2.1 compress time as well (4× fewer frames) and end up with tens of thousands of tokens per step.
      </p>
      <Figure title="Shrink the image before the hard work" caption="Pick a model. Notice how much the VAE shrinks the problem, and how the video model still ends up with almost 20× more tokens per step than an image. Log scale.">
        <Latents />
      </Figure>

      <h2>Every step is a prefill</h2>
      <p>
        Now apply the roofline from <em>The roofline model</em>. In LLM decode, each step pushes one token per sequence through the weights, so every weight
        read from HBM is used for only one multiply-add per sequence: about 1 FLOP per byte at batch 1, far left of the H100&apos;s ridge at about 295
        FLOP per byte. A diffusion step pushes all 4,608 tokens of the image and prompt through the same weights in one pass. Each weight is read once
        and used 4,608 times. That is a prefill, and like a prefill it is <strong>compute-bound</strong>.
      </p>
      <Figure title="Images are limited by math, not memory" caption="Drag the tokens per step. LLM decode sits on the sloped, memory-bound part of the roof; a single image already sits far to the right, where only the tensor cores' peak matters. H100: 989 TFLOP/s dense BF16, 3.35 TB/s.">
        <Roof />
      </Figure>
      <Picture>
        <p>
          LLM decode: thousands of tiny steps, each reading all the weights for a handful of tokens. Diffusion: a few dozen huge steps, each a full
          prefill of thousands of tokens. One waits on memory, the other on arithmetic.
        </p>
      </Picture>
      <p>
        That makes the cost easy to estimate. Per step, the linear layers cost about <Tex>{"2 \\times \\text{params} \\times \\text{tokens}"}</Tex> FLOPs,
        and attention adds about <Tex>{"4 \\times \\text{layers} \\times n^2 \\times d"}</Tex>, where <Tex>n</Tex> is the number of tokens and <Tex>d</Tex>{" "}
        the hidden size. For FLUX.1 at 1024 × 1024 (12B parameters, 57 transformer blocks, hidden size 3072, 4,608 tokens) that is about 110 TFLOP for the
        linear layers plus about 15 TFLOP of attention: roughly 125 TFLOP per step. At half of an H100&apos;s peak, a step takes about a quarter of a second, and 28 steps take about 7 seconds.
      </p>
      <Figure title="Double the size, four times the tokens" caption="Change the resolution, steps and guidance mode. Notice that doubling the side length quadruples the tokens, and attention, which grows with tokens squared, takes a much bigger share. A FLUX.1-sized model on one H100; the share of peak achieved is an assumption.">
        <ImageTime />
      </Figure>

      <h2>Guidance doubles the work</h2>
      <p>
        A plain diffusion model follows the prompt only loosely. <strong>Classifier-free guidance</strong> (CFG) sharpens it: at every step, run the
        network twice, once with the prompt (<Tex>c</Tex>) and once with an empty prompt (<Tex>u</Tex>), then push the estimate further in the direction the
        prompt points: <Tex>{"u + w\\,(c - u)"}</Tex>, with a guidance scale <Tex>w</Tex> often between 3 and 8. Engines run the two passes as a batch of 2,
        but it is still twice the FLOPs, and the step is already compute-bound, so it costs nearly twice the time.
      </p>
      <Figure title="Guidance doubles the work" caption="Toggle between the two designs and move the guidance scale. Notice that the guided version pays for a second full pass at every step.">
        <Cfg />
      </Figure>
      <p>
        Some models remove this cost by training. FLUX.1 [dev] is <strong>guidance-distilled</strong>: it learned to produce the guided result in one pass, with
        the guidance scale given as an input, which is why its pipeline needs only one pass per step.
      </p>

      <h2>Making it cheaper: fewer steps, cheaper steps</h2>
      <p>The total cost is steps × cost per step, and there are tools for both factors.</p>
      <h3>Fewer steps</h3>
      <p>
        The first diffusion models needed a pass for each of 1,000 noise levels. Better samplers treat denoising as solving a differential equation and take
        bigger, smarter jumps. <strong>Distillation</strong> goes further: a student model is trained to jump in 1 to 4 steps to where the teacher would
        land after many.
      </p>
      <Figure title="Fewer steps, lower cost" caption="Steps per image for well-known samplers and distilled models (log scale). The step count is the single biggest lever on cost, often at some cost in quality or diversity.">
        <StepHistory />
      </Figure>
      <h3>Cheaper steps</h3>
      <ul>
        <li><strong>Lower precision.</strong> Because steps are compute-bound, FP8 and FP4 help through faster tensor-core math, not only through smaller weights (the opposite of W4A16 for LLM decode, from <em>Running quantized models fast</em>).</li>
        <li><strong>Reusing work between steps.</strong> Neighbouring steps see nearly the same canvas, so some layers&apos; outputs barely change. Caching methods (DeepCache, TeaCache, first-block caching) skip recomputing them on some steps; the Wan 2.1 report credits diffusion caching with a 1.62× speed-up.</li>
        <li><strong>Fast attention kernels.</strong> At high resolution and for video, attention is most of the work, so FlashAttention and its FP8 variants matter more than anywhere in LLM decode.</li>
        <li><strong>Compiling the graph.</strong> The same shapes repeat every step, ideal for <code>torch.compile</code>, CUDA graphs or TensorRT.</li>
      </ul>
      <Code title="FLUX.1 [schnell] with Hugging Face diffusers: 4 steps, no guidance">{`
import torch
from diffusers import FluxPipeline

pipe = FluxPipeline.from_pretrained("black-forest-labs/FLUX.1-schnell",
                                    torch_dtype=torch.bfloat16).to("cuda")
image = pipe(
    "A cat holding a sign that says hello world",
    num_inference_steps=4,    # timestep-distilled: 4 passes instead of ~28-50
    guidance_scale=0.0,       # no second (unconditional) pass
    height=1024, width=1024,  # 4,096 image tokens per pass
).images[0]
`}</Code>

      <h2>Video: when attention takes over</h2>
      <p>
        Video adds a time axis, and the token count explodes. A 5-second, 81-frame, 720p clip through Wan 2.1&apos;s VAE (4× in time, 8 × 8 in space) and 2 × 2
        patches becomes 21 × 45 × 80 = 75,600 tokens per pass. Attention, growing with the square of that, now outweighs everything else. Run the numbers for the
        14B model (40 layers, hidden size 5120) with 50 steps and guidance, and a single clip needs hundreds of PFLOPs.
      </p>

      <Figure title="A video is a thick block of tokens" caption="Drag to turn. Every small cell stands for several tokens. All of them go through the model in every step."><VideoBox /></Figure>
      <Figure title="Twice the length, four times the attention" caption="Change the length, resolution and number of GPUs. Notice that doubling the length roughly quadruples the attention work. Rough estimate: 50 steps, 2 passes each, half of H100 peak, a little efficiency lost per doubling of GPUs; real systems differ.">
        <Video />
      </Figure>
      <p>
        That is why video serving splits <em>one</em> request across several GPUs with <strong>sequence parallelism</strong>: each GPU holds a slice of the
        tokens, and the attention layers exchange keys and values over NVLink. One way is the ring attention from <em>Long context techniques</em>; another, called Ulysses, uses all-to-alls to regroup the data by attention head. The Wan 2.1
        team reports nearly linear speed-up this way on the 14B model.
      </p>

      <h2>What this means for a serving system</h2>
      <p>Compare a diffusion service with the LLM services of the rest of this part:</p>

      <Figure title="One grows, the other stays flat" caption="Memory use during one request, from left to right. Not to scale."><MemoryOverTime /></Figure>
      <ul>
        <li><strong>Known cost up front.</strong> Steps and resolution fix the work before the request starts; no request runs unexpectedly long, which makes scheduling and pricing simple (per image, per second of video).</li>
        <li><strong>No KV cache.</strong> Memory holds the weights and activations; nothing grows during a request, so PagedAttention and prefix caching have nothing to do.</li>
        <li><strong>Batching helps little.</strong> One image already saturates the tensor cores, so batching images raises throughput only slightly while every user waits for the whole batch. Engines batch small images, and split large ones across GPUs instead.</li>
        <li><strong>Latency is steps × step time.</strong> There is no streaming of a first token; the user sees nothing (or a blurry preview) until the last step and the VAE decode finish.</li>
      </ul>
      <Callout>
        A diffusion request is tens of <strong>compute-bound prefills</strong> of the same network. The levers are the step count (better samplers,
        distillation), FLOPs per step (latent compression, fewer guidance passes, lower-precision math, caching between steps) and, for video,
        splitting one request across GPUs.
      </Callout>
      <Callout kind="warn" title="Simplifications">
        The FLOP formulas ignore the text encoder (run once per prompt), the VAE decoder (run once per image, but memory-hungry at high resolution), and
        normalisation and modulation layers. Real step times depend heavily on kernels; the time estimates here are only to show orders of magnitude.
      </Callout>

      <Quiz
        q="Your FLUX.1 service runs at 1024 × 1024. A customer asks for 2048 × 2048. Roughly how much more work per step?"
        choices={["2× (twice the side length)", "About 4× (four times the tokens)", "More than 4×, because attention grows with tokens squared", "The same; the VAE does the extra work"]}
        answer={2}
        explain="Four times the pixels means four times the tokens, so the linear layers do 4× the work. Attention grows with the square of the tokens, about 16×, and it becomes a much larger share. Overall it is around 5×, more than the pixel count alone suggests."
      />
      <Quiz
        q="Why does W4A16 quantization (4-bit weights, 16-bit math) speed up LLM decode much more than it speeds up a diffusion model?"
        choices={["Diffusion models cannot be quantized", "Decode is memory-bound, so smaller weights help; a diffusion step is compute-bound, so the math, still 16-bit, is the bottleneck", "Diffusion models have fewer parameters", "4-bit weights only work with a KV cache"]}
        answer={1}
        explain="Shrinking weights cuts bytes moved, which is the bottleneck only for memory-bound work. A compute-bound diffusion step needs faster arithmetic: FP8 or FP4 math, fewer FLOPs, or fewer steps."
      />

      <Recap items={[
        <>A diffusion model generates by repeatedly predicting and removing noise from a whole canvas; each step is one full pass of a big network.</>,
        <>Latent diffusion runs on a VAE-compressed grid; diffusion transformers turn that grid into thousands of tokens per step (4,096 for a 1024² FLUX.1 image).</>,
        <>Each step processes every token at once, so it is compute-bound like a prefill, the opposite of LLM decode.</>,
        <>Cost ≈ steps × passes per step × FLOPs per pass; guidance doubles passes, and samplers and distillation cut steps from 1,000 to 1–50.</>,
        <>Video multiplies tokens into the tens of thousands, attention dominates, and one request is split across GPUs with sequence parallelism.</>,
      ]} />
      <p>Next: <em>Vision, speech and search</em>, because models also have to read pictures, hear sound and find documents, and each of those mixes the big steps and the small steps in its own way.</p>
    </>
  );
}
