"use client";
import { useState } from "react";
import { Callout, Figure, Slider, Svg, Label, Tex, Tabs, MatrixGrid, fmt, type Tone } from "@/components/kit";

const MODELS = {
  "8B-class": { layers: 32, kv: 8, dim: 128, weightsGB: 16 },
  "70B-class": { layers: 80, kv: 8, dim: 128, weightsGB: 140 },
} as const;
const FORMATS: [string, number][] = [["FP16", 16], ["FP8 / INT8", 8], ["INT4", 4.5], ["INT2", 2.5]];

function Calc() {
  const [m, setM] = useState<keyof typeof MODELS>("8B-class");
  const [ctx, setCtx] = useState(32768);
  const [users, setUsers] = useState(16);
  const { layers, kv, dim, weightsGB } = MODELS[m];
  const elems = 2 * layers * kv * dim;
  const rows = FORMATS.map(([name, bits]) => ({ name, bits, total: (elems * bits / 8) * ctx * users }));
  const max = rows[0].total;
  return (
    <div>
      <div className="mb-3 flex gap-2 text-sm">
        {(Object.keys(MODELS) as (keyof typeof MODELS)[]).map((k) => (
          <button key={k} onClick={() => setM(k)} className={`rounded-full border px-3 py-1 ${m === k ? "border-clay text-ink" : "border-line2 text-soft"}`}>{k}</button>
        ))}
        <span className="ml-auto self-center text-xs text-muted">FP16 weights ≈ {weightsGB} GB</span>
      </div>
      <div className="space-y-2">
        <Slider label="Context length" value={ctx} min={2048} max={131072} step={2048} onChange={setCtx} format={(v) => `${v / 1024}K tok`} />
        <Slider label="Concurrent requests" value={users} min={1} max={128} onChange={setUsers} />
      </div>
      <div className="mt-4 space-y-2">
        {rows.map((r) => (
          <div key={r.name} className="flex items-center gap-3 text-sm">
            <span className="w-24 shrink-0 text-soft">{r.name}</span>
            <div className="h-5 flex-1 overflow-hidden rounded bg-sunken">
              <div className="h-full rounded bg-clay/60 transition-all" style={{ width: `${(r.total / max) * 100}%` }} />
            </div>
            <span className="w-20 text-right font-mono text-xs">{fmt(r.total, "B")}</span>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">INT rows include about 0.5 bit/value for group scales and zero-points (assumes 64-value groups).</p>
    </div>
  );
}

const OUT = [2, 5];
function Groups() {
  const mk = (grp: (r: number, c: number) => boolean, caption: string) => (r: number, c: number): Tone | undefined =>
    grp(r, c) ? "blue" : OUT.includes(c) ? "clay" : undefined;
  const panel = (hl: (r: number, c: number) => Tone | undefined, text: string) => (
    <div>
      <Svg w={400} h={240} label={text}>
        <MatrixGrid x={90} y={30} rows={8} cols={8} cell={26} hl={hl} label="Keys: tokens (rows) × channels (columns)" />
        <Label x={200} y={250 - 14} size={11}>Red columns hold large-magnitude channels</Label>
      </Svg>
    </div>
  );
  return (
    <Tabs tabs={[
      { label: "Per-token groups", content: (
        <div>{panel(mk((r) => r === 3, ""), "A group is one token's row")}
          <p className="text-sm text-soft">Blue = one scale. The row contains an outlier channel (≈ 20) beside ordinary values (≈ 1). At 4-bit, step ≈ 20/7 ≈ 2.9, so the ordinary values round to 0 or ±3.</p></div>) },
      { label: "Per-channel groups", content: (
        <div>{panel(mk((_, c) => c === 0, ""), "A group is one channel's column")}
          <p className="text-sm text-soft">Blue = one scale. Each channel is scaled on its own, so the outlier channel gets a large step and the others get fine ones (≈ 1/7 ≈ 0.14).</p></div>) },
    ]} />
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Weight quantization shrinks the fixed cost of a model. But at long contexts and high concurrency, the <strong>KV cache</strong> becomes the larger
        tenant of GPU memory, and every decode step must read all of it. Quantizing it saves capacity (more users, longer prompts) and bandwidth (faster steps).
      </p>

      <h2>How much can it save?</h2>
      <p>Per token the cache holds <Tex>{"2 \\times L \\times n_{kv} \\times d_{head}"}</Tex> numbers. Cutting bits per number cuts the cache proportionally.</p>
      <Figure caption="KV cache size by storage format. Layer counts and KV heads approximate Llama-3-style 8B and 70B models.">
        <Calc />
      </Figure>

      <h2>Why it is not just "quantize like weights"</h2>
      <p>
        KV entries are <em>activations</em>, produced at runtime, so the scale cannot be calibrated offline for every value, and they have their own structure:
      </p>
      <ul>
        <li><strong>Keys</strong> have a few channels with consistently huge magnitudes across all tokens, like activation outliers.</li>
        <li><strong>Values</strong> have no such channel structure; their magnitude varies from token to token.</li>
      </ul>
      <p>
        So the grouping should follow the structure. Quantizing keys <em>per channel</em> and values <em>per token</em> (the idea behind methods such as KIVI) isolates the outliers;
        per-token grouping for keys lets an outlier channel ruin the scale of the entire row.
      </p>
      <Figure caption="The same 4-bit budget, two grouping choices. Switch tabs to compare.">
        <Groups />
      </Figure>

      <h2>Practical recipe</h2>
      <ul>
        <li><strong>FP8 KV cache</strong> is the safe default: roughly half the memory with small accuracy loss, supported in common serving engines (e.g. vLLM, TensorRT-LLM).</li>
        <li><strong>4-bit and below</strong> needs fine-grained groups, and often keeps the most recent tokens (and the first few &quot;sink&quot; tokens) in full precision because they receive the most attention.</li>
        <li>New tokens are quantized as they are appended, so the quantize step runs on every decode step. Fused kernels dequantize inside attention to avoid extra memory traffic.</li>
      </ul>
      <Callout kind="warn">
        Errors do not stay local. Every later token attends to the quantized keys, and long-context tasks (retrieval, multi-step reasoning) are more sensitive than short chat.
        Evaluate on your own long-context workload before shipping 4-bit KV.
      </Callout>
    </>
  );
}
