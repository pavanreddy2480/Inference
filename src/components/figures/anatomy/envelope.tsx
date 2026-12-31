"use client";
/** A mail-room bench: any number of words go into one envelope, and the envelope costs the same each time. A caliper measures what one word costs. */
import { useState } from "react";
import { Btn, num, Plate, Range } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, k, kit, L } from "@/components/iso/parts";
import type { Point3 } from "@/components/iso/iso-kit";

/* The chapter's rough 45 nm model: 70 pJ to run one instruction, 4.6 pJ for each 32-bit multiply-add it starts. */
const OVER = 70, MATH = 4.6, MOST = 8;
const cost = (n: number) => OVER / n + MATH;

const W = 640, H = 350;
const BENCH = box(-212, -66, 420, 172, 8);
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [150, -60, 100]], W, H, { pad: 8, headroom: 6, azimuth: 58 });
const K = kit(P);
/* Three stations in a row on one table: words, envelope, sent mail. */
const DECK = 8, TOP = DECK + 4, EW = 126, ED = 94, EY = -46, LX = -184, MX = -74, SX = 60, STEP = SX - MX;
const WIN = { x: 23, y: 23, w: 98, d: 65 }, FEED = MX + WIN.x - LX - 2, PX = 6, PY = 3.95; // the envelope's window, and the pitch of the words in it
const mix = (hue: string, p: number, on: string) => `color-mix(in srgb,var(--${hue}) ${p}%,${on})`;
const quad = (p: Point3[]) => k.pathOf(p.map(K.at), true);
const EDGE = mix("ochre", 50, "var(--ink)");

/** The words, laid out like text: 16 in a line. Walls first, then tops, which is a correct order for tiles of one height. */
function words(n: number, h: number) {
  if (h < 0.05) return "";
  const front: string[] = [], side: string[] = [], top: string[] = [];
  for (let i = 0; i < n; i++) {
    const x = WIN.x + 1.4 + (i % 16) * PX, y = EY + WIN.y + 1.2 + Math.floor(i / 16) * PY, w = 5, d = 2.9;
    front.push(quad([[x, y + d, 0], [x + w, y + d, 0], [x + w, y + d, h], [x, y + d, h]]));
    side.push(quad([[x + w, y, 0], [x + w, y + d, 0], [x + w, y + d, h], [x + w, y, h]]));
    top.push(quad([[x, y, h], [x + w, y, h], [x + w, y + d, h], [x, y + d, h]]));
  }
  const p = (d: string[], fill: string) => `<path d="${d.join("")}" style="fill:${fill};stroke:${mix("clay", 60, "var(--ink)")};stroke-width:.5;stroke-linejoin:round"/>`;
  return p(side, mix("clay", 92, "#000")) + p(front, mix("clay", 85, "var(--card)")) + p(top, mix("clay", 65, "var(--card-strong)"));
}

/** One envelope lying flat, 1 unit thick, built at x = 0. */
const SHEET = K.slab(box(0, EY, EW, ED, 1.4), 0, 1, { tone: "hi", hue: "ochre", bevel: 0 });
const LINING = `<path d="${quad([[3, EY + 3, 1], [EW - 3, EY + 3, 1], [EW - 3, EY + ED - 3, 1], [3, EY + ED - 3, 1]])}" style="fill:var(--card);stroke:${EDGE};stroke-width:.6"/>`;
const flat = (x: number, y: number, w: number, d: number): Point3[] => [[x, EY + y, 1.2], [x + w, EY + y, 1.2], [x + w, EY + y + d, 1.2], [x, EY + y + d, 1.2]];
/** The front sheet with its window. The words slide in under it. */
const FRONT = `<path d="${quad(flat(0, 0, EW, ED)) + quad(flat(WIN.x, WIN.y, WIN.w, WIN.d))}" fill-rule="evenodd" style="fill:${mix("ochre", 48, "var(--card-strong)")};stroke:${EDGE};stroke-width:.9;stroke-linejoin:round"/>`
  + L([7, 12].map((q, i) => k.lineOnTop([28, EY + q], [i ? 56 : 70, EY + q], 1.2, P)).join(""), { tone: "hi", free: true });
/** The flap, hinged on the short side where the words go in: 0 is folded over, 1 stands open. */
const flap = (open: number) => {
  const a = open * 2, at = (q: number, y: number): Point3 => [q * Math.cos(a), EY + y, 1.4 + q * Math.sin(a)];
  return `<path d="${quad([at(0, 0.6), at(19, 32), at(21, 38), at(21, 56), at(19, 62), at(0, ED - 0.6)])}" style="fill:${mix("ochre", open > 0.5 ? 62 : 38, "var(--card-strong)")};stroke:${EDGE};stroke-width:.9;stroke-linejoin:round"/>`;
};
const STAMP_AT = box(EW - 32, EY + 3, 27, 16.5, 0.4);
const STAMP = `<path d="${k.planOutline(STAMP_AT, 1.3, P)}" style="fill:var(--card);stroke:var(--anatomy-hi);stroke-width:1"/>` + L(k.planOutline(k.insetPlan(STAMP_AT, 2), 1.3, P), { tone: "mid" })
  + `<path d="${k.ring(STAMP_AT.x + 13.5, STAMP_AT.y + 8.2, 4.6, 1.3, P, 24)}" style="fill:${mix("ochre", 70, "var(--card)")};stroke:var(--anatomy-hi);stroke-width:.8"/>`;
const PILE = [0, 1, 2].map((i) => K.slab(box(0, EY, EW, ED, 1.4), DECK + i * 1.33, 1.33, { tone: "hi", hue: "ochre", bevel: 0 })).join("");

const TABLE = box(-193, -52, 388, 106, 4);
const BACK = (() => {
  const out = [K.bench(BENCH), K.slab(k.insetPlan(TABLE, 3), 0, 3, { tone: "lo" }), K.slab(TABLE, 3, DECK - 3, { tone: "hi", bevel: 0.8 })];
  for (const [x, y] of k.corners(TABLE, 5)) out.push(K.screw(x, y, DECK, 1.2));
  // the tray for the words, level with the envelopes
  const tray = box(LX - 5, EY, 107, ED, 2);
  out.push(K.slab(tray, DECK, TOP - DECK, { tone: "hi" }), L(k.planOutline(box(LX + 1, EY + WIN.y - 1, WIN.w + 2, WIN.d + 2, 1), TOP, P), { tone: "mid" }));
  const holes: Point3[] = []; for (let i = 0; i < 256; i++) holes.push([LX + 5.9 + (i % 16) * PX, EY + WIN.y + 2.6 + Math.floor(i / 16) * PY, TOP]);
  out.push(D(holes.map(K.at), { size: 0.5, tone: "lo" }));
  // guide rails along the far edge
  out.push(K.slab(box(MX, -51, SX + EW - MX, 3, 0.8), DECK, 5));
  return out.join("");
})();
/** The stamp press: a column behind the sent mail, an arm over the envelope's corner, and a head that comes down. */
const HX = SX + STAMP_AT.x + 13.5, HY = STAMP_AT.y + 8;
const COLUMN = K.slab(box(HX - 13, -64, 26, 11, 2), 0, 12) + K.slab(box(HX - 7, -62, 14, 8, 1.5), 12, 62, { tone: "hi" }) + L([24, 34, 44].map((z) => K.pane("left", -54, HX - 4, HX + 4, z, z + 3)).join(""));
const ARM = K.slab(box(HX - 8, -62, 16, HY + 72, 2), 74, 9, { tone: "hi", bevel: 0.8 }) + k.corners(box(HX - 8, -62, 16, HY + 72, 2), 3.6).map(([x, y]) => K.screw(x, y, 83, 1.1)).join("") + K.post(HX, HY, 5, 83, 3) + K.post(HX, HY, 2.2, 86, 6, { crease: "none" }) + K.knurled(HX, HY, 5.4, 91, 5, 20);
const HEAD_UP = 40;
const head = (up: number) => K.slab(box(HX - 13, HY - 8, 26, 16, 1), TOP + 2 + up, 4, { tone: "lo" }) + K.slab(box(HX - 14, HY - 9, 28, 18, 2), TOP + 6 + up, 6, { tone: "hi" }) + K.post(HX, HY, 3, TOP + 12 + up, 74 - TOP - 12 - up, { crease: "none" });

/* The pusher that slides the words into the envelope. */
const HOUSE = K.slab(box(-209, -14, 14, 30, 2), 0, 21, { tone: "hi" }) + [-9, 11].map((y) => K.screw(-202, y, 21, 1.2)).join("");
const pusher = (dx: number) => K.slab(box(LX - 2.6, EY + WIN.y, 5, WIN.d, 0.8), TOP + 0.4, 0.9, { tone: "hi", bevel: 0 }).replace(/^/, `<g transform="${k.translateAlong(P, [dx, 0, 0])}">`) + "</g>" + K.slab(box(-195, -1, LX + 2.4 + dx + 195, 4, 0.6), TOP + 0.4, 0.9, { tone: "hi", bevel: 0 });

/* The caliper: one word's energy as a bar, 4 units of length for each picojoule. */
const PJ = 4, X0 = -164, BY = 76, BD = 14, BZ = 5, BH = 11, RAIL = box(-190, 66, 372, 32, 3);
const RULE = (() => {
  const out = [K.slab(RAIL, 0, BZ, { tone: "hi", bevel: 0.6 })], y = RAIL.y + RAIL.d;
  const t = k.topTicks(X0, X0 + 80 * PJ, 5 * PJ, 2, y - 0.4, BZ, [-3.4, -6], P);
  out.push(L(t.minor, { tone: "mid" }), L(t.major, { tone: "hi" }), K.screw(-184, 71, BZ, 1.2), K.screw(176, 71, BZ, 1.2), K.screw(176, 93, BZ, 1.2));
  out.push(K.slab(box(X0 - 9, 70, 9, 24, 1.4), BZ, 19, { tone: "hi" }));
  return out.join("");
})();
const jaw = (x: number) => K.slab(box(x, 70, 6, 24, 1), BZ, 17, { tone: "hi" }) + K.slab(box(x, 68, 22, 28, 2), BZ + 17, 5, { tone: "hi" }) + K.post(x + 14, 82, 4.6, BZ + 22, 1.4) + K.knurled(x + 14, 82, 3.8, BZ + 23.4, 5, 18);
const bar = (n: number) => K.slab(box(X0, BY, MATH * PJ, BD, 0.1), BZ, BH, { tone: "hi", hue: "clay", bevel: 0 }) + K.slab(box(X0 + MATH * PJ, BY, (OVER / n) * PJ, BD, 0.1), BZ, BH, { tone: "hi", hue: "ochre", bevel: 0 });

const pj = (v: number) => num(v + 1e-9, v < 1 ? 2 : 1).replace(/\.0$/, ""), many = (n: number) => (n === 1 ? "1 word" : `${n} words`);
export function SharedEnvelope() {
  const [lg, setLg] = useState(0);
  const [sent, setSent] = useState({ n: 1, was: 1 });
  const [go, setGo] = useState(0);
  const [pick, setPick] = useState(0);
  const t = useClip(go, 5200), pop = useClip(pick, 420), busy = t < 1, n = 2 ** lg;
  const feed = stage(t, 0, 0.24), home = stage(t, 0.26, 0.42), shut = stage(t, 0.42, 0.53), slide = stage(t, 0.54, 0.7), press = stage(t, 0.71, 0.78) - stage(t, 0.8, 0.87), next = stage(t, 0.76, 0.9);
  const shares = 1 / sent.was + (1 / sent.n - 1 / sent.was) * stage(t, 0.84, 1), shown = 1 / shares; // the ochre bar changes by length
  const send = () => { setSent({ n, was: sent.n }); setGo(go + 1); };
  const e = cost(sent.n), gain = cost(1) / e, part = MATH / e, pct = `${Math.round(part * 100)}%`, gone = busy ? sent.was : sent.n;
  const push = <Art html={pusher(FEED * (busy ? feed - home : 0))} />;
  const lift = (x: number) => k.translateAlong(P, [x, 0, TOP]);
  return (
    <Plate title="More words, same envelope"
      controls={<><Range label="Words" value={lg} min={0} max={MOST} show={`${n}`} onChange={(q) => { if (!busy) { setLg(q); setPick(pick + 1); } }} />
        <Btn main disabled={busy} onClick={send}>Send</Btn>{[0, 3, 8].map((q) => <Btn key={q} on={lg === q} disabled={busy} onClick={() => { setLg(q); setPick(pick + 1); }}>{many(2 ** q)}</Btn>)}</>}
      say={busy ? <><b>Sending {many(sent.n)} in one envelope.</b> A word is one multiply-add. The envelope is everything around it: fetching the instruction and working out what it means. It costs {OVER} pJ however many words are inside.</>
        : n !== sent.n ? <><b>{many(n)} ready for the next envelope.</b> The bar in front still shows the last letter, with {many(sent.n)}. Press Send.</>
        : <><b>{sent.n === 1 ? "One word per envelope" : `${sent.n} words share one envelope`}:</b> each multiply-add pays {pj(OVER / sent.n)} pJ for the envelope and {MATH} pJ for the math, <b>{pj(e)} pJ</b> in all. The math is <b>{pct}</b> of it. {sent.n === 1 ? "Put more words in the next one." : <>That is <b>{num(gain, 1)} times</b> the work per joule of one word per envelope.</>} Simplified: one envelope price for every size, and memory is left out.</>}>
      <Scene w={W} h={H} label={`A mail-room bench. ${many(n)} ready in the tray. The last envelope sent holds ${many(gone)}. ${busy ? "" : `A caliper shows the energy of one word: ${pj(e)} picojoules, of which ${pct} is the math.`}`}>
        {(f) => <>
          <Art html={BACK} /><Art html={COLUMN} />
          {(!busy || t > 0.92) && <Art html={words(n, +(1.4 * (busy ? stage(t, 0.92, 1) : pop)).toFixed(2))} transform={lift(MX - FEED)} />}
          <Art html={PILE} transform={k.translateAlong(P, [MX, 0, 0])} /><Art html={PILE} transform={k.translateAlong(P, [SX, 0, 0])} />
          <Art html={SHEET + LINING} transform={lift(SX)} /><Art html={words(gone, 1.1)} transform={k.translateAlong(P, [SX, 0, TOP + 1])} /><Art html={FRONT + STAMP + flap(0)} transform={lift(SX)} />
          <Art html={HOUSE} />{!busy && push}
          {/* the next envelope in the pile, then the one that is being sent */}
          {(!busy || slide > 0) && <Art html={SHEET + LINING + FRONT + flap(busy ? next : 1)} transform={lift(MX)} />}
          {busy && <g transform={k.translateAlong(P, [MX + STEP * slide, 0, TOP + 5.2 * slide * (1 - slide)])}>
            <Art html={SHEET + LINING} /><Art html={words(sent.n, 1.1)} transform={k.translateAlong(P, [-FEED * (1 - feed), 0, 1])} />
            {slide === 0 && <g transform={k.translateAlong(P, [-MX, 0, -TOP])}>{push}</g>}<Art html={FRONT + (t > 0.78 ? STAMP : "") + flap(1 - shut)} /></g>}
          {busy && slide > 0 && push}
          <Art html={head(HEAD_UP * (1 - press)) + ARM} />
          <Art html={RULE} /><Art html={bar(shown) + jaw(X0 + cost(shown) * PJ)} />
          <Name at={K.at([LX + 56, EY, TOP])} f={f} dy={-24} c="var(--clay)">Words: {n}</Name>
          <Name at={[W - 4, K.at([HX, -60, 96])[1]]} f={f} dy={-12} a="end" c="var(--ochre)">Envelope: {OVER} pJ</Name>
          <Name at={K.at([X0 + 10, 106, -14])} f={f} dy={24} c="var(--clay)">Math {MATH} pJ</Name>
          <Name at={K.at([28, 106, -14])} f={f} dy={30}>One word: {pj(cost(shown))} pJ</Name>
        </>}
      </Scene>
    </Plate>
  );
}
