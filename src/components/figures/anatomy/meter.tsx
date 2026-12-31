"use client";
/** The price of a token: the same three coins buy every hour, and are spread over however many tokens that hour made. */
import { useState } from "react";
import { Btn, num, Plate } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S } from "@/components/iso/parts";
import type { Point3 } from "@/components/iso/iso-kit";

/* The chapter's own model, with the context (2,048 tokens) and the example price the calculator below starts with. */
const WEIGHT_B = 16e9, KV_PER_TOK = 131072, BW = 3.35e12, FLOPS = 989e12 * 0.6, CTX = 2048, PRICE = 3;
const stepMs = (b: number, ctx: number) => Math.max((WEIGHT_B + b * ctx * KV_PER_TOK) / BW, (b * 2 * 8e9) / FLOPS) * 1000 + 0.5;
/** Tokens made in one hour, in millions, when the GPU is busy for the whole hour. */
const millions = (b: number) => (b ? ((b * 1000) / stepMs(b, CTX)) * 3600 / 1e6 : 0);
const TILE = 0.5; // one green tile = half a million tokens

const W = 640, H = 384;
const BENCH = box(-168, -62, 336, 124, 8);
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-122, -10, 124], [-10, -40, 74]], W, H - 6, { pad: 12, headroom: 14, azimuth: 58 });
const K = kit(P);

/* Three coins of one dollar. The gold laid on the tiles has the same volume as the stack, so a thick layer means a dear token. */
const COIN = { r: 11, h: 4 }, STACK = { x: -124, y: -14 };
const GOLD = Math.PI * COIN.r ** 2 * COIN.h * PRICE;
const LANES = 5, DEEP = 6, CELL = 15.6, SIDE = 13, WALL = 40, Y0 = -39;
const coat = (tiles: number) => GOLD / (tiles * SIDE * SIDE);

const METER = box(-156, -38, 64, 60, 4), MH = 74;
const GPU = box(-50, -46, 90, 92, 4), GH = 42;
const CLOCK = G.frameOf([-124, METER.y + METER.d, 42], [0, 1, 0], [1, 0, 0], [0, 0, -1]);
const HOLES = Array.from({ length: 32 }, (_, i) => ({ x: -39 + (i % 8) * 9.7, y: -25 + Math.floor(i / 8) * 13 }));
const TRAY = box(WALL, Y0 - 3, 104, LANES * CELL + 4, 2);

const BACK = (() => {
  const out = [K.bench(BENCH, { ruler: true })];
  // the hour meter: a case with a clock on its front and a coin cup on its lid
  out.push(K.slab(k.insetPlan(METER, -3), 0, 5), K.slab(METER, 5, MH - 5, { tone: "hi", bevel: 0.8, inner: L(k.sideSeam(METER, 11, P, 4), { tone: "faint" }) }));
  out.push(K.slab(k.insetPlan(METER, -2), MH, 4, { tone: "hi" }), L(k.planOutline(k.insetPlan(METER, 3), MH + 4, P), { tone: "faint" }), ...k.corners(METER, 6).map(([x, y]) => K.screw(x, y, MH + 4, 1.4)));
  out.push(K.post(STACK.x, STACK.y, 15.5, MH + 4, 2.4), `<path class="iso-hole" d="${k.ring(STACK.x, STACK.y, 12, MH + 6.4, P, 40)}Z"/>`);
  out.push(S(G.disc(0, 3.4, 25, CLOCK, P, { bevel: 0.6 }), { tone: "hi", crease: "lo" }), L(G.circleOf(CLOCK, 3.4, 21.6, P), { tone: "mid" }));
  out.push(L(G.spokesOf(CLOCK, 3.4, 19.4, 21.6, 60, P), { tone: "lo" }), L(G.spokesOf(CLOCK, 3.4, 17, 21.6, 12, P), { tone: "hi" }));
  // the cable box between meter and machine
  out.push(L([24, 29, 34, 39].map((z) => K.pane("right", -92, -26, 6, z, z + 2)).join(""), { tone: "lo" }));
  out.push(K.slab(box(-89, -14, 39, 14, 2), 0, 9), D([[-80, -7, 9], [-60, -7, 9]].map((p) => K.at(p as Point3)), { size: 0.7 }));
  // the machine: a case, and a lid with 32 holes for requests
  out.push(K.slab(k.insetPlan(GPU, -2.4), 0, 4), K.slab(GPU, 4, GH - 4, { tone: "hi", bevel: 0.8 }));
  out.push(L([14, 19, 24, 29].map((z) => K.pane("left", 46, -40, -8, z, z + 2)).join(""), { tone: "lo" }), L(K.pane("left", 46, 4, 32, 14, 30), { tone: "mid" }), D([[7, 46, 22], [29, 46, 22]].map((p) => K.at(p as Point3)), { size: 0.6 }));
  out.push(L(k.planOutline(k.insetPlan(GPU, 4), GH, P), { tone: "faint" }), ...k.corners(GPU, 8).map(([x, y]) => K.screw(x, y, GH, 1.4)));
  const lid = box(-45, -34, 80, 53, 2);
  out.push(K.slab(lid, GH, 3, { tone: "mid" }), ...HOLES.map((q) => `<path class="iso-hole" d="${k.ring(q.x, q.y, 3.1, GH + 3, P, 14)}Z"/>`));
  // the tray, with a slot in the wall for each row of tiles
  out.push(K.slab(TRAY, 0, 3, { tone: "mid" }), K.slab(box(WALL, TRAY.y, TRAY.w, 3, 0.6), 3, 5, { bevel: 0 }));
  for (let j = 0; j < LANES; j++) out.push(`<path class="iso-hole" d="${K.pane("right", WALL, Y0 + j * CELL + 0.4, Y0 + j * CELL + SIDE + 1.4, 3.4, 9)}"/>`);
  out.push(D(k.dotGrid(WALL + CELL / 2 + 1, Y0 + CELL / 2, DEEP, LANES, CELL, 3, P), { size: 0.6, tone: "lo" }));
  return out.join("");
})();
const LIP = K.slab(box(WALL, TRAY.y + TRAY.d - 3, TRAY.w - 3, 3, 0.6), 3, 5, { bevel: 0 }) + K.slab(box(TRAY.x + TRAY.w - 3, TRAY.y, 3, TRAY.d, 0.6), 3, 5, { bevel: 0 });

const pegs = (n: number, up: number) => HOLES.slice(0, n).map((q) => K.post(q.x, q.y, 2.9, GH + 3, 9 * up, { tone: "hi", hue: "blue" })).join("");
/** The coins above the cup: the last hour's stack sinks into the meter, then three new coins drop onto it. */
function coins(t: number) {
  const z = MH + 6.4, out: string[] = [], one = (at: number, h: number) => out.push(K.post(STACK.x, STACK.y, COIN.r, at, h, { tone: "hi", hue: "ochre" }), L(k.ring(STACK.x, STACK.y, COIN.r - 2.6, at + h, P, 32), { tone: "mid" }));
  const sunk = COIN.h * PRICE * stage(t, 0, 0.12);
  if (t < 0.12) { for (let i = 0; i < PRICE; i++) { const lo = Math.max(0, i * COIN.h - sunk), hi = (i + 1) * COIN.h - sunk; if (hi > 0.1) one(z + lo, hi - lo); } }
  else for (let i = 0; i < PRICE; i++) { const p = Math.max(0, Math.min(1, (t - 0.13 - i * 0.05) / 0.08)); if (p > 0) one(z + i * COIN.h + 14 * (1 - p * p), COIN.h); }
  return out.join("");
}
function hand(t: number) {
  const a = stage(t, 0.3, 0.8) * Math.PI * 2, tip = (q: number) => K.at(G.pointOf(CLOCK, 3.8, q, a - Math.PI / 2));
  return `<path class="iso-line" data-tone="hi" data-free="start" d="${k.pathOf([tip(-5), tip(18)])}" style="stroke-width:2.4"/>` + S(G.disc(3.4, 5.2, 2.6, CLOCK, P), { tone: "hi" });
}
/** Tiles slide out of the slots in rows during the hour; at the end of it the three coins are spread over them. */
function tilesOut(count: number, out: number, gold: number) {
  const list: { x: number; y: number; w: number }[] = [];
  for (let j = 0; j < LANES; j++) for (let i = 0; i < DEEP; i++) {
    const part = Math.min(1, count - i * LANES - j); // fill the column by the wall first; the last tile may be a part
    if (part <= 0.02) continue;
    const rows = Math.ceil((count - j) / LANES), x0 = WALL + 1.6 + i * CELL - (1 - out) * rows * CELL, x = Math.max(WALL, x0), w = x0 + SIDE * part - x;
    if (w > 0.3) list.push({ x, y: Y0 + 0.9 + j * CELL, w });
  }
  return list.map((q) => { const plan = box(q.x, q.y, q.w, SIDE, 0.8);
    return K.slab(plan, 3, 4.6, { tone: "hi", hue: "sage", bevel: 0 }) + (gold > 0.02 ? K.slab(plan, 7.6, coat(count) * gold, { tone: "hi", hue: "ochre", bevel: 0 }) : ""); }).join("");
}

const dollars = (v: number) => `$${v.toFixed(2)}`;
export function TokenMeter() {
  const [batch, setBatch] = useState(32);
  const [go, setGo] = useState(0);
  const t = useClip(go, 4200), busy = t < 1;
  const made = millions(batch), count = made / TILE, each = PRICE / made;
  const run = (b: number) => { setBatch(b); setGo(go + 1); };
  const end = K.at([TRAY.x + TRAY.w, TRAY.y, 8]);
  return (
    <Plate title="Every hour costs the same three coins"
      controls={<>{[1, 8, 32].map((b) => <Btn key={b} on={batch === b} disabled={busy} onClick={() => run(b)}>Batch {b}</Btn>)}<Btn on={!batch} disabled={busy} onClick={() => run(0)}>Nobody asks</Btn></>}
      say={batch
        ? <><b>Batch {batch}, busy for one hour.</b> The GPU made {num(made, 1)} million tokens for {dollars(PRICE)}, so a million tokens cost <b>{dollars(each)}</b>. {batch === 1 ? "The coins lie thick on very few tiles." : batch === 8 ? "The same coins now cover more tiles, so the layer is thinner." : "The same coins cover almost the whole tray, so the layer is very thin."} One tile is half a million tokens. {dollars(PRICE)} an hour is an example price.</>
        : <><b>Nobody asked for an hour.</b> The clock went round and the {dollars(PRICE)} is gone, but the tray is empty. The busy hours have to pay for this one too. {dollars(PRICE)} an hour is an example price.</>}>
      <Scene w={W} h={H} label={batch ? `An hour meter with three coins on top feeds a machine with ${batch} request pegs. Its tray holds tiles for ${num(made, 1)} million tokens, and the gold of three coins is spread over them: ${dollars(each)} for a million tokens.` : "An hour meter with three coins on top feeds a machine with no requests. The clock went round and the tray is empty."}>
        {(f) => <>
          <Art html={BACK} />
          <Art html={hand(t)} /><Art html={coins(t)} />
          <Art html={pegs(batch, stage(t, 0, 0.12))} />
          <Art html={batch ? tilesOut(count, stage(t, 0.3, 0.8), stage(t, 0.84, 1)) : ""} />
          <Art html={LIP} />
          <Name at={K.at([STACK.x, STACK.y, MH + 34])} f={f} dy={-6}>{dollars(PRICE)} an hour</Name>
          <Name at={K.at([-5, -46, GH + 12])} f={f} dy={-14}>{batch ? `${batch} request${batch > 1 ? "s" : ""}` : "No requests"}</Name>
          <Name at={[W - 4, end[1]]} f={f} dy={-18} a="end">{batch ? "Tokens made" : "No tokens"}</Name>
        </>}
      </Scene>
    </Plate>
  );
}
