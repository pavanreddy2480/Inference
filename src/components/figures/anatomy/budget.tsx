"use client";
/** A fixed budget of bits with a sliding divider: exponent bits push a telescopic arm out, mantissa bits cut a ruler finer. */
import { useState } from "react";
import { Btn, Plate, Range, useEase } from "@/components/kit";
import { Art, Name, Scene } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S } from "@/components/iso/parts";

/* Reach and detail come from the split alone. E4M3 has its own rule: only one pattern is kept back, so its largest is 448. */
const own = (all: number, e: number) => all === 8 && e === 4;
const largest = (all: number, e: number) => { const m = all - 1 - e; return own(all, e) ? (2 - 2 ** (1 - m)) * 2 ** 8 : (2 - 2 ** -m) * 2 ** (2 ** (e - 1) - 1); };
const smallest = (e: number) => 2 ** (2 - 2 ** (e - 1));
const digits = (m: number) => (m + 1) * Math.log10(2);
const NAMED: Record<string, string> = { "16-5": "FP16", "16-8": "BF16", "8-4": "FP8 E4M3", "8-5": "FP8 E5M2" };
/** A number to read: plain when it is short, otherwise a power of ten. */
const parts = (v: number): [string, number | null] => { if (v > 0.001 && v < 1e6) return [v < 1 ? v.toFixed(4) : (v < 1000 ? +v.toFixed(1) : Math.round(v)).toLocaleString("en-US"), null]; const p = Math.floor(Math.log10(v)); return [`${(v / 10 ** p).toFixed(1)} × 10`, p]; };
const minus = (p: number) => String(p).replace("-", "−");
const said = (v: number) => { const [a, p] = parts(v); return `${a}${p === null ? "" : ` to the power ${p}`}`; };
const Num = ({ v }: { v: number }) => { const [a, p] = parts(v); return <span className="whitespace-nowrap">{a}{p !== null && <sup>{minus(p)}</sup>}</span>; };
const mark = (v: number, f: number) => { const [a, p] = parts(v); return <>{a}{p !== null && <tspan dy={(-5 * f).toFixed(1)} fontSize={(10.5 * f).toFixed(1)}>{minus(p)}</tspan>}</>; };

const W = 640, H = 392;
const BENCH = box(-184, -60, 368, 134, 8);
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-176, -54, 76]], W, H, { pad: 10, headroom: 22, azimuth: 62 });
const K = kit(P);

/* The arm: 4 units for every ten times bigger, so one full section (40 units) is ten zeros. */
const TEN = 4, HUB = 12, BOARD = -46, ARM = { y: -33, z: 27 };
const AXIS = G.frameOf([0, ARM.y, ARM.z], [1, 0, 0], [0, 1, 0], [0, 0, 1]), RADII = [7.4, 6, 4.6, 3.2];
/* The tray of bits, the ruler from 1 to 2, and the lens over its first 1/32. */
const CELL = 15, TX = -170, TY = -8, GAP = 9, RULE = { x: -168, w: 256, y: 34, d: 24 }, LENS = { x: 152, y: 40, z: 38, r: 29 }, VIEW = 32;
const GLASS = G.frameOf([LENS.x, LENS.y, LENS.z], [0, 1, 0], [1, 0, 0], [0, 0, -1]);

const BACK = (() => {
  const out = [K.bench(BENCH)];
  // the scale board on its feet, one mark for every ten times
  for (const x of [-150, 0, 150]) out.push(K.slab(box(x - 9, -57, 18, 34, 2), 0, 4), K.screw(x, -27, 4, 1.4));
  const b = box(-174, BOARD - 5, 348, 5, 1);
  out.push(K.slab(b, 4, 68, { tone: "hi", bevel: 0.5 }), L(K.pane("left", BOARD, -171, 171, 7, 69), { tone: "faint" }));
  const line = (x: number, z0: number) => k.segment([x, BOARD, z0], [x, BOARD, 46], P);
  let minor = "", major = "";
  for (let q = 0; q <= 39; q++) for (const s of [-1, 1]) if (q % 10) minor += line(s * (HUB + q * TEN), 42); else major += line(s * (HUB + q * TEN), 37);
  out.push(L(minor), L(major, { tone: "hi" }), L(k.segment([-171, BOARD, 46], [171, BOARD, 46], P), { tone: "mid" }));
  for (const q of [-30, -20, -10, 0, 10, 20, 30]) out.push(`<text transform="${k.sideMatrix([q ? Math.sign(q) * HUB + q * TEN : 0, BOARD], 51, P, "left")}" text-anchor="middle" font-size="14.5" font-weight="650" fill="var(--ink)">${q ? `10<tspan dy="-5" font-size="10.5">${minus(q)}</tspan>` : "1"}</text>`);
  // the bit tray, with a rail on each side for the divider
  const t = box(TX - 5, TY - 3, 16 * CELL + 2 * GAP + 8, CELL + 6, 2);
  out.push(K.slab(box(t.x, t.y - 7, t.w, 4, 1), 0, 4), K.slab(t, 0, 5, { tone: "hi" }));
  out.push(`<path class="iso-hole" d="${k.planOutline(box(TX - 2, TY - 0.6, 16 * CELL + 2 * GAP + 2, CELL + 0.2, 1), 5, P)}"/>`);
  out.push(K.slab(box(t.x, t.y + t.d + 3, t.w, 4, 1), 0, 4));
  // the ruler's bed, and the foot of the lens
  out.push(K.slab(box(RULE.x - 6, RULE.y - 4, RULE.w + 12, RULE.d + 8, 2), 0, 3), K.slab(box(RULE.x, RULE.y, RULE.w, RULE.d, 0.6), 3, 3, { tone: "hi", bevel: 0 }));
  out.push(...k.corners(box(RULE.x - 6, RULE.y - 4, RULE.w + 12, RULE.d + 8, 2), 3).map(([x, y]) => K.screw(x, y, 3, 0.9)));
  return out.join("");
})();
const LENS_BACK = (() => {
  const { x, y, z, r } = LENS, foot = box(x - 20, y - 12, 40, 30, 4);
  return K.slab(foot, 0, 6, { tone: "hi" }) + k.corners(foot, 5).map(([a, b]) => K.screw(a, b, 6, 1.3)).join("") + K.slab(box(x - 5, y - 3, 10, 9, 1.4), 6, z - r - 5, { crease: "lo" })
    + S(G.disc(-2, 4, r, GLASS, P, { bevel: 0.8 }), { tone: "hi", crease: "lo" }) + L(G.circleOf(GLASS, 4, r - 3.4, P), { tone: "mid" })
    + K.slab(box(x - 3.4, y - 1, 6.8, 5, 1), z + r - 0.6, 5) + K.post(x, y + 1.5, 4, z + r + 4.4, 3);
})();
/** What the lens shows: the first 1/32 of the ruler, with one line for every number that can be stored there. */
const lensMarks = (m: number) => {
  const { x, y, z, r } = LENS, R = r - 3.4, step = 2 ** -m * VIEW, w = 2 * (R - 5), out: string[] = [];
  const line = (q: number, tone: "hi" | "mid") => { const a = -R + 5 + q * w, h = Math.min(tone === "hi" ? 17 : 11, Math.sqrt(R * R - a * a)); return L(k.segment([x + a, y + 4, z - h], [x + a, y + 4, z + h], P), { tone, free: true }); };
  for (let q = 0; q <= 1.0001; q += step) out.push(line(q, q === 0 ? "hi" : "mid"));
  return `<path d="${k.pathOf([K.at([x - R + 5, y + 4, z]), K.at([x + R - 0.2, y + 4, z])])}" class="iso-line" data-tone="faint"/>` + out.join("");
};
/** Each mantissa bit cuts every gap in half, like the ever shorter marks on an inch ruler. */
const ruler = (m: number) => {
  const levels: string[] = [];
  for (let q = 1; q <= m; q++) { let d = ""; const n = 2 ** q, len = Math.max(5, 17 - 2 * q); for (let i = 1; i < n; i += 2) d += k.lineOnTop([RULE.x + (i / n) * RULE.w, RULE.y + 0.2], [RULE.x + (i / n) * RULE.w, RULE.y + len], 6, P); levels.push(`<g style="stroke-width:${q > 7 ? 0.35 : q > 5 ? 0.5 : 0.85}">${L(d, { tone: q > 4 ? "mid" : "hi" }).replace("<path", `<path style="stroke-width:${q > 7 ? 0.35 : q > 5 ? 0.5 : 0.9}"`)}</g>`); }
  return levels.join("");
};
const RULERS: Record<number, string> = Object.fromEntries([2, 3, 7, 8, 9, 10, 11].map((m) => [m, ruler(m)]));
const LENSES: Record<number, string> = Object.fromEntries([2, 3, 7, 8, 9, 10, 11].map((m) => [m, lensMarks(m)]));

const hub = K.slab(box(-HUB, ARM.y - 11, HUB * 2, 24, 2), 4, 35, { tone: "hi", bevel: 0.6 }) + K.screw(-7, ARM.y - 6, 39, 1.2) + K.screw(7, ARM.y - 6, 39, 1.2) + K.knurled(0, ARM.y + 3, 6, 39, 5, 26)
  + L([11, 15, 19].map((z) => K.pane("left", ARM.y + 13, -7, 7, z, z + 2)).join(""), { tone: "lo" });
/** One side of the arm: up to four sections, each sliding out of the thicker one before it, and a flag that touches the board. */
const arm = (side: 1 | -1, tens: number) => {
  const len = tens * TEN, parts: string[] = [];
  RADII.forEach((r, i) => { const a = i * 10 * TEN, b = Math.min(len, a + 10 * TEN); if (b - a < 0.2) return;
    const [s0, s1] = side > 0 ? [HUB + a, HUB + b] : [-HUB - b, -HUB - a], cuff = side > 0 ? [Math.max(s0, s1 - 3), s1] : [s0, Math.min(s1, s0 + 3)];
    const tube = S(G.disc(s0, s1, r, AXIS, P), { tone: "hi" }), ring = S(G.disc(cuff[0], cuff[1], r + 0.9, AXIS, P), { tone: "mid" });
    parts.push(side > 0 ? tube + ring : ring + (s1 - cuff[1] > 0.2 ? S(G.disc(cuff[1], s1, r, AXIS, P), { tone: "hi" }) : "")); });
  const x = side * (HUB + len), flag = K.slab(box(side > 0 ? x : x - 2.4, BOARD, 2.4, 20, 0.4), 16, 20, { tone: "hi", hue: "ochre", bevel: 0 });
  return side > 0 ? parts.join("") + flag : flag + parts.reverse().join("");
};
const block = (hue: "clay" | "blue" | "sage") => K.slab(box(0.7, 0, CELL - 1.4, CELL - 1, 1.4), 2, 11, { tone: "hi", hue, bevel: 0 }) + D([K.at([CELL / 2, CELL / 2 - 0.5, 13])], { size: 1, tone: "hi" });
const BLOCK = { clay: block("clay"), blue: block("blue"), sage: block("sage") };
/* The divider: a bridge that rides the two rails, with a fin that stands between the exponent and the mantissa. */
const FEET = [TY - 8, TY + CELL + 8].map((y) => K.slab(box(-5, y - 3.4, 10, 6.8, 1), 4, 5) + K.post(0, y, 2, 9, 17, { crease: "none" }));
const BEAM = K.slab(box(-4, TY - 13, 8, CELL + 26, 1.4), 26, 5, { tone: "hi", lit: true }) + K.knurled(0, TY + CELL / 2, 4.6, 31, 5, 20);
const fin = K.slab(box(-1.2, TY - 0.4, 2.4, CELL - 0.2, 0.3), 5.4, 20.6, { tone: "hi", lit: true, bevel: 0 });

/** Height of the board's top edge at a place on the drawing, never past its two ends. */
const ENDS = [-174, 174].map((q) => K.at([q, BOARD, 72])), edge = (x: number) => { const p = Math.max(0, Math.min(1, (x - ENDS[0][0]) / (ENDS[1][0] - ENDS[0][0]))); return ENDS[0][1] + (ENDS[1][1] - ENDS[0][1]) * p; };

const STOPS = [[16, 5], [16, 8], [8, 4], [8, 5]];
export function ReachOrDetail() {
  const [all, setAll] = useState(16);
  const [e, setE] = useState(5);
  const m = all - 1 - e, max = largest(all, e), min = smallest(e), name = NAMED[`${all}-${e}`];
  const [split, hi, lo, count] = useEase([e, Math.log10(max), -Math.log10(min), all], 1100);
  const busy = Math.abs(split - e) + Math.abs(count - all) + Math.abs(hi - Math.log10(max)) > 0.004;
  const pass = split - Math.floor(split), lift = 4 * pass * (1 - pass);
  const divide = TX + (1 + split) * CELL + GAP + GAP / 2; // sign block, a gap, the exponent, the gap the fin stands in
  const x = (i: number) => TX + i * CELL + (i ? GAP : 0) + (i ? Math.max(0, Math.min(1, i - split)) * GAP : 0);
  const cut = Math.round(m), tip = (side: 1 | -1, tens: number) => K.at([side * (HUB + tens * TEN), BOARD, 72])[0];
  const set = (a: number, b: number) => { setAll(a); setE(b); };
  return (
    <Plate title="Every bit of reach costs detail"
      controls={<>
        {STOPS.map(([a, b]) => <Btn key={`${a}-${b}`} on={a === all && b === e} onClick={() => set(a, b)}>{NAMED[`${a}-${b}`]}</Btn>)}
        <Range label="Exponent bits" min={4} max={all === 16 ? 8 : 5} value={e} show={`${e} of ${all}`} onChange={setE} />
      </>}
      say={busy
        ? <>The divider is moving. Watch the arm at the back and the marks on the ruler in front.</>
        : <><b>{name ?? "Not a standard format"}: 1 sign bit, {e} for the exponent, {m} for the mantissa.</b> The arm reaches up to <b><Num v={max} /></b>, and down to <Num v={min} /> at full detail. Each mark on its board means ten times more. The ruler has {(2 ** m).toLocaleString("en-US")} steps between 1 and 2, which is about <b>{digits(m).toFixed(1)} decimal digits</b>. The lens shows the first 1/32 of it. {all === 8 ? (e === 4 ? "Next to E5M2, the arm is shorter and the ruler has twice the steps." : "The arm is almost as long as in FP16, but the ruler has very few steps.") : e === 8 ? "The arm is long and the ruler is coarse." : e === 5 ? "The ruler is fine and the arm is short." : e === 4 ? "The arm is even shorter than in FP16." : "Each bit moved across cuts the steps in half."}</>}>
      <Scene w={W} h={H} label={`${all} bit blocks with a divider: 1 for the sign, ${e} for the exponent, ${m} for the mantissa. A telescopic arm reaches from ${said(min)} to ${said(max)}. A ruler has ${2 ** m} steps between 1 and 2.`}>
        {(f) => { const left = Math.max(134 * f, tip(-1, lo)), right = Math.min(W - 128 * f, tip(1, hi)); return <>
          <Art html={BACK} />
          <Art html={arm(-1, +lo.toFixed(2))} /><Art html={hub} /><Art html={arm(1, +hi.toFixed(2))} />
          <Art html={FEET[0]} transform={k.translateAlong(P, [divide, 0, 0])} />
          {Array.from({ length: 16 }, (_, i) => { const up = Math.max(0, Math.min(1, count - i)); return up < 0.02 ? null
            : <g key={i}>{i > split && i - 1 <= split && <Art html={fin} transform={k.translateAlong(P, [divide, 0, 15 * lift])} />}<Art html={BLOCK[i === 0 ? "clay" : i <= split + 0.5 ? "blue" : "sage"]} transform={k.translateAlong(P, [x(i), TY, 30 * (1 - up)])} opacity={up} /></g>; })}
          <Art html={FEET[1]} transform={k.translateAlong(P, [divide, 0, 0])} /><Art html={BEAM} transform={k.translateAlong(P, [divide, 0, 0])} />
          <Art html={RULERS[cut]} />
          {[1, 2].map((q) => <text key={q} transform={k.topMatrix([q === 1 ? RULE.x + 7 : RULE.x + RULE.w - 7, RULE.y + RULE.d - 2], 6, P)} fontSize={14} fontWeight={700} textAnchor="middle" fill="var(--ink)">{q}</text>)}
          <Art html={LENS_BACK} /><Art html={LENSES[cut]} />
          <Name at={[left, edge(left - 128 * f)]} f={f} dy={-13} a="end">smallest {busy ? "…" : mark(min, f)}</Name>
          <Name at={[right, edge(right)]} f={f} dy={-11} a="start">largest {busy ? "…" : mark(max, f)}</Name>
          <Name at={K.at([-100, 74, -11])} f={f} dy={24}>Detail: {busy ? "…" : `${digits(m).toFixed(1)} digits`}</Name>
        </>; }}
      </Scene>
    </Plate>
  );
}
