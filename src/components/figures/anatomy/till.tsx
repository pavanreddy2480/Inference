"use client";
/** A shop till that works out a dot product: a carriage visits four pairs of wheels, prints each product on a paper strip, and turns the total. */
import { useState } from "react";
import { Btn, Plate, Range, useEase } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S, type Hue } from "@/components/iso/parts";
import type { Flat, Point3, SolidPaths } from "@/components/iso/iso-kit";

const GOODS = ["Apples", "Milk", "Bread", "Eggs"], QTY = [3, 2, 1, 12], PRICE = [40, 55, 45, 7];

const W = 640, H = 408;
const BENCH = box(-150, -54, 298, 112, 8);
const FIT = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-111, -42, 112]], W, H, { pad: 12, headroom: 0, azimuth: 62 });
const P = { ...FIT, origin: [FIT.origin[0] + 56, FIT.origin[1] - 6] as Flat }; // room at the left for the names
const K = kit(P);
const PITCH = 47, X = [0, 1, 2, 3].map((i) => -111 + i * PITCH);
// the stepped case, front to back: paper wall, quantity wall, price wall. `y` is where each wall stands.
const PAPER = { y: 34, z0: 3, z1: 25 }, QW = { y: 15, z0: 25, z1: 57 }, PW = { y: -5, z0: 57, z1: 89 }, LEFT = -138, RIGHT = 54;
const TOWER = box(60, -44, 78, 78, 4), TT = 82;

/* Wheels: only the slice that shows through its window is drawn. Ten digits sit 36 degrees apart on the rim. */
const R = 30, DEEP = 26.4, HALF = Math.acos(DEEP / R), STEP = Math.PI / 5;
type Wall = { y: number; z: number };
const frame = (w: Wall) => G.frameOf([0, w.y - DEEP, w.z], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
const slice = (r: number): Flat[] => { const h = Math.acos(DEEP / r); return Array.from({ length: 13 }, (_, i) => { const a = -h + (2 * h * i) / 12; return [r * Math.cos(a), r * Math.sin(a)]; }); };
const onRim = (w: Wall, x: number, a: number, r = R): Point3 => [x, w.y - DEEP + r * Math.cos(a), w.z + r * Math.sin(a)];
const wheel = (w: Wall, x: number, wide: number, hue: Hue, grip = 0) => {
  const f = frame(w), hole = `<path class="iso-hole" d="${K.pane("left", w.y, x - wide / 2 - 1.6, x + wide / 2 + grip + 1.6, w.z - 14.6, w.z + 14.6)}"/>`;
  const teeth = grip ? k.joinPaths(Array.from({ length: 13 }, (_, i) => -0.42 + i * 0.07).map((a) => k.segment(onRim(w, x + wide / 2, a, R + 2.4), onRim(w, x + wide / 2 + grip, a, R + 2.4), P))) : "";
  return hole + S(G.prismOf(f, slice(R), x - wide / 2, x + wide / 2, P), { hue, tone: "hi", crease: "none" }) + (grip ? S(G.prismOf(f, slice(R + 2.4), x + wide / 2, x + wide / 2 + grip, P), { tone: "hi", crease: "none" }) + L(teeth, { tone: "mid" }) : "");
};
const windowOf = (w: Wall, x: number, wide: number) => k.pathOf([...Array.from({ length: 9 }, (_, i) => K.at(onRim(w, x - wide / 2, -HALF + (HALF * i) / 4))), ...Array.from({ length: 9 }, (_, i) => K.at(onRim(w, x + wide / 2, HALF - (HALF * i) / 4)))], true);
/** A number printed on a rim, `a` radians above the middle of its window. */
const rimText = (w: Wall, x: number, a: number, text: string, size: number) => {
  const o = K.at(onRim(w, x, a - (0.36 * size) / R)), u = k.axisVector(P, [1, 0, 0]), v = k.axisVector(P, [0, Math.sin(a), -Math.cos(a)]);
  return k.faceTextSvg(`matrix(${[...u, ...v].map((q) => q.toFixed(3)).join(" ")} ${o[0].toFixed(1)} ${o[1].toFixed(1)})`, text, { size, tone: "hi", anchor: "middle" });
};
/** The numbers near the window when a wheel has turned to `v`. */
const near = (w: Wall, x: number, v: number, size: number, name: (n: number) => string) => [Math.floor(v), Math.floor(v) + 1].filter((n) => Math.abs(n - v) < 0.98).map((n) => rimText(w, x, (v - n) * STEP, name(n), size)).join("");

const QZ: Wall = { y: QW.y, z: 42 }, PZ: Wall = { y: PW.y, z: 73 }, TZ: Wall = { y: TOWER.y + TOWER.d, z: 55 }, WIDE = 27, DIGIT = 18;
const TX = [81, 101, 121].map((x) => x - 3);
const CLIPS = [...X.map((x) => windowOf(QZ, x, WIDE)), ...TX.map((x) => windowOf(TZ, x, DIGIT))];

const goods = (() => {
  const z = PW.z1, y = -24, [a, m, b, e] = X, out: string[] = [];
  const ball = (x: number, yy: number, zz: number, r: number) => S((G as unknown as { sphereOf: (c: Point3, r: number, P: k.Projection, o: { steps: number }) => SolidPaths }).sphereOf([x, yy, zz], r, P, { steps: 28 }), { tone: "hi" });
  out.push(K.post(a, y, 8, z, 1.6), ball(a, y, z + 9.4, 8.4), `<path class="iso-line" data-tone="hi" data-free="both" d="${k.pathOf([[a, y, z + 17.4], [a + 0.6, y, z + 20], [a + 2.4, y, z + 22]].map((p) => K.at(p as Point3)))}" style="stroke-width:1.8"/>`);
  out.push(K.post(m, y, 7, z, 14), K.post(m, y, 5.2, z + 14, 2.4), K.post(m, y, 3.4, z + 16.4, 4), K.post(m, y, 4.4, z + 20.4, 2.6, { tone: "hi" }));
  const loaf: Flat[] = [[-7, 0], [7, 0], [7, 8], ...Array.from({ length: 9 }, (_, i): Flat => { const t = (i / 8) * Math.PI; return [8.4 * Math.cos(t), 9 + 5 * Math.sin(t)]; }), [-7, 8]];
  out.push(S(G.prismOf(G.frameOf([0, y, z], [1, 0, 0], [0, 1, 0], [0, 0, 1]), loaf, b - 13, b + 13, P), { tone: "hi", crease: "lo" }));
  out.push(L([-6, 0, 6].map((q) => k.pathOf([-0.9, -0.3, 0.3, 0.9].map((t) => K.at([b + q + t * 2, y + 8.4 * Math.sin(t) * 0.8, z + 9 + 5 * Math.cos(t * 0.75) + 0.2])))).join(""), { tone: "mid", free: true }));
  out.push(K.slab(box(e - 15, y - 9, 30, 18, 2), z, 5));
  for (const yy of [y - 4, y + 4.4]) for (const q of [-9, 0, 9]) out.push(ball(e + q, yy, z + 7.4, 4));
  return out.join("");
})();
const BACK = (() => {
  const wide = RIGHT - LEFT, out = [K.bench(BENCH)];
  const tier = (w: { y: number; z0: number; z1: number }) => K.slab(box(LEFT, -44, wide, w.y + 44, 2.4), w.z0, w.z1 - w.z0, { tone: "hi", bevel: 0.8 });
  out.push(K.slab(box(LEFT + 3, -41, wide - 6, PAPER.y + 38, 2), 0, 3), tier(PAPER), tier(QW), tier(PW));
  out.push(L(k.planOutline(box(LEFT + 3, -41, wide - 6, 33, 1.4), PW.z1, P), { tone: "faint" }), goods);
  X.forEach((x, i) => out.push(wheel(PZ, x - 1, WIDE, "clay", 3), rimText(PZ, x - 1, 0, String(PRICE[i]), 16), wheel(QZ, x - 1, WIDE, "blue", 3)));
  // the shaft that carries each product to the total, on the lower step
  out.push(K.slab(box(LEFT + 4, 22, 6, 9, 1), PAPER.z1, 7), S(G.disc(LEFT + 10, TOWER.x, 1.9, G.frameOf([0, 26.4, PAPER.z1 + 4], [1, 0, 0], [0, 1, 0], [0, 0, 1]), P), { tone: "mid" }));
  return out.join("");
})();
/** The paper: a roll on a pin at the left, the strip along the wall, and a guide at the right. */
const STRIP = K.slab(box(LEFT + 2, PAPER.y, wideOf(), 1, 0), 5, 19, { tone: "hi", bevel: 0 }) + K.post(LEFT - 1, PAPER.y + 6, 8.4, 0, 3) + K.post(LEFT - 1, PAPER.y + 6, 6.8, 5, 19, { tone: "hi" }) + L([4.6, 2.6].map((r) => k.ring(LEFT - 1, PAPER.y + 6, r, 24, P, 24)).join(""), { tone: "mid" }) + K.post(LEFT - 1, PAPER.y + 6, 1.4, 24, 3)
  + K.slab(box(RIGHT - 6, PAPER.y, 4, 4, 0.6), 3, 23, { tone: "hi", bevel: 0 });
function wideOf() { return RIGHT - LEFT - 6; }
const print = (x: number, text: string) => k.faceTextSvg(k.sideMatrix([x, PAPER.y + 1], 8.8, P, "left"), text, { size: 16, tone: "hi", anchor: "middle" });

/** The carriage, built round x = 0: two stepped arms that frame one pair, and a bar on top. */
const ARMS = (() => {
  const s = { hue: "ochre" as const, tone: "hi" as const, bevel: 0 }, out: string[] = [];
  const arm = (x: number) => K.slab(box(x, -2, 3.4, 3.6, 0.6), PW.z0 + 1, 34, s) + K.slab(box(x, -2, 3.4, 23.4, 0.6), PW.z0 + 1, 3, s) + K.slab(box(x, 18, 3.4, 3.6, 0.6), QW.z0 + 1, 33, s) + K.slab(box(x, 18, 3.4, 18.6, 0.6), 30, 3, s);
  out.push(arm(-20.4), K.slab(box(-20.4, -2, 40.8, 4.6, 1), PW.z1 + 1, 5, s), arm(17));
  return out.join("");
})();
/** The print head slides down in front of the paper. */
const HEAD = [-18.7, 18.7].map((x) => K.post(x, 38, 1.3, 10, 14, { hue: "ochre", tone: "hi", crease: "none" })).join("") + K.slab(box(-21, 36, 42, 7, 1.4), 0, 10, { hue: "ochre", tone: "hi" }) + D([-16, 16].map((x) => K.at([x, 43, 5])), { size: 0.9, tone: "hi" });

const TILL = (() => {
  const wall = TOWER.y + TOWER.d, out = [K.slab(k.insetPlan(TOWER, -3), 0, 4), K.slab(TOWER, 4, TT - 4, { tone: "hi", bevel: 1, inner: L(k.sideSeam(TOWER, 34, P, 4), { tone: "faint" }) }), L(k.planOutline(k.insetPlan(TOWER, 4), TT, P), { tone: "faint" })];
  for (const [x, y] of k.corners(TOWER, 8)) out.push(K.screw(x, y, TT, 1.5));
  out.push(L([-30, -24, -18, -12].map((y) => k.planOutline(box(76, y, 34, 2.6, 1), TT, P, 3)).join(""), { tone: "lo" }), K.post(122, -20, 8, TT, 2), K.post(122, -20, 6.4, TT + 2, 5, { tone: "hi" }), K.post(122, -20, 1.6, TT + 7, 2.4));
  // the cash drawer
  out.push(K.slab(box(65, wall, 68, 3, 0.6), 7, 24, { tone: "hi" }), K.slab(box(88, wall + 3, 22, 4, 1), 17, 5, { tone: "hi" }), D([[69, 11], [129, 11], [69, 27], [129, 27]].map(([x, z]) => K.at([x, wall + 3, z])), { size: 0.7 }));
  TX.forEach((x) => out.push(wheel(TZ, x, DIGIT, "sage")));
  return out.join("");
})();
const HUB = K.slab(box(TOWER.x + TOWER.w, -20, 2, 22, 1), 34, 22);
const lever = (a: number) => {
  const f = G.frameOf([TOWER.x + TOWER.w, -9, 45], [1, 0, 0], [0, 1, 0], [0, 0, 1]), c = Math.cos(a), s = Math.sin(a), q = (r: number, w: number): Flat => [r * c - w * s, r * s + w * c];
  const tip = G.frameOf([TOWER.x + TOWER.w, -9 + 30 * c, 45 + 30 * s], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  return S(G.disc(2, 6, 6, f, P), { tone: "mid" }) + S(G.prismOf(f, [q(-5, -3), q(32, -2), q(32, 2), q(-5, 3)], 6, 8.6, P), { tone: "hi" }) + S(G.disc(8.6, 10, 3.4, f, P), { tone: "hi" }) + S(G.disc(8.6, 20, 4.2, tip, P), { tone: "hi" });
};
/** Total wheels: a wheel moves on only while the wheel to its right goes from 9 to 0. */
const place = (v: number, b: number) => { const unit = 10 ** b, low = v % unit; return Math.floor(v / unit + 1e-9) + (b ? Math.max(0, low - (unit - 1)) : v % 1); };

export function ShopTill() {
  const [apples, setApples] = useState(QTY[0]);
  const [run, setRun] = useState({ from: 0, to: 0, key: 0 });
  const [turned, setTurned] = useState(false); // the reader has changed the first wheel since the last run
  const t = useClip(run.key, (run.to - run.from) * (run.to - run.from > 1 ? 1500 : 2400)), busy = t < 1;
  const [ap] = useEase([apples], 500);
  const q = [apples, ...QTY.slice(1)], prod = q.map((v, i) => v * PRICE[i]), sum = (n: number) => prod.slice(0, n).reduce((a, v) => a + v, 0);
  const c = run.from + (run.to - run.from) * t, i = Math.max(0, Math.min(run.to - 1, Math.floor(c))), u = busy ? c - i : 1, done = run.to;
  const slide = i ? stage(u, 0, 0.28) : 1, down = busy ? stage(u, 0.3, 0.42) - stage(u, 0.5, 0.62) : 0, add = stage(u, 0.6, 0.94);
  const at = X[i] - PITCH * (1 - slide) + 0.5, printed = !done ? 0 : u > 0.47 ? i + 1 : i;
  const shown = !done ? 0 : (i ? ap * PRICE[0] + sum(i) - prod[0] : 0) + (i ? prod[i] : ap * PRICE[0]) * add;
  const go = (to: number) => { setTurned(false); setRun({ from: done, to, key: run.key + 1 }); };
  const pair = `${q[i]} × ${PRICE[i]}`, sums = prod.slice(0, done).join(" + ");
  return (
    <Plate title="Multiply each pair, then add it all"
      controls={<><Btn main disabled={busy || done === 4} onClick={() => go(done + 1)}>{done ? "Next item" : "First item"}</Btn><Btn disabled={busy || done === 4} onClick={() => go(4)}>Run it all</Btn><Btn disabled={busy || (!done && apples === 3)} onClick={() => { setApples(3); setTurned(false); setRun({ from: 0, to: 0, key: run.key }); }}>Start over</Btn>
        <Range label="Apples" value={apples} min={0} max={9} onChange={(v) => { if (!busy) { setApples(v); setTurned(true); } }} /></>}
      say={busy ? <><b>{GOODS[i]}: {pair}.</b> The gold carriage frames one quantity and its price. It prints their product, and the total grows by that much.</>
        : !done ? <><b>{q.join(", ")} meets {PRICE.join(", ")}.</b> The blue list says how many of each item you buy, and the red list says what one costs.</>
        : turned ? <><b>{done > 1 ? `${sums} = ${sum(done)}` : `${pair} = ${prod[0]}`}.</b> Only the first product changed, because only the apples did. One more apple adds 40, whatever else is on the bill.</>
        : done < 4 ? <><b>{GOODS[i]}: {pair} = {prod[i]}.</b> The total is now {sum(done)}. {4 - done === 1 ? "One pair is" : `${["", "", "Two", "Three"][4 - done]} pairs are`} left.</>
        : <><b>{sums} = {sum(4)}.</b> That is a dot product. It took four steps of “multiply, then add to the total”, and each such step is called a multiply-accumulate, or MAC.</>}>
      <Scene w={W} h={H} label={`A shop till with four pairs of wheels. Prices ${PRICE.join(", ")}. Quantities ${q.join(", ")}. Printed on the paper: ${printed ? prod.slice(0, printed).join(", ") : "nothing yet"}. The total shows ${Math.round(shown)}.`}>
        {(f) => <>
          <defs>{CLIPS.map((d, j) => <clipPath key={j} id={`till-window-${j}`}><path d={d} /></clipPath>)}</defs>
          <Art html={BACK} />
          {X.map((x, j) => <g key={j} clipPath={`url(#till-window-${j})`}><Art html={near(QZ, x - 1, j ? QTY[j] : ap, 17, String)} /></g>)}
          <Art html={STRIP} />
          {X.slice(0, printed).map((x, j) => <Art key={j} html={(j ? print(x - PITCH / 2, "+") : "") + print(x, String(prod[j]))} />)}
          <Art html={ARMS} transform={k.translateAlong(P, [at, 0, 0])} />
          <Art html={HEAD} transform={k.translateAlong(P, [at, 0, 27 - 18 * down])} />
          <Art html={TILL} />
          {TX.map((x, j) => <g key={j} clipPath={`url(#till-window-${j + 4})`}><Art html={near(TZ, x, place(shown, 2 - j), 19, (n) => String(n % 10))} /></g>)}
          <Art html={HUB} /><Art html={lever(1.35 - 1.5 * (busy ? stage(u, 0.55, 0.75) - stage(u, 0.8, 1) : 0))} />
          <Name at={K.at([LEFT - 5, PW.y, 70])} f={f} a="end" dy={-4} c="var(--clay)">Prices</Name>
          <Name at={K.at([LEFT - 4, QW.y, 40])} f={f} a="end" dy={-2} c="var(--ink-blue)">Quantities</Name>
          <Name at={K.at([-76, 58, -16])} f={f} dy={26}>Products</Name>
          <Name at={K.at([112, TOWER.y, TT + 10])} f={f} dy={-14} c="var(--sage)">Total</Name>
        </>}
      </Scene>
    </Plate>
  );
}
