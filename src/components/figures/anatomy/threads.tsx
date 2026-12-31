"use client";
/** Attention as a cord rig: the chosen word sends a cord to itself and to every earlier word, and each cord lifts a bar as high as its weight. */
import { useState } from "react";
import { Btn, Plate } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S } from "@/components/iso/parts";
import type { Flat } from "@/components/iso/iso-kit";

/* Made up for illustration, as in the chapter. Every row adds up to 1. */
const TOK = ["The", "cat", "sat", "because", "it", "was", "tired"];
const ATT: number[][] = [
  [1],
  [0.3, 0.7],
  [0.1, 0.6, 0.3],
  [0.05, 0.2, 0.45, 0.3],
  [0.05, 0.7, 0.1, 0.05, 0.1],
  [0.05, 0.3, 0.1, 0.1, 0.35, 0.1],
  [0.02, 0.5, 0.08, 0.1, 0.15, 0.1, 0.05],
];
const pct = (a: number) => Math.round(a * 100);

const W = 640, H = 416;
const WIDTH = [43, 36, 36, 66, 34, 38, 44], GAP = 4, SPAN = WIDTH.reduce((a, w) => a + w + GAP, -GAP);
const LEFT = WIDTH.map((_, i) => -SPAN / 2 + WIDTH.slice(0, i).reduce((a, w) => a + w + GAP, 0)), MID = LEFT.map((x, i) => x + WIDTH[i] / 2);
const END = SPAN / 2, BENCH = box(-END - 26, -46, SPAN + 52, 88, 8), CASE = box(-END - 4, -28, SPAN + 8, 44, 2.5);
const BASE = 38, FULL = 44, Y = -13, WHEEL = 5, WZ = BASE + FULL + 9, HUB = 124, RAIL = 134; // a bar at 100% is FULL tall
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-END - 14, -20, RAIL + 14]], W, H, { pad: 12, headroom: 16, azimuth: 63 });
const K = kit(P);
const facing = (x: number, z: number) => G.frameOf([x, 0, z], [0, 1, 0], [1, 0, 0], [0, 0, -1]);

const stand = (x: number) => K.slab(box(x - 8, Y - 13, 16, 26, 2), 0, 5) + K.screw(x, Y - 9, 5, 1.3) + K.screw(x, Y + 9, 5, 1.3) + K.post(x, Y, 4.6, 5, 4) + K.post(x, Y, 3, 9, RAIL - 12, { crease: "none" })
  + L([40, 70, 100].map((z) => k.sideArc(x, Y, 3, z, P, 12)).join(""), { tone: "faint" }) + K.slab(box(x - 7, Y - 6, 14, 12, 2), RAIL - 3, 12, { tone: "hi" }) + K.screw(x, Y, RAIL + 9, 1.8);
const BACK = K.bench(BENCH, { ruler: true }) + stand(-END - 14);
const TRACK = K.slab(box(-END - 7, Y - 2.5, SPAN + 14, 5, 0.8), RAIL, 5, { tone: "mid", bevel: 0.4 });
const RIGHT = stand(END + 14);
const BODY = (() => {
  const out = [K.slab(k.insetPlan(CASE, -2.5), 0, 3), K.slab(CASE, 3, BASE - 3, { tone: "hi", bevel: 0.8 })];
  for (const [x, y] of k.corners(CASE, 5)) out.push(K.screw(x, y, BASE, 1.2));
  for (const x of MID) out.push(`<path class="iso-hole" d="${k.planOutline(box(x - WHEEL - 5.4, Y + 1.6, 10.8, 9.8, 0.6), BASE, P, 2)}"/>`);
  out.push(L([10, 16, 22, 28].map((z) => K.pane("right", END + 4, -18, 6, z, z + 2)).join(""), { tone: "lo" }));
  return out.join("");
})();
/** Behind each bar: a mast with a mark for every 10%, and the wheel its cord runs over. */
const MAST = MID.map((x) => {
  const cx = x - WHEEL, out = [K.slab(box(cx - 6.4, Y - 5, 16.4, 3, 0.4), BASE, FULL, { tone: "hi", bevel: 0 }), K.slab(box(x - 2, Y - 5, 4, 3, 0.4), BASE + FULL, 13, { bevel: 0 })];
  for (let i = 1; i < 10; i++) out.push(L(k.segment([x + 5, Y - 2, BASE + i * FULL / 10], [x + (i === 5 ? 0.6 : 2.4), Y - 2, BASE + i * FULL / 10], P), { tone: i === 5 ? "hi" : "mid" }));
  out.push(S(G.disc(Y - 2, Y + 5, WHEEL, facing(x, WZ), P), { tone: "mid" }));
  return out.join("");
});
const CAP = MID.map((x) => S(G.disc(Y + 6, Y + 8, 2.6, facing(x, WZ), P), { tone: "hi" }));
const bar = (i: number, a: number) => (a < 0.004 ? "" : K.slab(box(MID[i] - WHEEL - 4.4, Y + 2.6, 8.8, 7.8, 0.5), BASE, +(a * FULL).toFixed(2), { tone: "hi", hue: "ochre", bevel: 0 }));

/** The plates on the front: the word above, its share of the look below. */
const pane = (i: number, z0: number, z1: number) => K.pane("left", CASE.y + CASE.d, LEFT[i] + 1, LEFT[i] + WIDTH[i] - 1, z0, z1);
const plate = (i: number, kind: "chosen" | "seen" | "dark") => {
  const fill = kind === "chosen" ? "color-mix(in srgb,var(--ink-blue) 34%,var(--card))" : kind === "seen" ? "var(--card)" : "color-mix(in srgb,#000 24%,var(--card))";
  return `<path d="${pane(i, 21, 36)}" class="iso-line" data-tone="${kind === "chosen" ? "hi" : "mid"}" style="fill:${fill}"/><path d="${pane(i, 5, 19)}" class="iso-line" data-tone="mid" style="fill:${kind === "dark" ? fill : "var(--card)"}"/>`
    + k.faceTextSvg(k.sideMatrix([MID[i], CASE.y + CASE.d], 24.6, P, "left"), TOK[i], { size: 14, tone: "hi", anchor: "middle" });
};
const PLATES = TOK.map((_, i) => ({ chosen: plate(i, "chosen"), seen: plate(i, "seen"), dark: plate(i, "dark") }));

/** The looker, built at x = 0: a trolley on the rail, a spool of cord, and a shade that hides the words ahead. */
const TROLLEY = (() => {
  const out = [S(G.disc(Y - 1, Y + 6, 7, facing(0, HUB), P), { tone: "mid" }), K.slab(box(-11, Y - 9, 22, 20, 2), HUB + 5, 18, { tone: "hi", bevel: 0.8 })];
  for (const x of [-7, 7]) for (const y of [Y - 5, Y + 7]) out.push(K.screw(x, y, HUB + 23, 1));
  out.push(L([HUB + 10, HUB + 14, HUB + 18].map((z) => K.pane("left", Y + 11, -7, 7, z, z + 1.6)).join(""), { tone: "lo" }));
  return out.join("");
})();
const SPOOL = S(G.disc(Y + 6, Y + 9, 8, facing(0, HUB), P, { bevel: 0.5 }), { tone: "hi", hue: "blue" }) + S(G.disc(Y + 9, Y + 11, 2.6, facing(0, HUB), P), { tone: "mid" });
const SHADE = K.slab(box(11, Y - 13, 2, 28, 0.6), HUB - 18, 36, { tone: "hi", bevel: 0 }) + D([[Y - 9, 15], [Y + 11, 15], [Y - 9, -15], [Y + 11, -15]].map(([y, z]) => K.at([13, y, HUB + z])), { size: 0.6 });

/** A cord from the spool to wheel `i`, over it, and down to its bar. `out` is how much of it is paid out. */
function cord(i: number, x: number, a: number, lift: number, out: number) {
  if (out < 0.01) return "";
  const c: Flat = [MID[i], WZ], dx = x - c[0], dz = HUB - c[1], from = Math.atan2(dz, dx) + Math.acos(WHEEL / Math.hypot(dx, dz)), pts: Flat[] = [[x, HUB]];
  const lastA = Math.max(from, Math.PI);
  for (let s = 0; s <= 8; s++) { const q = from + ((lastA - from) * s) / 8; pts.push([c[0] + WHEEL * Math.cos(q), c[1] + WHEEL * Math.sin(q)]); }
  pts.push([c[0] - WHEEL, BASE + lift * FULL]);
  const all = pts.slice(1).reduce((s, p, j) => s + Math.hypot(p[0] - pts[j][0], p[1] - pts[j][1]), 0), cut: Flat[] = [pts[0]];
  for (let j = 1, left = all * out; j < pts.length && left > 0; j++) { const d = Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]), q = d ? Math.min(1, left / d) : 1; cut.push([pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * q, pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * q]); left -= d; }
  const d = k.pathOf(cut.map(([px, z]) => K.at([px, Y + 5.6, z]))), w = +(1.4 + a * 11).toFixed(2), style = "fill:none;stroke-linejoin:round;stroke-linecap:butt";
  return `<path d="${d}" style="${style};stroke:color-mix(in srgb,var(--ochre) 55%,var(--ink));stroke-width:${w + 1.7}"/><path d="${d}" style="${style};stroke:color-mix(in srgb,var(--ochre) 78%,var(--card))" stroke-width="${w}"/>`;
}

export function LookBack() {
  const [q, setQ] = useState(4);
  const [was, setWas] = useState(4);
  const [go, setGo] = useState(0);
  const t = useClip(go, 2600), busy = t < 1;
  const pick = (i: number) => { if (busy || i === q) return; setWas(q); setQ(i); setGo(go + 1); };
  // the bars sink and the cords wind in, the trolley travels, new cords run out, the new bars rise
  const sink = 1 - stage(t, 0, 0.16), reel = 1 - stage(t, 0.14, 0.32), x = +(MID[was] + (MID[q] - MID[was]) * stage(t, 0.32, 0.56)).toFixed(2), run = stage(t, 0.56, 0.78), rise = stage(t, 0.78, 1);
  const early = busy && t < 0.32, row = early ? ATT[was] : ATT[q], lift = early ? sink : rise, out = early ? reel : run, here = t < 0.5 ? was : q;
  const best = ATT[q].indexOf(Math.max(...ATT[q])), share = pct(ATT[q][best]), sum = ATT[q].map((a) => pct(a)).join(" + ");
  return (
    <Plate title="Each word looks back, harder at some"
      controls={TOK.map((w, i) => <Btn key={w} on={i === q} onClick={() => pick(i)} label={`Look back from ${w}`}>{w}</Btn>)}
      say={busy
        ? <><b>“{TOK[q]}” looks back.</b> A cord runs to {q ? "every earlier word and to itself" : "itself, because no word comes before it"}. Watch how high each bar goes.</>
        : q === 0 ? <><b>“The” can only look at itself: 100%.</b> It is the first word, and a word cannot look ahead, so the later ones stay dark. (Made-up numbers. A real model learns them.)</>
        : <><b>“{TOK[q]}” looks hardest at {best === q ? "itself" : `“${TOK[best]}”`}: {share}%.</b> The shares add up: {sum} = 100%. {q < 6 && "A word cannot look ahead, so the later ones stay dark. "}(Made-up numbers. A real model learns them.)</>}>
      <Scene w={W} h={H} label={busy ? `The rig moves to the word ${TOK[q]}.` : `Seven words in a row under a rail. Cords run from the word ${TOK[q]} to itself and each earlier word. ${ATT[q].map((a, i) => `${TOK[i]} ${pct(a)}%`).join(", ")}.${q < 6 ? " The words after it stay dark." : ""}`}>
        {(f) => <>
          <Art html={BACK} /><Art html={BODY} />
          {TOK.map((_, i) => <g key={i} onClick={() => pick(i)} style={{ cursor: "pointer" }}>
            <Art html={PLATES[i][i === here ? "chosen" : i < here ? "seen" : "dark"]} />
            {i <= here && <text transform={k.sideMatrix([MID[i], CASE.y + CASE.d], 7.4, P, "left")} fontSize={14} fontWeight={700} textAnchor="middle" fill="var(--ink)">{lift > 0.02 && i < row.length ? `${Math.round(pct(row[i]) * lift)}%` : ""}</text>}
          </g>)}
          <Art html={TRACK} />
          {MAST.map((m, i) => <Art key={i} html={m} />)}
          <Art html={TROLLEY} transform={k.translateAlong(P, [x, 0, 0])} />
          {row.map((a, i) => <g key={i}><Art html={bar(i, a * lift)} /><Art html={cord(i, x, a, a * lift, out)} /></g>)}
          {CAP.map((c, i) => <Art key={i} html={c} />)}
          <Art html={SPOOL} transform={k.translateAlong(P, [x, 0, 0])} /><Art html={SHADE} transform={k.translateAlong(P, [x, 0, 0])} />
          <Art html={RIGHT} />
          {!busy && <Name at={[q === 0 ? 14 : q === 6 ? 630 : K.at([MID[q], Y, HUB + 23])[0] - (q < 4 ? 22 : 0), K.at([MID[q], Y, HUB + 23])[1] - 5]} f={f} a={q < 4 ? "start" : q === 6 ? "end" : "middle"} dy={-9} c="var(--ink-blue)">“{TOK[q]}” looks {q ? "back" : "at itself"}</Name>}
          <Name at={[14, K.at([-END + 40, 42, -16])[1]]} f={f} dy={29} a="start">Share of the look</Name>
        </>}
      </Scene>
    </Plate>
  );
}
