"use client";
/** One power budget divided over 1 to 16 small engines. Each wheel turns at its own true speed, and all the pieces land in one tray. */
import { useState } from "react";
import { Btn, num, Plate, Range, useEase } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S } from "@/components/iso/parts";
import type { Point3 } from "@/components/iso/iso-kit";

/* The chapter's model: power per core is V × V × f, the voltage follows the clock down to a floor, and the total power is always 1. */
const FLOOR = 0.6, MOST = 16;
function share(n: number) {
  let f = Math.pow(n, -1 / 3);
  if (f < FLOOR) f = 1 / (n * FLOOR * FLOOR);
  return { f, v: Math.max(FLOOR, f), t: n * f };
}
/** Pieces one core makes in a second at full speed. With 36, the plateau is exactly 100 pieces. */
const PACE = 36, PER_TURN = 4;
const madeBy = (n: number) => Math.round(PACE * share(n).t * 100) / 100;

const W = 640, H = 384;
const BENCH = box(-208, -56, 416, 130, 8);
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-196, -46, 104], [-128, -30, 112]], W, H, { pad: 8, headroom: 12, azimuth: 63 });
const K = kit(P);
const PITCH = 19.4, X = (j: number) => -138 + j * PITCH, EW = 15, BACK_Y = -42, FACE = -18, BODY = 35, STACK = 72;
const WHEEL_Z = 24, WHEEL_R = 8.8;
const DUCT = box(-150, -5, 326, 15, 2), DUCT_H = 13;
const TX = -150, COL = 12.4, ROW = 12, TY = 16, TZ = 3; // the tray: 25 columns of 4
const faceFrame = (x: number, y: number, z: number) => G.frameOf([x, y, z], [0, 1, 0], [1, 0, 0], [0, 0, -1]);

/** A field of equal tiles in three paths: walls first, then tops, which is a correct order for tiles of one height. */
type Tile = [x: number, y: number, w: number, d: number];
const mix = (hue: string, p: number, on: string) => `color-mix(in srgb,var(--${hue}) ${p}%,${on})`;
function tiles(list: Tile[], z: number, h: number, hue: string) {
  const quad = (p: Point3[]) => k.pathOf(p.map(K.at), true), front: string[] = [], side: string[] = [], top: string[] = [];
  for (const [x, y, w, d] of list) {
    front.push(quad([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]]));
    side.push(quad([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]]));
    top.push(quad([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]]));
  }
  const p = (d: string[], fill: string) => `<path d="${d.join("")}" style="fill:${fill};stroke:${mix(hue, 55, "var(--ink)")};stroke-width:.7;stroke-linejoin:round"/>`;
  return list.length ? p(side, mix(hue, 92, "#000")) + p(front, mix(hue, 82, "var(--card)")) + p(top, mix(hue, 52, "var(--card-strong)")) : "";
}

/* The supply: a cabinet with a dial, and the bar behind the engines that carries the power. */
const SUP = box(-200, -46, 40, 36, 3), SUP_H = 78, DIAL = { x: -180, z: 54, r: 16.5 };
const DF = faceFrame(DIAL.x, SUP.y + SUP.d, DIAL.z), turn = (s: number) => -2.2 + 4.4 * (s / 1.25);
const BACK = (() => {
  const out = [K.bench(BENCH)];
  for (const x of [-150, -40, 70, 176]) out.push(K.slab(box(x, -53, 8, 8, 1), 0, 12));
  out.push(K.slab(box(-160, -52, 350, 6, 1.5), 12, 7, { tone: "hi" }));
  out.push(K.slab(k.insetPlan(SUP, -2.5), 0, 4), K.slab(SUP, 4, SUP_H - 4, { tone: "hi", bevel: 1, inner: L(k.sideSeam(SUP, 32, P, 4), { tone: "faint" }) }), L(k.planOutline(k.insetPlan(SUP, 4), SUP_H, P), { tone: "faint" }));
  for (const [x, y] of k.corners(SUP, 7)) out.push(K.screw(x, y, SUP_H, 1.3));
  out.push(L([12, 17, 22].map((z) => K.pane("left", -10, -193, -167, z, z + 2)).join("")));
  out.push(S(G.disc(0, 3, DIAL.r, DF, P, { bevel: 0.6 }), { tone: "hi", crease: "lo" }), L(G.circleOf(DF, 3, DIAL.r - 2.6, P), { tone: "mid" }));
  const a = (s: number) => turn(s) - Math.PI / 2;
  out.push(L(G.spokesOf(DF, 3, DIAL.r - 5, DIAL.r - 2.6, 25, P, { from: a(0), to: a(1.25) })));
  // the red limit: a clay band from 100% to the end of the scale
  const arc = (r: number, from: number, to: number) => Array.from({ length: 11 }, (_, i) => K.at(G.pointOf(DF, 3, r, a(from + ((to - from) * i) / 10))));
  out.push(`<path d="${k.pathOf([...arc(DIAL.r - 2.8, 1, 1.25), ...arc(DIAL.r - 6, 1.25, 1)], true)}" style="fill:var(--clay)"/>`);
  return out.join("");
})();
const needle = (s: number) => { const a = turn(s), pt = (q: number): Point3 => [DIAL.x + q * Math.sin(a), SUP.y + SUP.d + 3.4, DIAL.z + q * Math.cos(a)];
  return `<path class="iso-line" data-tone="hi" data-free="start" d="${k.segment(pt(-3), pt(DIAL.r - 4), P)}" style="stroke-width:1.8"/>` + S(G.disc(3, 4.4, 2, DF, P), { tone: "hi" }); };

/** An empty place on the bench: a pad with two pins, ready for an engine. */
const PADS = Array.from({ length: MOST }, (_, j) => K.slab(box(X(j) - 1, BACK_Y - 1, EW + 2, FACE - BACK_Y + 2, 1), 0, 2, { bevel: 0 }) + [-36, -24].map((y) => K.post(X(j) + EW / 2, y, 1.8, 2, 1.6)).join("")).join("");
const PLAN = box(0, BACK_Y, EW, FACE - BACK_Y, 1.4);
const ENGINE = K.slab(box(3, -48, 9, 8, 1), 13, 5) + K.slab(PLAN, 2, BODY - 2, { tone: "hi", bevel: 0.6, inner: L(k.sideSeam(PLAN, 12.5, P, 4), { tone: "faint" }) })
  + `<path class="iso-hole" d="${K.pane("left", FACE, 2.6, EW - 2.6, 4, 10.5)}"/>` + L([-37, -33, -29, -25].map((y) => K.pane("right", EW, y, y + 1.6, 16, 30)).join(""), { tone: "faint" });
const CHUTE = K.slab(box(2, FACE, EW - 4, 14, 0.4), 2, 2, { tone: "mid", bevel: 0 });
/** The core's part of the power, as a stack on its head. One line for each sixteenth of the budget. */
const stack = (part: number) => {
  const p = box(1.8, -36, 11.4, 11.4, 0.2), h = STACK * part, n = Math.ceil(part * MOST - 0.01);
  return K.slab(p, BODY, h, { tone: "hi", hue: "ochre", bevel: 0, inner: L(Array.from({ length: Math.max(0, n - 1) }, (_, i) => k.sideSeam(p, BODY + ((i + 1) * STACK) / MOST, P, 4)).join(""), { tone: "hi" }) });
};
const WF = faceFrame(EW / 2, FACE, WHEEL_Z), WHEEL_BODY = S(G.disc(0, 1.6, 3, WF, P), { tone: "mid" }) + S(G.disc(1.6, 5, WHEEL_R, WF, P, { bevel: 0.4 }), { tone: "hi", hue: "clay" }) + L(G.circleOf(WF, 5, WHEEL_R - 1.8, P), { tone: "mid" });
const wheel = (a: number) => {
  const on = (r: number, q: number) => K.at(G.pointOf(WF, 5, r, a + q));
  const wedge = k.pathOf([on(0, 0), ...Array.from({ length: 7 }, (_, i) => on(WHEEL_R - 1.8, -0.55 + (1.1 * i) / 6))], true);
  return WHEEL_BODY + `<path d="${wedge}" style="fill:var(--anatomy-hi)"/>` + S(G.disc(5, 7, 2.2, WF, P), { tone: "hi" });
};

const DUCT_ART = K.slab(DUCT, 0, DUCT_H, { tone: "hi", bevel: 0.8, inner: L(k.sideSeam(DUCT, 10.5, P, 4), { tone: "faint" }) }) + `<path class="iso-hole" d="${K.pane("left", DUCT.y + DUCT.d, TX, TX + 25 * COL, TZ, TZ + 5)}"/>`
  + D(Array.from({ length: 9 }, (_, i) => K.at([-142 + i * 38.7, 2.5, DUCT_H])), { size: 0.8 });
const TRAY = (() => {
  const w = 25 * COL, d = 4 * ROW, out = [K.slab(box(TX - 5, DUCT.y + DUCT.d, w + 10, d + 11, 1.6), 0, TZ, { tone: "hi", bevel: 0 })];
  out.push(L(Array.from({ length: 24 }, (_, i) => k.lineOnTop([TX + (i + 1) * COL, TY - 6], [TX + (i + 1) * COL, TY + d], TZ, P)).join("") + [1, 2, 3].map((i) => k.lineOnTop([TX - 2, TY + i * ROW], [TX + w + 2, TY + i * ROW], TZ, P)).join(""), { tone: "faint" }));
  out.push(K.slab(box(TX - 5, DUCT.y + DUCT.d, 4, d + 7, 0.6), TZ, 4, { bevel: 0 }));
  return out.join("");
})();
const TRAY_NEAR = K.slab(box(TX + 25 * COL + 1, DUCT.y + DUCT.d, 4, 4 * ROW + 7, 0.6), TZ, 4, { bevel: 0 }) + K.slab(box(TX - 5, TY + 4 * ROW + 1, 25 * COL + 10, 4, 0.6), TZ, 4, { bevel: 0 });
/** A gate over the tray where one core at full speed stops: 9 columns of 4. */
const MARK_X = TX + 9 * COL, MARK = K.slab(box(MARK_X - 1.2, TY - 5, 2.4, 4 * ROW + 11, 0.4), 8, 2.4, { tone: "hi", bevel: 0 }) + K.slab(box(MARK_X - 3.5, TY + 4 * ROW + 5, 7, 5, 1), 0, 14, { tone: "hi" });

/* The voltage post: a slider on a scale, and a block it cannot pass. */
const VX = 186, VZ = 8, VH = 78, zv = (v: number) => VZ + v * VH;
const MAST = K.slab(box(VX - 9, -42, 24, 30, 2), 0, 5) + [-38, -16].map((y) => K.screw(VX + 11, y, 5, 1.2)).join("") + K.slab(box(VX - 7, -36, 20, 5, 1), 5, VZ + VH + 4, { tone: "hi" })
  + L(Array.from({ length: 11 }, (_, i) => k.segment([VX - 7, -31, zv(i / 10)], [VX - 7 + (i % 5 ? 4 : 7), -31, zv(i / 10)], P)).join(""), { tone: "mid" })
  + K.post(VX + 6, -25, 2.2, 5, zv(FLOOR) - 13, { crease: "none" }) + K.slab(box(VX, -31, 12, 12, 1), zv(FLOOR) - 9, 6, { tone: "hi", hue: "clay" }) + K.post(VX + 6, -25, 2.2, zv(FLOOR) - 3, VZ + VH + 9 - zv(FLOOR) - 1, { crease: "none" }) + K.post(VX + 6, -25, 3.4, VZ + VH + 5, 3);
const SLIDER = K.slab(box(VX - 1, -31, 14, 13, 1.4), -3, 6, { tone: "hi" }) + K.slab(box(VX - 5, -30.6, 4, 2, 0.2), -0.8, 1.6, { tone: "hi", bevel: 0 }) + K.screw(VX + 6, -25, 3, 2.2);

const DONE = 0.88, SLIDE = 0.05, pct = (v: number) => `${Math.round(v * 100)}%`;
export function ManySlowCores() {
  const [n, setN] = useState(1);
  const [go, setGo] = useState(0);
  const [ran, setRan] = useState(false);
  const t = useClip(go, 4200), busy = t < 1, { f, v, t: work } = share(n), total = madeBy(n);
  const [part, volt, ...here] = useEase([1 / n, v, ...Array.from({ length: MOST }, (_, j) => +(j < n))], 700);
  const clock = Math.min(1, t / DONE), made = ran ? total * clock : 0; // work that has left the engines
  const inTray = ran ? Math.min(total, total * Math.max(0, (t - SLIDE * 1.6) / DONE)) : 0, whole = Math.floor(inTray + 1e-6);
  const angle = -1.2 + (ran ? 2 * Math.PI * ((PACE * f) / PER_TURN) * clock : 0);
  const field: Tile[] = Array.from({ length: whole }, (_, i) => {
    const age = busy ? Math.min(1, (inTray - i - 1) / (total * 0.05)) : 1, out = age * age * (3 - 2 * age);
    return [TX + Math.floor(i / 4) * COL + 1.2, DUCT.y + DUCT.d + (TY + (3 - (i % 4)) * ROW + 1 - DUCT.y - DUCT.d) * out, COL - 2.4, ROW - 2];
  });
  const rest = total - Math.floor(total);
  if (ran && !busy && rest > 0.02) field.push([TX + Math.floor(whole / 4) * COL + 1.2, TY + (3 - (whole % 4)) * ROW + 1, (COL - 2.4) * rest, ROW - 2]);
  // the piece that is sliding down each chute
  const falling = (j: number) => { if (!busy || j >= n || clock >= 1) return ""; const q = (made / n + j / n) % 1; return q > 0.55 ? "" : tiles([[2.8, FACE + 14 * (q / 0.55) * 0.55, 9.4, 6]], 4, 2.4, "sage"); };
  const power = ran && busy ? stage(t, 0, 0.06) - stage(t, DONE, 0.98) : 0;
  const pick = (q: number) => { setN(q); setRan(false); };
  const many = n > 1 ? `${n} cores` : "1 core", pieces = Math.floor(total + 1e-6);
  return (
    <Plate title="Many slow cores beat one fast one"
      controls={<><Btn main disabled={busy} onClick={() => { setRan(true); setGo(go + 1); }}>Run one second</Btn>
        {[1, 2, 5, 16].map((q) => <Btn key={q} on={n === q} disabled={busy} onClick={() => pick(q)}>{q === 1 ? "1 core" : `${q} cores`}</Btn>)}
        <Range label="Cores" value={n} min={1} max={MOST} onChange={(q) => { if (!busy) pick(q); }} /></>}
      say={busy ? <><b>{many}{n > 1 ? ", each" : ""} at {pct(f)} of full speed.</b> Watch the wheels and count what lands in the tray. (Slowed down here.)</>
        : !ran ? <><b>{n > 1 ? `${many} share the same power.` : "One core gets all the power."}</b> The ochre stack is always the same 16 blocks{n > 1 ? `, now split ${n} ways` : ""}. {n > 1 ? "Each" : "The"} wheel turns at <b>{pct(f)}</b> of full speed, on {pct(v)} of the voltage. Run it to see how many pieces come out.</>
        : n === 1 ? <><b>One core: 36 pieces.</b> That is the gate on the tray. Now add cores. They have to share the same power, so each must run slower.</>
        : <><b>{many}: {pieces} pieces, {num(work, 2)} times the work</b> for the same total power. {n < 5 ? <>A core at {pct(f)} speed needs only {pct(1 / n)} of the power.{n === 2 && " The text rounds this to 80% and 1.6 times."}</> : <>The voltage sits on its floor and can go no lower. {n === 5 ? "From here on, more cores give no more work." : "So more cores only means slower cores, and the tray stops at 100."}</>} This needs work that can be split. The floor of 60% is illustrative.</>}>
      <Scene w={W} h={H} label={`A power supply feeds ${many}, each turning a wheel at ${pct(f)} of full speed, on ${pct(v)} voltage. ${ran && !busy ? `In one second they made ${pieces} pieces, ${num(work, 2)} times the work of one core.` : "The tray fills when they run."} The total power is always 100%.`}>
        {(z) => <>
          <Art html={BACK} /><Art html={needle(Math.max(0, power))} /><Art html={PADS} />
          {here.map((p, j) => p > 0.01 && <g key={j} opacity={+p.toFixed(2)} transform={k.translateAlong(P, [X(j), 0, 26 * (1 - p)])}>
            <Art html={ENGINE} /><Art html={stack(part)} /><Art html={CHUTE} /><Art html={falling(j)} /><Art html={wheel(j < n ? angle : -1.2)} />
          </g>)}
          <Art html={DUCT_ART} />
          <Art html={MAST} /><Art html={SLIDER} transform={k.translateAlong(P, [0, 0, zv(volt)])} />
          <Art html={TRAY} /><Art html={tiles(field, TZ, 3, "sage")} /><Art html={TRAY_NEAR} /><Art html={MARK} />
          <Name at={K.at([X(0) + 6, -36, BODY + STACK * part])} f={z} a="start" dy={-12} c="var(--ochre)">{n > 1 ? `Power, split ${n} ways` : "All the power"}</Name>
          <Name at={[W - 4, K.at([VX + 6, -30, VZ + VH + 10])[1]]} f={z} dy={-12} a="end">Voltage {pct(volt)}{z < 1.5 && n > 4 && volt < 0.601 ? ", its floor" : ""}</Name>
          <Name at={K.at([MARK_X - 10, 80, -14])} f={z} dy={24} a="end">One core: 36</Name>
          <Name at={K.at([110, 80, -14])} f={z} dy={24} a="end" c="var(--sage)">Pieces: {whole}</Name>
        </>}
      </Scene>
    </Plate>
  );
}
