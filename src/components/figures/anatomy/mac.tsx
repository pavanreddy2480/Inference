"use client";
/** A multiply-accumulate unit as a press: two 8-slot trays go in, a 16-slot chute brings the product out, and a 32-slot rack keeps the running total. */
import { useState } from "react";
import { Btn, Plate } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, k, kit, L, type Hue } from "@/components/iso/parts";

/* Real INT8 numbers. The second list is the largest product two INT8 numbers can make, twice. */
const LISTS = { usual: [[12, 7], [-20, 15], [45, 30], [-8, -64], [100, 90]], worst: [[-128, -128], [-128, -128]] };
const LIMIT = 32767; // the largest number a signed 16-bit total can hold
const say = (v: number) => (v < 0 ? "−" : "") + Math.abs(v).toLocaleString("en-US");
const size = (v: number, i: number) => Math.floor(Math.abs(v) / 2 ** i) % 2; // slot i of the size of v, counted from the right

const W = 640, H = 408, C = 8.2, RIGHT = 131, Z = 4; // every slot is C wide, in all three racks, so width is bits
const BENCH = box(-152, -98, 306, 178, 8);
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-90, -84, 60]], W, H, { pad: 10, headroom: 8, azimuth: 62, elevation: 42 });
const K = kit(P);
const IN = { rest: -83, press: -29 }, OUT = { press: -30, rest: 12 }, TOTAL = 48;
const PRESS = box(-8, -45, 147, 32, 3), REST = 17.5, DOWN = 7;

/** A rack of `n` slots with its right end at x = RIGHT - from, built around y = 0. */
const rack = (n: number, from: number, d: number, tone: "hi" | "mid" = "hi") => {
  const x1 = RIGHT - from, x0 = x1 - n * C, b = box(x0 + 0.8, -d / 2, n * C - 1.6, d, 1.6), out = [K.slab(b, 1.4, Z - 1.4, { tone })];
  for (let i = 0; i < n; i++) { const x = x1 - (i + 0.5) * C; out.push(`<path class="iso-hole" d="${k.planOutline(box(x - 2.7, -4, 5.4, 8, 1), Z, P, 3)}"/>`); }
  return out.join("");
};
const pegCache = new Map<string, string>();
const peg = (hue: Hue, h: number) => { const q = Math.round(h * 12), key = hue + q; if (!pegCache.has(key)) pegCache.set(key, q ? K.slab(box(-2.3, -3.5, 4.6, 7, 0.8), Z, (q / 12) * 7, { tone: "hi", hue, bevel: 0 }) : ""); return pegCache.get(key)!; };
/** The lit slots: the size of the number in binary, true bit by bit. */
const Pegs = ({ n, from, y, hue, up }: { n: number; from: number; y: number; hue: Hue; up: (i: number) => number }) => <>{Array.from({ length: n }, (_, j) => n - 1 - j).map((i) => { const h = up(i); return h > 0.04 ? <Art key={i} html={peg(hue, h)} transform={k.translateAlong(P, [RIGHT - from - (i + 0.5) * C, y, 0])} /> : null; })}</>;

const BOX = box(-140, -86, 96, 52, 4), BH = 46;
const BACK = (() => {
  const out = [K.bench(BENCH)];
  // the read-out: a case with a window, and a cable box that runs to the total rack
  out.push(K.slab(k.insetPlan(BOX, -3), 0, 4), K.slab(BOX, 4, BH - 4, { tone: "hi", bevel: 0.8, inner: L(k.sideSeam(BOX, 9, P, 4), { tone: "faint" }) }), L(k.planOutline(k.insetPlan(BOX, 3.5), BH, P), { tone: "faint" }), ...k.corners(BOX, 7).map(([x, y]) => K.screw(x, y, BH, 1.4)));
  out.push(L([-70, -64, -58, -52].map((y) => k.planOutline(box(-120, y, 56, 2.4, 1), BH, P, 3)).join(""), { tone: "lo" }));
  out.push(L(K.pane("left", BOX.y + BOX.d, -136, -48, 13, 39), { tone: "mid" }), `<path d="${K.pane("left", BOX.y + BOX.d, -133, -51, 15, 37)}" class="iso-line" data-tone="lo" style="fill:var(--card)"/>`);
  out.push(K.slab(box(-100, -31, 16, 66, 2), 0, 5), D([-24, 0, 26].map((y) => K.at([-92, y, 5])), { size: 0.8 }));
  // two rails that carry the trays under the press, and on to the total
  for (const x of [8, 56, 74, 122]) out.push(K.slab(box(x - 1.6, -92, 3.2, 126, 0.8), 0, 1.4, { bevel: 0 }));
  for (const x of [32, 98]) out.push(K.slab(box(x - 33, -96, 66, 5, 1.2), 0, 6), D([-26, 26].map((q) => K.at([x + q, -93.5, 6])), { size: 0.7 }));
  // the total: a long bed with its 32-slot rack
  const bed = box(RIGHT - 32 * C - 8, TOTAL - 10, 32 * C + 16, 20, 2.4);
  out.push(K.slab(bed, 0, 1.4, { tone: "mid" }), ...[bed.x + 4, bed.x + bed.w - 4].map((x) => K.screw(x, TOTAL, 1.4, 1.5)));
  return out.join("");
})();
const TRAYS = rack(8, 8 * C, 14) + rack(8, 0, 14), CHUTE = rack(16, 0, 13), BED = rack(32, 0, 14);
const POSTS = [PRESS.x + 7, PRESS.x + PRESS.w - 7];
const COLUMN = (x: number) => K.post(x, -30, 5, 0, 2.4) + K.post(x, -30, 2.6, 2.4, 46, { crease: "none" }) + K.post(x, -30, 4, 48.4, 3);
/** The press head, built at height 0. The clay blocks are the multiplier's grid from the figure above. */
const HEAD = (() => {
  const out = [K.slab(box(1, -39, 129, 18, 1), 0, 2, { bevel: 0 }), K.slab(PRESS, 2, 9, { tone: "hi", bevel: 0.8 }), L(k.planOutline(k.insetPlan(PRESS, 3), 11, P), { tone: "faint" })];
  for (const x of POSTS) out.push(K.post(x, -30, 5, 11, 2.4));
  for (let j = 0; j < 3; j++) for (let i = 0; i < 12; i++) out.push(K.slab(box(14 + i * 8.6, -42 + j * 8.4, 6.6, 6.4, 0.6), 11, 3, { hue: "clay", tone: "hi", bevel: 0 }));
  return out.join("");
})();
const TIPS = POSTS.map((x) => K.post(x, -30, 2.6, 13.4, 1, { crease: "none" })).join("");
const EDGE = RIGHT - 15 * C;
/** The 16-bit mark: a post behind the rack, a thin strip between two slots, and a block in front. */
const MARK = K.slab(box(EDGE - 2, TOTAL - 15, 4, 4, 0.8), 0, 15, { lit: true }) + K.slab(box(EDGE - 0.9, TOTAL - 11, 1.8, 22, 0.3), Z, 1.2, { lit: true, bevel: 0 });
const MARK_FRONT = K.slab(box(EDGE - 5, TOTAL + 10.4, 10, 5, 1), 0, 7, { lit: true });
/** A small flag beside a rack. It stands up when the number is below zero. */
const flag = (x: number, up: number) => K.post(x, 0, 3.2, 0, 3) + (up > 0.05 ? K.post(x, 0, 1, 3, 13 * up, { crease: "none" }) + K.slab(box(x, -0.6, 8.6, 1.2, 0.2), 3 + 7 * up, 6 * up, { tone: "hi", bevel: 0 }) + (up > 0.9 ? `<path class="iso-line" data-tone="hi" data-free="both" d="${k.segment([x + 2.4, 0.8, 13], [x + 6.4, 0.8, 13], P)}" style="stroke-width:1.8"/>` : "") : "");
const neg = (v: number) => (v < 0 ? 1 : 0);

export function MacMachine() {
  const [mode, setMode] = useState<"usual" | "worst">("usual");
  const [done, setDone] = useState(0);
  const [go, setGo] = useState(0);
  const t = useClip(go, 4200), busy = t < 1;
  const list = LISTS[mode], at = Math.max(0, done - 1), [w, x] = list[at], product = w * x;
  const sum = (n: number) => list.slice(0, n).reduce((a, [p, q]) => a + p * q, 0), total = sum(done), before = sum(at);
  const start = (m: "usual" | "worst") => { setMode(m); setDone(0); };
  // one press: load the pair, slide under, press, bring the product out, add it to the total
  const load = done ? stage(t, 0, 0.12) : 0, under = stage(t, 0.14, 0.3) - stage(t, 0.52, 0.66), down = stage(t, 0.3, 0.4) - stage(t, 0.46, 0.56), sunk = stage(t, 0.36, 0.4);
  const out = done ? stage(t, 0.52, 0.7) : 0, add = stage(t, 0.76, 0.9), inY = IN.rest + (IN.press - IN.rest) * under;
  const back = busy ? 1 - sunk : 1, inUp = (v: number, old: number) => (i: number) => (size(old, i) * (1 - load) + size(v, i) * load) * back; // the pins go down under the press, and the pair is shown again at rest
  const seen = add < 1 ? before : total, over = seen > LIMIT, left = list.length - done;
  const head = REST - (REST - DOWN) * down, first = done < 2, [w0, x0] = first ? [0, 0] : list[at - 1];
  const early = busy && t < 0.13, made = early ? w0 * x0 : product, shownOut = early ? (first ? 0 : 1 - stage(t, 0, 0.12)) : out; // the last product goes back under the press first
  const outY = OUT.press + (OUT.rest - OUT.press) * shownOut;
  const wx = `${say(w)} × ${say(x)} = ${say(product)}`;
  const trays = <g key="in" transform={k.translateAlong(P, [0, inY, 0])}><Art html={flag(RIGHT - 16 * C - 6, (neg(w0) * (1 - load) + neg(w) * load) * back)} /><Art html={TRAYS} /><Pegs n={8} from={8 * C} y={0} hue="clay" up={inUp(w, w0)} /><Pegs n={8} from={0} y={0} hue="blue" up={inUp(x, x0)} /><Art html={flag(RIGHT + 5, (neg(x0) * (1 - load) + neg(x) * load) * back)} /></g>;
  return (
    <Plate title="Narrow numbers in, a wide total kept"
      controls={<><Btn main disabled={busy || !left} onClick={() => { setDone(done + 1); setGo(go + 1); }}>{done ? "Next pair" : "Press the first pair"}</Btn>
        {mode === "usual" ? <Btn disabled={busy} onClick={() => start("worst")}>Try the largest products</Btn> : <Btn disabled={busy} onClick={() => start("usual")}>Back to usual numbers</Btn>}<Btn disabled={busy || !done} onClick={() => setDone(0)}>Start over</Btn></>}
      say={!done ? <><b>The total is 0.</b> {mode === "usual" ? "Five pairs of INT8 numbers are waiting: a weight and an input each time." : "Now the largest product two INT8 numbers can make, −128 × −128, two times."} Every slot is one bit. A raised pin is a 1.</>
        : busy ? <><b>Pair {done} of {list.length}: {say(w)} × {say(x)}.</b> The press multiplies, and the product is added to the total of {say(before)}.</>
        : mode === "worst" ? <><b>{wx}. The total is {say(total)}.</b> {over ? <>A pin has crossed the mark: this is already more than 32,767, the most a signed 16-bit total can hold. The 32-bit total has room for 131,071 of these.</> : "One such product still fits to the right of the 16-bit mark. Press again."}</>
        : <><b>{wx}. The total is {say(total)}.</b> {left ? <>8 bits and 8 bits went in, and up to 16 came out. The 32-bit total was not emptied.</> : <>A real unit repeats this thousands of times. Only at the end is the total rounded down to a narrow format and written out.</>} {(w < 0 || x < 0 || total < 0) && "A flag means minus, and the pins show the size. Real chips keep the sign inside the bits."}</>}>
      <Scene w={W} h={H} label={`A press with two 8-slot trays, a 16-slot chute and a 32-slot total. ${done ? `Pair ${done} of ${list.length}: ${wx}. ` : ""}The running total is ${say(seen)}.`}>
        {(f) => <>
          <Art html={BACK} />
          <Art html={k.faceTextSvg(k.sideMatrix([-92, BOX.y + BOX.d], 19.5, P, "left"), say(seen), { size: 19, tone: "hi", anchor: "middle" })} />
          <Art html={POSTS.map(COLUMN).join("")} />
          {trays}
          <g transform={k.translateAlong(P, [0, outY, 0])}><Art html={flag(RIGHT - 16 * C - 6, neg(made) * stage(shownOut, 0.5, 1))} /><Art html={CHUTE} /><Pegs n={16} from={0} y={0} hue="ochre" up={(i) => size(made, i) * stage(shownOut, 0.3, 0.7)} /></g>
          <Art html={HEAD} transform={k.translateAlong(P, [0, 0, head])} /><Art html={TIPS} transform={k.translateAlong(P, [0, 0, head])} />
          <g transform={k.translateAlong(P, [0, TOTAL, 0])}><Art html={flag(RIGHT - 32 * C - 4, neg(before) * (1 - add) + neg(total) * add)} /><Art html={BED} /></g>
          <Art html={MARK} />
          <Pegs n={32} from={0} y={TOTAL} hue="sage" up={(i) => size(before, i) * (1 - add) + size(total, i) * add} />
          <Art html={MARK_FRONT} />
          <Name at={K.at([-72, -86, BH])} f={f} a="start" dy={-6}>Running total</Name>
          <Name at={K.at([34, -98, 6])} f={f} dy={-26} c="var(--clay)">{done ? `Weight ${say(w)}` : "Weight, 8 bits"}</Name>
          <Name at={[W - 4, K.at([104, -98, 6])[1]]} f={f} dy={-15} a="end" c="var(--ink-blue)">{done ? `Input ${say(x)}` : "Input, 8 bits"}</Name>
          <Name at={K.at([-92, 80, -16])} f={f} dy={30} c="var(--sage)">Total, 32 bits</Name>
          <Name at={K.at([EDGE, 80, -16])} f={f} dy={24} c="var(--ochre)">16-bit mark</Name>
        </>}
      </Scene>
    </Plate>
  );
}
