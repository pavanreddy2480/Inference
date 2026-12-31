"use client";
/** The reader's digit as 64 pins: each pin stands as high as the ink in its square, and the eight rows unload into one long row. */
import { memo, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Btn, Plate, Samples, useDigit, useEase } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S } from "@/components/iso/parts";
import type { Flat, Point3 } from "@/components/iso/iso-kit";

const W = 640, H = 380, U = 10, TALL = 12, FLOOR = 3, RACK = 3; // one square, a pin at 16 of 16, where the racks sit, how thick they are
const BENCH = box(-134, -58, 296, 142, 8);
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [138, -30, 74]], W, H, { pad: 12, headroom: 6, azimuth: 62, elevation: 46 });
const K = kit(P);
const BED: Flat = [2, -42], SHEET: Flat = [-112, -42], LINE = 68, SLEEVE = 118, REACH = 326;
const START = 28; // a square that is partly inked in the first sample
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/* The camera steps back when the row is laid out, so that all 64 pins fit. */
const ENDS = ([[-REACH - 8, LINE, -16], [-REACH - 8, LINE, 12], [REACH + 8, LINE, -16], [BED[0] + 30, BED[1], 0]] as Point3[]).map(K.at);
const X0 = Math.min(...ENDS.map((p) => p[0])), X1 = Math.max(...ENDS.map((p) => p[0]));
const FAR = (W - 28) / (X1 - X0), MIDDLE: Flat = [(X0 + X1) / 2, (ENDS[0][1] + ENDS[2][1]) / 2 - 44];
const camera = (u: number) => { const s = 1 + (FAR - 1) * u, c: Flat = [W / 2 + (MIDDLE[0] - W / 2) * u, H / 2 + (MIDDLE[1] - H / 2) * u]; return { s, x: W / 2 - c[0] * s, y: H / 2 - c[1] * s }; };

const DIAL_AT = { x: 138, y: -36, z: 42, r: 25, face: 8 };
const DIAL = G.frameOf([DIAL_AT.x, DIAL_AT.y, DIAL_AT.z], [0, 1, 0], [1, 0, 0], [0, 0, -1]);
const turn = (share: number) => -2.2 + 4.4 * share;

const BACK = (() => {
  const out = [K.bench(BENCH)];
  // the sheet: a low tray with a paper on it, held by two clips
  const tray = box(SHEET[0] - 8, SHEET[1] - 8, 96, 96, 4), paper = box(SHEET[0] - 2, SHEET[1] - 2, 84, 84, 1);
  out.push(K.slab(tray, 0, 5), L(k.planOutline(k.insetPlan(tray, 2.5), 5, P), { tone: "faint" }), ...k.corners(tray, 4).map(([x, y]) => K.screw(x, y, 5, 1.3)), K.slab(paper, 5, 1, { tone: "hi", bevel: 0 }));
  out.push(L(range(9).map((i) => k.lineOnTop([SHEET[0] + i * U, SHEET[1]], [SHEET[0] + i * U, SHEET[1] + 80], 6, P) + k.lineOnTop([SHEET[0], SHEET[1] + i * U], [SHEET[0] + 80, SHEET[1] + i * U], 6, P)).join(""), { tone: "faint" }));
  // the bed: a floor with a guide for each rack, and the two far walls of the frame
  out.push(K.slab(box(BED[0] - 9, BED[1] - 9, 98, 98, 4), 0, FLOOR));
  for (const r of range(9)) out.push(L(k.lineOnTop([BED[0], BED[1] + r * U], [BED[0] + 80, BED[1] + r * U], FLOOR, P), { tone: "lo" }));
  out.push(K.slab(box(BED[0] - 9, BED[1] - 9, 98, 8.6, 2), FLOOR, 7, { tone: "hi" }), K.slab(box(BED[0] - 9, BED[1] - 9, 8.6, 98, 2), FLOOR, 7, { tone: "hi" }));
  for (const [x, y] of [[-4.6, -4.6], [84.6, -4.6], [-4.6, 84.6]]) out.push(K.screw(BED[0] + x, BED[1] + y, FLOOR + 7, 1.8));
  // the dial that reads the chosen pin
  const { x, y, z, r, face } = DIAL_AT, foot = box(x - 15, y - 11, 30, 24, 3);
  out.push(K.slab(foot, 0, 7), ...k.corners(foot, 4.6).map(([a, b]) => K.screw(a, b, 7, 1.3)), K.slab(box(x - 5, y - 4, 10, 9, 1.5), 7, z - r - 5, { crease: "lo" }));
  out.push(S(G.disc(-3, face, r, DIAL, P, { bevel: 0.8 }), { tone: "hi", crease: "lo" }), L(G.circleOf(DIAL, face, r - 3.6, P), { tone: "mid" }));
  for (const v of range(17)) { const a = turn(v / 16) - Math.PI / 2; out.push(L(G.spokesOf(DIAL, face, r - (v % 4 ? 6.4 : 8.6), r - 3.6, 1, P, { from: a, to: a }), { tone: v % 4 ? "lo" : "hi", free: true })); }
  for (const [v, dx] of [[0, -9.5], [16, 9.5]]) out.push(k.faceTextSvg(k.sideMatrix([x + dx, y + face], z - 17.5, P, "left"), String(v), { size: 7.5, tone: "hi", anchor: "middle" }));
  out.push(K.post(x, y + 2, 2.6, z + r - 0.6, 3.4), K.post(x, y + 2, 4.2, z + r + 2.6, 3));
  return out.join("");
})();
/** The two near walls. A pin that reads 0 stands level with their top. */
const FRONT = (() => {
  const out = [K.slab(box(BED[0] + 80.4, BED[1] - 0.2, 8.6, 89.2, 2), FLOOR, 7, { tone: "hi" }), K.slab(box(BED[0] - 9, BED[1] + 80.4, 98, 8.6, 2), FLOOR, 7, { tone: "hi" })];
  for (const [x, y] of [[-4.6, 84.6], [84.6, 84.6], [40, 84.6]]) out.push(K.screw(BED[0] + x, BED[1] + y, FLOOR + 7, 1.8));
  for (const y of [10, 66]) out.push(K.slab(box(BED[0] + 89, BED[1] + y, 3, 10, 1), 4, 4), D([K.at([BED[0] + 92, BED[1] + y + 5, 6])], { size: 0.6 }));
  return out.join("");
})();
const NEEDLE = (share: number) => {
  const a = turn(share), { x, y, z, r, face } = DIAL_AT, pt = (q: number): Point3 => [x + q * Math.sin(a), y + face + 0.4, z + q * Math.cos(a)];
  return `<path class="iso-line" data-tone="lit" data-free="both" d="${k.segment(pt(-5), pt(r - 8), P)}" style="stroke-width:2.4"/>` + S(G.disc(face, face + 1.6, 2.4, DIAL, P), { tone: "hi" });
};
/** The rail for the long row. It slides out of its sleeve at both ends, and drops a foot when it is clear of the bench. */
const rail = (u: number) => {
  const end = SLEEVE + (REACH - SLEEVE) * u, out: string[] = [], leg = stage(end, 200, 270) * 16;
  const arm = (a: number, b: number) => (b - a < 1 ? "" : K.slab(box(a, LINE - 4.6, b - a, 9.2, 0.4), 0.6, FLOOR - 0.6, { bevel: 0 }));
  const tip = (x: number) => (leg > 1 ? K.post(x, LINE, 5, -16, 1.6) + K.post(x, LINE, 3, -14.4, leg - 1, { crease: "none" }) : "") + K.slab(box(x - 4, LINE - 7, 8, 14, 1.4), 0, FLOOR + 3, { tone: "hi" }) + K.screw(x, LINE, FLOOR + 3, 1.6);
  out.push(tip(-end - 4), arm(-end, -SLEEVE), K.slab(box(-SLEEVE, LINE - 7.5, 2 * SLEEVE, 15, 1.4), 0, FLOOR, { tone: "mid" }));
  out.push(L([-5, 5].map((y) => k.lineOnTop([-SLEEVE, LINE + y], [SLEEVE, LINE + y], FLOOR, P)).join(""), { tone: "lo" }), arm(SLEEVE, end), tip(end + 4));
  return out.join("");
};

const SHADOW = `<path class="iso-halo" d="${k.haloOf(box(-REACH, LINE - 5, 2 * REACH, 10, 2), -16, 2, P)}"/>`;

/* Pins are the same shape wherever they stand, so each height is drawn once and then moved. */
const shapes = new Map<string, string>();
const pin = (q: number, look: "ink" | "bare" | "pick") => {
  const key = look + q;
  if (!shapes.has(key)) shapes.set(key, K.slab(box(-4.3, -4.3, 8.6, 8.6, 0.8), RACK, 4 + (q / 40) * TALL, { tone: "hi", bevel: 0, hue: look === "ink" ? "blue" : undefined, lit: look === "pick" }));
  return shapes.get(key)!;
};
const RACK_ART = K.slab(box(0.4, 0.5, 79.2, 9, 0.6), 0, RACK, { bevel: 0 });
const SLOTS = range(8).map((c) => k.translateAlong(P, [(c + 0.5) * U, U / 2, 0]));
/** One rack of eight pins. `tops` holds their heights in fortieths, as text, so a rack that has not changed is not redrawn. */
const Rack = memo(function Rack({ tops, pick, row, transform }: { tops: string; pick: number; row: number; transform: string }) {
  return <g transform={transform}><Art html={RACK_ART} />{tops.split(",").map((q, c) => <g key={c} data-pin={row * 8 + c}><Art html={pin(+q, c === pick ? "pick" : +q > 0 ? "ink" : "bare")} transform={SLOTS[c]} /></g>)}</g>;
});
const bedAt = (r: number): Point3 => [BED[0], BED[1] + r * U, FLOOR], lineAt = (r: number): Point3 => [-320 + r * 80, LINE - U / 2, FLOOR];
/** Rack `r` lifts out, travels, and lands on the rail. The racks go one after another, first row first. */
const flight = (r: number, t: number) => {
  const a = 0.2 + r * 0.075, up = stage(t, a, a + 0.07), go = stage(t, a + 0.07, a + 0.2), down = stage(t, a + 0.2, a + 0.27), A = bedAt(r), B = lineAt(r);
  return { at: [A[0] + (B[0] - A[0]) * go, A[1] + (B[1] - A[1]) * go, FLOOR + 44 * (up - down)] as Point3, away: go > 0 };
};
/** The reader's strokes, centred and scaled the way the measuring step does it. */
function centred(strokes: [number, number][][]) {
  const pts = strokes.flat(); if (!pts.length) return "";
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), z = 68.5 / Math.max(x1 - x0, y1 - y0, 0.25);
  return strokes.map((s) => "M" + (s.length > 1 ? s : [s[0], s[0]]).map(([x, y]) => `${(40 + (x - (x0 + x1) / 2) * z).toFixed(1)} ${(40 + (y - (y0 + y1) / 2) * z).toFixed(1)}`).join("L")).join("");
}
const PAPER = k.topMatrix(SHEET, 6, P);

export function DigitPins() {
  const { x, strokes, empty } = useDigit();
  const [pick, setPick] = useState(START);
  const [long, setLong] = useState(false);
  const [focus, setFocus] = useState(false);
  const clip = useClip(long ? 1 : 0, 5200), t = long ? clip : 1 - clip, busy = clip < 1;
  const ease = useEase([...x, x[pick]], 600), u = stage(t, 0, 0.24), cam = camera(u);
  const see = (p: Point3): [number, number] => { const q = K.at(p); return [cam.x + q[0] * cam.s, cam.y + q[1] * cam.s]; };
  const row = pick >> 3, col = pick % 8, ink = Math.round(x[pick] * 16);
  const racks = range(8).map((r) => { const f = flight(r, t); return { r, ...f, art: <Rack key={r} row={r} pick={r === row ? col : -1} tops={ease.slice(r * 8, r * 8 + 8).map((v) => Math.round(v * 40)).join()} transform={k.translateAlong(P, f.at)} /> }; });
  /** A pin under the pointer, or the nearest pin top, so a finger does not have to be exact. */
  const point = (e: PointerEvent<SVGGElement>) => {
    const hit = (e.target as Element).closest("[data-pin]")?.getAttribute("data-pin");
    if (hit != null) { setPick(+hit); return; }
    const b = e.currentTarget.ownerSVGElement!.getBoundingClientRect(), px = ((e.clientX - b.left) * W) / b.width, py = ((e.clientY - b.top) * W) / b.width;
    const far = x.map((v, i) => { const o = racks[i >> 3].at, q = see([o[0] + ((i % 8) + 0.5) * U, o[1] + 5, o[2] + 7 + v * TALL]); return Math.hypot(q[0] - px, q[1] - py); }), best = Math.min(...far);
    if (best < 24) setPick(far.indexOf(best));
  };
  const keys = (e: KeyboardEvent) => { const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 8, ArrowUp: -8 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); if (pick + d >= 0 && pick + d < 64) setPick(pick + d); } };
  const place = `Row ${row + 1}, column ${col + 1}: ${ink} of 16`;
  const top: Point3 = [racks[row].at[0] + (col + 0.5) * U, racks[row].at[1] + 5, racks[row].at[2] + 7 + ease[pick] * TALL];
  return (
    <Plate title="More ink makes a taller pin"
      controls={<><Btn main disabled={busy} onClick={() => setLong(!long)}>{long ? "Back to 8 rows" : "Lay out one long row"}</Btn><span className="text-[0.95rem] text-muted">Touch a pin, or use the arrow keys</span></>}
      say={<><b>{place}.</b> {empty ? "The sheet is bare, so all 64 pins lie flat. Pick a digit and watch them rise." : long
        ? <>In the long row this is <b>number {pick + 1} of 64</b>. This row is all the network receives. Row 1 comes first, then row 2, and so on. The picture is gone, but no number was lost.</>
        : <>{ink === 0 ? "No ink here, so this pin stays level with the frame." : ink === 16 ? "This square is solid ink, so its pin stands at full height." : "The more ink in the square, the higher its pin stands."} Lay the rows end to end to see what the network receives.</>}</>}>
      <Scene w={W} h={H} label={`${long ? "Sixty-four pins stand in one long row, eight rows laid end to end." : "A bed of 8 by 8 pins beside a sheet with a digit. Each pin stands as high as the ink in its square."} Chosen pin: ${place}.`}>
        {(f) => <>
          <g transform={`translate(${cam.x.toFixed(2)} ${cam.y.toFixed(2)}) scale(${cam.s.toFixed(4)})`}>
            {u > 0.3 && <Art html={SHADOW} opacity={+((u - 0.3) / 0.7).toFixed(2)} />}
            <Art html={BACK} />
            <path d={centred(strokes)} transform={PAPER} fill="none" stroke="var(--ink)" strokeWidth={11.5} strokeLinecap="round" strokeLinejoin="round" style={{ vectorEffect: "none" }} />
            <path d="M0 0h10v10h-10z" transform={`${PAPER} translate(${col * U} ${row * U})`} fill="none" stroke="var(--ochre)" strokeWidth={2.4} />
            <Art html={NEEDLE(ease[64])} />
            <Art html={rail(u)} />
            <g role="slider" tabIndex={0} aria-label="Chosen pin" aria-valuemin={1} aria-valuemax={64} aria-valuenow={pick + 1} aria-valuetext={place} style={{ outline: "none", cursor: "pointer", touchAction: "pan-y" }}
              onPointerDown={point} onPointerMove={point} onKeyDown={keys} onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) setFocus(true); }} onBlur={() => setFocus(false)}>
              <path d={long ? k.pathOf(([[-324, 50, 0], [324, 50, 40], [324, 90, 0], [-324, 90, 0]] as Point3[]).map(K.at), true) : k.planOutline(box(BED[0] - 9, BED[1] - 14, 98, 103, 4), 10, P)} fill="transparent" />
              {racks.filter((q) => !q.away).map((q) => q.art)}
              <Art html={FRONT} />
              {racks.filter((q) => q.away).map((q) => q.art)}
              {focus && <path d={k.planOutline(box(top[0] - 7, top[1] - 7, 14, 14, 2), top[2], P)} fill="none" stroke="var(--focus)" strokeWidth={2.5} />}
            </g>
          </g>
          {!busy && !long && <><Name at={K.at([SHEET[0] + 62, SHEET[1] - 16, 5])} f={f} dy={-14}>Your sheet</Name><Name at={K.at([BED[0] + 34, BED[1] - 9, 10])} f={f} dy={-20}>64 pins</Name></>}
          {!busy && long && <><Name at={see([-316, LINE, 24])} f={f} dy={-8} a="start">1st</Name><Name at={see([310, LINE, 24])} f={f} dy={-14}>64th</Name></>}
          <Name at={see([DIAL_AT.x, DIAL_AT.y, DIAL_AT.z + DIAL_AT.r + 6])} f={f} dy={-10} c="var(--ochre)">{ink} of 16</Name>
        </>}
      </Scene>
      <div className="mt-4"><Samples /></div>
    </Plate>
  );
}
