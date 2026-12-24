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
    blurb: "Start from zero. What a neural network is, how a computer stores numbers and moves them, and how to predict how fast a model will run.",
    lessons: [
      { slug: "what-is-inference", title: "What is AI inference?", summary: "What a neural network is, what happens when you use one, and how we say whether it is fast.",
        chapters: [
          c("course-map", "The course on one page", "Where you are going, in what order, and why each part comes before the next."),
          c("neural-networks-from-zero", "A neural network from zero", "Neurons, weights and layers, built up from a single multiply-add."),
          c("training-vs-inference", "Training vs inference", "Learning the weights once, then using them millions of times."),
          c("anatomy-of-a-request", "Anatomy of a request", "Follow one chatbot request from keypress to streamed answer."),
          c("latency-throughput-cost", "Latency, throughput and cost", "TTFT, TPOT, tokens/s and cost per token, and why they pull against each other."),
        ] },
      { slug: "number-systems", title: "Numbers inside the machine", summary: "How a computer stores a number, and what each way of storing it costs.",
        chapters: [
          c("bits-and-bytes", "Bits, bytes and binary", "How a computer stores a number with nothing but on/off switches."),
          c("integer-formats", "Integer formats: INT8 and INT4", "Whole numbers, scales and zero-points, and where integers win."),
          c("floating-point", "Floating point: FP32, FP16, BF16, FP8", "Sign, exponent, mantissa, and the range/precision trade."),
          c("hardware-cost-of-arithmetic", "Hardware cost of multipliers and MACs", "Area and energy per operation, by format."),
        ] },
      { slug: "dl-for-hardware", title: "The machine underneath", summary: "The chip, its memory, the heat that limits it, and the trick every AI chip uses: doing many things at once.",
        chapters: [
          c("how-a-computer-works", "How a computer works", "Processor, memory, clock and instructions: the machine every chip is a variation of."),
          c("von-neumann-bottleneck", "Memory hierarchy and the von Neumann bottleneck", "Registers to HBM: why fetching a number costs more than using it."),
          c("why-chips-stopped-getting-faster", "Why chips stopped getting faster", "Heat ended the free ride around 2005. Every AI chip is an answer to that."),
          c("parallel-computing", "Doing many things at once", "Pipelines, SIMD, many cores and why GPUs have thousands of small ones."),
        ] },
      { slug: "math-of-a-model", title: "The math inside a model", summary: "The one operation that does almost all the work, and how operations join up into a model.",
        chapters: [
          c("matrix-multiplication", "Matrix multiplication, the core operation", "Why almost all AI compute is multiply-add, and how a matmul is built."),
          c("computational-graphs", "Models as computational graphs", "Tensors, operators and how a network becomes a recipe the hardware can run."),
          c("cnn-rnn-transformer", "CNN, RNN, Transformer patterns", "Three famous networks, and the very different ways they reuse data."),
        ] },
      { slug: "workload-analysis", title: "Predicting speed", summary: "Count the work and the bytes, then know the speed limit before you run anything.",
        chapters: [
          c("counting-flops-and-bytes", "Counting FLOPs and bytes", "Operation counting for matmul, conv and attention, by hand."),
          c("blas-levels", "Matrix times vector, or matrix times matrix?", "GEMV and GEMM look alike, but one reuses its data and the other cannot."),
          c("roofline-model", "The roofline model", "One picture that says whether math or memory is holding you back."),
        ] },
    ],
  },
  {
    id: "B", title: "How a language model works", color: "ochre",
    blurb: "Open up the model behind every chatbot. First what is inside it, then how it writes an answer one token at a time, and why that turns out to be a memory problem.",
    lessons: [
      { slug: "transformer-anatomy", title: "Inside a Transformer", summary: "From text to numbers, through attention and the rest of the layer, to a full model you can count by hand.",
        chapters: [
          c("tokens-and-embeddings", "Tokens and embeddings", "From text to pieces to vectors: how words become numbers a model can use."),
          c("self-attention", "Self-attention step by step", "Queries, keys and values: how every word looks at every other word."),
          c("multi-head-attention", "Multi-head attention", "Many small attentions side by side, and the shapes the hardware sees."),
          c("positional-encoding", "Position: telling the model where each word is", "Attention cannot see word order. How RoPE and its ancestors fix that."),
          c("mlp-and-layers", "MLP blocks, norms and residuals", "The rest of the layer, and how dozens of layers stack into a model."),
          c("parameter-and-flop-budget", "Parameter and FLOP budget", "Count a real model by hand: 8B, 70B and a mixture-of-experts."),
        ] },
      { slug: "autoregressive-decoding", title: "Writing an answer, token by token", summary: "Pick a word, add it, run again. What is remembered between steps, and what limits the speed.",
        chapters: [
          c("sampling", "From scores to the next word", "Logits, softmax, temperature, top-k and top-p: how the model picks a token."),
          c("from-predictor-to-assistant", "From text predictor to assistant", "Why a next-word guesser answers questions, and how it knows when to stop."),
          c("prefill-and-decode", "Prefill vs decode", "Reading the prompt at once, then writing one token at a time."),
          c("kv-cache", "The KV cache", "What is remembered between steps, why, and how fast it grows."),
          c("decode-is-memory-bound", "Why decode is memory-bound", "The roofline applied to one generated token, and why batching saves the day."),
        ] },
    ],
  },
  {
    id: "C", title: "CPUs and GPUs", color: "blue",
    blurb: "The processors that run most models today. First the CPU, then how a GPU is built, then how to write fast code for it, and finally one real decode step from start to end.",
    lessons: [
      { slug: "cpus-for-inference", title: "How a CPU runs a model", summary: "One core doing many sums at once, feeding it from cache, then using all the cores.",
        chapters: [
          c("simd-and-vector", "SIMD: one instruction, many numbers", "How a CPU core does 16 or 32 sums in a single instruction."),
          c("cache-and-layout", "Caches, prefetching and data layout", "How to cut up a matrix multiply so that the data is always close by."),
          c("multicore", "Using all the cores", "Splitting the work across cores, and the things that stop it scaling."),
          c("cpu-matrix-units", "Matrix units on CPUs: AMX and SME", "Why new CPUs grew small matrix engines, and when a CPU is the right place to run a model."),
        ] },
      { slug: "gpu-architecture", title: "How a GPU is built", summary: "Thousands of threads in groups of 32, the memory around them, and the matrix units that do most of the math.",
        chapters: [
          c("simt-and-warps", "SIMT, warps and SMs", "How a GPU organises thousands of threads, and how that hides waiting."),
          c("gpu-memory-hierarchy", "GPU memory hierarchy", "Registers, shared memory, L2 and HBM: how far away each one is."),
          c("occupancy-and-divergence", "Occupancy and divergence", "How many threads fit at once, and what happens when they disagree."),
          c("tensor-cores", "Tensor cores and mixed precision", "The matrix units inside a GPU, and why they changed everything for AI."),
        ] },
      { slug: "cuda-kernels", title: "Writing fast GPU code", summary: "Start with a simple kernel and make it fast, one step at a time.",
        chapters: [
          c("threads-blocks-grids", "Threads, blocks and grids", "How you tell a GPU what to do, and how the work is laid out."),
          c("optimized-gemm", "Making a matrix multiply fast", "From 1% of the chip's speed to nearly all of it, one fix at a time."),
          c("softmax-and-fused-attention", "Softmax and fused attention", "The steps that look cheap but move a lot of data, and how joining them helps."),
          c("flash-attention", "FlashAttention", "Doing attention in tiles, so that the huge score table never touches main memory."),
          c("hbm-and-async-copy", "HBM controllers and async copy", "Loading the next tile while the current one is being computed."),
          c("warp-specialization", "Warp specialization", "Some threads only carry data, others only do math."),
        ] },
      { slug: "gpu-in-practice", title: "Running a model on a GPU", summary: "Use the ready-made libraries, cut the waiting between kernels, measure, and then follow one full decode step.",
        chapters: [
          c("cublas-cudnn", "cuBLAS, cuDNN and CUTLASS", "The ready-made kernels, and when to write your own."),
          c("launch-overhead-cuda-graphs", "Launch overhead and CUDA graphs", "Why small decode kernels lose time between launches, and the fix."),
          c("profiling-nsight", "Profiling with Nsight", "How to find out why a kernel is slow."),
          c("decode-step-on-a-gpu", "One decode step on a GPU, kernel by kernel", "Everything in this part, put together on one real timeline."),
        ] },
    ],
  },
  {
    id: "D", title: "Making models cheaper to run", color: "sage",
    blurb: "You know what a model costs. Now cut the bill: a smaller cache, a different design, fewer bits, fewer weights, fewer steps. Then check that nothing broke, and fit a model on a laptop.",
    lessons: [
      { slug: "attention-variants", title: "A smaller KV cache", summary: "Shrinking the KV cache, and reading less of it when the text gets long.",
        chapters: [
          c("mha-mqa-gqa", "MHA, MQA and GQA", "Shrinking the KV cache by letting heads share keys and values."),
          c("multi-head-latent-attention", "Multi-head latent attention (MLA)", "Compressing keys and values into a small latent, as in DeepSeek."),
          c("long-context", "Long context techniques", "Sliding windows, sparse attention and stretching RoPE to longer sequences."),
          c("learned-sparse-attention", "Learned sparse attention", "Skim everything cheaply, then read only the tokens that matter, as in DeepSeek-V3.2."),
        ] },
      { slug: "beyond-attention", title: "Different model designs", summary: "Replace the growing cache with a fixed memory, or use only a few experts per token.",
        chapters: [
          c("state-space-models", "State-space models: Mamba", "A fixed-size notepad instead of a growing diary, and what that does to decode."),
          c("hybrid-models", "Hybrid and linear-attention models", "A few attention layers for exact recall, cheap fixed memory for the rest."),
          c("moe-basics", "Mixture of experts", "How tokens find their experts, and why the model is big to store but small to run."),
        ] },
      { slug: "quantization", title: "Fewer bits: quantization", summary: "Store each number in 8 or 4 bits, keep the answers good, and make it actually run faster.",
        chapters: [
          c("quantization-basics", "Quantization basics", "Rounding real numbers onto a small grid, by hand."),
          c("low-bit-formats", "Low-bit number formats: FP8, MXFP4, NVFP4", "Small floats, shared scales, and what the hardware can run."),
          c("ptq-methods", "Rounding cleverly: GPTQ, AWQ, SmoothQuant", "Better rounding without training the model again."),
          c("qat-and-low-bit", "Training with rounding: QAT and below 4 bits", "Let the model practise with rounded weights, down to 2 bits and three values."),
          c("quantized-kernels", "Running quantized models fast", "Where the speedup really comes from: dequantizing inside the matmul."),
          c("kv-cache-quantization", "KV cache quantization", "Fewer bits for the model's memory of the conversation too."),
        ] },
      { slug: "sparsity-and-distillation", title: "Fewer weights: pruning and small models", summary: "Remove what is not needed, or teach a smaller model to do the same job.",
        chapters: [
          c("pruning", "Pruning: removing weights", "What can be removed, and which gaps the hardware can actually skip."),
          c("structured-sparsity-2-4", "2:4 structured sparsity", "The one pattern of zeros that GPUs are built to skip."),
          c("distillation", "Knowledge distillation", "A big model teaches a small one."),
          c("nas", "Searching for a model that fits the chip", "Let a search find the best design for a speed limit."),
        ] },
      { slug: "speculative-decoding", title: "Fewer steps: speculative decoding", summary: "Guess several tokens cheaply, then check them all at once.",
        chapters: [
          c("draft-and-verify", "Draft and verify", "Why checking a guess is faster than writing, and why the answer stays the same."),
          c("acceptance-and-speedup", "Acceptance rate and speedup", "From how often the guess is right to how much faster you go."),
          c("medusa-eagle", "Medusa, EAGLE and self-speculation", "Guessing without a second model."),
        ] },
      { slug: "checking-quality", title: "Checking quality", summary: "Making sure a faster model is still a good model.",
        chapters: [
          c("is-it-still-good", "Is the faster model still good?", "Comparing with the original, telling a real drop from luck, and a ladder of checks before release."),
        ] },
      { slug: "on-device-inference", title: "Running on your own device", summary: "Put it all together on phones and laptops, where memory and power are tight.",
        chapters: [
          c("edge-vs-cloud-gpus", "Small chips and big chips", "From a 15-watt board to a datacenter GPU: what changes and what does not."),
          c("npus-and-apple-silicon", "NPUs and Apple silicon", "Phone and laptop chips, unified memory and their limits."),
          c("llama-cpp-and-gguf", "llama.cpp and GGUF", "How local inference engines squeeze models onto CPUs and laptops."),
          c("fitting-small-memory", "Fitting a model in 8 GB", "Plan which model, how many bits and how much text will fit, and how fast it will go."),
        ] },
    ],
  },
  {
    id: "E", title: "Serving many people", color: "teal",
    blurb: "One model, many users. First fill one GPU well, then join several GPUs, then run a whole fleet, and finally look at work that is not chat.",
    lessons: [
      { slug: "batching", title: "Sharing one GPU", summary: "Run many requests together without making anyone wait too long.",
        chapters: [
          c("why-batch", "Why batching works", "Read the weights once, use them for everybody."),
          c("continuous-batching", "Continuous batching", "People join and leave the batch at every step."),
          c("chunked-prefill", "Chunked prefill and mixed batches", "Cut long prompts into pieces so that nobody's answer freezes."),
          c("scheduling-and-slos", "Scheduling, queues and SLOs", "Who goes first, who waits, and what to promise users."),
          c("why-answers-change", "Why the same prompt gives different answers", "Temperature 0 has no dice, yet the output changes. The other people in your batch are the reason."),
        ] },
      { slug: "kv-memory-management", title: "Managing the KV cache", summary: "Waste none of it, reuse what is shared, and move the rest somewhere cheaper.",
        chapters: [
          c("fragmentation", "Fragmentation and PagedAttention", "Hand out memory in small blocks, the way an operating system does."),
          c("prefix-caching", "Prefix and radix caching", "Compute a shared prompt once and reuse it."),
          c("kv-offload", "Offloading and compression", "Move the cache to CPU memory, SSD or another machine."),
        ] },
      { slug: "serving-engines", title: "A complete serving engine", summary: "All of the above in one program, plus two things real engines must do.",
        chapters: [
          c("inside-a-serving-engine", "Inside a serving engine", "Follow one request through API server, scheduler, model runner and detokenizer."),
          c("structured-output", "Structured output and constrained decoding", "Making sure the answer is always valid JSON."),
          c("multi-lora-serving", "Multi-LoRA serving", "Hundreds of fine-tuned versions on one shared model."),
        ] },
      { slug: "multi-gpu-basics", title: "Connecting GPUs", summary: "The wires between GPUs, and how GPUs talk as a group.",
        chapters: [
          c("nvlink-mig", "NVLink, NVSwitch and MIG", "Fast links that join GPUs, and a way to cut one GPU into several."),
          c("collectives", "Collectives and NCCL", "How a group of GPUs shares and adds up numbers."),
        ] },
      { slug: "parallelism-for-inference", title: "One model on many GPUs", summary: "Different ways to cut a model up, and what each cut costs in talking.",
        chapters: [
          c("tensor-parallel", "Tensor parallelism", "Cut every layer into slices."),
          c("pipeline-expert-parallel", "Pipeline and expert parallelism", "Give each GPU some of the layers, or some of the experts."),
          c("moe-serving", "Serving a mixture of experts", "Lots of memory, little math, and a lot of talking between GPUs."),
          c("disaggregated-serving", "Disaggregated prefill and decode", "Read prompts on some GPUs and write answers on others."),
        ] },
      { slug: "operating-inference", title: "Running it in production", summary: "Choose an engine, measure it, plan the fleet, keep it healthy, then design one from start to end.",
        chapters: [
          c("engine-landscape", "Choosing a serving engine", "vLLM, SGLang, TensorRT-LLM, llama.cpp: what each is best at."),
          c("benchmarking-mlperf", "Benchmarking and MLPerf", "How to measure honestly, and what benchmarks hide."),
          c("request-routing", "Request routing and load balancing", "Sending each request to the right replica, including cache-aware routing."),
          c("capacity-planning", "Capacity planning and cost", "From traffic to a number of GPUs and a bill."),
          c("cold-starts-autoscaling", "Cold starts, weight loading and autoscaling", "Getting a model onto GPUs fast, and scaling with traffic."),
          c("offline-batch", "Offline batch jobs: when nobody is waiting", "Fuller batches, a better order, quiet hours and half the price."),
          c("observability", "Observability and debugging", "What to measure, and how to find what went wrong."),
          c("design-a-deployment", "Putting it together: design a deployment", "One worked example, from a product idea to a fleet, using everything so far."),
        ] },
      { slug: "beyond-chat", title: "Beyond chat", summary: "Agents, reasoning, images, speech and search each stress the system in a different way.",
        chapters: [
          c("agentic-workloads", "Agentic and multi-step workloads", "Many calls for one task, and a prompt that keeps growing."),
          c("prompt-injection", "Prompt injection and keeping data safe", "A stranger's sentence can give your agent orders. Why no filter is enough, and what is."),
          c("reasoning-test-time-compute", "Reasoning models and test-time compute", "Thinking for thousands of tokens, and what that costs."),
          c("diffusion-inference", "Making images: diffusion models", "Remove noise step by step. Heavy on math, light on memory."),
          c("diffusion-language-models", "Writing text like a crossword: diffusion language models", "Fill in many words per pass instead of one, and see when that is faster."),
          c("vision-speech-embeddings", "Vision, speech and search", "Pictures and sound as tokens, and finding the right document."),
        ] },
    ],
  },
  {
    id: "F", title: "Chips built for AI", color: "plum",
    blurb: "What if you design the chip around the math? See how these chips work, which ones you can use, how a layer is laid out on a chip, and how software gets it there.",
    lessons: [
      { slug: "systolic-arrays", title: "Systolic arrays and TPUs", summary: "A grid where numbers flow from cell to cell and each one is used many times.",
        chapters: [
          c("systolic-dataflow", "How a systolic array computes", "A matrix multiply, tick by tick, on a grid of small cells."),
          c("tpu-architecture", "TPU architecture", "A whole chip built around that grid."),
        ] },
      { slug: "dataflow-accelerators", title: "Choosing what stays still", summary: "Keep the weights, the outputs or the inputs in place, and see how far chips have taken the idea.",
        chapters: [
          c("stationary-dataflows", "Weight, output, input and row stationary", "Which numbers stay put, and what it costs to move the rest."),
          c("spatial-chips", "Cerebras, Groq and SambaNova", "Three companies that spread the whole model across the silicon."),
        ] },
      { slug: "accelerator-landscape", title: "Chips you can use today", summary: "The main alternatives to NVIDIA, from chips you can rewire to chips made for one model.",
        chapters: [
          c("amd-and-rocm", "AMD Instinct and ROCm", "The other big GPU maker, and its answer to CUDA."),
          c("cloud-accelerators", "TPUs, Inferentia, Trainium and Gaudi", "The chips that cloud companies build for themselves."),
          c("fpga-to-asic", "From FPGAs to one-model chips", "Chips you can rewire, chips you can never change, and how to choose."),
        ] },
      { slug: "mapping-and-dse", title: "Laying a layer out on a chip", summary: "The same math can run in millions of orders. How to describe them, price them and pick one.",
        chapters: [
          c("loop-nests-and-tiling", "Loop nests and tiling", "The same math written in many orders."),
          c("cost-models", "Timeloop and Accelergy cost models", "Predict time and energy by counting."),
          c("pareto-fronts", "Picking the best design", "When faster means hungrier, how do you choose?"),
        ] },
      { slug: "ml-compilers", title: "From model to fast code", summary: "The software that turns a model into instructions, and why it decides which chips succeed.",
        chapters: [
          c("ir-levels", "How a compiler steps down", "From a graph, to loops, to instructions."),
          c("xla-tvm-mlir", "XLA, TVM and MLIR", "Three real compilers and what each one is for."),
          c("fusion-and-autotuning", "What compilers speed up", "Joining operations, reusing memory, and trying out sizes."),
          c("torch-compile-triton", "torch.compile and Triton", "The way most people do it on GPUs."),
          c("formats-and-runtimes", "Model formats and runtimes: ONNX, TensorRT, GGUF", "How a finished model is packed and shipped."),
          c("software-ecosystems", "Software stacks and lock-in", "Why the software often matters more than the silicon."),
        ] },
      { slug: "hw-sw-codesign", title: "Putting it together: co-design", summary: "Models shaped by chips, and chips shaped by models.",
        chapters: [
          c("codesign-principles", "Co-design principles", "Sub-8-bit formats, sparsity and hardware-aware design."),
        ] },
    ],
  },
  {
    id: "G", title: "Datacenters", color: "blue",
    blurb: "Zoom out. How memory and chips are packaged, then how thousands of them are wired together, cooled and paid for.",
    lessons: [
      { slug: "memory-and-interconnect", title: "Building a big chip", summary: "Stacking memory and joining small chips into a large one.",
        chapters: [
          c("hbm-and-3d", "HBM and 3D memory", "Memory stacked like floors of a building, for bandwidth."),
          c("chiplets-noc", "Chiplets and networks-on-chip", "Why big chips are now made of small ones."),
        ] },
      { slug: "distributed-and-datacenter", title: "Thousands of chips as one machine", summary: "Training across them, wiring them up, surviving failures and paying the power bill.",
        chapters: [
          c("training-parallelism", "How big models are trained", "Four ways to split one training job."),
          c("rack-scale-systems", "Rack-scale systems: NVL72 and pods", "When a whole rack behaves like one giant GPU."),
          c("fabrics-and-reliability", "Network fabrics and reliability", "Wiring thousands of chips, when something is always broken."),
          c("energy-and-tco", "Energy, power and total cost", "Joules per token, cooling, and the full cost of an AI datacenter."),
        ] },
    ],
  },
  {
    id: "H", title: "What comes next", color: "plum",
    blurb: "Ideas from the research labs: compute inside the memory, compute only when something happens, compute with light.",
    lessons: [
      { slug: "in-memory-computing", title: "Computing inside memory", summary: "If moving data is the problem, do the math where the data is.",
        chapters: [
          c("memory-wall", "The memory wall", "Why memory falls further behind, and putting math next to it."),
          c("digital-imc", "Digital in-memory computing", "SRAM bit-serial and bit-parallel macros."),
          c("analog-imc", "Analog in-memory computing", "ReRAM, PCM, MRAM crossbars, ADC/DAC and noise."),
        ] },
      { slug: "neuromorphic", title: "Brain-like chips", summary: "Neurons that only spend energy when they fire.",
        chapters: [
          c("spiking-networks", "Spiking neural networks", "Neurons that fire, and how to train them."),
          c("neuromorphic-chips", "Loihi 2, SpiNNaker 2 and TrueNorth", "Chips built around events."),
        ] },
      { slug: "photonic", title: "Computing with light", summary: "What light can do for math, and where it already helps.",
        chapters: [
          c("photonic-compute", "MZI meshes and microrings", "A matrix multiply made of light."),
          c("photonic-interconnect", "Photonic interconnects and co-packaged optics", "Where light helps first: carrying data."),
        ] },
    ],
  },
];

/**
 * Chapters that changed lesson. Old links redirect and saved progress follows (chapter slugs never change).
 */
export const movedChapters: Record<string, string> = {
  "dl-for-hardware/matrix-multiplication": "math-of-a-model/matrix-multiplication",
  "dl-for-hardware/computational-graphs": "math-of-a-model/computational-graphs",
  "dl-for-hardware/cnn-rnn-transformer": "math-of-a-model/cnn-rnn-transformer",
  "advanced-gpu/tensor-cores": "gpu-architecture/tensor-cores",
  "attention-variants/flash-attention": "cuda-kernels/flash-attention",
  "advanced-gpu/hbm-and-async-copy": "cuda-kernels/hbm-and-async-copy",
  "advanced-gpu/warp-specialization": "cuda-kernels/warp-specialization",
  "cuda-kernels/cublas-cudnn": "gpu-in-practice/cublas-cudnn",
  "cuda-kernels/launch-overhead-cuda-graphs": "gpu-in-practice/launch-overhead-cuda-graphs",
  "cuda-kernels/profiling-nsight": "gpu-in-practice/profiling-nsight",
  "cuda-kernels/decode-step-on-a-gpu": "gpu-in-practice/decode-step-on-a-gpu",
  "mixture-of-experts/moe-basics": "beyond-attention/moe-basics",
  "serving-engines/engine-landscape": "operating-inference/engine-landscape",
  "workload-analysis/benchmarking-mlperf": "operating-inference/benchmarking-mlperf",
  "accelerator-landscape/software-ecosystems": "ml-compilers/software-ecosystems",
};
/** Lessons that were folded into others. */
export const movedLessons: Record<string, string> = { "advanced-gpu": "gpu-architecture", "mixture-of-experts": "beyond-attention" };

export const allLessons = parts.flatMap((p) => p.lessons.map((l) => ({ ...l, part: p })));
export const lessonNumber = (slug: string) => allLessons.findIndex((l) => l.slug === slug) + 1;
export const findLesson = (slug: string) => allLessons.find((l) => l.slug === slug);
export const flatChapters = allLessons.flatMap((l) => l.chapters.map((ch) => ({ lesson: l, chapter: ch })));

/** CSS colour for a part's accent. */
export const partColor = (p: Part) => `var(--${p.color === "blue" ? "ink-blue" : p.color})`;
export const findPart = (id: string) => parts.find((p) => p.id.toLowerCase() === id.toLowerCase());
export const chapterId = (lesson: string, chapter: string) => `${lesson}/${chapter}`;
