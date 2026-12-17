"use client";
import { motion } from "motion/react";
import { useState } from "react";
import { Callout, Figure, Stepper, Svg, Box, Arrow, Label, Slider, Tex, palette, fmt } from "@/components/kit";

function BlockDiagram() {
  const steps = [
    { title: "The residual stream", text: <>Each token carries a vector <Tex>{"x"}</Tex> of width <Tex>{"d_{model}"}</Tex> through the whole network. Layers don&apos;t replace it; they <em>add</em> to it.</> },
    { title: "Normalise", text: <>RMSNorm rescales the vector to a stable magnitude: <Tex>{"x/\\sqrt{\\operatorname{mean}(x^2)+\\epsilon}\\cdot g"}</Tex>, with learned gain <Tex>{"g"}</Tex>. This keeps activations from drifting across dozens of layers.</> },
    { title: "Attention", text: "Tokens exchange information (previous chapter). The normalised vector is the input; the residual stream itself is untouched." },
    { title: "Add back", text: <>The attention output is added to the stream: <Tex>{"x \\leftarrow x + \\text{Attn}(\\text{Norm}(x))"}</Tex>. The skip path lets gradients and information flow straight through, which makes deep stacks trainable.</> },
    { title: "Normalise again", text: "A second norm before the feed-forward network." },
    { title: "MLP", text: "Per-token feed-forward network. It never looks at other tokens; it transforms each vector alone, and holds most of the parameters." },
    { title: "Add back", text: <>Second residual add: <Tex>{"x \\leftarrow x + \\text{MLP}(\\text{Norm}(x))"}</Tex>. Repeat this whole block <Tex>{"L"}</Tex> times (32 to 126 in common models).</> },
  ];
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={660} h={190} label="Pre-norm transformer block with two residual adds">
        <path d="M 20 120 L 20 40 L 640 40" fill="none" stroke={palette.ink} strokeWidth={2} opacity={s === 0 ? 1 : 0.35} />
        <Label x={330} y={30} size={12}>residual stream (skip path)</Label>
        <path d="M 270 40 L 270 100" stroke={palette.ink} strokeWidth={1.8} fill="none" opacity={s === 3 ? 1 : 0.3} markerEnd="url(#arrow)" />
        <path d="M 530 40 L 530 100" stroke={palette.ink} strokeWidth={1.8} fill="none" opacity={s === 6 ? 1 : 0.3} markerEnd="url(#arrow)" />
        <Arrow x1={20} y1={120} x2={55} y2={120} />
        <Box x={60} y={100} w={75} h={40} label="RMSNorm" tone="sage" fill active={s === 1} size={12} />
        <Arrow x1={135} y1={120} x2={160} y2={120} active={s >= 1 && s <= 3} />
        <Box x={165} y={100} w={85} h={40} label="Attention" tone="clay" fill active={s === 2} size={12} />
        <Arrow x1={250} y1={120} x2={258} y2={120} active={s >= 2 && s <= 3} />
        <motion.circle cx={270} cy={120} r={12} fill={palette.card} stroke={palette.ink} strokeWidth={1.5} animate={{ opacity: s === 3 ? 1 : 0.35 }} />
        <Label x={270} y={125} size={16} tone="ink">+</Label>
        <Arrow x1={282} y1={120} x2={315} y2={120} active={s >= 4} />
        <Box x={320} y={100} w={75} h={40} label="RMSNorm" tone="sage" fill active={s === 4} size={12} />
        <Arrow x1={395} y1={120} x2={420} y2={120} active={s >= 4 && s <= 6} />
        <Box x={425} y={100} w={85} h={40} label="MLP" tone="blue" fill active={s === 5} size={12} />
        <Arrow x1={510} y1={120} x2={518} y2={120} active={s >= 5} />
        <motion.circle cx={530} cy={120} r={12} fill={palette.card} stroke={palette.ink} strokeWidth={1.5} animate={{ opacity: s === 6 ? 1 : 0.35 }} />
        <Label x={530} y={125} size={16} tone="ink">+</Label>
        <Arrow x1={542} y1={120} x2={590} y2={120} active={s === 6} />
        <Label x={620} y={124} size={12}>next layer</Label>
        <Label x={330} y={175} size={12}>One transformer layer (pre-norm). Stack L of them.</Label>
      </Svg>
    )} />
  );
}

function SwiGluMini() {
  return (
    <Svg w={560} h={150} label="SwiGLU MLP: gate and up projections, elementwise product, down projection">
      <Label x={20} y={80} anchor="start" size={13} tone="ink" bold>x</Label>
      <Label x={20} y={96} anchor="start" size={11}>d</Label>
      <Arrow x1={40} y1={78} x2={110} y2={42} /><Arrow x1={40} y1={78} x2={110} y2={112} />
      <Box x={115} y={22} w={110} h={40} label="W_gate" sub="d → d_ff, then SiLU" tone="clay" fill size={12} />
      <Box x={115} y={92} w={110} h={40} label="W_up" sub="d → d_ff" tone="blue" fill size={12} />
      <Arrow x1={225} y1={42} x2={285} y2={70} /><Arrow x1={225} y1={112} x2={285} y2={84} />
      <circle cx={298} cy={77} r={13} fill={palette.card} stroke={palette.ink} strokeWidth={1.5} />
      <Label x={298} y={82} size={15} tone="ink">×</Label>
      <Arrow x1={311} y1={77} x2={360} y2={77} />
      <Box x={365} y={57} w={110} h={40} label="W_down" sub="d_ff → d" tone="plum" fill size={12} />
      <Arrow x1={475} y1={77} x2={520} y2={77} />
      <Label x={540} y={82} size={13} tone="ink" bold>out</Label>
    </Svg>
  );
}

function ShareCalc() {
  const [ctx, setCtx] = useState(4096);
  // Llama-3-8B layer: d=4096, 32 q heads, 8 kv heads x128, d_ff=14336
  const d = 4096, dff = 14336;
  const attnP = 2 * d * d + 2 * d * 1024;
  const mlpP = 3 * d * dff;
  const f = [
    { n: "MLP matmuls", v: 2 * mlpP, c: palette.blue },
    { n: "Attention projections", v: 2 * attnP, c: palette.clay },
    { n: "Attention scores (QKᵀ, AV)", v: 4 * d * ctx, c: palette.ochre },
  ];
  const tot = f.reduce((a, b) => a + b.v, 0);
  const pTot = attnP + mlpP;
  return (
    <div>
      <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Parameters per layer: {fmt(pTot)}</div>
      <div className="flex h-8 overflow-hidden rounded-lg text-xs text-ink">
        <div style={{ width: `${(100 * mlpP) / pTot}%`, background: palette.blue }} className="flex items-center justify-center bg-opacity-50"><span className="rounded bg-card/70 px-1">MLP {((100 * mlpP) / pTot).toFixed(0)}%</span></div>
        <div style={{ width: `${(100 * attnP) / pTot}%`, background: palette.clay }} className="flex items-center justify-center"><span className="rounded bg-card/70 px-1">Attn {((100 * attnP) / pTot).toFixed(0)}%</span></div>
      </div>
      <div className="mb-2 mt-6 text-xs font-semibold uppercase tracking-wider text-muted">FLOPs per token per layer: {fmt(tot)}</div>
      <div className="flex h-8 overflow-hidden rounded-lg text-xs text-ink">
        {f.map((x) => (
          <div key={x.n} style={{ width: `${(100 * x.v) / tot}%`, background: x.c }} className="flex items-center justify-center overflow-hidden whitespace-nowrap">
            <span className="rounded bg-card/70 px-1">{((100 * x.v) / tot).toFixed(0)}%</span>
          </div>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 text-xs text-muted">{f.map((x) => <span key={x.n}><span className="mr-1 inline-block h-2 w-2 rounded-sm" style={{ background: x.c }} />{x.n}</span>)}</div>
      <div className="mt-4"><Slider label="Context length" value={ctx} min={128} max={131072} step={128} onChange={setCtx} format={(v) => `${v} tok`} /></div>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Attention is half of a transformer layer. The other half is a per-token <strong>MLP</strong>, glued in by normalisation and
        <strong> residual connections</strong>. Together they form one block, repeated dozens of times.
      </p>

      <h2>The block, step by step</h2>
      <Figure caption="A modern pre-norm block. The vertical arrows show where each sub-layer's output is added back into the residual stream.">
        <BlockDiagram />
      </Figure>
      <p>
        Two ideas to hold on to. First, <strong>residuals</strong>: the layer computes a <em>correction</em> and adds it, so the stream
        <Tex>{"x"}</Tex> becomes a shared workspace that every layer reads from and writes to. Second, <strong>normalisation placed before</strong> each
        sub-layer (pre-norm) keeps training stable; RMSNorm is the cheap variant used by Llama-family models (no mean subtraction, no bias).
      </p>

      <h2>The MLP: where most parameters live</h2>
      <p>
        After attention has mixed information between tokens, the MLP processes each token on its own: expand to a wider hidden size <Tex>{"d_{ff}"}</Tex> (about
        <Tex>{"3.5\\times d_{model}"}</Tex> in Llama-style models), apply a nonlinearity, project back. Modern models use a gated form, <strong>SwiGLU</strong>:
      </p>
      <Tex block>{"\\text{MLP}(x)=W_{down}\\big(\\operatorname{SiLU}(W_{gate}\\,x)\\odot W_{up}\\,x\\big)"}</Tex>
      <Figure caption="Three matrices instead of two. The gate decides, per hidden channel, how much of the up-projection passes through.">
        <SwiGluMini />
      </Figure>
      <p>
        That is three <Tex>{"d\\times d_{ff}"}</Tex> matrices. Compare with attention&apos;s four projections (<Tex>{"W_Q,W_K,W_V,W_O"}</Tex>), two of which shrink under grouped-query attention.
        Example below: one Llama 3 8B layer (<Tex>{"d=4096,\\ d_{ff}=14336"}</Tex>, 8 KV heads).
      </p>
      <Figure caption="Roughly 80% of a layer's parameters, and most of its FLOPs at short context, are in the MLP. Drag the context length to see attention scores take over.">
        <ShareCalc />
      </Figure>

      <Callout>
        Parameters (and thus weight bytes read at decode time) concentrate in the MLP. FLOPs per token are about 2 × parameters, plus an
        attention term that grows linearly with context. Mixture-of-experts models replace the MLP with many smaller MLPs and activate only a few per token.
      </Callout>
      <p>Next: turn these shapes into exact parameter and FLOP counts for real models.</p>
    </>
  );
}
