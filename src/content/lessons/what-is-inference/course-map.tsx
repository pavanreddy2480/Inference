"use client";
import Link from "next/link";
import { useState } from "react";
import { Callout, Figure, Picture, Recap, Stepper, Svg, Box, Arrow, Label, palette, type Tone } from "@/components/kit";
import { flatChapters, partColor, parts } from "@/content/curriculum";

const tint = (c: string, p = 14) => `color-mix(in srgb, ${c} ${p}%, transparent)`;

/** The question each part answers, and what it needs from the parts before it. */
const STORY: Record<string, { q: string; why: string }> = {
  A: { q: "What are we running, and what are we running it on?", why: "Starts from zero. Nothing is assumed." },
  B: { q: "What does a chatbot do to write one word?", why: "Needs the multiply-add, matrices and the speed limits from Part A." },
  C: { q: "How does a real chip do that work quickly?", why: "Needs to know the work (B) before we can speed it up." },
  D: { q: "Can the same model cost less to run?", why: "Needs to know what costs time on a real chip (C). Then every trick has a clear target." },
  E: { q: "How do we serve thousands of people at once?", why: "Needs one model running well on one GPU (C and D) before we add users and machines." },
  F: { q: "What if we design the chip around the math?", why: "Needs to know where a GPU spends its time, so that we can see what a special chip saves." },
  G: { q: "How do you build a machine out of thousands of chips?", why: "Needs the single chip (C and F) and the way work is split across GPUs (E)." },
  H: { q: "What might replace all of this?", why: "Needs the problem that keeps coming back in every part: moving data costs more than math." },
};

function CourseMap() {
  const [sel, setSel] = useState("A");
  const p = parts.find((x) => x.id === sel)!;
  const color = partColor(p);
  return (
    <div className="font-sans">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {parts.map((x) => {
          const on = x.id === sel;
          return (
            <div key={x.id}>
              <button type="button" aria-pressed={on} onClick={() => setSel(x.id)} className="h-full w-full rounded-xl border p-3 text-left transition"
                style={{ borderColor: on ? partColor(x) : palette.line, background: on ? tint(partColor(x)) : "transparent" }}>
                <span className="block text-xs font-semibold" style={{ color: partColor(x) }}>Part {x.id}</span>
                <span className="mt-0.5 block text-sm leading-snug text-ink">{x.title}</span>
              </button>
            </div>
          );
        })}
      </div>
      <div className="mt-3 rounded-xl p-4" style={{ background: tint(color, 10) }}>
        <div className="font-semibold text-ink">{STORY[sel].q}</div>
        <div className="mt-1 text-sm text-soft"><strong>Why here:</strong> {STORY[sel].why}</div>
        <div className="mt-3 space-y-1 text-sm">
          {p.lessons.map((l, i) => (
            <div key={l.slug} className="flex gap-2">
              <span className="w-5 shrink-0 text-right text-muted">{i + 1}.</span>
              <span className="min-w-0"><Link href={`/lesson/${l.slug}/`} className="font-medium text-ink">{l.title}</Link> <span className="text-muted">{l.summary}</span></span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const STEPS = [
  { title: "A network is a pile of numbers", text: "A trained model is billions of numbers called weights. Running it means multiplying your input by those numbers and adding up. That is Part A." },
  { title: "It writes one small piece at a time", text: "To answer you, a chatbot runs the whole pile of numbers once for every piece of a word. That is Part B." },
  { title: "Every run reads all the numbers from memory", text: "The chip can multiply faster than its memory can hand over the numbers. So the chip often stands and waits. That is Part C." },
  { title: "So we shrink, share and split", text: "Use smaller numbers (Part D), let many people share one read, and split the model over several chips (Part E). Or build a different chip (Parts F, G and H)." },
];
function Story() {
  const items: [string, string, Tone][] = [["weights", "billions of numbers", "clay"], ["memory", "holds them", "ochre"], ["chip", "multiplies and adds", "blue"], ["one token", "a piece of a word", "sage"]];
  return (
    <Stepper steps={STEPS} render={(s) => (
      <Svg w={640} h={176} label="Weights sit in memory, travel to the chip, and one token comes out">
        {items.map(([a, b, t], i) => <Box key={a} x={12 + i * 160} y={56} w={128} h={58} label={a} sub={b} tone={t} active={s === 0 ? i === 0 : s === 1 ? i !== 1 : true} />)}
        {[0, 1, 2].map((i) => <Arrow key={i} x1={142 + i * 160} y1={85} x2={170 + i * 160} y2={85} active={s >= 2 || (s === 1 && i === 2)} tone={s === 2 && i === 1 ? "clay" : "muted"} />)}
        {s === 1 && <Label x={556} y={140} size={13} tone="sage" bold>again, for every token</Label>}
        {s === 2 && <Label x={316} y={36} size={13} tone="clay" bold>the slow part is this road</Label>}
        {s === 3 && <><Label x={76} y={140} size={13} tone="clay" bold>shrink (D)</Label><Label x={316} y={36} size={13} tone="ochre" bold>share and split (E)</Label><Label x={396} y={140} size={13} tone="blue" bold>new chips (F, G, H)</Label></>}
      </Svg>
    )} />
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        You type a question to a chatbot and an answer appears, word by word. Somewhere, a computer did an enormous amount of work to make that happen. This course explains all of it, from a single multiplication up to a building full of chips.
      </p>
      <p>
        <strong>AI inference</strong> means using a model that has already been trained. Not teaching it, only using it. Before we take the first step, here is the whole path, so that you always know where you are and why.
      </p>

      <h2>The whole story in four steps</h2>
      <p>If you remember only one thing from this page, make it this story. Everything else in the course fills in the details.</p>
      <Figure title="The whole course in one picture" caption="Step through the story. Notice which part of the picture each step is about. The road between memory and chip will come back in almost every chapter.">
        <Story />
      </Figure>

      <h2>The path, part by part</h2>
      <p>
        The course has {parts.length} parts. Each part answers one question, and each one only uses ideas from the parts before it. A part is made of lessons, and a lesson is made of chapters. There are {flatChapters.length} chapters, and each chapter is one idea.
      </p>
      <Figure title="Eight parts, one question each" caption="Press a part to see its question, why it comes at that point, and its lessons in reading order.">
        <CourseMap />
      </Figure>
      <Picture>
        <p>
          Picture learning about a restaurant. First you learn what cooking is and what a kitchen contains (A). Then you follow one recipe (B). Then you watch a fast professional kitchen make it (C). You look for ways to make the same dish with less (D).
          You open the doors to a crowd (E). You design a kitchen for that one dish (F), build a whole food factory (G), and finally ask whether food could be made in a completely different way (H).
        </p>
      </Picture>

      <h2>How to read it</h2>
      <ul>
        <li><strong>In order, if this is new to you.</strong> Every chapter starts from where the last one stopped, and its final line says what comes next.</li>
        <li><strong>Parts A and B are the base.</strong> Do not skip them. Together they explain what the work is and why it is slow.</li>
        <li><strong>Part H can wait.</strong> It is about research, and nothing else depends on it. Part G is also safe to leave until you are curious about datacenters.</li>
        <li><strong>Play with the figures.</strong> Almost every one can be dragged, pressed or stepped through. The caption tells you what to try and what to notice.</li>
        <li><strong>Do the small sums.</strong> Each big idea is worked out once by hand with tiny numbers. Follow it with a pencil and the big version will make sense.</li>
      </ul>
      <Callout title="Two questions to carry with you">
        Whatever you are reading, ask: <strong>how much math is there to do</strong>, and <strong>how many bytes have to move</strong>? Nearly every idea in this course makes one of those two smaller.
      </Callout>

      <Recap items={[
        <>Inference is using a trained model. This course follows it from one multiplication to a datacenter.</>,
        <>A chatbot runs the whole model once for each small piece of text, and mostly waits for memory.</>,
        <>The order is: the basics (A), the model (B), the chip (C), making it cheaper (D), serving many people (E), special chips (F), datacenters (G), and the future (H).</>,
      ]} />
      <p>Next: <em>A neural network from zero</em>, because before we can run a model we need to see what one is.</p>
    </>
  );
}
