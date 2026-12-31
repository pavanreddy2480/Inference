"use client";
/** An RNN as a travelling press: one cell reads one word tile at a time, and rewrites the six pegs of h that it carries to the next word. */
import { useState } from "react";
import { Btn, Plate } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, k, kit, L } from "@/components/iso/parts";

/* The model is a real, tiny RNN: new h = keep positive(W · word + V · old h). Six numbers in h; the weights are made up. */
const WORDS = ["the", "cat", "sat", "on", "the", "mat"], SIZE = 6, range = (n: number) => Array.from({ length: n }, (_, i) => i);
const CODE: Record<string, number[]> = { the: [0.3, 0.9, 0.1], cat: [0.9, 0.2, 0.7], sat: [0.1, 0.7, 0.9], on: [0.8, 0.5, 0.1], mat: [0.4, 0.1, 1] };
const READ = [[0.8, -0.2, 0.3], [-0.3, 0.9, 0.2], [0.2, 0.3, 0.6], [0.7, 0.4, -0.4], [-0.2, 0.5, 0.5], [0.4, -0.3, 0.8]];
const KEEP = [[0.3, 0.4, 0, -0.2, 0.1, 0], [0, 0.2, 0.5, 0.1, -0.3, 0.2], [-0.4, 0, 0.3, 0.5, 0, 0.1], [0.1, -0.3, 0.2, 0.4, 0.4, 0], [0.5, 0, -0.2, 0, 0.3, 0.3], [0, 0.4, 0, -0.3, 0.2, 0.4]];
const STATES = WORDS.reduce<number[][]>((all, w) => { const h = all[all.length - 1]; return [...all, READ.map((row, i) => Math.max(0, row.reduce((a, v, j) => a + v * CODE[w][j], 0) + KEEP[i].reduce((a, v, j) => a + v * h[j], 0)))]; }, [range(SIZE).map(() => 0)]);
const MOST = Math.max(...STATES.flat());

const W = 640, H = 400;
const BENCH = box(-192, -70, 372, 140, 8);
const L0 = 50, START = -158, SILL = 9, HIGH = 6, HEAD = 42, TOWER = 76;
/** Where the machine stands for stop `i`: 0 is the dock, 1 to 6 are the words. */
const stopX = (i: number) => START + i * L0;
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [START - 12, -58, TOWER + 12]], W, H - 26, { pad: 8, headroom: 0, azimuth: 62, elevation: 32 });
const K = kit(P);
const TILE = { y: -8, d: 27, w: 44 }, LANE = 32;

/** A gate across the lane before each word. It sinks into its slot when the h it waits for has been written. */
const GATE = box(-1.8, LANE - 2, 3.6, 23, 0.6), UP = 12;
const gate = (h: number) => K.slab(GATE, 3, h, { tone: "hi", bevel: 0 });
const SLOTS = (x: number) => `<path class="iso-hole" d="${k.planOutline({ ...GATE, x: x - 2.4, w: 4.8 }, 3, P)}"/>`;
const BACK = (() => {
  const out = [K.bench(BENCH)];
  // two rails for the machine, on sleepers
  for (let x = -176; x <= 164; x += 20) out.push(K.slab(box(x, -62, 6, 44, 0.8), 0, 1.4, { tone: "lo", bevel: 0 }));
  for (const y of [-55, -28]) out.push(K.slab(box(-182, y, 352, 3.4, 0.8), 1.4, 2.6, { bevel: 0.3 }));
  for (const x of [-187, 170]) out.push(K.slab(box(x, -60, 5, 40, 1), 0, 9), K.screw(x + 2.5, -53, 9, 1.2), K.screw(x + 2.5, -27, 9, 1.2));
  // the sill with six beds for the words
  const sill = box(stopX(1) - 26, -12, 6 * L0 + 2, 35, 2);
  out.push(K.slab(sill, 0, SILL, { tone: "hi", bevel: 0.6 }), L(range(6).map((i) => k.planOutline(box(stopX(i + 1) - 23.4, TILE.y - 1.4, 46.8, 29.8, 2), SILL, P)).join(""), { tone: "lo" }));
  // the lane the h rack slides along
  out.push(K.slab(box(-188, LANE - 4, 358, 27, 2), 0, 3), L([LANE - 1, LANE + 20].map((y) => k.lineOnTop([-188, y], [170, y], 3, P)).join(""), { tone: "lo" }));
  for (const i of range(6)) out.push(SLOTS(stopX(i + 1) - L0 / 2));
  return out.join("");
})();
const tile = (w: string) => K.slab(box(-TILE.w / 2, TILE.y, TILE.w, TILE.d, 2), 0, HIGH, { tone: "hi", hue: "blue", bevel: 0.5 }) + k.faceTextSvg(k.topMatrix([0, TILE.y + 19], HIGH, P), w, { size: 17.5, tone: "hi", anchor: "middle" });
const TILES = WORDS.map(tile);
const socketX = (i: number) => stopX(i) - L0 / 2;

const blocks = (z: number, x0: number, y0: number, nx: number, ny: number, s: number) => range(nx * ny).map((i) => K.slab(box(x0 + (i % nx) * s, y0 + Math.floor(i / nx) * s, s - 1.4, s - 1.4, 0.8), z, 4.6, { tone: "hi", hue: "clay", bevel: 0 })).join("");
/** The machine, far part: a truck, the memory tower with all the weights on top, and a slot in its front. */
const TOWER_ART = (() => {
  const c = box(-19, -58, 38, 32, 2), out: string[] = [];
  for (const y of [-53, -26]) for (const x of [-15, 7]) out.push(K.slab(box(x, y - 2.4, 9, 5, 2), 3, 5, { bevel: 0 }));
  out.push(K.slab(box(-22, -61, 44, 42, 2), 6, 5, { tone: "hi" }), K.slab(c, 11, TOWER - 11, { tone: "hi", bevel: 0.8 }));
  out.push(`<path class="iso-hole" d="${K.pane("left", -26, -16, 16, 23, 33)}"/>`, L([18, 23, 28, 33, 38, 43].map((z) => K.pane("right", 19, -52, -32, z, z + 2)).join(""), { tone: "lo" }));
  out.push(K.slab(box(-17, -56, 34, 28, 1.5), TOWER, 2.4, { tone: "mid" }), blocks(TOWER + 2.4, -15, -54.4, 4, 3, 7.8));
  return out.join("");
})();
const TRAY = K.slab(box(-15.5, -26, 31, 25, 1), 0, 2, { tone: "hi", bevel: 0 }) + blocks(2, -14, -25, 4, 3, 7.4);
/** The cell: an arm from the tower, and the press head above the word. */
const ARM = K.slab(box(-7, -26, 14, 20, 1), HEAD + 12, 7, { tone: "hi" }) + D([[-3.5, -20], [3.5, -20]].map(([x, y]) => K.at([x, y, HEAD + 19])), { size: 0.6 });
const CELL = (() => {
  const c = box(-22, -9, 44, 28, 2.4), out = [K.slab(k.insetPlan(c, 3), HEAD - 3, 3), K.slab(c, HEAD, 17, { tone: "hi", bevel: 0.8 })];
  out.push(...k.corners(c, 4).map(([x, y]) => K.screw(x, y, HEAD + 17, 1.3)), K.post(0, 5, 6, HEAD + 17, 2), K.knurled(0, 5, 4.6, HEAD + 19, 4, 20));
  out.push(k.faceTextSvg(k.sideMatrix([0, 19], HEAD + 4, P, "left"), "cell", { size: 14, tone: "hi", anchor: "middle" }));
  return out.join("");
})();
/** The rack that carries h: always six pegs, one per number. */
const RACK = K.slab(box(-26, LANE, 48, 18, 2), 3, 5, { tone: "hi", bevel: 0.6 }) + `<path class="iso-hole" d="${range(SIZE).map((i) => k.ring(-14 + i * 6.2, LANE + 9.5, 3, 8, P, 16)).join("")}"/>` + D([-23.5, 19.5].map((x) => K.at([x, LANE + 15.5, 8])), { size: 0.6 });
const pegs = (h: number[]) => range(SIZE).map((i) => K.post(-14 + i * 6.2, LANE + 9.5, 2.6, 8, 1.2 + (h[i] / MOST) * 17, { tone: "hi", hue: "ochre" })).join("");
/** The bracket that takes the rack along with the cell. It gets shorter as the cell presses down. */
const hitch = (down: number) => K.slab(box(-13, LANE + 1, 3, 3, 0.6), 8, HEAD - 5 - down, { bevel: 0, tone: "hi" }) + K.slab(box(-13, 19, 3, LANE - 15, 0.6), HEAD - down, 3, { bevel: 0, tone: "hi" });

const MS = { step: 2800, run: 900 };
export function OneWordAtATime() {
  const [run, setRun] = useState({ from: 0, to: 0, ms: 0, key: 0 });
  const t = useClip(run.key, run.ms), busy = t < 1, span = run.to - run.from;
  // `s` words are finished; `q` runs from 0 to 1 while the machine works on the next one
  const p = run.from + span * t, s = busy ? Math.min(run.to - 1, Math.floor(p)) : run.to, q = busy ? p - s : 0;
  const move = stage(q, 0.08, 0.3), slide = stage(q, 0.32, 0.46) - stage(q, 0.86, 0.98), press = stage(q, 0.48, 0.58) - stage(q, 0.74, 0.84), write = stage(q, 0.56, 0.74);
  const x = stopX(s) + (busy ? L0 * move : 0), h = STATES[s].map((v, i) => +(v + ((STATES[s + 1] ?? STATES[s])[i] - v) * write).toFixed(2));
  const fetched = s + (q > 0.46 ? 1 : 0), covered = s + (write >= 1 ? 1 : 0), go = (from: number, to: number, ms: number) => setRun({ from, to, ms, key: run.key + 1 });
  const at = (dx: number, dy = 0, dz = 0) => k.translateAlong(P, [dx, dy, dz]), shut = (i: number) => (i <= s + 1 ? 0 : i === s + 2 && busy ? 1 - stage(q, 0.78, 0.94) : 1);
  const text = (n: number) => `“${WORDS.slice(0, n).join(" ")}”`, word = WORDS[s] ?? "";
  return (
    <Plate title="The next word waits for h"
      controls={<><Btn main disabled={busy || s === 6} onClick={() => go(s, s + 1, MS.step)}>Next word</Btn><Btn disabled={busy || s === 6} onClick={() => go(s, 6, MS.run * (6 - s))}>Run all</Btn><Btn disabled={busy || s === 0} onClick={() => go(0, 0, 0)}>Start over</Btn></>}
      say={busy ? <><b>Step {s + 1}: read “{word}”.</b> {span > 1 ? "The same cell goes from word to word, and every stop reads the weights from memory again." : q < 0.32 ? <>The old h {s ? `covers ${text(s)}` : "is all zeros"}. The cell takes it along to the next word.</> : <>The cell multiplies the word and the old h by its weights (two small matrix-vector multiplies), and writes the new h over the old one.</>}</>
        : s === 0 ? <><b>h is the running summary, and it starts at zero.</b> It has six numbers here, one per gold peg, and all six are flat. Real ones are longer, and these weights are made up.</>
        : s === 6 ? <><b>h now covers {text(6)}, and it is still six numbers.</b> That took six steps in a row, and the weights were read from memory {s} times, each time for one word.</>
        : <><b>h now covers {text(s)}, and it is still six numbers.</b> {s === 4 ? "Step 5 reads “the” again, but its result will differ from step 1, because it also starts from this h." : <>Step {s + 1} starts from this h, so it had to wait for step {s} to finish. The gates further on stay shut, and a second cell could not get past them.</>}</>}>
      <Scene w={W} h={H} label={`Six word tiles in a row: ${WORDS.join(", ")}. One press, the cell, travels along them and carries a rack of six pegs, h. ${covered ? `h covers ${text(covered)}` : "h is all zeros"}. The weights were read from memory ${fetched} time${fetched === 1 ? "" : "s"}.`}>
        {(f) => <>
          <Art html={BACK} />
          <Art html={TOWER_ART} transform={at(x)} />
          {TILES.map((art, i) => <Art key={i} html={art} transform={at(stopX(i + 1), 0, SILL - (i < s ? 4 : i === s ? 4 * press : 0))} />)}
          {slide > 0.01 && <Art html={TRAY} transform={at(x, 24.6 * slide, 24 - 6 * press)} />}
          <Art html={ARM} transform={at(x)} />
          <Art html={CELL} transform={at(x, 0, -9 * press)} />
          <Art html={RACK + hitch(+(9 * press).toFixed(1)) + pegs(h)} transform={at(x)} />
          {range(6).map((i) => shut(i + 1) > 0.04 && <Art key={i} html={gate(+(UP * shut(i + 1)).toFixed(1))} transform={at(socketX(i + 1))} />)}
          <Name at={[606, 122]} f={f} dy={-36} a="end" c="var(--clay)">Weights read: {fetched}</Name>
          <Name at={[12, K.at([-120, 70, -16])[1]]} f={f} dy={32} a="start" c="var(--ochre)">h: always 6 numbers</Name>
          <Name at={K.at([80, 70, -16])} f={f} dy={34}>{s < 5 ? "Gates wait for h" : "All gates open"}</Name>
        </>}
      </Scene>
    </Plate>
  );
}
