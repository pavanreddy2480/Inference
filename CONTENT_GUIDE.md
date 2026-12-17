# Writing a chapter

Each chapter is one file: `src/content/lessons/<lesson-slug>/<chapter-slug>.tsx`
(slugs come from `src/content/curriculum.ts`; do not edit that file). Default export a React component.
Study these finished examples first and match their quality and tone:

- `src/content/lessons/workload-analysis/roofline-model.tsx` (interactive chart with sliders)
- `src/content/lessons/autoregressive-decoding/kv-cache.tsx` (Stepper animation + calculator)

## Rules
- First line `"use client";`. Import blocks from `@/components/kit` (Callout, Tex, Code, Figure, DataTable, Slider, Tabs, Stepper, Svg, Box, Arrow, Label, MatrixGrid, palette, fmt). Animate with `motion/react`.
- Body is plain JSX inside a fragment: `<p>`, `<h2>`, `<h3>`, `<ul>`, `<strong>`. The page already renders the chapter title; start with a short framing paragraph, not an h1.
- **Goal: understanding.** One idea per chapter, 5–9 minutes of reading. Concise, not bloated. Define each term the first time. Build from intuition to numbers.
- **Every chapter needs at least one real diagram** (SVG via the kit), and an animation or interactive control wherever motion/parameters aid understanding (Stepper for processes, Slider for trade-offs). Put each in `<Figure caption="...">`. No decorative diagrams.
- Use concrete numbers (real models/chips, labelled approximate). Be accurate; if unsure of a figure, say "roughly" or leave it out. No invented citations.
- Use `<Callout>` sparingly (1–3 per chapter): `idea` for the one takeaway, `warn` for pitfalls/simplifications.
- Math with `<Tex>` / `<Tex block>`; escape backslashes inside JS strings (`"\\frac{a}{b}"`).
- Diagrams must work in light and dark mode: only use `palette.*` colours / CSS variables, never hex. Text inside SVG ≥ 11px at viewBox scale. Must be readable on a 360px-wide phone (keep viewBox widths ≤ 700).
- Respect motion preference implicitly: no autoplaying loops; Stepper's play is user-initiated.
- End by pointing at what the next chapter covers if useful, one sentence max.
- Verify with `npx tsc --noEmit`. Do NOT run `next build` or `next dev` (the lead builds). Do not touch files outside your chapters.

## Foundations standard (Part A) — overrides the length rules above
Pavan's direction for Foundations: write so that a complete beginner ("even a 5-year-old") builds a clear, neat
mental picture. No length limit; depth and clarity win over brevity, but never pad.
- Write it like a story: each section answers the question the previous one raised, so the reader always knows why they are reading the next part. Plain words, short sentences, a concrete worked example for every idea.
- Use an analogy only when it genuinely maps onto the idea (and say where it breaks down if that matters); never force one in just to have one.
- Build from an everyday picture → the precise idea → numbers on real hardware/models.
- A diagram or animation for every key idea (aim for 5–8 figures per chapter), each with a caption telling the reader what to do or notice.
- Extra blocks in the kit: `Analogy` (everyday comparison), `Picture` (the mental model to keep),
  `Term` (hover definition), `Quiz` (check yourself, 1–3 per chapter), `Recap` (end-of-chapter takeaways),
  `Bars` (animated bar comparison, optional log scale), `Stats`, `Choice` (segmented control), `Packet`/`usePlay` (one-shot data-flow animations).
- Reference chapter: `src/content/lessons/what-is-inference/neural-networks-from-zero.tsx`.
- Round any computed SVG coordinates (`toFixed(1)`) to avoid hydration mismatches.
- Hardware/model numbers must be checked against a primary source (vendor datasheet, paper, model card); write "about"/"roughly" where a figure is approximate.
