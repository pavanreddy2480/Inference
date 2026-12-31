"use client";
/** Logic gates on a relay board: two push keys move metal contacts, and the way the contacts are wired decides when the lamp gets current. */
import { useState } from "react";
import { Btn, Plate, useEase } from "@/components/kit";
import { Art, Name, Scene } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S, type Hue } from "@/components/iso/parts";
import type { Flat, Point3, Projection, SolidPaths } from "@/components/iso/iso-kit";

const sphereOf = (G as unknown as { sphereOf: (c: Point3, r: number, P: Projection, o: { steps: number }) => SolidPaths }).sphereOf;

const W = 640, H = 372;
const BENCH = box(-176, -42, 346, 104, 8);
const TOP = 118, P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-126, -14, TOP], [-50, 2, 124]], W, H, { pad: 8, headroom: 0, azimuth: 64 });
const K = kit(P);

/* The board stands upright. Wires are copper bars on its face, given as points [across, up]. */
const FACE = -8, KEY_X = [-50, 34], TRAVEL = 12, REACH = 34, HOLD = 22, STEP = 13, IN: Flat = [-118, 60], OUT: Flat = [104, 60];
const FRAME = G.frameOf([0, 0, 0], [0, 1, 0], [1, 0, 0], [0, 0, -1]);
const flat = (poly: Flat[], y0: number, y1: number) => G.prismOf(FRAME, poly.map(([x, z]): Flat => [x, -z]), y0, y1, P);
const stud = (x: number, z: number, y0: number, y1: number, r: number, hue?: Hue) => S(G.disc(y0, y1, r, G.frameOf([x, 0, z], [0, 1, 0], [1, 0, 0], [0, 0, -1]), P), { tone: "hi", hue });
const bar = ([x0, z0]: Flat, [x1, z1]: Flat, w: number, y0: number, y1: number, hue?: Hue, over = 0) => {
  const len = Math.hypot(x1 - x0, z1 - z0) || 1, c = (x1 - x0) / len, s = (z1 - z0) / len, h = w / 2, a = -over, b = len + over;
  return S(flat([[a, -h], [b, -h], [b, h], [a, h]].map(([q, n]): Flat => [x0 + q * c - n * s, z0 + q * s + n * c]), y0, y1), { tone: "hi", hue, crease: "lo" });
};

/** A wire belongs to a net. A blade joins two nets: `up` while its key is up, `down` while its key is pressed. */
type Wire = { net: string; at: Flat[]; high?: boolean };
type Blade = { key: 0 | 1; z: number; from: string; up?: string; down?: string; flip?: boolean };
type GateArt = { name: string; wires: Wire[]; blades: Blade[]; rule: string; out: (a: number, b: number) => number; one: boolean };
const [XA, XB] = KEY_X, pivot = (x: number) => x - HOLD, tip = (x: number) => x + REACH - HOLD;
const GATES: GateArt[] = [
  { name: "AND", one: false, out: (a, b) => a & b, rule: "Two contacts, one after the other. The current must pass both, so both keys must be down.",
    wires: [{ net: "in", at: [IN, [IN[0], 78], [pivot(XA), 78]] }, { net: "m", at: [[tip(XA), 65], [pivot(XB), 65]] }, { net: "out", at: [[tip(XB), 52], [OUT[0], 52], OUT] }],
    blades: [{ key: 0, z: 78, from: "in", down: "m" }, { key: 1, z: 65, from: "m", down: "out" }] },
  { name: "OR", one: false, out: (a, b) => a | b, rule: "Two contacts, side by side. Each has its own path to the lamp, so one key is enough.",
    wires: [{ net: "in", at: [[pivot(XA), 86], [IN[0], 86], [IN[0], 44], [pivot(XB), 44]] }, { net: "out", at: [[tip(XA), 73], [OUT[0], 73], [OUT[0], 31], [tip(XB), 31]] }],
    blades: [{ key: 0, z: 86, from: "in", down: "out" }, { key: 1, z: 44, from: "in", down: "out" }] },
  { name: "XOR", one: false, out: (a, b) => a ^ b, rule: "Each key switches between two wires, and the wires cross. The path is complete only when one key is down and the other is up.",
    wires: [{ net: "in", at: [IN, [pivot(XA), 60]] }, { net: "u", at: [[tip(XA), 73], [-25, 73], [9, 47], [XB - 12, 47]] }, { net: "d", high: true, at: [[tip(XA), 47], [-25, 47], [9, 73], [XB - 12, 73]] }, { net: "out", at: [[XB + HOLD, 60], OUT] }],
    blades: [{ key: 0, z: 60, from: "in", up: "u", down: "d" }, { key: 1, z: 60, from: "out", up: "d", down: "u", flip: true }] },
  { name: "NOT A", one: true, out: (a) => 1 - a, rule: "One contact, built the other way round. It is closed until you press the key, and pressing opens it.",
    wires: [{ net: "in", at: [IN, [pivot(XA), 60]] }, { net: "out", at: [[tip(XA), 73], [OUT[0], 73], OUT] }],
    blades: [{ key: 0, z: 60, from: "in", up: "out" }] },
];
/** Which nets have a metal path to the battery when the keys are at `e` (0 up, 1 pressed). */
const liveOf = (g: GateArt, e: number[]) => {
  const live = new Set(["in"]);
  for (let turn = 0; turn < 3; turn++) for (const b of g.blades) { const to = e[b.key] > 0.96 ? b.down : e[b.key] < 0.04 ? b.up : undefined; if (to && (live.has(to) || live.has(b.from))) live.add(to).add(b.from); }
  return live;
};

const wire = ({ at, net, high }: Wire, live: Set<string>) => {
  const hue: Hue | undefined = live.has(net) ? "clay" : undefined, out: string[] = [];
  at.slice(1).forEach((q, i) => { const p = at[i], cross = high && p[0] !== q[0] && p[1] !== q[1]; if (!cross) out.push(bar(p, q, 3.6, FACE, FACE + 2.4, hue, 1.8)); });
  at.slice(1, -1).forEach(([x, z]) => out.push(stud(x, z, FACE, FACE + 3.4, 3, hue)));
  // the wire that crosses over: it stands on two posts, clear of the one below
  if (high) out.push(stud(at[1][0], at[1][1], FACE, FACE + 5, 3, hue), stud(at[2][0], at[2][1], FACE, FACE + 5, 3, hue), bar(at[1], at[2], 3.6, FACE + 5, FACE + 7, hue, 2.4));
  return out.join("");
};
const pad = (x: number, z: number, on: boolean) => S(flat([[x - 6, z - 2.2], [x + 6, z - 2.2], [x + 6, z + 2.2], [x - 6, z + 2.2]], FACE, FACE + 6), { tone: "hi", crease: "lo", hue: on ? "clay" : undefined });
const pads = (b: Blade, live: Set<string>) => { const x = KEY_X[b.key] + (b.flip ? -12 : 12); return (b.down ? pad(x, b.z - STEP, live.has(b.down)) : "") + (b.up ? pad(x, b.z + STEP, live.has(b.up)) : ""); };
const blade = (b: Blade, e: number, on: boolean) => {
  const x = KEY_X[b.key], s = b.flip ? -1 : 1, a = Math.atan2(TRAVEL / 2 - TRAVEL * e, HOLD), p: Flat = [x - s * HOLD, b.z], q: Flat = [p[0] + s * REACH * Math.cos(a), b.z + REACH * Math.sin(a)], hue: Hue | undefined = on ? "clay" : undefined;
  return stud(p[0], b.z, FACE, FACE + 2.6, 5, hue) + bar(p, q, 4, FACE + 2.6, FACE + 4.8, hue, 1) + stud(p[0], b.z, FACE + 4.8, FACE + 6.2, 3, hue);
};

const BOARD = box(-128, -14, 244, 6, 1);
const cable = (pts: Point3[], live: boolean) => { // a rubber lead that hangs between two terminals
  const [a, b, c, d] = pts.map(K.at), path = `M${a.map((v) => v.toFixed(2)).join(" ")}C${[b, c, d].map((p) => p.map((v) => v.toFixed(2)).join(" ")).join(" ")}`;
  return `<path d="${path}" style="fill:none;vector-effect:none;stroke:var(--anatomy-hi);stroke-width:5.4"/><path d="${path}" style="fill:none;stroke:${live ? "color-mix(in srgb,var(--clay) 72%,var(--card))" : "var(--anatomy-shade-3)"};vector-effect:none;stroke-width:3.6"/>`;
};
const BACK = (() => {
  const out = [K.bench(BENCH, { ruler: true })], rail = box(-132, -20, 252, 18, 2);
  out.push(K.slab(rail, 0, 9), ...k.corners(rail, 4).map(([x, y]) => K.screw(x, y, 9, 1.2)));
  out.push(K.slab(BOARD, 9, TOP - 9, { tone: "hi", bevel: 0.6 }), L(K.pane("left", FACE, -124, 112, 13, TOP - 4), { tone: "faint" }));
  out.push([[-120, 18], [108, 18], [-120, TOP - 8], [108, TOP - 8]].map(([x, z]) => stud(x, z, FACE, FACE + 1, 2.4) + D([K.at([x, FACE + 1, z])], { size: 0.6 })).join(""));
  // the return lead: a flat strip on the bench from the lamp's foot back to the battery
  out.push(K.slab(box(-152, 3, 292, 4, 0.6), 0, 1.4, { crease: "none", bevel: 0 }));
  // the battery
  out.push(K.post(-152, -10, 17, 0, 3), K.post(-152, -10, 14.6, 3, 46, { tone: "hi", crease: "lo" }), L([9, 13, 40].map((z) => k.sideArc(-152, -10, 14.6, z, P, 40)).join(""), { tone: "lo" }), L(k.ring(-152, -10, 11.4, 49, P, 40), { tone: "lo" }));
  out.push(K.post(-152, -10, 5, 49, 3), K.knurled(-152, -10, 4, 52, 5, 18));
  return out.join("");
})();
const NAMES = GATES.map((g) => `<path d="${K.pane("left", FACE, -36, 20, 97, 113)}" class="iso-line" data-tone="mid" style="fill:var(--card)"/>` + k.faceTextSvg(k.sideMatrix([-8, FACE], 100.2, P, "left"), g.name, { size: 14, tone: "hi", anchor: "middle" }));
/** Bracket on the board that keeps a rod upright. The strap goes on after the rod. */
const GUIDE = KEY_X.map((x) => K.slab(box(x - 7, FACE, 14, 8, 0.6), 103, 7));
const STRAP = KEY_X.map((x) => K.slab(box(x - 7, 3, 14, 2, 0.6), 103, 7, { tone: "hi" }) + D([-5, 5].map((q) => K.at([x + q, 5, 106.5])), { size: 0.7 }));

/** The base of a key, and the part that moves: cap, arm and rod in one piece. */
const base = (x: number) => { const b = box(x - 18, 20, 36, 32, 3); return K.slab(k.insetPlan(b, -2), 0, 2) + K.slab(b, 2, 15, { tone: "hi", bevel: 0.7 }) + k.corners(b, 4).map(([a, c]) => K.screw(a, c, 17, 1)).join("") + `<path d="${K.pane("left", 52, x - 10, x + 10, 3.6, 15.4)}" class="iso-line" data-tone="mid" style="fill:var(--card)"/>` + K.post(x, 36, 8, 17, 1.4); };
const BASES = KEY_X.map(base);
const rodOf = (x: number) => K.slab(box(x - 2, 0, 4, 3, 0.4), 30, 86, { tone: "hi", bevel: 0 }) + K.slab(box(x - 3, -0.6, 6, 4.4, 0.6), 116, 2.4);
const armOf = (x: number) => K.slab(box(x - 3, 0, 6, 40, 1), 30, 4, { tone: "hi", bevel: 0 });
const capOf = (x: number, on: boolean) => K.post(x, 36, 13, 34, 8, { tone: "hi", hue: on ? "ochre" : undefined }) + L(k.ring(x, 36, 11, 42, P, 40), { tone: "faint" });
/** NOT needs one key, so a cover plate closes the place of the other. */
const BLANK = (() => { const b = box(KEY_X[1] - 18, 20, 36, 32, 3); return K.slab(b, 0, 2) + k.corners(b, 4).map(([a, c]) => K.screw(a, c, 2, 1.2)).join(""); })();
const RODS = KEY_X.map(rodOf), ARMS = KEY_X.map(armOf), CAPS = KEY_X.map((x) => [capOf(x, false), capOf(x, true)]);
const grip = (b: Blade, e: number) => { const z = b.z + TRAVEL / 2 - TRAVEL * e, x = KEY_X[b.key]; return K.slab(box(x - 4.4, FACE + 5, 8.8, 7.4, 0.8), z - 3.4, 6.8, { tone: "hi", bevel: 0 }) + D([K.at([x, FACE + 12.4, z])], { size: 0.8 }); };
const TOUCH = KEY_X.map((x) => k.pathOf([K.at([x - 20, 52, 0]), K.at([x + 20, 52, 0]), K.at([x + 22, 36, 44]), K.at([x, 14, 46]), K.at([x - 22, 36, 44])], true));

const LAMP = { x: 140, y: -10, z: 44, r: 17 };
const lamp = (on: boolean) => {
  const { x, y, z, r } = LAMP, [cx, cy] = K.at([x, y, z]), px = r * P.scale, out: string[] = [];
  out.push(K.post(x, y, 17, 0, 3), K.post(x, y, 12, 3, 9), K.knurled(x, y, 9, 12, 14, 26), K.post(x, y, 10, 26, 2.4));
  if (on) out.push([1.7, 1.42, 1.2].map((q) => `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(px * q).toFixed(1)}" style="fill:var(--ochre);opacity:.13"/>`).join(""));
  out.push(S(sphereOf([x, y, z], r, P, { steps: 40 }), { tone: "hi", hue: on ? "ochre" : undefined }));
  const f = [[-4, -13], [-3, -2], [-1.5, 3], [0, -1], [1.5, 3], [3, -2], [4, -13]].map(([a, b]): Flat => [cx + a * P.scale, cy - b * P.scale]);
  out.push(`<path class="iso-line" data-tone="hi" data-free="both" d="${k.pathOf(f)}" style="stroke-width:${on ? 2 : 1}"/>`);
  return out.join("");
};
const LAMPS = [lamp(false), lamp(true)];

export function SwitchGates() {
  const [pick, setPick] = useState(0), [keys, setKeys] = useState([1, 0]), [focus, setFocus] = useState<number | null>(null);
  const e = useEase(keys, 600), g = GATES[pick], live = liveOf(g, e), lit = live.has("out");
  const [a, b] = keys, busy = e.some((v, i) => Math.abs(v - keys[i]) > 0.04), answer = g.out(a, b);
  const flip = (i: number) => { if (i === 0 || !g.one) setKeys(keys.map((v, j) => (j === i ? 1 - v : v))); };
  const used = g.one ? [0] : [0, 1], rows = g.one ? [[0, b], [1, b]] : [[0, 0], [0, 1], [1, 0], [1, 1]];
  return (
    <Plate title="A few switches make a rule"
      controls={<>
        {GATES.map((q, i) => <Btn key={q.name} on={pick === i} onClick={() => setPick(i)}>{q.name}</Btn>)}
        <div className="flex w-full flex-wrap items-center gap-2">
          <span className="w-full sm:w-auto text-[0.95rem] text-soft">{g.one ? "A → lamp:" : "A B → lamp:"}</span>
          <div className="grid grid-cols-2 gap-2 sm:flex">{rows.map(([p, q]) => { const now = p === a && q === b; return <Btn key={`${p}${q}`} on={now} onClick={() => setKeys([p, q])} label={`Set A to ${p}${g.one ? "" : ` and B to ${q}`}. The lamp is ${g.out(p, q)}.`}>{g.one ? p : `${p} ${q}`} → {now && busy ? "?" : g.out(p, q)}</Btn>; })}</div>
        </div>
      </>}
      say={<><b>{g.name}: {g.one ? `A is ${a}` : `A is ${a} and B is ${b}`}, so the lamp is {busy ? "?" : answer}.</b> {g.rule} A key that is down is a 1. Red metal is joined to the battery. (Real chips use transistors instead of metal contacts, and a typical gate needs 2 to 12 of them.)</>}>
      <Scene w={W} h={H} label={`A board wired as ${g.name}, with a battery, push keys and a lamp. Key A is ${a ? "down" : "up"}. ${g.one ? "There is no key B here" : `Key B is ${b ? "down" : "up"}`}. The lamp is ${lit ? "on" : "off"}.`}>
        {(f) => <>
          <Art html={BACK + NAMES[pick]} />
          <Art html={g.wires.map((w) => wire(w, live)).join("")} />
          <Art html={g.blades.map((q) => pads(q, live) + blade(q, e[q.key], live.has(q.from))).join("")} />
          <Art html={stud(IN[0], IN[1], FACE, FACE + 5, 4.4, "clay") + stud(OUT[0], OUT[1], FACE, FACE + 5, 4.4, lit ? "clay" : undefined)} />
          <Art html={cable([[-152, -10, 57], [-150, -8, 76], [-126, 6, 76], [IN[0], FACE + 5, IN[1]]], true)} />
          {used.map((i) => <g key={i}><Art html={GUIDE[i]} />
            <Art html={RODS[i]} transform={k.translateAlong(P, [0, 0, -TRAVEL * e[i]])} /><Art html={STRAP[i]} />
            <Art html={g.blades.filter((q) => q.key === i).map((q) => grip(q, e[i])).join("")} /></g>)}
          <Art html={LAMPS[lit ? 1 : 0]} />
          <Art html={cable([[OUT[0], FACE + 5, OUT[1]], [118, 8, 44], [118, 6, 12], [131, -2, 8]], lit)} />
          {g.one && <Art html={BLANK} />}
          {used.map((i) => <g key={i}>
            <Art html={BASES[i]} /><text transform={k.sideMatrix([KEY_X[i], 52], 4.6, P, "left")} fontSize={14} fontWeight={700} textAnchor="middle" fill="var(--ink)">{e[i] > 0.96 ? 1 : 0}</text>
            <g transform={k.translateAlong(P, [0, 0, -TRAVEL * e[i]])}><Art html={ARMS[i] + CAPS[i][e[i] > 0.96 ? 1 : 0]} />
              <text transform={k.topMatrix([KEY_X[i], 42], 42, P)} fontSize={17} fontWeight={700} textAnchor="middle" fill="var(--ink)">{"AB"[i]}</text></g></g>)}
          {used.map((i) => <path key={i} d={TOUCH[i]} fill="transparent" stroke={focus === i ? "var(--focus)" : "none"} strokeWidth={2} role="switch" tabIndex={0} aria-checked={keys[i] === 1} aria-label={`Key ${"AB"[i]}`}
            style={{ cursor: "pointer", outline: "none" }} onClick={() => flip(i)} onFocus={(ev) => { if (ev.currentTarget.matches(":focus-visible")) setFocus(i); }} onBlur={() => setFocus(null)}
            onKeyDown={(ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); flip(i); } }} />)}
          <Name at={K.at([-140, 62, -16])} f={f} dy={24}>Battery</Name>
          <Name at={[636, K.at([LAMP.x, LAMP.y, LAMP.z + LAMP.r])[1]]} f={f} dy={-12} a="end" c={lit ? "var(--ochre)" : undefined}>Lamp: {lit ? 1 : 0}</Name>
          <Name at={K.at([KEY_X[0] + 34, 62, -16])} f={f} dy={34} c="var(--ink)">{g.one ? "Press key A" : "Press the keys"}</Name>
        </>}
      </Scene>
    </Plate>
  );
}
