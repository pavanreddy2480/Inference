"use client";
import { useMemo, useState } from "react";
import {
  Callout, Figure, Slider, Stats, Choice, Tex, DataTable, Analogy, Picture, Recap, Quiz, Term, ImageSlot,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * Toy design-space model (illustrative constants, not a real chip):
 * one Llama 3 8B MLP up-projection, K = 4096, N = 14336, BF16, clock 1 GHz.
 * Knobs: P×P MAC array, on-chip SRAM S (MiB), DRAM bandwidth BW (TB/s).
 *  - tiles: three square T×T BF16 tiles must fit in S
 *  - traffic: tiled-GEMM formula from "Loop nests and tiling"
 *  - utilisation: the array needs at least P tokens to fill its rows
 *  - dynamic energy: MAC cost grows with array size (longer wires), SRAM cost per byte grows as sqrt(S), DRAM 30 pJ/byte
 *  - static power: 0.2 W fixed + 0.05 mW per MAC + 0.1 W per MiB + 1.5·BW^1.5 W for the memory interface
 * ------------------------------------------------------------------------- */
type Pt = { P: number; S: number; BW: number; t: number; e: number; mem: boolean };

function evaluate(P: number, S: number, BW: number, M: number): Pt {
  const K = 4096, N = 14336;
  const macs = M * K * N;
  const T = Math.floor(Math.sqrt((S * 1048576) / 6));
  const Tm = Math.min(T, M), Tn = Math.min(T, N);
  const bytes = 2 * (K * N * Math.ceil(M / Tm) + M * K * Math.ceil(N / Tn) + M * N);
  const util = Math.min(1, M / P);
  const tc = macs / (P * P * util) / 1e9;
  const tm = bytes / (BW * 1e12);
  const t = Math.max(tc, tm);
  const eSram = 0.4 * Math.sqrt(S);
  const dyn = macs * (0.2 + 0.003 * P) + ((2 * macs) / P) * 2 * eSram + bytes * 30; // pJ
  const stat = (0.2 + P * P * 0.05e-3 + S * 0.1 + 1.5 * Math.pow(BW, 1.5)) * t; // J
  return { P, S, BW, t: t * 1e3, e: dyn * 1e-9 + stat * 1e3, mem: tm > tc };
}

function space(M: number) {
  const pts: Pt[] = [];
  for (const P of [16, 32, 64, 128, 256]) for (const S of [1, 4, 16, 64]) for (const BW of [0.25, 0.5, 1, 2, 4]) pts.push(evaluate(P, S, BW, M));
  const front = pts
    .filter((p) => !pts.some((q) => q !== p && q.t <= p.t && q.e <= p.e && (q.t < p.t || q.e < p.e)))
    .sort((a, b) => a.t - b.t);
  return { pts, front };
}

const ms = (v: number) => (v < 1 ? v.toFixed(3) : v.toFixed(1));

function Explorer() {
  const [phase, setPhase] = useState<"prefill" | "decode">("prefill");
  const [pos, setPos] = useState(100);
  const M = phase === "prefill" ? 2048 : 16;
  const { pts, front } = useMemo(() => space(M), [M]);
  const lo = front[0].t, hi = front[front.length - 1].t;
  const budget = lo * Math.pow(hi / lo, pos / 100);
  const ok = front.filter((p) => p.t <= budget * 1.0001);
  const pick = ok.reduce((a, b) => (b.e < a.e ? b : a), ok[0]);
  const fastest = front[0];
  return (
    <div>
      <Choice value={phase} onChange={(v) => { setPhase(v); setPos(100); }} options={[
        { value: "prefill", label: "Prefill: 2048 tokens" }, { value: "decode", label: "Decode: batch of 16 tokens" },
      ]} />
      <div className="mt-3"><Slider label="Latency budget" value={pos} min={0} max={100} onChange={setPos} format={() => `${ms(budget)} ms`} /></div>
      <Stats items={[
        ["Designs evaluated", String(pts.length)],
        ["On the Pareto front", String(front.length)],
        ["Cheapest design within budget", `${pick.P}×${pick.P} array, ${pick.S} MiB, ${pick.BW} TB/s`],
        ["Its latency / energy", `${ms(pick.t)} ms / ${pick.e.toFixed(2)} mJ`],
        ["vs the fastest design", `${(pick.t / fastest.t).toFixed(1)}× slower, ${(((fastest.e - pick.e) / fastest.e) * 100).toFixed(0)}% less energy`],
      ]} />
      <div className="mt-3">
        <DataTable
          head={["", "PE array", "SRAM", "DRAM BW", "Latency (ms)", "Energy (mJ)", "Bound by"]}
          rows={front.map((p) => [
            p === pick ? "▶" : "",
            `${p.P}×${p.P}`, `${p.S} MiB`, `${p.BW} TB/s`, ms(p.t), p.e.toFixed(2), p.mem ? "memory" : "compute",
          ])}
        />
      </div>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        You now have the two tools of the last chapters: a mapping says how a layer runs, and a cost model predicts its latency and energy in a millisecond.
        Put them in a loop, try thousands of chip designs, and you get thousands of (latency, energy) pairs. Which design should you build?
      </p>
      <p>
        There is rarely a single answer, because the two numbers pull in opposite directions: the fastest design is almost never the most frugal. This chapter teaches the tool engineers use to
        reason about that tension, the <strong>Pareto front</strong>. You will find one by hand, learn why the obvious shortcuts (a weighted score, a single figure of merit) can hide good designs,
        and then explore the design space of a real transformer layer and see that prefill and decode want very different chips. This loop of propose, evaluate and keep the good ones is called
        <strong> design-space exploration</strong>, or DSE.
      </p>

      <h2>When better on one axis means worse on another</h2>
      <p>
        Recall the trade-offs you met in the last chapter&rsquo;s calculator. A bigger PE array finishes sooner, but its longer wires cost more energy per MAC and it leaks power whether or not it is busy.
        Faster memory cuts the time of a memory-bound layer, but a wide, fast memory interface draws more power. A bigger SRAM allows bigger tiles and less DRAM traffic, but every access to it costs more.
        Each knob moves latency and energy, and not in the same direction.
      </p>
      <p>
        When you have two goals that conflict, a ranking from best to worst stops making sense. Is a design that takes 2 ms and 5 mJ better than one that takes 4 ms and 3 mJ? It depends on what you need.
        What you <em>can</em> say is that some designs are worse than others on every count, and those can be thrown away.
      </p>

      <h2>Dominance, by hand</h2>
      <p>
        Design X <strong>dominates</strong> design Y if X is at least as good as Y on every goal and strictly better on at least one. If X dominates Y, nobody should ever pick Y: X is as fast or faster and uses as little energy or less.
        The designs that no other design dominates form the <strong>Pareto front</strong> (named after the economist Vilfredo Pareto).
      </p>
      <p>Here are seven candidate designs for one layer. Lower is better for both columns. Try to find the front before reading on.</p>
      <DataTable
        head={["Design", "Latency (ms)", "Energy (mJ)", "Energy × delay", "Dominated by"]}
        rows={[
          ["A", "1.0", "11.0", "11.0", "nobody: on the front"],
          ["B", "2.0", "5.0", "10.0", "nobody: on the front"],
          ["C", "4.0", "3.0", "12.0", "nobody: on the front"],
          ["D", "3.0", "6.0", "18.0", "B (faster and cheaper)"],
          ["E", "8.0", "2.5", "20.0", "nobody: on the front"],
          ["F", "2.5", "4.6", "11.5", "nobody: on the front"],
          ["G", "6.0", "4.0", "24.0", "C (faster and cheaper)"],
        ]}
      />
      <p>
        The method: for each design, scan the others for one that beats it on both columns. D loses to B (2.0 &lt; 3.0 ms and 5.0 &lt; 6.0 mJ). G loses to C. Everyone else survives.
        So the front is A, B, F, C, E, in order of increasing latency. Notice the pattern along the front: every step to the right (slower) buys a step down (less energy). That is what a trade-off looks like.
      </p>
      <Tex block>{"\\text{front} = \\{\\,x : \\text{there is no } y \\text{ with } L(y)\\le L(x),\\ E(y)\\le E(x),\\ \\text{and one of them strict}\\,\\}"}</Tex>
      <ImageSlot
        id="pareto-seven-designs"
        title="Seven designs on a latency–energy plot"
        brief={<>Axes: latency (ms) to the right, energy (mJ) up, both starting at 0. Plot the seven points A–G from the table with their letters. Join A, B, F, C, E with a staircase or smooth line
          labelled &ldquo;Pareto front&rdquo;. Draw D and G as hollow grey dots, each with a faint shaded rectangle from the dominating point (B for D, C for G) up and to the right, showing &ldquo;everything in this box is worse&rdquo;.
          Mark the lower-left corner with &ldquo;better&rdquo; and an arrow pointing to it. The reader should notice that dominated points sit inside a box owned by a front point.</>}
      />
      <Picture>
        <p>
          Picture the front as the <strong>lower-left edge of a cloud of dots</strong>. Every dot is a design; better is down and to the left. The dots on the edge are the only ones worth arguing about.
          Everything behind the edge is a design that wastes either time or energy for nothing. The edge itself is a menu: it tells you exactly how much energy each millisecond of speed costs.
        </p>
      </Picture>

      <h2>Choosing a point: budgets, scores and the knee</h2>
      <p>
        The front narrows the choice, but someone still has to choose. There are three common ways, and they do not always agree.
      </p>
      <h3>A budget on one goal</h3>
      <p>
        Often one goal is a hard limit. An interactive service might need each layer to finish within 2.5 ms to meet its time-to-first-token target (recall <em>Scheduling, queues and SLOs</em>);
        a phone has a strict energy budget per token. Then you pick the best design that meets the limit. With a 2.5 ms budget, the candidates are A, B and F, and the cheapest is <strong>F</strong> at 4.6 mJ.
      </p>
      <h3>A single score</h3>
      <p>
        Another habit is to collapse both goals into one number. Architects often use the <strong>energy-delay product</strong> (EDP), energy times latency, because it rewards designs that are both fast and frugal.
        In the table, the lowest EDP is <strong>B</strong> (10.0). Or you might use a weighted sum, <Tex>{"w\\cdot L + (1-w)\\cdot E"}</Tex>, and choose the weight.
      </p>
      <p>
        Here is the catch. Try any weight you like in the weighted sum: you will get A, B, C or E, but <strong>never F</strong>. F lies slightly above the straight line from B to C (that line passes 4.5 mJ at 2.5 ms; F is at 4.6 mJ),
        so it sits in a dent of the front, and a straight-line score always prefers one of the corners on either side. Yet F is exactly what the 2.5 ms budget asked for. A weighted score can hide good designs that a budget would find.
        This is one reason DSE tools keep the whole front rather than a single winner.
      </p>
      <ImageSlot
        id="budget-vs-weighted-sum"
        title="Why a weighted score can never pick F"
        brief={<>Zoom on the front points B (2.0 ms, 5.0 mJ), F (2.5, 4.6) and C (4.0, 3.0). Draw the straight dashed line from B to C and mark where it crosses 2.5 ms (4.5 mJ), just below F, so F sits in a small dent above the line.
          Draw two or three parallel &ldquo;equal score&rdquo; lines of a weighted sum sliding in from the lower left: each first touches B or C, never F. Separately, draw a vertical line at 2.5 ms labelled &ldquo;latency budget&rdquo;;
          the lowest point to its left is F, circled. The reader should notice that a budget finds F while any straight-line score skips it.</>}
      />
      <h3>The knee</h3>
      <p>
        Fronts usually have a <strong>knee</strong>: a bend where, on one side, a little more latency saves a lot of energy, and on the other side, a lot more latency saves very little. Going from A to B doubles latency (1 → 2 ms) but cuts energy by more than half (11 → 5 mJ).
        Going from C to E doubles latency again (4 → 8 ms) and saves only 0.5 mJ. B to C is the region of the knee. Without a hard budget, a design near the knee is the sensible default.
      </p>
      <Analogy title="Buying a flight">
        <p>
          Flight search sites show a version of this. You can sort by price or by duration, but the useful list is the set of flights where no other flight is both cheaper and shorter.
          A flight that is more expensive <em>and</em> longer than another is never worth booking. Among the rest, you pick by your constraint (&ldquo;must land before 6 pm&rdquo;) or by the knee
          (&ldquo;the nonstop costs only a little more than the one-stop, so take it&rdquo;). The analogy maps closely; chips just have more than two goals, as you will see.
        </p>
      </Analogy>

      <h2>A real layer: one transformer projection, 100 chip designs</h2>
      <p>
        Now apply this to a transformer. The workload is the up-projection of one Llama 3 8B MLP block: a 4096 × 14336 weight matrix in BF16, about 117 MB. The design knobs are the
        PE array (16 × 16 up to 256 × 256 MACs at 1 GHz), the on-chip SRAM (1 to 64 MiB) and the DRAM bandwidth (0.25 to 4 TB/s): 5 × 4 × 5 = 100 designs. Each is evaluated with the counting
        model of the last chapter, using the best tile that fits its SRAM, plus static power for the time it runs. The constants are illustrative, not a real chip, but the structure is the real one.
      </p>
      <p>
        The same chip runs two very different phases of inference (recall <em>Prefill vs decode</em>). In prefill, the layer multiplies 2048 prompt tokens at once, so each weight read is reused 2048 times.
        In decode, a batch of 16 requests each brings one token, so each weight is used only 16 times per read.
      </p>
      <Figure caption="Start in prefill with the budget at its loosest, then drag it down to the tightest. Notice how few designs survive, and the knee: a 4× slower design saves about a quarter of the energy, but another 4× saves almost nothing. Then switch to decode and look at which knob changes along the front. All constants are illustrative.">
        <Explorer />
      </Figure>
      <p>What the model shows, and why each result follows from what you already know:</p>
      <ul>
        <li>
          <strong>Out of 100 designs, only a handful are on the front.</strong> Most combinations waste something: a big array starved by slow memory, a huge SRAM whose tiles are bigger than needed,
          fast memory feeding a layer that was compute-bound anyway. DSE is largely the job of throwing these away.
        </li>
        <li>
          <strong>Prefill wants a big array and little bandwidth.</strong> With 2048 tokens, the arithmetic intensity is high (recall <em>The roofline model</em>): every front design is compute-bound,
          and the cheapest memory on offer is enough. The knob that moves you along the front is the array size.
        </li>
        <li>
          <strong>Decode wants bandwidth.</strong> With 16 tokens, the layer must read all 117 MB of weights to do very little math, so time is set by DRAM bandwidth, and a 256 × 256 array is mostly idle (it needs 256 tokens to fill its rows).
          Moving along the decode front mostly trades bandwidth and array size together. Doubling the array without more bandwidth buys nothing. (In this toy model the fastest decode designs also hit a second wall: a 256 × 256 array filled only 16 rows deep runs at 1/16 of its peak, so it becomes the limit once bandwidth reaches 1 TB/s.)
        </li>
        <li>
          <strong>The fronts disagree.</strong> The best prefill chip and the best decode chip are different machines. That is the hardware version of the argument for <em>Disaggregated prefill and decode</em>:
          if the two phases want different chips, running them on different hardware can sit closer to both fronts.
        </li>
      </ul>
      <ImageSlot
        id="prefill-vs-decode-fronts"
        title="Prefill and decode fronts for the same 100 designs"
        brief={<>Two side-by-side log-log scatter plots (latency right, energy up), each with 100 small grey dots and its Pareto front as a dark line with highlighted points.
          Left, &ldquo;Prefill (2048 tokens)&rdquo;: front points labelled with their array size (256², 128², 64²) and all marked &ldquo;compute-bound&rdquo;; one callout at the bend: &ldquo;knee&rdquo;.
          Right, &ldquo;Decode (16 tokens)&rdquo;: front points labelled with their bandwidth (1, 0.5, 0.25 TB/s) and array size, a mix of memory-bound and compute-bound points, lying much closer together in energy. A connecting note between the plots: &ldquo;the best chip for one is not the best for the other&rdquo;.
          The reader should notice that the knob that moves you along the front differs between the two phases.</>}
      />

      <h2>More than two goals, and a whole model</h2>
      <p>
        Real DSE rarely has only two goals. Chip <strong>area</strong> sets cost per chip (a bigger die yields fewer good chips per wafer), <strong>peak power</strong> must fit the cooling and the rack,
        and memory <strong>capacity</strong> must fit the model and its KV cache. With three or four goals the front becomes a surface, but the definition of dominance is unchanged: at least as good on all, strictly better on one.
        Often the extra goals are applied as budgets (&ldquo;area under 600 mm²&rdquo;, &ldquo;power under 700 W&rdquo;) and the front is drawn for the remaining two.
      </p>
      <p>
        The workload also matters. Our example optimised one layer. A real model has many layer shapes (attention projections, MLPs, the attention itself, the output head),
        run in both phases, at many batch sizes, with a traffic mix that changes over the day. A design chosen for one layer can be poor on the rest.
        Serious studies evaluate the whole model under a realistic mix of prefill and decode, often weighting each layer by how much of the total time it represents.
      </p>
      <p>
        You can see the result in the products vendors sell. Rather than one chip, they sell a line of chips at different points of a front: for example, Google offers TPU v5e for cost-efficient
        serving alongside the larger TPU v5p, and NVIDIA sells low-power cards for inference next to its flagship data-centre GPUs. Each product is a bet on which point of the front its customers need.
      </p>

      <h2>How the search is done</h2>
      <p>
        Our 100 designs can be evaluated exhaustively in a blink. Real spaces cannot: add a dozen more knobs and the count explodes, and for each hardware design you also need the best mapping of every layer,
        itself a search over millions (recall <em>Loop nests and tiling</em>). So DSE is usually two nested searches: an outer search over hardware, and for each hardware candidate an inner <strong>mapper</strong> that finds good mappings.
      </p>
      <DataTable
        head={["Method", "Idea", "Good for"]}
        rows={[
          ["Exhaustive / grid", "Evaluate every combination", "Small spaces, like the 100 designs above"],
          ["Random sampling with pruning", "Sample candidates, discard any whose tiles do not fit", "Mapping search; a few thousand samples often find near-best mappings"],
          ["Mathematical optimisation", "Formulate tile sizes as an integer program and solve it (e.g. CoSA, ISCA 2021)", "Finding one good mapping fast, without sampling"],
          ["Evolutionary (e.g. NSGA-II)", "Mutate and recombine good designs, keep a population that spreads along the front", "Multi-objective hardware parameters"],
          ["Bayesian optimisation", "Fit a cheap surrogate of the cost model, then evaluate where it predicts promise", "Expensive evaluations, such as cycle-level simulation"],
          ["Learned models", "Train a model to predict cost from features, then search on the prediction", "Very large spaces, repeated over many workloads"],
        ]}
      />
      <p>
        <Term tip="Non-dominated Sorting Genetic Algorithm II (Deb et al., 2002). It ranks a population by how many fronts deep each design sits, and prefers designs that are spread out along the front.">NSGA-II</Term> is worth knowing by name:
        it is the classic algorithm for finding a whole front at once instead of one winner, and it appears in many hardware DSE papers. The important idea is the one this chapter started with: keep the set of non-dominated designs, not a single score.
      </p>
      <ImageSlot
        id="nested-dse-loop"
        title="Design-space exploration as two nested loops"
        brief={<>An outer loop drawn as a big circular arrow labelled &ldquo;hardware search (array, SRAM, bandwidth)&rdquo;. Inside it, a smaller circular arrow labelled &ldquo;mapper: best mapping for each layer&rdquo;,
          which calls a box &ldquo;cost model (Timeloop + Accelergy)&rdquo;. The outer loop outputs points onto a small scatter plot on the right that slowly forms a Pareto front.
          Annotate with rough counts: &ldquo;100s–1000s of chips&rdquo; outside, &ldquo;1000s of mappings per layer&rdquo; inside, &ldquo;&lt; 1 ms per evaluation&rdquo; on the cost model.
          The reader should notice that every hardware point needs its own mapping search, which is why fast cost models matter.</>}
      />

      <h2>Pitfalls</h2>
      <Callout kind="warn" title="A front is only as good as its model and its workload">
        If the cost model misses something (network congestion, control overhead, sparsity), the front moves, and points near each other may swap places. If the workload is one layer at one batch size,
        the front answers the wrong question. Before committing to a design, re-evaluate the finalists with a more detailed model and with the whole model&rsquo;s layers in both prefill and decode.
      </Callout>
      <Callout kind="idea" title="The big idea">
        There is no single &ldquo;best chip&rdquo;. There is a front of designs where each gain costs something, and a choice on it set by your budget and workload.
        Keeping the front, instead of a single score, turns an argument about what to build into a measured trade-off.
      </Callout>

      <Quiz
        q="Design P: 3 ms, 4 mJ. Design Q: 3 ms, 5 mJ. Design R: 2 ms, 6 mJ. Which are on the Pareto front?"
        choices={["Only P", "P and R", "P, Q and R", "Only R"]}
        answer={1}
        explain="Q is dominated by P: same latency, more energy. P and R do not dominate each other (R is faster, P uses less energy), so both stay on the front."
      />
      <Quiz
        q="Your inference service is decode-heavy with small batches, and profiling shows the chip is memory-bound during decode. Which upgrade most improves decode latency?"
        choices={["A bigger PE array", "A bigger on-chip SRAM", "More DRAM bandwidth", "A higher clock for the PE array"]}
        answer={2}
        explain="With 16 tokens per weight read, the layer is memory-bound: its time is the 117 MB of weights divided by bandwidth. A bigger array or a faster clock only makes the array wait longer. More SRAM helps only if it holds the weights, which 117 MB per layer would not."
      />

      <Recap items={[
        <>Latency and energy usually conflict, so instead of one best design there is a set of good ones.</>,
        <>A design dominates another if it is at least as good on every goal and better on one; the designs nobody dominates form the Pareto front.</>,
        <>Pick from the front with a budget, a score such as energy-delay product, or the knee; a weighted score can miss front points that sit in a dent.</>,
        <>For a transformer layer, prefill fronts are compute-bound and favour big arrays, while decode fronts are memory-bound and favour bandwidth: the best chip for one is not the best for the other.</>,
        <>Real DSE nests a mapping search inside a hardware search, uses fast cost models, and must evaluate the whole model and traffic mix before trusting a front.</>,
      ]} />
      <p>Next: the <em>ML compilers</em> lesson, which turns a model&rsquo;s graph into the tiled loop nests and kernels you have been reasoning about.</p>
    </>
  );
}
