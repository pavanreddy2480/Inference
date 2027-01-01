"use client";
/** An upright loom. Every token is a spool on the top beam and a peg on the left post; each crossing holds one bead, which is one pair of tokens. */
import { useState } from "react";
import { Btn, Plate, Range, useEase } from "@/components/kit";
import { Art, Name, Scene } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S, type Hue } from "@/components/iso/parts";
import type { Flat, SolidPaths } from "@/components/iso/iso-kit";

const WIDTH = 8, PAIR = 4 * WIDTH, MOST = 24; // d = 8 numbers a token; each pair costs 2d to compare and 2d to collect
const fmt = (v: number) => v.toLocaleString("en-US");

const W = 640, H = 420, C = 8, X0 = -98, Z1 = 222, Z0 = Z1 - MOST * C; // the cloth grows right and down from X0, Z1
const BENCH = box(-134, -46, 284, 118, 8), LEFT = X0 - 13, RIGHT = X0 + MOST * C + 5, POST = 8, TOP = Z1 + 4;
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [LEFT, 0, TOP + 18], [RIGHT, 0, TOP + 18]], W, H, { pad: 8, headroom: 4, azimuth: 64 });
const K = kit(P);
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const colX = (i: number) => X0 + (i + 0.5) * C, rowZ = (j: number) => Z1 - (j + 0.5) * C;

/** Beads that never overlap on screen, drawn as one solid. */
const beads = (at: Flat[], hue: Hue) => {
  const all = at.map(([c, r]) => k.slabOf(box(colX(c) - 3, 0, 6, 2.6, 0.5), rowZ(r) - 3, 6, P, 2)), join = (get: (p: SolidPaths) => string) => all.map(get).join("");
  return S({ fill: join((p) => p.fill), outline: join((p) => p.outline), crease: "", top: join((p) => p.top), shades: range(k.SHADES).map((i) => join((p) => p.shades[i])) }, { hue, tone: "hi" });
};
/* One more token adds a column for the older rows, and a row of its own. */
const COLUMN = range(MOST).map((i) => beads(range(i).map((r): Flat => [i, r]), "clay"));
const ROW = range(MOST).map((i) => beads(range(i + 1).map((c): Flat => [c, i]), "clay"));
const NEW_ROW = range(MOST).map((i) => beads(range(i + 1).map((c): Flat => [c, i]), "ochre"));

const ROLL = G.frameOf([0, 1, 11], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
const FACING = Math.atan2(0.5, 0.866 * Math.sin((64 * Math.PI) / 180)); // the side of the roller the reader sees
const SPOOL = range(MOST).map((i) => [undefined, "blue" as const].map((hue) => K.post(colX(i), 1, 3, TOP + 8, 7, { tone: "hi", hue, crease: "lo" }) + (hue ? "" : D([K.at([colX(i), 1, TOP + 15])], { size: 0.5 }))));
const PEG = range(MOST).map((j) => [undefined, "blue" as const, "ochre" as const].map((hue) => S(G.disc(POST / 2 + 1, POST / 2 + 4, 2.7, G.frameOf([LEFT + POST / 2, 0, rowZ(j)], [0, 1, 0], [1, 0, 0], [0, 0, -1]), P), { tone: "hi", hue })));
const WARP = range(MOST).map((i) => L(k.segment([colX(i), 1, TOP], [colX(i), 5, 14], P), { tone: "lo", free: true }));

const foot = (x: number) => {
  const p = box(x - 3, -36, POST + 6, 72, 3), brace = (s: 1 | -1) => S(G.prismOf(G.frameOf([x + 2, 1, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]), [[s * 3, 7], [s * 28, 7], [s * 28, 10], [s * 3, 20]], 0, 4, P), { tone: "hi" });
  return { low: K.slab(p, 0, 7, { bevel: 0.6 }) + [-31, 31].map((y) => K.screw(x + POST / 2, y, 7, 1.5)).join("") + brace(-1), high: brace(1) };
};
const post = (x: number) => K.slab(box(x, -4, POST, 10, 1), 7, TOP - 7, { tone: "hi" });
const BACK = (() => {
  const f = foot(LEFT), out = [K.bench(BENCH, { ruler: true }), f.low, post(LEFT), f.high];
  out.push(S(G.disc(LEFT + POST, RIGHT, 5, ROLL, P), { tone: "mid" }), L([-70, -20, 30, 74].map((x) => k.pathOf(range(13).map((i) => K.at(G.pointOf(ROLL, x, 5, FACING + (i / 12 - 0.5) * Math.PI))))).join(""), { tone: "faint" }));
  return out.join("");
})();
const NEAR = (() => {
  const f = foot(RIGHT), x = RIGHT + POST, out = [f.low, post(RIGHT), f.high];
  // the cloth roller comes out through the right post: a ratchet wheel and its crank
  const teeth = range(36).map((i): Flat => { const a = (i / 36) * 2 * Math.PI, r = i % 2 ? 8 : 9.6; return [r * Math.cos(a), r * Math.sin(a)]; }), A = G.frameOf([0, 1, 20], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  out.push(S(G.disc(x, x + 3, 6, A, P), { tone: "mid" }), S(G.prismOf(A, teeth, x + 3, x + 6, P), { tone: "hi", crease: "lo" }), S(G.disc(x + 6, x + 9, 4, A, P), { tone: "hi" }), S(G.prismOf(A, [[-3, -3], [3, -3], [2.4, 20], [-2.4, 20]], x + 9, x + 11.5, P), { tone: "hi" }), S(G.disc(x + 11.5, x + 24, 3, G.frameOf([0, 1, 37], [1, 0, 0], [0, 1, 0], [0, 0, 1]), P), { tone: "hi" }));
  // the top beam
  const beam = box(LEFT - 5, -6, RIGHT - LEFT + POST + 10, 14, 2);
  out.push(K.slab(beam, TOP, 8, { tone: "hi", bevel: 0.6 }), D([LEFT + 4, RIGHT + 4].map((q) => K.at([q, 8, TOP + 4])), { size: 1 }));
  return out.join("");
})();
/* The counter on the bench. */
const BOX = box(44, 38, 62, 28, 3), BOXH = 30;
const COUNTER = K.slab(k.insetPlan(BOX, -2.5), 0, 3) + K.slab(BOX, 3, BOXH - 3, { tone: "hi", bevel: 0.8 }) + k.corners(BOX, 5).map(([x, y]) => K.screw(x, y, BOXH, 1.3)).join("")
  + `<path d="${K.pane("left", 66, 50, 100, 7, 26)}" class="iso-line" data-tone="mid" style="fill:var(--card)"/>` + L([10, 14, 18, 22].map((z) => K.pane("right", 106, 45, 59, z, z + 1.6)).join(""), { tone: "lo" });
/* A weaver's shuttle on its rest. */
const SHUTTLE = K.slab(box(-112, 36, 94, 20, 3), 0, 4, { tone: "hi" }) + [-100, -36].map((x) => K.slab(box(x, 38, 5, 16, 1), 4, 3)).join("")
  + S(k.extrude([[-108, 46], [-92, 40], [-38, 40], [-22, 46], [-38, 52], [-92, 52]], 7, 7, P, { bevel: 0.6 }), { tone: "hi" })
  + `<path class="iso-hole" d="${k.planOutline(box(-86, 42.4, 42, 7.2, 3), 14, P)}"/>` + K.slab(box(-82, 43.6, 34, 4.8, 2), 13, 3, { tone: "hi", hue: "ochre", bevel: 0 });

/** The pulled part of the frame: a rod right of the cloth, and a comb bar below it that rides on both posts. */
function frame(u: number) {
  const z = Z1 - u * C - 5.4, x = X0 + u * C + 0.6, out: string[] = [];
  out.push(K.slab(box(x, 0, 2.4, 3, 0.5), z + 2, TOP - z - 2, { tone: "hi", bevel: 0 }));
  return { rod: out.join(""), bar: K.slab(box(LEFT + POST, 3.4, RIGHT - LEFT - POST, 4, 0.6), z, 4, { tone: "hi", bevel: 0 }) + K.slab(box(x - 2.4, 2.4, 7, 7, 1), z - 1.6, 7.4, { tone: "hi" }) + D([K.at([x + 1, 9.4, z + 2])], { size: 0.9 }),
    clamp: (q: number) => K.slab(box(q - 1.6, -5.6, POST + 3.2, 14, 1.2), z - 3, 9, { tone: "hi" }) + D([K.at([q + POST / 2, 8.4, z + 1.5])], { size: 1 }) };
}

export function PairBoard() {
  const [n, setN] = useState(6);
  const [was, setWas] = useState<number | null>(null); // the length before doubling
  const [u] = useEase([n], was ? 1500 : 500);
  const busy = Math.abs(u - n) > 0.02, near = Math.round(u), F = frame(u);
  const set = (v: number, from: number | null = null) => { setWas(from); setN(v); };
  const part = (i: number) => Math.max(0, Math.min(1, u - i + (busy ? 0 : 0.05)));
  const grow = (i: number, html: string, dir: [number, number, number]) => { const p = part(i); return p > 0.05 ? <Art key={i} html={html} transform={p < 1 ? k.translateAlong(P, [dir[0] * (1 - p), 0, dir[2] * (1 - p)]) : undefined} opacity={p < 1 ? +p.toFixed(2) : undefined} /> : null; };
  return (
    <Plate title="Twice the text, four times the pairs"
      controls={<><Btn main disabled={busy || n > MOST / 2} onClick={() => set(n * 2, n)}>Double the text</Btn><Btn on={n === 10} onClick={() => set(10)}>10 tokens</Btn><Btn on={n === 6} onClick={() => set(6)}>6 tokens</Btn>
        <Range label="Tokens" value={n} min={2} max={MOST} onChange={(v) => set(v)} /></>}
      say={busy && was ? <><b>From {was} tokens to {n}.</b> The frame is pulled out to twice the width and twice the height. Every new token must meet all the others, so the cloth grows in both directions. Watch how much is added, and how little the gold row grows.</>
        : <><b>{was ? `Twice the tokens, four times the pairs: ${was * was} became ${n * n}.` : `${n} tokens make ${n} × ${n} = ${n * n} pairs.`}</b> A pair costs 4 × {WIDTH} = {PAIR} FLOPs, so reading the whole text costs {n * n} × {PAIR} = <b>{fmt(n * n * PAIR)}</b>. While writing, only the newest token looks back. That is the gold row: {n} × {PAIR} = <b>{fmt(n * PAIR)}</b>.</>}>
      <Scene w={W} h={H} label={`A loom with ${near} spools along the top and ${near} pegs down the side. Its cloth has ${near} rows of ${near} beads, ${near * near} pairs of tokens. The lowest row, for the newest token, is gold.`}>
        {(f) => <>
          <Art html={BACK} />
          {range(MOST).map((j) => <Art key={j} html={PEG[j][j < near ? (j === near - 1 ? 2 : 1) : 0]} />)}
          {range(near).map((i) => <Art key={i} html={WARP[i]} />)}
          <Art html={L(range(near).map((j) => k.segment([LEFT + POST - 3, 6, rowZ(j)], [X0 + u * C + 0.6, 1, rowZ(j)], P)).join(""), { tone: "lo" })} />
          <Art html={F.rod} />
          {range(MOST).map((i) => grow(i, COLUMN[i], [10, 0, 0]))}
          {range(MOST).map((i) => grow(i, i === near - 1 ? NEW_ROW[i] : ROW[i], [0, 0, -8]))}
          <Art html={F.clamp(LEFT)} /><Art html={F.bar} />
          <Art html={NEAR} /><Art html={F.clamp(RIGHT)} />
          {range(MOST).map((i) => <Art key={i} html={SPOOL[i][+(i < near)]} />)}
          <Art html={SHUTTLE} /><Art html={COUNTER} />
          <text transform={k.sideMatrix([75, 66], 10.4, P, "left")} fontSize={17} fontWeight={700} textAnchor="middle" fill="var(--ink)" style={{ fontVariantNumeric: "tabular-nums" }}>{near * near}</text>
          <Name at={K.at([-20, 0, TOP + 15])} f={f} dy={-22} a="start" c="var(--ink-blue)">Tokens: {near}</Name>
          {["Whole text", fmt(near * near * PAIR), "FLOPs"].map((w, i) => <Name key={i} at={[634, 124]} f={f} dy={17 * i} a="end" c="var(--clay)">{w}</Name>)}
          {["New token", fmt(near * PAIR), "FLOPs"].map((w, i) => <Name key={i} at={[6, 196]} f={f} dy={17 * i} a="start" c="var(--ochre)">{w}</Name>)}
          <Name at={K.at([75, 72, -16])} f={f} dy={26}>Pairs</Name>
        </>}
      </Scene>
    </Plate>
  );
}
