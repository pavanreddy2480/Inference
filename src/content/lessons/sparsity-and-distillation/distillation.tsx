"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Slider, Svg, Label, Tex, DataTable, Box, Arrow, palette } from "@/components/kit";

const CLASSES = ["cat", "lynx", "dog", "truck", "banana"];
const LOGITS = [9, 7, 5.5, 1, 0];

function softmax(z: number[], T: number) {
  const e = z.map((v) => Math.exp((v - Math.max(...z)) / T));
  const s = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / s);
}

function TempDemo() {
  const [T, setT] = useState(1);
  const p = softmax(LOGITS, T);
  return (
    <div>
      <Svg w={640} h={230} label="Teacher output probabilities for a cat photo at the chosen temperature">
        {p.map((v, i) => (
          <g key={i}>
            <motion.rect x={70 + i * 114} width={70} rx={5} fill={palette.clay} fillOpacity={0.65}
              animate={{ y: 180 - v * 150, height: Math.max(1, v * 150) }} />
            <Label x={105 + i * 114} y={200} size={13} tone="ink" bold>{CLASSES[i]}</Label>
            <motion.text x={105 + i * 114} textAnchor="middle" fontSize={12} fill={palette.muted} animate={{ y: 174 - v * 150 }}>{(v * 100).toFixed(v < 0.01 ? 2 : 1)}%</motion.text>
          </g>
        ))}
        <line x1={50} x2={620} y1={181} y2={181} stroke={palette.line} />
      </Svg>
      <div className="mt-2"><Slider label="Temperature T" value={T} min={1} max={10} step={0.5} onChange={setT} format={(v) => v.toFixed(1)} /></div>
      <p className="mt-2 text-center text-sm text-muted">At T=1 the teacher is nearly one-hot. Raise T and the &quot;lynx is much more like a cat than a truck&quot; information becomes visible.</p>
    </div>
  );
}

function Flow() {
  return (
    <Svg w={640} h={190} label="Distillation: the same input goes to teacher and student; the student matches the teacher's soft outputs and the true label">
      <Label x={60} y={95} size={13} tone="ink" bold>input</Label>
      <Arrow x1={92} y1={92} x2={150} y2={55} />
      <Arrow x1={92} y1={98} x2={150} y2={135} />
      <Box x={150} y={30} w={130} h={50} label="Teacher" sub="large, frozen" tone="blue" fill />
      <Box x={150} y={110} w={130} h={50} label="Student" sub="small, trained" tone="clay" fill />
      <Arrow x1={280} y1={55} x2={350} y2={55} />
      <Arrow x1={280} y1={135} x2={350} y2={135} />
      <Box x={350} y={30} w={130} h={50} label="Soft targets" sub="softmax(z / T)" tone="blue" />
      <Box x={350} y={110} w={130} h={50} label="Student probs" sub="softmax(z / T)" tone="clay" />
      <Arrow x1={480} y1={55} x2={540} y2={85} />
      <Arrow x1={480} y1={135} x2={540} y2={105} />
      <Box x={540} y={70} w={90} h={50} label="KL loss" tone="plum" fill />
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Quantization and pruning shrink a model's weights. <strong>Knowledge distillation</strong> takes a different route: train a small
        <em> student</em> model to imitate a large <em>teacher</em>. The student keeps its small architecture, so it is faster in every way, with no special hardware or kernels required.
      </p>

      <h2>Why imitate outputs instead of learning from labels?</h2>
      <p>
        A hard label (&quot;this is a cat&quot;) says one thing. The teacher's full output distribution says much more: this is a cat, a bit like a lynx, a little like a dog, and nothing like a truck.
        Those relative probabilities are sometimes called <strong>dark knowledge</strong>, and they give the student a richer signal per example.
        But a confident teacher's probabilities for the wrong answers are tiny, so we soften them with a <strong>temperature</strong> <Tex>{"T"}</Tex>:
      </p>
      <Tex block>{"p_i = \\frac{\\exp(z_i / T)}{\\sum_j \\exp(z_j / T)}"}</Tex>
      <Figure caption="Same logits, different temperature. T = 1 is the normal softmax.">
        <TempDemo />
      </Figure>

      <h2>The training loss</h2>
      <Figure caption="Both models see the same input. Only the student is updated.">
        <Flow />
      </Figure>
      <Tex block>{"\\mathcal{L} = \\alpha\\, T^2\\, \\mathrm{KL}\\!\\left(p^{\\text{teacher}}_T \\,\\Vert\\, p^{\\text{student}}_T\\right) + (1-\\alpha)\\, \\mathrm{CE}\\!\\left(y,\\, p^{\\text{student}}_1\\right)"}</Tex>
      <p>
        The KL term pulls the student toward the teacher's softened distribution; the cross-entropy term keeps it anchored to the true labels. The factor <Tex>{"T^2"}</Tex> compensates for the
        gradients shrinking as temperature rises. For language models the &quot;classes&quot; are the whole vocabulary, and the loss is applied at every token position.
      </p>

      <h2>Distillation for LLMs</h2>
      <DataTable
        head={["Approach", "What the student sees", "Trade-off"]}
        rows={[
          ["Logit / token-level", "Teacher's full next-token distribution at every position", "Richest signal; needs teacher logits (shared vocabulary) and a teacher forward pass during training"],
          ["Sequence-level (synthetic data)", "Text generated by the teacher, used as ordinary training data", "Works across different tokenizers and via an API; signal is only the sampled tokens"],
          ["Reasoning traces", "Teacher's chain-of-thought answers", "Transfers behaviours like step-by-step reasoning; used for smaller reasoning models"],
        ]}
      />
      <p>
        This is how many small models are made in practice: for example, compact Gemma and Llama 3.2 models were trained with help from larger teachers (Llama 3.2 1B and 3B combined pruning of Llama 3.1 8B with distillation from larger Llama models),
        and many open &quot;distilled&quot; reasoning models are smaller models fine-tuned on a large model's outputs.
      </p>
      <Callout>
        Distillation changes the model <em>architecture</em> cost, while quantization changes the number format. They compose: distill to a small model, then quantize it.
      </Callout>
      <Callout kind="warn">
        A student is bounded by its capacity: it cannot hold everything the teacher knows, and it usually matches the teacher best on the distribution it was distilled on.
        Check the teacher's licence terms too; some forbid training other models on its outputs.
      </Callout>
      <p>Next: instead of shrinking a hand-designed network, search for the best architecture for a target chip.</p>
    </>
  );
}
