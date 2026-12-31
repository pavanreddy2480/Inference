"use client";
/** SIMD as an adding press: one instruction card drives one bar, and every head on the bar adds its own pair of numbers. */
import { useState } from "react";
import { Btn, Plate } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, k, kit, L } from "@/components/iso/parts";

/* The two lists of the chapter, and how many instructions the sixteen additions take with this many lanes. */
const N = 16, A = Array.from({ length: N }, (_, i) => i + 1), B = Array.from({ length: N }, (_, i) => (i * 3) % 7), SUM = A.map((v, i) => v + B[i]);
const LANES = [1, 2, 4, 8, 16], needs = (lanes: number) => N / lanes;

const W = 640, H = 384;
const BENCH = box(-186, -44, 362, 108, 7);
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-180, -36, 104]], W, H, { pad: 8, headroom: 6, azimuth: 70 });
const K = kit(P);
const PITCH = 20, X0 = -160, X1 = X0 + N * PITCH, midX = (i: number) => X0 + (i + 0.5) * PITCH;
const WALL = -30, BASE = 24, TALL = 16.5, GAP = 5, A_Z = BASE + TALL + GAP, HEAD = A_Z + TALL + 5, DOWN = 10, OUT = 7, TOP = 104;
const TRACK = { y: 35, d: 24, z: 3 }, SLOT = 16.6, HOPPER = -166, READ = -136, slotX = (i: number) => -106 + i * SLOT;

const digits = (x: number, y: number, z: number, v: string | number) => k.faceTextSvg(k.sideMatrix([x, y], z, P, "left"), String(v), { size: 15, tone: "hi", anchor: "middle" });
/** A number block. Its front face is a pale window, so the digits stay easy to read. */
const block = (x: number, y: number, d: number, v: number, hue: "blue" | "sage") => K.slab(box(x - 9, y, 18, d, 1), 0, TALL, { tone: "hi", hue, bevel: 0 })
  + `<path d="${K.pane("left", y + d, x - 8, x + 8, 1.2, TALL - 1.2)}" style="fill:color-mix(in srgb,var(--${hue === "blue" ? "ink-blue" : "sage"}) 24%,var(--card));stroke:none"/>` + digits(x, y + d, 3.4, v);

const BACK = (() => {
  const out = [K.bench(BENCH)], wall = box(X0 - 4, WALL - 6, N * PITCH + 8, 6, 1);
  out.push(K.slab(box(X0 - 8, WALL - 9, N * PITCH + 16, 14, 2), 0, 3), K.slab(wall, 3, TOP - 5, { tone: "hi", bevel: 0.6 }));
  // one groove for each pair of numbers, and the two rails the carriage rolls on
  out.push(L(A.map((_, i) => K.pane("left", WALL, midX(i) - 1.4, midX(i) + 1.4, BASE, 74)).join(""), { tone: "lo" }));
  for (const z of [83, 95]) out.push(K.slab(box(X0 - 4, WALL, N * PITCH + 8, 2.4, 0.5), z, 3, { bevel: 0.3 }));
  return out.join("");
})();
const column = (x: number, letters: boolean) => {
  const b = box(x, WALL - 8, 15, 28, 1.6), out = [K.slab(k.insetPlan(b, -1.5), 0, 4), K.slab(b, 4, TOP - 4, { tone: "hi", bevel: 0.6 }), K.slab(k.insetPlan(b, -1), TOP, 3, { tone: "hi" })];
  for (const [a, c] of k.corners(b, 4)) out.push(K.screw(a, c, TOP + 3, 1.1));
  if (letters) out.push(digits(x + 7.5, WALL + 20, A_Z + 3, "a"), digits(x + 7.5, WALL + 20, BASE + 3, "b"));
  else out.push(L([20, 25, 30, 35].map((z) => K.pane("right", x + 15, WALL - 2, WALL + 14, z, z + 2)).join(""), { tone: "lo" }), D([K.at([x + 15, WALL + 6, 90])], { size: 0.8 }));
  return out.join("");
};
const LEFT = column(X0 - 19, true), RIGHT = column(X1 + 4, false);
/** The long housing that adds. The number blocks stand on it and the sums leave through its front. */
const HOUSE = (() => {
  const b = box(X0 - 3, WALL, N * PITCH + 6, OUT - WALL, 1.4), out = [K.slab(b, 3, BASE - 3, { tone: "hi", bevel: 0.5 })];
  out.push(`<path class="iso-hole" d="${A.map((_, i) => K.pane("left", OUT, midX(i) - 9, midX(i) + 9, 3.4, 20)).join("")}"/>`);
  out.push(K.slab(box(X0 - 3, OUT, N * PITCH + 6, 18, 1.4), 0, 3, { bevel: 0.4 }));
  return out.join("");
})();
const A_BLOCK = A.map((v, i) => block(midX(i), WALL + 0.4, 10, v, "blue")), B_BLOCK = B.map((v, i) => block(midX(i), WALL + 0.4, 10, v, "blue"));
const sum = (i: number, out: number) => block(midX(i), OUT, 13 * out, SUM[i], "sage");
const SUMS = SUM.map((_, i) => sum(i, 1));
/** Low fences on the sum tray: everything between two fences came from one instruction. */
const FENCE = LANES.map((n) => Array.from({ length: N / n + 1 }, (_, g) => K.slab(box(X0 + g * n * PITCH - 1, OUT + 13.4, 2, 4, 0.4), 3, 4, { tone: "hi", bevel: 0 })).join(""));

/* The carriage rolls on the wall. The bar hangs from it on two rods and carries one head for each lane. */
const ARM_Y = WALL + 5.4, CARRIAGE = K.slab(box(-15, WALL + 2.4, 30, 3, 1), 80, 21, { tone: "hi" }) + k.corners(box(-15, 0, 30, 21, 0), 4).map(([x, z]) => D([K.at([x, WALL + 5.4, 80 + z])], { size: 0.8 })).join("") + K.slab(box(-10, WALL + 3, 20, 8, 1.2), 88, 7, { tone: "hi" });
const rods = (down: number) => [-6, 6].map((x) => K.post(x, ARM_Y + 1.4, 1.5, HEAD + 14 - down, 88 - HEAD - 14 + down, { crease: "none" })).join("");
const BAR = LANES.map((n) => {
  const out: string[] = [], at = (i: number) => (i - (n - 1) / 2) * PITCH;
  for (let i = 0; i < n; i++) out.push(K.slab(box(at(i) - 7.5, ARM_Y - 4, 15, 9, 1), HEAD, 3.4, { tone: "hi", hue: "clay", bevel: 0 }), K.post(at(i), ARM_Y + 0.6, 2.8, HEAD + 3.4, 4.6, { tone: "hi" }));
  const b = box(-n * PITCH / 2 + 1, ARM_Y - 3.4, n * PITCH - 2, 8, 1.4);
  out.push(K.slab(b, HEAD + 8, 6, { tone: "hi", bevel: 0.6 }), D(Array.from({ length: n }, (_, i) => K.at([at(i), ARM_Y + 4.6, HEAD + 11])), { size: 0.8 }));
  return out.join("");
});

/* The instruction track: a deck of cards, a reader that is a bridge over the track, and a tray that keeps every card that was read. */
const TRACK_ART = (() => {
  const { y, d, z } = TRACK, out = [K.slab(box(-176, 25, 44, 3, 0.8), 0, 3), K.slab(box(-176, -12, 3, 38, 0.8), 0, 3), K.slab(box(READ - 2, 25, 4, 12, 0.8), 0, 3)];
  out.push(K.slab(box(-180, y - 2, 344, d + 4, 2), 0, z, { tone: "hi", bevel: 0.5 }), L(Array.from({ length: N }, (_, i) => k.planOutline(box(slotX(i) - 7.6, y + 1, 15.2, d - 2, 1), z, P, 2)).join(""), { tone: "lo" }));
  out.push(...[0, 1, 2].map((i) => K.slab(box(HOPPER - 7, y + 2, 14, d - 4, 1), z + i * 1.4, 1.4, { tone: "hi", hue: "ochre", bevel: 0 })));
  return out.join("");
})();
const CARD = K.slab(box(-7, TRACK.y + 2, 14, TRACK.d - 4, 1), 0, 1.6, { tone: "hi", hue: "ochre", bevel: 0 }) + `<path class="iso-line" data-tone="hi" data-free="true" d="${k.lineOnTop([-4, 47], [4, 47], 1.6, P)}${k.lineOnTop([0, 42], [0, 52], 1.6, P)}" style="stroke-width:1.8"/>`;
const READER = (lit: boolean) => { const { y, d, z } = TRACK, b = box(READ - 7, y - 2, 14, d + 4, 1.4); return K.slab(box(READ - 7, y + d - 1, 14, 3, 0.8), z, 4) + K.slab(b, z + 4, 5, { tone: "hi", bevel: 0.5 }) + K.post(READ, y + 6, 2.4, z + 9, 1.8, { tone: "hi", lit }) + L(k.planOutline(box(READ - 4, y + 12, 8, 10, 0.8), z + 9, P), { tone: "lo" }); };
const READERS = [READER(false), READER(true)], READER_FAR = K.slab(box(READ - 7, TRACK.y - 2, 14, 3, 0.8), TRACK.z, 4);

const s = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
export function WideStamp() {
  const [pick, setPick] = useState(2);
  const [run, setRun] = useState({ from: 0, to: 0, go: 0 });
  const lanes = LANES[pick], all = needs(lanes), steps = run.to - run.from;
  const t = useClip(run.go, steps > 1 ? Math.max(1500, 375 * steps) : 2200), busy = t < 1, T = run.from + steps * t;
  const n = Math.min(Math.floor(T), all - 1), u = T - n, over = run.to === all;
  const go = (to: number) => setRun({ from: run.to, to, go: run.go + 1 });
  const choose = (i: number) => { setPick(i); setRun({ from: 0, to: 0, go: run.go }); };
  // one instruction: the card goes under the reader, the bar comes down, the sums come out, the card joins the read ones, the carriage moves on
  const feed = stage(u, 0, 0.22), down = DOWN * (stage(u, 0.24, 0.42) - stage(u, 0.6, 0.74)), born = stage(u, 0.42, 0.6), leave = stage(u, 0.66, 0.86), roll = n < all - 1 ? stage(u, 0.76, 1) : 0;
  const barX = X0 + (n + 0.5 + roll) * lanes * PITCH, group = (i: number) => Math.floor(i / lanes), read = n + (u > 0.66 ? 1 : 0), finished = Math.min(all, Math.floor(T + 0.001));
  const drop = (i: number) => (group(i) < n ? GAP : group(i) === n ? Math.max(0, Math.min(GAP, u > 0.42 ? GAP : down - 5)) : 0);
  const last = run.to - 1, first = last * lanes, pairs = s(lanes, "pair");
  const width = lanes === 8 ? " Eight lanes of 32-bit numbers need a 256-bit register." : lanes === 16 ? " Sixteen lanes of 32-bit numbers need a 512-bit register." : "";
  return (
    <Plate title="One instruction, one press, many additions"
      controls={<><span role="group" aria-label="Lanes" className="flex w-full flex-wrap items-center gap-2"><span className="mr-1 w-full text-[0.95rem] text-soft sm:w-auto">Lanes:</span>{LANES.map((v, i) => <Btn key={v} on={pick === i} disabled={busy} label={s(v, "lane")} onClick={() => choose(i)}>{v}</Btn>)}</span>
        <Btn main disabled={busy || over} onClick={() => go(run.to + 1)}>Next instruction</Btn><Btn disabled={busy || over} onClick={() => go(all)}>Add all 16 pairs</Btn>{run.to > 0 && <Btn disabled={busy} onClick={() => choose(pick)}>Start over</Btn>}</>}
      say={busy ? <><b>Instruction {n + 1}.</b> The reader reads one card, and the bar comes down once. {lanes === 1 ? "The one head adds one pair." : `All ${lanes} heads do the same thing, each to its own pair.`}</>
        : over ? <><b>16 additions took {s(all, "instruction")}.</b> {lanes === 1 ? "Every pair needed its own card, and each card has to be fetched and decoded. Now try more lanes." : <>With one lane they take 16, so this is {lanes} times fewer to fetch and decode.</>}{width}</>
        : run.to === 0 ? <><b>{s(lanes, "lane")}: one card adds {pairs}.</b> {lanes === 1 ? "The bar carries a single head." : `The bar carries ${lanes} heads that can only move together.`} Each head adds the number in row a to the number below it in row b.{width}</>
        : <><b>{A[first]} + {B[first]} = {SUM[first]}</b>{lanes > 1 && <>, {lanes > 2 && "and so on up to "}<b>{A[first + lanes - 1]} + {B[first + lanes - 1]} = {SUM[first + lanes - 1]}</b></>}. One card, {s(lanes, "sum")}. So far {s(run.to, "instruction")} for {s(run.to * lanes, "addition")}.</>}>
      <Scene w={W} h={H} label={`A press with ${s(lanes, "adding head")} on one bar over two rows of sixteen numbers. ${s(finished, "instruction")} read, ${finished * lanes} of 16 sums made${finished ? `: ${SUM.slice(0, finished * lanes).join(", ")}` : ""}.`}>
        {(f) => <>
          <Art html={BACK} /><Art html={LEFT} />
          <Art html={CARRIAGE} transform={k.translateAlong(P, [barX, 0, 0])} />
          <Art html={HOUSE} />
          {B_BLOCK.map((h, i) => <Art key={i} html={h} transform={k.translateAlong(P, [0, 0, BASE])} />)}
          {A_BLOCK.map((h, i) => <Art key={i} html={h} transform={k.translateAlong(P, [0, 0, A_Z - drop(i)])} />)}
          <Art html={rods(down)} transform={k.translateAlong(P, [barX, 0, 0])} /><Art html={BAR[pick]} transform={k.translateAlong(P, [barX, 0, -down])} />
          <Art html={RIGHT} />
          {SUMS.map((h, i) => group(i) < n || (group(i) === n && born >= 1) ? <Art key={i} html={h} transform={k.translateAlong(P, [0, 0, 3])} /> : group(i) === n && born > 0.03 ? <Art key={i} html={sum(i, born)} transform={k.translateAlong(P, [0, 0, 3])} /> : null)}
          <Art html={FENCE[pick]} />
          <Art html={TRACK_ART} /><Art html={READER_FAR} />
          {Array.from({ length: n }, (_, i) => <Art key={i} html={CARD} transform={k.translateAlong(P, [slotX(i + leave), 0, TRACK.z])} />)}
          {u > 0 && <Art html={CARD} transform={k.translateAlong(P, [HOPPER + (READ - HOPPER) * feed + (slotX(0) - READ) * leave, 0, TRACK.z + 4.2 * (1 - stage(feed, 0.4, 0.75))])} />}
          <Art html={READERS[+(busy && u > 0.2 && u < 0.64)]} />
          <Name at={K.at([Math.max(-104, barX), ARM_Y, 104])} f={f} dy={-10} c="var(--clay)">{s(lanes, "lane")}</Name>
          <Name at={K.at([-70, 64, -16])} f={f} dy={26} c="var(--ochre)">Cards read: {read}</Name>
          <Name at={K.at([112, 64, -16])} f={f} dy={26} c="var(--sage)">Sums: {(n + (born > 0.5 ? 1 : 0)) * lanes}</Name>
        </>}
      </Scene>
    </Plate>
  );
}
