"use client";
/** A workshop line of four stations with a counter in front. Every result takes counter space until the last station that reads it is done. */
import { useState } from "react";
import { Btn, Plate } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, k, kit, L, type Hue } from "@/components/iso/parts";

/* The block from the chapter, 4 tokens, FP16. One box on the counter is 2,048 numbers of 2 bytes: 4 KB. */
const KB = 4;
type Tensor = "x" | "h" | "g" | "z" | "y";
const SLOTS: Record<Tensor, number[]> = { x: [0], h: [1, 2, 3, 4], g: [5, 6, 7, 8], z: [4], y: [8] }; // boxes: 2,048 numbers for x, z, y and 8,192 for h, g
const HUE: Record<Tensor, Hue> = { x: "blue", h: "ochre", g: "ochre", z: "ochre", y: "sage" };
const STEPS: { name: string; sign: string; reads: Tensor[]; makes: Tensor; done: Tensor[] }[] = [
  { name: "MatMul", sign: "x → h", reads: ["x"], makes: "h", done: [] },
  { name: "GELU", sign: "h → g", reads: ["h"], makes: "g", done: ["h"] },
  { name: "MatMul", sign: "g → z", reads: ["g"], makes: "z", done: ["g"] },
  { name: "Add", sign: "z + x → y", reads: ["z", "x"], makes: "y", done: ["z", "x"] },
];
const ALIVE: Tensor[][] = [["x"]];
STEPS.forEach((s, i) => ALIVE.push([...ALIVE[i].filter((q) => !s.done.includes(q)), s.makes]));
const boxes = (list: Tensor[]) => list.reduce((a, q) => a + SLOTS[q].length, 0);
/** Most boxes on the counter at once, after 0, 1, 2, 3 and 4 steps. */
const PEAK = STEPS.reduce((a, s, i) => [...a, Math.max(a[i], boxes(ALIVE[i]) + SLOTS[s.makes].length)], [boxes(ALIVE[0])]);

const W = 640, H = 404;
const BENCH = box(-172, -74, 344, 140, 8);
const U = 31, X0 = -160, TOP = 16, FACE = -26, LANE = -8, SHELF = 25, BW = 28, BD = 22, BH = 19, CASE = 74;
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-158, -66, 112], [150, -60, 112]], W, H, { pad: 10, headroom: 8, azimuth: 62 });
const K = kit(P);
const slotX = (s: number) => X0 + U * (s + 0.5), mouth = (j: number) => X0 + (U * 9 * (j + 0.5)) / 4;
const window_ = (d: string, tint?: string) => `<path d="${d}" class="iso-line" data-tone="mid" style="fill:${tint ? `color-mix(in srgb,var(--${tint}) 38%,var(--card))` : "var(--card)"}"/>`;

/* Where each box goes in a step, measured as distance along its way. Copies ride to the station, results ride back. */
const GAP = 54, WORK = 190, HOLD = 120, SINK = 120, END = 40, COPY = 13, INSIDE = FACE - 13;
const way = (s: number, j: number) => SHELF - LANE + Math.abs(slotX(s) - mouth(j)) + LANE - INSIDE;
const PLAN = STEPS.map((s, j) => {
  let last = -GAP;
  const ins = s.reads.flatMap((q) => SLOTS[q].map((slot) => ({ q, slot, d: way(slot, j) }))).sort((a, b) => a.d - b.d).map((m) => { last = Math.max(m.d, last + GAP); return { ...m, at: last - m.d }; });
  const made = last + WORK, outs = SLOTS[s.makes].map((slot) => ({ q: s.makes, slot, d: way(slot, j) })).sort((a, b) => b.d - a.d).map((m, i) => ({ ...m, at: made + i * GAP }));
  const landed = Math.max(...outs.map((m) => m.at + m.d));
  return { ins, outs, fed: last, made, landed, sink: landed + HOLD, total: landed + HOLD + SINK + END };
});
/** A point `d` along the way from slot `s` to station `j`. */
const along = (s: number, j: number, d: number): [number, number] => {
  const a = SHELF - LANE, x0 = slotX(s), x1 = mouth(j), b = Math.abs(x1 - x0);
  return d < a ? [x0, SHELF - d] : d < a + b ? [x0 + Math.sign(x1 - x0) * (d - a), LANE] : [x1, LANE - (d - a - b)];
};

const BACK = (() => {
  const out = [K.bench(BENCH, { ruler: true })];
  return out.join("");
})();
/** The roller lane and the counter: a cabinet with nine places on top, one door under each. */
const COUNTER = (() => {
  const lane = box(X0 - 3, -22, U * 9 + 6, 29, 1.6), top = box(X0 - 5, 8, U * 9 + 10, 34, 2), out: string[] = [];
  out.push(K.slab(k.insetPlan(lane, 2), 0, 11), K.slab(lane, 11, TOP - 11, { tone: "hi", bevel: 0.4 }));
  for (let x = lane.x + 6; x < lane.x + lane.w - 6; x += 7.6) out.push(L(k.planOutline(box(x, -19, 3.4, 23, 1.4), TOP, P, 3), { tone: "faint" }));
  out.push(K.slab(k.insetPlan(top, 2), 0, 12), K.slab(top, 12, TOP - 12, { tone: "hi", bevel: 0.5 }));
  for (let s = 0; s < 9; s++) {
    out.push(L(k.planOutline(box(slotX(s) - BW / 2 - 0.6, SHELF - BD / 2 - 0.6, BW + 1.2, BD + 1.2, 1.4), TOP, P), { tone: "mid" }), D([[-9, 0], [9, 0]].map(([a, b]) => K.at([slotX(s) + a, SHELF + b, TOP])), { size: 0.5 }));
    out.push(L(K.pane("left", 40, slotX(s) - 13, slotX(s) + 13, 1.6, 10.6), { tone: "lo" }), D([K.at([slotX(s) + 9, 40, 6.2])], { size: 1 }));
  }
  return out.join("");
})();

/* The stations. Each has a mouth at lane height and a sign that says what goes in and what comes out. */
const station = (j: number, on: boolean) => {
  const x = mouth(j), b = box(x - 30, -66, 60, FACE + 66, 3), out = [K.slab(k.insetPlan(b, -2), 0, 4), K.slab(b, 4, CASE - 4, { tone: "hi", bevel: 0.8 })];
  out.push(L(k.planOutline(k.insetPlan(b, 3), CASE, P), { tone: "faint" }), ...k.corners(b, 5.5).map(([a, c]) => K.screw(a, c, CASE, 1.1)));
  out.push(`<path class="iso-hole" d="${K.pane("left", FACE, x - 16, x + 16, TOP, TOP + BH + 2)}"/>`, L(K.pane("left", FACE, x - 18.5, x + 18.5, TOP, TOP + BH + 4.5), { tone: "mid" }));
  out.push(window_(K.pane("left", FACE, x - 27.5, x + 27.5, 42, 56), on ? "ochre" : undefined), k.faceTextSvg(k.sideMatrix([x, FACE], 45, P, "left"), STEPS[j].sign, { size: j === 3 ? 11.5 : 13, tone: "hi", anchor: "middle" }));
  out.push(k.faceTextSvg(k.sideMatrix([x, FACE], 60, P, "left"), STEPS[j].name, { size: 13, tone: "hi", anchor: "middle" }));
  out.push(L([34, 40, 46, 52].map((y) => K.pane("right", x + 30, -y - 14, -y - 11, 46, 62)).join(""), { tone: "lo" }));
  return out.join("");
};
const STATION = STEPS.map((_, j) => [station(j, false), station(j, true)]);
/** MatMul: a cartridge of weights that presses down between two guide posts. */
const cartridge = (name: string) => K.slab(box(-21, -59, 42, 24, 1.6), 0, 17, { tone: "hi", hue: "clay", bevel: 0.6 }) + k.faceTextSvg(k.sideMatrix([0, -35], 3.6, P, "left"), name, { size: 14, tone: "hi", anchor: "middle" })
  + L([-10.5, 0, 10.5].map((x) => k.lineOnTop([x, -59], [x, -35], 17, P)).join("") + [-51, -43].map((y) => k.lineOnTop([-21, y], [21, y], 17, P)).join(""), { tone: "faint" });
const GUIDE = [-25.5, 25.5].map((x) => K.post(x, -47, 1.9, CASE, 28, { crease: "none" }) + K.post(x, -47, 3, CASE + 28, 2.4, { tone: "hi" })), CART = ["W1", "W2"].map(cartridge);
/** GELU: its real curve on a plate, with a bead that runs along it. */
const phi = (v: number) => { const q = 1 / (1 + 0.2316419 * Math.abs(v)), d = 0.3989423 * Math.exp((-v * v) / 2) * q * (0.3193815 + q * (-0.3565638 + q * (1.781478 + q * (-1.821256 + q * 1.330274)))); return v > 0 ? 1 - d : d; };
const bend = (v: number) => K.at([mouth(1) + v * 8.4, -40, CASE + 11 + v * phi(v) * 7.2]);
const CURVE = K.slab(box(mouth(1) - 27, -49, 54, 12, 1.4), CASE, 3) + K.slab(box(mouth(1) - 25, -45, 50, 5, 1), CASE + 3, 32, { tone: "hi" }) + L(K.pane("left", -40, mouth(1) - 22.4, mouth(1) + 22.4, CASE + 5.6, CASE + 32.4), { tone: "faint" })
  + L(k.segment([mouth(1) - 22.4, -40, CASE + 11], [mouth(1) + 22.4, -40, CASE + 11], P), { tone: "lo" }) + `<path class="iso-line" data-tone="hi" data-free="both" d="${k.pathOf(Array.from({ length: 41 }, (_, i) => bend(-2.66 + (i * 5.32) / 40)))}" style="stroke-width:2"/>`;
/** Add: two hoppers, one for each input, and a plunger in each. */
const HOPPER = [-13, 13].map((x) => K.post(mouth(3) + x, -47, 8, CASE, 6) + K.post(mouth(3) + x, -47, 11, CASE + 6, 9, { tone: "hi" }) + `<path class="iso-hole" d="${k.ring(mouth(3) + x, -47, 8.4, CASE + 15, P, 32)}"/>`);
const PLUNGER = ["ochre", "blue"].map((hue, i) => K.post(mouth(3) + [-13, 13][i], -47, 2, 0, 12, { crease: "none" }) + K.post(mouth(3) + [-13, 13][i], -47, 5.4, 12, 3.4, { tone: "hi", hue: hue as Hue }));

/* The gauge: nine cells of 4 KB, and a rider that stays at the highest level reached. */
const GX = 136, GY = -52, CELL = 9.6, GZ = 12;
const GAUGE = (() => {
  const foot = box(GX - 6, GY - 8, 38, 30, 3), col = box(GX, GY, 22, 12, 1.6);
  return K.slab(foot, 0, 6, { tone: "hi" }) + k.corners(foot, 4).map(([x, y]) => K.screw(x, y, 6, 1.1)).join("") + K.slab(col, 6, 9 * CELL + 10, { tone: "hi", bevel: 0.6 });
})();
const level = (n: number) => Array.from({ length: 9 }, (_, i) => window_(K.pane("left", GY + 12, GX + 3, GX + 19, GZ + i * CELL, GZ + (i + 1) * CELL - 1.4), i < n - 0.5 ? "ochre" : undefined).replace("38%", "85%")).join("");
const LEVEL = Array.from({ length: 10 }, (_, n) => level(n));
const RIDER = K.slab(box(GX - 2, GY + 12, 26, 2.4, 0.6), -1.4, 2.8, { tone: "hi", lit: true, bevel: 0 }) + K.slab(box(GX + 22, GY - 1, 4, 15.4, 0.8), -3, 6, { tone: "hi", lit: true, bevel: 0 });

/** A box of 4 KB: coloured when it is stored, plain and lower when it is a copy on its way to a station. `front` hides what is still inside the station. */
const crate = (x: number, y: number, h: number, hue?: Hue) => { const back = Math.max(FACE + 0.2, y - BD / 2), d = y + BD / 2 - back; return d < 0.4 || h < 0.3 ? "" : K.slab(box(x - BW / 2, back, BW, d, Math.min(1.4, d / 3)), TOP, h, { tone: "hi", hue, bevel: 0 }); };
const letter = (x: number, y: number, h: number, q: Tensor) => k.faceTextSvg(k.sideMatrix([x, y + BD / 2], TOP + h - 14, P, "left"), q, { size: 17, tone: "hi", anchor: "middle" });
const copyLetter = (x: number, y: number, q: Tensor) => k.faceTextSvg(k.topMatrix([x, y + 5], TOP + COPY, P), q, { size: 17, tone: "hi", anchor: "middle" });

const NOTE_Y = K.at([mouth(3) - 13, -47, CASE + 32])[1];
const list = (q: string[]) => q.join(" and ");
export function CounterSpace() {
  const [move, setMove] = useState({ from: 0, to: 0, ms: 0, key: 0 });
  const t = useClip(move.key, move.ms), busy = t < 1, step = move.to;
  const jump = (to: number, ms = 0) => setMove({ from: ms ? step : to, to, ms, key: move.key + 1 });
  // which step is running, and how far along it is
  let j = step, now = 0;
  if (busy) { now = t * PLAN.slice(move.from, move.to).reduce((a, p) => a + p.total, 0); j = move.from; while (j < move.to - 1 && now >= PLAN[j].total) now -= PLAN[j++].total; }
  const plan = busy ? PLAN[j] : null, s = busy ? STEPS[j] : null, sink = plan ? stage(now, plan.sink, plan.sink + SINK) : 0;
  const items: { key: string; z: number; art: string; count: number }[] = [];
  const put = (key: string, x: number, y: number, art: string, count: number) => items.push({ key, z: k.depthOf([x, y, 0], P), art, count });
  for (const q of ALIVE[j]) for (const slot of SLOTS[q]) {
    const down = s?.done.includes(q) ? sink : 0, h = BH * (1 - down);
    if (down < 0.99) put(`${q}${slot}`, slotX(slot), SHELF, crate(slotX(slot), SHELF, h, HUE[q]) + (down < 0.24 ? letter(slotX(slot), SHELF, h, q) : ""), down < 0.5 ? 1 : 0);
  }
  if (plan) {
    for (const m of plan.ins) { const d = now - m.at; if (d > 0 && d < m.d) { const [x, y] = along(m.slot, j, d); put(`in${m.q}${m.slot}`, x, y - 0.5, crate(x, y, d < BD ? 0 : COPY) + (y - 9 > FACE && d >= BD ? copyLetter(x, y, m.q) : ""), 0); } }
    for (const m of plan.outs) { const d = Math.min(m.d, now - m.at); if (d > 0) { const [x, y] = along(m.slot, j, m.d - d); put(`out${m.slot}`, x, y, crate(x, y, BH, HUE[m.q]) + (y + BD / 2 > FACE + 1 ? letter(x, y, BH, m.q) : ""), d >= m.d ? 1 : 0); } }
  }
  items.sort((a, b) => a.z - b.z);
  const used = items.reduce((a, q) => a + q.count, 0), peak = Math.max(PEAK[plan && now >= plan.landed ? j + 1 : j], used);
  const working = plan && now > plan.fed - 30 && now < plan.made + 10 ? Math.sin(Math.min(1, Math.max(0, (now - plan.fed + 30) / (WORK + 40))) * Math.PI * 2 - Math.PI / 2) / 2 + 0.5 : 0;
  const press = (q: number) => (j === q ? working : 0);
  const REST = [
    <><b>x is on the counter: 4 KB.</b> It holds 4 tokens × 512 numbers × 2 bytes, and the signs show what each station reads and makes.</>,
    <><b>After MatMul: x and h, 20 KB.</b> h needs four boxes, and x must stay because Add will read it at the end.</>,
    <><b>After GELU: x and g, 20 KB.</b> While GELU ran, h and g were both here with x, and that took 36 KB.</>,
    <><b>After the second MatMul: x and z, 8 KB.</b> z sits in a place that h used before, and x is still waiting.</>,
    <><b>After Add: only y, 4 KB.</b> x could go at last, and the most at any moment was 36 KB (weights not counted).</>,
  ];
  const say = !plan || !s ? REST[step]
    : now < plan.fed ? <><b>{s.name} reads {list(s.reads)}.</b> White copies ride in, and the stored boxes stay where they are.</>
    : now < plan.landed ? <><b>{s.name} makes {s.makes}.</b> {s.reads.length > 1 ? "Its inputs" : "Its input"} must stay on the counter while the station works.</>
    : s.done.length ? <><b>{list(s.done)} {s.done.length > 1 ? "have" : "has"} no reader left.</b> The space can be used again.</>
    : <><b>x stays.</b> A later station still has to read it.</>;
  const next = step < 4 ? PLAN[step].total * 6.2 : 0;
  return (
    <Plate title="Results wait until their last reader"
      controls={<><Btn main disabled={busy || step > 3} onClick={() => jump(step + 1, Math.min(6000, next))}>Next step</Btn><Btn disabled={busy || step === 0} onClick={() => jump(step - 1)}>Back</Btn><Btn disabled={busy || step > 3} onClick={() => jump(4, 6000)}>Run all</Btn><Btn disabled={busy || step === 0} onClick={() => jump(0)}>Start over</Btn></>}
      say={say}>
      <Scene w={W} h={H} label={`A line of four stations: MatMul reads x and makes h, GELU reads h and makes g, MatMul reads g and makes z, Add reads z and x and makes y. ${step} of 4 steps done. On the counter: ${list(ALIVE[step])}, ${boxes(ALIVE[step]) * KB} KB. Most so far: ${PEAK[step] * KB} KB.`}>
        {(f) => <>
          <Art html={BACK} />
          {STEPS.map((_, q) => <g key={q}><Art html={STATION[q][+(busy && q === j)]} />
            {q % 2 === 0 && <><g transform={k.translateAlong(P, [mouth(q), 0, 0])}><Art html={GUIDE[0]} /></g><Art html={CART[q / 2]} transform={k.translateAlong(P, [mouth(q), 0, CASE + 8 - 7 * press(q)])} /><g transform={k.translateAlong(P, [mouth(q), 0, 0])}><Art html={GUIDE[1]} /></g></>}
            {q === 1 && <><Art html={CURVE} /><circle cx={bend(-2.4 + 4.8 * press(1))[0]} cy={bend(-2.4 + 4.8 * press(1))[1]} r={4.4} fill="var(--ochre)" stroke="var(--ink)" strokeWidth={0.9} /></>}
            {q === 3 && [0, 1].map((i) => <g key={i}><Art html={HOPPER[i]} /><Art html={PLUNGER[i]} transform={k.translateAlong(P, [0, 0, CASE + 15 - 6 * press(3)])} /></g>)}</g>)}
          <Art html={GAUGE} /><Art html={LEVEL[used]} /><Art html={RIDER} transform={k.translateAlong(P, [0, 0, GZ + peak * CELL - 0.7])} />
          <Art html={COUNTER} />
          {items.map((q) => <Art key={q.key} html={q.art} />)}
          <Name at={[630, NOTE_Y]} a="end" f={f} dy={-30} c="var(--ochre)">Most: {peak * KB} KB</Name>
          <Name at={[630, NOTE_Y]} a="end" f={f} dy={-12}>Now: {used * KB} KB</Name>
          <Name at={[14, K.at([slotX(0), 66, -16])[1]]} a="start" f={f} dy={30} c={step < 4 || busy ? "var(--ink-blue)" : undefined}>{step === 4 && !busy ? "x is gone" : "x waits for Add"}</Name>
          <Name at={K.at([60, 66, -16])} f={f} dy={24}>One box: 4 KB</Name>
        </>}
      </Scene>
    </Plate>
  );
}
