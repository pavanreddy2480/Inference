"use client";
/** Operator fusion as a two-level workshop: machines upstairs (the chip), a store in the cellar (main memory), and one slow goods lift between them. */
import { useState } from "react";
import { Btn, Plate, useEase } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S, type Hue } from "@/components/iso/parts";
import type { Flat, Point3 } from "@/components/iso/iso-kit";

const W = 640, H = 412;
const BENCH = box(-182, -60, 334, 132, 8);
const UP = 62, LOW = 3, HIGH = UP + 3, TOP = 146; // underside of the upper floor's track, crate levels, top of the lift
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-150, 10, TOP + 14], [142, -46, 146]], W, H, { pad: 12, headroom: 24, azimuth: 62 });
const K = kit(P);
const LANE = 25, ROW = -10, LIFT = -150, ROOM = [-75, 11, 97], WALL = [-32, 54], C = 11; // C is half a crate
const FLOOR = box(-124, -50, 266, 90, 2);

type Ware = "x" | "h" | "g";
const HUE: Record<Ware, Hue> = { x: "blue", h: "ochre", g: "sage" };
const crate = (n: Ware) => K.slab(box(-C, -C, 2 * C, 2 * C, 0.8), 0, 22, { tone: "hi", hue: HUE[n], bevel: 0.5 })
  + L(K.pane("left", C, -C + 2, C - 2, 2, 20), { tone: "faint" }) + k.faceTextSvg(k.sideMatrix([0, C], 6.4, P, "left"), n, { size: 20, tone: "hi", anchor: "middle" });
const CRATE = { x: crate("x"), h: crate("h"), g: crate("g") };
const BAY: Record<Ware, number> = { x: ROOM[0], h: ROOM[1], g: ROOM[2] };

const rollers = (x0: number, x1: number, y0: number, y1: number, z: number, step = 9) => {
  const out = [K.slab(box(x0, y0, x1 - x0, y1 - y0, 0.8), z, 3, { bevel: 0 })], lines: string[] = [];
  for (let x = x0 + step; x < x1 - 2; x += step) lines.push(k.lineOnTop([x, y0], [x, y1], z + 3, P));
  return out.join("") + L(lines.join(""), { tone: "faint" });
};
const BACK = K.bench(BENCH);
/** The lift: a pit frame, two rear guide posts and the counterweight's rail. The two near posts and the crown come last. */
const post = (x: number, y: number) => K.slab(box(x - 5, y - 5, 10, 10, 1.4), 0, 4) + K.post(x, y, 2.4, 4, TOP - 4, { crease: "none" }) + K.post(x, y, 3.6, UP - 2, 5);
const REAR = K.slab(box(LIFT - 24, LANE - 22, 48, 44, 2), 0, 1) + post(LIFT - 18, LANE - 17) + post(LIFT + 18, LANE - 17);
const NEAR = post(LIFT - 18, LANE + 17) + post(LIFT + 18, LANE + 17);
const DRUM = G.frameOf([LIFT, LANE - 6, TOP + 9], [0, 1, 0], [1, 0, 0], [0, 0, -1]);
const CROWN = K.slab(box(LIFT - 23, LANE - 22, 46, 44, 2), TOP, 5, { tone: "hi" }) + k.corners(box(LIFT - 23, LANE - 22, 46, 44, 2), 5).map(([x, y]) => K.screw(x, y, TOP + 5, 1.4)).join("")
  + K.slab(box(LIFT - 9, LANE - 11, 18, 4, 1), TOP + 5, 9) + S(G.disc(0, 11, 7, DRUM, P, { bevel: 0.5 }), { tone: "hi" }) + S(G.disc(11, 13, 3, DRUM, P), { tone: "mid" });
const CAGE = K.slab(box(LIFT - 14, LANE - 14, 28, 28, 1), -2, 2, { tone: "hi", lit: true, bevel: 0 }) + K.slab(box(LIFT - 14, LANE - 14.5, 28, 2.5, 0.6), 0, 31, { tone: "hi" })
  + L([9, 20].map((z) => K.pane("left", LANE - 12, LIFT - 11, LIFT + 11, z, z + 8)).join(""), { tone: "faint" }) + K.post(LIFT, LANE - 13, 2.6, 31, 3);

const CELLAR = (() => {
  const back = box(-124, -50, 266, 6, 1), out = [K.slab(back, 0, UP - 4, { tone: "hi", bevel: 0 })], bricks: string[] = [];
  for (let r = 0; r < 5; r++) for (let i = 0; i < 9; i++) if ((r * 5 + i * 3) % 4 === 0) { const x = -118 + i * 28 + (r % 2) * 14; bricks.push(K.pane("left", -44, x, x + 18, 6 + r * 10, 13 + r * 10)); }
  out.push(L(bricks.join(""), { tone: "faint" }), rollers(-130, 124, LANE - 13, LANE + 13, 0, 11));
  for (const n of ["x", "h", "g"] as Ware[]) { // a pallet for each tensor, joined to the lane
    const x = BAY[n]; out.push(K.slab(box(x - 17, ROW - 17, 34, 38, 1), 0, 3, { tone: "hi", bevel: 0 }), L(k.planOutline(box(x - 13, ROW - 13, 26, 26, 1), 3, P), { tone: "lo" }), D(k.corners(box(x - 17, ROW - 17, 34, 30, 1), 2).map(([a, b]) => K.at([a, b, 3])), { size: 0.6 }));
  }
  return out.join("");
})();
const COLUMNS = [-117, 54, 136].map((x) => K.post(x, 37, 4.2, 0, 2.4) + K.post(x, 37, 2.6, 2.4, UP - 8, { crease: "none" }) + K.post(x, 37, 4.2, UP - 7, 3)).join("");
const DECK = K.slab(FLOOR, UP - 4, 4, { tone: "hi", bevel: 0.8 }) + k.corners(FLOOR, 4).map(([x, y]) => K.screw(x, y, UP, 1.3)).join("") + rollers(-124, 124, LANE - 13, LANE + 13, UP, 11);

/* Three presses. The column stands behind the crate and the head reaches over it. */
const LABEL = ["MatMul", "GELU", "Next"];
const BODY = ROOM.map((x) => {
  const out = [K.slab(box(x - 29, -46, 58, 57.8, 1), UP, 3, { bevel: 0 }), K.slab(box(x - 20, -45, 40, 17, 2), HIGH, 44, { tone: "mid" })];
  out.push(L([8, 14, 20].map((z) => K.pane("left", -28, x - 12, x + 12, HIGH + z, HIGH + z + 2.4)).join(""), { tone: "lo" }), D([-16, 16].flatMap((q) => [5, 38].map((z) => K.at([x + q, -28, HIGH + z]))), { size: 0.6 }));
  return out.join("");
});
const HEAD = ROOM.map((x, i) => {
  const plan = box(x - 33, -44, 66, 50, 2), z = HIGH + 32, out = [K.slab(box(x - 13, -22, 26, 24, 1), z, 6, { tone: "hi", hue: i === 0 ? "clay" : undefined, bevel: 0 }), K.slab(plan, z + 6, 24, { tone: "hi", bevel: 0.8 })], top = z + 30;
  out.push(k.faceTextSvg(k.sideMatrix([x, 6], z + 12, P, "left"), LABEL[i], { size: 15.5, tone: "hi", anchor: "middle" }), ...k.corners(plan, 4).map(([a, b]) => K.screw(a, b, top, 1.2)));
  if (i === 0) for (const y of [-36, -25, -14]) for (const q of [-22, -11, 0, 11]) out.push(K.slab(box(x + q + 1, y, 9, 9, 0.6), top, 5, { tone: "hi", hue: "clay", bevel: 0 })); // the weights
  if (i === 1) out.push(K.post(x, -20, 11, top, 2), K.knurled(x, -20, 9, top + 2, 6, 30), L(k.lineOnTop([x, -20], [x + 8, -24], top + 8, P), { tone: "hi", free: true }));
  if (i === 2) out.push(L([-34, -28, -22, -16, -10].map((y) => k.planOutline(box(x - 18, y, 36, 2.6, 1.2), top, P)).join(""), { tone: "lo" }));
  return out.join("");
});
const wall = (i: number, up: number) => up < 0.03 ? "" : K.slab(box(WALL[i] - 2, -47, 4, 57, 0.6), UP, 3 + 47 * up, { tone: "hi", bevel: 0 });
const WALL_2 = wall(1, 1);
/** The yoke that locks the two presses into one kernel when they are fused. */
const YOKE = K.slab(box(ROOM[0] + 26, -36, ROOM[1] - ROOM[0] - 52, 30, 1.6), HIGH + 62, 5, { tone: "hi", lit: true }) + [ROOM[0] + 30, ROOM[1] - 30].flatMap((x) => [-31, -11].map((y) => K.screw(x, y, HIGH + 67, 1.6))).join("");
const SOCKETS = K.slab(box(-14, 50, 140, 16, 2), 0, 3, { tone: "hi" }) + L([0, 1, 2, 3, 4].map((i) => k.ring(6 + i * 25, 58, 5.4, 3, P, 24)).join(""), { tone: "mid" });
const PEG = K.post(0, 58, 4.6, 3, 11, { hue: "ochre", tone: "hi" });

/* The work, trip by trip. `room` is the press at the top end of the ride. */
type Trip = { read: boolean; n: Ware; room: number; long: number; now: string; then: string };
const LOAD: Trip = { read: true, n: "x", room: 0, long: 1, now: "Read x.", then: "x came up from the store, and MatMul turned it into h." };
const LAST: Trip[] = [
  { read: false, n: "g", room: 1, long: 1, now: "Write g.", then: "The kernel is finished, so its result g went down to the store." },
  { read: true, n: "g", room: 2, long: 1, now: "Read g.", then: "The next kernel fetched g." },
];
const TRIPS: Record<"apart" | "fused", Trip[]> = {
  apart: [LOAD, { read: false, n: "h", room: 0, long: 1, now: "Write h.", then: "The MatMul kernel is finished, so h went down to the store." }, { read: true, n: "h", room: 1, long: 1, now: "Read h.", then: "The same h came straight back up, and GELU turned it into g." }, ...LAST],
  fused: [{ ...LOAD, long: 1.5, then: "x came up, MatMul turned it into h, and h slid straight on to GELU, which turned it into g." }, ...LAST],
};
const along = (path: Point3[], p: number): Point3 => {
  const len = path.slice(1).map((q, i) => Math.hypot(q[0] - path[i][0], q[1] - path[i][1])); let d = p * len.reduce((a, b) => a + b, 0), i = 0;
  while (i < len.length - 1 && d > len[i]) d -= len[i++];
  const s = Math.min(1, d / len[i]); return path[i].map((v, j) => +(v + (path[i + 1][j] - v) * s).toFixed(2)) as Point3;
};
/** Everything that moves, after `u` trips (2.4 is 40% into the third). */
function sceneAt(mode: "apart" | "fused", u: number) {
  const list = TRIPS[mode], i = Math.min(list.length - 1, Math.floor(u)), q = Math.min(1, u - i), trip = list[i], begun = u > 0;
  const kept: Ware[] = ["x"]; list.forEach((a, j) => { if (!a.read && (j < i || (j === i && q >= 0.98))) kept.push(a.n); });
  const press = [0, 0, 0];
  if (!begun) return { kept, cage: LOW, crate: null, press };
  const p = q * trip.long, bay: Point3[] = [[BAY[trip.n], ROW, LOW], [BAY[trip.n], LANE, LOW], [LIFT, LANE, LOW]], x = ROOM[trip.room], desk: Point3[] = [[x, ROW, HIGH], [x, LANE, HIGH], [LIFT, LANE, HIGH]];
  let at: Point3, n = trip.n, cage: number;
  const ride = (r: number) => Math.min(1, Math.max(0, r)); // the lift moves at one steady, slow pace
  if (trip.read) {
    cage = LOW + (HIGH - LOW) * ride((p - 0.14) / 0.5);
    at = p < 0.14 ? along(bay, stage(p, 0, 0.14)) : p < 0.64 ? [LIFT, LANE, cage] : along([...desk].reverse(), stage(p, 0.64, 0.82));
    if (trip.room < 2) { press[trip.room] = stage(p, 0.82, 0.89) - stage(p, 0.91, 0.98); if (p >= 0.9) n = trip.n === "x" ? "h" : "g"; }
    if (trip.long > 1 && p > 0.98) { at = [x + (ROOM[1] - x) * stage(p, 0.98, 1.24), ROW, HIGH]; press[1] = stage(p, 1.28, 1.36) - stage(p, 1.39, 1.47); if (p >= 1.375) n = "g"; }
  } else {
    cage = HIGH - (HIGH - LOW) * ride((p - 0.2) / 0.5);
    at = p < 0.2 ? along(desk, stage(p, 0, 0.18)) : p < 0.7 ? [LIFT, LANE, cage] : along([...bay].reverse(), stage(p, 0.7, 0.88));
  }
  return { kept, cage: +cage.toFixed(2), crate: { at, n }, press };
}

export function FusedFloor() {
  const [mode, setMode] = useState<"apart" | "fused">("apart");
  const [leg, setLeg] = useState({ from: 0, to: 0, ms: 0, key: 0 });
  const t = useClip(leg.key, leg.ms), busy = t < 1, list = TRIPS[mode], n = list.length;
  const [join] = useEase([mode === "fused" ? 1 : 0], 800);
  // spread the clip over the trips by how long each one takes, so the lift has the same pace in every run
  const spans = list.slice(leg.from, leg.to).map((a) => a.long), total = spans.reduce((a, b) => a + b, 0);
  let u = leg.to; if (busy) { let d = t * total, i = 0; while (i < spans.length - 1 && d > spans[i]) d -= spans[i++]; u = leg.from + i + Math.min(0.9999, d / spans[i]); }
  const s = sceneAt(mode, u), trips = busy ? Math.floor(u) + 1 : leg.to, ended = !busy && leg.to === n;
  const run = (from: number, to: number, pace: number) => setLeg({ from, to, ms: Math.round(pace * list.slice(from, to).reduce((a, b) => a + b.long, 0)), key: leg.key + 1 });
  const pick = (m: "apart" | "fused") => { setMode(m); setLeg({ from: 0, to: 0, ms: 0, key: leg.key + 1 }); };
  const c = s.crate, below = c && c.at[2] < HIGH - 0.01, onLane = c && !below && c.at[1] > 8, room = c && !below && !onLane ? (c.at[0] + C > WALL[1] ? 2 : c.at[0] + C > WALL[0] - 3 ? 1 : 0) : -1;
  const goods = c && <Art html={CRATE[c.n]} transform={k.translateAlong(P, c.at)} />;
  const rope = k.segment([LIFT, LANE - 13, s.cage + 34], [LIFT, LANE - 13, TOP], P), trip = list[Math.max(0, trips - 1)];
  const on = (p: Flat | Point3, dy = 0): [number, number] => { const q = K.at([p[0], p[1], p[2] ?? 0]); return [q[0], q[1] + dy]; };
  return (
    <Plate title="Fused steps skip a slow round trip"
      controls={<>
        <Btn on={mode === "apart"} disabled={busy} onClick={() => pick("apart")}>Two kernels</Btn><Btn on={mode === "fused"} disabled={busy} onClick={() => pick("fused")}>Fused into one</Btn>
        <span className="basis-full" />
        <Btn main disabled={busy || leg.to === n} onClick={() => run(leg.to, leg.to + 1, 2300)}>Next trip</Btn><Btn disabled={busy} onClick={() => run(0, n, 1200)}>Run it all</Btn>
      </>}
      say={busy ? <><b>Trip {trips}. {trip.now}</b> {trip.read ? "The lift brings it up from main memory." : "The lift takes it down to main memory."} {trip.long > 1 ? "Then watch where it goes after the first press." : "Watch how long the ride takes next to the work of a press."}</>
        : ended ? mode === "apart" ? <><b>5 trips, and two of them were for h alone:</b> down to the store and straight back up. Now fuse the two kernels and run it again. (The weights need trips too, but they are not counted here.)</>
          : <><b>3 trips, and the answer g is the same.</b> The result h never left the chip, so its round trip is gone. (The weights need trips too, but they are not counted here.)</>
        : leg.to > 0 ? <><b>Trip {leg.to} of {n}: {trip.now.toLowerCase().replace(".", "")}.</b> {trip.then}</>
        : mode === "apart" ? <><b>MatMul and GELU are two kernels, so a wall stands between them.</b> Each kernel takes its input from the store and puts its result back there. Send the first trip.</>
        : <><b>MatMul and GELU are now one kernel.</b> The wall is gone, so a result can slide from one press to the other. Send the first trip.</>}>
      <Scene w={W} h={H} label={`A workshop on two levels. Upstairs, on the chip, are three presses: MatMul, GELU and the next kernel. Below is a store, main memory. One goods lift joins them. ${mode === "apart" ? "A wall separates MatMul and GELU." : "MatMul and GELU are joined into one kernel."} ${trips} of ${n} trips made. In the store: ${s.kept.join(", ")}.`}>
        {(f) => <>
          <Art html={BACK} /><Art html={REAR} />
          <path className="iso-line" data-tone="hi" d={rope} style={{ strokeWidth: 1.6 }} />
          <Art html={CAGE} transform={k.translateAlong(P, [0, 0, s.cage])} />
          <Art html={CELLAR} />{s.kept.map((w) => <Art key={w} html={CRATE[w]} transform={k.translateAlong(P, [BAY[w], ROW, LOW])} />)}
          {below && goods}<Art html={COLUMNS} /><Art html={DECK} />
          {[0, 1, 2].map((i) => <g key={i}><Art html={BODY[i]} />{room === i && goods}<Art html={HEAD[i]} transform={k.translateAlong(P, [0, 0, +(-9.4 * s.press[i]).toFixed(2)])} />
            {i === 0 && <Art html={wall(0, +(1 - join).toFixed(3))} />}{i === 1 && <Art html={WALL_2} />}</g>)}
          {join > 0.02 && <Art html={YOKE} opacity={join} transform={k.translateAlong(P, [0, 0, 26 * (1 - join)])} />}
          {onLane && goods}<Art html={NEAR} /><Art html={CROWN} />
          <Art html={SOCKETS} />{Array.from({ length: trips }, (_, i) => <Art key={i} html={PEG} transform={k.translateAlong(P, [6 + i * 25, 0, 0])} />)}
          <Name at={on([LIFT, LANE, TOP + 18])} f={f} dy={-8}>Goods lift</Name>
          <Name at={[628, on([ROOM[2], -46, HIGH + 62])[1]]} f={f} a="end" dy={-12}>On the chip</Name>
          <Name at={on([-60, 72, -16])} f={f} dy={24}>Main memory</Name>
          <Name at={on([60, 72, -16])} f={f} dy={24} c="var(--ochre)">Trips: {trips}</Name>
        </>}
      </Scene>
    </Plate>
  );
}
