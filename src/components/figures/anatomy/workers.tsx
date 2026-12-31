"use client";
/** A CPU and a GPU as two factory floors of the same size: sixteen workshops full of machinery, or 132 teams of small keys. Both get the same job. */
import { useState } from "react";
import { Btn, num, Plate } from "@/components/kit";
import { Art, Name, Scene, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S } from "@/components/iso/parts";
import type { SolidPaths } from "@/components/iso/iso-kit";

/* The chapter's numbers: a 16-core desktop CPU and an H100. One red block or one red key stands for 32 lanes. */
const CPU = { hz: 5e9, flops: 5e12 }, GPU = { hz: 1.8e9, flops: 67e12 };
/** One long task: steps in a row, one per tick, on one worker. Many numbers: independent operations at peak speed. */
const STEPS = 9e9, OPS = 20e12;
const JOBS = { one: [STEPS / CPU.hz, STEPS / GPU.hz], many: [OPS / CPU.flops, OPS / GPU.flops] };
type Job = keyof typeof JOBS;

const W = 640, H = 404;
const BENCH = box(-174, -108, 348, 206, 8), FW = 154, FD = 132, FX = [-164, 10], FY = -72, FZ = 5;
const CLOCK = { y: -90, z: 47, r: 25, max: 6 };
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [FX[0] + FW / 2, CLOCK.y, 80]], W, H, { pad: 12, headroom: 8, azimuth: 57, elevation: 36 });
const K = kit(P);

/** Many small solids that do not overlap on screen, joined into one so that 528 keys stay light. */
const join = (list: SolidPaths[]): SolidPaths => ({ ...list[0], fill: list.map((s) => s.fill).join(""), shades: list[0].shades.map((_, i) => list.map((s) => s.shades[i]).join("")) as SolidPaths["shades"], top: list.map((s) => s.top).join(""), crease: list.map((s) => s.crease).join(""), outline: list.map((s) => s.outline).join("") });

const face = (i: number) => G.frameOf([FX[i] + FW / 2, CLOCK.y, CLOCK.z], [0, 1, 0], [1, 0, 0], [0, 0, -1]);
const FACE = 6, turn = (s: number) => (s / CLOCK.max) * 2 * Math.PI;
const clock = (i: number) => {
  const x = FX[i] + FW / 2, { y, z, r } = CLOCK, F = face(i), foot = box(x - 20, y - 10, 40, 20, 3), out: string[] = [];
  out.push(K.slab(foot, 0, 5), ...k.corners(foot, 4.5).map(([a, b]) => K.screw(a, b, 5, 1.2)), K.slab(box(x - 8, y - 5, 16, 9, 2), 5, z - r, { crease: "lo" }));
  out.push(S(G.disc(-4, FACE, r, F, P, { bevel: 0.8 }), { tone: "hi", crease: "lo" }), L(G.circleOf(F, FACE, r - 3, P), { tone: "mid" }));
  out.push(L(G.spokesOf(F, FACE, r - 5.4, r - 3, 60, P, { phase: -Math.PI / 2 }), { tone: "lo" }), L(G.spokesOf(F, FACE, r - 8.4, r - 3, 6, P, { phase: -Math.PI / 2 }), { tone: "hi" }));
  out.push(K.post(x, y + 1, 3, z + r - 0.6, 3), K.post(x, y + 1, 5, z + r + 2.4, 3.4), L(k.knurl(x, y + 1, 5, z + r + 2.4, z + r + 5.8, 20, P), { tone: "lo" }));
  return out.join("");
};
const hand = (i: number, s: number) => {
  const F = face(i), a = turn(s), at = (r: number, q: number) => K.at(G.pointOf(F, FACE + 0.3, r, q - Math.PI / 2)), n = Math.max(2, Math.ceil(a * 10));
  const wedge = a > 0.01 ? `<path style="fill:color-mix(in srgb,var(--ink) 16%,transparent)" d="${k.pathOf([at(0, 0), ...Array.from({ length: n + 1 }, (_, j) => at(CLOCK.r - 9, (a * j) / n))], true)}"/>` : "";
  return wedge + `<path class="iso-line" data-tone="lit" data-free="" d="${k.pathOf([at(-4, a), at(CLOCK.r - 6, a)])}" style="stroke-width:2.2"/>` + S(G.disc(FACE, FACE + 1.6, 2.4, F, P), { tone: "hi" });
};

/** A floor: a thick tray with a rim, and the big shared cache along its back. */
const floor = (i: number) => {
  const x = FX[i], f = box(x, FY, FW, FD, 3), out = [K.slab(f, 0, FZ, { tone: "hi", bevel: 0.6 })];
  out.push(L(k.planOutline(k.insetPlan(f, 1.4), FZ, P), { tone: "faint" }), K.slab(box(x + 5, FY + 3, FW - 10, 10, 1), FZ, 1.6));
  for (let c = 0; c < 12; c++) out.push(K.slab(box(x + 6.4 + c * 11.9, FY + 4, 10.4, 8, 0.6), FZ + 1.6, 5.4, { hue: "ochre", bevel: 0 }));
  return out.join("");
};
const tray = (i: number) => { const t = box(FX[i], 65, FW, 15, 2); return K.slab(t, 0, 3, { tone: "hi" }) + L(Array.from({ length: 20 }, (_, j) => k.planOutline(box(FX[i] + 3 + j * 7.4, 67, 6.4, 11, 0.6), 3, P, 2)).join(""), { tone: "lo" }); };
const BACK = K.bench(BENCH) + clock(0) + clock(1) + floor(0) + floor(1) + tray(0) + tray(1);
const done = (i: number, n: number) => Array.from({ length: n }, (_, j) => K.slab(box(FX[i] + 3 + j * 7.4, 67, 6.4, 11, 0.6), 3, 6, { hue: "sage", tone: "hi", bevel: 0, crease: "none" })).join("");

/* CPU: 16 workshops. Each has a cache cupboard, a control desk, a lever bank and one arithmetic block. */
const SHOPS = Array.from({ length: 16 }, (_, i) => ({ x: FX[0] + 6 + (i % 4) * 36, y: FY + 16 + Math.floor(i / 4) * 28.7 }));
const Z = FZ + 1.6;
const shop = ({ x, y }: { x: number; y: number }) => {
  const out = [K.slab(box(x, y, 34, 26.6, 1.4), FZ, 1.6)];
  // cache cupboard with two drawers
  out.push(K.slab(box(x + 1.6, y + 1.6, 13, 9, 0.6), Z, 12, { hue: "ochre", bevel: 0 }), L([1.4, 7].map((z) => K.pane("left", y + 10.6, x + 3, x + 13.2, Z + z, Z + z + 4)).join(""), { tone: "hi" }));
  // control desk: a board with a screen, and a desk top with knobs
  out.push(K.slab(box(x + 16.4, y + 1.6, 16, 3, 0.5), Z, 13, { tone: "hi", bevel: 0 }), L(K.pane("left", y + 4.6, x + 18, x + 26, Z + 7.6, Z + 11.4) + K.pane("left", y + 4.6, x + 27.4, x + 31, Z + 7.6, Z + 11.4), { tone: "lo" }));
  out.push(K.slab(box(x + 16.4, y + 4.6, 16, 6.4, 0.5), Z, 5, { tone: "hi", bevel: 0 }), ...[19.4, 24.4, 29.4].map((q) => K.post(x + q, y + 7.6, 1.5, Z + 5, 1.4)));
  // lever bank
  out.push(K.slab(box(x + 1.6, y + 14.6, 14, 9.6, 0.8), Z, 3.4, { bevel: 0 }), ...[4.4, 8.6, 12.8].map((q) => K.post(x + q, y + 19.4, 0.7, Z + 3.4, 4, { crease: "none" }) + K.post(x + q, y + 19.4, 1.5, Z + 7.4, 1.6)));
  out.push(K.slab(box(x + 19, y + 13.4, 12.4, 11.4, 1), Z, 1.4, { bevel: 0 }));
  return out.join("");
};
const SHOP = SHOPS.map(shop);
const block = (i: number, on: boolean) => K.slab(box(SHOPS[i].x + 20.6, SHOPS[i].y + 15, 9.2, 8.2, 0.8), Z + 1.4, 5, { tone: on ? "hi" : "mid", hue: on ? "clay" : undefined, bevel: 0 });

/* GPU: 132 teams in 11 rows. Each has a thin control strip and four keys. */
const ROWS = 11, COLS = 12, team = (r: number, c: number) => ({ x: FX[1] + 5.4 + c * 12, y: FY + 16 + r * 10.4 });
const cols = Array.from({ length: COLS }, (_, c) => c), small = (x: number, y: number, w: number, d: number, z: number, h: number) => k.slabOf(box(x, y, w, d, 0.3), z, h, P, 1);
const BASES = Array.from({ length: ROWS }, (_, r) => S(join(cols.map((c) => { const u = team(r, c); return small(u.x, u.y, 11, 9.4, FZ, 0.5); })), { tone: "lo", crease: "none" }) + S(join(cols.map((c) => { const u = team(r, c); return small(u.x + 0.5, u.y + 0.3, 10, 1, FZ + 0.5, 0.7); })), { tone: "mid", crease: "none" }));
const keysOf = (r: number, list: number[], on: boolean) => [0, 1].map((q) => S(join(list.flatMap((c) => [0, 1].map((p) => { const u = team(r, c); return small(u.x + 0.5 + p * 5.4, u.y + 2 + q * 3.7, 4.6, 2.8, FZ + 0.5, 1.3); }))), { tone: on ? "hi" : "lo", hue: on ? "clay" : undefined, crease: "none" })).join("");
const KEYS = { on: BASES.map((_, r) => keysOf(r, cols, true)), off: BASES.map((_, r) => keysOf(r, cols, false)) };
const ONE = { shop: 13, row: 10, col: 6 };
const ONE_KEY = (() => { const u = team(ONE.row, ONE.col); return S(small(u.x + 5.9, u.y + 5.7, 4.6, 2.8, FZ + 0.5, 5), { tone: "hi", hue: "clay", crease: "none" }); })();

const secs = (s: number) => `${num(s, s < 1 ? 2 : 1)} s`;
export function ExpertsOrArmy() {
  const [job, setJob] = useState<Job | null>(null);
  const [go, setGo] = useState(0);
  const need = job ? JOBS[job] : [0, 0], all = Math.max(...need), t = useClip(go, all * 1000), busy = t < 1;
  const at = need.map((n) => Math.min(n, t * all)), part = need.map((n, i) => (n ? at[i] / n : 0)), works = part.map((p) => busy && p < 1);
  const give = (j: Job) => { setJob(j); setGo(go + 1); };
  const beat = (i: number, lag = 0) => (works[i] ? Math.abs(Math.sin(at[i] * 13 + lag)) : 0);
  const on = (i: number, one: boolean) => (job === "one" ? one : true);
  const name = (i: number) => `${["CPU", "GPU"][i]}${job ? `: ${secs(at[i])}` : ""}`;
  const label = (i: number, dx = 0): [number, number] => { const p = K.at([FX[i] + FW / 2, CLOCK.y, CLOCK.z + CLOCK.r + 7]); return [p[0] + dx, p[1]]; };
  return (
    <Plate title="A CPU is for haste, a GPU is for volume"
      controls={<><Btn on={job === "one"} disabled={busy} onClick={() => give("one")}>One long task</Btn><Btn on={job === "many"} disabled={busy} onClick={() => give("many")}>Same step, many numbers</Btn></>}
      say={!job ? <><b>Two floors of the same size.</b> Red does the arithmetic. White machinery decides what to do next. Gold is cache, memory kept close. Give both floors the same job.</>
        : job === "one" ? <><b>{num(STEPS / 1e9, 0)} billion steps, each waiting for the one before.</b> {busy ? "The task cannot be shared out, so one worker does it on each floor. The clocks run at about real speed." : <>One expert took <b>{secs(need[0])}</b> and one small worker took <b>{secs(need[1])}</b>. Nobody else could help. This counts one step per tick. An expert&apos;s guessing and reordering often widen the gap.</>}</>
        : <><b>{num(OPS / 1e12, 0)} trillion small steps, none waiting for another.</b> {busy ? "Every worker on both floors can join in. The clocks run at about real speed." : <>The army took <b>{secs(need[1])}</b> and the experts took <b>{secs(need[0])}</b>, about {Math.round(need[0] / need[1])} times as long. This is at peak speed, with all numbers already at hand.</>}</>}>
      <Scene w={W} h={H} label={`Two factory floors of equal size. The CPU floor has 16 workshops with a cupboard, a control desk and one arithmetic block each. The GPU floor has 132 small teams of arithmetic keys. ${job ? `CPU clock ${secs(at[0])}, GPU clock ${secs(at[1])}.` : "Both clocks are at zero."}`}>
        {(f) => <>
          <Art html={BACK} />
          {[0, 1].map((i) => <Art key={i} html={hand(i, at[i])} />)}
          {SHOP.map((s, i) => <g key={i}><Art html={s} /><Art html={block(i, on(0, i === ONE.shop))} transform={k.translateAlong(P, [0, 0, on(0, i === ONE.shop) ? 3 * beat(0, i) : 0])} /></g>)}
          {BASES.map((b, r) => <g key={r}><Art html={b} /><Art html={KEYS[on(1, false) ? "on" : "off"][r]} transform={k.translateAlong(P, [0, 0, job === "many" ? 1.4 * beat(1, r * 0.5) : 0])} /></g>)}
          {job === "one" && <Art html={ONE_KEY} transform={k.translateAlong(P, [0, 0, 1.6 * beat(1)])} />}
          {[0, 1].map((i) => <Art key={i} html={done(i, Math.floor(part[i] * 20 + 1e-6))} />)}
          {[0, 1].map((i) => <Name key={i} at={label(i)} f={f} dy={-8}>{name(i)}</Name>)}
          <Name at={K.at([FX[0] + 50, 98, -16])} f={f} dy={26}>16 experts</Name>
          <Name at={K.at([FX[1] + 22, 98, -16])} f={f} dy={26}>132 small teams</Name>
        </>}
      </Scene>
      <table className="mt-4 w-full text-left text-[0.9rem] text-soft tabular-nums [&_td]:pr-2 [&_td]:py-1 [&_th]:pr-2 [&_th]:py-1 [&_th]:font-medium [&_th]:text-ink [&_tr]:border-t [&_tr]:border-line">
        <tbody>
          <tr><th scope="col"><span className="sr-only">Chip</span></th><th scope="col">Cores</th><th scope="col">Clock, GHz</th><th scope="col">FP32 lanes</th><th scope="col">TFLOP/s</th></tr>
          <tr><th scope="row">CPU</th><td>16</td><td>~5</td><td>~512</td><td>~5</td></tr>
          <tr><th scope="row">H100</th><td>132</td><td>~1.8</td><td>16,896</td><td>~67</td></tr>
        </tbody>
      </table>
      <p className="mt-2 text-[0.85rem] leading-relaxed text-muted">One red block or key stands for 32 lanes. NVIDIA calls its cores SMs. TFLOP/s is the peak for FP32. The floors are not to scale.</p>
    </Plate>
  );
}
