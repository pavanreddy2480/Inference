"use client";
import { useState } from "react";
import { Callout, Figure, Tabs, Slider, Svg, Box, Arrow, Label, Tex, DataTable, palette } from "@/components/kit";

const N = 16;
function MaskDemo() {
  const [w, setW] = useState(5);
  const [sink, setSink] = useState(2);
  const kinds: { label: string; f: (r: number, c: number) => boolean; note: string }[] = [
    { label: "Full causal", f: (r, c) => c <= r, note: "Every token sees every earlier token. Cache and compute grow with n." },
    { label: "Sliding window", f: (r, c) => c <= r && r - c < w, note: "Each token sees only the last W tokens. Cache is capped at W entries per layer. Information still travels further: after k layers, a token is influenced by roughly k·W positions back." },
    { label: "Window + sinks", f: (r, c) => c <= r && (r - c < w || c < sink), note: "Keep the first few tokens too. Models dump excess attention weight on early tokens (\"attention sinks\"); evicting them breaks generation, keeping them lets a windowed model stream indefinitely." },
  ];
  return (
    <div>
      <div className="mb-3 space-y-1">
        <Slider label="Window W" value={w} min={1} max={N} onChange={setW} />
        <Slider label="Sink tokens" value={sink} min={0} max={4} onChange={setSink} />
      </div>
      <Tabs tabs={kinds.map((k) => {
        let on = 0;
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (k.f(r, c)) on++;
        return {
          label: k.label,
          content: (
            <div>
              <Svg w={420} h={300} label={`${k.label} attention mask, ${N} by ${N}`}>
                <Label x={210} y={14} size={12} tone="ink" bold>rows = query token, columns = key token</Label>
                {Array.from({ length: N }).flatMap((_, r) => Array.from({ length: N }).map((_, c) => (
                  <rect key={`${r}-${c}`} x={70 + c * 17} y={26 + r * 17} width={15} height={15} rx={3}
                    fill={k.f(r, c) ? palette.clay : palette.sunken} fillOpacity={k.f(r, c) ? 0.65 : 1} stroke={palette.line} strokeWidth={0.5} />
                )))}
              </Svg>
              <p className="mt-2 text-sm text-soft">Cells computed: <span className="font-mono">{on}</span> of {N * N} ({((100 * on) / (N * N)).toFixed(0)}%). {k.note}</p>
            </div>
          ),
        };
      })} />
    </div>
  );
}

function MlaDiagram() {
  const bars = [
    { n: "MHA (128 heads)", v: 32768, tone: palette.blue },
    { n: "GQA (8 KV heads)", v: 2048, tone: palette.sage },
    { n: "MLA (latent)", v: 576, tone: palette.clay },
  ];
  return (
    <div>
      <Svg w={640} h={120} label="Multi-head latent attention: down-project to a small latent, cache it, up-project to keys and values">
        <Box x={10} y={36} w={70} h={44} label="hidden h" sub="d = 7168" tone="teal" fill size={12} />
        <Arrow x1={80} y1={58} x2={130} y2={58} />
        <Label x={105} y={48} size={11}>W_down</Label>
        <Box x={135} y={30} w={120} h={56} label="latent c" sub="512 dims, CACHED" tone="clay" fill size={13} />
        <Arrow x1={255} y1={46} x2={310} y2={30} /><Arrow x1={255} y1={70} x2={310} y2={86} />
        <Label x={282} y={62} size={11}>W_up</Label>
        <Box x={315} y={10} w={110} h={36} label="K (128 heads)" tone="blue" fill size={12} />
        <Box x={315} y={72} w={110} h={36} label="V (128 heads)" tone="plum" fill size={12} />
        <Arrow x1={425} y1={28} x2={470} y2={58} /><Arrow x1={425} y1={90} x2={470} y2={62} />
        <Box x={475} y={36} w={90} h={44} label="attention" tone="ochre" fill size={12} />
        <Label x={600} y={52} size={11}>+ small</Label><Label x={600} y={66} size={11}>RoPE key</Label>
      </Svg>
      <div className="mt-2 space-y-1.5">
        {bars.map((b) => (
          <div key={b.n} className="flex items-center gap-2 text-xs text-soft">
            <span className="w-32 shrink-0">{b.n}</span>
            <div className="h-4 rounded" style={{ width: `${Math.max(1.5, (b.v / 32768) * 100) * 0.62}%`, background: b.tone }} />
            <span className="font-mono text-ink">{b.v.toLocaleString()}</span>
          </div>
        ))}
        <div className="text-xs text-muted">Cached values per token per layer (K and V together). MHA/GQA: 2 × heads × 128. MLA: 512 latent + 64 positional.</div>
      </div>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Long contexts hurt twice: compute and score memory grow with <Tex>{"n^2"}</Tex> (prefill), and the KV cache grows with <Tex>{"n"}</Tex> (decode).
        FlashAttention fixes the first problem&apos;s memory but not its FLOPs. Four families of ideas attack the rest.
      </p>

      <h2>1. Restrict who attends to whom</h2>
      <p>
        If most useful information is local, mask out the rest. A <strong>sliding window</strong> gives each token a fixed number of predecessors (Mistral 7B used 4096; Gemma and others
        interleave windowed layers with a few global ones). Cost per token and cache size become constant in <Tex>{"n"}</Tex>. <strong>Sparse</strong> patterns (strided, block-sparse, learned top-k selection)
        generalise this by letting some tokens reach far back.
      </p>
      <Figure caption="Tune the window and sink count; the highlighted cells are the only scores that are computed or cached.">
        <MaskDemo />
      </Figure>

      <h2>2. Stretch positional encoding (RoPE scaling)</h2>
      <p>
        RoPE encodes position by rotating each pair of query/key dimensions by angle <Tex>{"p\\cdot\\theta_i"}</Tex>, with <Tex>{"\\theta_i=\\text{base}^{-2i/d}"}</Tex>. A model trained to length
        <Tex>{"L"}</Tex> has never seen angles beyond <Tex>{"L\\theta_i"}</Tex>, so it degrades beyond that. Remedies squeeze the new range back into what the model knows:
      </p>
      <DataTable head={["Method", "Idea"]} rows={[
        ["Position interpolation", <>Divide positions by <Tex key="a">{"s=L'/L"}</Tex>, so position <Tex key="b">{"L'"}</Tex> looks like <Tex key="c">{"L"}</Tex>. Simple; needs a short fine-tune; blurs nearby tokens.</>],
        ["NTK-aware / base scaling", "Raise the base so low-frequency pairs stretch while high-frequency (local-detail) pairs stay almost unchanged."],
        ["YaRN", "Interpolate per frequency band (stretch slow ones, leave fast ones), plus a temperature on attention logits. Works with little fine-tuning."],
      ]} />
      <p>
        These extend <em>what the model can read</em>; they do not shrink the cache or compute. A 1M-token context still needs the cache for 1M tokens.
      </p>

      <h2>3. Compress the cache: MLA</h2>
      <p>
        <strong>Multi-head latent attention</strong> (DeepSeek-V2/V3) caches a low-rank <em>latent</em> per token instead of full keys and values, and reconstructs per-head K and V from it when needed
        (the up-projections can be folded into the query and output matrices, so they cost little extra at decode). The result is a smaller cache than even GQA-8, while keeping many distinct heads.
      </p>
      <Figure caption="Shapes follow the published DeepSeek-V3 configuration (128 heads of dim 128, 512-dim latent, 64-dim rotary key); counts are rounded.">
        <MlaDiagram />
      </Figure>

      <h2>4. Cheaper cache management</h2>
      <p>
        Orthogonal tricks: quantise the cache to 8 or 4 bits, evict or merge low-attention tokens, or page the cache in fixed blocks so memory isn&apos;t wasted on fragmentation (a later lesson).
      </p>

      <Callout>
        Pick by bottleneck. Weights of an unmodified model, long prompts: FlashAttention + RoPE scaling. Decode memory-bound by KV reads: GQA/MLA, cache quantisation, windowed layers.
        Most recent models combine several.
      </Callout>
      <Callout kind="warn">
        Windowed and sparse attention trade exactness for speed; tasks that need a fact from far back (needle-in-haystack) can fail unless some layers keep global access.
      </Callout>
    </>
  );
}
