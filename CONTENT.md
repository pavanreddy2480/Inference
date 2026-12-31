# CONTENT.md: how to write and design this course

This file is the single source of truth for anyone (human or LLM) writing or redesigning chapters of the
**Inference** site. Read it fully before touching content. If something here conflicts with an older note, this file wins.

---

## 1. What we are building and for whom

An interactive course that teaches **AI inference from scratch**: the science (what a model computes),
the engineering (serving, optimization, kernels) and the hardware (CPUs, GPUs, accelerators, memory).
It is organised as **Parts → Lessons → Chapters** and runs as a static Next.js site.

The owner's goals, in his words and in order of importance:

1. **Genuine understanding.** After a chapter the reader should hold a clear, neat **mental picture** of the idea,
   good enough to reason with, not just a definition.
2. **Explain it so "even a 5-year-old" can follow.** Assume a curious beginner. Nothing is "obvious".
3. **Learn through diagrams.** Use as many diagrams and animations as genuinely help. Any library is allowed.
4. **Read like a story.** Easy to follow, each step leads to the next, with clear examples, and analogies only where they truly make sense.
5. **No artificial length limit.** Pages can be long. Depth and clarity win, but never pad and never repeat yourself.
6. **Proper learning order.** Concepts appear only after what they depend on. Adding, splitting or reordering chapters is fine.

### Status (update this when it changes)

Every chapter in `curriculum.ts` is written (134 chapters). The course was reordered on 2026-12-23 so that nothing is used before it is taught.

| Part | Title | The question it answers | Chapters |
|---|---|---|---|
| A | Foundations | What are we running, and on what? | 19 |
| B | How a language model works | What does a chatbot do to write one word? | 11 |
| C | CPUs and GPUs | How does a real chip do that quickly? | 18 |
| D | Making models cheaper to run | Can the same model cost less? | 25 |
| E | Serving many people | How do we serve thousands of people? | 31 |
| F | Chips built for AI | What if the chip is designed around the math? | 17 |
| G | Datacenters | How do you build a machine from thousands of chips? | 6 |
| H | What comes next | What might replace all this? | 7 |

**Why this order.** Each part only uses ideas from earlier parts: the basics (A), what a language model computes (B), the chip that runs it (C),
making it cheaper (D), many users and many GPUs (E), special chips and compilers (F), datacenters (G), research (H).

**Rules that keep the order clear:**
- A chapter may only rely on chapters before it. If it must mention a later idea, explain it in one plain sentence.
- The first paragraph picks up from the previous chapter. The last line is `Next: <em>Exact title of the next chapter</em>, <why it comes next>.`
- One chapter at or near the end of a part ties it together (roofline, decode is memory-bound, one decode step on a GPU, fitting a model in 8 GB, design a deployment, co-design, total cost).
- After moving, renaming or adding a chapter run `node scripts/check-order.mjs` (add `--refs` to list every "last chapter", "Part D" and so on, and check each by eye).
- Chapter slugs never change. If a chapter moves to another lesson, add it to `movedChapters` in `curriculum.ts` so that old links and saved progress follow.

**Placeholder chapters** (listed in `curriculum.ts`, no file yet, shown as "being written"): none right now.

**Best reference chapters** (match their quality):
- `src/content/lessons/what-is-inference/neural-networks-from-zero.tsx`: the original quality bar
- `src/content/lessons/number-systems/hardware-cost-of-arithmetic.tsx`: step-through circuits, energy chart, simulation
- `src/content/lessons/transformer-anatomy/positional-encoding.tsx`: building an abstract idea from a concrete puzzle
- `src/content/lessons/attention-variants/multi-head-latent-attention.tsx`: a hard, modern topic made concrete with real dimensions
- `src/content/lessons/workload-analysis/roofline-model.tsx`: analogy → formula → interactive chart → real chips

---

## 2. Writing style

### The voice
- **Plain words, short sentences, active voice.** Talk to the reader ("you").
- **Define every term the first time it appears**, in one plain sentence. Use `<Term tip="…">` for a quick hover definition
  when the term is secondary.
- Warm and confident, never condescending, never hype. No "simply", "just", "obviously", "it's easy to see".
- Prefer concrete over abstract: "Llama 3 8B reads 16 GB of weights for every token" beats "decoding is bandwidth-intensive".

### Tell it as a story
Each section should answer the question the previous section raised, so the reader always knows *why* they are reading the next part.
A good chapter usually flows like this:

1. **Hook / problem**: a situation or puzzle the reader can feel ("a 70B model must read 140 GB to write one word. Why?").
2. **Everyday picture**: build intuition (with an analogy *only if it genuinely fits*).
3. **The precise idea**: the mechanism, step by step, usually with a step-through figure.
4. **A worked example with real numbers**: small enough to compute by hand.
5. **Scale it up to reality**: real models and real chips, with an interactive calculator.
6. **Consequences for inference / hardware**: why this matters for speed, memory and cost.
7. **Pitfalls and simplifications**: what the picture leaves out.
8. **Recap**, and **one sentence pointing to the next chapter**.

Connect chapters explicitly: "Recall from *The KV cache*…", "You will meet this again in the roofline chapter…".
Refer to other chapters by **title in italics**, not by URL.

### Analogies
- Use an analogy **only when it truly maps onto the mechanism**: the parts of the analogy correspond to parts of the system.
- One strong analogy beats three weak ones. Reuse a good one across chapters (the kitchen/pantry/chef picture for compute vs memory is established in Part A).
- When it matters, say **where the analogy breaks**.
- Put analogies in `<Analogy>` and the one picture to keep in mind in `<Picture>`.

### Numbers and math
- Every idea gets a **worked example** with actual numbers.
- Introduce formulas **after** the intuition, then immediately plug in real values.
- Use `<Tex>` inline and `<Tex block>` for display. Escape backslashes in JS strings: `"\\frac{a}{b}"`.
- Units always (GB, TB/s, TFLOP/s, ms, pJ). Use "about"/"roughly" for approximations.

### Accuracy (non-negotiable)
- Hardware and model numbers must be checked against a **primary source** (vendor datasheet, paper, official model card or config).
  If you cannot verify, say "roughly" or leave it out. Never invent citations.
- Label illustrative or made-up data as such in the caption ("weights are illustrative").
- Distinguish **dense vs sparse** FLOP/s and **peak vs achievable** bandwidth.

---

## 3. Chapter anatomy (what every chapter contains)

- **Opening paragraph(s)** (no heading): what this chapter is about, why it matters, what the reader will be able to do after.
- **4–8 `<h2>` sections** (these build the page outline in the right-hand rail). `<h3>` for sub-points.
- **5–9 figures**, at least one per key idea, mostly interactive. Every figure sits in `<Figure title="…" caption="…">`. The title is the claim the figure makes, in 3–7 plain words.
- **1–4 `<Analogy>` / `<Picture>` blocks** (only where they help).
- **1–3 `<Callout>`**: `idea` for the single biggest takeaway, `warn` for pitfalls or simplifications.
- **No quizzes or "Check yourself" cards in chapters.** Questions live on the practice pages.
- **`<Recap items={[…]}>`**: 4–6 one-sentence takeaways.
- **Last line**: one sentence naming the next chapter.

Do not start with an `<h1>`; the page renders the title and summary from `curriculum.ts`.

---

## 4. Visual design of diagrams and animations

### Principles
1. **Each figure teaches one idea.** If you can't say what the figure teaches in one sentence, split it or cut it.
2. **Interactive beats static.** Let the reader *do* something: drag, step, toggle, play. Make the effect of the action obvious.
3. **The caption tells the reader what to do and what to notice**: "Drag the batch size. Watch the dot cross the ridge."
4. **Show real numbers in the figure** (values in cells, live stats under the chart).
5. **No decorative diagrams.** A picture of a real object earns its place only when its parts are labelled and explained.
6. **Consistency across the course.** The same thing should look the same everywhere (see colour semantics).

### 3D pictures: what the real thing looks like
Use one for a physical object that the reader has probably never seen (a chip, a rack, a memory cell), or for an idea that is easier to see
in space (a loss valley, a map of words, a table worked on in tiles).
`<Picture3D scene="rack" title="…" caption="…" />` (from `@/components/kit/picture3d`) shows an image with numbered markers.
Tapping a marker, or its name, explains that part. The text stays outside the image, so it is readable on phones and by screen readers.

- Images are made with Blender: `pip install bpy` (Python 3.13), then `python scripts/render3d/scenes.py <name>`. Each takes about two minutes.
  Shared materials, light and camera live in `scripts/render3d/lib.py`, so every picture matches. `scripts/render3d/chip.py` makes the cut-open chip, and `ideas.py` holds
  the pictures of ideas. `scenes.py` runs those too.
- For a new one: write a scene function, try it small first (`<name> 640 10 /tmp/preview`), render it into `src/figures`, then add its words to `src/components/kit/scenes.ts`.
- Backgrounds are transparent, so one image works in light and dark. Nothing moves by itself. Four to seven markers, one or two short sentences each.
- Colours mean the same as in the drawings: clay = compute, green = memory, blue = cache, plum = switches, ochre = control or wires.
- Some pictures move when the reader drags them: they turn, or a slider steps them (a tray slides out, a cache fills). These are ready-made frames,
  not live 3D, so they stay detailed. List the scene in `MOVES` in `scenes.py`, run `scenes.py <name> 1100 16 public/3d frames`, and add `move(…)` to its words.
  Do this only when turning or stepping teaches something a still cannot. A frame takes about 25 seconds to render.
- Say when something is simplified or not to scale.

### Small shared drawings
`src/components/figures/{basics,serving,hardware}.tsx` holds about 50 short interactive drawings, one per section that had no picture.
Look there for a pattern to copy. Say in the caption when numbers are made up.

### Live 3D drawings in code
`Solid` (`src/components/kit/solid.tsx`) draws blocks in 3D on a canvas, with no 3D library. The reader drags it, or uses the arrow keys, to turn it.
Give it a list of blocks (corner, size, colour, optional cell lines) and short labels. `src/components/figures/solids.tsx` holds 17 of them.
Use it when the shape itself changes with a slider, such as a cache that grows or volumes drawn to scale. For a detailed picture of a real object, use `Picture3D`.
Keep it under about 600 blocks: draw a large grid as one block with `cells`.

### Anatomy figures: an idea as a machine
The Anatomy skill (`.claude/skills/anatomy`) draws an idea as a solid machine whose working *is* the idea: a neuron as a balance, training as knobs that an error rod turns.
All of lesson 1 uses it: 17 figures in `src/components/figures/anatomy/`. Read the skill's `craft.md` before drawing a new one.

- `src/components/iso/` holds copies of the skill's `iso-kit.ts`, `lathe.mjs` and `iso.css`, plus our own `parts.ts` (bench, screws, knobs, slabs), `scene.tsx` (`Scene`, `Art`, `Name`, `useClip`) and
  `site.css`, which maps the skill's colours to the theme. Do not edit the copies.
- Put it in a `Plate`. Ink and paper for the machine; colour only for the thing being explained; ochre for the one part to watch.
- The numbers must be real: the same small model moves the parts and writes the sentence below.
- Unlike the skill's own examples, nothing moves until the reader acts, and parts are named with `Name`, which stays readable on a phone.
- Use one when a machine makes the mechanism clearer than a chart would. Do not replace a figure that already works.

### Plates: large hands-on drawings
The first two chapters of Foundations use this for whole hands-on drawings. Every other `Figure` shares its look: a claim as the title,
the caption inside the card, flat coloured shapes without outlines, dark pill buttons (`pill`), ink sliders. Use the kit parts and you get it for free.
It replaced a first version that copied eight example drawings, each in its own loud colour. Three ideas matter more than the look:

1. **One running example per lesson, and make it real.** These chapters share a tiny digit-reading network (`src/lib/digit-net`,
   910 parameters) that runs and trains in the browser. The reader's own drawing (`useDigit`) follows them through every figure and into the next chapter.
2. **Touch the thing itself.** Drag the arrow, the ball or the flag; click the answer to ask "why not?". Use a slider only when there is nothing to grab.
3. **Fewer, stronger figures.** Each one makes a single claim, and the claim is its title. If the text already says it, cut the figure.

A `Plate` (`src/components/kit/plate.tsx`) has a claim as its title, one large drawing, few buttons, and one live sentence about what just happened.
It replaces `Figure`, so it needs no caption. One visual language, built from theme variables only:
- **Ink darkness = size of a value** (`ink`), like ink on paper.
- **Clay = positive, blue = negative** (`sign`, `POS`, `NEG`), for weights and votes.
- **Ochre = look here** (`LOOK`): the marked row, the ball, the correction. One thing at a time.

`Draw` lays an SVG out in real pixels at the current width, so labels stay 12 px or larger on a phone. `Cells` draws a grid of values,
`NetView` draws the whole digit network, and `useEase` animates numbers and respects reduced motion.

### Which figure for which job
| Teaching job | Use |
|---|---|
| A process with ordered steps (an algorithm, a request's journey, a circuit) | `Stepper`: one SVG rendered per step, with captions |
| A trade-off or "what if" | `Slider`(s) driving a chart plus `Stats` tiles |
| Comparing 2–4 alternatives | `Choice` (segmented control) or `Tabs` |
| Comparing magnitudes | `Bars` (use `log` when values span orders of magnitude, and say so) |
| Data flow / movement | SVG with `motion` + `Packet` / `usePlay` (one-shot, user-triggered) |
| Matrices / tensors / grids | `MatrixGrid` with highlighted cells and values |
| Timelines (latency, scheduling) | horizontal SVG bars on a time axis |
| Curves (roofline, distributions, scaling) | SVG paths with log axes where natural; a movable dot for "you are here" |

### Colour semantics (keep consistent)
Use **only** `palette.*` / CSS variables (they adapt to light, dark and sepia themes). Never hex codes.

| Tone | Typical meaning |
|---|---|
| `clay` (terracotta) | the main subject / output / compute / "this one" highlight |
| `blue` | inputs, data, memory capacity |
| `ochre` | memory traffic, bytes, waiting, prefill vs decode contrast |
| `sage` | good / positive / reuse / "fits" |
| `plum` | hidden state, internal machinery, ridge points, mental-picture boxes |
| `teal` | tools / external things / analogies |
| `muted`, `line`, `sunken` | axes, gridlines, inactive elements |

Green-vs-red for positive/negative weights; dim (`active={false}`, opacity ≈ 0.3) for things not involved in the current step.

### Layout and legibility rules
- SVG `viewBox` width **≤ 700** (usually 600–660). It scales to the column and must read on a **360 px phone**.
- SVG text **≥ 11 px** at viewBox scale; labels must not overlap lines, dots or each other.
- Put long explanatory text **below** the SVG in HTML (it wraps); keep SVG labels short.
- Stack sliders vertically (`<div className="space-y-2">`), never side by side.
- Always give `<Svg label="…">` a real description (it is the accessible name).

### Motion rules
- Animate with `motion/react` (`motion.rect`, `motion.g`, `animate={{…}}`, `initial={false}` for value-driven updates).
- **No autoplaying infinite loops.** Animations start on a user action (Play, Next, slider) or **once** when scrolled into view (`whileInView` / `useInView` with `once`).
- Keep transitions short (0.2–0.9 s). Motion must clarify what changed, not decorate.
- `prefers-reduced-motion` is handled globally in CSS; do not fight it.

### Technical gotchas
- **Hydration mismatches** (the page is statically pre-rendered):
  - Round computed coordinates and path strings with `.toFixed(1)` (floating-point results can differ between server and browser).
  - Never use `Math.random()` or `Date.now()` in render; use a seeded generator (e.g. an LCG) for "random" data.
- Chapter files start with `"use client";` and default-export a component returning a fragment.
- Define helper components in the chapter file. Only add something to the kit if several chapters need it, and only additively.

---

## 5. The authoring kit (`@/components/kit`)

Text and structure:
- `Callout({ kind?: "idea" | "warn" | "note", title?, children })`
- `Analogy({ title?, children })`: aside, "Think of it like this"
- `Picture({ title?, children })`: plum box, "Mental picture"
- All asides share one style (neutral panel, coloured left rule: clay key idea, ochre caution, blue analogy or mental picture). Don't build your own boxes; figures, tables and code share one card (`card` in kit/plate.tsx).
- `Recap({ items: ReactNode[], title? })`
- `Term({ tip, children })`: inline hover/tap definition
- `Tex({ children: string, block? })`, `Code({ children, title? })`, `DataTable({ head, rows })`, `Figure({ title, caption, children })`

Interaction:
- `Slider({ label, value, min, max, step?, onChange, format? })`
- `Choice({ options: {value,label}[], value, onChange, label? })`
- `Tabs({ tabs: {label, content}[] })`
- `Stepper({ steps: {title, text?}[], render: (step) => ReactNode, autoPlayMs? })`
- `Stats({ items: [label, value][] })`
- `Bars({ items: {label, value, tone?, note?}[], log?, format?, max? })`: animates on scroll into view
- `Packet({ points, play, duration?, delay?, tone?, r?, label? })` and `usePlay()` → `[count, button]`

SVG primitives:
- `Svg({ w, h, label, children })`: includes an `url(#arrow)` marker. On phones it keeps a readable size and scrolls sideways, so put the main point on the left
- `Box({ x, y, w, h, label?, sub?, tone?, fill?, active?, size? })`
- `Arrow({ x1, y1, x2, y2, active?, dashed?, tone? })`
- `Label({ x, y, children, anchor?, size?, tone?, bold? })`
- `MatrixGrid({ x, y, rows, cols, cell?, hl?: (r,c) => Tone | undefined, values?, label? })`
- `Picture3D({ scene, title, caption })` from `@/components/kit/picture3d`: a 3D picture with numbered markers
- `palette` (tone → CSS var), `type Tone`, `fmt(n, unit)` → "1.20T"

### Skeleton

```tsx
"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Figure, Slider, Stepper, Svg, Box, Arrow, Label, Tex, palette,
  Analogy, Picture, Recap, Stats, Choice, Bars, Callout } from "@/components/kit";

function MyDiagram() {
  const [n, setN] = useState(4);
  return (
    <div>
      <Svg w={640} h={220} label="What this diagram shows">{/* … */}</Svg>
      <div className="mt-3 space-y-2"><Slider label="Batch size" value={n} min={1} max={64} onChange={setN} /></div>
      <Stats items={[["Bytes moved", "16 GB"], ["Time", "4.8 ms"]]} />
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>Opening: the question this chapter answers and why it matters.</p>
      <h2>First idea</h2>
      <p>…</p>
      <Figure title="More X means less Y" caption="Drag X. Notice Y."><MyDiagram /></Figure>
      <Picture><p>The picture to keep in your head.</p></Picture>
      <Recap items={[<>…</>, <>…</>]} />
      <p>Next: …</p>
    </>
  );
}
```

---

## Practice questions

Every chapter has 10 multiple-choice questions (14 where a lesson has one chapter) in
`src/content/questions/<lesson-slug>.ts`, in chapter order and Easy, Medium, Hard inside a chapter. The right answer is
written first; the site moves it. A question's saved progress is keyed by lesson and title, so renaming a title resets it.
When you add or change a chapter, update its questions and run `node scripts/check-questions.mjs <lesson-slug>`.
The practice pages (`/practice`, list, quiz, doubts, due reviews, mock round) follow Pondr's.

---

## 6. Curriculum and file layout

- Course map: `src/content/curriculum.ts` (parts → lessons → chapters, with slug, title and one-line summary).
  You **may** add, rename, split or reorder chapters and lessons when it improves the learning order; keep slugs kebab-case,
  and keep existing slugs when a chapter keeps its topic (links and reading progress depend on them).
- Chapter file: `src/content/lessons/<lesson-slug>/<chapter-slug>.tsx`. A chapter listed without a file shows a placeholder.
- YouTube videos: list them in `src/content/videos.ts` (at most two per chapter) and place each with
  `<Watch id="…" />` (from `@/components/reader/Watch`) after the section it explains. Run `node scripts/check-videos.mjs`.
- The UI shell (`src/app`, `src/components/{shell,pages,ui,providers}`, `src/styles`) follows the **Pondr** design language and is
  maintained separately. **Content work must not change the shell or layout.**
- Reading typography comes from `.prose-lesson` in `src/styles/lesson.css` (serif body, h2 for outline).
- The reader (Pondr's) builds its outline, section jumps (N / P), in-chapter search (/) and highlights from the chapter's
  own `<h2>` / `<h3>` and text. Headings inside a `<figure>` or `<svg>` are left out of the outline. Add `data-no-outline`
  to a heading, or `data-no-highlight` to a block, to opt it out. Readers pick their own font, size, line height and line
  length, so diagrams must scale with the column width (an `Svg` with a viewBox already does).

---

## 7. Reference numbers (verified; extend as you verify more)

GPUs (dense tensor-core peaks, no sparsity):

| Chip | BF16/FP16 | FP8 | HBM | Bandwidth | Ridge (BF16) |
|---|---|---|---|---|---|
| A100 SXM 80GB | 312 TFLOP/s | n/a | 80 GB | 2.04 TB/s | ≈ 153 FLOP/B |
| H100 SXM | ≈ 989 TFLOP/s | ≈ 1979 | 80 GB | 3.35 TB/s | ≈ 295 |
| H200 SXM | ≈ 989 | ≈ 1979 | 141 GB | 4.8 TB/s | ≈ 206 |
| MI300X | ≈ 1307 | ≈ 2615 | 192 GB | 5.3 TB/s | ≈ 247 |
| B200 (DGX) | ≈ 2250 | ≈ 4500 (FP4 ≈ 9000) | ≈ 180 GB | ≈ 8 TB/s | ≈ 281 |

Models:

| Model | Layers | d_model | Q heads | KV heads | Head dim | FFN | Vocab | Params |
|---|---|---|---|---|---|---|---|---|
| Llama 3 8B | 32 | 4096 | 32 | 8 | 128 | 14336 | 128256 | 8.03B |
| Llama 3 70B | 80 | 8192 | 64 | 8 | 128 | 28672 | 128256 | 70.6B |
| Llama 3.1 405B | 126 | 16384 | 128 | 8 | 128 | 53248 | 128256 | ≈ 405B |
| Mixtral 8x7B | 32 | 4096 | 32 | 8 | 128 | 14336 ×8 experts, top-2 | 32000 | 46.7B total / 12.9B active |
| DeepSeek-V3 | 61 | 7168 | 128 | MLA (latent 512 + RoPE 64) | 128 | MoE 256 routed + 1 shared, top-8 | | 671B total / 37B active |
| Qwen3-Next 80B | 48 (12 attention, 36 linear) | 2048 | | 2 | 256 | MoE 512 routed + 1 shared, top-10 | | 80B total / 3B active |
| Mamba 2.8B | 64 | 2560 (inner 5120) | none | none | | state 16 per channel, conv 4 | | 2.8B |

KV cache per token (FP16): Llama 3 8B ≈ 128 KiB, Llama 3 70B ≈ 320 KiB.

Energy per operation, 45 nm (Horowitz, ISSCC 2014): INT8 add 0.03 pJ, INT32 add 0.1, FP16 add 0.4, FP32 add 0.9,
INT8 mult 0.2, FP16 mult 1.1, INT32 mult 3.1, FP32 mult 3.7, SRAM 64-bit read 10 pJ (8 KB) / 20 (32 KB) / 100 (1 MB), DRAM 64-bit 1.3–2.6 nJ.

Rules of thumb used throughout: FLOPs per token ≈ 2 × parameters (+ attention term); decode time per token ≈ bytes read / bandwidth;
batch-B decode intensity ≈ B FLOP/byte in FP16.

---

## 8. Workflow

```bash
npm install
npm run dev                      # http://localhost:3000, leave running
npx tsc --noEmit                 # type-check (fast; run after every edit)
node scripts/figs.js <lesson>/<chapter>        # screenshot every figure to /tmp/shots, print console/hydration errors
node scripts/figs.js <lesson>/<chapter> dark   # same, dark theme
python3 scripts/sheet.py <lesson>__<chapter>   # one contact sheet of all figures → /tmp/shots/sheet-….png
npm run build                    # static export; stop the dev server first (they share .next)
```

The screenshot scripts need Playwright with Chromium (`require('playwright')`).

**Visually check every figure**: look at the screenshots and fix overlapping labels, clipped text, empty-looking initial states,
unreadable small text and any console error. Steppers only show step 1 in the screenshot; click through them by hand or temporarily set the initial step.

**Git:** work on a feature branch and open a PR to `main` per part (one PR per part keeps review easy). Do not commit `AGENTS.md`
(it is generated by `next dev` and ignored).

**Parallelising a part:** write a short brief (goals and rules from this file, the reader's prior knowledge, verified numbers),
then give each worker 3–4 chapters of one lesson. Workers edit only their own chapter files; the lead owns `curriculum.ts`,
the kit and the final visual pass and build.

---

## 9. Definition of done (per chapter)

- [ ] Reads like a story from a beginner's point of view; every term defined; no gaps in the learning order.
- [ ] 5–9 figures, each teaching one idea, mostly interactive, with "do this / notice that" captions.
- [ ] Analogies only where they truly fit; one `Picture` of the core mental model.
- [ ] Worked example with real numbers; real model/chip numbers verified and labelled.
- [ ] Recap, one-line pointer to the next chapter.
- [ ] Light and dark mode both look right; readable at phone width; no overlaps.
- [ ] `npx tsc --noEmit` clean; no console or hydration errors; `npm run build` passes.
