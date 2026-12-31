"use client";
/** Two chests drawn to one scale: what training keeps for every weight, and what inference keeps. A drawer's height is its bytes. */
import { useState } from "react";
import { Btn, Plate, useEase } from "@/components/kit";
import { Art, Name, Scene } from "@/components/iso/scene";
import { box, D, k, kit, L } from "@/components/iso/parts";

const KEEP = [
  { name: "Weight", bytes: 2, hue: "clay", say: "The number itself: the one the model multiplies with. It is the only drawer that is still needed after training." },
  { name: "Gradient", bytes: 2, hue: "ochre", say: "Which way this weight should move, and how strongly. It is worked out again at every step." },
  { name: "Exact copy", bytes: 4, hue: "ochre", say: "The same weight, stored more precisely. A tiny nudge would vanish if it were added to the rougher 2-byte number." },
  { name: "Average", bytes: 4, hue: "ochre", say: "The average of the recent gradients, so that one odd example cannot throw the weight off course." },
  { name: "Average of squares", bytes: 4, hue: "ochre", say: "How large the recent gradients have been. Adam uses it to choose a good step size for this one weight." },
] as const;
const W = 640, H = 420, BYTE = 6.6, Z0 = 8, GAP = 0.9;
const BENCH = box(-140, -52, 268, 130, 8);
const A = box(-114, -42, 92, 72, 3), B = box(20, -42, 92, 72, 3);
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [A.x, A.y, 122], [A.x + A.w, A.y, 122]], W, H, { pad: 12, azimuth: 57 });
const K = kit(P);
const total = KEEP.reduce((a, d) => a + d.bytes, 0);
/** Bottom of each drawer. The weight is on top. */
const zOf = (i: number) => Z0 + 3 + KEEP.slice(i + 1).reduce((a, d) => a + d.bytes, 0) * BYTE;

function chest(at: typeof A, bytes: number) {
  const h = 3 + bytes * BYTE + 2, out: string[] = [];
  for (const [x, y] of K.depth(k.corners(at, 9))) out.push(K.post(x, y, 5, 0, 2, { tone: "lo" }), K.post(x, y, 3.8, 2, Z0 - 2));
  out.push(K.slab(at, Z0, h, { tone: "hi" }));
  // one tick per byte up the corner of the side wall
  const wall = at.x + at.w, y = at.y + at.d - 3;
  const tick = (i: number) => k.segment([wall, y, Z0 + 3 + i * BYTE], [wall, y - (i % 4 ? 5 : 10), Z0 + 3 + i * BYTE], P);
  out.push(L(k.segment([wall, y, Z0 + 3], [wall, y, Z0 + 3 + bytes * BYTE], P), { tone: "mid" }), L(Array.from({ length: bytes + 1 }, (_, i) => tick(i)).join(""), { tone: "mid" }));
  const top = box(at.x - 3, at.y - 3, at.w + 6, at.d + 6, 4), zt = Z0 + h;
  const lid = K.slab(top, zt, 4, { tone: "hi", bevel: 0.8 }) + L(k.planOutline(k.insetPlan(top, 5), zt + 4, P), { tone: "faint" }) + k.corners(top, 9).map(([x, q]) => K.screw(x, q, zt + 4, 1.5)).join("");
  return { body: out.join(""), lid, zt: zt + 4 };
}
const BIG = chest(A, total), SMALL = chest(B, 2);
const BENCH_ART = K.bench(BENCH, { ruler: true });

function drawer(at: typeof A, i: number, z: number, pull: number, lit: boolean) {
  const { bytes, hue } = KEEP[i], h = bytes * BYTE - GAP, face = at.y + at.d, x = at.x + 4, w = at.w - 8, out: string[] = [], p = 40 * pull;
  if (p > 0.5) {
    out.push(`<path class="iso-hole" d="${K.pane("left", face, x, x + w, z, z + h)}"/>`);
    out.push(K.slab(box(x + 1, face, w - 2, p, 0.1), z, 1.2, { bevel: 0 }), K.slab(box(x + 1, face, 1.6, p, 0.1), z + 1.2, h - 3, { bevel: 0 }));
    // the bytes: one block each, all of the same volume
    const s = (w - 10) / bytes, d = Math.min(p - 2, 24);
    if (d > 3) for (let b = 0; b < bytes; b++) out.push(K.slab(box(x + 5 + b * s + 1, face + p - d - 1, s - 2, d, 1.2), z + 1.2, h - 3, { tone: "hi", hue, bevel: 0 }));
    out.push(K.slab(box(x + w - 2.6, face, 1.6, p, 0.1), z + 1.2, h - 3, { bevel: 0 }));
  }
  const y = face + p, m = x + w / 2, zm = z + h / 2;
  out.push(K.slab(box(x, y, w, 3, 0.8), z, h, { tone: lit ? "hi" : "mid" }));
  out.push(L(K.pane("left", y + 3, x + 7, x + 29, zm - 3, zm + 3), { tone: "mid" }), D([[x + 9, y + 3, zm], [x + 27, y + 3, zm]].map((q) => K.at(q as [number, number, number])), { size: 0.5 }));
  out.push(K.slab(box(m + 7, y + 3, 3, 3, 0.4), zm - 1.4, 2.8, { bevel: 0, crease: "none" }), K.slab(box(m + 25, y + 3, 3, 3, 0.4), zm - 1.4, 2.8, { bevel: 0, crease: "none" }), K.slab(box(m + 5, y + 6, 25, 2.6, 1.2), zm - 1.4, 2.8, { tone: "hi", bevel: 0 }));
  return out.join("");
}

export function WeightDrawers() {
  const [pick, setPick] = useState(0);
  const pulls = useEase(KEEP.map((_, i) => (i === pick ? 1 : 0)), 480);
  const d = KEEP[pick];
  return (
    <Plate title="Sixteen bytes to teach a weight, two to use it"
      controls={KEEP.map((q, i) => <Btn key={q.name} on={i === pick} onClick={() => setPick(i)}>{q.name}</Btn>)}
      say={<><b>{d.name}, {d.bytes} bytes.</b> {d.say}</>}>
      <Scene w={W} h={H} label={`A tall chest of five drawers holds the 16 bytes training keeps for one weight. A low chest with one drawer holds the 2 bytes inference keeps. The ${d.name.toLowerCase()} drawer is open.`}>
        {(f) => <>
          <Art html={BENCH_ART} /><Art html={BIG.body} />
          {[4, 3, 2, 1, 0].map((i) => <g key={i} onClick={() => setPick(i)} style={{ cursor: "pointer" }}><Art html={drawer(A, i, zOf(i), pulls[i], i === pick)} /></g>)}
          <Art html={BIG.lid} />
          <Art html={SMALL.body} />
          <g onClick={() => setPick(0)} style={{ cursor: "pointer" }}><Art html={drawer(B, 0, Z0 + 3, pulls[0], pick === 0)} /></g>
          <Art html={SMALL.lid} />
          <Name at={K.at([A.x + A.w / 2, A.y + A.d / 2 + 4, BIG.zt])} f={f} dy={-7}>Training</Name>
          <Name at={K.at([A.x + A.w / 2, A.y + A.d / 2 + 4, BIG.zt])} f={f} dy={9} size={12}>16 bytes</Name>
          <Name at={K.at([B.x + B.w / 2, B.y + B.d / 2 + 4, SMALL.zt])} f={f} dy={-7}>Inference</Name>
          <Name at={K.at([B.x + B.w / 2, B.y + B.d / 2 + 4, SMALL.zt])} f={f} dy={9} size={12}>2 bytes</Name>
        </>}
      </Scene>
    </Plate>
  );
}
