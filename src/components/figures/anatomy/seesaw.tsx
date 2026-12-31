"use client";
/** Batch size on a beam scale: the poise slides, one end carries each user's speed, the other the machine's total output. */
import { useRef, useState, type PointerEvent } from "react";
import { Btn, num, Plate, Range, useEase } from "@/components/kit";
import { Art, Name, Scene } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S } from "@/components/iso/parts";
import type { Point3 } from "@/components/iso/iso-kit";

/* The chapter's own model: an 8B model in 2-byte numbers on one H100, with 2,000 tokens of context per request. */
const WEIGHT_B = 16e9, KV_PER_TOK = 131072, BW = 3.35e12, FLOPS = 989e12 * 0.6, HBM = 80e9, CTX = 2000;
const stepMs = (b: number, ctx: number) => Math.max((WEIGHT_B + b * ctx * KV_PER_TOK) / BW, (b * 2 * 8e9) / FLOPS) * 1000 + 0.5;
const maxBatch = (ctx: number) => Math.floor((HBM * 0.9 - WEIGHT_B) / (ctx * KV_PER_TOK));
const FULL = maxBatch(CTX), DOUBLINGS = Math.log2(FULL);
const each = (b: number) => 1000 / stepMs(b, CTX), total = (b: number) => b * each(b);
const TILE = 250; // one green tile = 250 tokens a second

const W = 640, H = 408;
const BENCH = box(-158, -50, 316, 100, 8);
const ARM = 114, REACH = 88, LEAN = 0.23, PZ = 98, THICK = 9;
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-ARM, 0, 140], [0, 0, 130]], W, H - 8, { pad: 12, headroom: 12, azimuth: 71 });
const K = kit(P);

/*
 * The tilt rule. The poise stands at a place set by the batch size: every doubling moves it the same distance along
 * the beam, from batch 1 at the left stop to the largest batch that fits in memory at the right stop.
 * The slope of the beam is proportional to the distance from the pivot to the poise, as on a real beam scale.
 * So the tilt shows the batch size and nothing else. The dial and the tiles are not weighed: each has its own reading
 * from the model, and both change in one direction as the poise moves, which is why one beam can carry them.
 */
const place = (v: number) => (2 * v) / DOUBLINGS - 1; // v = log2(batch), result −1 … 1
function lean(q: number) {
  const s = q * LEAN, c = Math.sqrt(1 - s * s), u: Point3 = [c, 0, -s], n: Point3 = [s, 0, c];
  const on = (x: number, y: number, h = 0): Point3 => [x * u[0] + h * n[0], y, PZ + x * u[2] + h * n[2]];
  return { on, F: G.frameOf([0, 0, PZ], [0, 1, 0], n, u) };
}
type Lean = ReturnType<typeof lean>;
/** A block fixed to the beam: heights h0 to h1 above its underside, x0 to x1 along it, y0 to y1 across it. */
const block = (B: Lean, h0: number, h1: number, x0: number, x1: number, y0: number, y1: number, o: Parameters<typeof S>[1] = {}) =>
  S(G.prismOf(B.F, [[h0, x0], [h0, x1], [h1, x1], [h1, x0]], y0, y1, P), { tone: "mid", crease: "lo", ...o });
const dotOn = (F: G.Frame, s: number) => D(G.dotsOf(F, s, 0, 1, P, { all: true }), { size: 0.7 });
const facing = (o: Point3) => G.frameOf(o, [0, 1, 0], [1, 0, 0], [0, 0, -1]);

const ARC = facing([0, 0, PZ - 4]);
const STAND = (() => {
  const out = [K.bench(BENCH, { ruler: true })];
  // two pads on the bench, one under each end
  for (const x of [-ARM, ARM]) out.push(K.post(x, 0, 25, 0, 3), L(k.ring(x, 0, 21, 3, P, 48), { tone: "faint" }), K.post(x, 0, 13, 3, 2, { tone: "lo" }));
  const foot = box(-30, -26, 60, 52, 4);
  out.push(K.slab(foot, 0, 7, { bevel: 0.8 }), ...k.corners(foot, 7).map(([x, y]) => K.screw(x, y, 7)));
  out.push(K.post(0, 0, 15, 7, 4), K.post(0, 0, 9, 11, PZ - 26, { crease: "none" }));
  out.push(L([17, 20, 66].map((z) => k.sideArc(0, 0, 9, z, P, 24)).join(""), { tone: "faint" }));
  // the plate the long pointer swings over
  const plate: [number, number][] = [[-24, 0], [24, 0], [24, 13], [-24, 13]];
  out.push(S(G.prismOf(facing([0, 0, 45]), plate, 8, 11, P), { tone: "hi", crease: "lo" }));
  out.push(L([-18, -12, -6, 0, 6, 12, 18].map((x) => k.segment([x, 11, 45], [x, 11, x ? 41 : 38], P)).join(""), { tone: "mid", free: "end" }));
  // the head: a block with a notch for the knife edge
  out.push(K.slab(box(-13, -10, 26, 20, 2), PZ - 15, 9, { tone: "hi" }), D([[-9, 10, PZ - 10.5], [9, 10, PZ - 10.5]].map((p) => K.at(p as Point3)), { size: 0.7 }));
  return out.join("");
})();

function beam(B: Lean) {
  const out = [S(G.prismOf(B.F, [[0, -6], [0, 6], [-6, 0]], -8, 8, P), { tone: "hi" })];
  out.push(block(B, 0, THICK, -ARM - 5, ARM + 5, -5, 5, { tone: "hi" }));
  const cut = (x: number, h: number) => k.segment(B.on(x, 5, THICK), B.on(x, 5, THICK - h), P);
  const marks = Array.from({ length: 8 }, (_, i) => cut(place(i) * REACH, i % 2 ? 3.4 : 5));
  out.push(L(marks.join(""), { tone: "mid", free: "end" }));
  for (const x of [-REACH - 13, REACH + 9]) out.push(block(B, THICK, THICK + 6, x, x + 4, -5, 5));
  // the long pointer, fixed to the middle of the beam
  out.push(`<path class="iso-line" data-tone="hi" data-free="end" d="${k.segment(B.on(0, 12, 2), B.on(0, 12, -58), P)}" style="stroke-width:2"/>`);
  const M = facing(B.on(0, 0, THICK / 2 - 0.5));
  out.push(S(G.disc(5, 13, 4, M, P), { tone: "hi" }), dotOn(M, 13));
  return out.join("");
}
function poise(B: Lean, x: number) {
  const top = G.frameOf(B.on(x, 0, THICK + 13), [B.F.u[0], 0, B.F.u[2]], B.F.v, [0, 1, 0]);
  return block(B, THICK - 5, THICK + 2, x - 9, x + 9, 5, 8, { lit: true }) + block(B, THICK, THICK + 11, x - 9, x + 9, -8, 8, { tone: "hi", lit: true })
    + D([B.on(x - 5.5, 8, THICK + 5.5), B.on(x + 5.5, 8, THICK + 5.5)].map(K.at), { size: 0.7 })
    + S(G.disc(-2, 1, 3, top, P)) + S(G.disc(1, 6, 5.4, top, P), { tone: "hi" }) + L(G.ribsOf(top, 1, 6, 5.4, 20, P), { tone: "lo" });
}

const R = 25, HANG = 13;
/** The end pin and hook that something hangs from. */
const hook = (B: Lean, x: number) => { const F = facing(B.on(x, 0, THICK / 2)); return S(G.disc(5, 7.5, 3, F, P), { tone: "hi" }) + dotOn(F, 7.5); };
function dial(B: Lean, speed: number) {
  const [x, , z] = B.on(-ARM, 0, 0), F = facing([x, 0, z - HANG - R]), out: string[] = [];
  const from = -2.2, turn = (v: number) => from + 4.4 * (v / 200), o = { from: from - Math.PI / 2, to: turn(200) - Math.PI / 2 };
  out.push(K.post(x, 0, 2.2, z - HANG - 1, HANG + 1, { crease: "none" }), K.post(x, 0, 5, z - HANG - 1.5, 4));
  out.push(S(G.disc(-5, 6, R, F, P, { bevel: 0.8 }), { tone: "hi", crease: "lo" }), L(G.circleOf(F, 6, R - 3.6, P), { tone: "mid" }));
  out.push(L(G.spokesOf(F, 6, R - 6, R - 3.6, 20, P, o), { tone: "lo" }), L(G.spokesOf(F, 6, R - 8, R - 3.6, 4, P, o), { tone: "hi", free: true }), L(G.spokesOf(F, 6, R - 8, R - 3.6, 1, P, { from: o.to, to: o.to }), { tone: "hi", free: true }));
  const a = turn(speed), tip = (q: number): Point3 => [x + q * Math.sin(a), 6.4, z - HANG - R + q * Math.cos(a)];
  out.push(`<path class="iso-line" data-tone="hi" data-free="start" d="${k.segment(tip(-5), tip(R - 6), P)}" style="stroke-width:2.4"/>`, S(G.disc(6, 7.6, 2.6, F, P), { tone: "hi" }));
  return out.join("");
}
const SPOTS = [-1.5, -0.5, 0.5, 1.5].flatMap((y) => [-1.5, -0.5, 0.5, 1.5].map((x) => [x, y])).filter(([x, y]) => Math.abs(x * y) < 2);
const DROP = 52, RIM = 28;
function pan(B: Lean, tiles: number) {
  const [x, , z0] = B.on(ARM, 0, 0), z = z0 - DROP, out: string[] = [];
  const cord = (a: number) => L(k.segment([x, 0, z0 - 3], [x + a * 18.6, 18.6 * a, z + 3], P), { tone: "mid" });
  const side = (a: number) => L(k.segment([x, 0, z0 - 3], [x + a * 18.6, -18.6 * a, z + 3], P), { tone: "mid" });
  out.push(K.post(x, 0, 12, z - 2, 2), K.post(x, 0, RIM, z, 3, { tone: "hi" }), L(k.ring(x, 0, RIM - 2.4, z + 3, P, 56), { tone: "faint" }), cord(-1));
  SPOTS.length && Array.from({ length: Math.ceil(tiles / SPOTS.length) }, (_, r) => SPOTS.forEach(([a, b], i) => {
    const part = Math.min(1, tiles - r * SPOTS.length - i); // the last tile is thinner when it is not a full 250
    if (part > 0.02) out.push(K.slab(box(x + a * 10.6 - 4.9, b * 10.6 - 4.9, 9.8, 9.8, 0.8), z + 3 + r * 5, 5 * part, { tone: "hi", hue: "sage", bevel: 0 }));
  }));
  out.push(side(-1), side(1), cord(1), K.post(x, 0, 2.6, z0 - 5, 5));
  return out.join("");
}

const whole = (v: number) => Math.round(v).toLocaleString("en-US");
export function SpeedOrOutput() {
  const [v, setV] = useState(3); // log2 of the batch size
  const b = Math.min(FULL, Math.round(2 ** v));
  const [e] = useEase([v], 900);
  const held = useRef<{ from: number; px: number } | null>(null);
  const q = place(e), B = lean(q), now = 2 ** e, spot = B.on(q * REACH, 0, THICK + 6);
  const set = (n: number) => setV(Math.max(0, Math.min(DOUBLINGS, n)));
  const move = (ev: PointerEvent<SVGElement>) => {
    const h = held.current; if (!h) return;
    const px = ((ev.clientX - h.px) * W) / ev.currentTarget.ownerSVGElement!.getBoundingClientRect().width;
    set(h.from + ((px / (k.axisVector(P, [1, 0, 0])[0] * REACH)) * DOUBLINGS) / 2);
  };
  const c = K.at(spot), left = K.at(B.on(-ARM, 0, 0)), right = K.at(B.on(ARM, 0, 0));
  return (
    <Plate title="More for all, slower for each"
      controls={<><Range label="Batch size" value={v} min={0} max={DOUBLINGS} step={0.01} onChange={set} show={String(b)} />
        {[1, 8, 32, FULL].map((n) => <Btn key={n} on={b === n} onClick={() => setV(Math.log2(n))}>{n === FULL ? `Memory full: ${n}` : `Batch ${n}`}</Btn>)}</>}
      say={<><b>{b === 1 ? "One request has the whole step." : `${b} requests share each step.`}</b> Each user gets <b>{whole(each(b))}</b> tokens a second, and the machine makes <b>{whole(total(b))}</b> in total.{" "}
        {b === 1 ? "This is the fastest stream a user can get, and the smallest pile." : b === FULL ? `No more requests fit in memory. Each user now waits ${num(each(1) / each(b), 1)} times longer for a token than with batch 1.` : `With batch 1, the user would get ${whole(each(1))}, and so would the whole machine.`}
        {" "}One green tile is {TILE} tokens a second.</>}>
      <Scene w={W} h={H} label={`A beam scale with a sliding block set to batch size ${b}. The dial on the left end reads ${whole(each(b))} tokens a second for each user. The pan on the right end holds tiles for ${whole(total(b))} tokens a second in total.`}>
        {(f) => <>
          <Art html={STAND} />
          <Art html={dial(B, each(now))} />
          <Art html={beam(B) + hook(B, -ARM)} />
          <Art html={poise(B, q * REACH)} />
          <Art html={pan(B, total(now) / TILE) + hook(B, ARM)} />
          <ellipse cx={c[0].toFixed(1)} cy={c[1].toFixed(1)} rx={30} ry={30} fill="transparent" aria-hidden style={{ cursor: "ew-resize", touchAction: "pan-y" }}
            onPointerDown={(ev) => { held.current = { from: v, px: ev.clientX }; ev.currentTarget.setPointerCapture(ev.pointerId); }} onPointerMove={move} onPointerUp={() => { held.current = null; }} onPointerCancel={() => { held.current = null; }} />
          <Name at={c} f={f} dy={-26} c="var(--ochre)">Batch {b}</Name>
          {(f > 1.5 ? ["Each", "user"] : ["Each user"]).map((word, i) => <Name key={word} at={[left[0] - 19, left[1]]} f={f} dy={f > 1.5 ? i * 15 - 13 : 0} a="end">{word}</Name>)}
          <Name at={[W - 2, right[1]]} f={f} dy={-14} a="end">All users</Name>
        </>}
      </Scene>
    </Plate>
  );
}
