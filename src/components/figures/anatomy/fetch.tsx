"use client";
/** Fetching against math, on a timing bench. Two boards with the same holes: one peg is the time the chip needs for the math of one word. */
import { useState } from "react";
import { Btn, num, Plate } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S, type Hue } from "@/components/iso/parts";
import type { SolidPaths } from "@/components/iso/iso-kit";

/* One word from an 8-billion-parameter model on an H100, at best possible speeds. */
const BYTES = 16e9, READ = 3.35e12, OPS = 16e9, MATH = 989e12;
const PEG = (OPS / MATH) * 1000; // ms: one peg
const timesOf = (memory: number, math: number) => ({ fetch: (BYTES / (READ * memory)) * 1000, math: PEG / math });
/** The replay: this many times slower than real life. */
const SLOW = 1200, TAP = 700;

const W = 640, H = 396, COLS = 25, ROWS = 12, GAP = 5.8;
const BENCH = box(-168, -86, 336, 176, 8);
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-150, -76, 74], [100, -70, 92]], W, H, { pad: 12, headroom: 2, azimuth: 57 });
const K = kit(P);
const BOARDS = [-157, 6].map((x) => box(x, 2, 151, 77, 3)), TOP = 6;
const ROAD = -46, DOCK = -72, UNDER = 100, REST = 46, HIT = 23;
const hole = (b: number, i: number) => ({ x: BOARDS[b].x + 6 + (i % COLS) * GAP, y: BOARDS[b].y + 6.6 + Math.floor(i / COLS) * GAP });

/** Many small solids that never overlap on screen, joined into one so that 300 pegs stay light. */
const join = (list: SolidPaths[]): SolidPaths => ({ ...list[0], fill: list.map((s) => s.fill).join(""), shades: list[0].shades.map((_, i) => list.map((s) => s.shades[i]).join("")) as SolidPaths["shades"], top: list.map((s) => s.top).join(""), crease: list.map((s) => s.crease).join(""), outline: list.map((s) => s.outline).join("") });
const pegs = (b: number, from: number, to: number, hue: Hue, h = 4) => {
  const list: SolidPaths[] = [];
  for (let i = from; i < to; i++) { const { x, y } = hole(b, i); list.push(k.cylinder(x, y, 2, TOP, h, P, 12)); }
  return list.length ? S(join(list), { tone: "hi", hue, crease: "none" }) : "";
};
const FULL = Array.from({ length: ROWS }, (_, r) => pegs(0, r * COLS, (r + 1) * COLS, "ochre"));

const CAB = box(-158, -80, 60, 68, 2);
const post = (x: number, y: number) => K.post(x, y, 5, 5, 3) + K.post(x, y, 3.4, 8, 62, { crease: "none" });
const BACK = (() => {
  const out = [K.bench(BENCH)], face = CAB.y + CAB.d, wall = CAB.x + CAB.w;
  // memory: the cabinet of weights
  out.push(K.slab(k.insetPlan(CAB, -2), 0, 4), K.slab(CAB, 4, 62, { tone: "hi" }));
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) {
    const x = CAB.x + 3.4 + c * 18, z = 7 + r * 14.6;
    out.push(K.slab(box(x, face, 17, 2, 0.6), z, 13), L(K.pane("left", face + 2, x + 4, x + 13, z + 7, z + 10.6), { tone: "lo" }), K.slab(box(x + 5, face + 2, 7, 2, 0.8), z + 2.6, 1.8, { crease: "none", bevel: 0 }));
  }
  out.push(K.slab(k.insetPlan(CAB, -1.6), 66, 3.4, { tone: "hi" }), L(k.planOutline(k.insetPlan(CAB, 4), 69.4, P), { tone: "faint" }), ...k.corners(CAB, 5).map(([x, y]) => K.screw(x, y, 69.4, 1.4)));
  out.push(L(K.pane("right", wall, ROAD - 21, ROAD + 21, 7, 43), { tone: "mid" }), `<path class="iso-hole" d="${K.pane("right", wall, ROAD - 17, ROAD + 17, 8, 39)}"/>`, L([49, 54, 59].map((z) => K.pane("right", wall, ROAD - 16, ROAD + 16, z, z + 2)).join(""), { tone: "lo" }));
  // the road
  for (let x = -92; x <= 128; x += 11) out.push(K.slab(box(x, ROAD - 19, 5, 38, 0.8), 0, 1.4, { tone: "lo", bevel: 0 }));
  for (const y of [-14, 10]) out.push(K.slab(box(-96, ROAD + y, 236, 4, 0.8), 1.4, 3, { bevel: 0.3 }));
  out.push(K.slab(box(138, ROAD - 20, 5, 40, 1), 0, 10), K.screw(140.5, ROAD - 14, 10, 1.4), K.screw(140.5, ROAD + 14, 10, 1.4));
  // the chip: bed blocks and the far posts
  for (const y of [ROAD - 34, ROAD + 22]) out.push(K.slab(box(70, y, 62, 13, 2), 0, 5));
  out.push(post(78, ROAD - 28), post(124, ROAD - 28));
  return out.join("");
})();
const NEAR = (() => {
  const crown = box(68, ROAD - 35, 66, 71, 4), out = [post(78, ROAD + 28), post(124, ROAD + 28)];
  out.push(K.slab(crown, 70, 13, { tone: "hi", bevel: 1 }), L(k.planOutline(k.insetPlan(crown, 4), 83, P), { tone: "faint" }), ...k.corners(crown, 8).map(([x, y]) => K.screw(x, y, 83, 1.6)));
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) out.push(K.slab(box(82.4 + c * 9.6, ROAD - 19 + r * 9.8, 7, 7.4, 0.8), 83, 2, { bevel: 0 }));
  out.push(L(K.pane("left", ROAD + 36, 84, 118, 74, 80), { tone: "lo" }));
  return out.join("");
})();
const BOARD_ART = BOARDS.map((b, n) => {
  const out = [K.slab(b, 0, TOP, { tone: "hi", bevel: 0.8 }), L(k.planOutline(k.insetPlan(b, 2), TOP, P), { tone: "faint" })], holes: string[] = [];
  for (let i = 0; i < COLS * ROWS; i++) { const { x, y } = hole(n, i); holes.push(k.ring(x, y, 1.5, TOP, P, 10)); }
  out.push(`<path class="iso-hole" style="stroke:none" d="${holes.join("")}"/>`);
  return out.join("");
}).join("");

const cart = (() => {
  const out: string[] = [];
  for (const y of [-12, 12]) for (const x of [-12, 12]) { const F = G.frameOf([x, ROAD + y, 8], [0, 1, 0], [1, 0, 0], [0, 0, -1]); out.push(S(G.disc(-1.6, 1.6, 4, F, P), { tone: "mid" }), D(G.dotsOf(F, 1.6, 0, 1, P, { all: true }), { size: 0.5 })); }
  out.push(K.slab(box(-20, ROAD - 17, 40, 34, 2), 9.5, 4, { tone: "hi" }));
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) out.push(K.slab(box(-17.8 + c * 9.2, ROAD - 13.2 + r * 9.2, 8, 8, 0.8), 13.5, 8, { tone: "hi", hue: "clay", bevel: 0 }));
  return out.join("") + K.slab(box(20, ROAD - 3, 4, 6, 1), 10, 3, { bevel: 0 });
})();
const ram = (lit: boolean) => {
  const plate = box(80, ROAD - 18, 42, 36, 3);
  return K.slab(plate, 0, 7, { tone: "hi", lit }) + L(k.planOutline(k.insetPlan(plate, 3), 7, P), { tone: "faint" }) + k.corners(plate, 6).map(([x, y]) => K.screw(x, y, 7, 1.3)).join("") + K.post(101, ROAD, 8, 7, 3);
};
const RAM = { on: ram(true), off: ram(false) };

export function FetchVersusMath() {
  const [fast, setFast] = useState<"none" | "math" | "memory">("none");
  const [go, setGo] = useState(0);
  const now = timesOf(fast === "memory" ? 2 : 1, fast === "math" ? 2 : 1), was = timesOf(1, 1);
  const crawl = now.fetch * SLOW, ms = crawl + TAP;
  const t = useClip(go, ms), at = t * ms, busy = t < 1;
  const share = Math.min(1, at / crawl), tap = (at - crawl) / TAP;
  const count = Math.round((now.fetch / PEG) * share), row = Math.floor(count / COLS);
  const z = REST - (REST - HIT) * (stage(tap, 0.05, 0.4) - stage(tap, 0.5, 0.95));
  const set = (v: typeof fast) => { setFast(v === fast ? "none" : v); setGo(go + 1); };
  const all = now.fetch + now.math, before = was.fetch + was.math;
  const load = [K.at([68, ROAD + 36, 83])[0] - 8, K.at([0, -86, 30])[1]] as [number, number];
  return (
    <Plate title="The fetching takes far longer than the math"
      controls={<><Btn main disabled={busy} onClick={() => setGo(go + 1)}>Make one word</Btn><Btn on={fast === "math"} disabled={busy} onClick={() => set("math")}>Math twice as fast</Btn><Btn on={fast === "memory"} disabled={busy} onClick={() => set("memory")}>Memory twice as fast</Btn></>}
      say={busy ? <>This replay is about {SLOW.toLocaleString("en-US")} times slower than real life. <b>One peg is {num(PEG, 3)} ms</b>, the time the math takes. {share < 1 ? "The chip waits while the pegs add up." : "Now the chip strikes once. The strike is slowed even more, or you would miss it."}</>
        : fast === "none" ? <>One word from an 8-billion-parameter model on an H100, at best possible speeds. Fetching 16 GB of weights takes <b>{num(now.fetch, 1)} ms</b>. The 16 billion operations take <b>{num(now.math, 3)} ms</b>, about 300 times less. <b>One peg is {num(PEG, 3)} ms</b>, so the math gets one.</>
        : fast === "math" ? <>With math twice as fast, one word goes from {num(before, 2)} ms to <b>{num(all, 2)} ms</b>. You save half a peg. The wait for memory is still there.</>
        : <>With memory twice as fast, one word goes from {num(before, 2)} ms to <b>{num(all, 2)} ms</b>. Half of the left board is gone, so the word takes about half the time.</>}>
      <Scene w={W} h={H} label={`A cart of weights rolls from the memory cabinet to a press that stands for the chip. The fetching board holds ${count} pegs, the math board holds ${share < 1 ? "none" : "one"}.`}>
        {(f) => <>
          <Art html={BACK} />
          <Art html={cart} transform={k.translateAlong(P, [DOCK + (UNDER + 1 - DOCK) * share, 0, 0])} />
          <Art html={busy && share >= 1 ? RAM.on : RAM.off} transform={k.translateAlong(P, [0, 0, z])} />
          <Art html={K.post(101, ROAD, 5, z + 10, 60 - z, { crease: "none" })} />
          <Art html={NEAR} />
          <Art html={BOARD_ART} />
          {FULL.slice(0, row).map((r, i) => <Art key={i} html={r} />)}
          <Art html={pegs(0, row * COLS, count, "ochre")} />
          {(!busy || tap > 0.4) && <Art html={pegs(1, 0, 1, "clay", fast === "math" ? 2 : 4)} />}
          <Name at={K.at([CAB.x, CAB.y, 69.4])} f={f} dy={-10}>Memory</Name>
          <Name at={K.at([68, ROAD - 35, 83])} f={f} dy={-10}>Chip</Name>
          <Name at={load} f={f} a="end">{f > 1.3 ? "16 GB" : "16 GB of weights"}</Name>
          <Name at={K.at([-80, 90, -16])} f={f} dy={29} c="var(--ochre)">{`Fetching: ${num(now.fetch * share, 1)} ms`}</Name>
          <Name at={K.at([90, 90, -16])} f={f} dy={29} c="var(--clay)">{`Math: ${share < 1 ? 0 : num(now.math, 3)} ms`}</Name>
        </>}
      </Scene>
    </Plate>
  );
}
