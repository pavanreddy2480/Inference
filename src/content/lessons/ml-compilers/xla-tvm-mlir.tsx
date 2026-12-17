"use client";
import { Callout, Figure, Tabs, Svg, Box, Arrow, Label, DataTable } from "@/components/kit";

function Pipeline({ stages, tone, note }: { stages: { l: string; s: string }[]; tone: "blue" | "sage" | "plum"; note: string }) {
  const n = stages.length, w = 112, gap = (600 - n * w) / (n + 1);
  return (
    <Svg w={600} h={130} label="Compiler pipeline stages">
      {stages.map((st, i) => {
        const x = gap + i * (w + gap);
        return (
          <g key={st.l}>
            <Box x={x} y={20} w={w} h={56} label={st.l} sub={st.s} tone={tone} fill size={13} />
            {i < n - 1 && <Arrow x1={x + w + 2} y1={48} x2={x + w + gap - 4} y2={48} />}
          </g>
        );
      })}
      <Label x={300} y={112} size={12}>{note}</Label>
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Three names come up whenever ML compilers are discussed. They are not interchangeable: XLA and TVM are compilers, while MLIR is infrastructure for building them.
      </p>
      <Figure caption="Pick a family to see how it arranges the IR stack from the previous chapter.">
        <Tabs tabs={[
          { label: "XLA", content: (
            <div>
              <Pipeline tone="blue" stages={[{ l: "JAX / TF / PyTorch-XLA", s: "frontend" }, { l: "StableHLO / HLO", s: "graph IR" }, { l: "Fusion + layout", s: "graph passes" }, { l: "LLVM / TPU / GPU", s: "codegen" }]} note="Whole-program, ahead-of-time per shape" />
              <p className="mt-3 text-sm text-soft">
                Google's compiler, the default for JAX and TPUs. It takes a whole traced program in <strong>HLO</strong>, fuses aggressively, plans memory,
                and emits code for TPUs, GPUs and CPUs. <strong>StableHLO</strong> is a versioned, portable form of the op set. Strength: strong graph-level optimization and
                SPMD sharding across devices. Cost: static shapes (new shape means recompile) and limited hand control over kernels.
              </p>
            </div>
          ) },
          { label: "TVM", content: (
            <div>
              <Pipeline tone="sage" stages={[{ l: "ONNX / PyTorch", s: "import" }, { l: "Relax / Relay", s: "graph IR" }, { l: "TensorIR", s: "loops + schedule" }, { l: "Search + codegen", s: "tuned kernels" }]} note="Separate what to compute from how, then search over how" />
              <p className="mt-3 text-sm text-soft">
                An open-source compiler that popularized the <strong>compute / schedule split</strong> (from Halide): you state the math once, and a schedule says how to tile, order and parallelize it.
                Its auto-tuners (AutoTVM, Ansor, MetaSchedule) search for good schedules per operator and hardware target, which made it popular for edge and unusual devices. Strength: breadth of targets. Cost: tuning time, and less momentum for LLM workloads on GPUs than hand-written kernels.
              </p>
            </div>
          ) },
          { label: "MLIR", content: (
            <div>
              <Pipeline tone="plum" stages={[{ l: "Dialect A", s: "e.g. tensor ops" }, { l: "Dialect B", s: "e.g. linalg / loops" }, { l: "Dialect C", s: "e.g. GPU / vector" }, { l: "LLVM / SPIR-V", s: "target" }]} note="Many IRs in one framework; lower step by step" />
              <p className="mt-3 text-sm text-soft">
                A compiler <em>toolkit</em> from the LLVM project. Instead of one fixed IR, you define <strong>dialects</strong> (sets of operations and types) and write passes that convert between them,
                so lowering is gradual and reusable. XLA's StableHLO, IREE, Triton's compiler, and many vendor toolchains are built on it. Strength: composability, shared tooling. Cost: it gives you the parts, not a finished optimizer.
              </p>
            </div>
          ) },
        ]} />
      </Figure>

      <h2>Side by side</h2>
      <DataTable
        head={["", "XLA", "TVM", "MLIR"]}
        rows={[
          ["What it is", "End-to-end compiler", "End-to-end compiler + tuner", "Compiler infrastructure"],
          ["Main idea", "Whole-graph fusion", "Schedule search", "Composable dialects"],
          ["Typical users", "JAX, TPU, TensorFlow", "Edge, custom accelerators", "Compiler authors (IREE, Triton, vendors)"],
          ["Shapes", "Static (recompiles)", "Static, with dynamic support improving", "Depends on the dialect"],
        ]}
      />
      <Callout kind="note">
        These categories blur: Triton's compiler uses MLIR internally, and XLA's op set is an MLIR dialect. Treat the table as the center of gravity of each project, not a hard boundary.
      </Callout>
      <p>Next: the optimizations all three are chasing, fusion, memory planning and autotuning.</p>
    </>
  );
}
