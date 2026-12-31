"use client";
/** Prefill and decode on one press: five tokens under the first stroke, one under every later stroke, and all the weights hauled in each time. */
import { useState } from "react";
import { Btn, Plate } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S } from "@/components/iso/parts";

const PROMPT = ["The", "capital", "of", "France", "is"], ANSWER = ["Paris", ".", "It", "is", "famous"];
const WORDS = [...PROMPT, ...ANSWER], N = PROMPT.length;
/* After press n the model has read the prompt and the first n - 1 answer tokens, and has written n. Only tokens it has read have notes. */
const written = (n: number) => n, notes = (n: number) => (n > 0 ? N + n - 1 : 0);

const W = 640, H = 408;
const BENCH = box(-180, -56, 364, 140, 8);
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-172, -32, 108], [80, -26, 100]], W, H, { pad: 13, headroom: 6, azimuth: 61 });
const K = kit(P);
const TOP = 8, DECK = 78, REST = 44, PITCH = 31.6, TILE = 29, DEEP = 17;
const ROW_Y = 57, LANE_Y = 34, PRESS_Y = -5, DOCK = -140, OVER = 0;
const slotX = (i: number) => (i - 4.5) * PITCH, underX = (i: number) => (i - 2) * PITCH;
const CAB = box(-173, -34, 66, 50, 2), CROWN = box(-88, -28, 176, 44, 4);
const RACK = box(116, -51, 64, 34, 2), RACK_H = 11, OUTLET = box(92, -16, 34, 34, 2);

const BACK = (() => {
  const out = [K.bench(BENCH, { ruler: true })];
  // memory: a cabinet whose roof is the dock of the weights trolley
  out.push(K.slab(k.insetPlan(CAB, -2), 0, 4), K.slab(CAB, 4, DECK - 8, { tone: "hi" }));
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) {
    const x = CAB.x + 4 + c * 19.6, z = 7 + r * 16.4, y = CAB.y + CAB.d;
    out.push(K.slab(box(x, y, 18.4, 2, 0.6), z, 15), L(K.pane("left", y + 2, x + 4, x + 14.4, z + 8, z + 12), { tone: "lo" }), K.slab(box(x + 5.8, y + 2, 6.8, 2, 0.8), z + 3, 1.8, { crease: "none", bevel: 0 }));
  }
  const wall = CAB.x + CAB.w;
  out.push(L([20, 26, 32, 38, 44].map((z) => K.pane("right", wall, -24, 6, z, z + 2.4)).join(""), { tone: "lo" }));
  out.push(K.slab(k.insetPlan(CAB, -2), DECK - 4, 4, { tone: "hi", bevel: 0.6 }));
  // the bed of the press, with five places, and its far posts
  const bed = box(-90, -30, 180, 49, 2);
  out.push(K.slab(bed, 0, TOP, { tone: "hi" }));
  for (let i = 0; i < 5; i++) out.push(L(k.planOutline(box(underX(i) - TILE / 2 - 0.8, PRESS_Y - DEEP / 2 - 0.8, TILE + 1.6, DEEP + 1.6, 1.4), TOP, P), { tone: "lo" }));
  for (const x of [-83, 83]) out.push(K.post(x, -22, 5.4, TOP, 3), K.post(x, -22, 3.6, TOP + 3, DECK - 23, { crease: "none" }));
  return out.join("");
})();
const NEAR = (() => {
  const out: string[] = [];
  for (const x of [-83, 83]) out.push(K.post(x, 11, 5.4, TOP, 3), K.post(x, 11, 3.6, TOP + 3, DECK - 23, { crease: "none" }), L([24, 27].map((z) => k.sideArc(x, 11, 3.6, z, P, 16)).join(""), { tone: "faint" }));
  out.push(K.slab(CROWN, DECK - 12, 12, { tone: "hi", bevel: 0.8 }), L(k.planOutline(k.insetPlan(CROWN, 3), DECK, P), { tone: "faint" }));
  for (const [x, y] of k.corners(CROWN, 7)) out.push(K.screw(x, y, DECK, 1.6));
  for (let i = 0; i < 5; i++) out.push(L(K.pane("left", CROWN.y + CROWN.d, underX(i) - 11, underX(i) + 11, DECK - 9, DECK - 4), { tone: "lo" }));
  // rails for the trolley, from the dock on the cabinet across the whole press
  for (const y of [-19, 3]) out.push(K.slab(box(-171, y, 254, 3.6, 0.8), DECK, 3, { bevel: 0.3 }));
  for (const x of [-171, 80]) out.push(K.slab(box(x, -21, 4, 28, 0.8), DECK, 7));
  return out.join("");
})();
const TROLLEY = (() => {
  const out: string[] = [], z = DECK + 3;
  for (const y of [-17, 5]) for (const x of [-15, 15]) { const F = G.frameOf([x, y, z + 3], [0, 1, 0], [1, 0, 0], [0, 0, -1]); out.push(S(G.disc(-1.4, 1.4, 3, F, P), { tone: "mid" })); }
  out.push(K.slab(box(-26, -22, 52, 32, 2), z + 4, 3.4, { tone: "hi" }));
  for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) out.push(K.slab(box(-23 + c * 9.4, -19.4 + r * 9.2, 8.2, 8, 0.8), z + 7.4, 8, { tone: "hi", hue: "clay", bevel: 0 }));
  return out.join("");
})();
/** The ram is as wide as five tokens. Its bottom is at z = 0 here. */
const RAM = (() => {
  const plate = box(-79, -17, 158, 24, 2), out: string[] = [];
  for (let i = 0; i < 5; i++) out.push(K.slab(box(underX(i) - 13, PRESS_Y - 7.4, 26, 14.8, 1.4), 0, 3, { bevel: 0 }));
  out.push(K.slab(plate, 3, 8, { tone: "hi", bevel: 0.6 }), D([-60, -30, 0, 30, 60].map((x) => K.at([x, 7, 7])), { size: 0.8 }));
  for (const x of [-46, 46]) out.push(K.post(x, -5, 7, 11, 2.4));
  return out.join("");
})();
const shafts = (z: number) => [-46, 46].map((x) => K.post(x, -5, 4.6, z + 13.4, Math.max(0.6, DECK - 12 - z - 13.4), { crease: "none" })).join("");

const card = (i: number, h: number) => h < 0.3 ? "" : K.slab(box(RACK.x + 4.2 + i * 6, RACK.y + 4, 2, 26, 0.3), RACK_H, h, { tone: "hi", hue: "ochre", bevel: 0 });
const RACK_ART = (() => {
  const out = [K.slab(box(88, -42, 30, 9, 1), 0, 6), D([[96, -37.5], [108, -37.5]].map(([x, y]) => K.at([x, y, 6])), { size: 0.7 })];
  out.push(K.slab(RACK, 0, RACK_H, { tone: "hi", bevel: 0.6 }));
  for (let i = 0; i < WORDS.length; i++) out.push(`<path class="iso-hole" d="${k.planOutline(box(RACK.x + 3.7 + i * 6, RACK.y + 3.4, 3, 27.2, 0.6), RACK_H, P)}"/>`);
  return out.join("");
})();
const OUT_ART = (() => {
  const y = OUTLET.y + OUTLET.d, c = OUTLET.x + OUTLET.w / 2;
  return K.slab(OUTLET, 0, 25, { tone: "hi", bevel: 0.6 }) + L(k.planOutline(k.insetPlan(OUTLET, 3), 25, P), { tone: "faint" }) + k.corners(OUTLET, 6).map(([a, b]) => K.screw(a, b, 25, 1.3)).join("")
    + `<path class="iso-hole" d="${K.pane("left", y, c - 15.4, c + 15.4, TOP, TOP + 6)}"/>` + L(K.pane("left", y, c - 10, c + 10, 17.5, 21.5), { tone: "lo" });
})();
const TABLE = box(-166, 19, 334, 49, 3);
const TABLE_ART = K.slab(TABLE, 0, TOP, { tone: "hi", bevel: 0.6 })
  + WORDS.map((_, i) => L(k.planOutline(box(slotX(i) - TILE / 2 - 0.6, ROW_Y - DEEP / 2 - 0.6, TILE + 1.2, DEEP + 1.2, 1.4), TOP, P), { tone: "lo" })).join("");
const LIP = K.slab(box(-166, 67, 334, 3, 1), 0, TOP + 1.4, { bevel: 0.3 });
const tile = (i: number) => K.slab(box(-TILE / 2, -DEEP / 2, TILE, DEEP, 1.4), TOP, 4, { tone: "hi", hue: i < N ? "blue" : "sage", bevel: 0 })
  + k.faceTextSvg(k.topMatrix([0, 2.8], TOP + 4, P), WORDS[i], { size: WORDS[i] === "." ? 18 : WORDS[i].length > 5 ? 7.8 : 9, tone: "hi", anchor: "middle" });
const TILES = WORDS.map((_, i) => tile(i));
/** A new token on its way out of the slot: it grows until it is clear of the wall. */
const comingOut = (d: number) => K.slab(box(OUTLET.x + 17 - TILE / 2, OUTLET.y + OUTLET.d, TILE, d, 0.4), TOP, 4, { tone: "hi", hue: "sage", bevel: 0 });

/** 0 = in its place in the text, 1 = under the press. Out to the lane, along, then in. */
const go = (q: number, x0: number, x1: number): [number, number] => {
  const a = stage(q, 0, 0.3), b = stage(q, 0.26, 0.74), c = stage(q, 0.7, 1);
  return [x0 + (x1 - x0) * b, ROW_Y + (LANE_Y - ROW_Y) * a + (PRESS_Y - LANE_Y) * c];
};
const line = (t: number, a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)));

export function ReadOnceThenWrite() {
  const [n, setN] = useState(0);
  const t = useClip(n, n === 0 ? 0 : n === 1 ? 4600 : 3800), busy = n > 0 && t < 1;
  const first = n === 1, struck = n > 0 && t >= 0.5, count = struck ? n : Math.max(0, n - 1);
  const trolley = n ? stage(t, 0.02, 0.36) - stage(t, 0.62, 1) : 0;
  const ram = n ? stage(t, 0.36, 0.43) - stage(t, 0.47, 0.57) : 0, z = REST - (REST - TOP - 4) * ram;
  const q = n ? line(t, 0, 0.35) - line(t, 0.58, 0.9) : 0, rise = stage(t, 0.45, 0.6), out = line(t, 0.55, 1);
  const read = (i: number) => first ? i < N : i === N + n - 2; // the tokens this press reads
  const spot = (i: number) => read(i) ? go(q, slotX(i), first ? underX(i) : 0) : [slotX(i), ROW_Y];
  const here = WORDS.map((_, i) => i).filter((i) => i < N + Math.max(0, n - 1));
  const fresh = N + n - 1, ox = OUTLET.x + 17, slide = stage(out, 0.35, 0.72), sit = stage(out, 0.7, 1), grown = DEEP * stage(out, 0, 0.35);
  const place = (i: number) => { const [x, y] = spot(i); return <Art key={i} html={TILES[i]} transform={k.translateAlong(P, [x, y, 0])} />; };
  const inPress = (i: number) => read(i) && spot(i)[1] < 14;
  const cards = WORDS.map((_, i) => card(i, 27 * (i < notes(n - 1) ? 1 : i < notes(n) ? rise : 0))).join("");
  const text = WORDS.slice(0, N + written(count)).join(" ").replace(" .", ".");
  const last = ANSWER[Math.max(0, n - 1)], fed = ANSWER[Math.max(0, n - 2)], show = (w: string) => (w === "." ? "the full stop" : `“${w}”`);
  return (
    <Plate title="Read once, then write token by token"
      controls={<><Btn main disabled={busy || n === ANSWER.length} onClick={() => setN(n + 1)}>{n === 0 ? "Read the prompt" : "Write one more token"}</Btn>{n > 0 && <Btn disabled={busy} onClick={() => setN(0)}>Start over</Btn>}</>}
      say={n === 0 ? <>Five prompt tokens wait in front of the press. The red blocks are <b>all the weights</b> of the model. Nothing has been read yet, so the rack of notes, the <b>KV cache</b>, is empty.</>
        : first ? <><b>Prefill.</b> All 5 prompt tokens went under the press together, for one trip of the weights. The press left 5 note cards, one per token, and wrote the first new token: <b>Paris</b>. Paris has no card yet, because the model has not read it.</>
        : <><b>Decode, step {n - 1}.</b> Only {show(fed)} went under the press, yet <b>all the weights</b> made the trip again. It got its own note card, and the press wrote <b>{show(last)}</b>.{n === 2 ? " The cards stand in for the older tokens, so none of those is read again." : n === 3 ? " One card per token is a simplification: every layer of the model keeps its own notes." : n === 4 ? " Each token depends on the one before it, so they have to come one at a time." : n === ANSWER.length ? <> That makes {notes(n)} cards for {N + n} tokens: the newest one never has a card yet.</> : ""}</>}>
      <Scene w={W} h={H} label={`A wide press with a trolley of weights on top, a row of word tiles in front and a rack of note cards. Presses so far: ${count}. Text: ${text}. Note cards: ${notes(count)}.`}>
        {(f) => <>
          <Art html={BACK} />
          {here.filter(inPress).map(place)}
          <Art html={RAM} transform={k.translateAlong(P, [0, 0, z])} /><Art html={shafts(z)} />
          <Art html={NEAR} />
          <Art html={TROLLEY} transform={k.translateAlong(P, [DOCK + (OVER - DOCK) * trolley, 0, 0])} />
          <Art html={RACK_ART} /><Art html={cards} />
          <Art html={OUT_ART} /><Art html={TABLE_ART} />
          {here.filter((i) => read(i) && !inPress(i)).map(place)}
          {n > 0 && out > 0 && (out < 0.35 ? <Art html={comingOut(grown)} />
            : <Art html={TILES[fresh]} transform={k.translateAlong(P, [ox + (slotX(fresh) - ox) * slide, 18 + DEEP / 2 + (ROW_Y - 18 - DEEP / 2) * sit, 0])} />)}
          {here.filter((i) => !read(i)).map(place)}
          <Art html={LIP} />
          <Name at={K.at([DOCK, -34, DECK + 20])} f={f} dy={-12} c="var(--clay)">All the weights</Name>
          <Name at={K.at([58, -28, DECK])} f={f} dy={-16}>Press</Name>
          <Name at={K.at([RACK.x + 34, RACK.y, 40])} f={f} dy={-16} c="var(--ochre)">{notes(count) ? `Notes: ${notes(count)}` : "Notes"}</Name>
          <Name at={K.at([-90, 84, -16])} f={f} dy={34}>Text so far</Name>
        </>}
      </Scene>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
        {([["Presses", count], ["Trips of all weights", count], ["Tokens read", notes(count)], ["Tokens written", written(count)]] as const).map(([name, v]) => (
          <div key={name} className="border-t border-line pt-1.5"><dt className="text-[0.85rem] text-soft">{name}</dt><dd className="m-0 text-[1.2rem] font-semibold tabular-nums text-ink">{v}</dd></div>
        ))}
      </dl>
    </Plate>
  );
}
