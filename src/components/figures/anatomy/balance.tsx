"use client";
/** A neuron as a balance: multiply = how many discs × how far out, add = the board, ReLU = the stop under its left end. */
import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Btn, num as fixed, Plate, useEase } from "@/components/kit";
import { Art, Name, Scene } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S } from "@/components/iso/parts";
import type { Point3 } from "@/components/iso/iso-kit";

const W = 640, H = 372, U = 28, ARM = 104, HALF = 40, PZ = 54, T = 5;
const BENCH = box(-146, -54, 280, 112, 8);
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-118, 0, 98], [90, -40, 82]], W, H, { pad: 14, azimuth: 60 });
const K = kit(P);
const LANES = [-24, 0, 24], LIFT = 26, FULL = 12;
const DISC = 5, R = 8.4;
/** 2 stays "2" and 1.5 stays "1.5". */
const num = (v: number) => fixed(v, Number.isInteger(v) ? 0 : 1);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** The tilted board's own axes: x along it, y across it, h up from its top face. */
function tilt(total: number) {
  const s = (total / FULL) * (LIFT / ARM), c = Math.sqrt(1 - s * s);
  const u: Point3 = [c, 0, -s], n: Point3 = [s, 0, c];
  const on = (x: number, y: number, h = 0): Point3 => [x * u[0] + (T + h) * n[0], y, PZ + x * u[2] + (T + h) * n[2]];
  const frame = (x: number, y: number) => G.frameOf(on(x, y), n, u, [0, 1, 0]);
  return { u, n, on, frame };
}
type Tilt = ReturnType<typeof tilt>;
const run = (B: Tilt, pts: [number, number][], h = 0, closed = false) => k.pathOf(pts.map(([x, y]) => K.at(B.on(x, y, h))), closed);

const SCALE_X = -124;
const STATIC = (() => {
  const out = [K.bench(BENCH, { ruler: true })];
  // the scale at the left: it reads how high that end of the board has risen
  out.push(K.slab(box(SCALE_X - 12, -13, 24, 26, 2), 0, 8), K.screw(SCALE_X - 8, 9, 8, 1.4), K.screw(SCALE_X + 8, 9, 8, 1.4));
  out.push(K.slab(box(SCALE_X - 8, -3, 16, 6, 0.2), 8, 80, { tone: "hi" }));
  const mark = (v: number) => PZ + T / 2 + (v / FULL) * LIFT, minor: string[] = [], major: string[] = [];
  for (let v = -12; v <= 12; v++) (v % 6 ? minor : major).push(k.segment([SCALE_X + 8, 3, mark(v)], [SCALE_X + (v % 6 ? 4 : 1), 3, mark(v)], P));
  out.push(L(k.segment([SCALE_X + 8, 3, 8], [SCALE_X + 8, 3, 88], P), { tone: "lo" }));
  out.push(L(minor.join(""), { tone: "lo" }), L(major.join(""), { tone: "hi", free: "end" }));
  out.push(k.faceTextSvg(k.sideMatrix([SCALE_X - 6.5, 3], mark(0) - 2.6, P, "left"), "0", { size: 8, tone: "hi" }));
  // the wedge the board turns on
  out.push(K.slab(box(-28, -42, 56, 84, 3), 0, 6), ...k.corners(box(-28, -42, 56, 84, 3), 6).map(([x, y]) => K.screw(x, y, 6)));
  out.push(S(G.prismOf(G.frameOf([0, 0, 6], [0, 1, 0], [0, 0, 1], [1, 0, 0]), [[0, -18], [0, 18], [PZ - 9, 4], [PZ - 9, -4]], -34, 34, P), { tone: "mid", crease: "lo" }));
  return out.join("");
})();
/** The stop. Up, it holds the board level; wound down, the board can sink below zero. */
const stop = (up: number) => {
  const top = PZ - (1 - up) * (LIFT + 4), x = -92, out: string[] = [];
  out.push(K.post(x, 0, 13, 0, 5), K.knurled(x, 0, 9, 5, 7, 36), K.post(x, 0, 4.5, 12, top - 5 - 12, { crease: "none" }));
  for (let z = 15; z < top - 7; z += 2.6) out.push(L(k.sideArc(x, 0, 4.5, z, P, 14), { tone: "lo" }));
  out.push(K.post(x, 0, 9, top - 5, 2.5), K.post(x, 0, 7.6, top - 2.5, 2.4, { tone: "hi", lit: up > 0.5 }));
  return out.join("");
};
const FRONT = (() => {
  const F = G.frameOf([0, 44, PZ + 1], [0, 1, 0], [1, 0, 0], [0, 0, -1]);
  const cheek = G.prismOf(G.frameOf([0, 0, 6], [0, 1, 0], [0, 0, 1], [1, 0, 0]), [[0, -12], [0, 12], [PZ - 6, 6], [PZ + 1, 3], [PZ + 1, -3], [PZ - 6, -6]], 41.5, 45, P);
  return S(cheek, { tone: "mid", crease: "lo" }) + S(G.disc(1, 4, 4.6, F, P), { tone: "hi" }) + D(G.dotsOf(F, 4, 0, 1, P, { all: true }), { size: 0.8 })
    + D([[-7, 45, 10], [7, 45, 10]].map((p) => K.at(p as Point3)), { size: 0.7 });
})();

function board(B: Tilt) {
  const F = G.frameOf([0, 0, PZ], [0, 1, 0], B.n, B.u), out: string[] = [];
  out.push(S(G.prismOf(F, [[0, -ARM], [0, ARM], [T, ARM], [T, -ARM]], -HALF, HALF, P), { tone: "hi", crease: "lo" }));
  const q = (a: number, b: number) => run(B, [[-a, -b], [a, -b], [a, b], [-a, b]], 0, true);
  out.push(L(q(ARM - 3, HALF - 3), { tone: "faint" }));
  for (const y of LANES) out.push(L(run(B, [[-3.4 * U, y - 2], [3.4 * U, y - 2], [3.4 * U, y + 2], [-3.4 * U, y + 2]], 0, true), { tone: "lo" }));
  // numbers cut into the board, in the board's own plane
  const o = K.at(B.on(0, 0)), ex = K.at(B.on(1, 0)), ey = K.at(B.on(0, 1)), at2 = (x: number, y: number) => K.at(B.on(x, y)).map((v) => v.toFixed(2)).join(" ");
  const axes = [ex[0] - o[0], ex[1] - o[1], ey[0] - o[0], ey[1] - o[1]].map((v) => v.toFixed(4)).join(" ");
  const engraved = (x: number, y: number, t: string) => k.faceTextSvg(`matrix(${axes} ${at2(x, y)})`, t, { size: 9, tone: "hi", anchor: "middle" });
  for (let w = -3; w <= 3; w++) out.push(L(run(B, [[w * U, 26], [w * U, 29.5]]), { tone: w ? "mid" : "hi" }) + engraved(w * U, 37.2, num(w)));
  out.push(L(run(B, [[0, -HALF], [0, HALF]]), { tone: "mid" }));
  // the pointer at the left end
  const a = K.at([-ARM * B.u[0] + (T / 2) * B.n[0], 3.2, PZ - ARM * B.u[2] + (T / 2) * B.n[2]]), b = K.at([SCALE_X + 7, 3.2, PZ + T / 2 - ARM * B.u[2]]);
  out.push(`<path class="iso-line" data-tone="lit" data-free="end" d="${k.pathOf([a, b])}" style="stroke-width:3"/>`);
  return out.join("");
}
/** One rider: a carrier in its lane, with a stack of `amount` discs. */
function rider(B: Tilt, w: number, lane: number, amount: number) {
  const F = B.frame(w * U, LANES[lane]), out = [S(G.disc(0, 2, R + 1.6, F, P), { tone: "hi" })];
  const hue = w >= 0 ? "clay" as const : "blue" as const, whole = Math.floor(amount), part = amount - whole;
  for (let i = 0; i < whole; i++) out.push(S(G.disc(2 + i * DISC, 2 + (i + 1) * DISC, R, F, P), { tone: "hi", hue }));
  const top = 2 + whole * DISC;
  if (part > 0.02) out.push(S(G.disc(top, top + part * DISC, R, F, P), { tone: "hi", hue }));
  out.push(S(G.disc(2 + amount * DISC, 2 + amount * DISC + 4, 1.8, F, P), { tone: "mid" }));
  return out.join("");
}

const label = (v: number) => (v > 0 ? `+${num(v)}` : num(v));
export function NeuronBalance() {
  const [w, setW] = useState([1.5, 2, -2.5]);
  const [x, setX] = useState([2, 1, 1]);
  const [bend, setBend] = useState(true);
  const [grab, setGrab] = useState<number | null>(null);
  const held = useRef<{ i: number; from: number; px: number } | null>(null);
  const sum = w.reduce((a, v, i) => a + v * x[i], 0), out = bend ? Math.max(0, sum) : sum;
  const eased = useEase([clamp(out, -FULL, FULL), bend ? 1 : 0, ...x], 520);
  const B = tilt(eased[0]);
  const set = (i: number, v: number) => setW((o) => o.map((q, j) => (j === i ? clamp(Math.round(v * 2) / 2, -3, 3) : q)));
  const move = (e: PointerEvent<SVGElement>) => {
    const h = held.current; if (!h) return;
    const svg = e.currentTarget.ownerSVGElement!, px = ((e.clientX - h.px) * W) / svg.getBoundingClientRect().width;
    set(h.i, h.from + px / (k.axisVector(P, [1, 0, 0])[0] * U));
  };
  /** The touch areas overlap when two stacks stand close, so take the stack nearest to the finger. */
  const nearest = (e: PointerEvent<SVGElement>) => {
    const r = e.currentTarget.ownerSVGElement!.getBoundingClientRect(), z = W / r.width, px = (e.clientX - r.left) * z, py = (e.clientY - r.top) * z;
    const far = LANES.map((y, i) => { const c = K.at(B.on(w[i] * U, y, 6)); return Math.hypot(c[0] - px, c[1] - py); });
    return far.indexOf(Math.min(...far));
  };
  const drop = () => { held.current = null; setGrab(null); };
  const terms = w.map((v, i) => `${x[i]} × ${v < 0 ? `(${num(v)})` : num(v)}`).join("  +  ");
  return (
    <Plate title="A neuron is a balance that adds up pushes"
      controls={<>{x.map((v, i) => <Btn key={i} label={`Input ${i + 1} is ${v}. Press to change it.`} onClick={() => setX(x.map((q, j) => (j === i ? (q + 1) % 4 : q)))}>Input {i + 1}: {v}</Btn>)}<Btn on={bend} onClick={() => setBend(!bend)}>{bend ? "Stop in place (ReLU)" : "Stop removed"}</Btn></>}
      say={<><b>{terms} = {num(sum)}.</b> {bend
        ? sum > 0 ? <>The left end lifts off its stop and the pointer reads <b>{num(sum)}</b>.</> : sum === 0 ? <>The pushes cancel out, so the neuron says <b>0</b>.</> : <>The board wants to tip the other way, but the stop holds it level. The neuron says <b>0</b>. That stop is the bend, ReLU.</>
        : sum < 0 ? <>With no stop, the left end sinks below zero and the pointer reads <b>{num(sum)}</b>.</> : <>Nothing holds the left end now. Make the total negative and watch it sink.</>}
        {" "}{Math.abs(out) > FULL && "That is past the end of the scale. "}Drag a stack to change its weight, or press an input to add a disc.</>}>
      <Scene w={W} h={H} label={`A board balanced on a wedge carries three stacks of discs. The total push is ${num(sum)} and the pointer at its left end reads ${num(out)}.`}>
        {(f) => <>
          <Art html={STATIC} /><Art html={stop(eased[1])} /><Art html={board(B)} />
          {LANES.map((_, i) => {
            const c = K.at(B.on(w[i] * U, LANES[i], 6));
            return (
              <g key={i}>
                <Art html={rider(B, w[i], i, eased[2 + i])} />
                <ellipse cx={c[0].toFixed(1)} cy={c[1].toFixed(1)} rx={26} ry={28} fill="transparent" stroke={grab === i ? "var(--focus)" : "none"} strokeWidth={2} role="slider" tabIndex={0} aria-label={`Weight ${i + 1}`} aria-valuemin={-3} aria-valuemax={3} aria-valuenow={w[i]}
                  style={{ cursor: "ew-resize", touchAction: "pan-y", outline: "none" }} onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) setGrab(i); }} onBlur={() => setGrab(null)}
                  onPointerDown={(e) => { const n = nearest(e); held.current = { i: n, from: w[n], px: e.clientX }; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={move} onPointerUp={drop} onPointerCancel={drop}
                  onKeyDown={(e: KeyboardEvent) => { const s = { ArrowRight: 0.5, ArrowUp: 0.5, ArrowLeft: -0.5, ArrowDown: -0.5 }[e.key]; if (s) { e.preventDefault(); e.stopPropagation(); set(i, w[i] + s); } }} />
              </g>
            );
          })}
          <Art html={FRONT} />
          {LANES.map((y, i) => { const c = K.at(B.on(w[i] * U, y, 8 + eased[2 + i] * DISC)); return <Name key={i} at={[c[0] + 19, c[1]]} a="start" f={f} dy={8} size={14} c={w[i] >= 0 ? "var(--clay)" : "var(--ink-blue)"}>{label(w[i])}</Name>; })}
          <Name at={K.at([SCALE_X, 0, 90])} f={f} dy={-10}>Answer: {num(out)}</Name>
        </>}
      </Scene>
    </Plate>
  );
}
