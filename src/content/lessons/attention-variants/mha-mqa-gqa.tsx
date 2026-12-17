"use client";
import { useState } from "react";
import { Callout, Figure, Slider, Svg, Label, Tex, DataTable, palette, fmt, type Tone } from "@/components/kit";

const tones: Tone[] = ["clay", "blue", "sage", "plum", "ochre", "teal"];
const kvOptions = [32, 16, 8, 4, 2, 1];

function Sharing() {
  const [i, setI] = useState(2);
  const kv = kvOptions[i];
  const per = 32 / kv;
  const name = kv === 32 ? "MHA (every head has its own K,V)" : kv === 1 ? "MQA (one K,V shared by all heads)" : `GQA (${kv} KV heads, ${per} query heads each)`;
  // Llama-3-8B-like: 32 layers, head dim 128, FP16
  const perTok = 2 * 32 * kv * 128 * 2;
  const ctx = 8192;
  return (
    <div>
      <Slider label="KV heads" value={i} min={0} max={5} onChange={setI} format={() => String(kv)} />
      <Svg w={640} h={170} label="Query heads mapped onto shared key/value heads">
        <Label x={320} y={20} size={13} tone="ink" bold>{name}</Label>
        <Label x={8} y={52} anchor="start" size={11}>Query heads (32)</Label>
        {Array.from({ length: 32 }).map((_, h) => (
          <rect key={h} x={8 + h * 19.5} y={60} width={16} height={26} rx={4} fill={palette[tones[Math.floor(h / per) % tones.length]]} fillOpacity={0.5} stroke={palette.line} />
        ))}
        {Array.from({ length: kv }).map((_, g) => {
          const x0 = 8 + g * per * 19.5;
          const w = per * 19.5 - 3.5;
          return (
            <g key={g}>
              <path d={`M ${x0 + w / 2} 86 L ${x0 + w / 2} 108`} stroke={palette.muted} strokeWidth={1.2} />
              <rect x={x0} y={108} width={w} height={24} rx={4} fill={palette[tones[g % tones.length]]} fillOpacity={0.3} stroke={palette[tones[g % tones.length]]} strokeWidth={1.5} />
              {w > 28 && <text x={x0 + w / 2} y={124} textAnchor="middle" fontSize={11} fill={palette.ink}>KV</text>}
            </g>
          );
        })}
        <Label x={8} y={152} anchor="start" size={11}>Cached K,V heads ({kv})</Label>
      </Svg>
      <div className="mt-3 grid grid-cols-3 gap-3 text-center">
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">KV cache / token</div><div className="font-mono text-sm">{(perTok / 1024).toFixed(0)} KiB</div></div>
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">{ctx} tokens, 1 request</div><div className="font-mono text-sm">{fmt(perTok * ctx, "B")}</div></div>
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">vs MHA</div><div className="font-mono text-sm">{kv === 32 ? "1×" : `${(32 / kv).toFixed(0)}× smaller`}</div></div>
      </div>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        In decoding, the KV cache must be read from memory at every step, so its size sets how fast and how many requests you can serve.
        The cheapest way to shrink it is to let several attention heads share the same keys and values.
      </p>

      <h2>Three points on one dial</h2>
      <ul>
        <li><strong>MHA</strong> (multi-head attention): <Tex>{"h"}</Tex> query heads and <Tex>{"h"}</Tex> KV heads. The original design.</li>
        <li><strong>MQA</strong> (multi-query): <em>one</em> KV head shared by all query heads. Smallest cache, but some quality loss.</li>
        <li><strong>GQA</strong> (grouped-query): <Tex>{"g"}</Tex> KV heads, each serving <Tex>{"h/g"}</Tex> query heads. A middle ground; this is the default today.</li>
      </ul>
      <p>
        Queries stay per-head, so the model keeps diverse &quot;questions&quot;; only the thing being searched is shared. The layer&apos;s <Tex>{"W_K"}</Tex> and <Tex>{"W_V"}</Tex>
        shrink too, which saves a few parameters. The cache per token becomes:
      </p>
      <Tex block>{"2\\times L\\times n_{kv}\\times d_{head}\\times \\text{bytes}"}</Tex>

      <Figure caption="32 query heads (top) reading from fewer cached KV heads (bottom). Cost figures use a Llama-3-8B-like shape: 32 layers, head dim 128, FP16.">
        <Sharing />
      </Figure>

      <h2>Why it speeds up decoding</h2>
      <p>
        Per generated token, attention does little arithmetic but reads the whole cache. Cutting the cache 4× cuts that traffic about 4×, and also lets you
        fit 4× more tokens (more concurrent requests, or longer contexts) in the same GPU memory. Prefill, which is compute-bound, barely changes.
      </p>
      <DataTable head={["Model (approx.)", "Query heads", "KV heads", "Type"]} rows={[
        ["GPT-2 / Llama-1 7B", "32", "32", "MHA"],
        ["Llama-2 70B, Llama-3 8B/70B", "64 / 32 / 64", "8", "GQA"],
        ["Mistral 7B", "32", "8", "GQA"],
        ["PaLM, Falcon-7B", "—", "1", "MQA"],
      ]} />

      <Callout>
        GQA with 4–8 KV heads recovers most of MHA&apos;s quality while keeping most of MQA&apos;s savings. Models can also be converted: average the K/V heads in
        each group, then briefly fine-tune.
      </Callout>
      <Callout kind="warn">
        When tensor-parallelising across more GPUs than there are KV heads, each GPU still needs a copy of some KV head, so the memory savings partly erode. Plan TP degree around <Tex>{"n_{kv}"}</Tex>.
      </Callout>
      <p>Next: FlashAttention, which attacks the other cost: the <Tex>{"n\\times n"}</Tex> score matrix.</p>
    </>
  );
}
