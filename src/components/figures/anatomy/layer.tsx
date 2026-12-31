"use client";
/** A layer: one tray of three inputs stops at four adding heads. Each head has its own three dials, so each prints its own answer. */
import { useState } from "react";
import { Btn, num as fixed, Plate } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S } from "@/components/iso/parts";

const WEIGHTS = [[2, 0, 1], [-1, 3, 0], [0, 1, -2], [1, 1, 1]], START = [1, 2, 3], MOST = 4;
const answers = (x: number[]) => WEIGHTS.map((r) => r.reduce((a, w, i) => a + w * x[i], 0));
const num = (v: number) => fixed(v, 0);

const W = 640, H = 384;
const BENCH = box(-172, -58, 344, 122, 8);
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-120, -40, 88]], W, H, { pad: 12, headroom: 16, azimuth: 60 });
const K = kit(P);
const PITCH = 80, WIDE = 70, TOP = 58, FACE = 2, GAP = 21, LINE = 33, DISC = 4.4, R = 7.6; // FACE is the front wall of the heads, LINE the middle of the rails
const headX = (h: number) => (h - 1.5) * PITCH, LANES = [-GAP, 0, GAP], KNOB_Y = -15, SLOT_Y = -37;

const BACK = (() => {
  const out = [K.bench(BENCH, { ruler: true })];
  for (let x = -156; x <= 150; x += 13) out.push(K.slab(box(x, LINE - 15, 5, 30, 0.8), 0, 1.2, { tone: "lo", bevel: 0 }));
  for (const y of [LINE - 11, LINE + 8]) out.push(K.slab(box(-162, y, 324, 3, 0.8), 1.2, 3, { bevel: 0.3 }));
  for (const x of [-166, 161]) out.push(K.slab(box(x, LINE - 15, 5, 30, 1), 0, 8), K.screw(x + 2.5, LINE - 10, 8, 1.3), K.screw(x + 2.5, LINE + 10, 8, 1.3));
  return out.join("");
})();
/** The case of one head: a foot, a box, a window for the running total, three sockets, and a slot for the ticket. */
const CASE = (() => {
  const b = box(-WIDE / 2, -48, WIDE, FACE + 48, 3), out = [K.slab(k.insetPlan(b, -2), 0, 4), K.slab(b, 4, TOP - 4, { tone: "hi", bevel: 0.8 })];
  out.push(L(k.sideSeam(b, 9, P, 4), { tone: "faint" }), L(k.planOutline(k.insetPlan(b, 3), TOP, P), { tone: "faint" }), ...k.corners(b, 5.4).map(([x, y]) => K.screw(x, y, TOP, 1.3)));
  out.push(`<path class="iso-hole" d="${k.planOutline(box(-20, SLOT_Y - 2, 40, 4, 1), TOP, P)}"/>`, L(k.planOutline(box(-23, SLOT_Y - 4.4, 46, 8.8, 2), TOP, P), { tone: "mid" }));
  out.push(L(K.pane("left", FACE, -18, 18, 22.5, 39.5), { tone: "mid" }), `<path d="${K.pane("left", FACE, -16, 16, 24, 38)}" class="iso-line" data-tone="lo" style="fill:var(--card)"/>`);
  out.push(D([-27, 27].map((x) => K.at([x, FACE, 31])), { size: 0.7 }));
  for (const x of LANES) out.push(`<path class="iso-hole" d="${K.pane("left", FACE, x - 4.4, x + 4.4, 10.5, 18.5)}"/>`);
  out.push(L([20, 25, 30, 35].map((z) => K.pane("right", WIDE / 2, -38, -12, z, z + 2)).join(""), { tone: "lo" }));
  for (const x of LANES) { const q = k.radialTicks(x, KNOB_Y, 9.4, 7, 3, TOP, [1.2, 1.2], P, -1.8, 3.6); out.push(L(k.ring(x, KNOB_Y, 9.4, TOP, P, 40), { tone: "faint" }), L(q.minor + q.major, { tone: "mid" })); }
  return out.join("");
})();
/** A dial set to a weight. Straight back is 0, clay turns right for a plus, blue turns left for a minus. */
const dial = (x: number, w: number) => {
  const a = w * 0.6, c = Math.cos(a), s = Math.sin(a), hue = w > 0 ? "clay" as const : w < 0 ? "blue" as const : undefined;
  return K.post(x, KNOB_Y, 8.2, TOP, 1.4) + K.post(x, KNOB_Y, 7.2, TOP + 1.4, 6, { hue, tone: "hi" }) + L(k.knurl(x, KNOB_Y, 7.2, TOP + 1.4, TOP + 7.4, 26, P), { tone: "lo" })
    + `<path class="iso-line" data-tone="hi" data-free="both" d="${k.lineOnTop([x - s * 2, KNOB_Y + c * 2], [x + s * 6.6, KNOB_Y - c * 6.6], TOP + 7.5, P)}" style="stroke-width:2"/>`;
};
const DIALS = WEIGHTS.map((r) => r.map((w, i) => dial(LANES[i], w)).join(""));
const TALL = 26;
/** The printed answer, rising out of its slot. */
const ticket = (up: number, v: number) => up < 0.03 ? "" : K.slab(box(-17, SLOT_Y - 0.7, 34, 1.4, 0.3), TOP, TALL * up, { tone: "hi", hue: "sage", bevel: 0 })
  + (up > 0.8 ? k.faceTextSvg(k.sideMatrix([0, SLOT_Y + 0.7], TOP + TALL * up - 19.5, P, "left"), num(v), { size: 18, tone: "hi", anchor: "middle" }) : "");
const total = (v: number) => k.faceTextSvg(k.sideMatrix([0, FACE], 26.4, P, "left"), num(v), { size: 13.5, tone: "hi", anchor: "middle" });
/** A feeler that reaches out of the head and touches one stack. */
const feeler = (i: number, out: number) => {
  const far = LINE - R - 0.5, y = FACE + (far - FACE) * out, F = G.frameOf([LANES[i], 0, 14.5], [0, 1, 0], [1, 0, 0], [0, 0, -1]);
  return out < 0.03 ? "" : S(G.disc(FACE, y, 1.9, F, P), { tone: "mid", lit: true, crease: "none" }) + S(G.disc(Math.max(FACE, y - 2.4), y, 3.2, F, P), { tone: "hi", lit: true });
};
const TRAY = (() => {
  const out: string[] = [];
  for (const y of [LINE - 9.5, LINE + 9.5]) for (const x of [-24, 24]) { const F = G.frameOf([x, y, 7], [0, 1, 0], [1, 0, 0], [0, 0, -1]); out.push(S(G.disc(-1.4, 1.4, 3, F, P), { tone: "mid" })); }
  const deck = box(-34, LINE - 13, 68, 26, 2);
  out.push(K.slab(deck, 8, 3, { tone: "hi" }), L(k.planOutline(k.insetPlan(deck, 1.6), 11, P), { tone: "faint" }), ...k.corners(deck, 4).map(([x, y]) => K.screw(x, y, 11, 1)));
  return out.join("");
})();
/** An input of 3 is a stack of three discs on its spindle. */
const stack = (i: number, v: number) => {
  const out = [K.post(LANES[i], LINE, R + 1.4, 11, 1, { tone: "hi" })];
  for (let q = 0; q < v; q++) out.push(K.post(LANES[i], LINE, R, 12 + q * DISC, DISC, { tone: "hi", hue: "blue" }));
  out.push(K.post(LANES[i], LINE, 1.7, 12 + v * DISC, 3.4, { crease: "none" }));
  return out.join("");
};
const STACKS = [0, 1, 2].map((i) => Array.from({ length: MOST + 1 }, (_, v) => stack(i, v)));
const PLACES = [0, 1, 2, 3].map((h) => k.translateAlong(P, [headX(h), 0, 0]));

/** Each weight is written on the case under its dial. */
const PLATES = LANES.map((x) => k.sideMatrix([x, FACE], TOP - 14.4, P, "left"));

type Trip = { from: number; stops: number[]; had: number; key: number };
export function LayerMachine() {
  const [x, setX] = useState(START);
  const [old, setOld] = useState(START);
  const [changed, setChanged] = useState(-1);
  const [trip, setTrip] = useState<Trip>({ from: 0, stops: [0], had: 0, key: 0 });
  const n = trip.stops.length, t = useClip(trip.key, n > 1 ? 7200 : 2800), busy = t < 1;
  const here = trip.stops[n - 1], out = answers(x), was = answers(old);
  // where we are: stop number `s` of the trip, `q` of the way through it
  const s = Math.min(n - 1, Math.floor(t * n)), q = t >= 1 ? 1 : t * n - s, stop = trip.stops[s], prev = s ? trip.stops[s - 1] : trip.from;
  const at = headX(prev) + (headX(stop) - headX(prev)) * stage(q, 0, 0.3);
  const touch = [0, 1, 2].map((i) => stage(q, 0.32 + i * 0.16, 0.39 + i * 0.16) - stage(q, 0.42 + i * 0.16, 0.48 + i * 0.16));
  const counted = [0, 1, 2].filter((i) => q >= 0.39 + i * 0.16).length, sum = WEIGHTS[stop].slice(0, counted).reduce((a, w, i) => a + w * x[i], 0);
  const fresh = (h: number) => (h < stop ? 1 : h === stop ? stage(q, 0.84, 1) : 0);
  /** How far each ticket is out, and which answer it shows. Old tickets go in before the tray starts a new pass. */
  const print = (h: number) => { const leaving = s === 0 && trip.had > h && stop === 0 ? 1 - stage(q, 0, 0.22) : 0; return leaving > 0 ? { up: leaving, v: was[h] } : { up: fresh(h), v: out[h] }; };
  const send = (stops: number[], had: number) => setTrip({ from: here, stops, had, key: trip.key + 1 });
  const next = () => { setOld(x); setChanged(-1); send([(here + 1) % 4], here + 1); };
  const change = (i: number) => { setOld(x); setChanged(i); setX(x.map((v, j) => (j === i ? (v + 1) % (MOST + 1) : v))); send([0, 1, 2, 3], here + 1); };
  const sumText = WEIGHTS[here].map((w, i) => `${w < 0 ? `(${num(w)})` : w} × ${x[i]}`).join(" + ");
  const list = (v: number[]) => v.map(num).join(", ");
  return (
    <Plate title="Same inputs, four neurons, four answers"
      controls={<><Btn main disabled={busy} onClick={next}>{here === 3 ? "Start again" : "Next neuron"}</Btn>{x.map((v, i) => <Btn key={i} disabled={busy} label={`Input ${i + 1} is ${v}. Press to change it.`} onClick={() => change(i)}>Input {i + 1}: {v}</Btn>)}</>}
      say={changed >= 0 && busy ? <><b>Input {changed + 1} is now {x[changed]}.</b> The tray visits all four neurons again. Watch which answers change.</> : changed >= 0
        ? <><b>Input {changed + 1} went from {old[changed]} to {x[changed]}.</b> The answers went from {list(was)} to <b>{list(out)}</b>. All four neurons read the new input, and each one counted it by its own weight.{WEIGHTS.some((r) => r[changed] === 0) && <> Neuron {WEIGHTS.findIndex((r) => r[changed] === 0) + 1} has weight 0 there, so its answer stayed the same.</>}</>
        : <><b>Neuron {here + 1}:</b> {sumText} = <b>{busy ? "?" : num(out[here])}</b>. {here === 3 ? "The same tray has now visited all four neurons, and each gave its own answer. Now change an input." : here === 0 ? "Its three dials are its weights. The tray holds the three inputs. (The bias and the bend are left out here.)" : "The tray is the same as before. Only the dials are different."}</>}>
      <Scene w={W} h={H} label={`A tray with inputs ${list(x)} stands at neuron ${stop + 1} of four. Its dials are set to ${list(WEIGHTS[stop])}. Answers printed so far: ${list(out.slice(0, stop + 1))}.`}>
        {(f) => <>
          <Art html={BACK} />
          {[0, 1, 2, 3].map((h) => { const p = print(h); return <g key={h} transform={PLACES[h]}><Art html={CASE} /><Art html={ticket(+p.up.toFixed(2), p.v)} /><Art html={DIALS[h]} />
            {WEIGHTS[h].map((w, i) => <text key={i} transform={PLATES[i]} fontSize={Math.min(15, 9.4 * f).toFixed(1)} fontWeight={650} textAnchor="middle" fill={w > 0 ? "var(--clay)" : w < 0 ? "var(--ink-blue)" : "var(--muted)"}>{num(w)}</text>)}
            {h === stop && counted > 0 && <Art html={total(sum)} />}{h < stop && <Art html={total(out[h])} />}</g>; })}
          <g transform={PLACES[stop]}>{touch.map((v, i) => <Art key={i} html={feeler(i, v)} />)}</g>
          <g transform={k.translateAlong(P, [at, 0, 0])}><Art html={TRAY} />{x.map((v, i) => <Art key={i} html={STACKS[i][v]} />)}</g>
          <Name at={K.at([-68, 64, -16])} f={f} dy={34}>The same three inputs</Name>
          <Name at={K.at([headX(0) + 24, SLOT_Y, TOP + TALL])} f={f} dy={-4} a="start">Answers</Name>
        </>}
      </Scene>
    </Plate>
  );
}
