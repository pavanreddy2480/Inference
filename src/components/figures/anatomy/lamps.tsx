"use client";
/** Reuse in a matrix multiply as a signal panel: a key in A feeds the bar of one row of lamps in C, a key in B the bar of one column. */
import { useRef, useState, type KeyboardEvent } from "react";
import { Btn, Plate } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, k, kit, L } from "@/components/iso/parts";
import type { Point3 } from "@/components/iso/iso-kit";

const ROWS = 4, SHARED = 4, COLS = 5; // A is 4 × 4, B is 4 × 5, so C is 4 × 5
const A = [[2, 7, 1, 4], [5, 3, 8, 2], [1, 6, 4, 9], [3, 2, 5, 7]], B = [[1, 4, 2, 6, 3], [5, 2, 7, 1, 4], [3, 8, 1, 2, 5], [6, 1, 4, 3, 2]];
type Pick = { m: "A" | "B"; r: number; c: number };
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const usesOf = (p: Pick) => (p.m === "A" ? COLS : ROWS);

const W = 640, H = 382, U = 30, GAP = 24, OFF = -(SHARED * U + GAP), DECK = 8;
const BENCH = box(OFF - 20, OFF - 20, COLS * U - OFF + 40, ROWS * U - OFF + 40, 10);
const HOUSE = box(OFF + 10, OFF + 26, 96, 58, 4), TALL = 44;
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [HOUSE.x, HOUSE.y, TALL + 16]], W, H, { pad: 10, headroom: 0, azimuth: 50, elevation: 35 });
const K = kit(P);
/* Inside one square: the key or lamp sits at the back left, a row bar runs along the front and a column bar along the right. */
const MID = 11.5, BAR = 24, THICK = 5, LOW = DECK + 1.4, HIGH = DECK + 3, UP = 7, CAP = 11;
const originOf = (m: Pick["m"]) => (m === "A" ? [OFF, 0] : [0, OFF]);
const cornerOf = (p: Pick) => { const [x, y] = originOf(p.m); return [x + p.c * U, y + p.r * U]; };

const rowBar = (r: number, a: number, b: number, lit = false) => (b - a < 0.6 ? "" : K.slab(box(a, r * U + BAR, b - a, THICK, 0.6), DECK, LOW - DECK, { tone: lit ? "hi" : "mid", hue: lit ? "ochre" : undefined, bevel: 0 }));
const colBar = (c: number, a: number, b: number, lit = false) => (b - a < 0.6 ? "" : K.slab(box(c * U + BAR, a, THICK, b - a, 0.6), LOW, HIGH - LOW, { tone: lit ? "hi" : "mid", hue: lit ? "ochre" : undefined, bevel: 0 }));
const END_X = COLS * U - 1, END_Y = ROWS * U - 1;

const BASE = (() => {
  const out = [K.bench(BENCH)];
  // the counter house in the far corner
  out.push(K.slab(k.insetPlan(HOUSE, -4), 0, 4), K.slab(HOUSE, 4, TALL - 4, { tone: "hi", bevel: 1, inner: L(k.sideSeam(HOUSE, 9, P, 4), { tone: "faint" }) }));
  const { x, y, w, d } = HOUSE;
  out.push(L(k.planOutline(k.insetPlan(HOUSE, 4), TALL, P), { tone: "faint" }), ...k.corners(HOUSE, 8).map(([a, b]) => K.screw(a, b, TALL, 1.6)));
  for (const q of [26, 70]) out.push(K.post(x + q, y + d / 2, 12, TALL, 2), K.post(x + q, y + d / 2, 10, TALL + 2, 5, { tone: "hi" }), K.post(x + q, y + d / 2, 5, TALL + 7, 3), K.screw(x + q, y + d / 2, TALL + 10, 1.4));
  out.push(K.slab(box(x + 46, y + d / 2 - 2, 4, 4, 1), TALL, 9), K.post(x + 48, y + d / 2, 3.2, TALL + 9, 3));
  out.push(`<path d="${K.pane("left", y + d, x + 9, x + w - 9, 13, 38)}" class="iso-line" data-tone="hi" style="fill:var(--card)"/>`, L(K.pane("left", y + d, x + 6.5, x + w - 6.5, 10.5, 40.5), { tone: "lo" }));
  out.push(L([12, 17, 22, 27, 32].map((z) => K.pane("right", x + w, y + 14, y + d - 14, z, z + 2)).join(""), { tone: "lo" }));
  // the duct that brings the count from the lamp board
  out.push(K.slab(box(x + w + 3, y + d - 16, 20, 9, 1), 0, 6), K.slab(box(-17, y + d - 16, 9, 58, 1), 0, 6), K.slab(box(-18, -9, 13, 14, 1.5), 0, 11, { tone: "hi" }), K.screw(-11.5, -2, 11, 1.8));
  // maker's plate on the bench
  const tag = box(OFF + 28, -44, 62, 20, 1.6);
  out.push(K.slab(tag, 0, 1, { bevel: 0 }), L(k.planOutline(k.insetPlan(tag, 2), 1, P), { tone: "faint" }), L([[-39, 46], [-34, 34], [-29, 40]].map(([q, n]) => k.lineOnTop([tag.x + 8, q], [tag.x + 8 + n, q], 1, P)).join(""), { free: true }));
  // three decks: keys B, keys A, lamps C
  for (const [dx, dy, w0, d0] of [[0, OFF, COLS, SHARED], [OFF, 0, SHARED, ROWS], [0, 0, COLS, ROWS]]) {
    const deck = box(dx - 5, dy - 5, w0 * U + 10, d0 * U + 10, 4);
    out.push(K.slab(deck, 0, DECK, { tone: "hi", bevel: 0.8, inner: L(k.sideSeam(deck, 3, P, 4), { tone: "faint" }) }));
    out.push(L(range(d0 - 1).map((i) => k.lineOnTop([deck.x, dy + (i + 1) * U - 0.5], [deck.x + deck.w, dy + (i + 1) * U - 0.5], DECK, P)).join("") + range(w0 - 1).map((i) => k.lineOnTop([dx + (i + 1) * U - 0.5, deck.y], [dx + (i + 1) * U - 0.5, deck.y + deck.d], DECK, P)).join(""), { tone: "faint" }));
  }
  // a rest under the bars where they cross from deck to deck
  out.push(K.slab(box(-15, 12, 6, 108, 1), 0, DECK), K.slab(box(8, -15, 142, 6, 1), 0, DECK));
  return out.join("");
})();
const ROW_BARS = range(ROWS).map((r) => rowBar(r, OFF + 1, END_X)).join("");
const COL_BARS = range(COLS).map((c) => colBar(c, OFF + 1, END_Y)).join("");
/** Small clamps that hold each bar at the crossing. */
const CLAMPS = range(ROWS).map((r) => K.slab(box(-15, r * U + BAR - 1.4, 6, THICK + 2.8, 0.8), DECK, 3.6, { tone: "hi", bevel: 0 }) + D([K.at([-12, r * U + BAR + 2, DECK + 3.6])], { size: 0.6 })).join("")
  + range(COLS).map((c) => K.slab(box(c * U + BAR - 1.4, -15, THICK + 2.8, 6, 0.8), DECK, 4.6, { tone: "hi", bevel: 0 }) + D([K.at([c * U + BAR + 2, -12, DECK + 4.6])], { size: 0.6 })).join("");

/** A key on its plunger. The finger at its foot hangs over the bar, and touches it only when the key is down. */
const key = (m: Pick["m"], lift: number, on: boolean) => {
  const foot = m === "A" ? LOW : HIGH, z = foot + UP * lift, hue = on ? (m === "A" ? "blue" : "clay") : undefined, out: string[] = [];
  out.push(K.post(MID, MID, 7, DECK, 1), K.post(MID, MID, 4.4, DECK + 1, Math.max(0.2, z - DECK - 1), { crease: "none" }));
  const finger = m === "A" ? box(MID - 3, 21, 6, 6.4, 0.6) : box(21, MID - 3, 6.4, 6, 0.6);
  out.push(K.slab(box(1.5, 1.5, 20, 20, 2.6), z, CAP, { tone: "hi", hue, bevel: 0.7 }), K.slab(finger, z, 2, { tone: "hi", hue, bevel: 0 }));
  return out.join("");
};
const KEY = { A: key("A", 1, false), B: key("B", 1, false) };
const lamp = (on: boolean) => K.slab(box(MID - 2, MID, 4, BAR - MID, 0.4), DECK, 1.2, { tone: "lo", bevel: 0 }) + K.slab(box(MID, MID - 2, BAR - MID, 4, 0.4), DECK, 1.2, { tone: "lo", bevel: 0 })
  + K.post(MID, MID, 9.6, DECK, 2.6) + K.post(MID, MID, 7.6, DECK + 2.6, 5.5, { tone: "hi", hue: on ? "sage" : undefined }) + K.post(MID, MID, 4.6, DECK + 8.1, 2, { tone: "hi", hue: on ? "sage" : undefined });
const LAMP = [lamp(false), lamp(true)];
const GLOW = L(k.ring(MID, MID, 11.6, DECK, P, 32), { tone: "lit" });
const areaOf = (p: Pick) => { const [x, y] = cornerOf(p); return k.planOutline(box(x, y, U, U, 1), DECK + UP + CAP - 4, P); };
const KEYS: Pick[] = [...range(SHARED).flatMap((r) => range(COLS).map((c) => ({ m: "B" as const, r, c }))), ...range(ROWS).flatMap((r) => range(SHARED).map((c) => ({ m: "A" as const, r, c })))];
const same = (a: Pick, b: Pick) => a.m === b.m && a.r === b.r && a.c === b.c;
const valueOf = (p: Pick) => (p.m === "A" ? A : B)[p.r][p.c];

export function OneNumberManyCells() {
  const [pick, setPick] = useState<Pick>({ m: "A", r: 1, c: 2 });
  const [go, setGo] = useState(0);
  const [focus, setFocus] = useState(false);
  const last = useRef<{ A: Pick; B: Pick }>({ A: { m: "A", r: 1, c: 2 }, B: { m: "B", r: 1, c: 1 } });
  const refs = useRef<Record<string, SVGPathElement | null>>({});
  const t = useClip(go, 1700), uses = usesOf(pick), value = valueOf(pick), inA = pick.m === "A";
  const down = stage(t, 0, 0.16), run = Math.max(0, Math.min(1, (t - 0.18) / 0.78)), [x0, y0] = cornerOf(pick);
  // the head of the live bar, and the lamps it has passed
  const from = (inA ? x0 : y0) + MID - 3, end = inA ? END_X : END_Y, head = +(from + (end - from) * run).toFixed(1);
  const lit = range(uses).filter((i) => t === 1 || head >= i * U + MID + 2).length, done = lit === uses;
  const choose = (p: Pick, move = false) => { if (same(p, pick)) return; last.current[p.m] = p; setPick(p); setGo(go + 1); if (move) refs.current[`${p.m}${p.r}${p.c}`]?.focus(); };
  const keys = (e: KeyboardEvent) => {
    const d = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] }[e.key]; if (!d) return;
    e.preventDefault(); e.stopPropagation();
    const r = pick.r + d[0], c = pick.c + d[1]; if (r >= 0 && r < 4 && c >= 0 && c < (inA ? SHARED : COLS)) choose({ m: pick.m, r, c }, true);
  };
  const line = inA ? `row ${pick.r + 1}` : `column ${pick.c + 1}`;
  return (
    <Plate title="One number feeds a whole line of answers"
      controls={<><Btn on={inA} onClick={() => choose(last.current.A)}>A number in A</Btn><Btn on={!inA} onClick={() => choose(last.current.B)}>A number in B</Btn><span className="text-[0.95rem] text-muted">Press any key, or use the arrow keys</span></>}
      say={done
        ? <><b>This {value} is used {uses} times.</b> It is in {line} of {pick.m}, and every answer in {line} of C is made with that whole {inA ? "row" : "column"}. So it is needed once for each {inA ? `of the ${COLS} columns of B` : `of the ${ROWS} rows of A`}.</>
        : <>The key for this {value} is down. It is in {line} of {pick.m}. Watch which answers in C need it.</>}>
      <Scene w={W} h={H} label={`A panel with two banks of number keys, A and B, and a board of 20 lamps, C. The key at row ${pick.r + 1}, column ${pick.c + 1} of ${pick.m} is down. It feeds the ${uses} lamps in ${line} of C.`}>
        {(f) => <>
          <Art html={BASE} />
          <text transform={k.sideMatrix([HOUSE.x + HOUSE.w / 2, HOUSE.y + HOUSE.d], 17.5, P, "left")} fontSize={22} fontWeight={650} textAnchor="middle" fill="var(--ink)">{lit} use{lit === 1 ? "" : "s"}</text>
          <Art html={ROW_BARS} />{inA && run > 0 && <Art html={rowBar(pick.r, from, head, true)} />}
          <Art html={COL_BARS} />{!inA && run > 0 && <Art html={colBar(pick.c, from, head, true)} />}
          <Art html={CLAMPS} />
          <g role="radiogroup" aria-label="Numbers in A and B" onKeyDown={keys}>
            {KEYS.map((p) => { const on = same(p, pick), [x, y] = cornerOf(p), lift = on ? 1 - down : 1; return <g key={`${p.m}${p.r}${p.c}`} transform={k.translateAlong(P, [x, y, 0])}>
              <Art html={on ? key(p.m, +lift.toFixed(2), true) : KEY[p.m]} />
              <text transform={k.topMatrix([MID, MID + 6], (p.m === "A" ? LOW : HIGH) + UP * lift + CAP, P)} fontSize={17} fontWeight={650} textAnchor="middle" fill="var(--ink)">{valueOf(p)}</text></g>; })}
            {KEYS.map((p) => { const on = same(p, pick), id = `${p.m}${p.r}${p.c}`; return <path key={id} ref={(el) => { refs.current[id] = el; }} d={areaOf(p)} fill="transparent" stroke={focus && on ? "var(--focus)" : "none"} strokeWidth={2.5}
              role="radio" aria-checked={on} tabIndex={on ? 0 : -1} aria-label={`${p.m}, row ${p.r + 1}, column ${p.c + 1}: ${valueOf(p)}`} style={{ cursor: "pointer", outline: "none" }}
              onClick={() => choose(p)} onFocus={(e) => setFocus(e.currentTarget.matches(":focus-visible"))} onBlur={() => setFocus(false)} />; })}
          </g>
          {range(ROWS).flatMap((r) => range(COLS).map((c) => { const on = inA ? r === pick.r && c < lit : c === pick.c && r < lit; return <g key={`${r}${c}`} transform={k.translateAlong(P, [c * U, r * U, 0])}>{on && <Art html={GLOW} />}<Art html={LAMP[+on]} /></g>; }))}
          <Name at={K.at([OFF + 40, BENCH.y + BENCH.d, -11] as Point3)} f={f} dy={26} c="var(--ink-blue)">A, 4 × 4</Name>
          <Name at={K.at([104, BENCH.y, 0])} f={f} dy={-26} c="var(--clay)">B, 4 × 5</Name>
          <Name at={[K.at([BENCH.x + BENCH.w, 60, 0])[0], K.at([BENCH.x + BENCH.w, 60, -16])[1]]} f={f} a="start" dy={32} c="var(--sage)">C, the answers</Name>
        </>}
      </Scene>
    </Plate>
  );
}
