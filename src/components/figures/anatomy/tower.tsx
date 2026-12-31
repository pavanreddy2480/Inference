"use client";
/** The eight parts of the course as a model building: every storey stands on the ones below it and slides out like a drawer. */
import { useEase } from "@/components/kit";
import { Art, Name, Scene } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S, type Hue } from "@/components/iso/parts";
import type { Point3 } from "@/components/iso/iso-kit";

const IDS = ["A", "B", "C", "D", "E", "F", "G", "H"];
const SHORT = ["The basics", "The model", "The chip", "Cheaper", "Many people", "Special chips", "Datacenters", "The future"];
/** What each part needs, as the chapter tells it under "Why here". */
const NEEDS: Record<string, string> = { A: "", B: "A", C: "B", D: "C", E: "CD", F: "C", G: "CEF", H: "ABCDEFG" };

const W = 640, H = 420, X0 = -100, X1 = 100, Y0 = -22, Y1 = 22, PITCH = 30, OUT = 18;
const BENCH = box(-122, -38, 244, 104, 8);
const P = k.fitProjection([...k.boxCorners(BENCH, -14, 0), [X0, Y0, 7 * PITCH + 14], [16, 0, 7 * PITCH + 40]], W, H, { pad: 6, azimuth: 57 });
const K = kit(P);
const zOf = (i: number) => i * PITCH;
type O = { hue?: Hue; lit?: boolean; tone?: "hi" | "mid" | "lo" };
const B = (x: number, y: number, w: number, d: number, z: number, h: number, o: O = {}) => K.slab(box(x, y, w, d, Math.min(1, w / 4, d / 4)), z, h, { bevel: 0, ...o });
const table = (x: number, y: number, w: number, d: number, z: number, h: number) => K.depth([[x + 1, y + 1], [x + w - 3, y + 1], [x + 1, y + d - 3], [x + w - 3, y + d - 3]]).map(([a, b]) => B(a, b, 2, 2, z, h - 1.6)).join("") + B(x, y, w, d, z + h - 1.6, 1.6, { tone: "hi" });
const stool = (x: number, y: number, z: number) => K.post(x, y, 3, z, 0.8) + K.post(x, y, 0.9, z + 0.8, 5.6, { crease: "none" }) + K.post(x, y, 3.6, z + 6.4, 1.6, { tone: "hi" });
/** An open shelf against the back wall: `rows` boards, each with a line of things on it. */
const shelf = (x: number, w: number, z: number, h: number, rows: number, item: (row: number, z: number) => string) => {
  const step = (h - 1) / rows, out = [B(x, -18, w, 2, z, h), B(x, -16, 1.4, 9, z, h)];
  for (let r = 0; r < rows; r++) out.push(B(x + 1.4, -16, w - 2.8, 9, z + r * step, 1), item(r, z + r * step + 1));
  out.push(B(x + w - 1.4, -16, 1.4, 9, z, h), B(x, -18, w, 11, z + h - 1, 1, { tone: "hi" }));
  return out.join("");
};
const line = (a: Point3, b: Point3, tone: "hi" | "mid" | "lo" = "mid") => L(k.segment(a, b, P), { tone });
const wheel = (x: number, y: number, z: number, r: number, w: number, o: O = {}) => S(G.disc(0, w, r, G.frameOf([x, y, z], [0, 1, 0], [1, 0, 0], [0, 0, -1]), P), { tone: "mid", ...o });

/** The furniture. `z` is the floor. */
const ROOMS: ((z: number) => string)[] = [
  // A: a school desk with an abacus, and a shelf of first books
  (z) => shelf(-92, 44, z, 18, 2, (r, q) => [0, 1, 2, 3, 4, 5, 6].map((i) => B(-89 + i * 5.2, -14, 3.6, 6, q, 5 + ((i * 2 + r) % 3))).join("")) + table(-36, 2, 76, 17, z, 7) + (() => {
    const out = [B(-24, 9, 44, 5, z + 7, 1.2), B(-24, 10, 2, 3, z + 8.2, 11), B(18, 10, 2, 3, z + 8.2, 11)];
    [0, 1, 2].forEach((r) => { const q = z + 10.4 + r * 3; out.push(line([-22, 11.5, q], [18, 11.5, q], "lo")); [0, 1, 2, 3, 4, 5].forEach((i) => out.push(wheel(-19 + i * 3.2 + (i > 2 - r ? 17 : 0), 10.4, q, 1.6, 2.2, { hue: "clay" }))); });
    return out.join("") + B(-24, 9.6, 44, 4, z + 19, 1.2, { tone: "hi" });
  })() + B(27, 5, 9, 11, z + 7, 0.8, { tone: "hi" }) + stool(-52, 12, z) + stool(50, 12, z),
  // B: a typewriter with a page in it, and finished words in a row
  (z) => shelf(-92, 34, z, 18, 3, (r, q) => [0, 1, 2].map((i) => B(-89 + i * 9.4, -14, 7.6, 7, q, 2.2 + ((i + r) % 2))).join("")) + table(-48, -1, 104, 21, z, 5) + B(-32, 1, 34, 18, z + 5, 3) + B(-30, 2, 30, 8, z + 8, 3) + (() => {
    const out = [B(-24, 5, 18, 0.8, z + 10, 10, { tone: "hi" })];
    [0, 1, 2].forEach((r) => out.push(L(k.segment([-21.4, 5.8, z + 18 - r * 2.2], [r === 2 ? -15 : -9, 5.8, z + 18 - r * 2.2], P), { tone: "mid", free: true })));
    out.push(S(G.disc(-35, 5, 2, G.frameOf([0, 8, z + 11.4], [1, 0, 0], [0, 1, 0], [0, 0, 1]), P), { tone: "mid" }));
    for (let r = 0; r < 3; r++) for (let c = 0; c < 7; c++) out.push(K.post(-27 + c * 4, 11.4 + r * 3, 1.2, z + 8, 1));
    return out.join("");
  })() + [0, 1, 2].map((i) => B(10 + i * 14, 6, 12, 9, z + 5, 2, { hue: "sage" })).join("") + stool(-60, 12, z),
  // C: a press, fed by a little road of weights
  (z) => [-4, 12].map((y) => B(-92, y, 132, 2.4, z, 2)).join("") + [0, 1, 2].map((i) => B(-86 + i * 26, -4, 18, 20, z + 2, 1.6) + [0, 1, 2, 3].map((j) => B(-84 + i * 26 + (j % 2) * 7.4, -2 + (j >> 1) * 8.4, 6.4, 7, z + 3.6, 5.4, { hue: "clay" })).join("")).join("") + B(3, -9, 42, 28, z, 2.4)
    + [[7, -6], [41, -6]].map(([x, y]) => K.post(x, y, 1.6, z + 2.4, 14)).join("") + B(12, -3, 24, 16, z + 8, 3, { tone: "hi" }) + K.post(24, 5, 3, z + 11, 5) + [[7, 16], [41, 16]].map(([x, y]) => K.post(x, y, 1.6, z + 2.4, 14)).join("") + B(2, -10, 44, 30, z + 16, 4, { tone: "hi" }),
  // D: a pair of scales, one large block against a small one, and boxes that shrink
  (z) => shelf(-92, 48, z, 17, 1, (_, q) => [11, 8.6, 6.4, 4.4].map((s, i) => B(-88 + [0, 13, 24, 33][i], -15, s, 7, q, s, { hue: "clay" })).join("")) + table(-36, 0, 88, 19, z, 5) + B(-4, 4, 22, 12, z + 5, 1.8) + B(5, 7.6, 4, 4, z + 6.8, 11) + B(-22, 8.4, 58, 2.6, z + 16, 1.8, { tone: "hi" }) + wheel(7, 11, z + 16.8, 2, 1.4)
    + [-20, 34].map((x, i) => line([x, 9.6, z + 16], [x - 7, 9.6, z + 7.4], "lo") + line([x, 9.6, z + 16], [x + 7, 9.6, z + 7.4], "lo") + K.post(x, 9.6, 8, z + 6.2, 1.2, { tone: "hi" }) + B(x - [4.5, 2.5][i], 9.6 - [4.5, 2.5][i], [9, 5][i], [9, 5][i], z + 7.4, [6, 3.4][i], { hue: "clay" })).join(""),
  // E: a long counter with served plates, a bell, and stools for the guests
  (z) => shelf(-92, 150, z, 17, 2, (r, q) => Array.from({ length: 13 }, (_, i) => K.post(-85 + i * 11.2, -11, 2.6, q, r ? 4.4 : 3 + (i % 3))).join("")) + B(-84, 1, 140, 9, z, 7) + L([-56, -28, 0, 28].map((x) => k.segment([x, 10, z], [x, 10, z + 7], P)).join(""), { tone: "lo" }) + B(-86, -1, 144, 13, z + 7, 1.6, { tone: "hi" })
    + [-74, -52, -30, -8, 14].map((x) => K.post(x, 5.5, 5, z + 8.6, 0.8, { tone: "hi" }) + B(x - 3.4, 3, 6.8, 5, z + 9.4, 3, { hue: "sage" })).join("") + K.post(40, 5.5, 4, z + 8.6, 2.6, { tone: "hi" }) + K.post(40, 5.5, 1, z + 11.2, 1.4) + [-66, -38, -10, 18].map((x) => stool(x, 16, z)).join(""),
  // F: a workbench with a vice, a chip being made, and tools on the wall
  (z) => B(-70, -19, 104, 1.6, z + 7, 13, { tone: "hi" }) + D(k.pointsAt([-60, -44, -28, -12, 4, 20].map((x) => [x, -17.4, z + 18] as Point3), P), { size: 0.8 }) + [-60, -44, -28, -12, 4, 20].map((x, i) => B(x - 0.8, -17.4, 1.6, 1.2, z + 9, 8) + B(x - [3, 2, 3, 1.6, 3, 2][i], -17.4, [6, 4, 6, 3.2, 6, 4][i], 1.8, z + (i % 2 ? 9 : 14.6), 2.6, { tone: "hi" })).join("") + table(-80, 0, 134, 20, z, 6)
    + B(-72, 4, 10, 14, z + 6, 6) + B(-59, 4, 5, 14, z + 6, 6) + S(G.disc(-54, -46, 1.2, G.frameOf([0, 11, z + 9], [1, 0, 0], [0, 1, 0], [0, 0, 1]), P), { tone: "mid" }) + (() => { const pins = (y: number) => [0, 1, 2, 3, 4, 5].map((i) => B(-21 + i * 5.2, y, 2, 4, z + 6, 1.2)).join(""); return pins(0.4) + B(-24, 4.4, 34, 13.6, z + 6, 3, { tone: "hi" }) + [0, 1, 2, 3, 4, 5, 6, 7].map((i) => B(-20 + (i % 4) * 7, 6.4 + (i >> 2) * 5.6, 5, 4, z + 9, 1.2, { hue: "clay" })).join("") + pins(18); })()
    + B(24, 4, 20, 13, z + 6, 5) + L(K.pane("left", 17, 29, 39, z + 8, z + 9.4), { tone: "lo" }) + K.post(34, 10, 1, z + 11, 5) + K.post(34, 10, 3.4, z + 16, 1.8, { tone: "hi" }),
  // G: two rows of racks
  (z) => [-17, 5].map((y) => [0, 1, 2, 3, 4, 5].map((i) => { const x = -90 + i * 25; return B(x, y, 20, 14, z, 19, { tone: "hi" }) + L([0, 1, 2, 3, 4].map((r) => K.pane("left", y + 14, x + 2, x + 18, z + 2 + r * 3.4, z + 4.4 + r * 3.4)).join(""), { tone: "lo" }) + D([0, 1, 2, 3, 4].map((r) => K.at([x + 15.6, y + 12, z + 3.2 + r * 3.4])), { size: 0.8 }); }).join("")).join(""),
  // H: an open roof with a telescope, a globe and a railing
  (z) => {
    const rail = (pts: [number, number][]) => pts.map(([x, y]) => K.post(x, y, 0.9, z, 9, { crease: "none" })).join(""), F = G.frameOf([2, 0, z + 21], [0.72, -0.24, 0.65], [0.32, 0.95, 0], [-0.62, 0.21, 0.76]);
    const legs = [[-8, -8], [14, -4], [0, 11]].map(([x, y]) => L(k.segment([2, 0, z + 18], [x, y, z], P), { tone: "hi" })).join("");
    return rail([-90, -66, -42, -18, 6, 30, 54, 78].map((x) => [x, -16])) + B(-92, -17, 184, 2, z + 9, 1.4, { tone: "hi" }) + K.post(2, 0, 11, z, 1.2) + legs + K.post(2, 0, 2.6, z + 16, 4) + S(G.disc(-13, -8, 2, F, P), { tone: "mid" }) + S(G.disc(-8, 6, 3.4, F, P), { tone: "hi" }) + S(G.disc(6, 22, 4.8, F, P), { tone: "hi" }) + S(G.disc(22, 24, 5.6, F, P), { tone: "mid" }) + `<path class="iso-hole" d="${G.circleOf(F, 24, 4, P)}"/>`
      + table(-74, -10, 38, 20, z, 7) + B(-70, -6, 16, 12, z + 7, 0.8, { tone: "hi" }) + K.post(-45, 0, 3, z + 7, 1) + K.post(-45, 0, 1, z + 8, 2) + wheel(-45, -1, z + 13.6, 4, 2, { tone: "hi" });
  },
];

/** The storey that slides: floor, furniture, a low front edge, and the panel with its letter. */
const tray = (i: number, look: "off" | "need" | "on") => {
  const z = zOf(i) + 3, lit = look === "on";
  return B(X0 + 4, Y0 + 3, 192, 41, z, 1.6, { tone: "hi", lit }) + ROOMS[i](z + 1.6) + B(X0 + 4, 20, 160, 2, z, 3.6, { lit })
    + K.slab(box(65, 19, 31, 3.4, 1), z, 24, { tone: "hi", lit }) + L(K.pane("left", 22.4, 67.4, 93.6, z + 2, z + 22), { tone: look === "need" ? "lit" : "faint" })
    + k.faceTextSvg(k.sideMatrix([80.5, 22.4], z + 3.2, P, "left"), IDS[i], { size: 18, tone: "hi", anchor: "middle" });
};
const TRAYS = IDS.map((_, i) => ({ off: tray(i, "off"), need: tray(i, "need"), on: tray(i, "on") }));
const UNDER = IDS.map((_, i) => {
  const z = zOf(i), out = [K.slab(box(X0 - 2, Y0 - 2, 204, 48, 1.5), z, 3, { tone: "hi", bevel: 0 })];
  if (i < 7) out.push(B(X0, Y0, 200, 2, z + 3, PITCH - 3), B(X0, Y0 + 2, 2, 42, z + 3, PITCH - 3));
  return out.join("");
});
const wall = (i: number, need: boolean) => {
  if (i === 7) return "";
  const z = zOf(i), out = [B(X1 - 2, Y0, 2, 44, z + 3, PITCH - 3)];
  for (const y of [-18, -2]) out.push(`<path class="iso-hole" d="${K.pane("right", X1, y, y + 12, z + 9, z + 21)}"/>`, L(k.segment([X1, y + 6, z + 9], [X1, y + 6, z + 21], P) + k.segment([X1, y, z + 15], [X1, y + 12, z + 15], P), { tone: "mid" }), B(X1, y - 1, 2, 14, z + 7.4, 1.6, { tone: "hi" }));
  out.push(S(G.disc(0, 2.4, 2.6, G.frameOf([X1, 16.5, z + 16], [1, 0, 0], [0, 1, 0], [0, 0, 1]), P), { tone: "hi", lit: need }));
  return out.join("");
};
const WALLS = IDS.map((_, i) => ({ off: wall(i, false), on: wall(i, true) }));
const tree = (x: number, y: number, h: number) => K.post(x, y, 5, 0, 1.4) + K.post(x, y, 1.1, 1.4, h, { crease: "none" }) + K.post(x, y, 6, h, 5) + K.post(x, y, 4.4, h + 5, 4) + K.post(x, y, 2.6, h + 9, 3.4);
const GROUND = K.bench(BENCH) + Array.from({ length: 5 }, (_, i) => B(-12 + (i % 2), 30 + i * 6.6, 22, 4.8, 0, 0.8, { tone: "hi" })).join("");
const TREES = [-108, -88, 112].map((x, i) => tree(x, [50, 56, 50][i], [9, 7, 8][i])).join("");
const HIT = IDS.map((_, i) => K.pane("left", Y1, X0, X1, zOf(i) + 1, zOf(i + 1) + (i === 7 ? 0 : 1)) + (i < 7 ? K.pane("right", X1, Y0, Y1, zOf(i) + 1, zOf(i + 1) + 1) : ""));

export function CourseTower({ sel, onSelect }: { sel: string; onSelect: (id: string) => void }) {
  const at = Math.max(0, IDS.indexOf(sel)), needs = NEEDS[IDS[at]];
  const out = useEase(IDS.map((_, i) => (i === at ? 1 : 0)), 520);
  return (
    <Scene w={W} h={H} label={`A model building with eight storeys, A at the bottom and H at the top. Storey ${IDS[at]}, ${SHORT[at]}, is pulled out. ${needs ? `It stands on ${needs.split("").join(", ")}.` : "It stands on nothing else."}`}>
      {(f) => <>
        <Art html={GROUND} />
        {IDS.map((id, i) => {
          const need = needs.includes(id);
          return <g key={id}>
            <Art html={UNDER[i]} />
            <Art html={TRAYS[i][i === at ? "on" : need ? "need" : "off"]} transform={k.translateAlong(P, [0, OUT * out[i], 0])} />
            <Art html={WALLS[i][need ? "on" : "off"]} />
          </g>;
        })}
        <Art html={TREES} />
        {IDS.map((id, i) => <path key={id} d={HIT[i]} transform={k.translateAlong(P, [0, OUT * out[i], 0])} fill="transparent" style={{ cursor: "pointer" }} onClick={() => onSelect(id)}><title>{`Part ${id}`}</title></path>)}
        {IDS.map((id, i) => (i === at || needs.includes(id)) && <Name key={id} at={[K.at([X1, Y0, 0])[0] + 12, K.at([X1, Y0, zOf(i) + 16])[1]]} f={f} a="start" dy={5} c={i === at ? "var(--ochre)" : "var(--muted)"} size={i === at ? 14 : 12.5}>{i === at ? SHORT[i] : `needs ${id}`}</Name>)}
      </>}
    </Scene>
  );
}
