"use client";
/** Tiling as a workbench: a crane brings two strips of numbers from a big store to a small tray, a press makes one 2×2 block of C, the crane puts it away. */
import { useState } from "react";
import { Btn, Plate } from "@/components/kit";
import { Art, Name, Scene, useClip } from "@/components/iso/scene";
import { box, k, kit, L, type Hue } from "@/components/iso/parts";
import type { Plane, Point3 } from "@/components/iso/iso-kit";

/* The model: C = A × B on 4×4 grids. The first three rows and columns are the numbers of the chapter's worked example. */
const N = 4, T = 2;
const A = [[1, 2, 0, 1], [0, 1, 3, 1], [2, 0, 1, 0], [1, 1, 0, 2]], B = [[1, 0, 2, 1], [0, 1, 1, 0], [1, 1, 0, 2], [2, 0, 1, 1]];
const C = A.map((row) => B[0].map((_, j) => row.reduce((s, a, i) => s + a * B[i][j], 0)));
const TILES = [0, 1, 2, 3].map((i) => ({ r: Math.floor(i / 2) * T, c: (i % 2) * T }));
/** One strip is two rows of A or two columns of B. A tile needs one of each. */
const STRIP = T * N, PER_TILE = 2 * STRIP, ONE_BY_ONE = 2 * T * T * N, MACS = T * T * N;

const W = 640, H = 400;
const BENCH = box(-184, -72, 396, 142, 8);
const RAIL_Z = 82, RAIL_Y = -63;
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-172, RAIL_Y, RAIL_Z + 14]], W, H, { pad: 9, headroom: 4, azimuth: 57 });
const K = kit(P);
const Q = 15, THICK = 5; // one place on a board, and how thick a number tile is
const STORE = box(-172, -58, 212, 72, 2), STORE_H = 30, BOARDS = [-166, -96, -26], ROW0 = -52;
const TRAY = { x: 56, y: -42, z: 7 };

const tile = (x: number, y: number, v: number, hue?: Hue, h = THICK) => K.slab(box(x + 0.8, y + 0.8, Q - 1.6, Q - 1.6, 1.6), 0, h, { tone: "hi", hue, bevel: 0 })
  + k.faceTextSvg(k.topMatrix([x + Q / 2, y + Q / 2 + 4.1], h, P), `${v}`, { size: 11.5, tone: "hi", anchor: "middle" });
/** A piece of a matrix, laid out from its own corner at height 0. */
const piece = (m: number[][], r: number, c: number, rows: number, cols: number, hue?: Hue, h = THICK) => Array.from({ length: rows * cols }, (_, i) => { const a = Math.floor(i / cols), b = i % cols; return tile(b * Q, a * Q, m[r + a][c + b], hue, h); }).join("");
const A_STRIP = [0, 2].map((r) => piece(A, r, 0, T, N, "blue")), B_STRIP = [0, 2].map((c) => piece(B, 0, c, N, T, "clay")), C_BLOCK = TILES.map((t) => piece(C, t.r, t.c, T, T, "sage"));
const A_PLAIN = [0, 2].map((r) => piece(A, r, 0, T, N)), B_BOARD = [0, 2].map((lit) => Array.from({ length: N * N }, (_, i) => tile((i % N) * Q, Math.floor(i / N) * Q, B[Math.floor(i / N)][i % N], Math.floor((i % N) / T) * T === lit ? "clay" : undefined)).join(""));
const sockets = (x: number, y: number, z: number, rows: number, cols: number) => `<path class="iso-hole" style="fill:var(--anatomy-shade-1)" d="${Array.from({ length: rows * cols }, (_, i) => k.planOutline(box(x + (i % cols) * Q + 1.6, y + Math.floor(i / cols) * Q + 1.6, Q - 3.2, Q - 3.2, 1.4), z, P, 3)).join("")}"/>`;

/* two counting rows in front of the store: one brick stands for 8 numbers */
const BRICK = 13, SLOW_Y = 23, FAST_Y = 45, COUNT_X = -170;
const BACK = (() => {
  const out = [K.bench(BENCH)], { x, y, w, d } = STORE, face = y + d;
  // the crane's rail on three posts
  for (const px of [-176, 46, 202]) out.push(K.slab(box(px - 6, RAIL_Y - 6, 12, 12, 2), 0, 4), K.post(px, RAIL_Y, 3.4, 4, RAIL_Z - 4, { crease: "none" }), K.post(px, RAIL_Y, 4.6, RAIL_Z - 4, 4));
  out.push(K.slab(box(-181, RAIL_Y - 4, 388, 8, 1), RAIL_Z, 5, { tone: "hi" }), L(k.segment([-181, RAIL_Y + 4, RAIL_Z + 2.5], [207, RAIL_Y + 4, RAIL_Z + 2.5], P), { tone: "faint" }));
  // the store: a tall cabinet with a board for each matrix on top
  out.push(K.slab(k.insetPlan(STORE, 3), 0, 4, { tone: "lo" }), K.slab(k.insetPlan(STORE, 1.5), 4, STORE_H - 7, { tone: "hi" }), K.slab(STORE, STORE_H - 3, 3, { tone: "hi", bevel: 0.8 }));
  BOARDS.forEach((bx, i) => {
    out.push(sockets(bx, ROW0, STORE_H, N, N), L(k.planOutline(box(bx - 2, ROW0 - 2, 64, 64, 2), STORE_H, P), { tone: "lo" }));
    out.push(L(K.pane("left", face - 1.5, bx, bx + 60, 6, 25), { tone: "mid" }), `<path d="${K.pane("left", face - 1.5, bx + 20, bx + 40, 8, 24)}" class="iso-line" data-tone="mid" style="fill:var(--card)"/>`);
    out.push(k.faceTextSvg(k.sideMatrix([bx + 30, face - 1.5], 11.2, P, "left"), "ABC"[i], { size: 13.5, tone: "hi", anchor: "middle" }));
    for (const q of [5, 47]) out.push(K.slab(box(bx + q, face - 1.5, 8, 2, 0.8), 14, 2, { crease: "none", bevel: 0 }));
  });
  out.push(L([9, 14, 19].map((z) => K.pane("right", x + w - 1.5, y + 12, y + d - 12, z, z + 2)).join(""), { tone: "lo" }));
  // the counting rows
  for (const [cy, n] of [[SLOW_Y, 16], [FAST_Y, 8]]) {
    out.push(K.slab(box(COUNT_X - 3, cy - 3, n * BRICK + 5, 17, 1.5), 0, 2, { bevel: 0 }));
    out.push(L(Array.from({ length: n }, (_, i) => k.planOutline(box(COUNT_X + i * BRICK + 0.8, cy, BRICK - 2.2, 11, 1), 2, P, 3)).join(""), { tone: "lo" }));
  }
  // the small tray, bent round a corner: A's strip, B's strip, and the place where they meet
  const { x: tx, y: ty, z } = TRAY, e = 4.5, ring: Plane[] = [[tx + 60 - e, ty - e], [tx + 90 + e, ty - e], [tx + 90 + e, ty + 90 + e], [tx - e, ty + 90 + e], [tx - e, ty + 60 - e], [tx + 60 - e, ty + 60 - e]];
  const grow = (by: number): Plane[] => [[tx + 60 - e - by, ty - e - by], [tx + 90 + e + by, ty - e - by], [tx + 90 + e + by, ty + 90 + e + by], [tx - e - by, ty + 90 + e + by], [tx - e - by, ty + 60 - e - by], [tx + 60 - e - by, ty + 60 - e - by]];
  const S1 = (r: Plane[], a: number, h: number, tone: "mid" | "hi") => k.solidSvg(k.extrude(r, a, h, P, { convex: false }), { tone });
  out.push(S1(grow(1.6), 0, 2.5, "mid"), S1(ring, 2.5, z - 2.5, "hi"));
  out.push(sockets(tx + 60, ty, z, N, T), sockets(tx, ty + 60, z, T, N), sockets(tx + 60, ty + 60, z, T, T));
  return out.join("");
})();
const brick = (hue?: Hue) => K.slab(box(0.8, 0, BRICK - 2.2, 11, 1), 2, 8, { tone: "hi", hue, bevel: 0 });
const BRICKS = { slow: brick(), fast: brick("ochre") };

/* the press: a box beside the tray, and a head with four pads that slides out over the corner */
const PRESS = box(169, 13, 34, 40, 2.5);
const PRESS_ART = (() => {
  const { x, y, w, d } = PRESS, out = [K.slab(k.insetPlan(PRESS, -2), 0, 4), K.slab(PRESS, 4, 24, { tone: "hi", bevel: 0.8 })];
  out.push(...k.corners(PRESS, 5).map(([a, b]) => K.screw(a, b, 28, 1.3)), K.post(x + w / 2, y + d / 2, 7, 28, 3), K.knurled(x + w / 2, y + d / 2, 5.4, 31, 5, 22));
  out.push(L([10, 15, 20].map((z) => K.pane("right", x + w, y + 8, y + d - 8, z, z + 2)).join(""), { tone: "lo" }), `<path d="${K.pane("left", y + d, x + 6, x + w - 6, 9, 23)}" class="iso-line" data-tone="mid" style="fill:var(--card)"/>`);
  out.push(k.faceTextSvg(k.sideMatrix([x + w / 2, y + d], 11.8, P, "left"), "×+", { size: 12, tone: "hi", anchor: "middle" }));
  return out.join("");
})();
const HEAD = [[0, 0], [15, 0], [0, 15], [15, 15]].map(([a, b]) => K.slab(box(118 + a, 20 + b, 11, 11, 1.4), 0, 2.4, { tone: "lo", bevel: 0 })).join("") + K.slab(box(116.5, 18.5, 30.5, 29, 2), 2.4, 5, { tone: "hi", lit: true }) + [[121, 23], [141, 23], [121, 43], [141, 43]].map(([a, b]) => K.screw(a, b, 7.4, 1.2)).join("");

const arm = (x: number) => K.slab(box(147 + x, 27, 23 - x, 12, 0.6), 3.2, 3.4, { tone: "mid", bevel: 0 });

/* the crane: a boom on the rail, and a cross that grips a strip along its middle seam */
const boom = K.slab(box(-9, RAIL_Y - 6, 18, 13, 1.5), RAIL_Z + 5, 5, { tone: "hi" }) + K.screw(-5, RAIL_Y, RAIL_Z + 10, 1.2) + K.screw(5, RAIL_Y, RAIL_Z + 10, 1.2) + K.slab(box(-2.8, RAIL_Y + 7, 5.6, 104, 0.8), RAIL_Z + 5, 5) + K.slab(box(-4.4, RAIL_Y + 111, 8.8, 3, 0.8), RAIL_Z + 4, 7);
const CROSS = K.slab(box(-2, -27, 4, 54, 1.4), 0, 3) + K.slab(box(-27, -2, 54, 4, 1.4), 0, 3) + K.post(0, 0, 4.6, 3, 3, { tone: "hi" });
const rod = (tip: number) => K.post(0, 0, 1.8, tip + 6, RAIL_Z - tip - 4, { crease: "none" }) + K.slab(box(-5.5, -6, 11, 12, 1.2), RAIL_Z + 2, 10, { tone: "hi" }) + K.post(0, 0, 1.8, RAIL_Z + 12, 8, { crease: "none" }) + K.post(0, 0, 3, RAIL_Z + 20, 2);

/* One tile, as stops of the crane: seconds to get there, place, and height of the cross. */
const HIGH = 58, PARK: Point3 = [104, -14, HIGH], TOP = STORE_H + THICK, LOW = TRAY.z + THICK;
type What = "a" | "b" | "c";
const SRC = { a: (i: number): Plane => [BOARDS[0], ROW0 + TILES[i].r * Q], b: (i: number): Plane => [BOARDS[1] + TILES[i].c * Q, ROW0], c: (i: number): Plane => [BOARDS[2] + TILES[i].c * Q, ROW0 + TILES[i].r * Q] };
const DST: Record<What, Plane> = { a: [TRAY.x, TRAY.y + 60], b: [TRAY.x + 60, TRAY.y], c: [TRAY.x + 60, TRAY.y + 60] }, HALF: Record<What, Plane> = { a: [30, 15], b: [15, 30], c: [15, 15] };
const mid = (w: What, [x, y]: Plane, z: number): Point3 => [x + HALF[w][0], y + HALF[w][1], z];
const TIMES = [0, 0.4, 0.2, 0.2, 0.55, 0.2, 0.2, 0.5, 0.2, 0.2, 0.5, 0.2, 0.2, 0.2, 0.75, 0.3, 0.2, 0.2, 0.4, 0.2, 0.2, 0.3];
const AT = TIMES.map((_, i) => TIMES.slice(0, i + 1).reduce((a, b) => a + b, 0)), LONG = AT[AT.length - 1];
const stopsOf = (i: number): Point3[] => {
  const trip = (w: What, from: Plane, zf: number, to: Plane, zt: number) => [mid(w, from, HIGH), mid(w, from, zf), mid(w, from, HIGH), mid(w, to, HIGH), mid(w, to, zt), mid(w, to, HIGH)];
  return [PARK, ...trip("a", SRC.a(i), TOP, DST.a, LOW), ...trip("b", SRC.b(i), TOP, DST.b, LOW), PARK, PARK, ...trip("c", DST.c, LOW, SRC.c(i), TOP), PARK];
};
const STOPS = TILES.map((_, i) => stopsOf(i));
const ease = (p: number) => { const q = Math.max(0, Math.min(1, p)); return q * q * (3 - 2 * q); };
/** Where everything is at `u` (0 to 1) of tile `i`. */
function poseOf(i: number, u: number) {
  const s = u * LONG, n = Math.max(1, AT.findIndex((v) => s <= v + 1e-9)), a = STOPS[i][n - 1], b = STOPS[i][n], q = ease((s - AT[n - 1]) / TIMES[n]);
  const held: What | null = s >= AT[2] && s < AT[5] ? "a" : s >= AT[8] && s < AT[11] ? "b" : s >= AT[16] && s < AT[19] ? "c" : null;
  const p = (s - AT[13]) / 0.75;
  return { at: a.map((v, j) => v + (b[j] - v) * q) as Point3, held, a: s >= AT[5], b: s >= AT[11], made: p >= 0.5 && s < AT[16], stored: s >= AT[19], out: ease(p / 0.36) - ease((p - 0.64) / 0.36), dip: ease((p - 0.36) / 0.12) - ease((p - 0.52) / 0.12), left: THICK * (1 - ease(s / 0.36)), s };
}

export function TileBench() {
  const [run, setRun] = useState({ from: 0, to: 0, key: 0 });
  const t = useClip(run.key, run.to === run.from ? 0 : 6000), busy = t < 1, v = run.from + (run.to - run.from) * t;
  const rest = !busy, i = rest ? Math.max(0, run.to - 1) : Math.min(3, Math.floor(v)), u = rest ? 1 : v - i, idle = rest && run.to === 0;
  const p = poseOf(i, u), done = idle ? 0 : i + (p.stored ? 1 : 0), now = TILES[i];
  const inA = !idle && p.a, inB = !idle && p.b, pressed = !idle && (p.made || p.s >= AT[14]);
  const carried = idle ? 0 : i * PER_TILE + (inA ? STRIP : 0) + (inB ? STRIP : 0), slow = idle ? 0 : (i + (pressed ? 1 : 0)) * ONE_BY_ONE;
  const go = (from: number, to: number) => setRun({ from, to, key: run.key + 1 });
  const move = (x: number, y: number, z: number) => k.translateAlong(P, [x, y, z]);
  const heldArt = p.held === "a" ? A_STRIP[now.r / T] : p.held === "b" ? B_STRIP[now.c / T] : C_BLOCK[i];
  return (
    <Plate title="Bring a tile, use it up, move on"
      controls={<><Btn main disabled={busy || run.to === 4} onClick={() => go(run.to, run.to + 1)}>Next tile</Btn><Btn disabled={busy} onClick={() => go(run.to === 4 ? 0 : run.to, 4)}>Run all</Btn><Btn disabled={busy || run.to === 0} onClick={() => go(0, 0)}>Start over</Btn></>}
      say={idle ? <><b>C = A × B, but the three grids need {3 * N * N} places and the fast tray has {PER_TILE + T * T}.</b> So the work is cut into four tiles. Each one makes a 2×2 block of C.</>
        : busy ? <><b>Tile {i + 1} of 4.</b> {!inA ? <>{i > 0 && "The tray is cleared. "}A copy of rows {now.r + 1} and {now.r + 2} of A goes to the tray: {STRIP} numbers.</> : !inB ? <>Now columns {now.c + 1} and {now.c + 2} of B: {STRIP} more numbers.</> : !pressed ? <>The press does {MACS} multiply-adds, and every number it needs is already in the tray.</> : <>The finished block goes to its place in C.</>}</>
        : run.to < 4 ? <><b>Tile {run.to} of 4: {PER_TILE} numbers came in, and each was used {T} times.</b> With no tray, each of its {MACS} multiply-adds would fetch both inputs from the store: {ONE_BY_ONE} numbers.</>
        : <><b>{4 * PER_TILE} numbers carried in, not {4 * ONE_BY_ONE},</b> and the {N * N} results travel back either way. With tiles of size T, each number is reused about T times, so bigger tiles mean less traffic, and the size of the tray sets the limit.</>}>
      <Scene w={W} h={H} label={`A tall store with grids A, B and C, a crane, a small tray and a press. ${done} of 4 blocks of C are done. ${carried} numbers carried in so far, against ${slow} when both inputs are fetched for every multiply-add.`}>
        {(f) => <>
          <Art html={BACK} />
          {[0, 1].map((h) => <Art key={h} html={now.r / T === h ? A_STRIP[h] : A_PLAIN[h]} transform={move(BOARDS[0], ROW0 + h * T * Q, STORE_H)} />)}
          <Art html={B_BOARD[now.c / T]} transform={move(BOARDS[1], ROW0, STORE_H)} />
          {C_BLOCK.map((html, j) => j < done && <Art key={j} html={html} transform={move(...SRC.c(j), STORE_H)} />)}
          {Array.from({ length: slow / 8 }, (_, j) => <Art key={j} html={BRICKS.slow} transform={move(COUNT_X + j * BRICK, SLOW_Y, 0)} />)}
          {Array.from({ length: carried / 8 }, (_, j) => <Art key={j} html={BRICKS.fast} transform={move(COUNT_X + j * BRICK, FAST_Y, 0)} />)}
          {!idle && i > 0 && p.left > 0.2 && <><Art html={piece(B, 0, TILES[i - 1].c, N, T, "clay", p.left)} transform={move(...DST.b, TRAY.z)} /><Art html={piece(A, TILES[i - 1].r, 0, T, N, "blue", p.left)} transform={move(...DST.a, TRAY.z)} /></>}
          {inB && <Art html={B_STRIP[now.c / T]} transform={move(...DST.b, TRAY.z)} />}
          {inA && <Art html={A_STRIP[now.r / T]} transform={move(...DST.a, TRAY.z)} />}
          {!idle && p.made && <Art html={C_BLOCK[i]} transform={move(...DST.c, TRAY.z)} />}
          {!idle && p.out > 0.01 && <g transform={move(0, 0, 16 - 3.8 * p.dip)}><Art html={HEAD} transform={move(54 * (1 - p.out), 0, 0)} />{54 * (1 - p.out) < 21 && <Art html={arm(54 * (1 - p.out))} />}</g>}
          <Art html={PRESS_ART} />
          {!idle && p.held && <Art html={heldArt} transform={move(p.at[0] - HALF[p.held][0], p.at[1] - HALF[p.held][1], p.at[2] - THICK)} />}
          <Art html={CROSS} transform={move(...(idle ? PARK : p.at))} />
          <Art html={boom} transform={move(idle ? PARK[0] : p.at[0], 0, 0)} />
          <Art html={rod(idle ? PARK[2] : p.at[2])} transform={move(idle ? PARK[0] : p.at[0], idle ? PARK[1] : p.at[1], 0)} />
          <Name at={K.at([-184, -58, 48])} f={f} dy={-16} a="end">Slow</Name><Name at={K.at([-184, -58, 48])} f={f} a="end">store</Name>
          <Name at={[W - 6, K.at([212, 30, -16])[1]]} f={f} dy={8} a="end">Press</Name>
          <Name at={K.at([70, 70, -16])} f={f} dy={34}>Fast tray</Name>
          <Name at={[8, H]} f={f} dy={-30} a="start">No tray: {slow}</Name>
          <Name at={[8, H]} f={f} dy={-8} a="start" c="var(--ochre)">Carried in: {carried}</Name>
        </>}
      </Scene>
    </Plate>
  );
}
