"use client";
/** A dot product as a picking machine: a cart fetches one pair from memory, a press uses it once, and the flat blocks go in the bin. */
import { useState } from "react";
import { Btn, Plate } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S, type Hue } from "@/components/iso/parts";
import type { Flat } from "@/components/iso/iso-kit";

/* The chapter's two lists, in FP16: 2 bytes per number. One pair is 4 bytes and buys 2 FLOPs. */
const DA = [3, 1, 4, 1, 5, 9], DB = [2, 7, 1, 8, 2, 8], N = DA.length;
const sum = (n: number) => DA.slice(0, n).reduce((a, v, i) => a + v * DB[i], 0);

const W = 640, H = 396;
const BENCH = box(-178, -56, 356, 116, 8);
const C = 20, PITCH = 22.4, RACK = box(-170, -48, 6 * PITCH + 5, 25, 1.4), FRONT = RACK.y + RACK.d;
const LOWZ = 18, HIGHZ = 41, ROOF = 64, LANE = -9; // the two shelves, and the middle of the cart's lane
const PRESS = 32, END = 86, FLAT = 7, CROWN = 74;
const BIN = box(104, -32, 66, 46, 2), RIM = 17;
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [RACK.x, RACK.y, ROOF + 4], [PRESS, -30, CROWN + 34]], W, H, { pad: 12, headroom: 4, azimuth: 62 });
const K = kit(P);
const colX = (i: number) => RACK.x + 2.5 + (i + 0.5) * PITCH;
const digit = (x: number, wall: number, z: number, v: number | string, size = 16) => k.faceTextSvg(k.sideMatrix([x, wall], z, P, "left"), String(v), { size, tone: "hi", anchor: "middle" });
/** A number block, its middle at (x, y). Pressed flat it loses its colour and its number. */
const block = (x: number, y: number, z: number, v: number, hue: Hue | undefined, h = C) => K.slab(box(x - C / 2, y - C / 2, C, C, 1), z, h, { tone: "hi", hue, bevel: 0.4 }) + (h > C - 2 ? digit(x, y + C / 2, z + 4.4, v) : "");

const BACK = (() => {
  const out = [K.bench(BENCH)];
  // memory: a plinth and a back wall
  out.push(K.slab(k.insetPlan(RACK, -2), 0, 4), K.slab(RACK, 4, LOWZ - 6, { tone: "hi", bevel: 0 }), L(Array.from({ length: 6 }, (_, i) => K.pane("left", FRONT, colX(i) - 7, colX(i) + 7, 7, 12)).join(""), { tone: "lo" }));
  out.push(K.slab(box(RACK.x, RACK.y, RACK.w, 3, 0.4), LOWZ - 2, ROOF - LOWZ + 2, { bevel: 0 }));
  // the lane: sleepers, two rails and a stop at the left end
  for (let x = -168; x <= 94; x += 13) out.push(K.slab(box(x, LANE - 12, 5, 24, 0.8), 0, 1.4, { tone: "lo", bevel: 0 }));
  for (const y of [-9.5, 6]) out.push(K.slab(box(-170, LANE + y, 269, 3.5, 0.8), 1.4, 3, { bevel: 0.3 }));
  return out.join("");
})();
/** One shelf with its numbers. A block that has left shows the print under it: memory keeps its copy. */
const shelf = (row: 0 | 1, gone: number) => {
  const z = row ? LOWZ : HIGHZ, list = row ? DB : DA, out = [K.slab(box(RACK.x, RACK.y, RACK.w, RACK.d, 0.6), z - 2, 2, { bevel: 0, tone: "hi" })];
  for (let i = 0; i <= N; i++) out.push(K.slab(box(RACK.x + 1.8 + i * PITCH, RACK.y + 3, 1.4, RACK.d - 3, 0.2), z, 21, { bevel: 0, crease: "none" }), i < N ? (i < gone ? k.faceTextSvg(k.topMatrix([colX(i) - 1, FRONT - 5], z, P), String(list[i]), { size: 15, tone: "mid", anchor: "middle" }) : block(colX(i), FRONT - C / 2 - 1, z, list[i], row ? "clay" : "blue")) : "");
  return out.join("");
};
const ROOF_ART = K.slab(k.insetPlan(RACK, -1.6), ROOF - 2, 4, { tone: "hi" }) + L(k.planOutline(k.insetPlan(RACK, 3), ROOF + 2, P), { tone: "faint" }) + k.corners(RACK, 5).map(([x, y]) => K.screw(x, y, ROOF + 2, 1.3)).join("");
const SHELVES = Array.from({ length: N + 1 }, (_, n) => shelf(1, n) + shelf(0, n) + ROOF_ART);

/** The cart, built round x = 0. */
const CART = (() => {
  const out: string[] = [];
  for (const y of [-7.5, 8]) for (const x of [-7.5, 7.5]) out.push(S(G.disc(-1.2, 1.2, 3.8, G.frameOf([x, LANE + y, 8.2], [0, 1, 0], [1, 0, 0], [0, 0, -1]), P), { tone: "mid" }));
  out.push(K.slab(box(-12.5, LANE - 11, 25, 23, 2), 9, 7, { tone: "hi" }), K.slab(box(-11, LANE - 10.5, 22, 21.5, 1), 16, 2, { tone: "mid", bevel: 0 }), D([-9, 9].map((x) => K.at([x, LANE + 12, 12.5])), { size: 0.7 }));
  return out.join("");
})();

const POSTS: Flat[] = [[PRESS - 19, LANE - 19], [PRESS + 19, LANE - 19], [PRESS - 19, LANE + 20], [PRESS + 19, LANE + 20]];
const post = ([x, y]: Flat) => K.post(x, y, 5, 0, 3) + K.post(x, y, 3, 3, CROWN - 3, { crease: "none" }) + L(k.sideArc(x, y, 3, 8, P, 16), { tone: "faint" });
const BACK_POSTS = POSTS.slice(0, 2).map(post).join("");
const RAM = K.slab(box(PRESS - 12, LANE - 12, 24, 24, 2), 0, 4.5, { tone: "hi" }) + k.corners(box(PRESS - 12, LANE - 12, 24, 24, 2), 4).map(([x, y]) => K.screw(x, y, 4.5, 1)).join("") + K.post(PRESS, LANE, 6, 4.5, 2);
const HEAD = (() => {
  const b = box(PRESS - 27, LANE - 24, 54, 49, 3), wall = b.y + b.d, out = [...POSTS.slice(2).map(post)];
  out.push(K.slab(b, CROWN, 30, { tone: "hi", bevel: 0.9 }), L(k.planOutline(k.insetPlan(b, 3.4), CROWN + 30, P), { tone: "faint" }), ...k.corners(b, 7).map(([x, y]) => K.screw(x, y, CROWN + 30, 1.5)));
  out.push(K.post(PRESS, LANE, 10, CROWN + 30, 2), K.knurled(PRESS, LANE, 8, CROWN + 32, 5, 28));
  out.push(L(K.pane("left", wall, PRESS - 22.5, PRESS + 22.5, CROWN + 3.5, CROWN + 26.5), { tone: "mid" }), `<path d="${K.pane("left", wall, PRESS - 20.5, PRESS + 20.5, CROWN + 5.5, CROWN + 24.5)}" class="iso-line" data-tone="lo" style="fill:var(--card)"/>`);
  out.push(L([8, 13, 18].map((z) => K.pane("right", b.x + b.w, b.y + 9, wall - 9, CROWN + z, CROWN + z + 2.2)).join(""), { tone: "lo" }));
  return out.join("");
})();
const HEAD_WALL = LANE + 25;

/* The bin: twelve flat blocks fill two layers. */
const spot = (j: number) => { const q = j % 6; return { x: BIN.x + 13 + (q % 3) * 20, y: BIN.y + 12.6 + Math.floor(q / 3) * 20.6, z: 2 + Math.floor(j / 6) * FLAT }; };
const BIN_BACK = K.slab(BIN, 0, 2, { bevel: 0 }) + K.slab(box(BIN.x, BIN.y, BIN.w, 2.2, 0.4), 2, RIM - 2, { bevel: 0 }) + K.slab(box(BIN.x, BIN.y, 2.2, BIN.d, 0.4), 2, RIM - 2, { bevel: 0 }) + K.slab(box(99, LANE - 12, 4, 24, 0.8), 0, 8);
const BIN_FRONT = K.slab(box(BIN.x + BIN.w - 2.2, BIN.y, 2.2, BIN.d, 0.4), 2, RIM - 2, { tone: "hi", bevel: 0 }) + K.slab(box(BIN.x, BIN.y + BIN.d - 2.2, BIN.w, 2.2, 0.4), 2, RIM - 2, { tone: "hi", bevel: 0 })
  + `<path class="iso-hole" d="${K.pane("left", BIN.y + BIN.d, BIN.x + 24, BIN.x + 42, 9, 13)}"/>` + D([6, 60].map((x) => K.at([BIN.x + x, BIN.y + BIN.d, 9.5])), { size: 0.7 });
const flat = (x: number, y: number, z: number) => block(x, y, z, 0, undefined, FLAT);

/* A small sign that shows the sum the press is doing. */
const SIGN = box(76, 38, 94, 15, 2), SIGN_ART = K.slab(k.insetPlan(SIGN, -2), 0, 3) + K.slab(SIGN, 3, 19, { tone: "hi", bevel: 0.6 }) + `<path d="${K.pane("left", 53, 80, 166, 4.5, 20)}" class="iso-line" data-tone="mid" style="fill:var(--card)"/>`;

/* The tally board: one peg per byte, one peg per FLOP, at the same spacing. */
const BOARD = box(-168, 24, 24 * 9.6 + 8, 28, 2), hole = (r: number, i: number): Flat => [BOARD.x + 8.8 + i * 9.6, BOARD.y + 8 + r * 12];
const BOARD_ART = K.slab(BOARD, 0, 5, { tone: "hi", bevel: 0.7 }) + L(k.planOutline(k.insetPlan(BOARD, 2), 5, P), { tone: "faint" }) + `<path class="iso-hole" d="${[0, 1].flatMap((r) => Array.from({ length: 24 }, (_, i) => `${k.ring(...hole(r, i), 2.6, 5, P, 14)}Z`)).join("")}"/>`;
const peg = (r: number, i: number, lift = 0) => K.post(...hole(r, i), 3, 5 + lift, 6, { tone: "hi", hue: r ? "clay" : "ochre" });
const pegs = (r: number, from: number, to: number, lift = 0) => Array.from({ length: Math.max(0, to - from) }, (_, i) => peg(r, from + i, lift)).join("");

export function UsedOnce() {
  const [run, setRun] = useState({ from: 0, to: 0, key: 0 });
  const t = useClip(run.key, run.to - run.from > 1 ? 1250 * (run.to - run.from) : 3600), busy = t < 1 && run.to > run.from;
  const c = run.from + (run.to - run.from) * t, i = busy ? Math.min(run.to - 1, Math.floor(c)) : Math.max(0, run.to - 1), u = busy ? c - i : 1, done = run.to;
  const idle = !done; // nothing fetched yet: the cart waits at the first pair
  // one trip: back to the shelf, take the pair, ride to the press, press, ride to the end, tip into the bin
  const back = i ? stage(u, 0, 0.16) : 1, take = idle ? 0 : stage(u, 0.17, 0.29), ride = idle ? 0 : stage(u, 0.3, 0.48), hit = stage(u, 0.49, 0.58), rise = stage(u, 0.61, 0.69), go = idle ? 0 : stage(u, 0.68, 0.82), fall = Math.max(0, Math.min(1, (u - 0.82) / 0.16));
  const x = (END + (colX(i) - END) * back) + (PRESS - colX(i)) * ride + (END - PRESS) * go;
  const gone = idle ? 0 : u > 0.17 ? i + 1 : i, pressed = idle ? 0 : u > 0.58 ? i + 1 : i, landed = idle ? 0 : u >= 0.98 ? i + 1 : i;
  const h = C - (C - FLAT) * hit, y = FRONT - C / 2 - 1 + (LANE - FRONT + C / 2 + 1) * take, total = sum(pressed), drop = (1 - stage(u, 0.17, 0.3)) * 9, drop2 = (1 - stage(u, 0.58, 0.68)) * 9;
  const top = LOWZ + 2 * h, ram = 66 - (66 - top) * (hit < 1 ? stage(u, 0.44, 0.5) * ((66 - 58) / (66 - top)) + (hit > 0 ? 1 - 8 / (66 - top) : 0) : 1 - rise);
  const held = !idle && u > 0.17 && fall === 0;
  const tip = (j: number) => { const s = spot(j), from = LOWZ + (j % 2 ? 0 : FLAT), q = Math.max(0, Math.min(1, fall * 1.25 - (j % 2 ? 0.25 : 0))); return flat(END + (s.x - END) * q, LANE + (s.y - LANE) * q, from + (s.z - from) * q * q + 15 * q * (1 - q)); };
  const start = (to: number) => setRun({ from: done, to, key: run.key + 1 }), a = DA[i], b = DB[i];
  return (
    <Plate title="Fetched, used once, thrown away"
      controls={<><Btn main disabled={busy || done === N} onClick={() => start(done + 1)}>{done ? "Next pair" : "Fetch the first pair"}</Btn><Btn disabled={busy || done === N} onClick={() => start(N)}>Run all</Btn><Btn disabled={busy || !done} onClick={() => setRun({ from: 0, to: 0, key: run.key })}>Start over</Btn></>}
      say={idle ? <><b>Two lists of six numbers wait in memory.</b> Each number is FP16, so it takes 2 bytes. The cart fetches one pair at a time.</>
        : busy ? <><b>Pair {i + 1} of {N}: {a} and {b}.</b> Fetching them moves 4 bytes. The press multiplies them and adds the result to the total: one MAC, 2 FLOPs.</>
        : done < N ? <><b>{a} × {b} = {a * b}, so the total is {total}.</b> So far {done} MAC{done > 1 ? "s" : ""}: {2 * done} FLOPs ÷ {4 * done} bytes = 0.5 FLOP per byte. The used pair is in the bin.</>
        : <><b>6 MACs: 12 FLOPs ÷ 24 bytes = 0.5 FLOP per byte.</b> A longer list adds 2 FLOPs and 4 bytes with every pair, so the answer stays 0.5. Memory keeps its numbers. The bin holds the chip’s used copies.</>}>
      <Scene w={W} h={H} label={`A memory rack with two rows of six number blocks, a cart, a press and a bin. ${pressed} of ${N} pairs used. Total ${total}, ${2 * pressed} FLOPs, ${4 * gone} bytes, ${2 * landed} used blocks in the bin.`}>
        {(f) => <>
          <Art html={BACK} /><Art html={SHELVES[gone]} /><Art html={BACK_POSTS} />
          <Art html={CART} transform={k.translateAlong(P, [x, 0, 0])} />
          {held && <Art html={block(x, y, LOWZ, b, hit > 0.5 ? undefined : "clay", h) + block(x, y, LOWZ + h + 3 * (1 - take), a, hit > 0.5 ? undefined : "blue", h)} />}
          <Art html={RAM} transform={k.translateAlong(P, [0, 0, ram])} /><Art html={K.post(PRESS, LANE, 4, ram + 6.5, CROWN - ram - 6.5, { crease: "none" })} />
          <Art html={HEAD} /><Art html={digit(PRESS, HEAD_WALL, CROWN + 8.6, total, 18)} />
          <Art html={BIN_BACK} /><Art html={Array.from({ length: 2 * landed }, (_, j) => { const s = spot(j); return flat(s.x, s.y, s.z); }).join("")} />
          {busy && fall > 0 && landed === i && <Art html={tip(2 * i + 1) + tip(2 * i)} />}
          <Art html={BIN_FRONT} />
          <Art html={SIGN_ART} /><Art html={digit(123, 53, 7, idle ? "a × b" : pressed > i ? `${a} × ${b} = ${a * b}` : gone > i ? `${a} × ${b}` : "", 15)} />
          <Art html={BOARD_ART} />
          <Art html={pegs(0, 0, 4 * (gone - (busy && gone > i ? 1 : 0))) + (busy && gone > i ? pegs(0, 4 * i, 4 * gone, drop) : "")} />
          <Art html={pegs(1, 0, 2 * (pressed - (busy && pressed > i ? 1 : 0))) + (busy && pressed > i ? pegs(1, 2 * i, 2 * pressed, drop2) : "")} />
          <Name at={K.at([colX(2), RACK.y, ROOF + 2])} f={f} dy={-12}>Memory</Name>
          <Name at={K.at([PRESS, LANE - 24, CROWN + 37])} f={f} dy={-9}>Total</Name>
          <Name at={[W - 6, K.at([BIN.x + 40, BIN.y, RIM])[1]]} f={f} a="end" dy={-16}>Used once</Name>
          <Name at={[4, H - 6]} f={f} a="start" dy={-22} c="var(--ochre)">Bytes: {4 * gone}</Name>
          <Name at={[4, H - 6]} f={f} a="start" c="var(--clay)">FLOPs: {2 * pressed}</Name>
        </>}
      </Scene>
    </Plate>
  );
}
