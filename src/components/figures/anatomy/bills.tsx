"use client";
/** Two bills for one job: push a job card in, one meter counts the arithmetic, one counts the bytes, and a pointer shows who waits. */
import { useState } from "react";
import { Btn, Plate } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S } from "@/components/iso/parts";
import type { Point3, SolidPaths } from "@/components/iso/iso-kit";

/* The chapter's three jobs, at 4 bytes per number. Inputs are read once and the output is written once. */
const JOBS = [
  { name: "Add two lists", flops: 1e6, bytes: 12e6, size: "1 million numbers in each list" },
  { name: "Matrix × list", flops: 2 * 4096 ** 2, bytes: 4 * (4096 ** 2 + 2 * 4096), size: "a 4,096 × 4,096 matrix" },
  { name: "Matrix × matrix", flops: 2 * 4096 ** 3, bytes: 4 * 3 * 4096 ** 2, size: "both 4,096 × 4,096" },
];
const LOW = 5, DECADES = 7, EVEN = 10; // the scale runs from 10^5 to 10^12; the pointer stands upright at 10 FLOPs for every byte
const up = (v: number) => Math.log10(v) - LOW;
const words = (v: number) => { const [d, s] = v >= 1e9 ? [1e9, "billion"] : [1e6, "million"], q = v / d; return `${q >= 100 ? q.toFixed(0) : +q.toFixed(1)} ${s}`; };
const ratioOf = (j: number) => JOBS[j].flops / JOBS[j].bytes;
const ratio = (j: number) => { const r = ratioOf(j); return r < 1 ? r.toFixed(2) : r.toFixed(1); };

const W = 640, H = 416;
const BENCH = box(-178, -56, 356, 98, 8);
const READER = box(-172, -36, 110, 32, 3), RH = 20, SLOT = -21;
const CAB = box(-50, -42, 116, 42, 3), FACE = CAB.y + CAB.d, SCALE = 20, STEP = 12.4, LID = 131;
const DESK = box(78, -40, 94, 46, 3), DH = 46, DIALY = -22;
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [CAB.x, CAB.y, LID + 20], [DESK.x + 70, DIALY, DH + 54]], W, H - 14, { pad: 12, headroom: 4, azimuth: 62 });
const K = kit(P);
const TUBES = [CAB.x + 17, CAB.x + CAB.w - 17], MIDDLE = CAB.x + CAB.w / 2, WIDE = 15;
const ball = (x: number, y: number, z: number, r: number) => S((G as unknown as { sphereOf: (c: Point3, r: number, P: k.Projection, o: { steps: number }) => SolidPaths }).sphereOf([x, y, z], r, P, { steps: 28 }), { tone: "hi" });
const text = (x: number, wall: number, z: number, s: string, size: number) => k.faceTextSvg(k.sideMatrix([x, wall], z, P, "left"), s, { size, tone: "hi", anchor: "middle" });

/* Three job cards. The chosen one is pushed down into the reader. */
const CARD_X = [0, 1, 2].map((i) => READER.x + 20 + i * 35), TALL = 46, PUSH = 16;
const shape = (x: number, z: number, w: number, h: number, hue: string) => `<path d="${K.pane("left", SLOT + 2, x - w / 2, x + w / 2, z - h / 2, z + h / 2)}" class="iso-line" data-tone="hi" style="fill:color-mix(in srgb,var(--${hue}) 62%,var(--card))"/>`;
const card = (i: number, down: number) => {
  const x = CARD_X[i], h = TALL - PUSH * down, z = RH + h - 14.5, [a, b] = [[3.4, 3.4], [9.4, 3.4], [9.4, 9.4]][i], sign = `<path class="iso-line" data-tone="hi" data-free="both" style="stroke-width:1.5" d="${(i ? [[-2, -2, 2, 2], [-2, 2, 2, -2]] : [[-2.4, 0, 2.4, 0], [0, -2.4, 0, 2.4]]).map(([p, q, r, s]) => k.segment([x + (b - a) * -0.5 + p, SLOT + 2, z + q], [x + (b - a) * -0.5 + r, SLOT + 2, z + s], P)).join("")}"/>`;
  const mid = x + (b - a) * -0.5;
  return K.slab(box(x - 15.5, SLOT, 31, 2, 0.3), RH, h, { tone: "hi", bevel: 0 }) + shape(mid - 3.9 - a / 2, z, a, 11, "ink-blue") + shape(mid + 3.9 + b / 2, z, b, 11, "ink-blue") + sign
    + L(K.pane("left", SLOT + 2, x - 13, x + 13, RH + h - 4.6, RH + h - 2.6), { tone: "lo" });
};

const BACK = (() => {
  const out = [K.bench(BENCH, { ruler: true })];
  // the card reader: a low case with three slots, and a cable box to the cabinet
  out.push(K.slab(k.insetPlan(READER, -2.4), 0, 3), K.slab(READER, 3, RH - 3, { tone: "hi", bevel: 0.7 }), L(k.planOutline(k.insetPlan(READER, 3), RH, P), { tone: "faint" }), ...k.corners(READER, 6).map(([x, y]) => K.screw(x, y, RH, 1.3)));
  for (const x of CARD_X) out.push(`<path class="iso-hole" d="${k.planOutline(box(x - 17, SLOT - 1.6, 34, 5.4, 1), RH, P, 3)}"/>`, L(K.pane("left", READER.y + READER.d, x - 9, x + 9, 7, 14), { tone: "mid" }));
  return out.join("");
})();
const CABINET = (() => {
  const out = [K.slab(box(READER.x + READER.w, -28, 14, 14, 1), 0, 8), K.slab(k.insetPlan(CAB, -3), 0, 4), K.slab(CAB, 4, LID - 4, { tone: "hi", bevel: 0.9, inner: L(k.sideSeam(CAB, SCALE - 3, P, 4), { tone: "faint" }) })];
  for (const x of TUBES) out.push(L(K.pane("left", FACE, x - WIDE / 2 - 2, x + WIDE / 2 + 2, SCALE - 1, SCALE + DECADES * STEP + 1.5), { tone: "mid" }), `<path class="iso-hole" d="${K.pane("left", FACE, x - WIDE / 2, x + WIDE / 2, SCALE, SCALE + DECADES * STEP)}"/>`);
  // the scale that both meters share: one mark for every ten times
  const marks = (list: number[], w: number) => TUBES.map((x, s) => list.map((d) => { const e = x + (s ? -1 : 1) * (WIDE / 2 + 2), z = SCALE + d * STEP; return k.segment([e, FACE, z], [e + (s ? -w : w), FACE, z], P); }).join("")).join("");
  out.push(L(marks([0, 2, 3, 5, 6], 5), { tone: "mid", free: true }), L(marks([1, 4, 7], 8), { tone: "hi", free: true }));
  ["million", "billion", "trillion"].forEach((s, i) => out.push(text(MIDDLE, FACE, SCALE + (1 + 3 * i) * STEP - 4, s, 12)));
  out.push(text(TUBES[0] + 6, FACE, LID - 14, "FLOPs", 12), text(TUBES[1] - 5, FACE, LID - 14, "bytes", 12), text(MIDDLE, FACE, 6.6, "each mark is ×10", 11.5));
  out.push(L([50, 58, 66, 74, 82].map((z) => K.pane("right", CAB.x + CAB.w, CAB.y + 9, CAB.y + 33, z, z + 3)).join(""), { tone: "lo" }));
  out.push(K.slab(k.insetPlan(CAB, -2), LID, 3, { tone: "hi" }), L(k.planOutline(k.insetPlan(CAB, 3), LID + 3, P), { tone: "faint" }), ...k.corners(CAB, 6).map(([x, y]) => K.screw(x, y, LID + 3, 1.4)));
  return out.join("");
})();
/** A meter: the column in its slot, the tape it hangs on, and the reel on the lid that winds the tape. */
const column = (i: number, h: number) => {
  const x = TUBES[i], z = SCALE + h * STEP, top = SCALE + DECADES * STEP;
  return (z < top - 4 ? L(k.segment([x, FACE + 1, z + 3], [x, FACE, top], P), { tone: "hi" }) : "") + (h > 0.01 ? K.slab(box(x - WIDE / 2 + 1, FACE, WIDE - 2, 2.4, 0.3), SCALE, h * STEP, { tone: "hi", hue: i ? "ochre" : "clay", bevel: 0 }) : "") + K.slab(box(x - WIDE / 2 + 0.4, FACE, WIDE - 0.8, 3.4, 0.4), z, 2.6, { tone: "hi", bevel: 0 });
};
const reel = (i: number, h: number) => {
  const x = TUBES[i], F = G.frameOf([x, -14, LID + 13], [0, 1, 0], [1, 0, 0], [0, 0, -1]);
  return K.slab(box(x - 9, -23, 18, 18, 1.4), LID + 3, 2) + K.slab(box(x - 3, -21, 6, 4, 0.8), LID + 5, 10) + S(G.disc(-3, 3, 8.4, F, P, { bevel: 0.5 }), { tone: "hi", crease: "lo" }) + L(G.circleOf(F, 3, 6.4, P) + G.spokesOf(F, 3, 2.6, 6.4, 5, P, { phase: (h * STEP) / 8.4 }), { tone: "mid" }) + S(G.disc(3, 5, 2.6, F, P), { tone: "hi" });
};

/* The desk: who waits? The cook stands on the left, the driver on the right, and the pointer leans to the one who waits. */
const COOK = DESK.x + 17, DRIVER = DESK.x + DESK.w - 17, HUB = DESK.x + 46;
const DIAL = G.frameOf([HUB, DIALY, DH + 27], [0, 1, 0], [1, 0, 0], [0, 0, -1]);
const lean = (r: number) => Math.log10(r / EVEN) * 0.62;
const DESK_ART = (() => {
  const wall = DESK.y + DESK.d, out = [K.slab(box(CAB.x + CAB.w, -28, 12, 14, 1), 0, 8), K.slab(k.insetPlan(DESK, -3), 0, 4), K.slab(DESK, 4, DH - 4, { tone: "hi", bevel: 0.8 }), L(k.planOutline(k.insetPlan(DESK, 3), DH, P), { tone: "faint" }), ...k.corners(DESK, 6).map(([x, y]) => K.screw(x, y, DH, 1.3))];
  out.push(L(K.pane("left", wall, HUB - 33, HUB + 33, 8, 33), { tone: "mid" }), `<path d="${K.pane("left", wall, HUB - 30.5, HUB + 30.5, 10, 31)}" class="iso-line" data-tone="lo" style="fill:var(--card)"/>`, D([-39, 39].flatMap((q) => [11, 30].map((z) => K.at([HUB + q, wall, z]))), { size: 0.7 }), text(HUB + 1, wall, 36.4, "FLOPs per byte", 11.2));
  return out.join("");
})();
const DIAL_ART = (() => {
  const out: string[] = [];
  // the dial between them
  out.push(K.slab(box(HUB - 8, DIALY - 5, 16, 14, 1.6), DH, 3), K.slab(box(HUB - 3, DIALY - 2, 6, 5, 0.8), DH + 3, 10), S(G.disc(-2, 4, 16.4, DIAL, P, { bevel: 0.6 }), { tone: "hi", crease: "lo" }), L(G.circleOf(DIAL, 4, 14.6, P), { tone: "mid" }));
  const at = (e: number) => lean(10 ** e) - Math.PI / 2, ticks = (list: number[], r: number) => list.map((e) => G.spokesOf(DIAL, 4, r, 14.6, 1, P, { from: at(e), to: at(e) })).join("");
  out.push(L(ticks([-1, 0, 2, 3], 11.6), { tone: "mid" }), L(ticks([1], 9.6), { tone: "hi" }));
  return out.join("");
})();
/** A peg person: shoes, body, two arms, head. The one who waits is the lit part. */
const person = (x: number, waits: boolean, cook: boolean) => {
  const o = { tone: "hi" as const, hue: waits ? ("sage" as const) : undefined }, z = DH, arm = (q: number) => K.slab(box(x + q - 1.6, -19, 3.2, 9, 1.4), z + 13, 3.2, { ...o, bevel: 0 });
  const out = [K.post(x, -18, 8.4, z, 1.4), arm(-7.4), K.post(x, -18, 6.8, z + 1.4, 17, o), L(k.sideArc(x, -18, 6.8, z + 8, P, 20), { tone: "mid" }), arm(7.4), ball(x, -18, z + 24, 6.2)];
  out.push(D([-2, 2.2].map((q) => K.at([x + q + 1.4, -12.6, z + 25])), { size: 0.8, tone: "hi" }));
  if (cook) out.push(K.post(x, -18, 5, z + 28, 5, { tone: "hi" }), K.post(x, -18, 7, z + 33, 5.4, { tone: "hi" }));
  else out.push(K.post(x, -18, 6.4, z + 27.4, 4.4, { tone: "hi" }), K.slab(box(x - 4.6, -14, 9.2, 7.4, 2.6), z + 27.4, 1.2, { tone: "hi", bevel: 0 }));
  return out.join("");
};
const PEOPLE = [true, false].map((cook) => [false, true].map((w) => person(cook ? COOK : DRIVER, w, cook)));
const GOODS = (() => {
  const out: string[] = [];
  // what each one works with: a pot of food, a box of groceries
  out.push(K.post(COOK, -3.5, 6.4, DH, 7.4, { tone: "hi", hue: "clay" }), L(k.ring(COOK, -3.5, 4.8, DH + 7.4, P, 24), { tone: "hi" }), K.slab(box(COOK + 6, -4.6, 6, 2.2, 0.6), DH + 4.6, 1.6, { bevel: 0 }));
  out.push(K.slab(box(DRIVER - 8, -9.6, 17, 12, 0.8), DH, 9, { tone: "hi", hue: "ochre", bevel: 0 }), L(k.lineOnTop([DRIVER + 0.5, -9.6], [DRIVER + 0.5, 2.4], DH + 9, P) + k.segment([DRIVER + 0.5, 2.4, DH], [DRIVER + 0.5, 2.4, DH + 9], P), { tone: "hi" }));
  return out.join("");
})();
const pointer = (a: number) => { const pt = (q: number) => G.pointOf(DIAL, 4.4, q, a - Math.PI / 2); return `<path class="iso-line" data-tone="hi" data-free="both" d="${k.segment(pt(-4), pt(12.4), P)}" style="stroke-width:3"/>` + S(G.disc(4, 5.8, 2.8, DIAL, P), { tone: "hi" }); };

export function TwoMeters() {
  const [job, setJob] = useState(1), [old, setOld] = useState(1), [go, setGo] = useState(0);
  const t = useClip(go, 3400), busy = t < 1;
  const pick = (j: number) => { setOld(job); setJob(j); setGo(go + 1); };
  const push = stage(t, 0, 0.14), drop = 1 - stage(t, 0.04, 0.2), run = stage(t, 0.24, 0.74), swing = stage(t, 0.78, 0.96);
  const level = (key: "flops" | "bytes") => up(JOBS[old][key]) * drop + up(JOBS[job][key]) * run;
  const a = [level("flops"), level("bytes")], J = JOBS[job], known = swing > 0.5, cook = ratioOf(job) < EVEN;
  const count = (i: number, v: number) => (run >= 1 ? words(v) : a[i] > 0.9 ? words(10 ** (a[i] + LOW)) : "0");
  return (
    <Plate title="Compare the two bills to see who waits"
      controls={JOBS.map((j, i) => <Btn key={j.name} on={job === i} disabled={busy} onClick={() => pick(i)}>{j.name}</Btn>)}
      say={busy ? <><b>{J.name}: {J.size}.</b> The red meter counts the cooking (FLOPs). The gold meter counts the deliveries (bytes), at 4 bytes per number.</>
        : <><b>{words(J.flops)} FLOPs ÷ {words(J.bytes)} bytes = {ratio(job)} FLOPs for every byte.</b> {["Almost no cooking for each delivery, so the cook waits.", "Each number that arrives is cooked with once, so the cook still waits.", "Each number that arrives is used again and again, so now the driver waits."][job]} The pointer changes sides at {EVEN}, an example: every chip has its own balance point.</>}>
      <Scene w={W} h={H} label={`A meter cabinet with the job card “${J.name}” pushed in. ${busy ? "The two meters are running." : `The FLOPs meter shows ${words(J.flops)}, the bytes meter ${words(J.bytes)}. That is ${ratio(job)} FLOPs for every byte, and the pointer leans to the ${cook ? "cook" : "driver"}, who waits.`}`}>
        {(f) => <>
          <Art html={BACK} />
          {[0, 1, 2].map((i) => <g key={i} onClick={() => !busy && pick(i)} style={{ cursor: busy ? "default" : "pointer" }}><Art html={card(i, job === old ? +(i === job) : i === job ? push : i === old ? 1 - push : 0)} /></g>)}
          <Art html={CABINET} />
          {[0, 1].map((i) => <Art key={i} html={column(i, a[i]) + reel(i, a[i])} />)}
          <Art html={DESK_ART} /><Art html={PEOPLE[0][+(known && cook)]} />
          <Art html={DIAL_ART} /><Art html={pointer(lean(ratioOf(old)) * (1 - swing) + lean(ratioOf(job)) * swing)} /><Art html={PEOPLE[1][+(known && !cook)] + GOODS} />
          <Art html={text(HUB, DESK.y + DESK.d, 14, known ? ratio(job) : "?", 18)} />
          <Name at={[K.at([CARD_X[2] + 10, SLOT, 0])[0], K.at([CARD_X[1], SLOT, RH + TALL])[1]]} f={f} a="end" dy={-15}>Job cards</Name>
          <Name at={[W - 4, K.at([HUB, DIALY, DH + 46])[1]]} f={f} a="end" dy={-10}>{known ? (f > 1.3 ? (cook ? "Cook waits" : "Driver waits") : `The ${cook ? "cook" : "driver"} waits`) : "Who waits?"}</Name>
          <Name at={[4, H - 6]} f={f} a="start" dy={-22} c="var(--clay)">{`FLOPs: ${count(0, J.flops)}`}</Name>
          <Name at={[4, H - 6]} f={f} a="start" c="var(--ochre)">{`Bytes: ${count(1, J.bytes)}`}</Name>
        </>}
      </Scene>
    </Plate>
  );
}
