"use client";
/** A clock of 16 keys, one for each four-bit pattern. A key stands as high as the number it is read as, so the jump back is a real drop. */
import { useState } from "react";
import { Btn, num, Plate, useEase } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, k, kit, L, S } from "@/components/iso/parts";
import type { Plane, Point3 } from "@/components/iso/iso-kit";

const N = 16, HALF = N / 2;
const bits = (i: number) => i.toString(2).padStart(4, "0");
const read = (i: number, signed: boolean) => (signed && i >= HALF ? i - N : i);
const wrap = (i: number) => ((i % N) + N) % N;

const W = 640, H = 420, TILT = 50;
const BENCH = box(-117, -114, 234, 228, 22);
const DECK = 22, DRUM = 107, IN = 49, OUT = 101, STEP = 1.7, LIFT = 2; // a key read as 0 stands just above the deck
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0)], W, H, { pad: 13, headroom: 14, azimuth: 66, elevation: TILT });
const K = kit(P);
/** Angle 0 is the far side of the clock as the reader sees it; angles grow clockwise. */
const FAR = Math.PI + (66 * Math.PI) / 180;
const spot = (a: number, r: number): Plane => [r * Math.cos(FAR + a), r * Math.sin(FAR + a)];
const mid = (i: number) => ((i + 0.5) / N) * Math.PI * 2;
const level = (v: number) => LIFT + v * STEP;

/** The outline of one key: a slice of the ring with a small gap on both sides. */
const OUTLINE = Array.from({ length: N }, (_, i) => {
  const half = Math.PI / N, a = mid(i), gap = 0.9, out: Plane[] = [spot(a - half + gap / IN, IN)];
  for (let q = 0; q <= 6; q++) out.push(spot(a + (half - gap / OUT) * (q / 3 - 1), OUT));
  return [...out, spot(a + half - gap / IN, IN)];
});
const flat = (ring: Plane[], z: number) => k.onTop(ring, z, P, true);
const ORDER = Array.from({ length: N }, (_, i) => i).sort((a, b) => k.depthOf([...spot(mid(a), 75), 0], P) - k.depthOf([...spot(mid(b), 75), 0], P));

const BACK = (() => {
  const out = [K.bench(BENCH)];
  // corner fittings: two levelling screws, a round level and a maker's plate
  const feet = K.depth([[-98, -95], [98, -95], [98, 95], [-98, 95]]);
  for (const [x, y] of feet) out.push(K.post(x, y, 10, 0, 1.6, { tone: "lo" }), K.knurled(x, y, 7.6, 1.6, 7, 28), L(k.ring(x, y, 5, 8.6, P, 28), { tone: "faint" }), D([K.at([x, y, 8.6])], { size: 0.8 }));
  // the drum: a foot ring, a wall with vents, and the deck the keys stand in
  out.push(K.post(0, 0, DRUM + 4, 0, 3), K.post(0, 0, DRUM, 3, DECK - 3, { tone: "hi" }), L(k.sideArc(0, 0, DRUM, 7, P, 72) + k.sideArc(0, 0, DRUM, DECK - 4, P, 72), { tone: "faint" }), L(k.knurl(0, 0, DRUM, 7, DECK - 4, 150, P), { tone: "faint" }));
  out.push(L(k.ring(0, 0, OUT + 1.6, DECK, P, 72) + k.ring(0, 0, IN - 1.6, DECK, P, 64), { tone: "faint" }));
  for (let i = 0; i < N; i++) out.push(D([K.at([...spot((i / N) * Math.PI * 2, DRUM - 2.4), DECK])], { size: 0.6 }));
  return out.join("");
})();
const LIPS = OUTLINE.map((ring) => flat(ring, DECK));
/** One key at height `h` over the deck. Below the deck it sits in its own well, cut off by the well's edge. */
const key = (i: number, h: number, blue: boolean) => {
  const hue = blue ? "blue" as const : undefined;
  if (h > 0.05) return S(k.extrude(OUTLINE[i], DECK, h, P, { convex: true, bevel: 0.5 }), { tone: "hi", hue });
  const ring = OUTLINE[i], walls = [0, 1, 7, 8].map((q) => k.rise(ring[q], DECK + h, DECK, P)).join("");
  return `<clipPath id="nc-${i}"><path d="${LIPS[i]}"/></clipPath><path class="iso-hole" d="${LIPS[i]}"/><g clip-path="url(#nc-${i})">${L(walls, { tone: "lo" })}${S(k.extrude(ring, DECK + h - 2, 2, P, { convex: true }), { tone: "hi", hue })}</g><path class="iso-line" data-tone="hi" d="${LIPS[i]}"/>`;
};

/** The middle: a toothed wheel with a pointer that turns, and a still face that shows the number. */
const HUB = 13, FACE_R = 27;
const POST = K.post(0, 0, 41, DECK, 1.6, { tone: "lo" }) + K.post(0, 0, 24, DECK + 1.6, 5);
const wheel = (a: number) => {
  const ring: Plane[] = [];
  for (let i = 0; i < N; i++) ring.push(spot(a + (i / N) * Math.PI * 2, 37), spot(a + ((i + 0.72) / N) * Math.PI * 2, 34), spot(a + ((i + 0.86) / N) * Math.PI * 2, 34));
  const z = DECK + HUB - 6, tip = [spot(a - 0.24, 30), spot(a - 0.13, 37), spot(a, 47), spot(a + 0.13, 37), spot(a + 0.24, 30)];
  return S(k.extrude(ring, z, 6, P, { convex: false }), { tone: "hi" }) + S(k.extrude(tip, z + 6, 3, P, { convex: true }), { tone: "hi" }) + `<path d="${flat(tip, z + 9)}" style="fill:var(--ink)"/>`;
};
/** The spring pawl that clicks into the wheel: its nose rides over each tooth and drops into the next gap. */
const NOSE = 4.3 * (Math.PI / HALF);
const pawl = (a: number) => {
  const u = wrap(((NOSE - a) / (Math.PI * 2)) * N) % 1, r = 0.9 + (u < 0.72 ? 37 - (3 * u) / 0.72 : u < 0.86 ? 34 : 34 + (3 * (u - 0.86)) / 0.14), z = DECK + HUB - 5, [x, y] = spot(NOSE + 0.42, 43);
  return K.post(x, y, 3.6, DECK, HUB - 5) + S(k.extrude([spot(NOSE - 0.02, r), spot(NOSE + 0.42, 40.6), spot(NOSE + 0.45, 45), spot(NOSE + 0.02, r + 2.6)], z, 3, P, { convex: true }), { tone: "hi" }) + K.post(x, y, 2.6, z + 3, 2) + D([K.at([x, y, z + 5])], { size: 0.7 });
};
const FACE = K.post(0, 0, FACE_R + 3, DECK + HUB, 3, { tone: "hi" }) + K.post(0, 0, FACE_R, DECK + HUB + 3, 1.6, { tone: "hi" }) + L(k.ring(0, 0, FACE_R - 2, DECK + HUB + 4.6, P, 48), { tone: "faint" });

/** The post that marks the cliff. It stands on the foot ring, tall behind the clock and short in front of it. */
const marker = (a: number) => { const [x, y] = spot(a, DRUM + 2), top = DECK + 10 + 13 * Math.cos(a), o = { tone: "hi", hue: "ochre" } as const; return K.post(x, y, 4.6, 3, 2, o) + K.post(x, y, 2, 5, top - 5, { ...o, crease: "none" }) + K.post(x, y, 3.8, top, 4, o); };

/** Words that lie flat on a face, but always run left to right for the reader. */
const SQUASH = Math.sin((TILT * Math.PI) / 180);
function Flat({ at, size, children, c = "var(--ink)", turn = 1 }: { at: Point3; size: number; children: string; c?: string; turn?: number }) {
  const [x, y] = K.at(at);
  return <text transform={`matrix(1 0 0 ${(SQUASH * turn).toFixed(3)} ${x.toFixed(1)} ${y.toFixed(1)})`} y={+(size * 0.35).toFixed(1)} fontSize={+size.toFixed(1)} fontWeight={680} textAnchor="middle" fill={c} pointerEvents="none">{children}</text>;
}

type Move = { from: number; by: number; key: number; signed: boolean };
export function NumberClock() {
  const [signed, setSigned] = useState(false);
  const [move, setMove] = useState<Move>({ from: 13, by: 0, key: 0, signed: false });
  const far = Math.abs(move.by), t = useClip(move.key, 420 + 130 * far), busy = t < 1;
  const [sink] = useEase([signed ? 1 : 0], 1100);
  const at = wrap(move.from + move.by), was = read(move.from, signed), now = read(at, signed);
  // the wheel clicks: each step eases in on its own, so the pointer rests a moment at every key
  const gone = t * far, whole = Math.min(far, Math.floor(gone)), done = whole + (whole < far ? stage(gone - whole, 0.1, 0.8) : 0);
  const here = move.from + Math.sign(move.by) * done, shown = wrap(Math.round(here));
  const go = (by: number) => { if (by && !busy) setMove({ from: at, by, key: move.key + 1, signed }); };
  const near = (i: number) => { const d = wrap(i - at); return d > HALF ? d - N : d; };
  const turning = sink > 0.01 && sink < 0.99, flip = Math.abs(1 - 2 * sink), half = sink > 0.5, edge = signed ? HALF - 1 : N - 1, cliff = sink * Math.PI;
  const crossed = far === 1 && move.signed === signed && Math.abs(now - was) > 1;
  const wrong = was + move.by;
  const back = marker(cliff);
  return (
    <Plate title="Same 16 patterns, two ways to read them"
      controls={<>
        <Btn main label="Add 1" onClick={() => go(1)}>+ 1</Btn><Btn label="Subtract 1" onClick={() => go(-1)}>− 1</Btn>
        <Btn disabled={busy || at === edge} onClick={() => go(near(edge))}>Go to the cliff</Btn>
        <span className="flex flex-wrap items-center gap-2 sm:ml-auto"><Btn on={!signed} label="Read as unsigned" disabled={busy} onClick={() => setSigned(false)}>Unsigned</Btn><Btn on={signed} label="Read as signed" disabled={busy} onClick={() => setSigned(true)}>Signed</Btn></span>
      </>}
      say={busy ? <><b>The pointer moves {far === 1 ? "one key" : `${far} keys`}.</b> A key stands as high as the number it is read as.</>
        : turning ? <><b>Watch the bits on the 8 keys that start with 1.</b> The bits stay. The numbers change, and the keys {signed ? "sink" : "rise"} by 16 steps.</>
        : crossed ? <><b>{num(was, 0)} {move.by > 0 ? "+" : "−"} 1 should be {num(wrong, 0)}, but the clock says {num(now, 0)}.</b> {signed ? "Signed" : "Unsigned"} four-bit numbers go from {signed ? "−8 to 7" : "0 to 15"}, so there is no {num(wrong, 0)}. The bits went on to the next pattern, {bits(at)}, and that key is on the other side of the cliff.</>
        : signed ? <><b>{bits(at)} is {num(now, 0)}.</b> {at >= HALF ? <>It starts with 1, so signed reading counts it as {at} − 16.</> : <>It starts with 0, so it is {at} in both readings.</>} The 8 blue keys start with 1 and stand for −8 to −1. No bit changed, only the numbers on those keys. Now the cliff is between 7 and −8.</>
        : <><b>{bits(at)} is {now}.</b> Read as unsigned, the 16 patterns are 0 to 15, and each key is one step higher than the last. {at === edge ? <>This is the highest one. Add 1 and see where you land.</> : <>The cliff is between 15 and 0. Now read the same bits as signed.</>}</>}>
      <Scene w={W} h={H} label={`A clock with 16 keys, one for each four-bit pattern, read as ${signed ? "signed numbers, minus 8 to 7" : "unsigned numbers, 0 to 15"}. The pointer is at ${bits(at)}, which reads ${num(now, 0)}. The drop is between ${signed ? "7 and −8" : "15 and 0"}.`}>
        {(f) => <>
          <Art html={BACK} />
          {sink < 0.5 && <Art html={back} />}
          {ORDER.map((i, q) => {
            const high = i >= HALF, h = level(i) - (high ? sink * N * STEP : 0), turn = high ? flip : 1, z = DECK + h, a = mid(i);
            return <g key={i} onClick={() => go(near(i))} style={{ cursor: busy ? "default" : "pointer" }}>
              {q === HALF && <><Art html={POST} /><Art html={wheel(((here + 0.5) / N) * Math.PI * 2)} /><Art html={pawl(((here + 0.5) / N) * Math.PI * 2)} /><Art html={FACE} />
                <Flat at={[...spot(0, 6), DECK + HUB + 4.6]} size={Math.min(38, 25 + 5 * f)}>{num(read(shown, half), 0)}</Flat>
                <Flat at={[...spot(Math.PI, 15), DECK + HUB + 4.6]} size={Math.min(22, 11 * f)} c="var(--muted)">{bits(shown)}</Flat></>}
              <Art html={key(i, +h.toFixed(2), high && half)} />
              <Flat at={[...spot(a, 64), z]} size={Math.min(23, 15 * f)} turn={turn}>{num(read(i, half), 0)}</Flat>
              <Flat at={[...spot(a, 84.5), z]} size={Math.min(15.5, 11.5 * f)}>{bits(i)}</Flat>
            </g>;
          })}
          {sink >= 0.5 && <Art html={back} />}
          {half ? <Name at={[4, H - 10]} f={f} a="start" c="var(--ochre)">The cliff: 7 to −8</Name> : <Name at={K.at([...spot(0, DRUM), DECK + 27])} f={f} dy={-13} c="var(--ochre)">The cliff: 15 to 0</Name>}
        </>}
      </Scene>
    </Plate>
  );
}
