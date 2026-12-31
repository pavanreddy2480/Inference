"use client";
/** Why training must keep every layer's output and inference can throw each one away: four layers, one runner, and a tray with four places. */
import { useState } from "react";
import { Btn, Plate } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S, type Hue } from "@/components/iso/parts";

const W = 640, H = 356, N = 4;
const BENCH = box(-172, -66, 344, 142, 8);
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-110, -54, 46], [142, -54, 40]], W, H, { pad: 12, headroom: 4, azimuth: 57 });
const K = kit(P);
/** Stops of the runner: the question, the four layers, then the check (training) or the answer tray (inference). */
const STOP = [-142, -88, -34, 20, 74, 134], WALL = -14, ON = -8, KEEP = 32, Z = 7, CW = 34, CD = 24, INSIDE = WALL - CD;

/** A card at depth `y`. The part that is inside a machine is not drawn. */
const card = (x: number, y: number, hue: Hue) => {
  const a = Math.max(WALL, y), d = y + CD - a;
  return d < 0.6 ? "" : K.slab(box(x - CW / 2, a, CW, d, 0.8), Z, 2, { tone: "hi", hue, bevel: 0 }) + (d > 23 ? L([7, 12, 17].map((q, i) => k.lineOnTop([x - 12, y + q], [x + [11, 6, 9][i], y + q], Z + 2, P)).join(""), { tone: "mid", free: true }) : "");
};
const DISC = (x: number) => G.frameOf([x, WALL, 26], [0, 1, 0], [1, 0, 0], [0, 0, -1]);
const mouth = (x: number) => L(K.pane("left", WALL, x - 20.4, x + 20.4, Z - 2.4, Z + 6.4), { tone: "mid" }) + `<path class="iso-hole" d="${K.pane("left", WALL, x - 18, x + 18, Z - 0.6, Z + 4.6)}"/>`;
const station = (i: number) => {
  const x = STOP[i], b = box(x - 23, -56, 46, 42, 3), out = [K.slab(k.insetPlan(b, -1.6), 0, 3), K.slab(b, 3, 33, { tone: "hi", bevel: 0.8 })];
  out.push(L(k.planOutline(k.insetPlan(b, 2.6), 36, P), { tone: "faint" }), mouth(x));
  // the weights of this layer, set into the lid
  for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) out.push(K.slab(box(x - 17.6 + c * 9, -50 + r * 9, 7.4, 7.4, 0.8), 36, 3.4, { tone: "hi", hue: "clay", bevel: 0 }));
  out.push(k.faceTextSvg(k.topMatrix([x, -19], 36, P), `Layer ${i}`, { size: 9.6, tone: "hi", anchor: "middle" }));
  out.push(S(G.disc(0, 3, 6.6, DISC(x), P), { tone: "mid" }), L(G.circleOf(DISC(x), 3, 4.8, P), { tone: "faint" }), D([[x - 19, WALL, 32], [x + 19, WALL, 32]].map((q) => K.at(q as [number, number, number])), { size: 0.6 }));
  return out.join("");
};
const RACK = { x: -114, w: 216, y: 26, d: 38 };
const wallAt = (i: number) => K.slab(box(RACK.x + i * 54 - (i === N ? 2 : 0), RACK.y, 2, RACK.d, 0.4), 0, 13, { tone: "hi", bevel: 0 });
const BACK = (() => {
  const out = [K.bench(BENCH)];
  for (let i = 1; i <= N; i++) out.push(station(i));
  // the check: it compares the answer with the right one and hands back the error
  const c = box(STOP[5] - 23, -56, 46, 42, 3);
  out.push(K.slab(c, 0, 24, { tone: "hi", bevel: 0.8 }), L(k.planOutline(k.insetPlan(c, 2.6), 24, P), { tone: "faint" }), mouth(STOP[5]), ...k.corners(c, 6).map(([x, y]) => K.screw(x, y, 24, 1.3)));
  out.push(K.slab(box(STOP[5] - 13, -46, 26, 20, 1), 24, 2, { tone: "hi", hue: "sage", bevel: 0 }));
  // the runner's rails
  for (let x = -160; x <= 152; x += 12) out.push(K.slab(box(x, -11, 4, 30, 0.6), 0, 1.2, { tone: "lo", bevel: 0 }));
  for (const y of [-6, 11]) out.push(K.slab(box(-163, y, 326, 3, 0.8), 1.2, 2, { bevel: 0 }));
  for (const x of [-166, 163]) out.push(K.slab(box(x, -10, 3, 28, 0.8), 0, 7));
  return out.join("");
})();
const RUNNER = K.slab(box(-20, -10, 40, 28, 2), 3.2, 2.6, { tone: "hi" }) + [-20, 17.6].map((x) => K.slab(box(x, -2, 2.4, 12, 0.6), 5.8, 2.6, { bevel: 0 })).join("");
const FLOOR = K.slab(box(RACK.x, RACK.y, RACK.w, RACK.d, 1), 0, Z, { bevel: 0, tone: "hi" }) + [1, 2, 3, 4].map((i) => k.faceTextSvg(k.topMatrix([STOP[i], 50], Z, P), `${i}`, { size: 15, tone: "lo", anchor: "middle" })).join("");
const DIVIDERS = [0, 1, 2, 3, 4].map(wallAt);
const LIP = K.slab(box(RACK.x, RACK.y + RACK.d, RACK.w, 2.4, 0.4), 0, 10, { tone: "hi", bevel: 0 });
const ANSWER = K.slab(box(STOP[5] - 21, 26, 42, 38, 2), 0, Z, { tone: "hi" });
const ANSWER_LIP = K.slab(box(STOP[5] - 21, 61, 42, 3, 1), Z, 3.4, { bevel: 0 });
const METER = box(-164, 28, 40, 36, 3);
const METER_ART = K.slab(METER, 0, 15, { tone: "hi", bevel: 0.8 }) + L(k.planOutline(k.insetPlan(METER, 4), 15, P), { tone: "mid" }) + k.corners(METER, 2.6).map(([x, y]) => D([K.at([x, y, 15])], { size: 0.6 })).join("");

type Pose = { x: number; run: { y: number; hue: Hue } | null; turn: number[]; kept: number[]; out: number; count: number };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const TURNED = 1.1;
/** Forward: roll to a layer, card in, new card out. In training a copy then drops into that layer's place. `u` counts stops. */
function forwardPose(u: number, train: boolean): Pose {
  const turn = [0, 0, 0, 0], kept = [NaN, NaN, NaN, NaN], n = Math.min(N - 1, Math.floor(u)), p = u - n;
  let x = STOP[0], run: Pose["run"] = { y: ON, hue: "blue" }, out = NaN, count = 0;
  for (let i = 0; i < n; i++) { turn[i] = 1; if (train) kept[i] = KEEP; }
  if (u < N) {
    x = lerp(STOP[n], STOP[n + 1], stage(p, 0, 0.32));
    const inn = stage(p, 0.32, 0.5), back = stage(p, 0.56, 0.74);
    run = back > 0 ? { y: lerp(INSIDE, ON, back), hue: "sage" } : { y: lerp(ON, INSIDE, inn), hue: n ? "sage" : "blue" };
    turn[n] = stage(p, 0.42, 0.66);
    if (train && p > 0.74) kept[n] = lerp(ON, KEEP, stage(p, 0.76, 0.96));
    count = train ? n + (p > 0.56 ? 1 : 0) : n || p > 0.56 ? 1 : 0;
  } else {
    turn.fill(1); if (train) kept.fill(KEEP);
    const q = u - N; // 0 → 1: on to the last stop
    x = lerp(STOP[N], STOP[5], stage(q, 0, 0.5)); count = train ? N : 1;
    if (train) run = q < 0.76 ? { y: lerp(ON, INSIDE, stage(q, 0.5, 0.74)), hue: "sage" } : { y: lerp(INSIDE, ON, stage(q, 0.78, 1)), hue: "ochre" };
    else { run = null; out = lerp(ON, KEEP, stage(q, 0.55, 1)); }
  }
  return { x, run, turn, kept, out, count };
}
/** Back: the error stops at each layer, and the saved card of that layer is used up there. */
function backPose(u: number): Pose {
  const n = Math.min(N - 1, Math.floor(u)), p = Math.min(1, u - n), i = N - 1 - n; // i: layer index, 3 → 0
  const kept = [0, 1, 2, 3].map((j) => (j < i ? KEEP : NaN)), turn = [0, 1, 2, 3].map((j) => (j > i ? 1 - TURNED : 1));
  const saved = lerp(KEEP, INSIDE, stage(p, 0.44, 0.74));
  if (saved > INSIDE + 0.1) kept[i] = saved;
  turn[i] = 1 - TURNED * stage(p, 0.6, 0.86);
  return { x: lerp(STOP[i + 2], STOP[i + 1], stage(p, 0, 0.26)), run: { y: p < 0.7 ? lerp(ON, INSIDE, stage(p, 0.26, 0.42)) : lerp(INSIDE, ON, stage(p, 0.78, 1)), hue: "ochre" }, turn, kept, out: NaN, count: i + (p < 0.74 ? 1 : 0) };
}
type Phase = "start" | "infer" | "forward" | "back";
const LONG: Record<Phase, number> = { start: 0, infer: 4600, forward: 5600, back: 4600 };

export function SavedForTheWayBack() {
  const [run, setRun] = useState<{ phase: Phase; n: number }>({ phase: "start", n: 0 });
  const { phase } = run, t = useClip(run.n, LONG[phase]), busy = t < 1;
  const play = (p: Phase) => setRun({ phase: p, n: run.n + 1 });
  const pose = phase === "start" ? forwardPose(0, false) : phase === "back" ? backPose(t * N) : forwardPose(t * (N + 1), phase === "forward");
  const { x, out, count, kept } = pose, train = phase === "forward" || phase === "back";
  const say = phase === "start" ? <>A question card waits at the left. Each layer turns the card it gets into a new one, its output. <b>Run it both ways</b> and watch the tray in front.</>
    : phase === "infer" ? (busy ? <><b>Inference.</b> Each layer uses the card, hands on a new one, and the old card is gone. Outputs kept now: <b>{count}</b>.</> : <><b>Inference kept 1 output at a time.</b> The same place on the runner was used again and again. The four places in the tray stayed empty.</>)
    : phase === "forward" ? (busy ? <><b>Training, on the way there.</b> Every layer drops a copy of its output into the tray. Outputs kept now: <b>{count}</b>.</> : <><b>Now 4 outputs are kept, one for every layer.</b> The check has turned the answer into an error. On the way back, each layer will need its own card.</>)
    : busy ? <><b>Training, on the way back.</b> The error stops at each layer, and the saved card is used there. Outputs kept now: <b>{count}</b>.</> : <><b>Training kept 4 outputs at once. Inference kept 1.</b> In a model with 80 layers it would be 80 against 1. (Simplified: real programs also keep a few smaller things.)</>;
  return (
    <Plate title="Training has to remember the way back"
      controls={<><Btn main={!train} disabled={busy} onClick={() => play("infer")}>Run inference</Btn><Btn main={train} disabled={busy} onClick={() => play(phase === "forward" ? "back" : "forward")}>{phase === "forward" ? "Send the error back" : "Run training"}</Btn></>}
      say={say}>
      <Scene w={W} h={H} label={`Four layers in a row, a runner that carries a card past them, and a tray with four places. ${count} outputs are kept now.`}>
        {(f) => <>
          <Art html={BACK} />
          {pose.turn.map((v, i) => { const a = -0.9 + v * 1.8, c = STOP[i + 1]; return <path key={i} className="iso-line" data-tone="hi" data-free="true" d={k.segment([c, WALL + 3, 26], [c + 5.4 * Math.sin(a), WALL + 3, 26 + 5.4 * Math.cos(a)], P)} style={{ strokeWidth: 2 }} />; })}
          <Art html={RUNNER} transform={k.translateAlong(P, [x, 0, 0])} />
          {pose.run && <Art html={card(x, pose.run.y, pose.run.hue)} />}
          <Art html={METER_ART} /><Art html={k.faceTextSvg(k.topMatrix([-144, 54], 15, P), `${count}`, { size: 23, tone: "hi", anchor: "middle" })} />
          <Art html={FLOOR} />
          {kept.map((y, i) => <g key={i}><Art html={DIVIDERS[i]} />{!Number.isNaN(y) && <Art html={card(STOP[i + 1], y, "sage")} />}</g>)}
          <Art html={DIVIDERS[N]} /><Art html={LIP} />
          <Art html={ANSWER} />{!Number.isNaN(out) && <Art html={card(x, out, "sage")} />}<Art html={ANSWER_LIP} />
          <Name at={[K.at([-160, -40, 0])[0] - 10 * f, K.at([-160, -40, 0])[1]]} f={f} dy={-16}>Question</Name>
          <Name at={K.at([STOP[5], -56, 26])} f={f} dy={-12} c={phase === "forward" && !busy ? "var(--ochre)" : undefined}>Check</Name>
          <Name at={K.at([-138, 76, -16])} f={f} dy={26}>Kept now</Name>
          <Name at={K.at([-6, 76, -16])} f={f} dy={28}>One place per layer</Name>
          <Name at={K.at([STOP[5], 76, -16])} f={f} dy={22}>Answer</Name>
        </>}
      </Scene>
    </Plate>
  );
}
