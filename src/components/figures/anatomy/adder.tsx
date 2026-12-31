"use client";
/** A marble adding machine: four identical boxes, one per column. One marble stays as the sum bit; two marbles tip the rocker, and one of them is the carry. */
import { useState } from "react";
import { Btn, Plate, Range } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S, type Hue } from "@/components/iso/parts";
import type { Flat, Point3, SolidPaths } from "@/components/iso/iso-kit";

/* The model: column i (0 = worth 1) takes two bits and the carry of column i - 1. */
const bit = (v: number, i: number) => (v >> i) & 1;
const carryInto = (a: number, b: number, i: number) => (i === 0 ? 0 : ((a % 2 ** i) + (b % 2 ** i)) >> i);
const bits4 = (v: number) => v.toString(2).padStart(4, "0");

const W = 640, H = 412;
const PITCH = 74, STEP = 16, WIDE = 66, TOP = 80, R = 5.6, Y = 8.5, DEEP = 54, LEDGE = 20;
const colX = (i: number) => 128 - i * PITCH, colZ = (i: number) => 20 + (3 - i) * STEP; // each box stands one step lower than the box on its right
const BENCH = box(-172, -68, 344, 104, 8);
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [128, -40, colZ(0) + TOP + 8], [-94, -40, colZ(3) + TOP + 8]], W, H, { pad: 12, headroom: 8, azimuth: 60 });
const K = kit(P);
const sphereOf = (G as unknown as { sphereOf: (c: Point3, r: number, P: k.Projection, o: { steps: number }) => SolidPaths }).sphereOf;
const wall = G.frameOf([0, 0, 0], [0, 1, 0], [1, 0, 0], [0, 0, 1]);

const looks = new Map<string, string>();
const ball = (hue?: Hue) => { const key = hue ?? "plain"; if (!looks.has(key)) looks.set(key, S(sphereOf([0, 0, 0], R, P, { steps: 28 }), { hue, tone: "hi" })); return looks.get(key)!; };

/* The rocker: a shallow V on a pin. PAN is its lowest point, and it turns about the pin just below. */
const PAN = 36, PIN = 32, ARM = 15, SLOPE = 0.18, TIP = 0.5;
const turned = ([x, z]: Flat, a: number): Flat => [x * Math.cos(a) - (z - PIN) * Math.sin(a), PIN + x * Math.sin(a) + (z - PIN) * Math.cos(a)];
/** The middle of a marble resting `s` along the rocker, when the rocker leans left by `a`. */
const onPan = (s: number, a = 0) => turned([s, PAN + Math.abs(s) * SLOPE + R * 1.016], a);
/* The gutter to the left neighbour, in this box's own measures. It ends above the neighbour's rocker. */
const GUT = { x0: -PITCH + 19, x1: -27, z0: PAN + 5 - STEP, z1: PAN - 6.4 };
const inGutter = (x: number): Flat => [x, GUT.z0 + ((x - GUT.x0) / (GUT.x1 - GUT.x0)) * (GUT.z1 - GUT.z0) + R];
const WAIT = 25; // where a carry waits, seen from the box that will use it
const CUP: Flat = [-20.4, 5 + R - 1.6];
const CUPS = [-37, -15]; // the top number's marbles at the back, the bottom number's in front

const BACK = K.bench(BENCH, { ruler: true }) + (() => { // the stand that catches a fifth bit
  const x = colX(3) - PITCH + WAIT, z = colZ(3) + GUT.z0;
  return K.slab(box(x - 12, Y - 12, 24, 24, 3), 0, 5) + k.corners(box(x - 12, Y - 12, 24, 24, 3), 4).map(([a, b]) => K.screw(a, b, 5, 1.1)).join("") + K.post(x, Y, 3.4, 5, z - 14, { crease: "none" }) + K.post(x, Y, 5.4, z - 10, 4);
})();
const CASE = [0, 1, 2, 3].map((i) => {
  const x = colX(i), z = colZ(i), foot = box(x - WIDE / 2 - 2, -DEEP - 2, WIDE + 4, DEEP + LEDGE + 2, 3), b = box(x - WIDE / 2, -DEEP, WIDE, DEEP, 3), top = z + TOP;
  const out = [K.slab(foot, 0, z, { inner: L(Array.from({ length: 4 - i }, (_, q) => k.sideSeam(foot, q ? 4 + q * STEP : 4, P, 4)).join(""), { tone: "lo" }) }), D([-29, 29].map((q) => K.at([x + q, LEDGE, z - 8])), { size: 0.7 })];
  out.push(k.faceTextSvg(k.sideMatrix([x, LEDGE], z - 12.2, P, "left"), `worth ${2 ** i}`, { size: 13, tone: "hi", anchor: "middle" }));
  out.push(K.slab(b, z, TOP, { tone: "hi", bevel: 0.8, inner: L(k.sideSeam(b, top - 5, P, 4), { tone: "faint" }) }), L(k.planOutline(k.insetPlan(b, 3), top, P), { tone: "faint" }), ...k.corners(b, 6).map(([p, q]) => K.screw(p, q, top, 1.3)));
  for (const y of CUPS) out.push(K.post(x, y, 9.4, top, 1.4), `<path class="iso-hole" d="${k.ring(x, y, 6.6, top + 1.4, P, 32)}"/>`);
  out.push(L([30, 36, 42, 48].map((q) => K.pane("right", x + WIDE / 2, -42, -14, z + q, z + q + 2)).join(""), { tone: "lo" }));
  // on the front wall: the shadowed bay the rocker works in, the dish for the marble that is taken out
  out.push(L(K.pane("left", 0, x - 29, x + 29, z + 1, z + 72), { tone: "mid" }), D([-26, 26].flatMap((q) => [z + 69].map((h) => K.at([x + q, 0, h]))), { size: 0.7 }));
  out.push(K.post(x + CUP[0], Y, 7.6, z, 5), L(k.ring(x + CUP[0], Y, 5, z + 5, P, 24), { tone: "mid" }));
  return out.join("");
});
/** Two down pipes on the front wall, one for each cup on the lid. */
const PIPES = [-9, 9].map((x) => K.slab(box(x - 3, 0, 6, 3, 0.4), 60, 8, { bevel: 0 }) + K.post(x, Y, 7.8, 54, 3.4, { tone: "hi" }) + K.post(x, Y, 6.6, 57.4, 14, { tone: "hi" })).join("");
const GUTTER = (() => {
  const { x0, x1, z0, z1 } = GUT, floor: Flat[] = [[x0, z0], [x1, z1], [x1, z1 - 2.2], [x0, z0 - 2.2]], lip: Flat[] = [[x0, z0 + 2.4], [x1, z1 + 2.4], [x1, z1 - 2.2], [x0, z0 - 2.2]];
  return { back: S(G.prismOf(wall, floor, 1, Y + 6, P), { tone: "mid" }), front: S(G.prismOf(wall, lip, Y + 6, Y + 7.4, P), { tone: "hi" }) };
})();
const rocker = (a: number) => {
  const plate = (s: number): Flat[] => ([[0, PAN], [s * ARM, PAN + ARM * SLOPE], [s * ARM, PAN + ARM * SLOPE - 2.6], [0, PAN - 4]] as Flat[]).map((p) => turned(p, a));
  return S(G.disc(0, Y + 8, 2, G.frameOf([0, 0, PIN], [0, 1, 0], [1, 0, 0], [0, 0, -1]), P), { tone: "mid" }) + S(G.prismOf(wall, plate(-1), 2, Y + 6, P), { tone: "hi" }) + S(G.prismOf(wall, plate(1), 2, Y + 6, P), { tone: "hi" })
    + S(G.disc(Y + 6, Y + 8.6, 3, G.frameOf([0, 0, PIN], [0, 1, 0], [1, 0, 0], [0, 0, -1]), P), { tone: "hi" });
};
const LEVEL = rocker(0);
const card = (v: number | null, up: number) => K.slab(box(1, 9, 27, 6, 1), 0, 4) + (v === null || up < 0.05 ? "" : K.slab(box(3, 11, 23, 2, 0.4), 4, 23 * up, { tone: "hi", hue: v ? "sage" : undefined, bevel: 0 })
  + (up > 0.9 ? k.faceTextSvg(k.sideMatrix([14.5, 13], 7.4, P, "left"), String(v), { size: 22, tone: "hi", anchor: "middle" }) : ""));

type Marble = { x: number; z: number; hue?: Hue };
type Beat = { what: "a" | "b" | "c" | "tip" | "end"; at: number; ms: number };
function beats(a: number, b: number, c: number) {
  const list: Beat[] = []; let at = 150, on = 0;
  const add = (what: Beat["what"], ms: number) => { list.push({ what, at, ms }); at += ms; };
  for (const [what, there] of [["a", a], ["b", b], ["c", c]] as const) if (there) { add(what, what === "c" ? 750 : 950); if (++on === 2) { add("tip", 1700); on = 0; } }
  add("end", 500);
  return { list, total: at };
}
const mix = (a: number, b: number, q: number) => a + (b - a) * q;
/** Everything on the front of one box, `now` milliseconds after its turn began. */
function front(a: number, b: number, c: number, now: number) {
  const out: Marble[] = [], sink = { a: 0, b: 0 }; let pan: Hue[] = [], lean = 0, waits = !!c, done = 0, gone: Marble | null = null, sent: Marble | null = null, moving: { m: Flat; hue: Hue } | null = null, push = 0, tipping: number | null = null;
  for (const e of beats(a, b, c).list) {
    const q = Math.max(0, Math.min(1, (now - e.at) / e.ms)); if (q <= 0) break;
    if (e.what === "end") { done = q; break; }
    if (e.what === "tip") {
      if (q >= 1) { gone = { x: CUP[0], z: CUP[1] }; sent = { x: -PITCH + WAIT, z: inGutter(-PITCH + WAIT)[1], hue: "ochre" }; pan = []; continue; }
      tipping = q; lean = TIP * (stage(q, 0, 0.22) - stage(q, 0.72, 0.95)); break;
    }
    if (e.what !== "c") sink[e.what] = Math.min(1, q / 0.3); else waits = false;
    if (q >= 1) { pan.push(e.what === "c" ? "ochre" : "blue"); continue; }
    const goal = pan.length ? R : 0, side = e.what === "a" ? -9 : 9; push = stage(q, 0.6, 0.95);
    if (e.what === "c") { const u = stage(q, 0, 0.4), end = onPan(ARM); moving = { hue: "ochre", m: q < 0.4 ? [mix(WAIT, ARM, u), mix(inGutter(-PITCH + WAIT)[1] + STEP, end[1], u)] : onPan(mix(ARM, goal, stage(q, 0.4, 1))) }; }
    else if (q > 0.3) { const fall = Math.min(1, (q - 0.3) / 0.3); moving = { hue: "blue", m: q < 0.6 ? [side, mix(64, onPan(9)[1], fall * fall)] : onPan(mix(side, goal, stage(q, 0.6, 1))) }; }
    break;
  }
  if (tipping !== null) {
    const q = tipping, off = onPan(-ARM, TIP);
    // the left marble rolls on to the gutter; the right one is slower and drops into the dish
    const l: Flat = q < 0.34 ? onPan(mix(-R, -ARM, stage(q, 0.1, 0.34) ** 1.5), lean) : q < 0.44 ? [mix(off[0], GUT.x1 - 2, (q - 0.34) / 0.1), mix(off[1], inGutter(GUT.x1 - 2)[1], (q - 0.34) / 0.1)] : inGutter(mix(GUT.x1 - 2, -PITCH + WAIT, 1 - (1 - (q - 0.44) / 0.56) ** 1.6));
    const f = Math.min(1, Math.max(0, (q - 0.56) / 0.14)), r: Flat = q < 0.56 ? onPan(mix(R, -ARM, stage(q, 0.24, 0.56) ** 1.5), lean) : [mix(off[0], CUP[0], Math.min(1, f * 1.6)), mix(off[1], CUP[1], f * f)];
    out.push({ x: r[0], z: r[1], hue: f < 1 ? pan[1] : undefined }, { x: l[0], z: l[1], hue: q > 0.34 ? "ochre" : pan[0] });
  } else pan.forEach((hue, i) => { const p = onPan(pan.length === 2 ? (i ? R : -R) : moving ? -R * push : 0); out.push({ x: p[0], z: p[1], hue: done > 0.4 ? "sage" : hue }); });
  if (gone) out.push(gone); if (sent) out.push(sent);
  if (moving) out.push({ x: moving.m[0], z: moving.m[1], hue: moving.hue });
  // a carry that waits, or has just started to roll, still lies in the gutter of the box on the right
  const start: Marble | null = waits ? { x: WAIT, z: inGutter(-PITCH + WAIT)[1] + STEP, hue: "ochre" } : moving?.hue === "ochre" && moving.m[0] > ARM - 1 ? out.pop()! : null;
  return { out, lean, sink, done, start };
}
/** Keeps a sinking marble behind the front rim of its hole. */
const rim = (x: number, y: number, z: number) => { const c = K.at([x, y, z]), e = k.circleRing(x, y, 6.4, 48).map((p) => K.at([p[0], p[1], z])).filter((p) => p[1] >= c[1]).sort((p, q) => p[0] - q[0]); return k.pathOf([[e[0][0], c[1] - 40], ...e, [e[e.length - 1][0], c[1] - 40]], true); };
const RIMS = [0, 1, 2, 3].flatMap((i) => CUPS.map((y, r) => ({ id: `adder-rim-${i}-${r}`, d: rim(colX(i), y, colZ(i) + TOP + 1.4) })));

export function MarbleAdder() {
  const [[a, b], setPair] = useState([6, 7]);
  const [done, setDone] = useState(0); // columns finished, counting the one that is moving
  const [go, setGo] = useState(0);
  const col = Math.max(0, done - 1), A = bit(a, col), B = bit(b, col), C = carryInto(a, b, col), n = A + B + C, total = beats(A, B, C).total;
  const t = useClip(go, total), busy = t < 1;
  const load = (p: [number, number]) => { setPair(p); setDone(0); };
  const next = () => { setDone(done + 1); setGo(go + 1); };
  const views = [0, 1, 2, 3, 4].map((i) => { // each box, and the stand on the far left
    const turn = i - (done - 1), ready = turn > 0, comes = carryInto(a, b, i);
    return { ready, ...front(bit(a, i), bit(b, i), ready && !(turn === 1 && !busy) ? 0 : comes, ready ? 0 : turn === 0 && busy ? t * total : 1e9) };
  });
  const shown = busy ? done - 1 : done, written = Array.from({ length: 4 }, (_, i) => (i < shown ? bit(a + b, i) : "·")).reverse().join("");
  return (
    <Plate title="One small box adds one column"
      controls={<>
        <Btn main disabled={busy || done === 4} onClick={next}>{done === 0 ? "Add the first column" : "Next column"}</Btn><Btn disabled={busy || done === 0} onClick={() => setDone(0)}>Start over</Btn>
        <Range label="Back row" value={a} min={0} max={15} onChange={(v) => !busy && load([v, b])} /><Range label="Front row" value={b} min={0} max={15} onChange={(v) => !busy && load([a, v])} />
      </>}
      say={done === 0
        ? <><b>{a} + {b}, or {bits4(a)} + {bits4(b)}.</b> A marble is a 1 and an empty hole is a 0. Each box is one full adder. Start on the right, as at school.</>
        : busy ? <><b>The box worth {2 ** col}.</b> The bits are {A} and {B}, and the carry coming in is {C}. Watch the rocker: it can hold one marble, but two make it tip.</>
        : <><b>The box worth {2 ** col}: {A} + {B} + carry {C}.</b> {n === 0 ? "No marble came, so the sum bit is 0." : n === 1 ? "One marble stays, so the sum bit is 1 and nothing is carried." : <>{n === 3 ? "Two of the three marbles" : "The two marbles"} tipped the rocker: one rolled left as the carry and one was taken out. {n === 3 ? "The third stays, so the sum bit is 1." : "None stays, so the sum bit is 0."}</>}{" "}
          {done === 4 && <>The answer is <b>{a + b > 15 ? "1" : ""}{written} = {a + b}</b>{a + b > 15 && ". The marble on the far left is worth 16"}. Four bits took four boxes, so 8 bits need 8 and 32 bits need 32.</>}</>}>
      <Scene w={W} h={H} label={`Four identical marble boxes in a row add ${a} and ${b}. ${shown} of 4 columns are done. Sum bits so far, left to right: ${written}.`}>
        {(f) => <>
          <defs>{RIMS.map((r) => <clipPath key={r.id} id={r.id}><path d={r.d} /></clipPath>)}</defs>
          <Art html={BACK} />
          {[3, 2, 1, 0].map((i) => {
            const s = views[i], waiting = views[i + 1].start;
            const kept = s.out.filter((m) => m.x > -PITCH + WAIT + 0.01); // a carry that has arrived belongs to the next box
            return <g key={i}>
              <Art html={CASE[i]} />
              {([[a, "a"], [b, "b"]] as const).map(([v, name], r) => bit(v, i) && s.sink[name] < 1 ? <g key={r} clipPath={`url(#adder-rim-${i}-${r})`}><Art html={ball("blue")} transform={k.translateAlong(P, [colX(i), CUPS[r], colZ(i) + TOP + 3 - 10 * s.sink[name] ** 2])} /></g> : null)}
              <g transform={k.translateAlong(P, [colX(i), 0, colZ(i)])}>
                <Art html={GUTTER.back} /><Art html={s.lean ? rocker(s.lean) : LEVEL} />
                {kept.map((m, j) => <Art key={j} html={ball(m.hue)} transform={k.translateAlong(P, [m.x, Y, m.z])} />)}
                {waiting && <Art html={ball("ochre")} transform={k.translateAlong(P, [waiting.x - PITCH, Y, waiting.z - STEP])} />}
                <Art html={GUTTER.front} /><Art html={PIPES} />
                <Art html={card(s.ready ? null : bit(a + b, i), stage(s.done, 0.2, 1))} />
              </g>
            </g>;
          })}
          <Name at={K.at([-124, -60, colZ(3) + TOP + 2])} f={f} a="end" dy={-4}>{`Back ${a}`}</Name>
          <Name at={K.at([-130, -8, colZ(3) + TOP + 2])} f={f} a="end" dy={-2}>{`Front ${b}`}</Name>
          <Name at={K.at([-118, 36, -16])} f={f} c={shown ? "var(--sage)" : undefined} dy={34}>{shown === 4 ? `Sum: ${a + b > 15 ? "1" : ""}${written}` : "Sum bits stay"}</Name>
        </>}
      </Scene>
    </Plate>
  );
}
