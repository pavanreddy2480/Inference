"use client";
/** Text becomes numbers: a strip of paper is cut into known pieces, and a drawer hands back the number of each piece. */
import { useState } from "react";
import { Btn, Plate } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S } from "@/components/iso/parts";

/* The numbers are made up. Real tokenizers have their own list, but it is fixed in the same way. */
const ID: Record<string, number> = { The: 464, the: 262, cat: 837, sat: 751, on: 319, mat: 916, is: 318, It: 287, me: 502, how: 703, photo: 5205, synth: 7919, esis: 9339, ing: 278, a: 257 };
const CASE = ["The", "the", "a", "is", "on", "cat", "sat", "mat", "It", "how", "me", "ing", "photo", "synth", "esis"];
const TEXTS = [
  { name: "Common words", pieces: ["The", " cat", " sat", " on", " the", " mat"], say: <>Six words, <b>six pieces</b>: every common word has a drawer of its own. Look closely: <b>The</b> and <b>the</b> are different pieces, with different numbers.</> },
  { name: "New order", pieces: ["The", " mat", " is", " on", " the", " cat"], say: <>The word <b>cat</b> is 837 here too. The same piece always gets the same number, and the order of the numbers keeps the order of the words.</> },
  { name: "Rare word", pieces: ["It", " is", " photo", "synth", "esis"], say: <>Three words, but <b>five pieces</b>. No drawer holds the whole word photosynthesis, so it is cut into three pieces that do have one: photo, synth and esis.</> },
];

const W = 640, H = 400;
const BENCH = box(-180, -62, 374, 118, 8);
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-172, -58, 92], [30, 0, 118]], W, H, { pad: 14, headroom: 4, azimuth: 61 });
const K = kit(P);
const CAB = box(-172, -58, 168, 38, 2), CAB_H = 80, FACE = CAB.y + CAB.d, COLS = 5;
const TABLE = 8, BLADE = 30, MID = 5, DEEP = 18, UP = 26, SIZE = 10.5;
const cell = (i: number) => ({ x: CAB.x + 4 + (i % COLS) * 32.1, z: 57 - Math.floor(i / COLS) * 22.4, w: 31, h: 21 });
const wide = (s: string) => [...s].reduce((a, c) => a + (c === " " ? 0.3 : c === "m" ? 0.92 : "ilt".includes(c) ? 0.36 : c === "T" ? 0.64 : 0.6), 0) * SIZE;

/** Where each piece sits on the strip, and where it ends up on the table. */
const PLANS = TEXTS.map(({ pieces }) => {
  let at = 3, slot = -169;
  const list = pieces.map((s, i) => {
    const w = Math.max(wide(s) + (s[0] === " " || !i ? 3 : 1.6), 0) + (i === 0 ? 2 : 0), p = { text: s.trim(), lead: s[0] === " " ? 3 : 0, w, from: at - 3, slot, drawer: CASE.indexOf(s.trim()) };
    at += w; slot += w + 5;
    return p;
  });
  return { list, length: at - 3 };
});

const drawerFront = (i: number, y: number, lit = false) => {
  const c = cell(i), m = c.x + c.w / 2;
  return K.slab(box(c.x, y, c.w, 2.4, 0.8), c.z, c.h, { tone: lit ? "hi" : "mid", lit })
    + L(K.pane("left", y + 2.4, c.x + 2.6, c.x + c.w - 2.6, c.z + 7.4, c.z + 18.6), { tone: "lo" })
    + k.faceTextSvg(k.sideMatrix([m, y + 2.4], c.z + 10.4, P, "left"), CASE[i], { size: 8.6, tone: "hi", anchor: "middle" })
    + K.slab(box(m - 4, y + 2.4, 8, 2.4, 0.9), c.z + 3, 2, { crease: "none", bevel: 0 });
};
const openDrawer = (i: number, pull: number) => {
  const c = cell(i), p = 15 * pull;
  return `<path class="iso-hole" d="${K.pane("left", FACE, c.x, c.x + c.w, c.z, c.z + c.h)}"/>`
    + K.slab(box(c.x + 0.8, FACE, c.w - 1.6, p, 0.1), c.z, 1.4, { bevel: 0 }) + K.slab(box(c.x + 0.8, FACE, 1.4, p, 0.1), c.z + 1.4, 12, { bevel: 0 })
    + (p > 12 ? [0, 1, 2].map((q) => K.slab(box(c.x + 5, FACE + 1, c.w - 10, p - 2.4, 1), c.z + 1.4 + q * 3.6, 3, { tone: "hi", hue: "blue", bevel: 0 })).join("") : "")
    + K.slab(box(c.x + c.w - 2.2, FACE, 1.4, p, 0.1), c.z + 1.4, 12, { bevel: 0 }) + drawerFront(i, FACE + p, true);
};

const BACK = (() => {
  const out = [K.bench(BENCH, { ruler: true })];
  out.push(K.slab(k.insetPlan(CAB, -2), 0, 5), K.slab(CAB, 5, CAB_H - 5, { tone: "hi" }));
  const wall = CAB.x + CAB.w;
  out.push(L([24, 30, 36, 42, 48].map((z) => K.pane("right", wall, -50, -28, z, z + 2.4)).join(""), { tone: "lo" }));
  out.push(L(K.pane("right", wall, -54, -24, 10, 74), { tone: "faint" }), D([[wall, -52, 12], [wall, -26, 12], [wall, -52, 72], [wall, -26, 72]].map((p) => K.at(p as [number, number, number])), { size: 0.6 }));
  return out.join("");
})();
const FRONTS = CASE.map((_, i) => drawerFront(i, FACE));
const LID = (() => { const top = k.insetPlan(CAB, -2.4); return K.slab(top, CAB_H, 4, { tone: "hi", bevel: 0.8 }) + L(k.planOutline(k.insetPlan(top, 4), CAB_H + 4, P), { tone: "faint" }) + k.corners(top, 8).map(([x, y]) => K.screw(x, y, CAB_H + 4, 1.5)).join(""); })();

const TABLES = (() => {
  const out: string[] = [], a = box(-174, -5.4, 196, 43, 2), b = box(38, -12, 150, 34, 2);
  out.push(K.slab(a, 0, TABLE, { tone: "hi" }), L(k.lineOnTop([-174, 17.4], [22, 17.4], TABLE, P), { tone: "lo" }));
  out.push(K.slab(box(22, -18, 16, 46, 2), 0, TABLE, { tone: "hi" }));
  out.push(K.slab(b, 0, TABLE, { tone: "hi" }), ...k.corners(b, 5).map(([x, y]) => K.screw(x, y, TABLE, 1.3)));
  // the two fences that keep the strip straight
  out.push(K.slab(box(40, -9, 146, 3.4, 0.8), TABLE, 4.4));
  return out.join("");
})();
const FENCE = K.slab(box(40, 15.6, 146, 3.4, 0.8), TABLE, 4.4) + D([48, 80, 112, 144, 176].map((x) => K.at([x, 17.3, TABLE + 4.4])), { size: 0.6 });
/** The pusher: a block between the fences that follows the end of the strip. */
const PUSHER = K.slab(box(0, -5, 24, 20, 1.4), TABLE, 3, { tone: "hi" }) + K.post(17, 5, 2.6, TABLE + 3, 3) + K.knurled(17, 5, 5.4, TABLE + 6, 5, 26) + L(k.ring(17, 5, 3.2, TABLE + 11, P, 20), { tone: "faint" });

const paper = (p: { text: string; w: number; lead: number }) => K.slab(box(0, MID - DEEP / 2, p.w, DEEP, 0.3), TABLE, 1.4, { tone: "hi", bevel: 0 })
  + k.faceTextSvg(k.topMatrix([(p.w + p.lead) / 2, MID + 3.7], TABLE + 1.4, P), p.text, { size: SIZE, tone: "hi", anchor: "middle" });
const tag = (p: { text: string; w: number }) => K.slab(box(0, 20.4, p.w, 15, 1.4), TABLE, 3, { tone: "hi", hue: "blue", bevel: 0 })
  + k.faceTextSvg(k.topMatrix([p.w / 2, 31], TABLE + 3, P), String(ID[p.text]), { size: 8.6, tone: "hi", anchor: "middle" });
const ART = PLANS.map((pl) => pl.list.map((p) => ({ paper: paper(p), tag: tag(p) })));

const POST_BACK = K.post(BLADE, -14, 6, TABLE, 3) + K.post(BLADE, -14, 3.4, TABLE + 3, 80, { crease: "none" });
const POST_FRONT = K.post(BLADE, 24, 6, TABLE, 3) + K.post(BLADE, 24, 3.4, TABLE + 3, 80, { crease: "none" });
const CROWN = K.slab(box(BLADE - 8, -22, 16, 54, 3), TABLE + 82, 9, { tone: "hi", bevel: 0.8 }) + [-14, 24].map((y) => K.screw(BLADE, y, TABLE + 91, 2.4)).join("");
/** The blade slides on both posts. Its lower edge is slanted, as on a real guillotine. */
const KNIFE = (() => {
  const F = G.frameOf([BLADE, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  const blade = S(G.prismOf(F, [[-9, 4], [19, 0], [19, 21], [-9, 21]], -0.8, 0.8, P), { tone: "hi", lit: true });
  return blade + K.slab(box(BLADE - 4.5, -19, 9, 48, 2), 20, 8, { tone: "hi" }) + D([-5, 5, 15].map((y) => K.at([BLADE + 4.5, y, 24])), { size: 0.8 });
})();
const stem = (z: number) => K.post(BLADE, 5, 2.6, z + 28, Math.max(0.5, TABLE + 82 - z - 28), { crease: "none" });
const handle = (z: number) => K.post(BLADE, 5, 2.6, TABLE + 91, Math.max(0.5, z - 8), { crease: "none" }) + K.slab(box(BLADE - 3, -9, 6, 28, 3), TABLE + 91 + Math.max(0.5, z - 8), 5, { tone: "hi" });

export function TokenCutter() {
  const [pick, setPick] = useState(0);
  const [cut, setCut] = useState(false);
  const [go, setGo] = useState(0);
  const t = useClip(go, 5900), busy = t < 1;
  const { list, length } = PLANS[pick], n = list.length;
  const time = cut ? t * (n + 0.6) : -1;
  const at = list.map((_, i) => time - i);
  const fed = list.reduce((a, p, i) => a + p.w * stage(at[i], 0, 0.34), 0);
  const drop = at.reduce((a, u) => a + stage(u, 0.35, 0.44) - stage(u, 0.5, 0.66), 0), z = TABLE + 1.4 + UP * (1 - drop);
  const done = at.filter((u) => u >= 1.34).length;
  const pull = (d: number) => list.reduce((a, p, i) => (p.drawer === d ? Math.max(a, stage(at[i], 0.56, 0.8) - stage(at[i], 1.3, 1.58)) : a), 0);
  const choose = (i: number) => { setPick(i); setCut(false); };
  const text = TEXTS[pick].pieces.join("");
  return (
    <Plate title="Text is cut into pieces that have numbers"
      controls={<><Btn main disabled={busy || cut} onClick={() => { setCut(true); setGo(go + 1); }}>Cut the strip</Btn>{TEXTS.map((q, i) => <Btn key={q.name} on={i === pick} disabled={busy} onClick={() => choose(i)}>{q.name}</Btn>)}</>}
      say={!cut ? <>The strip says <b>{text}</b>. Each drawer holds one known piece and its number. A real set has 30,000 pieces or more; here are 15, with <b>made-up numbers</b>.</>
        : busy ? <>Cut a piece, find its drawer, take its number. <b>{done} of {n}</b> done.</>
        : <>{TEXTS[pick].say} The model gets only the numbers (made up here): <b>{list.map((p) => ID[p.text]).join(", ")}</b>.</>}>
      <Scene w={W} h={H} label={cut && !busy ? `The strip is cut into ${n} pieces, each with a number tag in front: ${list.map((p) => `${p.text} ${ID[p.text]}`).join(", ")}.` : `A paper strip that says ${text} lies in front of a small guillotine. Beside it stands a cabinet of fifteen drawers, one for each known piece.`}>
        {(f) => <>
          <Art html={BACK} />
          {CASE.map((_, i) => { const p = pull(i); return p < 0.02 ? <Art key={i} html={FRONTS[i]} /> : null; })}
          <Art html={LID} />
          {CASE.map((_, i) => { const p = pull(i); return p < 0.02 ? null : <Art key={i} html={openDrawer(i, p)} />; })}
          <Art html={TABLES} />
          {list.map((p, i) => { const s = stage(at[i], 0.5, 0.94); return <Art key={`${pick}-${i}`} html={ART[pick][i].paper} transform={k.translateAlong(P, [(BLADE + p.from - fed) * (1 - s) + p.slot * s, 0, 0])} />; })}
          <Art html={PUSHER} transform={k.translateAlong(P, [Math.max(BLADE + 10, BLADE + length - fed), 0, 0])} />
          <Art html={FENCE} />
          <Art html={POST_BACK} /><Art html={stem(z)} /><Art html={KNIFE} transform={k.translateAlong(P, [0, 0, z])} />
          <Art html={POST_FRONT} /><Art html={CROWN} /><Art html={handle(z)} />
          {list.map((p, i) => {
            const s = stage(at[i], 0.8, 1.34); if (s <= 0) return null;
            const c = cell(p.drawer), x0 = c.x + c.w / 2 - p.w / 2, z0 = c.z + c.h - TABLE;
            return <Art key={`${pick}-${i}`} html={ART[pick][i].tag} transform={k.translateAlong(P, [x0 + (p.slot - x0) * s, -30 * (1 - s), z0 * (1 - s * s) + 9 * Math.sin(Math.PI * s)])} />;
          })}
          <Name at={K.at([CAB.x + CAB.w / 2 + 26, CAB.y, CAB_H + 4])} f={f} dy={-20}>Known pieces</Name>
          <Name at={K.at([BLADE + 22, -26, 92])} f={f} a="start">Cutter</Name>
          <Name at={K.at([136, -62, 0])} f={f} dy={-24}>Text</Name>
          <Name at={K.at([-88, 56, -16])} f={f} dy={38} c={cut ? "var(--ink-blue)" : undefined}>{cut ? "Their numbers" : "Numbers go here"}</Name>
        </>}
      </Scene>
    </Plate>
  );
}
