"use client";
/** The memory hierarchy as a street of stores: a palm-size tray beside the arithmetic unit, then ever larger stores farther along the track. */
import { useState } from "react";
import { Btn, Choice, Plate, Stats } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S } from "@/components/iso/parts";
import type { Plan, Point3 } from "@/components/iso/iso-kit";

/* The chapter's own numbers. `ns` is the one value the runner is timed with; `spot` is the store that stands for the level. */
type Level = { name: string; short: string; size: string; lat: string; bw: string; note: string; ns: number; spot: number; how?: string };
const CPU: Level[] = [
  { name: "Registers", short: "Registers", size: "a few KB per core", lat: "< 1 ns (same tick)", bw: "huge", note: "They hold the numbers the arithmetic unit is using right now.", ns: 0.3, spot: 0 },
  { name: "L1 cache", short: "L1", size: "~48 KB data per core", lat: "~1 ns (4–5 ticks)", bw: "hundreds of GB/s per core", note: "Tiny, private to each core, built from fast SRAM.", ns: 1, spot: 1 },
  { name: "L2 cache", short: "L2", size: "~1–2 MB per core", lat: "~3–4 ns", bw: "~100+ GB/s per core", note: "Larger, still private to a core.", ns: 4, spot: 2 },
  { name: "L3 cache", short: "L3", size: "~32–128 MB, shared", lat: "~10–15 ns", bw: "shared by all cores", note: "Shared by all cores on the chip.", ns: 12, spot: 3 },
  { name: "DRAM (DDR5)", short: "DRAM", size: "16–256 GB", lat: "~80–100 ns", bw: "~60–100 GB/s (desktop)", note: "The main memory, on separate chips on the motherboard.", ns: 90, spot: 4 },
  { name: "SSD", short: "SSD", size: "1–8 TB", lat: "~50–100 µs", bw: "~7–14 GB/s (NVMe)", note: "Storage that survives power off. Models are loaded from here once.", ns: 80000, spot: 5 },
];
const TICKS = (n: number) => `The runner is timed with ${n === 1 ? "1 tick" : `${n} ticks`} of 0.5 ns.`;
const GPU: Level[] = [
  { name: "Registers", short: "Registers", size: "256 KB per SM (33 MB total)", lat: "same tick", bw: "huge", note: "Each of the 132 SMs (GPU cores) has its own big set of registers.", ns: 0.5, spot: 0, how: TICKS(1) },
  { name: "L1 / shared memory", short: "L1", size: "256 KB per SM", lat: "~tens of ticks", bw: "tens of TB/s total", note: "Inside each SM: part cache, part workspace that the programmer controls.", ns: 15, spot: 1, how: TICKS(30) },
  { name: "L2 cache", short: "L2", size: "50 MB, shared", lat: "~hundreds of ticks", bw: "several TB/s", note: "Shared by all SMs.", ns: 150, spot: 2, how: TICKS(300) },
  { name: "HBM3", short: "HBM3", size: "80 GB", lat: "~500+ ns", bw: "3.35 TB/s", note: "Stacks of DRAM placed right beside the GPU chip, in the same package.", ns: 500, spot: 4 },
  { name: "CPU memory over PCIe", short: "CPU memory", size: "up to TBs", lat: "~µs", bw: "~64 GB/s (PCIe 5 x16)", note: "The computer's main memory. The GPU can reach it, but it is about 50× slower than HBM.", ns: 1000, spot: 5 },
];
/** The stated rule: the hand starts at 0.1 ns and needs one second for every ten times longer. */
const secondsOf = (ns: number) => 1 + Math.log10(ns);
const read = (ns: number) => (ns >= 1000 ? `${+(ns / 1000).toPrecision(2)} µs` : `${+ns.toPrecision(ns < 1 ? 1 : 2)} ns`);

const W = 640, H = 404;
const BENCH = box(-204, -68, 414, 116, 8), FRONT = 2, DECK = 9;
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-150, -52, 132], [153, -26, 104]], W, H, { pad: 8, headroom: 6, azimuth: 60 });
const K = kit(P);
const TABLE_X = -174, PRESS_Y = -14;
const STORES = [{ x: -136, w: 17, d: 17, h: DECK }, { x: -106, w: 24, d: 22, h: 30 }, { x: -70, w: 33, d: 27, h: 42 }, { x: -22, w: 46, d: 34, h: 56 }, { x: 45, w: 66, d: 46, h: 70 }, { x: 149, w: 106, d: 58, h: 76 }];
const planOf = (i: number, r = 1.2): Plan => { const s = STORES[i]; return box(s.x - s.w / 2, FRONT - s.d, s.w, s.d, r); };
const face = (a: number, b: number, z0: number, z1: number, tone = "mid", fill = "") => `<path d="${K.pane("left", FRONT, a, b, z0, z1)}" class="iso-line" data-tone="${tone}"${fill ? ` style="fill:${fill}"` : ""}/>`;
const hatch = (x: number, half = 6.5) => face(x - half - 1.8, x + half + 1.8, DECK - 2, DECK + 11.5, "hi", "var(--card)") + `<path class="iso-hole" d="${K.pane("left", FRONT, x - half, x + half, DECK, DECK + 9.5)}"/>`;
const pull = (x: number, z: number, w = 6) => K.slab(box(x - w / 2, FRONT, w, 1.8, 0.4), z, 1.6, { tone: "hi", bevel: 0 });
const vents = (x: number, z: number, w: number, n = 4) => L(Array.from({ length: n }, (_, i) => K.pane("left", FRONT, x - w / 2, x + w / 2, z + i * 2.8, z + i * 2.8 + 1.2)).join(""), { tone: "lo" });

/** The six stores. `on` lights the one the reader picked. */
const store = (i: number, on: boolean) => {
  const { x, w, d, h } = STORES[i], plan = planOf(i), out: string[] = [], l = x - w / 2, r = x + w / 2, y0 = FRONT - d;
  if (i === 0) { // a palm-size tray on a short stand
    out.push(K.slab(box(x - 5, FRONT - 13, 10, 9, 1), 0, DECK - 3), K.slab(plan, DECK - 3, 2, { tone: "hi", lit: on, bevel: 0.4 }));
    out.push(K.slab(box(l, y0, w, 1.4, 0.4), DECK - 1, 3, { bevel: 0, lit: on }), K.slab(box(l, y0, 1.4, d, 0.4), DECK - 1, 3, { bevel: 0, lit: on }));
    for (const [a, b] of [[-4.5, -12], [1.5, -12], [-4.5, -6]]) out.push(K.slab(box(x + a, FRONT + b, 4, 4, 0.5), DECK - 1, 4, { tone: "hi", bevel: 0 }));
    return out.join("");
  }
  out.push(K.slab(k.insetPlan(plan, -1.6), 0, 3));
  if (i < 5) out.push(K.slab(plan, 3, h - 3, { tone: "hi", lit: on, bevel: 0.8 }), L(k.planOutline(k.insetPlan(plan, 2.4), h, P), { tone: "faint" }), ...k.corners(plan, 5).map(([a, b]) => K.screw(a, b, h, 1)));
  if (i === 1) { out.push(hatch(x, 5.5)); out.push(face(l + 2, r - 2, 21.6, 28.4), pull(x, 24)); }
  if (i === 2) { // cupboard: hatch below, two doors above
    out.push(hatch(x), face(l + 2.4, x - 0.6, 23, 39.4), face(x + 0.6, r - 2.4, 23, 39.4), pull(x - 3, 29, 1.8), pull(x + 3, 29, 1.8));
  }
  if (i === 3) { // a wall of drawers over the hatch
    out.push(hatch(x));
    for (let row = 0; row < 3; row++) for (let c = 0; c < 3; c++) { const a = l + 2.6 + c * 13.7; out.push(face(a, a + 12.7, 23 + row * 10.4, 32.4 + row * 10.4), pull(a + 6.35, 27 + row * 10.4, 4)); }
  }
  if (i === 4) { // store room: roller door, windows, a roof unit
    out.push(hatch(x), vents(x - 21, 8, 13), vents(x + 21, 8, 13));
    for (const c of [-21, 0, 21]) out.push(face(x + c - 8.5, x + c + 8.5, 30, 60, "mid"), L([36, 42, 48, 54].map((z) => k.segment([x + c - 8.5, FRONT, z], [x + c + 8.5, FRONT, z], P)).join(""), { tone: "faint" }));
    const unit = box(x - 16, y0 + 10, 28, 20, 1.5);
    out.push(K.slab(unit, h, 8, { tone: "hi" }), L(k.ring(x - 9, y0 + 20, 5, h + 8, P, 28) + k.ring(x + 5, y0 + 20, 5, h + 8, P, 28), { tone: "lo" }), D([[x - 9, y0 + 20], [x + 5, y0 + 20]].map(([a, b]) => K.at([a, b, h + 8])), { size: 0.8 }));
  }
  if (i === 5) { // depot: a long hall with a ridge roof and loading doors
    const F = G.frameOf([0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]), mid = FRONT - d / 2, ridge = h + 20;
    out.push(S(G.prismOf(F, [[y0, 3], [FRONT, 3], [FRONT, h], [mid, ridge], [y0, h]], l, r, P), { tone: "hi", crease: "lo", lit: on }));
    for (let a = l + 13; a < r - 6; a += 13.3) out.push(L(k.segment([a, FRONT, h], [a, mid, ridge], P), { tone: "faint" }));
    for (const c of [-34, 34]) out.push(face(x + c - 12, x + c + 12, 3, 36, "mid"), L([9, 15, 21, 27, 32].map((z) => k.segment([x + c - 12, FRONT, z], [x + c + 12, FRONT, z], P)).join(""), { tone: "faint" }));
    out.push(hatch(x)); for (let c = 0; c < 7; c++) out.push(face(l + 5 + c * 14, l + 15 + c * 14, 48, 62, "mid"), L(k.segment([l + 10 + c * 14, FRONT, 48], [l + 10 + c * 14, FRONT, 62], P), { tone: "faint" }));
    for (const c of [-28, 6]) out.push(K.slab(box(x + c, mid - 5, 14, 10, 1), ridge - 4, 9, { tone: "hi" }));
    out.push(L([14, 20, 26].map((q) => K.pane("right", r, mid - 8, mid + 8, h - q, h - q + 2.4)).join(""), { tone: "lo" }));
  }
  return out.join("");
};
const STORE = STORES.map((_, i) => [store(i, false), store(i, true)]);

const CLOCK: Point3 = [-150, -54, 102], R = 27, FACE = 7;
const DIAL = G.frameOf(CLOCK, [0, 1, 0], [1, 0, 0], [0, 0, -1]);
const angle = (s: number) => -2.35 + (4.7 * s) / 6; // six marks, one per second
const BACK = (() => {
  const [cx, cy, cz] = CLOCK, out = [K.bench(BENCH)];
  for (let x = -190; x <= 192; x += 15) out.push(K.slab(box(x, 9, 5, 26, 0.8), 0, 1.2, { tone: "lo", bevel: 0 }));
  for (const y of [12, 28]) out.push(K.slab(box(-196, y, 398, 3, 0.8), 1.2, 2.2, { bevel: 0.3 }));
  // the empty lot where a desktop CPU has its L3
  const lot = k.insetPlan(planOf(3), -1.6); out.push(L(k.planOutline(lot, 0, P) + k.planOutline(k.insetPlan(lot, 3), 0, P), { tone: "faint" }), ...k.corners(lot, 6).map(([x, y]) => K.screw(x, y, 0, 1.4)));
  // the clock on its post
  out.push(K.slab(box(cx - 11, cy - 9, 22, 20, 2.5), 0, 5), K.post(cx, cy, 3.2, 5, cz - R - 5, { crease: "none" }), K.post(cx, cy, 5, cz - R - 7, 4));
  out.push(S(G.disc(-3, FACE, R, DIAL, P, { bevel: 0.8 }), { tone: "hi", crease: "lo" }), L(G.circleOf(DIAL, FACE, R - 3.6, P), { tone: "mid" }));
  const at = (s: number) => angle(s) - Math.PI / 2;
  out.push(L(G.spokesOf(DIAL, FACE, R - 9, R - 3.6, 6, P, { from: at(0), to: at(6) }) + G.spokesOf(DIAL, FACE, R - 9, R - 3.6, 1, P, { from: at(6), to: at(6) + 0.01 }), { tone: "hi" }));
  for (let m = 0; m < 6; m++) for (const q of [2, 3, 5, 7]) { const a = at(m + Math.log10(q)); out.push(L(G.spokesOf(DIAL, FACE, R - 6, R - 3.6, 1, P, { from: a, to: a + 0.01 }), { tone: "lo" })); }
  out.push(K.post(cx, cy + 2, 3, cz + R - 0.5, 4), K.post(cx, cy + 2, 4.4, cz + R + 3, 2.6));
  return out.join("");
})();
const needle = (s: number) => { const a = angle(s), q = (r: number): Point3 => [CLOCK[0] + r * Math.sin(a), CLOCK[1] + FACE + 0.4, CLOCK[2] + r * Math.cos(a)];
  return `<path class="iso-line" data-tone="lit" data-free="start" d="${k.segment(q(-5), q(R - 8), P)}" style="stroke-width:2.6"/>` + S(G.disc(FACE, FACE + 1.6, 2.8, DIAL, P), { tone: "hi" }); };

/* The arithmetic unit: a bench press. Its red stamp comes down on whatever number is brought to it. */
const PRESS = (() => {
  const top = box(TABLE_X - 19, -44, 38, 46, 2), out: string[] = [];
  out.push(K.slab(k.insetPlan(top, 2.5), 0, 4), K.slab(top, 4, DECK - 4, { tone: "hi", bevel: 0.6 }), L(k.planOutline(box(TABLE_X - 9, PRESS_Y - 9, 18, 18, 1), DECK, P), { tone: "lo" }), ...k.corners(top, 4.5).map(([x, y]) => K.screw(x, y, DECK, 1.1)));
  return out.join("") + K.post(TABLE_X, -35, 6.5, DECK, 3) + K.post(TABLE_X, -35, 4.2, DECK + 3, 42, { crease: "none" });
})();
const HEAD = (() => { const h = box(TABLE_X - 11, -42, 22, 40, 3); return K.slab(h, 50, 13, { tone: "hi", bevel: 0.8 }) + L(k.planOutline(k.insetPlan(h, 3), 63, P), { tone: "faint" }) + K.post(TABLE_X, -32, 5, 63, 5) + K.post(TABLE_X, PRESS_Y, 3, 63, 7) + L(K.pane("right", TABLE_X + 11, -34, -10, 54, 59), { tone: "lo" }); })();
const stamp = (z: number) => K.slab(box(TABLE_X - 7, PRESS_Y - 7, 14, 14, 1.5), z, 6, { tone: "hi", hue: "clay", bevel: 0.4 }) + K.post(TABLE_X, PRESS_Y, 3, z + 6, 50 - z - 6, { crease: "none" });

/** The runner rides a small cart. The item sits in front, at `ITEM` from the cart's middle. */
const ITEM = 7, HEAD_R = (Math.hypot(...(k.axisVector(P, [0, 0, 1]) as [number, number])) * 5).toFixed(1);
const CART = (() => {
  const out: string[] = [], deck = box(-17, 9.5, 33, 24, 2);
  for (const y of [13, 29.5]) for (const x of [-10, 9]) out.push(S(G.disc(-1.4, 1.4, 2.4, G.frameOf([x, y, 5.6], [0, 1, 0], [1, 0, 0], [0, 0, -1]), P), { tone: "mid" }));
  out.push(K.slab(deck, 6, DECK - 6, { tone: "hi", bevel: 0.4 }), L(k.planOutline(box(ITEM - 6, 14.5, 13, 13, 1), DECK, P), { tone: "faint" }));
  out.push(K.post(-9, 21, 4.6, DECK, 2), K.post(-9, 21, 3.6, DECK + 2, 9, { crease: "none" }), K.post(-9, 21, 4.4, DECK + 11, 3));
  const [x, y] = K.at([-9, 21, DECK + 18.5]);
  return out.join("") + `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${HEAD_R}" class="iso-line" data-tone="hi" style="fill:var(--card)"/>`;
})();
const CUBE = 9, cube = (y0: number, y1: number) => K.slab(box(-CUBE / 2, y0, CUBE, y1 - y0, 0.8), 0, CUBE, { tone: "hi", hue: "ochre", bevel: 0 });
const WHOLE = cube(-CUBE / 2, CUBE / 2);
const PRESSING = 0.55; // seconds after the clock stops, when the stamp comes down

export function NearOrBig() {
  const [chip, setChip] = useState<"cpu" | "gpu">("gpu");
  const [pick, setPick] = useState(3);
  const [go, setGo] = useState(0);
  const [fresh, setFresh] = useState(true); // no trip made yet on this chip
  const list = chip === "cpu" ? CPU : GPU, lv = list[pick], T = secondsOf(lv.ns), all = T + PRESSING;
  const t = useClip(go, all * 1000), busy = t < 1, s = Math.min(T, t * all), u = s / T, store0 = STORES[lv.spot];
  const send = (i: number) => { if (busy) return; setPick(i); setFresh(false); setGo(go + 1); };
  const swap = (v: "cpu" | "gpu") => { if (busy) return; setChip(v); setPick(v === "cpu" ? 4 : 3); setFresh(true); };
  // out, load, back, unload: the shares of the trip are the same for every store
  const far = store0.x - ITEM, near = TABLE_X - ITEM, x = fresh ? near : near + (far - near) * (stage(u, 0, 0.42) - stage(u, 0.55, 0.92));
  const load = stage(u, 0.42, 0.55), drop = stage(u, 0.92, 1), hit = busy && !fresh ? stage(t * all, T, T + 0.22) - stage(t * all, T + 0.3, all) : 0;
  const inY = lv.spot ? FRONT - CUBE / 2 - 0.5 : FRONT - 8.5, y = load < 1 ? inY + (21 - inY) * load : 21 + (PRESS_Y - 21) * drop;
  const item = fresh || load <= 0.02 ? null : load < 1
    ? <Art html={cube(lv.spot ? Math.max(FRONT, y - CUBE / 2) - y : -CUBE / 2, CUBE / 2)} transform={k.translateAlong(P, [store0.x, y, DECK])} />
    : <Art html={WHOLE} transform={k.translateAlong(P, [x + ITEM, y, DECK])} />;
  const onTable = drop > 0.4, shown = fresh ? null : busy && u < 1 ? read(10 ** (s - 1)) : read(lv.ns);
  const top: Point3 = [store0.x, FRONT - store0.d / 2, store0.h + (lv.spot === 5 ? 28 : lv.spot === 4 ? 17 : lv.spot === 0 ? 6 : 0)];
  return (
    <Plate title="Near is tiny, far is slow"
      controls={<><Choice value={chip} onChange={swap} options={[{ value: "cpu", label: "Desktop CPU" }, { value: "gpu", label: "H100 GPU" }]} />
        <div className="flex w-full flex-wrap items-center gap-2"><span className="text-[0.95rem] text-ink">Fetch from:</span>{list.map((l, i) => <Btn key={l.name} on={i === pick} disabled={busy} label={`Fetch from ${l.name}`} onClick={() => send(i)}>{l.short}</Btn>)}</div></>}
      say={fresh ? <><b>{lv.name}.</b> {lv.note} Pick a store, and the runner brings one number from it to the arithmetic unit.{chip === "gpu" && " This chip has no L3, so that lot is empty."}</>
        : busy ? <><b>Fetching from {lv.name}.</b> The arithmetic unit waits. Watch the clock: each long mark is 10 times more time than the one before.</>
        : <><b>{lv.name}: {lv.lat}.</b> {lv.note} {lv.how ?? `The runner is timed with ${read(lv.ns)}.`} That is {T.toFixed(1)} s here: 1 s for 1 ns (a billionth of a second), and 1 s more for each 10 times longer. Sizes and distances are not to scale. The real sizes range about a billion to one.</>}>
      <Scene w={W} h={H} label={`A track with an arithmetic unit at one end and ${list.length} stores along it, each bigger and farther than the one before. Chosen: ${lv.name}, ${lv.size}, ${lv.lat}. ${busy ? "The runner is on its way." : fresh ? "The runner waits at the arithmetic unit." : "The number has arrived."}`}>
        {(f) => <>
          <Art html={BACK} /><Art html={needle(fresh ? 0 : s)} />
          <Art html={PRESS} />{onTable && item}<Art html={stamp(+(34 - 15.5 * hit).toFixed(1))} /><Art html={HEAD} />
          {STORES.map((_, i) => { const at = list.findIndex((l) => l.spot === i); return at < 0 ? null : <g key={i} onClick={() => send(at)} style={{ cursor: "pointer" }}><Art html={STORE[i][+(at === pick)]} /></g>; })}
          {!onTable && load < 1 && item}
          <Art html={CART} transform={k.translateAlong(P, [x, 0, 0])} />
          {!onTable && load >= 1 && item}
          <Name at={K.at(top)} f={f} dy={-12} a={lv.spot < 2 ? "start" : "middle"} c="var(--ochre)">{lv.short}</Name>
          <Name at={K.at([CLOCK[0] + R + 5, CLOCK[1], CLOCK[2] + 14])} f={f} a="start">{shown ?? "Clock"}</Name>
          <Name at={K.at([-196, 48, -16])} f={f} dy={29} a="start" c="var(--clay)">Arithmetic unit</Name>
        </>}
      </Scene>
      <Stats items={[["Size", lv.size], ["Latency (the wait)", lv.lat], ["Bandwidth (the flow)", lv.bw]]} />
    </Plate>
  );
}
