"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Box, Arrow, Label, Tex, palette, fmt, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars,
} from "@/components/kit";

/* DeepSeek-V3 attention shape (config.json / paper). */
const V3 = { L: 61, heads: 128, dh: 128, dc: 512, dr: 64, d: 7168, dq: 1536 };
/** numbers cached per token per layer */
const PER_LAYER = {
  mha: 2 * V3.heads * V3.dh, // 32768
  gqa8: 2 * 8 * V3.dh, // 2048
  mqa: 2 * V3.dh, // 256
  mla: V3.dc + V3.dr, // 576
};

/* ----------------------------------------------------------------------------
 * 1. The dilemma: cache per token per layer for each design.
 * ------------------------------------------------------------------------- */
function Ladder() {
  return (
    <Bars log format={(v) => `${v.toLocaleString("en-US")} numbers`} items={[
      { label: "MHA: 128 heads, each its own K and V (2 × 128 × 128)", value: PER_LAYER.mha, tone: "clay", note: "every head distinct, huge cache" },
      { label: "GQA with 8 KV heads (2 × 8 × 128)", value: PER_LAYER.gqa8, tone: "ochre", note: "16 query heads share each K,V" },
      { label: "MLA: one 512-number latent + one 64-number position key", value: PER_LAYER.mla, tone: "sage", note: "every head still gets its own K and V, rebuilt from the latent" },
      { label: "MQA: one K and one V for all heads (2 × 128)", value: PER_LAYER.mqa, tone: "plum", note: "all 128 heads see the same K and V" },
    ]} />
  );
}

/* ----------------------------------------------------------------------------
 * 2. Toy low-rank example: 2 stored numbers rebuild 3 different keys.
 * ------------------------------------------------------------------------- */
const H = [1, 2, 0, -1];
const WD = [[1, 0, 1, 0], [0, 1, 0, -1]];
const C = WD.map((r) => r.reduce((a, w, i) => a + w * H[i], 0)); // [1, 3]
const WUK = [[[1, 0], [0, 1]], [[0, 1], [1, 0]], [[1, 1], [1, -1]]];
const KEYS = WUK.map((m) => m.map((r) => r[0] * C[0] + r[1] * C[1])); // [1,3],[3,1],[4,-2]
const headTone: Tone[] = ["clay", "blue", "plum"];

function ToyLatent() {
  const steps = [
    { title: "A token arrives as a hidden vector", text: <>Our toy token has a 4-number hidden vector <span className="font-mono">h = [1, 2, 0, −1]</span>. (In DeepSeek-V3 it has 7,168 numbers.)</> },
    { title: "Squeeze it down: the latent", text: <>Multiply by a learned <strong>down-projection</strong> <span className="font-mono">W_down</span> (2 × 4). Row 1 gives 1·1 + 0·2 + 1·0 + 0·(−1) = 1; row 2 gives 0·1 + 1·2 + 0·0 + (−1)·(−1) = 3. The latent is <span className="font-mono">c = [1, 3]</span>.</> },
    { title: "Store only the latent", text: <>The cache keeps these <strong>2 numbers</strong> for this token. Not the 6 numbers that three heads&apos; keys would take.</> },
    { title: "Later: rebuild each head's key", text: <>When attention needs the keys, each head multiplies the latent by its own small <strong>up-projection</strong>. Head 1 gets [1, 3], head 2 gets [3, 1], head 3 gets [1+3, 1−3] = [4, −2]. Three different keys from two stored numbers.</> },
  ];
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={660} h={240} label="Toy example: a 4-number hidden vector compressed to a 2-number latent, then expanded into three different keys">
        <Label x={60} y={24} size={12} tone="ink" bold>hidden h</Label>
        {H.map((v, i) => (
          <g key={i}>
            <rect x={40} y={36 + i * 40} width={40} height={32} rx={6} fill={palette.teal} fillOpacity={0.25} stroke={palette.teal} />
            <text x={60} y={57 + i * 40} textAnchor="middle" fontSize={13} fill={palette.ink}>{v}</text>
          </g>
        ))}
        <Arrow x1={88} y1={112} x2={178} y2={112} active={s >= 1} />
        <Label x={133} y={100} size={11}>W_down</Label>
        <Label x={210} y={24} size={12} tone="ink" bold>latent c</Label>
        {C.map((v, i) => (
          <g key={i}>
            <motion.rect x={190} y={76 + i * 40} width={40} height={32} rx={6} stroke={palette.sage} strokeWidth={1.8} initial={false}
              animate={{ fill: palette.sage, fillOpacity: s >= 1 ? 0.35 : 0.05 }} />
            <text x={210} y={97 + i * 40} textAnchor="middle" fontSize={13} fontWeight={700} fill={palette.ink}>{s >= 1 ? v : "?"}</text>
          </g>
        ))}
        <motion.g initial={false} animate={{ opacity: s >= 2 ? 1 : 0 }}>
          <rect x={176} y={62} width={68} height={100} rx={10} fill="none" stroke={palette.sage} strokeDasharray="5 4" strokeWidth={1.5} />
          <Label x={210} y={182} size={11} tone="sage" bold>KV cache</Label>
          <Label x={210} y={198} size={11} tone="sage">2 numbers</Label>
        </motion.g>
        {KEYS.map((k, hd) => {
          const y = 40 + hd * 66;
          return (
            <motion.g key={hd} initial={false} animate={{ opacity: s >= 3 ? 1 : 0.12 }}>
              <Arrow x1={248} y1={112} x2={360} y2={y + 16} active={s >= 3} />
              <Label x={420} y={y - 2} size={11} tone="ink">head {hd + 1} key</Label>
              {k.map((v, i) => (
                <g key={i}>
                  <rect x={380 + i * 44} y={y + 2} width={38} height={28} rx={6} fill={palette[headTone[hd]]} fillOpacity={0.3} stroke={palette[headTone[hd]]} />
                  <text x={399 + i * 44} y={y + 21} textAnchor="middle" fontSize={13} fill={palette.ink}>{s >= 3 ? v : "?"}</text>
                </g>
              ))}
              <Label x={480} y={y + 21} anchor="start" size={11}>= W_up,{hd + 1} · c</Label>
            </motion.g>
          );
        })}
        <Label x={420} y={232} size={11}>{s >= 3 ? "6 numbers of keys, but only 2 were stored" : ""}</Label>
      </Svg>
    )} />
  );
}

/* ----------------------------------------------------------------------------
 * 3. The real MLA pipeline with DeepSeek-V3 dimensions.
 * ------------------------------------------------------------------------- */
function Pipeline() {
  const steps = [
    { title: "New token: one hidden vector", text: "Each layer receives the token's 7,168-number hidden vector, exactly as in any transformer." },
    { title: "Down-project to the latent", text: <>A learned matrix squeezes it to a <strong>512-number latent</strong> <Tex>{"c^{KV}"}</Tex>. A second, tiny projection makes a <strong>64-number position key</strong>, which gets the RoPE rotation (more on it below).</> },
    { title: "Cache 576 numbers", text: "Only these 512 + 64 = 576 numbers go into the KV cache for this token and layer. Compare 32,768 for full multi-head attention." },
    { title: "Expand on the fly", text: <>When a later token attends, up-projections turn each cached latent into 128 different keys and 128 different values (128 numbers each). Every head still gets its own K and V.</> },
    { title: "Attention as usual", text: "Each of the 128 query heads scores against its own keys (plus the shared position key), takes the softmax, and mixes its own values. The result is the same shape as ordinary multi-head attention." },
  ];
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={680} h={260} label="MLA data flow: hidden vector, down-projection to a cached latent, up-projection into per-head keys and values">
        <Box x={10} y={100} w={96} h={56} label="hidden h" sub="7,168" tone="teal" fill active={s >= 0} />
        <Arrow x1={108} y1={120} x2={176} y2={96} active={s >= 1} />
        <Arrow x1={108} y1={140} x2={176} y2={190} active={s >= 1} />
        <Label x={136} y={92} size={11}>W_down</Label>
        <Label x={136} y={186} size={11}>W_rope</Label>
        <motion.g initial={false} animate={{ opacity: s >= 1 ? 1 : 0.25 }}>
          <Box x={180} y={66} w={120} h={56} label="latent c" sub="512 numbers" tone="sage" fill />
          <Box x={180} y={170} w={120} h={46} label="position key" sub="64, rotated by RoPE" tone="ochre" fill size={12} />
        </motion.g>
        <motion.rect x={170} y={56} width={140} height={172} rx={14} fill="none" stroke={palette.sage} strokeWidth={2} strokeDasharray="6 4" initial={false} animate={{ opacity: s >= 2 ? 1 : 0 }} />
        <motion.g initial={false} animate={{ opacity: s >= 2 ? 1 : 0 }}>
          <Label x={240} y={246} size={12} tone="sage" bold>KV cache: 576 numbers</Label>
        </motion.g>
        <Arrow x1={302} y1={84} x2={372} y2={46} active={s >= 3} />
        <Arrow x1={302} y1={104} x2={372} y2={150} active={s >= 3} />
        <Label x={326} y={56} size={11}>W_UK</Label>
        <Label x={326} y={146} size={11}>W_UV</Label>
        {Array.from({ length: 6 }).map((_, i) => (
          <motion.g key={i} initial={false} animate={{ opacity: s >= 3 ? 1 : 0.15, x: s >= 3 ? 0 : -20 }} transition={{ delay: s >= 3 ? i * 0.06 : 0 }}>
            <rect x={376 + i * 18} y={22} width={14} height={50} rx={3} fill={palette.blue} fillOpacity={0.45} />
            <rect x={376 + i * 18} y={126} width={14} height={50} rx={3} fill={palette.plum} fillOpacity={0.45} />
          </motion.g>
        ))}
        <Label x={420} y={90} size={11}>128 keys (128 each)</Label>
        <Label x={420} y={194} size={11}>128 values (128 each)</Label>
        <Label x={496} y={52} size={14}>…</Label>
        <Label x={496} y={156} size={14}>…</Label>
        <Arrow x1={510} y1={60} x2={560} y2={112} active={s >= 4} />
        <Arrow x1={510} y1={150} x2={560} y2={130} active={s >= 4} />
        <Box x={562} y={96} w={108} h={56} label="attention" sub="128 heads" tone="clay" fill active={s >= 4} />
        <motion.path d="M 302 196 C 420 230, 540 220, 600 154" fill="none" stroke={palette.ochre} strokeWidth={1.6} strokeDasharray="5 4" markerEnd="url(#arrow)" initial={false} animate={{ opacity: s >= 4 ? 1 : 0 }} />
        <motion.g initial={false} animate={{ opacity: s >= 4 ? 1 : 0 }}><Label x={480} y={240} size={11} tone="ochre">same position key shared by all heads</Label></motion.g>
      </Svg>
    )} />
  );
}

/* ----------------------------------------------------------------------------
 * 4. The absorb trick: move the parentheses.
 * ------------------------------------------------------------------------- */
function Absorb() {
  const [mode, setMode] = useState<"expand" | "absorb">("expand");
  const [ctxK, setCtxK] = useState(32);
  const n = ctxK * 1024;
  const H_ = V3.heads, dh = V3.dh, dc = V3.dc;
  // per layer, per new token, keys side only (MACs)
  const expandMacs = n * H_ * dh * dc + n * H_ * dh; // rebuild every key, then dot
  const absorbMacs = H_ * dh * dc + n * H_ * dc; // move q into latent space once, then dot with every latent
  const ex = mode === "expand";
  return (
    <div>
      <Choice value={mode} onChange={setMode} options={[{ value: "expand", label: "Naive: rebuild every key" }, { value: "absorb", label: "Absorbed: move the query instead" }]} />
      <Svg w={660} h={220} label="Two orders of multiplication that give the same attention score">
        <Label x={330} y={24} size={14} tone="ink" bold>{ex ? "score = q · (W_UK c)" : "score = (W_UKᵀ q) · c"}</Label>
        {/* query */}
        <Box x={20} y={70} w={90} h={50} label="query q" sub="128" tone="clay" fill />
        {/* latents */}
        {Array.from({ length: 8 }).map((_, i) => (
          <rect key={i} x={250 + i * 22} y={150} width={18} height={44} rx={3} fill={palette.sage} fillOpacity={0.45} stroke={palette.sage} />
        ))}
        <Label x={338} y={212} size={11}>cached latents c (one per past token, 512 each)</Label>
        {ex ? (
          <g>
            {Array.from({ length: 8 }).map((_, i) => (
              <motion.g key={i} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}>
                <Arrow x1={259 + i * 22} y1={148} x2={259 + i * 22} y2={118} tone="clay" />
                <rect x={250 + i * 22} y={76} width={18} height={40} rx={3} fill={palette.blue} fillOpacity={0.45} />
              </motion.g>
            ))}
            <Label x={338} y={64} size={11} tone="clay">W_UK applied to EVERY cached token</Label>
            <Arrow x1={112} y1={95} x2={244} y2={95} />
            <Label x={176} y={86} size={11}>dot</Label>
            <Label x={540} y={90} anchor="start" size={11}>rebuilt keys</Label>
            <Label x={540} y={106} anchor="start" size={11}>(128 per head)</Label>
          </g>
        ) : (
          <g>
            <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <Arrow x1={112} y1={95} x2={150} y2={95} tone="sage" />
              <Box x={152} y={70} w={110} h={50} label="q̃ = W_UKᵀ q" sub="512, made once" tone="sage" fill size={12} />
              {Array.from({ length: 8 }).map((_, i) => (
                <motion.line key={i} x1={264} y1={102} x2={259 + i * 22} y2={148} stroke={palette.sage} strokeWidth={1.3} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.2 + i * 0.05 }} />
              ))}
              <Label x={460} y={96} anchor="start" size={11}>dot the 512-number q̃</Label>
              <Label x={460} y={112} anchor="start" size={11}>straight with each latent</Label>
            </motion.g>
          </g>
        )}
      </Svg>
      <Slider label="Cached tokens" value={ctxK} min={1} max={128} onChange={setCtxK} format={(v) => `${v}K`} />
      <Stats items={[
        ["Key-side multiply-adds per new token, per layer", fmt(ex ? expandMacs : absorbMacs)],
        ["Other order", fmt(ex ? absorbMacs : expandMacs)],
        ["Ratio", `${(expandMacs / absorbMacs).toFixed(0)}×`],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Why RoPE has to be decoupled.
 * ------------------------------------------------------------------------- */
function RopeProblem() {
  const [mode, setMode] = useState<"inside" | "decoupled">("inside");
  const ins = mode === "inside";
  return (
    <div>
      <Choice value={mode} onChange={setMode} options={[{ value: "inside", label: "Rotate the rebuilt key (breaks the trick)" }, { value: "decoupled", label: "Decoupled: a separate small RoPE key" }]} />
      <Svg w={660} h={230} label="Where the RoPE rotation sits relative to the absorbed up-projection">
        {ins ? (
          <g>
            <Label x={330} y={30} size={14} tone="ink" bold>score = qᵀ · R(position) · W_UK · c</Label>
            {[["q", "clay", 80], ["R(pos)", "ochre", 220], ["W_UK", "blue", 360], ["c", "sage", 500]].map(([t, tone, x]) => (
              <Box key={t as string} x={x as number} y={60} w={90} h={46} label={t as string} tone={tone as Tone} fill />
            ))}
            <motion.rect x={204} y={52} width={122} height={62} rx={12} fill="none" stroke={palette.clay} strokeWidth={2} strokeDasharray="6 4"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} />
            <Label x={265} y={134} size={12} tone="clay" bold>different for every past token</Label>
            <Label x={330} y={168} size={12}>The rotation depends on each cached token&apos;s position, and it sits</Label>
            <Label x={330} y={186} size={12}>between q and W_UK. So W_UK can no longer be folded into the query once:</Label>
            <Label x={330} y={204} size={12} tone="clay">you are back to rebuilding every key, every step.</Label>
          </g>
        ) : (
          <g>
            <Label x={330} y={30} size={14} tone="ink" bold>score = q̃ · c  +  q_rope · R(pos) k_rope</Label>
            <Box x={40} y={60} w={260} h={60} label="content part (no rotation)" sub="absorbed: q̃ (512) · latent (512)" tone="sage" fill size={12} />
            <Label x={330} y={96} size={20} tone="ink">+</Label>
            <Box x={360} y={60} w={260} h={60} label="position part (RoPE)" sub="q_rope (64 per head) · k_rope (64, shared)" tone="ochre" fill size={12} />
            <Label x={170} y={146} size={12}>carries what the token means</Label>
            <Label x={490} y={146} size={12}>carries where the token is</Label>
            <Label x={330} y={186} size={12}>The 64-number rotated key is cached next to the latent (512 + 64 = 576)</Label>
            <Label x={330} y={204} size={12} tone="sage">and shared by all 128 heads, like MQA, so it costs very little.</Label>
          </g>
        )}
      </Svg>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Cache size calculator with DeepSeek-V3 dims.
 * ------------------------------------------------------------------------- */
function CacheCalc() {
  const [ctxK, setCtxK] = useState(32);
  const [batch, setBatch] = useState(8);
  const [bytes, setBytes] = useState<1 | 2>(2);
  const tok = ctxK * 1024 * batch;
  const per = (n: number) => n * V3.L * bytes;
  const rows = [
    { n: "MHA (128 KV heads)", v: per(PER_LAYER.mha), tone: "clay" as Tone },
    { n: "GQA (8 KV heads)", v: per(PER_LAYER.gqa8), tone: "ochre" as Tone },
    { n: "MLA (512 + 64)", v: per(PER_LAYER.mla), tone: "sage" as Tone },
    { n: "MQA (1 KV head)", v: per(PER_LAYER.mqa), tone: "plum" as Tone },
  ];
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Context per request" value={ctxK} min={1} max={128} onChange={setCtxK} format={(v) => `${v}K tok`} />
        <Slider label="Requests" value={batch} min={1} max={64} onChange={setBatch} />
        <Choice label="Bytes per number" value={bytes} onChange={setBytes} options={[{ value: 2, label: "2 (BF16)" }, { value: 1, label: "1 (FP8)" }]} />
      </div>
      <div className="mt-4">
        <Bars log format={(v) => fmt(v, "B")} items={rows.map((r) => ({ label: `${r.n}: ${fmt(r.v, "B")} per token`, value: r.v * tok, tone: r.tone }))} />
      </div>
      <Stats items={[
        ["Cached tokens", fmt(tok)],
        ["MHA ÷ MLA", `${(PER_LAYER.mha / PER_LAYER.mla).toFixed(0)}×`],
        ["GQA-8 ÷ MLA", `${(PER_LAYER.gqa8 / PER_LAYER.mla).toFixed(1)}×`],
        ["MLA tokens per 80 GB", fmt(80e9 / per(PER_LAYER.mla))],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 7. Compute per byte on the H100 roofline.
 * ------------------------------------------------------------------------- */
function Intensity() {
  const pts = [
    { n: "MHA", ai: 1, tone: "clay" as Tone },
    { n: "GQA-8", ai: 16, tone: "ochre" as Tone },
    { n: "MQA", ai: 128, tone: "plum" as Tone },
    { n: "MLA", ai: (V3.heads * 2 * (V3.dc + V3.dr + V3.dc)) / ((V3.dc + V3.dr) * 2), tone: "sage" as Tone },
  ];
  const [sel, setSel] = useState(3);
  const W = 640, L = 60, R = 620, T = 30, B = 200;
  const lx = (ai: number) => +(L + ((Math.log10(ai) - Math.log10(0.5)) / (Math.log10(2000) - Math.log10(0.5))) * (R - L)).toFixed(1);
  const peak = 989, bw = 3.35;
  const perf = (ai: number) => Math.min(peak, ai * bw);
  const ly = (p: number) => +(B - ((Math.log10(p) - Math.log10(1)) / (Math.log10(2000) - Math.log10(1))) * (B - T)).toFixed(1);
  const ridge = peak / bw;
  const roof = `M ${L} ${ly(perf(0.5)).toFixed(1)} L ${lx(ridge).toFixed(1)} ${ly(peak).toFixed(1)} L ${R} ${ly(peak).toFixed(1)}`;
  const p = pts[sel];
  return (
    <div>
      <Svg w={W} h={240} label="Decode attention arithmetic intensity for MHA, GQA, MQA and MLA on an H100 roofline">
        <line x1={L} y1={B} x2={R} y2={B} stroke={palette.line} />
        <line x1={L} y1={T} x2={L} y2={B} stroke={palette.line} />
        <path d={roof} fill="none" stroke={palette.ink} strokeWidth={2} />
        <line x1={lx(ridge)} y1={ly(peak)} x2={lx(ridge)} y2={B} stroke={palette.muted} strokeDasharray="4 4" />
        <Label x={lx(ridge) + 6} y={B - 8} anchor="start" size={11}>ridge ≈ 295</Label>
        {[1, 10, 100, 1000].map((v) => <Label key={v} x={lx(v)} y={B + 16} size={11}>{v}</Label>)}
        <text x={20} y={(T + B) / 2} fontSize={11} fill={palette.muted} transform={`rotate(-90 20 ${(T + B) / 2})`} textAnchor="middle">attainable TFLOP/s (log)</text>
        <Label x={340} y={236} size={11}>FLOP per byte of KV cache read (log scale) →</Label>
        <Label x={R} y={ly(peak) - 8} anchor="end" size={11}>H100 peak ≈ 989 TFLOP/s</Label>
        {pts.map((q, i) => (
          <g key={q.n} onMouseEnter={() => setSel(i)} onClick={() => setSel(i)} style={{ cursor: "pointer" }}>
            <motion.circle cx={lx(q.ai)} cy={ly(perf(q.ai))} initial={false} animate={{ r: sel === i ? 10 : 7 }} fill={palette[q.tone]} fillOpacity={0.6} stroke={palette[q.tone]} strokeWidth={2} />
            <Label x={lx(q.ai) + (q.n === "MLA" ? -2 : 0)} y={ly(perf(q.ai)) + (q.n === "MLA" ? 28 : i % 2 ? 26 : -14)} anchor={q.n === "MLA" ? "end" : "middle"} size={12} tone="ink" bold={sel === i}>{q.n}</Label>
          </g>
        ))}
      </Svg>
      <p className="mt-1 text-center text-sm text-soft">
        <strong>{p.n}</strong>: about {p.ai.toFixed(0)} FLOP per byte, so attention can reach at most about{" "}
        {perf(p.ai).toFixed(0)} TFLOP/s ({((perf(p.ai) / peak) * 100).toFixed(0)}% of peak) while reading the cache.
      </p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        The last chapter shrank the KV cache with GQA: groups of heads <em>share</em> one set of keys and values. That works, but it is a compromise: the more heads share,
        the less each one can look at the past in its own way. DeepSeek asked a different question. Instead of storing fewer keys and
        values, what if we stored something <em>smaller from which every head&apos;s keys and values can be rebuilt</em>? Their answer,
        introduced in DeepSeek-V2 (2024) and used again in DeepSeek-V3, is <strong>multi-head latent attention (MLA)</strong>.
      </p>

      <h2>The dilemma GQA leaves us with</h2>
      <p>
        Take DeepSeek-V3&apos;s attention shape: 61 layers, 128 heads, each head 128 numbers wide. Count how many numbers one token
        adds to the cache in one layer under each design:
      </p>
      <Figure title="MLA stores less than GQA-8" caption="Numbers cached per token per layer at DeepSeek-V3's shape (log scale: each step is 10×). MLA lands between MQA and GQA-8 in size, yet unlike both it does not force heads to share.">
        <Ladder />
      </Figure>
      <p>
        MHA is roomy but enormous. MQA is tiny but makes all 128 heads read the same keys and values. GQA sits in between. Every point on
        that dial trades cache size against how different the heads are allowed to be. MLA gets off the dial.
      </p>

      <h2>The idea: keys and values are redundant</h2>
      <p>
        Here is the observation behind MLA. In MHA, each head&apos;s key is the token&apos;s hidden vector times that head&apos;s key matrix.
        All 128 heads start from the <em>same</em> hidden vector. So the 32,768 numbers of keys and values are not 32,768 independent
        facts; they are 32,768 different views of one token. If those views only depend on a few hundred &quot;directions&quot; of the
        hidden vector, we can store those few hundred numbers and recompute the views when needed.
      </p>
      <p>
        In linear-algebra language, this is a <strong>low-rank</strong> factorisation: one big matrix (hidden → all keys) is replaced by two
        thin ones, a <strong>down-projection</strong> (hidden → small latent) and an <strong>up-projection</strong> (latent → all keys). Let&apos;s
        see it with numbers small enough to check by hand.
      </p>
      <Figure title="Two numbers can rebuild three keys" caption="Step through a toy MLA. Two stored numbers are enough to rebuild three different keys. The same latent is also expanded into values by a second up-projection.">
        <ToyLatent />
      </Figure>
      <Analogy>
        <p>
          A recipe is smaller than the meals it can produce. Instead of keeping 128 cooked dishes in the fridge (one per head), you keep
          one compact recipe card per token, and each head &quot;cooks&quot; its own key and value from it when needed. The analogy is
          honest about the cost: cooking takes work, while taking a dish out of the fridge does not. MLA trades memory for arithmetic.
        </p>
      </Analogy>

      <h2>MLA at full size</h2>
      <p>
        In DeepSeek-V3, the latent has <strong>512</strong> numbers. Next to it sits a small <strong>64-number</strong> key that carries
        position information (why it is separate is the last puzzle of this chapter). That is all the cache holds: 576 numbers per token per layer.
      </p>
      <Figure title="Only the small latent is stored" caption="Step through one MLA layer with DeepSeek-V3's sizes. Only the dashed box is stored; the 128 per-head keys and values are rebuilt from it.">
        <Pipeline />
      </Figure>
      <p>
        DeepSeek-V3 also compresses its <em>queries</em> through a 1,536-number latent. That one is not cached (queries never are); it
        mainly saves memory during training. For the cache, the 576 numbers are the whole story.
      </p>
      <Picture>
        <p>
          A thin waist. Each token is pushed through a 576-number waist on the way into the cache, then fanned back out to 128 full heads
          when it is read. The cache only ever sees the waist.
        </p>
      </Picture>

      <h2>But rebuilding every key sounds expensive</h2>
      <p>
        It would be, done naively. At decode time, the new token&apos;s query must be compared with the key of every cached token. If we
        rebuilt each key from its latent first, that is a 512 → 128 matrix multiply per head, per cached token, per step. At 32K cached
        tokens that is roughly 275 billion multiply-adds per layer, just to recreate keys we already threw away.
      </p>
      <p>
        The trick is to move the parentheses. A score is the query dotted with a key, and the key is <Tex>{"W_{UK}\\,c"}</Tex>:
      </p>
      <Tex block>{"q^\\top (W_{UK}\\, c) \\;=\\; (W_{UK}^\\top q)^\\top c"}</Tex>
      <p>
        Both sides give the same number, but the right side does the up-projection <strong>once, on the query</strong>, instead of once
        per cached token. Check it with the toy numbers: head 3 had key [4, −2]. Take a query <span className="font-mono">q = [1, 2]</span>. Directly,
        q · k = 1·4 + 2·(−2) = 0. Absorbed: <Tex>{"W_{UK}^\\top q"}</Tex> = [1·1 + 1·2, 1·1 + (−1)·2] = [3, −1], and [3, −1] · c = 3·1 + (−1)·3 = 0. Same answer, and
        we never built the key.
      </p>
      <Figure title="Move the matrix once instead of every step" caption="Toggle between the two orders and drag the context length. Counts are for one layer and the key side only, at DeepSeek-V3's sizes. The gap grows with every cached token.">
        <Absorb />
      </Figure>
      <p>
        Values work the same way from the other end. The output of a head is a weighted sum of values, <Tex>{"\\sum_j a_j W_{UV} c_j = W_{UV} \\sum_j a_j c_j"}</Tex>:
        add up the latents first, then up-project once. And because the next thing that happens is the layer&apos;s output
        projection, <Tex>{"W_{UV}"}</Tex> can be folded into it ahead of time. This is called <strong>absorbing</strong> the up-projections, into
        the query side and the output side. The DeepSeek-V2 paper puts it simply: with absorption, keys and values never need to be computed at all.
      </p>
      <Callout>
        At decode time, absorbed MLA looks like MQA with one big shared head: all 128 query heads (each moved into the 512-number latent
        space) read the same cached latent. At training time it behaves like MHA, with 128 distinct keys and values. It gets the small cache
        of the first and much of the expressiveness of the second.
      </Callout>

      <h2>The last puzzle: where does position go?</h2>
      <p>
        In <em>Position: telling the model where each word is</em> you met RoPE: before comparing, the query and key are rotated by an angle
        that depends on their position. Try to put that rotation on MLA&apos;s rebuilt key and the absorb trick breaks.
      </p>
      <Figure title="A rotation in the middle blocks the shortcut" caption="Toggle the two designs. A position-dependent rotation stuck between the query and the up-projection stops us from moving the up-projection onto the query, so MLA keeps position in a separate small key.">
        <RopeProblem />
      </Figure>
      <p>
        DeepSeek&apos;s fix is called <strong>decoupled RoPE</strong>. Split each head&apos;s comparison into two parts and add them. The content
        part uses the latent and no rotation, so it absorbs nicely. The position part uses a separate small key, 64 numbers, rotated by RoPE.
        That position key is computed once per token and <em>shared by all heads</em>, so it adds only 64 numbers to the cache. That is where
        the 512 + 64 = 576 comes from.
      </p>

      <h2>How much smaller, really?</h2>
      <p>
        Now multiply out over all 61 layers. In BF16, MLA stores 576 × 61 × 2 ≈ 70 KB per token. Full MHA at the same shape would store
        about 4 MB per token, 57× more. GQA with 8 KV heads would store 250 KB, about 3.6× more than MLA.
      </p>
      <Figure title="How much cache does each design need?" caption="Drag the context and the number of requests. Bars use a log scale. The last tile shows how many tokens of MLA cache fit in 80 GB (ignoring the weights).">
        <CacheCalc />
      </Figure>
      <p>
        The DeepSeek-V2 paper reports that MLA&apos;s cache equals that of GQA with only about 2.25 groups, while its quality was
        <em> better</em> than MHA in their tests. Compared with their earlier dense DeepSeek 67B model, DeepSeek-V2 cut the KV cache by 93.3% and
        raised maximum generation throughput by 5.76× (the new model also differed in other ways, such as being a mixture-of-experts, so not all of that is MLA).
      </p>

      <h2>The trade: more math per byte, and decode has math to spare</h2>
      <p>
        MLA is not free. Every head now works in the 512-number latent space (plus 64 for position) instead of 128 numbers, so attention does
        more arithmetic per cached token than plain MHA. But remember <em>Why decode is memory-bound</em>: during decode, the compute units are
        mostly waiting for bytes. Extra arithmetic on bytes that are already on chip is almost free. That makes MLA a near-perfect fit.
      </p>
      <p>
        Count it per cached token, per layer. MLA reads 576 numbers = 1,152 bytes. Each of 128 heads does a 576-number dot product for the
        score and a 512-number weighted add for the output: <Tex>{"128 \\times 2 \\times (576 + 512) \\approx 279{,}000"}</Tex> FLOPs.
        That is about 240 FLOP per byte, close to the H100&apos;s ridge point.
      </p>
      <Figure title="MLA pushes decode towards the compute limit" caption="Hover or tap each design. Decode attention's arithmetic intensity on an H100 roofline (log axes). MHA sits deep in the memory-bound zone; absorbed MLA lands near the ridge, where the GPU is used well.">
        <Intensity />
      </Figure>
      <Callout kind="warn">
        The absorb trick shines at decode. In prefill, where many query tokens arrive at once and the work is compute-bound, implementations
        often do the opposite: rebuild ordinary keys and values and run standard attention, because that does fewer FLOPs. The weights are
        the same; only the order of multiplication changes.
      </Callout>

      <Quiz
        q="What exactly does MLA store in the KV cache for each token and layer (DeepSeek-V3)?"
        choices={[
          "128 keys and 128 values, each 128 numbers",
          "8 shared keys and values",
          "A 512-number latent plus a 64-number RoPE key shared by all heads",
          "Nothing: keys and values are recomputed from the hidden state",
        ]}
        answer={2}
        explain="576 numbers: the compressed latent from which every head's keys and values can be rebuilt, plus one small rotated key that carries position."
      />
      <Quiz
        q="Why can't MLA simply apply RoPE to the keys it rebuilds from the latent?"
        choices={[
          "RoPE only works with MQA",
          "The position-dependent rotation would sit between the query and the up-projection, so the up-projection could not be absorbed into the query",
          "The latent has no room for position",
          "RoPE would double the cache size",
        ]}
        answer={1}
        explain="Absorption relies on moving W_UK onto the query once. A rotation that differs for every cached token blocks that move, forcing every key to be rebuilt each step. A separate small RoPE key avoids this."
      />
      <Quiz
        q="MLA does more arithmetic per cached byte than MHA. Why is that a good trade for decode?"
        choices={[
          "Decode is memory-bound, so the GPU has spare compute while it waits for bytes",
          "Arithmetic is free on all hardware",
          "Decode is compute-bound, so more FLOPs make it faster",
          "Because MLA uses fewer layers",
        ]}
        answer={0}
        explain="MHA decode attention runs at about 1 FLOP/byte, far below the ridge. Spending more FLOPs to read far fewer bytes moves it towards the ridge, where both resources are used."
      />

      <Recap items={[
        <>GQA shrinks the cache by making heads share. MLA instead stores a small <strong>latent</strong> per token and rebuilds every head&apos;s own keys and values from it.</>,
        <>It is a low-rank factorisation: down-project the hidden vector (7,168 → 512), cache it, up-project to 128 keys and 128 values when needed.</>,
        <>The <strong>absorb</strong> trick moves the up-projections onto the query and the output, so keys and values are never rebuilt during decode; it looks like MQA with one big shared head.</>,
        <>RoPE is <strong>decoupled</strong> into a separate 64-number key shared by all heads, because a position rotation would block absorption. Cache: 512 + 64 = 576 numbers per token per layer.</>,
        <>For DeepSeek-V3 that is about 70 KB per token in BF16, roughly 57× less than MHA and 3.6× less than GQA-8, at the cost of extra arithmetic that memory-bound decode can easily afford.</>,
      ]} />
      <p>Next: <em>Long context techniques</em>, because GQA and MLA make each cached token smaller, but the number of tokens still keeps growing.</p>
    </>
  );
}
