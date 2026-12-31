"use client";
/** Amdahl's law as a ball machine: 95 balls leave by as many doors as there are workers, then 5 leave one by one through a single gate. */
import { useState } from "react";
import { Btn, Plate } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S, type Hue } from "@/components/iso/parts";
import type { Point3, SolidPaths } from "@/components/iso/iso-kit";

/* The job: 100 balls, one time unit of work each. 95 can be shared out, 5 must go in order. */
const SHARED = 95, ORDERED = 5, WORKERS = [1, 4, 16, 64], REPLAY = [6000, 4600, 4400, 4600];
const timeOf = (n: number) => ORDERED + SHARED / n, gain = (n: number) => (SHARED + ORDERED) / timeOf(n);

const W = 640, H = 392;
const BENCH = box(-154, -92, 314, 206, 8);
const CAB = box(-142, -82, 206, 56, 2), TOWER = box(86, -82, 26, 56, 2), TOP = 50, FACE = -26, R = 4;
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [CAB.x, CAB.y, TOP + 8], [TOWER.x + 26, TOWER.y, TOP + 12]], W, H, { pad: 12, headroom: 4, azimuth: 57, elevation: 36 });
const K = kit(P);
const sphereOf = (G as unknown as { sphereOf: (c: Point3, r: number, P: k.Projection, o: { steps: number }) => SolidPaths }).sphereOf;
const BALL = Object.fromEntries((["clay", "ochre"] as const).map((h) => [h, S(sphereOf([0, 0, 0], R, P, { steps: 24 }), { hue: h, tone: "hi" })])) as Record<Hue, string>;
const MID = K.at([0, 0, 0]).map((v) => +v.toFixed(2)); // a ball is drawn here, then moved
const HOLE = (d: string) => `<path class="iso-hole" d="${d}"/>`;

/* The 95 places on the roof, and the same 95 places in the tray. The front rows leave first and fill last. */
const COLS = 19, ROW = 5, STEP = 10.4;
const place = (i: number, y0: number, z: number): Point3 => [CAB.x + 9.4 + (i % COLS) * STEP, y0 + 7 + Math.floor(i / COLS) * STEP, z + R - 1];
const TRAY = box(CAB.x, -14, CAB.w, 56, 2), TZ = 4;
/* A door is a worker. Four rows of sixteen. */
const DOOR = { w: 8, h: 7.6 }, doorAt = (c: number, r: number) => ({ x: CAB.x + 9.3 + c * 12.5, z: 6 + r * 10.4 });
const doorOf = (n: number, j: number) => (n === 1 ? doorAt(7, 0) : n === 4 ? doorAt(13 - j * 4, 0) : doorAt(15 - (j % 16), Math.floor(j / 16)));
const isOpen = (n: number, c: number, r: number) => (n === 1 ? c === 7 && r === 0 : n === 4 ? c % 4 === 1 && r === 0 : n === 16 ? r === 0 : true);

const cups = (list: Point3[], z: number) => HOLE(list.map(([x, y]) => k.ring(x, y, 2.9, z, P, 14)).join(""));
const roof = (p: typeof CAB) => K.slab(k.insetPlan(p, -2), TOP - 4, 4, { tone: "hi", bevel: 0.8 }) + L(k.planOutline(k.insetPlan(p, 0.6), TOP, P), { tone: "faint" });
const CABINET = WORKERS.map((n) => {
  const out = [K.slab(k.insetPlan(CAB, -2), 0, 3.4), K.slab(CAB, 3.4, TOP - 7.4, { tone: "hi", bevel: 0 })];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 16; c++) {
    const { x, z } = doorAt(c, r), a = x - DOOR.w / 2, b = x + DOOR.w / 2;
    if (isOpen(n, c, r)) out.push(HOLE(K.pane("left", FACE, a, b, z, z + DOOR.h)), L(K.pane("left", FACE, a - 1, b + 1, z - 1, z + DOOR.h + 1), { tone: "hi" }));
    else out.push(L(K.pane("left", FACE, a, b, z, z + DOOR.h), { tone: "lo" }), D([K.at([b - 1.8, FACE, z + 3.8])], { size: 0.6 }));
  }
  out.push(L([14, 20, 26, 32].map((z) => K.pane("right", CAB.x + CAB.w, -72, -36, z, z + 2)).join(""), { tone: "lo" }), roof(CAB), cups(Array.from({ length: SHARED }, (_, i) => place(i, CAB.y, 0)), TOP));
  return out.join("");
});
const GX = TOWER.x + 13, lineY = (i: number) => -36 - i * STEP, LANE = box(GX - 9, -20, 18, 62, 2), endY = (i: number) => 35 - i * STEP;
const TOWER_ART = (() => {
  const out = [K.slab(k.insetPlan(TOWER, -2), 0, 3.4), K.slab(TOWER, 3.4, TOP - 7.4, { tone: "hi", bevel: 0 })];
  out.push(HOLE(K.pane("left", FACE, GX - 6, GX + 6, 4, 18)), L(K.pane("left", FACE, GX - 9, GX + 9, 34, 42), { tone: "lo" }), D([-6, 6].map((q) => K.at([GX + q, FACE, 38])), { size: 0.6 }));
  out.push(L([14, 20, 26, 32].map((z) => K.pane("right", TOWER.x + 26, -72, -36, z, z + 2)).join(""), { tone: "lo" }), roof(TOWER));
  // single file: two rails on the roof
  out.push(HOLE(k.ring(GX, lineY(0), 4.6, TOP, P, 24)), K.slab(box(GX - 8, -80, 2.4, 52, 0.4), TOP, 4, { bevel: 0 }));
  return out.join("");
})();
const NEAR_RAIL = K.slab(box(GX + 5.6, -80, 2.4, 52, 0.4), TOP, 4, { bevel: 0 });
const LANE_BACK = K.slab(LANE, 0, TZ, { tone: "hi" }) + HOLE(Array.from({ length: ORDERED }, (_, i) => k.ring(GX, endY(i), 2.9, TZ, P, 14)).join("")) + K.slab(box(GX - 9, -20, 2.2, 62, 0.4), TZ, 3, { bevel: 0 });
const LANE_NEAR = K.slab(box(GX + 6.8, -20, 2.2, 62, 0.4), TZ, 3, { bevel: 0 });
const GUIDES = [-10, 7.6].map((q) => K.slab(box(GX + q, FACE, 2.4, 4, 0.4), 3, 31, { tone: "hi", bevel: 0 })).join("");
const GATE = K.slab(box(GX - 7.4, FACE + 1, 14.8, 2, 0.4), 4, 13, { tone: "hi", lit: true, bevel: 0 }) + K.post(GX, FACE + 2, 1.6, 17, 2);
const TRAY_ART = K.slab(TRAY, 0, TZ, { tone: "hi" }) + L(k.planOutline(k.insetPlan(TRAY, 1.4), TZ, P), { tone: "faint" }) + cups(Array.from({ length: SHARED }, (_, i) => place(i, TRAY.y, 0)), TZ);

/* The time record: one groove for each number of workers, all on the same ruler. One time unit is 2.6 long. */
const U = 2.6, X0 = -136, Y0 = 52, PITCH = 11, RACK = box(X0 - 6, 49, 294, 58, 2);
const RACK_ART = (() => {
  const out = [K.slab(RACK, 0, 3, { tone: "hi" })], t = k.topTicks(X0, X0 + 100 * U, 5 * U, 2, Y0 + 4 * PITCH + 1, 3, [3, 6], P);
  for (let i = 0; i < 4; i++) out.push(L(k.planOutline(box(X0 - 1, Y0 + i * PITCH - 1, 100 * U + 2, 9, 1), 3, P), { tone: "lo" }), k.faceTextSvg(k.topMatrix([X0 + 100 * U + 13, Y0 + i * PITCH + 7.4], 3, P), `${WORKERS[i]}`, { size: 10.5, tone: "hi", anchor: "middle" }));
  return out.join("") + L(k.lineOnTop([RACK.x, Y0 + 4 * PITCH + 1], [RACK.x + RACK.w, Y0 + 4 * PITCH + 1], 3, P) + t.minor, { tone: "lo" }) + L(t.major, { tone: "hi" });
})();
const BACK = K.bench(BENCH) + RACK_ART;
const bar = (i: number, at: number) => {
  const y = Y0 + i * PITCH, red = Math.min(at, SHARED / WORKERS[i]) * U, gold = Math.max(0, at - SHARED / WORKERS[i]) * U, one = (x: number, w: number, hue: Hue) => (w > 0.3 ? K.slab(box(X0 + x, y, w, 7, 0.3), 3, 5, { tone: "hi", hue, bevel: 0 }) : "");
  return one(0, red, "clay") + one(red, gold, "ochre");
};

const show = (v: number) => (Number.isInteger(v) ? `${v}` : v.toFixed(1));
const many = (n: number) => `${n} worker${n > 1 ? "s" : ""}`;
export function OneNarrowGate() {
  const [pick, setPick] = useState(0);
  const [go, setGo] = useState(0);
  const [kept, setKept] = useState([true, false, false, false]);
  const n = WORKERS[pick], total = timeOf(n), red = SHARED / n, t = useClip(go, REPLAY[pick]), busy = t < 1, fresh = go === 0;
  const now = fresh ? 0 : t * total;
  const run = (i: number) => { setKept(kept.map((v, j) => v || j === i)); setPick(i); setGo(go + 1); };
  // Ball j is finished at (j + 1) / n, so all 95 are done at 95 / n. Its worker holds it for one time unit at most.
  const shared = Array.from({ length: SHARED }, (_, j) => { const end = (j + 1) / n, start = Math.max(0, end - 1); return fresh ? 0 : t >= 1 ? 1 : Math.max(0, Math.min(1, (now - start) / (end - start))); });
  const turn = Math.max(0, now - red), i5 = Math.min(ORDERED - 1, Math.floor(turn)), q = t >= 1 && !fresh ? 1 : turn - i5, left = fresh ? 0 : i5;
  const lift = turn > 0 && busy ? stage(q, 0.12, 0.34) - stage(q, 0.62, 0.86) : 0;
  const ball = (key: string, hue: Hue, at: Point3, s = 1) => <Art key={key} html={BALL[hue]} transform={`${k.translateAlong(P, at)}${s < 1 ? ` translate(${MID[0]} ${MID[1]}) scale(${s.toFixed(2)}) translate(${-MID[0]} ${-MID[1]})` : ""}`} />;
  const roofs: number[] = [], landed: number[] = [], flying: number[] = [];
  // the j-th ball to leave is taken from the front row first and fills the tray from the front too
  for (let slot = 0; slot < SHARED; slot++) { const p = shared[SHARED - 1 - slot]; if (p < 0.4) roofs.push(slot); else if (p >= 1) landed.push(slot); else flying.push(slot); }
  const waiting = turn > 0 ? Array.from({ length: ORDERED }, (_, i) => i).filter((i) => i > left || (i === left && q < 0.3)) : fresh || turn === 0 ? [4, 3, 2, 1, 0] : [];
  const front = K.at([X0 + 60, 114, -16]);
  return (
    <Plate title="More workers never widen the last gate"
      controls={WORKERS.map((w, i) => <Btn key={w} on={!fresh && pick === i} disabled={busy} onClick={() => run(i)}>{many(w)}</Btn>)}
      say={fresh ? <><b>One job, 100 balls.</b> The 95 red ones can leave by any open door, and each open door is a worker. The 5 gold ones must go one by one. With 1 worker that takes 100 units of time: the long bar. The rows in front are for 1, 4, 16 and 64 workers.</>
        : busy ? <><b>{many(n)}.</b> {turn > 0 ? "The red balls are out. Now the gold ones go in single file, and more doors cannot help." : `${n > 1 ? "The red balls are shared out" : "One door does all the work"} while the gold ones wait their turn.`} (Replays run at different speeds. The ruler does not change.)</>
        : <><b>{n === 1 ? "95 + 5 = 100 units of time." : `95 ÷ ${n} + 5 = ${show(total)} units of time.`}</b> {n === 1 ? "The gold part looks small here. Now add workers and watch which part shrinks." : <>That is <b>{gain(n).toFixed(1)} times</b> as fast as 1 worker. The red part shrank to {show(red)}, but the gold part is still 5. {n === 64 ? "Even if the red part took no time at all, the job would need 5 units. So it can never be more than 100 ÷ 5 = 20 times as fast." : ""}</>}</>}>
      <Scene w={W} h={H} label={`A cabinet with 64 doors, ${n} open, and 95 red balls on its roof. Beside it a narrow tower with 5 gold balls in single file and one gate. Time ${show(now)} of ${show(total)}. The time bars lie on a ruler in front.`}>
        {(f) => <>
          <Art html={BACK} /><Art html={CABINET[pick]} />
          {roofs.map((s) => ball(`r${s}`, "clay", place(s, CAB.y, TOP), 1 - stage(shared[SHARED - 1 - s], 0.05, 0.4)))}
          <Art html={TOWER_ART} />
          {[...waiting].sort((a, b) => b - a).map((i) => ball(`w${i}`, "ochre", [GX, lineY(i - (turn > 0 ? left + (i > left ? stage(q, 0.4, 0.8) : 0) : 0)), TOP + R - 1], i === left && turn > 0 ? 1 - stage(q, 0, 0.3) : 1))}
          <Art html={NEAR_RAIL} />
          <Art html={TRAY_ART} />{landed.map((s) => ball(`l${s}`, "clay", place(s, TRAY.y, TZ)))}
          {flying.map((s) => { const j = SHARED - 1 - s, p = (shared[j] - 0.4) / 0.6, d = doorOf(n, j % n), to = place(s, TRAY.y, TZ); return ball(`f${s}`, "clay", [d.x + (to[0] - d.x) * p, FACE + 2 + (to[1] - FACE - 2) * p, d.z + 4 + (to[2] - d.z - 4) * p * p], Math.min(1, 0.4 + 3 * p)); })}
          <Art html={LANE_BACK} />
          {Array.from({ length: ORDERED }, (_, i) => ORDERED - 1 - i).map((i) => { const p = fresh || turn === 0 ? 0 : i < left ? 1 : i === left ? stage(q, 0.34, 0.95) : 0; return p > 0 && ball(`g${i}`, "ochre", [GX, FACE + (endY(i) - FACE) * p, TZ + R - 1]); })}
          <Art html={LANE_NEAR} /><Art html={GUIDES} /><Art html={GATE} transform={k.translateAlong(P, [0, 0, 14 * lift])} />
          {WORKERS.map((w, i) => (i === pick ? !fresh || i === 0 : kept[i]) && <Art key={w} html={bar(i, i === pick && !fresh ? now : timeOf(w))} />)}
          <Name at={K.at([CAB.x + 110, CAB.y, TOP + 6])} f={f} dy={-12} a="start" c="var(--clay)">95 can be shared</Name>
          <Name at={K.at([GX, TOWER.y, TOP + 8])} f={f} dy={-12} c="var(--ochre)">5 in order</Name>
          <Name at={front} f={f} dy={24}>{`Time: ${show(fresh ? 100 : now)}`}</Name>
        </>}
      </Scene>
    </Plate>
  );
}
