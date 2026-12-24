/**
 * YouTube videos used in chapters, keyed by chapter slug. Titles and notes live here;
 * the chapter file places each one with <Watch id="…" /> after the section it explains.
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
    v("IHZwWFHWa-w", "Gradient descent, how neural networks learn", "Where the weights come from.", B1)],
  "floating-point": [v("f4ekifyijIg", "Floating Point Numbers (Part 1: Fp vs Fixed)", "A slow, friendly walk from fixed point to floating point.", "Computerphile")],
  "how-a-computer-works": [v("Ml3-kVYLNr8", "Von Neumann Architecture", "Processor, memory and the path between them.", "Computerphile")],
  "matrix-multiplication": [v("XkY2DOUCWMU", "Matrix multiplication as composition", "What the operation means, not only how to do it.", B1)],
  "roofline-model": [v("IrkNZG8MJ64", "A very short intro to the Roofline model", "A quick recap of the two limits.", "NHR@FAU")],

  // B: How a language model works
  "tokens-and-embeddings": [v("zduSFxRajkE", "Let's build the GPT Tokenizer", "Long and hands-on: tokenizers written from scratch.", AK)],
  "self-attention": [
    v("eMlx5fFNoYc", "Attention in transformers, step-by-step", "Watch queries, keys and values move.", B1),
    v("kCc8FmEb1nY", "Let's build GPT: from scratch, in code, spelled out", "If you want to type the code yourself.", AK)],
  "positional-encoding": [v("qKUobBR5R1A", "Why Rotating Vectors Solves Positional Encoding in Transformers", "The rotation idea, animated.", "ExplainingAI")],
  "mlp-and-layers": [v("wjZofJX0v4M", "Transformers, the tech behind LLMs", "All the pieces seen as one machine.", B1)],
  "from-predictor-to-assistant": [v("7xTGNNLPyMI", "Deep Dive into LLMs like ChatGPT", "The full path from raw text to a chat assistant.", AK)],
  "kv-cache": [v("7OrMFn86PlM", "KV Cache in LLMs Explained Visually", "The cache filling up, token by token.", "ExplainingAI")],

  // C: CPUs and GPUs
  "simd-and-vector": [v("AT5nuQQO96o", "SIMD and vectorization using AVX intrinsic functions (Tutorial)", "What the code looks like when you write it.", "Joel Carpenter")],
  "cpu-matrix-units": [v("cR_uIKkT-Kk", "Introducing Intel Advanced Matrix Extensions", "Intel's own short tour of AMX.", "Intel")],
  "threads-blocks-grids": [v("K9anz4aB0S0", "What is CUDA?", "A short, plain introduction.", "Computerphile")],
  "flash-attention": [v("gMOAud7hZg4", "FlashAttention", "The idea from the person who designed it.", "Tri Dao")],
  "launch-overhead-cuda-graphs": [v("37w9hQb5gME", "Parameterized CUDA Graph Launch in PyTorch", "CUDA graphs used from PyTorch.", "Daniel Galvez, NVIDIA")],
  "profiling-nsight": [v("dUDGO66IadU", "Intro to NVIDIA Nsight Systems", "See the real tool and its timeline.", "NVIDIA Developer")],

  // D: Making models cheaper to run
  "multi-head-latent-attention": [v("jaZgLWtIVkE", "DeepSeek Multihead Latent Attention", "A second pass over a hard idea.", "West Coast Machine Learning")],
  "state-space-models": [v("vrF3MtGwD0Y", "MAMBA and State Space Models explained", "Another way into the fixed-size memory.", "AI Coffee Break with Letitia")],
  "quantization-basics": [v("TSc_BibWRhM", "EfficientML.ai Lecture 5: Quantization (Part I)", "A full university lecture on the basics.", "MIT 6.5940")],
  "pruning": [v("w5WiUcDJosM", "EfficientML.ai Lecture 3: Pruning and Sparsity (Part I)", "A full university lecture on pruning.", "MIT 6.5940")],
  "distillation": [v("EkjVHToId7U", "EfficientML.ai Lecture 9: Knowledge Distillation", "More ways for a teacher to teach.", "MIT 6.5940")],
  "nas": [v("gFi29IEHRGc", "EfficientML.ai Lecture 7: Neural Architecture Search (Part I)", "The search methods in more depth.", "MIT 6.5940")],
  "draft-and-verify": [v("l8gWQlrVOKQ", "How LLMs Get Faster Without Changing Their Outputs", "Drafting and checking, drawn step by step.", "Jia-Bin Huang")],

  // E: Serving many people
  "inside-a-serving-engine": [v("oObhZfVdcpI", "Efficient LLM Serving with vLLM", "A meetup talk about a real engine.", "AI21 Labs")],
  "disaggregated-serving": [v("Bh-jlh5vlF0", "DistServe: disaggregating prefill and decoding", "The conference talk that made the case for it.", "PyTorch Foundation")],
  "diffusion-inference": [v("iv-5mZ_9CPY", "But how do AI images and videos actually work?", "Noise turning into pictures, beautifully animated.", "3Blue1Brown and Welch Labs")],

  // F: Chips built for AI
  "spatial-chips": [v("Fcob512SJz0", "Cerebras: Building the World's First Wafer-Scale Processor for AI", "How a chip the size of a plate gets made to work.", "The Linley Group")],
  "ir-levels": [v("etlFyqSsmL0", "Compiler Tools: Writing an MLIR Pass", "What one compiler step looks like in code.", "Triton channel")],
  "xla-tvm-mlir": [v("3a8u6XeA9yo", "XLA Crash Course", "One of these compilers, start to finish.", "OpenXLA")],
  "torch-compile-triton": [v("o3DrHb-mVLM", "Keynote: Philippe Tillet", "Triton's creator on why it exists.", "Philippe Tillet, OpenAI")],

  // G: Datacenters
  "hbm-and-3d": [v("yAw63F1W_Us", "The Special Memory Powering the AI Revolution", "How stacked memory came to sit next to AI chips.", "Asianometry")],

  // H: What comes next
  "analog-imc": [v("GVsUOuSjvcg", "Future Computers Will Be Radically Different (Analog Computing)", "Why doing sums with voltages is tempting again.", "Veritasium")],
  "spiking-networks": [v("ug92eUh_pYo", "Spiking Neural Networks Explained", "Spikes over time are easier to see moving.", "Innatera")],
  "neuromorphic-chips": [v("XWds3FIVm0U", "Architecture All Access: Neuromorphic Computing Part 2", "The chip side, explained by its builders.", "Intel Technology")],
};
