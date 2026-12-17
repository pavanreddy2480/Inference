"use client";
import { useState } from "react";
import { Callout, Figure, Tabs, Slider, Tex, DataTable, palette, fmt } from "@/components/kit";

type Cfg = { name: string; d: number; L: number; dff: number; hq: number; hkv: number; dh: number; V: number; experts: number; topk: number };
const models: Cfg[] = [
  { name: "Llama-2-7B-like", d: 4096, L: 32, dff: 11008, hq: 32, hkv: 32, dh: 128, V: 32000, experts: 1, topk: 1 },
  { name: "Llama-3-70B-like", d: 8192, L: 80, dff: 28672, hq: 64, hkv: 8, dh: 128, V: 128256, experts: 1, topk: 1 },
  { name: "Mixtral-8x7B-like (MoE)", d: 4096, L: 32, dff: 14336, hq: 32, hkv: 8, dh: 128, V: 32000, experts: 8, topk: 2 },
];

function count(m: Cfg) {
  const attn = m.L * (m.d * m.hq * m.dh * 2 + m.d * m.hkv * m.dh * 2);
  const mlpOne = m.L * 3 * m.d * m.dff;
  const mlp = mlpOne * m.experts;
  const emb = 2 * m.V * m.d; // untied input + output
  const total = attn + mlp + emb;
  const active = attn + mlpOne * m.topk + emb / 2; // input embedding is a lookup, not a matmul
  return { attn, mlp, emb, total, active, mlpOne };
}

function Calc({ m }: { m: Cfg }) {
  const [ctx, setCtx] = useState(4096);
  const c = count(m);
  const matFlops = 2 * (c.active);
  const attFlops = 4 * m.L * m.hq * m.dh * ctx;
  const parts = [
    { n: "MLP / experts", v: c.mlp, col: palette.blue },
    { n: "Attention", v: c.attn, col: palette.clay },
    { n: "Embeddings + head", v: c.emb, col: palette.plum },
  ];
  const moe = m.experts > 1;
  return (
    <div>
      <div className="mb-3 text-xs text-muted">d_model {m.d} · {m.L} layers · d_ff {m.dff} · {m.hq} query / {m.hkv} KV heads · vocab {fmt(m.V)}{moe ? ` · ${m.experts} experts, top-${m.topk}` : ""}</div>
      <div className="flex h-9 overflow-hidden rounded-lg text-xs text-ink">
        {parts.map((p) => (
          <div key={p.n} style={{ width: `${(100 * p.v) / c.total}%`, background: p.col }} className="flex items-center justify-center overflow-hidden">
            <span className="rounded bg-card/70 px-1">{((100 * p.v) / c.total).toFixed(0)}%</span>
          </div>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 text-xs text-muted">{parts.map((p) => <span key={p.n}><span className="mr-1 inline-block h-2 w-2 rounded-sm" style={{ background: p.col }} />{p.n} {fmt(p.v)}</span>)}</div>
      <div className="mt-4"><Slider label="Context length" value={ctx} min={256} max={131072} step={256} onChange={setCtx} format={(v) => `${v} tok`} /></div>
      <div className="mt-3 grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
        <Stat k="Total params" v={fmt(c.total)} />
        <Stat k="Active / token" v={fmt(c.active)} />
        <Stat k="FP16 weights" v={fmt(c.total * 2, "B")} />
        <Stat k="FLOPs / token" v={fmt(matFlops + attFlops)} />
      </div>
      <p className="mt-3 text-sm text-soft">
        FLOPs/token = <span className="font-mono">{fmt(matFlops)}</span> (weight matmuls) + <span className="font-mono">{fmt(attFlops)}</span> (attention over {ctx} tokens).
        {moe && <> All {fmt(c.total * 2, "B")} of weights must be resident, but a single token only computes with about {fmt(c.active * 2, "B")} of them.</>}
      </p>
    </div>
  );
}
const Stat = ({ k, v }: { k: string; v: string }) => <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">{k}</div><div className="font-mono text-sm">{v}</div></div>;

export default function Chapter() {
  return (
    <>
      <p>
        You can predict a model&apos;s size, memory footprint and per-token compute from a handful of numbers in its config. This is the
        arithmetic every later chapter on batching, quantisation and parallelism builds on.
      </p>

      <h2>Counting parameters</h2>
      <p>With <Tex>{"d"}</Tex> = hidden size, <Tex>{"L"}</Tex> = layers, <Tex>{"V"}</Tex> = vocabulary, per layer (ignoring tiny norm vectors):</p>
      <DataTable head={["Part", "Parameters", "Notes"]} rows={[
        ["Attention", <Tex key="a">{"d\\,(h_q d_h)\\cdot 2 + d\\,(h_{kv} d_h)\\cdot 2"}</Tex>, "W_Q and W_O are full size; W_K, W_V shrink with fewer KV heads"],
        ["MLP (SwiGLU)", <Tex key="m">{"3\\,d\\,d_{ff}"}</Tex>, "gate, up, down"],
        ["Embeddings", <Tex key="e">{"V\\,d"}</Tex>, "once for input, once for output head if untied"],
      ]} />
      <Tex block>{"N \\approx L\\left(\\text{attn} + 3\\,d\\,d_{ff}\\right) + 2Vd"}</Tex>

      <h2>FLOPs and bytes per token</h2>
      <p>
        Each weight takes part in one multiply and one add per token, so the matmuls cost about <Tex>{"2N_{active}"}</Tex> FLOPs. Attention adds a term for scoring and
        mixing over the context: <Tex>{"4\\,L\\,h_q d_h\\,n_{ctx}"}</Tex>. In FP16 each parameter is 2 bytes, so a 70B model needs about 140 GB just for weights, and decoding one token at batch size 1 must stream
        essentially all active weights from memory once.
      </p>

      <Figure caption="Pick a model; counts are computed from the configs shown (approximate: router and norm weights omitted). Public figures: ~6.7B, ~70.6B, ~46.7B total with ~12.9B active.">
        <Tabs tabs={models.map((m) => ({ label: m.name.replace("-like", ""), content: <Calc m={m} /> }))} />
      </Figure>

      <Callout>
        A dense model uses all its parameters for every token. A mixture-of-experts model has far more <em>total</em> parameters (memory to hold) than <em>active</em> ones
        (compute and, at small batch, bytes read). At large batch, different tokens route to different experts, so most experts&apos; weights get read anyway.
      </Callout>

      <Callout kind="warn">
        The 2N rule is for a forward pass. Training costs roughly 3× that (backward pass), and real kernels rarely reach peak FLOPs. Treat these numbers as lower bounds for latency.
      </Callout>
      <p>With these budgets in hand, the next lesson shows how generation actually proceeds, token by token.</p>
    </>
  );
}
