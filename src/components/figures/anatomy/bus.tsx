"use client";
/** The weights are a bus. Driving it from the depot (memory) to the city (compute units) costs the same for one passenger or for thousands. */
import { useState } from "react";
import { Btn, Plate, Range, useEase } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S } from "@/components/iso/parts";

/* The chapter's model: one 4096 x 4096 weight matrix in FP16, N input vectors, ideal traffic. */
const BYTES = 2, M0 = 4096, K0 = 4096, RIDGE = 295; // RIDGE: FLOP per byte an H100 needs to stay busy
const flopsOf = (n: number) => 2 * M0 * K0 * n, bytesOf = (n: number) => BYTES * (M0 * K0 + K0 * n + M0 * n);
const intensity = (n: number) => flopsOf(n) / bytesOf(n);
const SEATS = 32;

const W = 640, H = 388;
const BENCH = box(-190, -84, 380, 172, 8);
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-170, -70, 66], [110, -70, 112], [160, -60, 92]], W, H, { pad: 10, headroom: 2, azimuth: 60 });
const K = kit(P);
const LEN = 138, Y0 = -20, DEEP = 50, Y1 = Y0 + DEEP, DECK = 12, RAIL = 12, START = -176, STOP = 44; // the bus, and where its tail stands at each end of the trip

/* ---- the depot, the road and the city ---- */
const DEPOT = (() => {
  const b = box(-176, -76, 126, 40, 2), y = b.y + b.d, out = [K.slab(k.insetPlan(b, -2), 0, 3), K.slab(b, 3, 45, { tone: "hi" })];
  const roof = G.frameOf([b.x - 3, 0, 48], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  out.push(S(G.prismOf(roof, [[b.y - 3, 0], [y + 3, 0], [y + 3, 3], [b.y + b.d / 2, 17], [b.y - 3, 3]], 0, b.w + 6, P), { tone: "hi", crease: "lo" }));
  out.push(L(Array.from({ length: 11 }, (_, i) => { const x = b.x + 8 + i * 11; return k.segment([x, y + 3, 51], [x, b.y + b.d / 2, 65], P); }).join(""), { tone: "faint" }));
  for (const i of [0, 1, 2]) { const x = b.x + 7 + i * 39; out.push(`<path class="iso-hole" d="${K.pane("left", y, x, x + 34, 3, 37)}"/>`, K.slab(box(x, y, 34, 1, 0.1), 21, 16, { bevel: 0 }), L([25, 29, 33].map((z) => k.segment([x, y + 1, z], [x + 34, y + 1, z], P)).join(""), { tone: "lo" })); }
  return out.join("");
})();
const ROAD = (() => {
  const out = [K.slab(box(-186, -26, 372, 62, 2), 0, 1.4, { tone: "mid" }), L([-22, 32].map((y) => k.segment([-186, y, 1.4], [186, y, 1.4], P)).join(""), { tone: "lo" })];
  for (let i = 0; i < 12; i++) out.push(K.slab(box(-178 + i * 31, 3.5, 16, 3, 0.4), 1.4, 0.4, { bevel: 0, tone: "lo" }));
  return out.join("");
})();
/** The city: each window is a share of the chip's arithmetic units. Lit windows are at work. */
const TOWERS = [[-20, 26, 54], [10, 28, 84], [42, 26, 64], [72, 30, 100], [106, 26, 74], [136, 30, 50]];
const WINDOWS = TOWERS.flatMap(([x, w, h]) => Array.from({ length: Math.floor((h - 36) / 11) + 1 }, (_, r) => [0, 1].map((c) => ({ x: x + 4 + c * ((w - 8) / 2 + 1), w: (w - 10) / 2, z: h - 13 - r * 11 }))).flat());
const CITY = TOWERS.map(([x, w, h], i) => {
  const b = box(x, -74, w, 36, 1.5), out = [K.slab(k.insetPlan(b, -1.5), 0, 3), K.slab(b, 3, h - 3, { tone: "hi" })];
  out.push(L(Array.from({ length: Math.floor((h - 14) / 11) }, (_, r) => K.pane("right", x + w, -66, -46, h - 13 - r * 11, h - 7 - r * 11)).join(""), { tone: "lo" }));
  out.push(i % 2 ? K.slab(box(x + 6, -66, 14, 14, 1), h, 6) + K.post(x + 13, -59, 1.2, h + 6, 8) : K.post(x + w / 2, -56, 6, h, 5) + L(k.ring(x + w / 2, -56, 3.6, h + 5, P, 20), { tone: "lo" }));
  return out.join("");
}).join("");
const win = (list: typeof WINDOWS, lit: boolean) => `<path class="iso-line" data-tone="mid" d="${list.map((v) => K.pane("left", -38, v.x, v.x + v.w, v.z, v.z + 7)).join("")}" style="fill:${lit ? "color-mix(in srgb,var(--ochre) 80%,var(--card))" : "var(--anatomy-shade-1)"}"/>`;
const BACK = K.bench(BENCH) + DEPOT + CITY + ROAD;

/* ---- the gauge: a log scale along the front of the bench ---- */
const GX0 = -168, DECADE = 100, GY = 66, GH = 19, gx = (v: number) => GX0 + DECADE * Math.log10(Math.max(1, v));
const GAUGE = (() => {
  const b = box(-182, GY, 364, 12, 1.6), y = GY + 12, out = [K.slab(b, 0, GH, { tone: "hi" })], minor: string[] = [], major: string[] = [];
  out.push(K.slab(box(gx(RIDGE), GY + 3, 178 - gx(RIDGE), 6, 0.6), GH, 0.8, { tone: "hi", hue: "sage", bevel: 0 }), L(k.planOutline(box(-178, GY + 3, gx(RIDGE) + 178, 6, 0.6), GH, P), { tone: "lo" }));
  for (let d = 0; d < 4; d++) for (let m = 1; m < 10; m++) { const x = gx(m * 10 ** d); if (x < 176) (m === 1 ? major : minor).push(k.segment([x, y, GH], [x, y, GH - (m === 1 ? 4 : 2)], P)); }
  out.push(L(minor.join("")), L(major.join(""), { tone: "hi" }));
  for (const v of [1, 10, 100, 1000]) out.push(k.faceTextSvg(k.sideMatrix([gx(v), y], 1.6, P, "left"), v.toLocaleString("en-US"), { size: 14, tone: "hi", anchor: "middle" }));
  return out.join("");
})();
const MARK = K.slab(box(gx(RIDGE) - 1, GY - 2, 2, 2, 0.2), 0, GH + 11, { tone: "hi" }) + K.slab(box(gx(RIDGE) - 16, GY - 3, 32, 3, 0.8), GH + 8, 17, { tone: "hi", bevel: 0 }) + k.faceTextSvg(k.sideMatrix([gx(RIDGE), GY], GH + 11.4, P, "left"), `${RIDGE}`, { size: 14, tone: "hi", anchor: "middle" });
const POINTER = K.slab(box(GX0 - 4, GY + 1, 8, 10, 1), GH + 0.8, 6, { tone: "hi", hue: "ochre" }) + K.slab(box(GX0 - 1.4, GY + 12, 2.8, 1.6, 0.2), GH - 2.4, 7.4, { tone: "hi", hue: "ochre", bevel: 0 });

/* ---- the bus, built with its tail at x = 0 ---- */
const WHEELS = [26, 110];
const wheel = (x: number, y: number, turn: number) => { const F = G.frameOf([x, y, 9.4], [0, 1, 0], [1, 0, 0], [0, 0, -1]); return S(G.disc(-6, 0, 8, F, P), { tone: "mid" }) + S(G.disc(0, 0.8, 4.6, F, P), { tone: "hi" }) + L(G.spokesOf(F, 0.8, 1.2, 4.2, 5, P, { phase: turn }), { tone: "mid" }); };
const clay = { hue: "clay" as const, tone: "hi" as const };
const BUS_FAR = K.slab(box(4, Y0 + 3, LEN - 8, DEEP - 6, 2), 5, 4, { tone: "lo" }) + K.slab(box(0, Y0, LEN, DEEP, 3), 9, DECK - 9, clay)
  + K.slab(box(0, Y0, LEN - 24, 3, 0.6), DECK, RAIL, clay) + K.slab(box(0, Y0 + 3, 3, DEEP - 6, 0.6), DECK, RAIL, clay);
const BUS_NEAR = (() => {
  const out = [K.slab(box(0, Y1 - 3, LEN - 24, 3, 0.6), DECK, RAIL, clay)], cab = box(LEN - 24, Y0, 24, DEEP, 2.5), x = LEN;
  out.push(K.slab(cab, DECK, 30, clay), K.slab(k.insetPlan(cab, 4), DECK + 30, 2.4, { tone: "hi" }));
  const glass = (d: string) => `<path class="iso-line" data-tone="mid" d="${d}" style="fill:var(--card)"/>`;
  out.push(glass(K.pane("left", Y1, LEN - 19, LEN - 5, DECK + 12, DECK + 25)), glass(K.pane("right", x, Y0 + 5, Y1 - 5, DECK + 11, DECK + 26)), L(k.segment([x, Y0 + DEEP / 2, DECK + 11], [x, Y0 + DEEP / 2, DECK + 26], P), { tone: "mid" }));
  out.push(glass(G.circleOf(G.frameOf([x, Y0 + 8, DECK + 4], [1, 0, 0], [0, 1, 0], [0, 0, 1]), 0, 2.6, P)), glass(G.circleOf(G.frameOf([x, Y1 - 8, DECK + 4], [1, 0, 0], [0, 1, 0], [0, 0, 1]), 0, 2.6, P)));
  // black wheel arches and the name on the side
  for (const w of WHEELS) out.push(`<path class="iso-hole" d="${k.pathOf([...Array.from({ length: 17 }, (_, i) => { const q = (Math.PI * i) / 16; return K.at([w + 10.4 * Math.cos(q), Y1, 9 + 10.4 * Math.sin(q)]); })], true)}"/>`);
  out.push(k.faceTextSvg(k.sideMatrix([74, Y1], 11, P, "left"), "33.6 MB", { size: 14, tone: "hi", anchor: "middle" }));
  return out.join("");
})();
/** Seats, 8 rows of 4. They fill from the front. `on` is how many are taken; the newest passengers are still dropping in. */
const ROWS = 8, rowX = (r: number) => 9 + r * 12.6, colY = (c: number) => Y0 + 8.6 + c * 11;
const inside = (on: number, board: number) => {
  const out: string[] = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < 4; c++) out.push(K.slab(box(rowX(r) - 3.6, colY(c) - 4, 1.8, 8, 0.4), DECK, 11, { bevel: 0 }));
    for (let c = 0; c < 4; c++) {
      const i = (ROWS - 1 - r) * 4 + (3 - c), x = rowX(r) + 2.4, y = colY(c);
      out.push(K.slab(box(x - 3.6, y - 4, 7, 8, 0.6), DECK, 4, { bevel: 0 }));
      const q = i < on ? stage(board * on, i * 0.8, i * 0.8 + Math.max(1, on * 0.2)) : 0;
      if (q > 0.03) { const z = DECK + 4 + 22 * (1 - q); out.push(K.post(x, y, 3.4, z, 7, { hue: "blue", tone: "hi" }), K.post(x, y, 2.5, z + 7.4, 4.4, { hue: "blue", tone: "hi" })); }
    }
  }
  return out.join("");
};

const show = (v: number) => (v < 10 ? v.toFixed(1) : Math.round(v).toLocaleString("en-US")), count = (n: number) => n.toLocaleString("en-US");
const big = (v: number) => (v >= 1e9 ? `${(v / 1e9).toFixed(1)} billion` : `${(v / 1e6).toFixed(1)} million`), mb = (v: number) => `${(v / 1e6).toFixed(1)} MB`;
const pct = (v: number) => (v <= 0 ? "0" : v >= 1 ? "100" : (v * 100).toFixed(v < 0.1 ? 1 : 0));
export function FullBus() {
  const [lg, setLg] = useState(0);
  const [run, setRun] = useState({ key: 0, ms: 0 });
  const t = useClip(run.key, run.ms), busy = t < 1;
  const n = 2 ** lg, ai = intensity(n), each = Math.max(1, n / SEATS), on = Math.min(n, SEATS);
  const drive = stage(t, 0.3, 0.8), arrive = stage(t, 0.82, 1), x = START + (STOP - START) * drive;
  const [eased] = useEase([Math.log10(Math.max(1, ai))], 500);
  const level = busy ? Math.log10(Math.max(1, ai)) * arrive : eased, now = busy ? (arrive ? 10 ** level : 0) : ai;
  const share = Math.min(1, now / RIDGE), lit = Math.ceil(share * WINDOWS.length - 1e-9), bound = ai < RIDGE;
  const people = `${count(n)} passenger${n > 1 ? "s" : ""}`;
  return (
    <Plate title="Fill the bus, keep the chip busy"
      controls={<><Btn main disabled={busy} onClick={() => setRun({ key: run.key + 1, ms: 4200 })}>Drive the bus</Btn>
        <Range label="N (tokens or users)" value={lg} min={0} max={12} show={count(n)} onChange={(v) => { setLg(v); setRun({ key: run.key + 1, ms: 0 }); }} /></>}
      say={busy ? <><b>{people}, one trip.</b> The bus is the weight matrix, 4096 × 4096 numbers in FP16. All {mb(M0 * K0 * BYTES)} of it must travel from memory to the compute units, however many people are on board.</>
        : <><b>{big(flopsOf(n))} FLOPs ÷ {mb(bytesOf(n))} moved = {show(ai)} FLOP per byte.</b> An H100 needs {RIDGE} to stay busy, so this trip is <b>{bound ? "memory-bound" : "compute-bound"}</b>. {n === 1 ? "The whole bus came for one passenger." : lg === 8 ? "Close: the mark is reached at about N = 345." : lg === 9 ? "The mark was crossed on the way from 256 (228) to 512 (410)." : bound ? `Each weight is used ${count(n)} times.` : "More passengers would not make the city faster."}{each > 1 && ` Each drawn passenger stands for ${count(each)}.`}</>}>
      <Scene w={W} h={H} label={`A bus that stands for 33.6 megabytes of weights, between a depot and a city. ${people} on board. A log scale reads ${show(ai)} FLOP per byte, with a mark at ${RIDGE}: ${bound ? "memory-bound" : "compute-bound"} on an H100.`}>
        {(f) => <>
          <Art html={BACK} />
          <Art html={win(WINDOWS.slice(lit), false)} />{lit > 0 && <Art html={win(WINDOWS.slice(0, lit), true)} />}
          <g transform={k.translateAlong(P, [x, 0, 0])}>
            <Art html={BUS_FAR} /><Art html={inside(on, busy ? stage(t, 0, 0.28) : 1)} /><Art html={BUS_NEAR} />
            {WHEELS.map((w) => <Art key={w} html={wheel(w, Y1 + 0.6, ((x - START) / 8) % 6.283)} />)}
          </g>
          <Art html={GAUGE} /><Art html={MARK} /><Art html={POINTER} transform={k.translateAlong(P, [DECADE * level, 0, 0])} />
          <Name at={[f > 1.5 ? 50 : 120, K.at([-118, -56, 66])[1]]} f={f} dy={f > 1.5 ? -14 : -24} a="start">Depot: memory</Name>
          <Name at={[632, K.at([86, -56, 114])[1]]} f={f} dy={-10} a="end" c="var(--ochre)">City: chip {pct(share)}% busy</Name>
          <Name at={[20, K.at([-96, 88, -16])[1]]} f={f} dy={34} a="start">FLOP per byte{busy && !arrive ? "" : `: ${show(now)}`}</Name>
          <Name at={K.at([40, 88, -16])} f={f} dy={34} c="var(--ink-blue)">1 seat = {each > 1 ? `${count(each)} people` : "1 person"}</Name>
        </>}
      </Scene>
    </Plate>
  );
}
