"use client";
/** A running total on a toothed rack. The push is always the same length, but it only counts if the pin reaches another notch. */
import { useState } from "react";
import { Btn, Plate } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S } from "@/components/iso/parts";
import type { Flat } from "@/components/iso/iso-kit";

/** FP16 rounding: 11 significant bits, and a tie goes to the even neighbour. */
function f16(x: number) {
  const gap = 2 ** (Math.floor(Math.log2(x)) - 10), q = x / gap, low = Math.floor(q), r = q - low;
  return (r > 0.5 || (r === 0.5 && low % 2 === 1) ? low + 1 : low) * gap;
}
const FROM = 2044, TO = 2060, EDGE = 2048;

const W = 640, H = 392, PITCH = 17;
const BENCH = box(-194, -58, 374, 116, 8);
const X = (v: number) => (v - 2052) * PITCH + 8;
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [X(FROM), -40, 92]], W, H, { pad: 12, headroom: 8, azimuth: 64 });
const K = kit(P);
const LOW = 21, TOOTH = 8, FAR = { y: -30, z: 24 }, NEAR = { y: 27, z: 0 }; // two copies of one machine; the far one stands on a step
type Row = typeof FAR;
const LEFT = X(FROM) - 20, RIGHT = X(TO) + 20;

/** The notches of a rack, as the places where a total can rest. */
const NOTCH16: number[] = []; for (let v = FROM; v <= TO; v = f16(v + 2) === v + 2 && v >= EDGE ? v + 2 : v + 1) NOTCH16.push(v);
const FINE = 4, NOTCH32 = Array.from({ length: (TO - FROM) * FINE + 1 }, (_, i) => FROM + i / FINE); // real FP32 has 4,096 to a step here
/** Height of the teeth at a place on the rack: 0 in a notch, 1 on a crest halfway between two. */
const crest = (list: number[], v: number) => { let i = 0; while (i < list.length - 2 && list[i + 1] <= v) i++; const p = (v - list[i]) / (list[i + 1] - list[i]); return 1 - Math.abs(1 - 2 * Math.max(0, Math.min(1, p))); };

const rack = (row: Row, list: number[], tall: number) => {
  const F = G.frameOf([0, row.y, row.z], [0, 1, 0], [1, 0, 0], [0, 0, 1]), top = LOW + tall, half = PITCH / 2, end = X(TO), out: string[] = [];
  const tooth = (...edge: Flat[]) => out.push(S(G.prismOf(F, edge, 2, 16, P), { tone: "hi", crease: "none" }));
  // each tooth is its own small prism on one long bar, so near ones hide far ones
  out.push(K.slab(box(LEFT, row.y + 2, RIGHT - LEFT, 14, 0), row.z, LOW, { tone: "hi", crease: "none", bevel: 0 }));
  tooth([LEFT, LOW], [LEFT, top], [X(FROM) - half, top], [X(FROM), LOW]);
  list.slice(1).forEach((v, i) => tooth([X(list[i]), LOW], [(X(list[i]) + X(v)) / 2, top], [X(v), LOW]));
  tooth([end, LOW], [end + half, top], [RIGHT, top], [RIGHT, LOW]);
  return out.join("");
};
const rail = (row: Row) => K.slab(box(LEFT - 29, row.y - 14, RIGHT - LEFT + 29, 10, 1), row.z, 18, { tone: "mid" }) + K.slab(box(LEFT - 29, row.y - 12, RIGHT - LEFT + 29, 6, 1), row.z + 18, 3);
const stop = (row: Row, x: number) => K.slab(box(x, row.y - 16, 6, 33, 1.2), row.z, 32) + K.screw(x + 3, row.y - 9, row.z + 32, 1.3) + K.screw(x + 3, row.y + 10, row.z + 32, 1.3);

const BACK = K.bench(BENCH, { ruler: false }) + K.slab(box(-184, FAR.y - 20, 354, 42, 3), 0, FAR.z, { tone: "mid", bevel: 0.8, inner: L(k.sideSeam(box(-184, FAR.y - 20, 354, 42, 3), 5, P, 4), { tone: "faint" }) })
  + stop(FAR, LEFT - 35) + rail(FAR) + stop(NEAR, LEFT - 35) ;
const RAIL16 = rail(NEAR), RACK32 = rack(FAR, NOTCH32, 2.6), RACK16 = rack(NEAR, NOTCH16, TOOTH)
  + K.slab(box(X(EDGE) - 21, NEAR.y + 16, 42, 1.2, 0.3), 2.4, 16.2, { tone: "hi", hue: "ochre", bevel: 0 });
const STOP32 = stop(FAR, RIGHT), STOP16 = stop(NEAR, RIGHT);
const marks = (row: Row) => [2044, 2048, 2052, 2056, 2060].map((v) => ({ v, m: k.sideMatrix([X(v), row.y + (row === NEAR && v === EDGE ? 17.2 : 16)], row.z + 5.6, P, "left") }));
const MARKS = [marks(FAR), marks(NEAR)];

/** The ram: it grips the rail and its rod pushes the carriage by exactly the number we add. */
const ram = (row: Row, x: number, rod: number) => {
  const b = box(x - 24, row.y - 16, 24, 14, 1.6), F = G.frameOf([x, row.y - 9, row.z + 33], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  return K.slab(b, row.z + 21, 20, { tone: "hi", hue: "blue" }) + D([[x - 19, 41], [x - 5, 41]].map(([a, z]) => K.at([a, row.y - 9, row.z + z])), { size: 0.7 })
    + S(G.disc(0, 2, 5, F, P), { tone: "hi" }) + (rod > 0.3 ? S(G.disc(2, 2 + rod, 2.6, F, P), { tone: "hi", crease: "none" }) : "") + S(G.disc(2 + rod, 4 + rod, 4, F, P), { tone: "hi" });
};
const WIDE = 38, HEAD = { z: 44, h: 18 };
const saddle = (row: Row) => K.slab(box(-WIDE / 2, row.y - 16, WIDE, 14, 1.6), row.z + 21, HEAD.z - 21 + HEAD.h, { tone: "hi" });
/** The pin with its spring, then the head that holds it. `up` is how far the teeth have lifted the pin. */
const pin = (row: Row, up: number, small: boolean) => {
  const y = row.y + 9, z = row.z + LOW + up, top = row.z + HEAD.z, out: string[] = [], F = G.frameOf([0, y, 0], [0, 1, 0], [1, 0, 0], [0, 0, 1]), w = small ? 3 : 4.6;
  out.push(S(G.prismOf(F, [[0, z], [w, z + 7], [-w, z + 7]], -4, 4, P), { tone: "hi" }), K.slab(box(-7, y - 5, 14, 10, 1), z + 7, 2.4, { tone: "hi" }));
  const turns = 4, r = 4.2, from = z + 9.4, back: string[] = [], front: string[] = [];
  for (let q = 0; q < turns; q++) { const at = (a: number, s: number) => K.at([r * Math.cos(a), y + r * Math.sin(a), from + ((q + s) / turns) * (top - from)]), arc = (a: number, s: number) => k.pathOf(Array.from({ length: 9 }, (_, i) => at(a + (i / 8) * Math.PI, s + i / 16))); back.push(arc(Math.PI * 0.86, 0)); front.push(arc(-Math.PI * 0.14, 0.5)); }
  out.push(L(back.join(""), { tone: "lo", free: true }), K.post(0, y, 1.8, z + 9.4, top - z - 9.4, { crease: "none" }), L(front.join(""), { tone: "hi", free: true }));
  return out.join("");
};
const head = (row: Row, up: number) => {
  const b = box(-WIDE / 2, row.y - 2, WIDE, 20, 1.6), z = row.z + HEAD.z, y = row.y + 18;
  return K.slab(b, z, HEAD.h, { tone: "hi" }) + `<path d="${K.pane("left", y, -16, 16, z + 2.6, z + 15)}" class="iso-line" data-tone="lo" style="fill:var(--card)"/>` + k.corners(box(-WIDE / 2, row.y - 14, WIDE, 32, 1.6), 4).map(([a, c]) => K.screw(a, c, z + HEAD.h, 1.1)).join("")
    + K.post(0, row.y + 9, 3, z + HEAD.h, 1.2) + K.post(0, row.y + 9, 1.8, z + HEAD.h + 1.2, 2 + up, { crease: "none" }) + K.knurled(0, row.y + 9, 4.4, z + HEAD.h + 3.2 + up, 4, 20);
};

type Push = { was16: number; was32: number; now16: number; now32: number; by: number; key: number };
const REST: Push = { was16: FROM, was32: FROM, now16: FROM, now32: FROM, by: 0, key: 0 };
/** Where the carriage, the ram and the rod's end are at time t of a push. */
function motion(t: number, was: number, by: number, now: number) {
  const reach = was + by * stage(t, 0, 0.36), at = t < 0.36 ? reach : reach + (now - was - by) * stage(t, 0.46, 0.66);
  const tip = Math.min(at, was + by), body = was + (now - was) * stage(t, 0.72, 1);
  return { at, body, rod: Math.max(0, tip - body) };
}
const OVER = "This is the end of the rail, so start over to go on.";
export function StuckSum() {
  const [p, setP] = useState(REST);
  const [by, setBy] = useState(1);
  const [n, setN] = useState(0);
  const t = useClip(p.key, 2100), busy = t < 1, full = p.now32 + by > TO;
  const push = () => { if (busy) return; setN(n + 1); setP({ was16: p.now16, was32: p.now32, now16: f16(p.now16 + by), now32: Math.fround(p.now32 + by), by, key: p.key + 1 }); };
  const again = () => { setP({ ...REST, key: p.key }); setN(0); setBy(1); };
  const near = motion(t, p.was16, p.by, p.now16), far = motion(t, p.was32, p.by, p.now32), exact = p.was16 + p.by, landed = t > 0.66;
  const show16 = landed ? p.now16 : p.was16, show32 = landed ? p.now32 : p.was32, lost = p.now32 - p.now16, tie = p.now16 !== exact;
  const row = (r: Row, m: ReturnType<typeof motion>, list: number[], tall: number, teeth: string, v: number, f: number) => {
    const move = k.translateAlong(P, [X(m.at), 0, 0]), up = +(crest(list, m.at) * tall).toFixed(2);
    return <><Art html={ram(r, +(X(m.body) - WIDE / 2 - 4).toFixed(2), +(m.rod * PITCH).toFixed(2))} /><Art html={saddle(r)} transform={move} /><Art html={teeth} />
      {MARKS[r === NEAR ? 1 : 0].map((q) => <text key={q.v} transform={q.m} fontSize={Math.min(13, 7.4 * f).toFixed(1)} fontWeight={680} textAnchor="middle" fill="var(--ink)">{q.v}</text>)}
      <Art html={pin(r, up, r === FAR)} transform={move} /><g transform={move}><Art html={head(r, up)} /><text transform={k.sideMatrix([0, r.y + 18], r.z + HEAD.z + 4.8, P, "left")} fontSize={11} fontWeight={700} textAnchor="middle" fill="var(--ink)">{v}</text></g></>;
  };
  return (
    <Plate title="A push too small to reach the next notch"
      controls={<><Btn main disabled={!busy && full} onClick={push}>Add {by}</Btn>{[1, 2].map((v) => <Btn key={v} on={by === v} disabled={busy} onClick={() => setBy(v)}>Each push: {v}</Btn>)}<Btn disabled={busy || !n} onClick={again}>Start over</Btn></>}
      say={!n ? <><b>Two running totals, both at {FROM}.</b> The front one is kept in FP16 and the back one in FP32. A total can only rest in a notch, and a notch is a number the format can hold. (The FP32 notches are far closer together than drawn.) Add 1 a few times.</>
        : busy ? <><b>Both rods push by {p.by}.</b> Watch where each pin comes to rest.</>
        : p.now16 === p.was16 ? <><b>{p.was16} + {p.by} is back at {p.now16}.</b> FP16 has no notch at {exact}. It is halfway between two notches, and a tie goes to the one whose last bit is 0. That is {p.now16}, so FP16 is stuck while FP32 is at {p.now32}. {lost > 1 && <>FP16 has lost {lost} so far. </>}{full ? OVER : by === 1 && "Now try pushes of 2."}</>
        : tie ? <><b>{p.was16} + {p.by} became {p.now16}.</b> FP16 has no notch at {exact}. It is halfway between {exact - 1} and {exact + 1}, and a tie goes to the one whose last bit is 0. FP32 is at {p.now32}.{full && <> {OVER}</>}</>
        : p.now16 > EDGE ? <><b>{p.was16} + {p.by} = {p.now16}.</b> A push of 2 is long enough to reach the next notch, so the FP16 total moves.{lost > 0 && <> But it never gets back the {lost} it lost.</>}{full && <> {OVER}</>}</>
        : p.now16 === EDGE ? <><b>Both totals are at {EDGE}.</b> Look at the front teeth: up to here the notches are 1 apart, and from here on they are 2 apart. Push again.</>
        : <><b>{p.was16} + {p.by} = {p.now16}, in both.</b> Below {EDGE} the FP16 notches are 1 apart, so the pin finds one.</>}
      >
      <Scene w={W} h={H} label={`Two carriages on toothed racks. The FP16 total rests at ${p.now16} and the FP32 total at ${p.now32} after ${n} pushes. The FP16 notches are 1 apart below ${EDGE} and 2 apart above it.`}>
        {(f) => <>
          <Art html={BACK} />
          {row(FAR, far, NOTCH32, 2.6, RACK32, show32, f)}<Art html={STOP32} />
          <Art html={RAIL16} />{row(NEAR, near, NOTCH16, TOOTH, RACK16, show16, f)}<Art html={STOP16} />
          <Name at={K.at([X(far.at), FAR.y, FAR.z + 74])} f={f} dy={-12}>FP32: {show32}</Name>
          <Name at={[4, K.at([-150, 58, -16])[1]]} f={f} dy={30} a="start">FP16: {show16}</Name>
          <Name at={K.at([X(2055), 58, -16])} f={f} dy={26} a="middle">Notches 2 apart</Name>
        </>}
      </Scene>
    </Plate>
  );
}
