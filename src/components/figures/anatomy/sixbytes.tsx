"use client";
/** Adding two lists, one pair at a time: two chutes carry numbers in, a small hammer adds them once, a third chute carries the sum out. Each trip drops byte tokens on a peg. */
import { useState } from "react";
import { Btn, Plate } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S, type Hue } from "@/components/iso/parts";
import type { Flat } from "@/components/iso/iso-kit";

/* FP16: 2 bytes a number. One pair is two reads, one addition and one write. */
const A = [3, 1, 4, 2, 5], B = [2, 5, 4, 7, 1], N = A.length, SIZE = 2, PER_ADD = 3 * SIZE;

const W = 640, H = 400;
const BENCH = box(-184, -74, 348, 152, 8);
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-170, -50, 96], [-17, -62, 110]], W, H, { pad: 12, headroom: 12, azimuth: 62 });
const K = kit(P);
const UP = G.frameOf([0, 0, 0], [0, 1, 0], [1, 0, 0], [0, 0, -1]); // drawings in the x, z plane, pushed out along +y
const OVER = G.frameOf([0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]); // drawings in the y, z plane, pushed out along +x
const side = (pts: Flat[], y0: number, y1: number, o: Parameters<typeof S>[1] = {}) => S(G.prismOf(UP, pts.map(([x, z]): Flat => [x, -z]), y0, y1, P), { tone: "mid", ...o });

/* The way in: both chutes fall from the store to the anvil. */
const TOP: Flat = [-154, 75], END: Flat = [-34, 29], RUN = Math.hypot(TOP[0] - END[0], TOP[1] - END[1]), IN: Flat = [(END[0] - TOP[0]) / RUN, (END[1] - TOP[1]) / RUN];
const ANVIL = 27, AX = -17, TILE = 19, THICK = 4.6, PITCH = 21.4, YA = -32, YB = -8, YS = -20;
/* The way out: a short ramp and a flat tray with five places. */
const LOW = 11, RAMP: [number, number] = [2, 36], TRAY = 150, OUT = Math.hypot(RAMP[1] - RAMP[0], ANVIL - LOW), DOWN: Flat = [(RAMP[1] - RAMP[0]) / OUT, (LOW - ANVIL) / OUT];
const placeX = (i: number) => TRAY - 13 - i * PITCH;

/** A number tile lying on a slope: `x`, `z` is the middle of its underside. */
function tile(x: number, z: number, y: number, dir: Flat, v: number, hue: Hue) {
  const [c, s] = dir, q = (a: number, b: number): Flat => [x + a * c - b * s, z + a * s + b * c], h = TILE / 2, [mx, mz] = q(0, THICK);
  const o = K.at([mx, y, mz]), u = K.at([mx + c, y, mz + s]), w = K.at([mx, y + 1, mz]), f = (n: number) => n.toFixed(3);
  const ux = u[0] - o[0], uy = u[1] - o[1], wx = w[0] - o[0], wy = w[1] - o[1];
  return side([q(-h, 0), q(h, 0), q(h, THICK), q(-h, THICK)], y - h, y + h, { tone: "hi", hue })
    + k.faceTextSvg(`matrix(${f(ux)} ${f(uy)} ${f(wx)} ${f(wy)} ${f(o[0] + wx * 5.8)} ${f(o[1] + wy * 5.8)})`, String(v), { size: 16, tone: "hi", anchor: "middle" });
}
/** Where a tile is `s` units up the chute from its gate. Below 0 it has left the gate and lies on the anvil. */
const along = (s: number): { x: number; z: number; d: Flat } => ({ x: END[0] - IN[0] * (s + TILE / 2 + 1), z: END[1] - IN[1] * (s + TILE / 2 + 1), d: IN });
function incoming(s: number, go: number, y: number, to: number, v: number) {
  const a = along(s);
  if (go <= 0) return tile(a.x, a.z, y, a.d, v, "blue");
  const lie = stage(go, 0.35, 0.8), x = a.x + (AX - a.x) * go, d: Flat = [Math.cos(Math.asin(IN[1]) * (1 - lie)), IN[1] * (1 - lie)];
  return tile(x, Math.max(ANVIL, a.z + (x - a.x) * (IN[1] / IN[0])), y + (to - y) * stage(go, 0.75, 1), d, v, "blue");
}
function outgoing(go: number, i: number) {
  const x = AX + (placeX(i) - AX) * go, h = TILE / 2, top = (q: number) => ANVIL - (ANVIL - LOW) * Math.max(0, Math.min(1, (q - RAMP[0]) / (RAMP[1] - RAMP[0])));
  const a = top(x - h), b = top(x + h), l = Math.hypot(TILE, b - a);
  return tile(x, Math.max((a + b) / 2, top(x)), YS, [TILE / l, (b - a) / l], A[i] + B[i], "sage");
}

const chuteRail = (y0: number, y1: number) => side([[TOP[0], TOP[1] - 4], [END[0], END[1] - 4], [END[0], END[1] + 4], [TOP[0], TOP[1] + 4]], y0, y1, { tone: "hi" });
const chuteFloor = (y0: number, y1: number) => side([[TOP[0], TOP[1] - 3], [END[0], END[1] - 3], END, TOP], y0, y1);
const IN_BACK = [chuteRail(-45, -43) + chuteFloor(-43, -21), chuteRail(-21, -19) + chuteFloor(-19, 3)], IN_FRONT = chuteRail(3, 5)
  + D([-138, -94, -50].map((x) => K.at([x, 5, END[1] + (x - END[0]) * (IN[1] / IN[0])])), { size: 0.7 });

const BACK = (() => {
  const out = [K.bench(BENCH, { ruler: false })], st = box(-178, -54, 24, 68, 3), body = 88;
  // the store the numbers come from, with one hatch above each chute
  out.push(K.slab(k.insetPlan(st, -3), 0, 4), K.slab(st, 4, body - 4, { tone: "hi", bevel: 0.8, inner: L(k.sideSeam(st, 9, P, 4), { tone: "faint" }) }));
  for (const y of [YA, YB]) out.push(`<path class="iso-hole" d="${K.pane("right", -154, y - 10.5, y + 10.5, 74, 84)}"/>`);
  for (const z of [16, 32, 48, 64]) out.push(L(K.pane("left", 14, -175, -157, z, z + 12), { tone: "lo" }), L(K.pane("left", 14, -169, -163, z + 4.6, z + 7), { tone: "mid" }));
  out.push(L(k.planOutline(k.insetPlan(st, 3), body, P), { tone: "faint" }), ...k.corners(st, 5).map(([x, y]) => K.screw(x, y, body, 1.2)));
  // two trestles under the chutes
  for (const x of [-116, -62]) {
    const z = END[1] + (x - END[0]) * (IN[1] / IN[0]) - 4;
    out.push(K.slab(box(x - 6, -46, 12, 52, 2), 0, 3), ...[-41, 1].map((y) => K.post(x, y, 2.3, 3, z - 3, { crease: "none" })), K.slab(box(x - 2, -41, 4, 42, 1), z * 0.45, 3.4, { bevel: 0 }), K.post(x, 1, 2.3, z * 0.45 + 3.4, z * 0.55 - 3.4, { crease: "none" }), K.screw(x, 4, 3, 1));
  }
  // the hammer's stand, up to the fork
  const foot = box(-31, -71, 28, 18, 2);
  out.push(K.slab(foot, 0, 5), ...k.corners(foot, 3.6).map(([x, y]) => K.screw(x, y, 5, 1.1)), K.slab(box(-25, -67, 16, 10, 1.4), 5, 31), K.slab(box(-28, -68, 22, 12, 1.4), 36, 3, { tone: "hi" }));
  // the anvil: foot, waist and face
  out.push(K.slab(box(-34, -48, 36, 58, 3), 0, 5), ...[[-29, 5], [-3, 5], [-3, -43]].map(([x, y]) => K.screw(x, y, 5, 1.3)), K.slab(box(-26, -40, 20, 42, 2), 5, 13), K.slab(box(-32, -45, 34, 51, 2), 18, 9, { tone: "hi", bevel: 0.8 }));
  return out.join("");
})();
const OUT_BACK = (() => {
  const out: string[] = [];
  out.push(K.slab(box(RAMP[1], YS - 11, TRAY - RAMP[1], 22, 0.4), 0, LOW, { tone: "mid", bevel: 0 }), side([[RAMP[0], 0], [RAMP[1], 0], [RAMP[1], LOW], [RAMP[0], ANVIL]], YS - 11, YS + 11));
  for (let i = 0; i < N; i++) out.push(L(k.planOutline(box(placeX(i) - 8, YS - 8, 16, 16, 2), LOW, P), { tone: "lo" }));
  const rail = (y0: number, y1: number) => side([[RAMP[0], 0], [RAMP[0], ANVIL + 3.4], [RAMP[1], LOW + 3.4], [RAMP[1], 0]], y0, y1, { tone: "hi" }) + K.slab(box(RAMP[1], y0, TRAY - RAMP[1], y1 - y0, 0.3), 0, LOW + 3.4, { tone: "hi", bevel: 0 });
  return { back: rail(YS - 13, YS - 11) + out.join(""), front: rail(YS + 11, YS + 13) + K.slab(box(TRAY, YS - 13, 3, 26, 0.6), 0, LOW + 6, { tone: "hi" }) + L([0, 1, 2, 3, 4].map((i) => K.pane("left", YS + 13, placeX(i) - 5, placeX(i) + 5, 4, 8)).join(""), { tone: "lo" }) };
})();

/* The hammer turns on a pin in its fork. `a` is how far it is lifted. */
const FLIP = Math.atan(Math.tan(Math.PI / 6) / Math.sin((62 * Math.PI) / 180)), PIVOT: Flat = [-62, 45], REST = 1.5;
function hammer(a: number) {
  const c = Math.cos(a), s = Math.sin(a), q = (r: number, h: number): Flat => [PIVOT[0] + r * c - h * s, PIVOT[1] + r * s + h * c];
  const arm = S(G.prismOf(OVER, [q(-9, -2.4), q(28, -2.4), q(28, 2.4), q(-9, 2.4)], AX - 3, AX + 3, P), { tone: "hi" });
  const fork = K.slab(box(AX + 3.4, -67, 4, 10, 0.8), 39, 11, { tone: "hi" }) + S(G.disc(AX + 7.4, AX + 9.4, 2.8, G.frameOf([0, PIVOT[0], PIVOT[1]], [1, 0, 0], [0, 1, 0], [0, 0, 1]), P), { tone: "hi" });
  const [hy, hz] = q(43, 0), F = G.frameOf([AX, hy, hz], [0, -s, c], [1, 0, 0], [0, c, s]); // the head lies across the handle
  const head = S(G.disc(-13.2, -6, 11, F, P, { bevel: 0.6 }), { tone: "hi", hue: "clay" }), neck = S(G.disc(-6, 7, 8.4, F, P), { tone: "hi", hue: "clay" }), tail = S(G.disc(7, 13, 10, F, P, { bevel: 0.6 }), { tone: "hi", hue: "clay" });
  return arm + fork + (a > FLIP ? tail + neck + head : head + neck + tail);
}
const FORK = K.slab(box(AX - 7.4, -67, 4, 10, 0.8), 39, 11, { tone: "hi" });

/* The racks: six byte tokens fit on a byte peg, and the clay rack has the same pegs. */
const RY = 52, COIN = 4, BASE = 7, pegX = (j: number, i: number) => (j ? 34 : -148) + i * 27;
const RACK = [0, 1].map((j) => { const p = box(pegX(j, 0) - 15, RY - 15, 138, 30, 3);
  return K.slab(p, 0, BASE, { tone: "hi", bevel: 0.6, inner: L(k.sideSeam(p, 2.4, P, 4), { tone: "faint" }) }) + L(k.planOutline(k.insetPlan(p, 2.6), BASE, P), { tone: "faint" }) + D(k.corners(p, 5).map(([x, y]) => K.at([x, y, BASE])), { size: 0.7 }); });
const PEG = [0, 1].map((j) => A.map((_, i) => L(k.ring(pegX(j, i), RY, 10.6, BASE, P, 32), { tone: "lo" }) + K.post(pegX(j, i), RY, 1.9, BASE, PER_ADD * COIN + 5, { tone: "hi" })));
const COINS = (["ochre", "clay"] as const).map((hue, j) => A.map((_, i) => Array.from({ length: j ? 1 : PER_ADD }, (_, q) => K.post(pegX(j, i), RY, 9.6, BASE + q * COIN, COIN, { tone: "hi", hue }) + L(k.ring(pegX(j, i), RY, 2.2, BASE + (q + 1) * COIN, P, 16), { tone: "hi" }))));
const pegTip = (j: number, i: number, from: number) => K.post(pegX(j, i), RY, 1.9, BASE + from * COIN, (PER_ADD - from) * COIN + 5, { tone: "hi" });

const LAND = [0.17, 0.2, 0.25, 0.28, 0.88, 0.92], HIT = 0.47;
export function SixBytesOneAdd() {
  const [run, setRun] = useState({ from: 0, to: 1, key: 0 });
  const many = run.to - run.from, t = useClip(run.key, many > 1 ? 1700 * many : many === 1 ? 2800 : 0), busy = t < 1;
  const at = run.from + many * t, i = Math.min(N - 1, Math.floor(at + 1e-9)), u = busy ? at - i : 1, done = busy ? i : run.to, live = busy ? i : -1;
  const go = (to: number) => setRun({ from: run.to, to, key: run.key + 1 });
  const fall = (q: number) => stage(u, LAND[q] - 0.09, LAND[q]), flop = stage(u, HIT + 0.01, HIT + 0.1);
  const coins = (c: number) => (c < done ? PER_ADD : c === live ? LAND.filter((_, q) => fall(q) > 0).length : 0);
  const bytes = done * PER_ADD + (busy ? LAND.filter((l) => u >= l).length : 0), flops = done + (busy && u >= HIT + 0.1 ? 1 : 0);
  const shift = busy ? PITCH * (1 - stage(u, 0.3, 0.55)) : 0;
  const lift = busy ? REST + 0.16 * (stage(u, 0.24, 0.36) - stage(u, 0.37, 0.4)) - REST * (Math.max(0, Math.min(1, (u - 0.38) / (HIT - 0.38))) ** 2) + REST * stage(u, 0.52, 0.66) : REST;
  const gone = stage(u, HIT, HIT + 0.045), last = run.to - 1;
  const chute = (y: number, to: number, list: number[], wait: number) => list.map((v, c) => ({ v, c })).filter(({ c }) => c > live && c >= done && c < N).reverse()
    .map(({ v, c }) => incoming((c - (busy ? live + 1 : done)) * PITCH + shift, 0, y, to, v)).join("") + (busy && gone < 1 ? `<g opacity="${(1 - gone).toFixed(2)}">${incoming(0, stage(u, wait, wait + 0.17), y, to, list[live])}</g>` : "");
  return (
    <Plate title="Six bytes carried for one addition"
      controls={<><Btn main disabled={busy || run.to === N} onClick={() => go(run.to + 1)}>Add one pair</Btn><Btn disabled={busy || run.to === N} onClick={() => go(N)}>Add all</Btn><Btn disabled={busy || run.to === 0} onClick={() => setRun({ from: 0, to: 0, key: run.key })}>Start over</Btn></>}
      say={busy ? <><b>{A[i]} + {B[i]} = ?</b> Two numbers are read from memory, 2 bytes each. The hammer adds them with one tap. Then the sum, also 2 bytes, is written back.</>
        : run.to === 0 ? <><b>Nothing moved yet.</b> Five pairs wait in the chutes. Every number is stored in FP16, so it is 2 bytes.</>
        : run.to === 1 ? <><b>{A[0]} + {B[0]} = {A[0] + B[0]} cost 1 FLOP and 6 bytes:</b> read 2, read 2, write 2. That is 1 ÷ 6, about <b>0.17 FLOP per byte</b>. Nearly all of the job is carrying.</>
        : <><b>{A[last]} + {B[last]} = {A[last] + B[last]}.</b> So far {run.to} FLOPs and {run.to} × 6 = {run.to * PER_ADD} bytes. That is still about <b>0.17 FLOP per byte</b>. {run.to === N ? "A longer list does not help, because each number is used once." : "Every pair costs the same."}</>}>
      <Scene w={W} h={H} label={`Two chutes carry numbers from memory to an anvil with a small hammer, and a third carries sums away. ${done} of ${N} pairs are added. ${bytes} byte tokens and ${flops} FLOP tokens lie on the pegs.`}>
        {(f) => <>
          <Art html={BACK} />
          <Art html={IN_BACK[0]} /><Art html={chute(YA, YS - TILE / 2, A, 0.02)} />
          <Art html={IN_BACK[1]} /><Art html={chute(YB, YS + TILE / 2, B, 0.1)} /><Art html={IN_FRONT} />
          <Art html={OUT_BACK.back} />
          {busy && gone > 0 && <Art html={outgoing(stage(u, 0.6, 0.92), i)} opacity={+gone.toFixed(2)} />}
          {Array.from({ length: done }, (_, c) => done - 1 - c).map((c) => <Art key={c} html={outgoing(1, c)} />)}
          <Art html={OUT_BACK.front} />
          <Art html={FORK} /><Art html={hammer(+lift.toFixed(3))} />
          {[0, 1].map((j) => <g key={j}><Art html={RACK[j]} />{A.map((_, c) => { const n = j ? (c < done || (c === live && flop > 0) ? 1 : 0) : coins(c);
            return <g key={c}><Art html={PEG[j][c]} />
              {COINS[j][c].slice(0, n).map((h, q) => { const p = c === live ? (j ? flop : fall(q)) : 1; return <Art key={q} html={h} transform={p < 1 ? k.translateAlong(P, [0, 0, 34 * (1 - p)]) : undefined} opacity={p < 1 ? +Math.min(1, p * 2).toFixed(2) : undefined} />; })}
              {n < PER_ADD && <Art html={pegTip(j, c, n)} />}{n === PER_ADD && <Art html={K.post(pegX(j, c), RY, 1.9, BASE + n * COIN, 5, { tone: "hi" })} />}</g>; })}</g>)}
          <Name at={K.at([-166, -50, 88])} f={f} dy={-12} a="end">Memory</Name>
          <Name at={K.at([4, -62, 96])} f={f} dy={-4} a="start" c="var(--clay)">One tap adds</Name>
          <Name at={[634, K.at([84, -33, 14])[1]]} f={f} dy={-22} a="end" c="var(--sage)">Sums go back</Name>
          <Name at={K.at([-100, 78, -16])} f={f} dy={22} c="var(--ochre)">Bytes: {bytes}</Name>
          <Name at={K.at([70, 78, -16])} f={f} dy={22} c="var(--clay)">FLOPs: {flops}</Name>
        </>}
      </Scene>
    </Plate>
  );
}
