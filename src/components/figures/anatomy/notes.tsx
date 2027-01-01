"use client";
/** One decode step in a reading room: the big book of weights is read once for everybody, then each reader goes through a private binder of notes. */
import { useState } from "react";
import { Btn, Plate, Range } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S, type Hue } from "@/components/iso/parts";
import type { Flat, Point3, Projection, SolidPaths } from "@/components/iso/iso-kit";
import type { Frame } from "@/components/iso/lathe.mjs";

const sphereOf = (G as unknown as { sphereOf: (c: Point3, r: number, P: Projection, o: { steps: number }) => SolidPaths }).sphereOf;
const USERS = ["Ana", "Bo", "Cy", "Di"], MAX = 8;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const r2 = (v: number) => Math.round(v * 100) / 100;

const W = 640, H = 420;
const BENCH = box(-184, -92, 368, 166, 8);
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-40, -66, 112], [40, -66, 112]], W, H, { pad: 10, headroom: 36, azimuth: 63, elevation: 33 });
const K = kit(P);
const X = [-132, -44, 44, 132], DESK = { y: 22, d: 36, w: 76, z: 20 }, SEAT = 6, BUS = -18;

/* An open book. `v` is the height above the cover and `u` runs across the pages, so a leaf turns in the u-v plane. */
type Book = { F: Frame; half: number; wide: number; thick: number; n: number; hue: Hue };
const TILT = 0.92, c = Math.cos(TILT), s = Math.sin(TILT), STAND: Point3 = [0, -58, 76];
const big: Book = { F: { o: STAND, a: [0, -c, s], u: [1, 0, 0], v: [0, s, c] }, half: 25, wide: 46, thick: 2.2, n: 6, hue: "clay" };
const binder = (i: number, n: number): Book => ({ F: { o: [X[i], DESK.y + DESK.d / 2 + 1, DESK.z + 1.6], a: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] }, half: 13.5, wide: 30, thick: 2.1, n, hue: "ochre" });
const inBook = ({ F }: Book, a: number, u: number, v: number) => K.at([0, 1, 2].map((q) => F.o[q] + F.a[q] * a + F.u[q] * u + F.v[q] * v) as Point3);

/** Leaf j, counted from the top of the unread pile. `p` is how far it has turned: 0 lies right, 1 lies left. */
const leaf = (b: Book, j: number, p: number) => {
  const a = p * Math.PI, h = (1 - p) * (b.n - 1 - j) * b.thick + p * j * b.thick + b.thick / 2, cos = Math.cos(a), sin = Math.sin(a), e = b.thick / 2;
  const poly = ([[1.6, -e], [b.wide, -e], [b.wide, e], [1.6, e]] as Flat[]).map(([r, q]) => [r2(r * cos - q * sin), r2(h + r * sin + q * cos)] as Flat);
  return S(G.prismOf(b.F, poly, -b.half, b.half, P), { tone: "hi", hue: b.hue, crease: "none" });
};
/** What is printed on a pile: rows of weights in the big book, lines of writing in a binder. */
const print = (b: Book, side: 1 | -1, v: number) => {
  const q = (a: number, u: number) => inBook(b, a, side * u, v), grid = b.hue === "clay";
  if (!grid) return L(range(4).map((i) => k.pathOf([q(8 - i * 5.4, 6), q(8 - i * 5.4, i === 3 ? 17 : 26)])).join(""), { tone: "hi", free: true });
  return `<path class="iso-line" data-tone="hi" style="fill:color-mix(in srgb,var(--clay) 88%,var(--ink))" d="${range(4).flatMap((i) => range(5).map((g) => { const a = 19 - i * 10.6, u = 5 + g * 7.8; return k.pathOf([q(a, u), q(a, u + 5.4), q(a - 6.6, u + 5.4), q(a - 6.6, u)], true); })).join("")}"/>`;
};
const open = (b: Book, turned: (j: number) => number) => {
  const p = range(b.n).map(turned), right = range(b.n).filter((j) => p[j] === 0).reverse(), left = range(b.n).filter((j) => p[j] === 1), air = range(b.n).filter((j) => p[j] > 0 && p[j] < 1);
  return [...left.map((j) => leaf(b, j, 1)), left.length ? print(b, -1, left.length * b.thick) : "", ...right.map((j) => leaf(b, j, 0)), right.length ? print(b, 1, right.length * b.thick) : "", ...air.map((j) => leaf(b, j, p[j]))].join("");
};
const cover = (b: Book) => S(G.prismOf(b.F, [[-b.wide - 2.4, -1.6], [b.wide + 2.4, -1.6], [b.wide + 2.4, 0], [-b.wide - 2.4, 0]], -b.half - 2, b.half + 2, P), { tone: "mid", hue: b.hue });
const rings = (b: Book) => { const top = b.n * b.thick + 3; return [-8, 0, 8].map((a) => `<path class="iso-line" data-tone="hi" data-free="" style="stroke-width:1.5" d="${k.pathOf(([[-3, 0], [-3.4, top - 2], [-1.6, top], [1.6, top], [3.4, top - 2], [3, 0]] as Flat[]).map(([u, v]) => inBook(b, a, u, v)))}"/>`).join(""); };

const meter = (x: number) => {
  const m = box(x - 27, -84, 54, 30, 3), out = [K.slab(k.insetPlan(m, -3), 0, 4), K.slab(m, 4, 58, { tone: "hi", bevel: 0.8, inner: L(k.sideSeam(m, 30, P, 4), { tone: "faint" }) })];
  out.push(`<path d="${K.pane("left", -54, x - 21, x + 21, 35, 57)}" class="iso-line" data-tone="hi" style="fill:var(--card)"/>`, ...k.corners(m, 5).map(([a, b]) => K.screw(a, b, 62, 1.3)));
  out.push(L([12, 17, 22].map((z) => K.pane("left", -54, x - 15, x + 15, z, z + 2)).join(""), { tone: "lo" }), K.post(x, -69, 6, 62, 3), K.post(x, -69, 3.6, 65, 3));
  return out.join("");
};
const BACK = (() => {
  const out = [K.bench(BENCH), meter(-140), meter(140)];
  // the stand: foot, column, a sloping board with a ledge that the book leans on
  out.push(K.slab(box(-30, -80, 60, 44, 4), 0, 5, { tone: "hi" }), ...k.corners(box(-30, -80, 60, 44, 4), 6).map(([x, y]) => K.screw(x, y, 5, 1.4)), K.post(0, -60, 9, 5, 3), K.post(0, -60, 6, 8, 54, { crease: "none" }));
  out.push(S(G.prismOf(big.F, [[-52, -6], [52, -6], [52, -1.6], [-52, -1.6]], -30, 31, P), { tone: "hi" }), cover(big));
  // floor strips from the stand to every seat
  out.push(K.slab(box(X[0] - 3, BUS - 3, 270, 6, 1), 0, 1, { tone: "lo", bevel: 0 }), K.slab(box(-3, -36, 6, 15, 0.5), 0, 1, { tone: "lo", bevel: 0 }), ...X.map((x) => K.slab(box(x - 3, BUS + 3, 6, 12, 0.5), 0, 1, { tone: "lo", bevel: 0 })));
  return out.join("");
})();
const LEDGE = S(G.prismOf(big.F, [[-52, -6], [52, -6], [52, 6], [-52, 6]], -32, -28, P), { tone: "hi" });
/** The same strips in the colour of the weights, filled from the stand outward. */
const flow = (p: number, users: number) => {
  const on = X.slice(0, users), out = [K.slab(box(-2, -36, 4, 15 * Math.min(1, p * 3) + 0.1, 0.3), 1, 0.7, { hue: "clay", tone: "hi", bevel: 0 })], reach = 134 * Math.max(0, Math.min(1, (p - 0.3) / 0.5)), a = Math.max(on[0], -reach), b = Math.min(Math.max(0, on[users - 1]), reach);
  if (b - a > 1) out.push(K.slab(box(a - 2, BUS - 2, b - a + 4, 4, 0.5), 1, 0.7, { hue: "clay", tone: "hi", bevel: 0 }));
  for (const x of on) if (reach >= Math.abs(x)) out.push(K.slab(box(x - 2, BUS + 2, 4, 12, 0.3), 1, 0.7, { hue: "clay", tone: "hi", bevel: 0 }));
  return p > 0 ? out.join("") : "";
};
const body = (x: number) => K.post(x, SEAT, 11, 0, 3, { tone: "lo" }) + K.post(x, SEAT, 9.5, 3, 27, { tone: "hi", crease: "none" }) + K.post(x, SEAT, 7, 30, 3, { tone: "hi" }) + K.post(x, SEAT, 3.4, 33, 4) + S(sphereOf([x, SEAT, 44], 9, P, { steps: 32 }), { tone: "hi" });
const BODY = X.map(body);
/** Two eyes on the head. 0 looks down at the binder, 1 looks back at the big book. */
const eyes = (x: number, back: number) => { const q = Math.PI / 2 + Math.PI * back; return D([-0.42, 0.42].filter((e) => Math.sin(q + e) > 0.05 ).map((e) => K.at([x + 8.8 * Math.cos(q + e), SEAT + 8.8 * Math.sin(q + e), 43.5])), { size: 1.5, tone: "hi" }); };
const desk = (i: number, on: boolean) => {
  const { y, d, w, z } = DESK, x = X[i] - w / 2, out = [K.slab(box(x + 3, y + 3, w - 6, d - 6, 1), 0, z - 3, { tone: "mid", crease: "none" }), K.slab(box(x, y, w, d, 2), z - 3, 3, { tone: "hi", bevel: 0.5 })];
  out.push(`<path d="${K.pane("left", y + d - 3, X[i] - 20, X[i] + 20, 2, z - 4.5)}" class="iso-line" data-tone="lo" style="fill:var(--card)"/>`, k.faceTextSvg(k.sideMatrix([X[i], y + d - 3], 4.8, P, "left"), USERS[i], { size: 13, tone: on ? "hi" : "lo", anchor: "middle" }));
  return out.join("");
};
/** Labels keep their size on a phone, so there they move sideways to stay clear of each other. */
const apart = (at: Point3, by: number, f: number): [number, number] => { const [x, y] = K.at(at); return [x + by * Math.max(0, f - 1), y]; };
const DESKS = X.map((_, i) => [desk(i, false), desk(i, true)]);

export function PrivateNotes() {
  const [users, setUsers] = useState(4), [pages, setPages] = useState(3);
  const [read, setRead] = useState(false); // has this room done its step?
  const [run, setRun] = useState({ n: 0, ms: 0, again: false });
  const t = useClip(run.n, run.ms), busy = t < 1;
  const set = (u: number, p: number) => { setUsers(u); setPages(p); setRead(false); setRun({ n: run.n + 1, ms: 0, again: false }); };
  const step = () => { setRun({ n: run.n + 1, ms: 3400 + pages * 260, again: read }); setRead(true); };
  // the clip: leaves go back if they were turned, the big book is read, heads come down, then the binders are read
  const turn = (n: number, a: number, b: number) => (j: number) => {
    if (!read) return 0;
    const home = run.again ? 1 - stage(t, 0.01 + 0.03 * (1 - j / n), 0.07 + 0.03 * (1 - j / n)) : 0, w = (b - a) / (n + 0.6);
    return r2(t < a ? home : stage(t, a + j * w, a + (j + 1.6) * w));
  };
  const A = [0.13, 0.42], B = [0.55, 0.98], look = read ? stage(t, 0.06, 0.12) - stage(t, 0.45, 0.53) : 0, sent = read ? stage(t, 0.2, 0.46) : 0;
  const note = turn(pages, B[0], B[1]), once = read && t >= A[1] ? 1 : 0, each = t < B[0] ? 0 : range(pages).filter((j) => note(j) === 1).length, total = each * users;
  const who = users === 1 ? "Ana" : `all ${users} readers`;
  const digits = (x: number, v: number, hue: string) => <text transform={k.sideMatrix([x, -54], 39, P, "left")} fontSize={20} fontWeight={700} textAnchor="middle" fill={`var(--${hue})`}>{v}</text>;
  return (
    <Plate title="One shared book, a private binder each"
      controls={<>
        <Btn main disabled={busy} onClick={step}>{read ? "One more step" : "One step"}</Btn>
        <Range label="Users" min={1} max={4} value={users} onChange={(v) => set(v, pages)} />
        <Range label="Pages per user" min={1} max={MAX} value={pages} onChange={(v) => set(users, v)} />
      </>}
      say={busy
        ? t < 0.5 ? <><b>First the weights.</b> The big book is read once, from its first leaf to its last. What is read goes to {who} at the same time.</> : <><b>Now the notes.</b> {users === 1 ? "Ana turns every page of her own binder." : "Each reader turns every page of their own binder. Nobody else can use those pages."}</>
        : !read ? <><b>A step writes one new token for each user.</b> The big book holds the weights. Each binder is a KV cache, the model&apos;s notes on that user&apos;s text. Longer text, thicker binder. Press <b>One step</b>.</>
        : <><b>Weights: read 1 time{users > 1 ? `, shared by ${users} users` : ", for 1 user"}. Notes: {users} × {pages} = {total} pages.</b> {users === 1 ? "Add users: the book is still read once, but every user brings another binder." : "More users share the book better. But the notes grow with every user and with longer texts."} (A page is a drawing unit, not a real size.)</>}>
      <Scene w={W} h={H} label={`A reading room. One big open book of weights stands in the middle. ${users} of 4 desks are taken, each with a ring binder of ${pages} pages. Weights read: ${once} times. Note pages read: ${total}.`}>
        {(f) => <>
          <Art html={BACK} />{digits(-140, once, "clay")}{digits(140, total, "ochre")}
          <Art html={open(big, turn(big.n, A[0], A[1]))} /><Art html={LEDGE} />
          <Art html={flow(sent, users)} />
          {X.map((x, i) => { const b = binder(i, pages), on = i < users; return <g key={i}>
            {on && <><Art html={BODY[i]} /><Art html={eyes(x, look)} /></>}
            <Art html={DESKS[i][+on]} />
            {on && <><Art html={cover(b)} /><Art html={open(b, note)} /><Art html={rings(b)} /></>}</g>; })}
          <Name at={apart([-140, -84, 62], -36, f)} f={f} dy={-14} c="var(--clay)">Weights read</Name>
          <Name at={apart([140, -84, 62], -22, f)} f={f} dy={-14} c="var(--ochre)">Notes read</Name>
          <Name at={apart([-14, -76, 106], 34, f)} f={f} dy={-16} c="var(--clay)">Weights, shared</Name>
          <Name at={K.at([-40, 74, -16])} f={f} dy={30} c="var(--ochre)">Notes, private</Name>
        </>}
      </Scene>
    </Plate>
  );
}
