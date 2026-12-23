/**
 * YouTube videos shown at the end of a chapter, keyed by chapter slug.
 * Kept here, not in the chapter files, so links can be changed in one place.
 *
 * Rules: at most two per chapter, only where watching adds something the page cannot.
 * `note` says in one line why to watch it. `id` is the part after `v=` in the address.
 * After editing, run `node scripts/check-videos.mjs`.
 */
export type Video = { id: string; title: string; note: string; by?: string };

const v = (id: string, title: string, note: string, by?: string): Video => ({ id, title, note, by });

const B1 = "3Blue1Brown";
const AK = "Andrej Karpathy";

export const chapterVideos: Record<string, Video[]> = {
  // A: Foundations
  "neural-networks-from-zero": [
    v("aircAruvnKk", "But what is a neural network?", "The same digit reader, drawn in motion.", B1),
    v("IHZwWFHWa-w", "Gradient descent, how neural networks learn", "Where the weights come from.", B1),
  ],
  "training-vs-inference": [v("YkE6g9WApXE", "AI Training vs Inference: Why They Need Different Hardware", "A second telling, from the hardware side.")],
  "latency-throughput-cost": [v("zYcMbwBgX5U", "Understanding LLM Latency: TTFT, TPOT, and ITL Explained", "The speed measures again, on a timeline.")],
  "integer-formats": [v("mEsAsRjeqto", "The math behind Two's Complement", "Why negative numbers are stored the way they are.")],
  "floating-point": [v("f4ekifyijIg", "Floating Point Numbers (Part 1: Fp vs Fixed)", "A slow, friendly walk from fixed point to floating point.", "Computerphile")],
  "how-a-computer-works": [v("Ml3-kVYLNr8", "Von Neumann Architecture", "Processor, memory and the path between them.", "Computerphile")],
  "von-neumann-bottleneck": [v("MJ9G4fDr9xc", "What Is RAM? How Computer Memory Works (DRAM, SRAM, DDR5)", "See inside the memory the chip is waiting for.")],
  "why-chips-stopped-getting-faster": [v("LH3Tvfx4Xbo", "Why CPU Clock Speeds Stopped Increasing", "The heat problem, told a second way.")],
  "matrix-multiplication": [v("XkY2DOUCWMU", "Matrix multiplication as composition", "What the operation means, not only how to do it.", B1)],
  "roofline-model": [v("IrkNZG8MJ64", "A very short intro to the Roofline model", "A quick recap of the two limits.")],

  // B: How a language model works
  "tokens-and-embeddings": [v("zduSFxRajkE", "Let's build the GPT Tokenizer", "Long and hands-on: tokenizers written from scratch.", AK)],
  "self-attention": [
    v("eMlx5fFNoYc", "Attention in transformers, step-by-step", "Watch queries, keys and values move.", B1),
    v("kCc8FmEb1nY", "Let's build GPT: from scratch, in code, spelled out", "If you want to type the code yourself.", AK),
  ],
  "positional-encoding": [v("qKUobBR5R1A", "Why Rotating Vectors Solves Positional Encoding in Transformers", "The rotation idea, animated.")],
  "mlp-and-layers": [v("wjZofJX0v4M", "Transformers, the tech behind LLMs", "All the pieces seen as one machine.", B1)],
  "sampling": [v("YMIQrH9BQK0", "Temperature, Top-K & Top-P Explained in 10 Minutes", "The three settings side by side.")],
  "from-predictor-to-assistant": [v("7xTGNNLPyMI", "Deep Dive into LLMs like ChatGPT", "The full path from raw text to a chat assistant.", AK)],
  "prefill-and-decode": [v("U_O17odipF4", "KV Cache and LLM Inference: Prefill vs Decode and Where the Time Goes", "The two phases, with where the time goes.")],
  "kv-cache": [v("7OrMFn86PlM", "KV Cache in LLMs Explained Visually", "The cache filling up, token by token.")],
  "decode-is-memory-bound": [v("7EJjdDLK4cg", "LLM Inference Lecture: Roofline Analysis for GPU", "The same argument worked through as a lecture.")],

  // C: CPUs and GPUs
  "simd-and-vector": [v("AT5nuQQO96o", "SIMD and vectorization using AVX intrinsic functions (Tutorial)", "What the code looks like when you write it.")],
  "cpu-matrix-units": [v("cR_uIKkT-Kk", "Introducing Intel Advanced Matrix Extensions", "Intel's own short tour of AMX.", "Intel")],
  "simt-and-warps": [
    v("QQceTDjA4f4", "How CUDA Programming Works (GTC 2022)", "The best single talk on how a GPU really runs your code.", "Stephen Jones, NVIDIA"),
    v("GveaLmXPJEY", "GPU Warps Explained: How SIMT Really Works Under the Hood", "Warps, drawn out."),
  ],
  "threads-blocks-grids": [v("K9anz4aB0S0", "What is CUDA?", "A short, plain introduction.", "Computerphile")],
  "optimized-gemm": [v("Wq2bnIHLgMg", "Only Guide You Need to Master CUDA MatMul Optimization", "The same speed-ups applied to real code.")],
  "flash-attention": [v("gMOAud7hZg4", "FlashAttention", "The idea from the person who designed it.", "Tri Dao")],
  "launch-overhead-cuda-graphs": [v("37w9hQb5gME", "Parameterized CUDA Graph Launch in PyTorch", "CUDA graphs used from PyTorch.", "Daniel Galvez, NVIDIA")],
  "profiling-nsight": [v("dUDGO66IadU", "Intro to NVIDIA Nsight Systems", "See the real tool and its timeline.")],

  // D: Making models cheaper to run
  "multi-head-latent-attention": [v("jaZgLWtIVkE", "DeepSeek Multihead Latent Attention", "A second pass over a hard idea.")],
  "state-space-models": [v("vrF3MtGwD0Y", "MAMBA and State Space Models explained", "Another way into the fixed-size memory.")],
  "quantization-basics": [v("TSc_BibWRhM", "EfficientML.ai Lecture 5: Quantization (Part I)", "A full university lecture on the basics.", "MIT 6.5940")],
  "ptq-methods": [v("WmvZwR4rKJg", "LLM Quantization Explained: GPTQ, AWQ, QLoRA, GGUF and More", "The methods compared next to each other.")],
  "pruning": [v("w5WiUcDJosM", "EfficientML.ai Lecture 3: Pruning and Sparsity (Part I)", "A full university lecture on pruning.", "MIT 6.5940")],
  "distillation": [v("EkjVHToId7U", "EfficientML.ai Lecture 9: Knowledge Distillation", "More ways for a teacher to teach.", "MIT 6.5940")],
  "nas": [v("gFi29IEHRGc", "EfficientML.ai Lecture 7: Neural Architecture Search (Part I)", "The search methods in more depth.", "MIT 6.5940")],
  "draft-and-verify": [v("aWhxmtdPC9A", "Speculative Decoding Explained: Draft, Verify, Reject", "The guess and check loop, animated.")],
  "medusa-eagle": [v("18Q1F4sTTrs", "EAGLE-3 Speculative Decoding Explained", "Follows EAGLE into its third version.")],
  "llama-cpp-and-gguf": [v("pgHPkGuufRE", "Run LLM Models Locally: llama.cpp Tutorial", "Try it on your own machine.")],

  // E: Serving many people
  "continuous-batching": [v("bNIOGEkAI1I", "vLLM Deep Dive: PagedAttention, Continuous Batching & 24x Throughput", "Batching and memory working together in one engine.")],
  "why-answers-change": [v("di9OKJRw_Og", "Defeating Nondeterminism in LLM Inference", "A walk through the research on this exact puzzle.")],
  "fragmentation": [v("6uPnLkCiy5g", "PagedAttention: Behind vLLM's Insane Speed", "Pages filling and freeing, step by step.")],
  "inside-a-serving-engine": [v("oObhZfVdcpI", "Efficient LLM Serving with vLLM", "A meetup talk about a real engine.")],
  "tensor-parallel": [v("EGlWhP4AWS0", "How Do You Run an AI Model Too Big for One GPU?", "Tensor, pipeline and expert splits side by side.")],
  "disaggregated-serving": [v("Bh-jlh5vlF0", "DistServe: disaggregating prefill and decoding", "The conference talk that made the case for it.")],
  "benchmarking-mlperf": [v("DW-mo65DJ-Q", "Inference Performance Metrics: TTFT, ITL, E2E Latency and Throughput", "How to measure what you read about here.")],
  "diffusion-inference": [v("iv-5mZ_9CPY", "But how do AI images and videos actually work?", "Noise turning into pictures, beautifully animated.")],

  // F: Chips built for AI
  "systolic-dataflow": [v("DzeTDFwGcIs", "Systolic Arrays Explained: How AI Chips Work", "Numbers marching through the grid.")],
  "tpu-architecture": [v("xCNH1G0T2L8", "The Chip Powering Google AI", "The TPU and the story around it.")],
  "spatial-chips": [v("Fcob512SJz0", "Cerebras: Building the World's First Wafer-Scale Processor for AI", "How a chip the size of a plate gets made to work.")],
  "ir-levels": [v("etlFyqSsmL0", "Compiler Tools: Writing an MLIR Pass", "What one compiler step looks like in code.")],
  "xla-tvm-mlir": [v("3a8u6XeA9yo", "XLA Crash Course", "One of these compilers, start to finish.")],
  "torch-compile-triton": [v("o3DrHb-mVLM", "Keynote: Philippe Tillet", "Triton's creator on why it exists.", "Philippe Tillet, OpenAI")],

  // G: Datacenters
  "hbm-and-3d": [v("fwnEbJA7aeA", "How High Bandwidth Memory (HBM) Works", "The memory stack in 3D.")],
  "rack-scale-systems": [v("9jFOYZRgua4", "Inside NVIDIA GB300 NVL72: The 72-GPU AI Beast", "See the rack itself.")],
  "energy-and-tco": [v("HWWcSbGg150", "Why NVIDIA's AI Racks Need Liquid Cooling", "Where all that power goes.")],

  // H: What comes next
  "analog-imc": [v("LggNqohn4X8", "How Analog AI Chips Work: Computing Without Digital Conversion", "Sums done by currents adding up.")],
  "spiking-networks": [v("ug92eUh_pYo", "Spiking Neural Networks Explained", "Spikes over time are easier to see moving.")],
  "neuromorphic-chips": [v("XWds3FIVm0U", "Architecture All Access: Neuromorphic Computing Part 2", "The chip side, explained by its builders.")],
  "photonic-compute": [v("n3LZAwhMATA", "Computing with Light", "Light doing a matrix multiply.")],
};
