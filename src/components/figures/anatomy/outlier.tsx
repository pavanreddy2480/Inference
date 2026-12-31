"use client";
/** One scale for a whole group of weights: a ladder of eight slots has to stretch to the tallest rod, and cutting it into four keeps the harm in one group. */
import { useState } from "react";
import { Btn, num, Plate } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S, type Hue } from "@/components/iso/parts";
import type { Point3 } from "@/components/iso/iso-kit";

/* 31 made-up sizes from a fixed seed, and one place for the weight of 11. Symmetric INT4: scale = biggest / 7. Signs are left out, so 8 of the 16 slots are drawn. */
const COUNT = 32, PER = 8, TALL = 11, SPOT = 20;
const SIZES = (() => { let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; return Array.from({ length: COUNT }, (_, i) => (i === SPOT ? 0 : Math.round((0.12 + 2.2 * r() ** 1.15) * 100) / 100)); })();
type State = { tall: boolean; cut: boolean };
const group = (i: number) => Math.floor(i / PER);
/** The biggest size in each of the four groups. With one shared ladder, all four use the biggest of all. */
const tops = ({ tall, cut }: State) => { const m = [0, 1, 2, 3].map((g) => Math.max(...SIZES.slice(g * PER, g * PER + PER), tall && g === group(SPOT) ? TALL : 0)); return cut ? m : m.map(() => Math.max(...m)); };
const scales = (o: State) => tops(o).map((v) => v / 7);
/** Average rounding error of the 31 small rods. The tall rod is left out: it always lands on slot 7. */
const errorOf = (o: State) => { const s = scales(o); return SIZES.reduce((a, v, i) => a + (i === SPOT ? 0 : Math.abs(Math.round(v / s[group(i)]) * s[group(i)] - v)), 0) / (COUNT - 1); };
const zeros = (o: State) => { const s = scales(o); return SIZES.filter((v, i) => i !== SPOT && Math.round(v / s[group(i)]) === 0).length; };

const W = 640, H = 416, U = 11.4, GAP = 11.4, WIDE = 108;
const gx = (g: number) => (g - 1.5) * WIDE, X = (i: number) => gx(group(i)) + ((i % PER) - 3.5) * GAP;
const BENCH = box(-234, -34, 468, 92, 8);
const Z0 = 24, HIGH = Z0 + TALL * U + 9, zOf = (v: number) => Z0 + v * U;
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-212, -10, HIGH + 4], [212, -10, HIGH + 4]], W, H - 26, { pad: 9, headroom: 4, azimuth: 66 });
const K = kit(P);
const POST = 49, LAD = -9; // half the width of a ladder, and how far back it stands

const DECK = box(-220, -16, 440, 24, 3);
const CRADLE = { y: 38, z: 14, x: -40 };
const BACK = (() => {
  const out = [K.bench(BENCH, { ruler: true }), K.slab(k.insetPlan(DECK, -2.5), 0, 4), K.slab(DECK, 4, Z0 - 4, { tone: "hi", bevel: 0.8 })];
  out.push(...k.corners(DECK, 5).map(([x, y]) => K.screw(x, y, Z0, 1.2)));
  for (let i = 0; i < COUNT; i++) out.push(`<path class="iso-hole" d="${k.ring(X(i), 0, 4.3, Z0, P, 18)}Z"/>`);
  // a number plate for the scale of each group
  for (let g = 0; g < 4; g++) out.push(L(K.pane("left", 8, gx(g) - 27, gx(g) + 27, 5.4, 22.6), { tone: "mid" }), D([-33, 33].map((x) => K.at([gx(g) + x, 8, 14])), { size: 0.7 }));
  return out.join("");
})();
const POSTS = [0, 1, 2, 3].map((g) => [-POST, POST].map((x) => K.post(gx(g) + x, LAD, 3.6, Z0, 2.4) + K.post(gx(g) + x, LAD, 2, Z0 + 2.4, HIGH - Z0 - 2.4, { crease: "none" }) + K.post(gx(g) + x, LAD, 3, HIGH, 2.6)).join(""));
/** Eight slots, 0 to 7, as rungs. `join` is how much of the bridges to the next ladder is still there. */
function ladder(g: number, s: number, join: number) {
  const out: string[] = [], x = gx(g);
  for (let q = 0; q < 8; q++) {
    const z = zOf(q * s), h = q === 7 ? 2.4 : 1.1, tone = q === 7 ? "lo" as const : "mid" as const;
    if (g < 3 && join > 0.02) { const all = WIDE - 2 * POST, w = all * join; out.push(K.slab(box(x + POST + (all - w) / 2, LAD - 1, w, 2, 0), z - h, h, { tone, bevel: 0, crease: "none" })); }
    out.push(K.slab(box(x - POST, LAD + 1.2, 2 * POST, 2, 0), z - h, h, { tone, bevel: 0 }));
  }
  return out.join("");
}
const part = (x: number, z0: number, z1: number, hue: Hue, y = 0) => z1 - z0 < 0.15 ? "" : S(k.cylinder(x, y, 3.5, z0, z1 - z0, P, 18), { tone: "hi", hue, crease: "none" });
/** A rod: clay up to where the true size and the read-back size agree, ochre for the part that is wrong, and a ring at the slot. */
function rod(i: number, v: number, s: number, soft: number) {
  const n = v / s, k0 = Math.floor(n), r = n - k0, q = k0 + (soft > 0.01 ? stage(r, 0.5 - 0.12 * soft, 0.5 + 0.12 * soft) : r >= 0.5 ? 1 : 0), back = q * s, x = X(i);
  return part(x, Z0, zOf(Math.min(v, back)), "clay") + (back < v ? K.post(x, 0, 4.6, zOf(back), 1, { tone: "hi" }) : "") + part(x, zOf(Math.min(v, back)), zOf(Math.max(v, back)), "ochre") + (back >= v ? K.post(x, 0, 4.6, zOf(back) - 0.5, 1, { tone: "hi" }) : "");
}
/** The long rod: it lies in a cradle, swings up, and slides back into the empty hole. */
function longRod(p: number) {
  const swing = stage(p, 0.15, 0.7), a = (Math.PI / 2) * swing, y = CRADLE.y * (1 - stage(p, 0.68, 1)), foot0: Point3 = [CRADLE.x + (X(SPOT) - CRADLE.x) * stage(p, 0, 0.6), y, CRADLE.z + (Z0 - CRADLE.z) * stage(p, 0, 0.4)];
  if (p >= 1) return part(X(SPOT), Z0, zOf(TALL), "clay");
  const F = G.frameOf(foot0, [Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [Math.sin(a), 0, -Math.cos(a)]);
  return S(G.disc(0, TALL * U, 3.5, F, P), { tone: "hi", hue: "clay", crease: "none" });
}
const CRADLES = [CRADLE.x + 18, CRADLE.x + TALL * U - 18].map((x) => K.slab(box(x - 5, CRADLE.y - 9, 10, 18, 1.4), 0, 4) + K.slab(box(x - 3, CRADLE.y - 6, 6, 12, 1), 4, 6.4, { tone: "hi" })).join("");
const LIPS = [CRADLE.x + 18, CRADLE.x + TALL * U - 18].map((x) => K.slab(box(x - 3, CRADLE.y + 3.8, 6, 2.4, 0.6), 10.4, 4, { tone: "hi", bevel: 0 })).join("");
const plateText = (g: number, s: number, size: number) => k.faceTextSvg(k.sideMatrix([gx(g), 8], 7.6, P, "left"), num(s, 2), { size, tone: "hi", anchor: "middle" });

export function OneTallWeight() {
  const [now, setNow] = useState<State>({ tall: false, cut: false });
  const [was, setWas] = useState<State>(now);
  const [go, setGo] = useState(0);
  const moved = now.tall !== was.tall, t = useClip(go, moved ? 3600 : 2200), busy = t < 1;
  const to = (next: Partial<State>) => { setWas(now); setNow({ ...now, ...next }); setGo(go + 1); };
  // taking the rod in: it swings up, then the ladder stretches while the rod slides home. Taking it out runs the other way.
  const carry = !moved || !busy ? (now.tall ? 1 : 0) : now.tall ? stage(t, 0, 0.62) : 1 - stage(t, 0.32, 1);
  const p = busy ? (moved ? (now.tall ? stage(t, 0.42, 0.95) : stage(t, 0.05, 0.6)) : stage(t, 0.25, 0.95)) : 1;
  const a = scales(was), b = scales(now), s = b.map((v, g) => a[g] + (v - a[g]) * p), soft = 4 * p * (1 - p);
  const join = now.cut === was.cut || !busy ? (now.cut ? 0 : 1) : now.cut ? 1 - stage(t, 0, 0.25) : stage(t, 0.85, 1);
  const err = errorOf(now), calm = errorOf({ tall: false, cut: now.cut }), one = errorOf({ tall: true, cut: false }), dead = zeros(now), e = (v: number) => num(v, 2);
  const front = carry > 0 && carry < 1, own = scales({ tall: true, cut: true });
  const say = busy ? (moved ? (now.tall ? <><b>A weight of 11 goes in.</b> The top slot must reach it, so watch the slots below.</> : <><b>The tall rod comes out.</b> The slots can move close together again.</>) : now.cut ? <><b>The ladder is cut into four.</b> Each piece now fits its own tallest rod.</> : <><b>The four ladders are joined again.</b> One scale has to fit all of them.</>)
    : now.tall ? (now.cut
      ? <><b>Only one group still suffers.</b> The slots by the tall rod stay {e(own[group(SPOT)])} apart, while the other three groups have fine slots again. The average error of the 31 small rods fell from {e(one)} to <b>{e(err)}</b>. The price is four scales to store, not one.</>
      : <><b>One tall rod made the slots coarse for everybody.</b> The scale is 11 ÷ 7 = {e(s[0])}. Now {dead} of the 31 small rods land on slot 0, and their average error went from {e(calm)} to <b>{e(err)}</b>.</>)
    : now.cut ? <><b>Four groups, four scales, no tall rod.</b> Each ladder fits its own tallest rod. The average error is <b>{e(err)}</b>. With one ladder it is {e(errorOf({ tall: false, cut: false }))}.</>
    : <><b>31 made-up weights share one ladder of slots.</b> The top slot, number 7, sits at the tallest rod. Every rod is stored as its nearest slot, and ochre shows the part that is wrong: <b>{e(err)}</b> on average. Only sizes are drawn, without minus signs.</>;
  return (
    <Plate title="One tall weight spoils the slots"
      controls={<><Btn main={!now.tall} disabled={busy} onClick={() => to({ tall: !now.tall })}>{now.tall ? "Take the tall rod out" : "Put in a weight of 11"}</Btn><Btn main={now.tall && !now.cut} disabled={busy} onClick={() => to({ cut: !now.cut })}>{now.cut ? "Join the groups" : "Split into 4 groups"}</Btn></>}
      say={say}>
      <Scene w={W} h={H} label={`${now.tall ? "32 rods, one of them very tall," : "31 short rods"} in front of ${now.cut ? "four separate ladders" : "one wide ladder"} of eight slots. Scales: ${(now.cut ? b : [b[0]]).map(e).join(", ")}. Average error of the small rods ${e(err)}.`}>
        {(f) => <>
          <Art html={BACK} />
          {[0, 1, 2, 3].map((g) => <g key={g}><Art html={POSTS[g]} /><Art html={ladder(g, s[g], join)} /></g>)}
          <Art html={SIZES.map((v, i) => (i === SPOT ? (carry >= 1 ? longRod(1) : "") : rod(i, v, s[group(i)], busy ? soft : 0))).join("")} />
          <Art html={(join < 0.98 ? [0, 1, 2, 3] : [0]).map((g) => plateText(g, s[g], +Math.min(20, 13 * f).toFixed(1))).join("")} />
          <Art html={CRADLES} />{carry <= 0 && <Art html={longRod(0)} />}<Art html={LIPS} />
          {front && <Art html={longRod(carry)} />}
          <Name at={[4, H - 8]} f={f} a="start">{now.cut ? "Four scales" : "One scale for all"}</Name>
          {now.tall && !busy && <Name at={K.at([X(SPOT), 0, zOf(TALL)])} f={f} dy={-14} c="var(--clay)">11</Name>}
          {!busy && <Name at={[W - 4, H - 8]} f={f} a="end" c="var(--ochre)">Average error {e(err)}</Name>}
        </>}
      </Scene>
    </Plate>
  );
}
