/**
 * The whole course map. Chapter *content* lives in
 * src/content/lessons/<lesson-slug>/<chapter-slug>.tsx (default export = React component).
 * A chapter listed here without a file renders a "being written" placeholder.
 */
export type Chapter = { slug: string; title: string; summary: string };
export type Lesson = { slug: string; title: string; summary: string; chapters: Chapter[] };
export type Part = { id: string; title: string; blurb: string; color: "clay" | "ochre" | "sage" | "blue" | "plum" | "teal"; lessons: Lesson[] };

const c = (slug: string, title: string, summary: string): Chapter => ({ slug, title, summary });

export const parts: Part[] = [
  {
    id: "A", title: "Foundations", color: "clay",
    blurb: "Start from zero: what a neural network is, how a computer stores and moves numbers, and the two limits that govern everything, compute and memory bandwidth.",
    lessons: [
      { slug: "what-is-inference", title: "What is AI inference?", summary: "What a neural network is, how running one differs from teaching one, and how we measure it.",
        chapters: [
          c("neural-networks-from-zero", "A neural network from zero", "Neurons, weights and layers, built up from a single multiply-add."),
          c("training-vs-inference", "Training vs inference", "Learning the weights once, then using them millions of times."),
          c("anatomy-of-a-request", "Anatomy of a request", "Follow one chatbot request from keypress to streamed answer."),
          c("latency-throughput-cost", "Latency, throughput and cost", "TTFT, TPOT, tokens/s and cost per token, and why they pull against each other."),
        ] },
      { slug: "number-systems", title: "Numbers inside the machine", summary: "Bits to FP4: how numbers are stored, what each format costs, and what it breaks.",
        chapters: [
          c("bits-and-bytes", "Bits, bytes and binary", "How a computer stores a number with nothing but on/off switches."),
          c("integer-formats", "Integer formats: INT8 and INT4", "Whole numbers, scales and zero-points, and where integers win."),
          c("floating-point", "Floating point: FP32, FP16, BF16, FP8", "Sign, exponent, mantissa, and the range/precision trade."),
          c("hardware-cost-of-arithmetic", "Hardware cost of multipliers and MACs", "Area and energy per operation, by format."),
        ] },
      { slug: "dl-for-hardware", title: "How a computer runs a model", summary: "Processors, memory and parallelism, and how a network becomes work for them.",
        chapters: [
          c("how-a-computer-works", "How a computer works", "Processor, memory, clock and instructions: the machine every chip is a variation of."),
          c("von-neumann-bottleneck", "Memory hierarchy and the von Neumann bottleneck", "Registers to HBM: why fetching a number costs more than using it."),
          c("why-chips-stopped-getting-faster", "Why chips stopped getting faster", "Heat ended the free ride around 2005. Every AI chip is an answer to that."),
          c("parallel-computing", "Doing many things at once", "Pipelines, SIMD, many cores and why GPUs have thousands of small ones."),
          c("matrix-multiplication", "Matrix multiplication, the core operation", "Why almost all AI compute is multiply-add, and how a matmul is built."),
          c("computational-graphs", "Models as computational graphs", "Tensors, operators and how a network becomes a recipe the hardware can run."),
          c("cnn-rnn-transformer", "CNN, RNN, Transformer patterns", "Three architectures, three very different ways of reusing data."),
        ] },
      { slug: "workload-analysis", title: "Workload analysis and the roofline", summary: "Count operations and bytes, then predict performance before running anything.",
        chapters: [
          c("counting-flops-and-bytes", "Counting FLOPs and bytes", "Operation counting for matmul, conv and attention, by hand."),
          c("blas-levels", "BLAS levels: GEMV vs GEMM", "Why matrix-vector and matrix-matrix behave so differently."),
          c("roofline-model", "The roofline model", "Arithmetic intensity, ridge points, and compute- vs memory-bound."),
          c("benchmarking-mlperf", "Benchmarking and MLPerf", "How to measure honestly, and what benchmarks hide."),
        ] },
    ],
  },
  {
    id: "B", title: "Transformer inference", color: "ochre",
    blurb: "How a large language model turns your prompt into an answer, one token at a time, and why generating text is a memory problem.",
    lessons: [
      { slug: "transformer-anatomy", title: "Transformer anatomy", summary: "Tokens, embeddings, attention, MLP blocks, and where the parameters and FLOPs live.",
        chapters: [
          c("tokens-and-embeddings", "Tokens and embeddings", "From text to pieces to vectors: how words become numbers a model can use."),
          c("positional-encoding", "Position: telling the model where each word is", "Why attention is blind to order, and how sinusoids and RoPE fix it."),
          c("self-attention", "Self-attention step by step", "Queries, keys and values: how every word looks at every other word."),
          c("multi-head-attention", "Multi-head attention", "Many small attentions side by side, and the shapes the hardware sees."),
          c("mlp-and-layers", "MLP blocks, norms and residuals", "The rest of the layer, and how dozens of layers stack into a model."),
          c("parameter-and-flop-budget", "Parameter and FLOP budget", "Count a real model by hand: 8B, 70B and a mixture-of-experts."),
        ] },
      { slug: "autoregressive-decoding", title: "Autoregressive decoding", summary: "Generating text one token at a time: sampling, prefill, decode and the KV cache.",
        chapters: [
          c("sampling", "From scores to the next word", "Logits, softmax, temperature, top-k and top-p: how the model picks a token."),
          c("from-predictor-to-assistant", "From text predictor to assistant", "Why a next-word guesser answers questions, and how it knows when to stop."),
          c("prefill-and-decode", "Prefill vs decode", "Reading the prompt at once, then writing one token at a time."),
          c("kv-cache", "The KV cache", "What is remembered between steps, why, and how fast it grows."),
          c("decode-is-memory-bound", "Why decode is memory-bound", "The roofline applied to one generated token, and why batching saves the day."),
        ] },
      { slug: "attention-variants", title: "Efficient attention", summary: "Shrinking the KV cache and taming attention's cost: GQA, MLA, FlashAttention and long context.",
        chapters: [
          c("mha-mqa-gqa", "MHA, MQA and GQA", "Shrinking the KV cache by letting heads share keys and values."),
          c("multi-head-latent-attention", "Multi-head latent attention (MLA)", "Compressing keys and values into a small latent, as in DeepSeek."),
          c("flash-attention", "FlashAttention", "Tiling attention so the full score matrix never touches main memory."),
          c("long-context", "Long context techniques", "Sliding windows, sparse attention and stretching RoPE to longer sequences."),
          c("learned-sparse-attention", "Learned sparse attention", "Skim everything cheaply, then read only the tokens that matter, as in DeepSeek-V3.2."),
        ] },
      { slug: "beyond-attention", title: "Beyond attention", summary: "Models that drop the growing KV cache: state-space, linear-attention and hybrid designs.",
        chapters: [
          c("state-space-models", "State-space models: Mamba", "A fixed-size notepad instead of a growing diary, and what that does to decode."),
          c("hybrid-models", "Hybrid and linear-attention models", "A few attention layers for exact recall, cheap fixed memory for the rest."),
        ] },
      { slug: "mixture-of-experts", title: "Mixture of experts", summary: "Sparse activation: big capacity, small per-token compute.",
        chapters: [
          c("moe-basics", "Routing and experts", "How tokens find their experts, why a few take over, and why the model is big to store but small to run."),
        ] },
    ],
  },
  {
    id: "C", title: "CPU and GPU platforms", color: "blue",
    blurb: "The general-purpose processors that run most inference today.",
    lessons: [
      { slug: "cpus-for-inference", title: "CPUs for ML inference", summary: "SIMD, caches and data layout.",
        chapters: [
          c("simd-and-vector", "SIMD, vector and VLIW", "Doing many operations per instruction."),
          c("multicore", "Multicore execution", "Threads, NUMA and scaling limits."),
          c("cache-and-layout", "Caches, prefetching and data layout", "Blocking a matmul for the cache hierarchy."),
          c("cpu-matrix-units", "Matrix units on CPUs: AMX and SME", "Why new CPUs grew small matrix engines, and when a CPU is the right place to run a model."),
        ] },
      { slug: "gpu-architecture", title: "GPU architecture", summary: "SIMT, warps, SMs and the memory hierarchy.",
        chapters: [
          c("simt-and-warps", "SIMT, warps and SMs", "How thousands of threads are organized."),
          c("gpu-memory-hierarchy", "GPU memory hierarchy", "Registers, shared memory, L2, HBM."),
          c("occupancy-and-divergence", "Occupancy and divergence", "Keeping the machine busy."),
        ] },
      { slug: "cuda-kernels", title: "CUDA programming and kernel optimization", summary: "Write and tune the kernels that matter.",
        chapters: [
          c("threads-blocks-grids", "Threads, blocks and grids", "The CUDA execution model."),
          c("optimized-gemm", "Optimizing GEMM", "From naive to tiled to tensor-core."),
          c("softmax-and-fused-attention", "Softmax and fused attention", "Fusion in practice."),
          c("cublas-cudnn", "cuBLAS, cuDNN and CUTLASS", "Libraries vs hand-written kernels."),
          c("launch-overhead-cuda-graphs", "Launch overhead and CUDA graphs", "Why tiny decode kernels waste time between launches, and how graphs fix it."),
          c("profiling-nsight", "Profiling with Nsight", "Finding out why a kernel is slow, and tying it back to the roofline."),
          c("decode-step-on-a-gpu", "One decode step on a GPU, kernel by kernel", "Putting it together: the real timeline of an LLM forward pass."),
        ] },
      { slug: "advanced-gpu", title: "Advanced GPU microarchitecture", summary: "Tensor cores, async copy, HBM and warp specialization.",
        chapters: [
          c("tensor-cores", "Tensor cores and mixed precision", "Matrix units inside the SM."),
          c("hbm-and-async-copy", "HBM controllers and async copy", "Overlapping data movement with math."),
          c("warp-specialization", "Warp specialization", "Producer and consumer warps."),
        ] },
      { slug: "on-device-inference", title: "On-device inference", summary: "Running models on phones and laptops: NPUs, Apple silicon and tight memory.",
        chapters: [
          c("edge-vs-cloud-gpus", "Edge vs cloud GPUs", "Jetson to H100: what changes."),
          c("npus-and-apple-silicon", "NPUs and Apple silicon", "Phone and laptop chips, unified memory and their limits."),
          c("llama-cpp-and-gguf", "llama.cpp and GGUF", "How local inference engines squeeze models onto CPUs and laptops."),
          c("fitting-small-memory", "Fitting a model in 8 GB", "Quantization, offloading and the speed you can expect."),
        ] },
    ],
  },
  {
    id: "D", title: "Model optimization", color: "sage",
    blurb: "Make the model itself cheaper: fewer bits, fewer weights, fewer steps.",
    lessons: [
      { slug: "quantization", title: "Quantization", summary: "PTQ, QAT, weight vs activation quantization and sub-8-bit formats.",
        chapters: [
          c("quantization-basics", "Quantization basics", "Mapping real numbers to a small grid."),
          c("low-bit-formats", "Low-bit number formats: FP8, MXFP4, NVFP4", "Small floats, shared scales, and what the hardware can run."),
          c("ptq-methods", "Post-training methods: GPTQ, AWQ, SmoothQuant", "Calibrating without retraining."),
          c("qat-and-low-bit", "QAT and sub-8-bit", "Training through rounding; 4-bit, 2-bit and ternary weights."),
          c("quantized-kernels", "Running quantized models fast", "Where the speedup really comes from: dequantizing inside the matmul."),
          c("kv-cache-quantization", "KV cache quantization", "Shrinking the other half of memory."),
        ] },
      { slug: "sparsity-and-distillation", title: "Pruning, sparsity and distillation", summary: "Remove weights, or teach a smaller model.",
        chapters: [
          c("pruning", "Unstructured and structured pruning", "What can be removed and what hardware can exploit."),
          c("structured-sparsity-2-4", "2:4 structured sparsity", "How tensor cores skip zeros."),
          c("distillation", "Knowledge distillation", "Small student, large teacher."),
          c("nas", "Hardware-aware NAS", "Searching architectures against a latency budget."),
        ] },
      { slug: "speculative-decoding", title: "Speculative decoding", summary: "Trade spare compute for fewer sequential steps.",
        chapters: [
          c("draft-and-verify", "Draft and verify", "Why guessing several tokens helps."),
          c("acceptance-and-speedup", "Acceptance rate and speedup", "The math of expected tokens per step."),
          c("medusa-eagle", "Medusa, EAGLE and self-speculation", "Drafting without a second model."),
        ] },
      { slug: "checking-quality", title: "Checking quality", summary: "Making sure a faster model is still a good model.",
        chapters: [
          c("is-it-still-good", "Is the faster model still good?", "Comparing with the original, telling a real drop from luck, and a ladder of checks before release."),
        ] },
    ],
  },
  {
    id: "E", title: "Serving systems", color: "teal",
    blurb: "Turning a model into a service: batching, scheduling, memory management and parallelism.",
    lessons: [
      { slug: "batching", title: "Batching and scheduling", summary: "Static, dynamic and continuous batching.",
        chapters: [
          c("why-batch", "Why batching works", "Amortizing weight reads across requests."),
          c("continuous-batching", "Continuous batching", "Iteration-level scheduling, animated."),
          c("why-answers-change", "Why the same prompt gives different answers", "Temperature 0 has no dice, yet the output changes. The other people in your batch are the reason."),
          c("chunked-prefill", "Chunked prefill and mixed batches", "Splitting long prompts so decode never stalls."),
          c("scheduling-and-slos", "Scheduling, queues and SLOs", "Fairness, priorities and tail latency."),
        ] },
      { slug: "kv-memory-management", title: "KV memory management", summary: "PagedAttention, prefix caching and offloading.",
        chapters: [
          c("fragmentation", "Fragmentation and PagedAttention", "Virtual memory for the KV cache."),
          c("prefix-caching", "Prefix and radix caching", "Reusing shared prompts."),
          c("kv-offload", "Offloading and compression", "Moving KV to CPU, SSD or remote memory."),
        ] },
      { slug: "multi-gpu-basics", title: "Connecting GPUs", summary: "How GPUs talk to each other: links, switches, partitioning and collective operations.",
        chapters: [
          c("nvlink-mig", "NVLink, NVSwitch and MIG", "Scale-up links and partitioning."),
          c("collectives", "Collectives and NCCL", "All-reduce, all-gather and friends."),
        ] },
      { slug: "parallelism-for-inference", title: "Multi-GPU inference", summary: "Tensor, pipeline, expert and sequence parallelism.",
        chapters: [
          c("tensor-parallel", "Tensor parallelism", "Splitting layers across GPUs."),
          c("pipeline-expert-parallel", "Pipeline and expert parallelism", "Splitting depth and experts."),
          c("moe-serving", "Serving MoE", "Memory-heavy, compute-light, communication-heavy."),
          c("disaggregated-serving", "Disaggregated prefill and decode", "Different hardware for different phases."),
        ] },
      { slug: "serving-engines", title: "Serving engines in practice", summary: "vLLM, TensorRT-LLM, SGLang and llama.cpp.",
        chapters: [
          c("inside-a-serving-engine", "Inside a serving engine", "Follow one request through API server, scheduler, model runner and detokenizer."),
          c("engine-landscape", "The engine landscape", "What each engine optimizes for."),
          c("multi-lora-serving", "Multi-LoRA serving", "Serving many fine-tuned variants on one base model."),
          c("structured-output", "Structured output and constrained decoding", "Guaranteeing JSON and grammars at decode time."),
        ] },
      { slug: "operating-inference", title: "Operating inference in production", summary: "Routing, capacity, scaling and monitoring a real inference fleet.",
        chapters: [
          c("request-routing", "Request routing and load balancing", "Sending each request to the right replica, including cache-aware routing."),
          c("capacity-planning", "Capacity planning and cost", "From traffic to GPU count."),
          c("cold-starts-autoscaling", "Cold starts, weight loading and autoscaling", "Getting a model onto GPUs fast, and scaling with traffic."),
          c("observability", "Observability and debugging", "What to measure in production."),
        ] },
      { slug: "beyond-chat", title: "Inference beyond chat", summary: "Agents, reasoning models, image generation, vision, speech and retrieval: different shapes, different bottlenecks.",
        chapters: [
          c("agentic-workloads", "Agentic and multi-step workloads", "Tool calls, long contexts and what they do to the serving stack."),
          c("reasoning-test-time-compute", "Reasoning models and test-time compute", "Thinking for thousands of tokens, and what that costs."),
          c("diffusion-inference", "Diffusion model inference", "Many denoising steps: image and video generation."),
          c("vision-speech-embeddings", "Vision, speech and embedding workloads", "Encoders, audio models and RAG retrieval."),
        ] },
    ],
  },
  {
    id: "F", title: "Accelerators and co-design", color: "plum",
    blurb: "Hardware built specifically for tensor workloads, and the software that targets it.",
    lessons: [
      { slug: "systolic-arrays", title: "Systolic arrays and TPUs", summary: "Data reuse by construction.",
        chapters: [
          c("systolic-dataflow", "How a systolic array computes", "Animated matrix multiply on a grid of MACs."),
          c("tpu-architecture", "TPU architecture", "Matrix unit, vector unit, on-chip memory, host interface."),
        ] },
      { slug: "dataflow-accelerators", title: "Dataflow and spatial accelerators", summary: "Stationary dataflows and reconfigurable hardware.",
        chapters: [
          c("stationary-dataflows", "Weight, output, input and row stationary", "Which operand stays put, and what it costs."),
          c("spatial-chips", "SambaNova, Cerebras and Groq", "Three takes on spatial compute."),
        ] },
      { slug: "accelerator-landscape", title: "The accelerator landscape", summary: "Beyond NVIDIA: AMD, Google, AWS, Intel and the software that ties chips together.",
        chapters: [
          c("amd-and-rocm", "AMD Instinct and ROCm", "MI300-class GPUs and the CUDA alternative."),
          c("cloud-accelerators", "TPUs, Inferentia, Trainium and Gaudi", "Custom chips from the clouds and their trade-offs."),
          c("software-ecosystems", "Software stacks and lock-in", "Why the software often matters more than the silicon."),
        ] },
      { slug: "mapping-and-dse", title: "Mapping, tiling and design-space exploration", summary: "Choosing how a layer runs on hardware.",
        chapters: [
          c("loop-nests-and-tiling", "Loop nests and tiling", "The same math in many schedules."),
          c("cost-models", "Timeloop and Accelergy cost models", "Predicting latency and energy."),
          c("pareto-fronts", "Latency-energy Pareto fronts", "Exploring the design space for transformers."),
        ] },
      { slug: "ml-compilers", title: "ML compilers", summary: "From a graph to fast code.",
        chapters: [
          c("ir-levels", "Graph, tensor and hardware IR", "The stack of intermediate representations."),
          c("xla-tvm-mlir", "XLA, TVM and MLIR", "Three compiler families compared."),
          c("fusion-and-autotuning", "Operator fusion, memory planning and autotuning", "Where compilers win."),
          c("torch-compile-triton", "torch.compile and Triton", "The pragmatic path on GPUs."),
          c("formats-and-runtimes", "Model formats and runtimes: ONNX, TensorRT, GGUF", "How a trained model is packaged and executed."),
        ] },
      { slug: "hw-sw-codesign", title: "Hardware-software co-design", summary: "Algorithms shaped by the chip, and chips shaped by the algorithm.",
        chapters: [
          c("codesign-principles", "Co-design principles", "Sub-8-bit formats, sparsity and hardware-aware design."),
        ] },
    ],
  },
  {
    id: "G", title: "Systems at scale", color: "blue",
    blurb: "Memory systems, interconnects and datacenters.",
    lessons: [
      { slug: "memory-and-interconnect", title: "Memory systems and packaging", summary: "HBM, chiplets, NVLink and MIG.",
        chapters: [
          c("hbm-and-3d", "HBM and 3D memory", "Stacking for bandwidth."),
          c("chiplets-noc", "Chiplets and networks-on-chip", "Splitting a big die."),
        ] },
      { slug: "distributed-and-datacenter", title: "Distributed training and ML datacenters", summary: "Parallelism, collectives and fabrics.",
        chapters: [
          c("training-parallelism", "Data, tensor, pipeline and expert parallelism", "How big models are trained."),
          c("rack-scale-systems", "Rack-scale systems: NVL72 and pods", "When a whole rack behaves like one giant GPU."),
          c("fabrics-and-reliability", "Network fabrics and reliability", "Running thousands of chips."),
          c("energy-and-tco", "Energy, power and total cost", "Joules per token, cooling, and the full cost of an AI datacenter."),
        ] },
    ],
  },
  {
    id: "H", title: "Emerging paradigms", color: "plum",
    blurb: "Compute where the data lives, or compute with something other than electrons on logic gates.",
    lessons: [
      { slug: "in-memory-computing", title: "Near- and in-memory computing", summary: "Digital and analog approaches to the memory wall.",
        chapters: [
          c("memory-wall", "The memory wall", "Processing-in-DRAM and near-cache compute."),
          c("digital-imc", "Digital in-memory computing", "SRAM bit-serial and bit-parallel macros."),
          c("analog-imc", "Analog in-memory computing", "ReRAM, PCM, MRAM crossbars, ADC/DAC and noise."),
        ] },
      { slug: "neuromorphic", title: "Neuromorphic computing", summary: "Spikes, events and sparse activity.",
        chapters: [
          c("spiking-networks", "Spiking neural networks", "Neurons that fire, and how to train them."),
          c("neuromorphic-chips", "Loihi 2, SpiNNaker 2 and TrueNorth", "Chips built around events."),
        ] },
      { slug: "photonic", title: "Photonic accelerators", summary: "Computing with light.",
        chapters: [
          c("photonic-compute", "MZI meshes and microrings", "Matrix multiply in optics."),
          c("photonic-interconnect", "Photonic interconnects and co-packaged optics", "Where light helps first."),
        ] },
    ],
  },
];

export const allLessons = parts.flatMap((p) => p.lessons.map((l) => ({ ...l, part: p })));
export const lessonNumber = (slug: string) => allLessons.findIndex((l) => l.slug === slug) + 1;
export const findLesson = (slug: string) => allLessons.find((l) => l.slug === slug);
export const flatChapters = allLessons.flatMap((l) => l.chapters.map((ch) => ({ lesson: l, chapter: ch })));

/** CSS colour for a part's accent. */
export const partColor = (p: Part) => `var(--${p.color === "blue" ? "ink-blue" : p.color})`;
export const findPart = (id: string) => parts.find((p) => p.id.toLowerCase() === id.toLowerCase());
export const chapterId = (lesson: string, chapter: string) => `${lesson}/${chapter}`;
