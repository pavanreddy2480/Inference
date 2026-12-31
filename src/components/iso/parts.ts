/** Machine parts shared by the Anatomy figures. Each returns an SVG string, painted back to front. */
import * as k from "./iso-kit";
import * as G from "./lathe.mjs";
import type { Flat, Plan, Point3, Projection, SolidPaths, SolidStyle } from "./iso-kit";

export type Hue = "clay" | "blue" | "ochre" | "sage";
export const S = (p: SolidPaths, o: SolidStyle & { hue?: Hue } = {}) => { const { hue, ...rest } = o; return k.solidSvg(p, hue ? { ...rest, className: `hue-${hue}` } : rest); };
export const L = k.lineSvg;
export const D = k.dotsSvg;
export const box = (x: number, y: number, w: number, d: number, r = 1): Plan => ({ x, y, w, d, r });

export function kit(P: Projection) {
  const at = (p: Point3) => k.iso(p, P);
  const slab = (plan: Plan, z: number, h: number, o: SolidStyle & { hue?: Hue; bevel?: number } = {}) => { const { bevel = 0.5, ...rest } = o; return S(k.slabOf(plan, z, h, P, plan.r > 4 ? 8 : 4, bevel), { tone: "mid", ...rest }); };
  const post = (x: number, y: number, r: number, z: number, h: number, o: SolidStyle & { hue?: Hue } = {}) => S(k.cylinder(x, y, r, z, h, P, r > 12 ? 64 : 28), { tone: "mid", ...o });
  const screw = (x: number, y: number, z: number, r = 2) => L(k.ring(x, y, r, z, P, 16), { tone: "lo" }) + D([at([x, y, z])], { size: 0.6 });
  const knurled = (x: number, y: number, r: number, z: number, h: number, n = 32) => post(x, y, r, z, h) + L(k.knurl(x, y, r, z, z + h, n, P), { tone: "lo" });
  /** Closed outline on the wall that faces +y (`left`) or +x (`right`): a slot, a card holder, a window. */
  const pane = (side: "left" | "right", wall: number, a: number, b: number, z0: number, z1: number) =>
    k.pathOf(([[a, z0], [b, z0], [b, z1], [a, z1]] as Flat[]).map(([q, z]) => at(side === "left" ? [q, wall, z] : [wall, q, z])), true);
  const depth = (list: Flat[]) => [...list].sort((a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P));

  /** The bench every machine stands on: feet, slab, groove, screws, ruler strip and maker's plate. */
  const bench = (plan: Plan, o: { h?: number; ruler?: boolean } = {}) => {
    const h = o.h ?? 11, out = [`<path class="iso-halo" d="${k.haloOf(plan, -h - 5, h, P)}"/>`];
    for (const [x, y] of depth(k.corners(plan, 20))) out.push(post(x, y, 7, -h - 5, 1.6, { tone: "lo" }), post(x, y, 5.4, -h - 3.4, 3.4));
    out.push(S(k.slabOf(plan, -h, h, P, 8, 1.4), { tone: "mid", inner: L(k.sideSeam(plan, -h + 3, P, 8), { tone: "faint" }) }));
    out.push(L(k.planOutline(k.insetPlan(plan, 4), 0, P), { tone: "faint" }));
    for (const [x, y] of k.corners(plan, 10)) out.push(screw(x, y, 0));
    if (o.ruler) {
      const st = box(plan.x + 22, plan.y + plan.d - 13, plan.w - 44, 6), t = k.topTicks(st.x + 4, st.x + st.w - 4, 4, 5, st.y + 0.4, 0.6, [2, 3.8], P);
      out.push(slab(st, 0, 0.6, { tone: "lo", crease: "none", bevel: 0 }), L(t.minor), L(t.major, { tone: "mid" }));
    }
    return out.join("");
  };
  return { at, slab, post, screw, knurled, pane, depth, bench, P };
}
export { k, G };
