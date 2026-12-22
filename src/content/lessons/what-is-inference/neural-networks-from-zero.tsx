"use client";
import { useEffect, useState } from "react";
import {
  Callout, Tex, Analogy, Picture, Recap, Quiz, Term, fmt,
  Scene, Stage, T, SButton, SRow, SPick, SSlider, Sentence, DragNumber, PlainBars, Tour, Block, Track, hue, iso, rgb, SW, type RGB,
} from "@/components/kit";

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/* ----------------------------------------------------------------------------
 * 1. Everything is numbers: zoom from a picture to its pixels to their values.
 * ------------------------------------------------------------------------- */
const PW = 40, PH = 24, PX = SW / PW;
const inTri = (x: number, y: number, t: number[]) => {
  const s = (a: number, b: number, c: number, d: number) => (x - c) * (b - d) - (a - c) * (y - d);
  const q = [s(t[0], t[1], t[2], t[3]), s(t[2], t[3], t[4], t[5]), s(t[4], t[5], t[0], t[1])];
  return q.every((v) => v >= 0) || q.every((v) => v <= 0);
};
const EARS = [[12.4, 11, 13.2, 2.6, 19.4, 7], [27.6, 11, 26.8, 2.6, 20.6, 7]], NOSE = [18.9, 15.8, 21.1, 15.8, 20, 17.2], EYES = [16.6, 23.4];
const HEAD = 70, SKY = 208, EYE = 244, PUPIL = 12, PINK = 158;
/** Brightness of the cat drawing at a point, 0 (black) to 255 (white). */
function lum(x: number, y: number): number {
  for (const e of EYES) {
    if (((x - e) / 0.75) ** 2 + ((y - 12.8) / 1.6) ** 2 < 1) return PUPIL;
    if ((x - e) ** 2 + (y - 12.8) ** 2 < 4) return EYE;
  }
  if (inTri(x, y, NOSE)) return PINK;
  if ((x - 20) ** 2 + (y - 14.2) ** 2 < 68 || EARS.some((t) => inTri(x, y, t))) return HEAD;
  return SKY;
}
const PIX = range(PH).map((r) => range(PW).map((c) => Math.round([1, 3, 5].flatMap((i) => [1, 3, 5].map((j) => lum(c + i / 6, r + j / 6))).reduce((a, b) => a + b) / 9)));
const grey = (l: number) => `rgb(${[11, 43, 41].map((d, i) => Math.round(d + ([252, 243, 220][i] - d) * (l / 255))).join()})`;
const poly = (t: number[]) => `M${t[0]} ${t[1]}L${t[2]} ${t[3]}L${t[4]} ${t[5]}Z`;
const WORDS = [["The", 791], ["cat", 8415], ["sat", 7731], ["on", 389], ["the", 279], ["mat", 5634]] as const;

function EverythingIsNumbers() {
  const [z, setZ] = useState(0);
  const s = 7 ** z, k = PX * s;
  const f = Math.min(1, z * 1.6); // slide the centre of the view from the picture's middle to the eye
  const cx = 20 + (17.5 - 20) * f, cy = 12 + (12.5 - 12) * f;
  const X = (c: number) => SW / 2 + (c - cx) * k, Y = (r: number) => (PH * PX) / 2 + (r - cy) * k;
  const pix = clamp((z - 0.12) * 5, 0, 1), num = clamp((s - 2.8) * 1.2, 0, 1);
  return (
    <Scene ground="teal" title="Zoom in until the cat is numbers" hint="Slide to move closer. The sentence under the picture changes with it."
      controls={<SSlider label="Zoom" value={z} min={0} max={1} step={0.01} onChange={setZ} show={`${s.toFixed(1)}×`} />}
      say={num > 0.5 ? "Each square is now one number, from 0 for black to 255 for white. A list of 960 of them is all the computer ever gets."
        : pix > 0.5 ? "The cat is really a grid of 40 × 24 = 960 small squares called pixels. Keep going."
        : "From far away you see a cat, and you read a sentence. Nothing here looks like a number yet."}>
      <Stage ground="teal" h={PH * PX} label="A cat picture that turns into pixels and then into brightness numbers as you zoom in">
        {pix < 1 && (
          <g transform={`translate(${X(0).toFixed(1)} ${Y(0).toFixed(1)}) scale(${k.toFixed(2)})`}>
            <rect width={PW} height={PH} fill={grey(SKY)} />
            {EARS.map((t, i) => <path key={i} d={poly(t)} fill={grey(HEAD)} />)}
            <circle cx={20} cy={14.2} r={8.25} fill={grey(HEAD)} />
            {EYES.map((e) => <g key={e}><circle cx={e} cy={12.8} r={2} fill={grey(EYE)} /><ellipse cx={e} cy={12.8} rx={0.75} ry={1.6} fill={grey(PUPIL)} /></g>)}
            <path d={poly(NOSE)} fill={grey(PINK)} />
          </g>
        )}
        {pix > 0 && (
          <g opacity={pix}>
            {PIX.flatMap((row, r) => row.map((l, c) => {
              const x = X(c), y = Y(r), g = Math.min(2, 0.4 * s);
              if (x + k < 0 || y + k < 0 || x > SW || y > PH * PX) return null;
              return (
                <g key={`${r}-${c}`}>
                  <rect x={x.toFixed(1)} y={y.toFixed(1)} width={(k - g).toFixed(1)} height={(k - g).toFixed(1)} fill={grey(l)} />
                  {num > 0 && <T x={x + k / 2} y={y + k * 0.62} size={k * 0.36} fill={l > 120 ? "#0b2b29" : "#fff"} o={num}>{l}</T>}
                </g>
              );
            }))}
          </g>
        )}
      </Stage>
      <div className="mt-2 grid grid-cols-6 gap-1.5 text-center font-bold" style={{ fontFamily: '"Sofia Sans Semi Condensed Variable", sans-serif' }}>
        {WORDS.map(([w, id], i) => (
          <div key={i} className="rounded-md py-2 text-[1.05rem] text-[#0b2b29] transition-colors duration-300 sm:text-[1.3rem]" style={{ background: num > 0.5 ? "#f2b84b" : "#f1e3c2" }}>{num > 0.5 ? id : w}</div>
        ))}
      </div>
    </Scene>
  );
}

/* ----------------------------------------------------------------------------
 * 2. One neuron, drawn as live wires.
 * ------------------------------------------------------------------------- */
const HOT = "#ff5da2", COLD = "#4b7bf0", OFF = "#4a4a58";
const signed = (v: number) => `${v < 0 ? "−" : "+"}${Math.abs(v).toFixed(1)}`;

function Neuron() {
  const names = ["Sunny", "Friends", "Homework"];
  const [x, setX] = useState([1, 1, 1]);
  const [w, setW] = useState([1.5, 2, -3]);
  const [b, setB] = useState(-1);
  const [act, setAct] = useState<"step" | "relu">("step");
  const parts = [...x.map((v, i) => v * w[i]), b];
  const z = Math.round(parts.reduce((a, c) => a + c, 0) * 10) / 10, on = z > 0;
  const rows = [48, 124, 200, 276];
  const tone = (v: number) => (v > 0 ? HOT : v < 0 ? COLD : OFF);
  const U = 11, Z = 166; // meter: pixels per unit, y of zero
  let run = 0;
  return (
    <Scene ground="night" title="One neuron, wired up" hint="Pink pushes toward yes and blue pushes toward no. Thicker means stronger. Click a reason to switch it on or off."
      controls={<>
        <SRow>{names.map((n, i) => <SButton key={n} pressed={!!x[i]} onClick={() => setX(x.map((o, k) => (k === i ? 1 - o : o)))}>{n}</SButton>)}</SRow>
        {names.map((n, i) => <SSlider key={n} label={`${n} weight`} value={w[i]} min={-3} max={3} step={0.1} onChange={(v) => setW(w.map((o, k) => (k === i ? v : o)))} show={signed(w[i])} />)}
        <SSlider label="Bias" value={b} min={-3} max={3} step={0.1} onChange={setB} show={signed(b)} />
        <SPick value={act} onChange={setAct} options={[["step", "Step: yes or no"], ["relu", "ReLU: how much"]]} />
      </>}
      say={`${parts.map((v, i) => (i ? signed(v).replace(/^(.)/, " $1 ") : v.toFixed(1).replace("-", "−"))).join("")} = ${z.toFixed(1).replace("-", "−")}. ${on ? "The total is above zero, so the neuron fires" : "The total is not above zero, so the neuron stays quiet"}${act === "step" ? (on ? " and you go to the park." : " and you stay home.") : on ? ` and passes ${z.toFixed(1)} along.` : " and passes 0 along."}`}>
      <Stage ground="night" h={330} label="Four wires carry each input times its weight into a running total; if the total is above zero the gate opens">
        {rows.map((y, i) => {
          const v = parts[i], th = v === 0 ? 3 : 4 + Math.abs(v) * 6, live = i === 3 || x[i] === 1;
          return (
            <g key={i} onClick={i < 3 ? () => setX(x.map((o, k) => (k === i ? 1 - o : o))) : undefined} style={{ cursor: i < 3 ? "pointer" : undefined }}>
              <rect x={136} y={y - th / 2} width={134} height={th} fill={tone(v)} style={{ transition: "all .25s" }} />
              <rect x={12} y={y - 27} width={126} height={54} rx={4} fill={live ? "#fff" : "#1b1b22"} stroke={live ? "#fff" : "#8a8a98"} strokeWidth={2} />
              <T x={21} y={y + 7} a="start" size={19} fill={live ? "#101014" : "#c9c9d4"}>{i < 3 ? names[i] : "Bias"}</T>
              <T x={128} y={y + 7} a="end" size={22} fill={live ? "#101014" : "#c9c9d4"}>{i < 3 ? x[i] : ""}</T>
              <rect x={170} y={y - 15} width={66} height={30} rx={4} fill="#1b1b22" />
              <T x={203} y={y + 7} size={21} fill="#fff">{i < 3 ? `× ${w[i].toFixed(1).replace("-", "−")}` : b.toFixed(1).replace("-", "−")}</T>
            </g>
          );
        })}
        <rect x={270} y={20} width={128} height={284} rx={4} fill="#101014" stroke="#8a8a98" strokeWidth={2} />
        <T x={334} y={46} size={19} fill="#fff">Running total</T>
        {parts.map((v, i) => {
          const from = run; run += v;
          const y0 = Z - from * U, y1 = Z - run * U;
          return <rect key={i} x={280 + i * 28} y={Math.min(y0, y1)} width={24} height={Math.max(2, Math.abs(y1 - y0))} fill={tone(v)} style={{ transition: "all .25s" }} />;
        })}
        <path d={`M274 ${Z}H394`} stroke="#fff" strokeWidth={2} strokeDasharray="4 5" />
        <T x={334} y={294} size={24} fill={tone(z)}>{z.toFixed(1).replace("-", "−")}</T>
        <rect x={398} y={Z - 8} width={26} height={16} fill={on ? HOT : OFF} />
        <rect x={424} y={Z - 34} width={26} height={68} fill={on ? "#fff" : "#101014"} stroke="#fff" strokeWidth={2} />
        <T x={437} y={Z - 46} size={19} fill="#fff" halo="#1b1b22">{on ? "Gate open" : "Gate shut"}</T>
        <rect x={450} y={Z - 8} width={26} height={16} fill={on ? HOT : OFF} />
        <circle cx={502} cy={Z} r={27} fill={on ? HOT : "#101014"} stroke={on ? HOT : "#8a8a98"} strokeWidth={2} />
        <T x={502} y={Z + 8} size={24} fill="#fff">{act === "step" ? (on ? 1 : 0) : on ? z.toFixed(1) : 0}</T>
        <T x={496} y={Z + 58} size={20} fill="#fff">{act === "step" ? (on ? "Go!" : "Stay in") : "Output"}</T>
      </Stage>
    </Scene>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Why the bend matters: one bend, many bends, every network size.
 * ------------------------------------------------------------------------- */
const target = (t: number) => 0.2 + 0.5 * t + 0.3 * Math.sin(7.54 * t);
/** n ReLU neurons, starting at 0, 1/n, 2/n …: together they draw n straight pieces that meet the target at each bend. */
const drawn = (n: number, t: number) => { const i = Math.min(n - 1, Math.floor(t * n)), f = t * n - i; return target(i / n) * (1 - f) + target((i + 1) / n) * f; };
const TS = range(121).map((i) => i / 120);
const miss = (n: number) => TS.reduce((a, t) => a + Math.abs(drawn(n, t) - target(t)), 0) / TS.length;
const MISS = range(12).map((i) => miss(i + 1));

function WhyBend() {
  const [rung, setRung] = useState(0);
  const [at, setAt] = useState(0.4);
  const [n, setN] = useState(3);
  const X = (t: number) => 34 + t * 480, Y = (v: number) => 276 - v * 210;
  const path = (f: (t: number) => number) => "M" + TS.map((t) => `${X(t).toFixed(1)} ${Y(f(t)).toFixed(1)}`).join("L");
  const bx = (i: number) => 40 + i * 40, by = (i: number) => (MISS[i] / MISS[0]) * 190;
  const pct = Math.round((MISS[n - 1] / MISS[0]) * 100);
  const hot = "#e8367c", ink = "#30305a";
  return (
    <Scene ground="paper" title="From one bend to any curve" hint="Climb from a single neuron, to a team of them, to every team size at once."
      controls={<>
        <SPick value={rung} onChange={setRung} options={[[0, "One neuron"], [1, "Add them up"], [2, "Every size"]]} />
        {rung === 0 ? <SSlider label="Bend point" value={at} min={0.05} max={0.9} step={0.01} onChange={setAt} show={at.toFixed(2)} />
          : <SSlider label="Neurons" value={n} min={1} max={12} onChange={setN} />}
      </>}
      say={rung === 0 ? "Before the bend the total is negative, so ReLU outputs 0. After it, the line climbs. That is all one neuron can draw."
        : rung === 1 ? (n === 1 ? "One neuron gives one straight line, which misses the wiggle completely." : `${n} neurons draw ${n} straight pieces, each starting where a new neuron switches on. The gap to the target is ${pct}% of what one neuron leaves.`)
        : `Each bar is a whole network. With ${n} neuron${n > 1 ? "s" : ""}, ${pct}% of the one-neuron error is left. Click any bar, then go back to “Add them up” to see it.`}>
      <Stage ground="paper" h={320} label="A ReLU bend, a curve made of straight pieces, or the error for every number of neurons">
        {rung < 2 && <path d={`M34 276H514`} stroke="#15151c" strokeWidth={2} />}
        {rung === 0 && <>
          <path d={`M${X(0)} ${Y(0)}H${X(at).toFixed(1)}L${X(1)} ${Y((1 - at) * 1.05).toFixed(1)}`} fill="none" stroke={hot} strokeWidth={7} strokeLinejoin="round" />
          <circle cx={X(at).toFixed(1)} cy={Y(0)} r={10} fill={hot} stroke="#fff" strokeWidth={3} />
          <T x={clamp(X(at), 60, 480)} y={308} fill="#c01f61" size={21}>Bend</T>
          {at > 0.3 && <T x={X(at / 2)} y={262} size={20} fill="#15151c">Outputs 0</T>}
          <T x={26} y={38} a="start" size={24} fill="#15151c">One ReLU neuron</T>
        </>}
        {rung === 1 && <>
          {range(n).map((i) => <path key={i} d={`M${X(i / n).toFixed(1)} 276V${Y(target(i / n)).toFixed(1)}`} stroke={hot} strokeWidth={2} strokeDasharray="3 5" />)}
          <path d={path(target)} fill="none" stroke={ink} strokeWidth={5} strokeOpacity={0.35} />
          <path d={path((t) => drawn(n, t))} fill="none" stroke={hot} strokeWidth={5} strokeLinejoin="round" />
          {range(n).map((i) => <circle key={i} cx={X(i / n).toFixed(1)} cy={Y(target(i / n)).toFixed(1)} r={8} fill={hot} stroke="#fff" strokeWidth={3} />)}
          <T x={26} y={38} a="start" size={24} fill="#15151c">{`${n} neuron${n > 1 ? "s" : ""} added up`}</T>
          <T x={26} y={64} a="start" size={20} fill="#6b6b8c">Grey: the curve we want</T>
          <T x={274} y={306} size={20} fill="#15151c">Dotted: where each neuron switches on</T>
        </>}
        {rung === 2 && <>
          <T x={26} y={38} a="start" size={24} fill="#15151c">Error left, by number of neurons</T>
          {MISS.map((_, i) => (
            <g key={i} onClick={() => setN(i + 1)} style={{ cursor: "pointer" }}>
              <rect x={bx(i)} y={60} width={38} height={250} fill="transparent" />
              <rect x={bx(i)} y={(272 - by(i)).toFixed(1)} width={34} height={by(i).toFixed(1)} rx={3} fill={i + 1 === n ? hot : ink} />
              <T x={bx(i) + 17} y={298} size={20} fill={i + 1 === n ? "#c01f61" : "#15151c"}>{i + 1}</T>
            </g>
          ))}
          <T x={bx(n - 1) + 17} y={264 - by(n - 1)} size={20} fill="#c01f61" halo="#f1f1f7">{pct}%</T>
        </>}
      </Stage>
    </Scene>
  );
}

/* ----------------------------------------------------------------------------
 * 4. A layer is a matrix: one row per neuron, one column per clock cycle.
 * ------------------------------------------------------------------------- */
const Wm = [[2, 0, 1], [-1, 3, 0], [0, 1, -2], [1, 1, 1]];
const xv = [1, 2, 3];
const outv = Wm.map((r) => r.reduce((a, w, i) => a + w * xv[i], 0));
const neg = (v: number) => String(v).replace("-", "−");

function LayerAsMatrix() {
  const [m, setM] = useState(1);
  const [t, setT] = useState(0);
  const [play, setPlay] = useState(false);
  const start = (r: number) => Math.floor(r / m) * 3, total = Math.ceil(4 / m) * 3;
  useEffect(() => {
    if (!play) return;
    if (t >= total) { setPlay(false); return; }
    const id = setTimeout(() => setT(t + 1), 550);
    return () => clearTimeout(id);
  }, [play, t, total]);
  const X = (c: number) => 124 + c * 29, Y = (r: number) => 74 + r * 52;
  const busy = range(4).filter((r) => t > start(r) && t <= start(r) + 3), k = (t - 1) % 3;
  return (
    <Scene ground="plum" title="A layer, one clock tick at a time" hint="Each row is one neuron with its three weights in purple. Every neuron multiplies them by the same orange inputs, then adds."
      controls={<>
        <SRow><SButton onClick={() => { if (t >= total) setT(0); setPlay(!play); }}>{play ? "Pause" : t >= total ? "Play again" : "Play"}</SButton></SRow>
        <SSlider label="Clock tick" value={t} min={0} max={total} onChange={(v) => { setPlay(false); setT(v); }} />
        <SPick value={m} onChange={(v) => { setM(v); setT(0); setPlay(true); }} options={[[1, "1 multiplier"], [2, "2 multipliers"], [4, "4 multipliers"]]} />
      </>}
      say={t === 0 ? "The grid of 4 × 3 = 12 weights is the weight matrix. Press Play to multiply it by the inputs."
        : t >= total ? `Done in ${total} ticks with ${m} multiplier${m > 1 ? "s" : ""}. It is always 12 multiply-adds, and more multipliers only finish them sooner.`
        : `Tick ${t}: ${busy.map((r) => `neuron ${r + 1} adds ${neg(Wm[r][k])} × ${xv[k]}`).join(", ")}.`}>
      <Stage ground="plum" h={290} label="A waterfall: rows are neurons, columns are clock cycles, each cell is one multiply-add">
        {xv.map((v, i) => {
          const live = busy.length > 0 && i === k;
          return <g key={i}><rect x={14 + i * 32} y={24} width={29} height={32} rx={3} fill="#ff9f5a" stroke={live ? "#fff" : "none"} strokeWidth={3} /><T x={28.5 + i * 32} y={47} size={21} fill="#1c0c29">{v}</T></g>;
        })}
        <T x={124} y={47} a="start" size={20} fill="#fff">Clock ticks</T>
        {range(12).map((c) => <path key={c} d={`M${X(c)} 62V274`} stroke="#fff" strokeOpacity={c % 3 ? 0.08 : 0.25} />)}
        <T x={506} y={47} size={20} fill="#fff">Output</T>
        {Wm.map((row, r) => (
          <g key={r}>
            {row.map((v, i) => {
              const live = busy.includes(r) && i === k;
              return <g key={i}><rect x={14 + i * 32} y={Y(r)} width={29} height={36} rx={3} fill="#a583ec" stroke={live ? "#fff" : "none"} strokeWidth={3} /><T x={28.5 + i * 32} y={Y(r) + 25} size={21} fill="#1c0c29">{neg(v)}</T></g>;
            })}
            {start(r) > 0 && <path d={`M${X(0) + 3} ${Y(r) + 18}H${X(start(r)) - 4}`} stroke="#fff" strokeOpacity={0.55} strokeWidth={2} strokeDasharray="3 5" />}
            {row.map((v, i) => {
              const done = t > start(r) + i;
              return <g key={i} opacity={done ? 1 : 0.18}><rect x={X(start(r) + i) + 1} y={Y(r)} width={27} height={36} rx={3} fill="#ffe07a" />{done && <T x={X(start(r) + i) + 14.5} y={Y(r) + 25} size={20} fill="#1c0c29">{neg(v * xv[i])}</T>}</g>;
            })}
            {t >= start(r) + 3 && <path d={`M${X(start(r) + 3) + 3} ${Y(r) + 18}H480`} stroke="#fff" strokeOpacity={0.4} strokeWidth={2} />}
            <rect x={484} y={Y(r)} width={44} height={36} rx={3} fill={t >= start(r) + 3 ? "#7fe3a1" : "transparent"} stroke="#7fe3a1" strokeWidth={2} />
            {t >= start(r) + 3 && <T x={506} y={Y(r) + 26} size={23} fill="#1c0c29">{neg(outv[r])}</T>}
          </g>
        ))}
      </Stage>
    </Scene>
  );
}

/* ----------------------------------------------------------------------------
 * 5. A full forward pass through a 3-4-2 network, as a camera tour.
 * ------------------------------------------------------------------------- */
const relu = (z: number) => Math.max(0, z);
const W1 = [[0.8, -0.5, 0.3], [0.2, 0.9, -0.4], [-0.6, 0.4, 0.7], [0.5, 0.5, 0.5]];
const W2 = [[1.0, -0.8, 0.6, 0.4], [-0.7, 1.1, 0.3, -0.2]];
const IN = [1.0, 0.5, 0.8];
const H1 = W1.map((r) => relu(r.reduce((a, w, i) => a + w * IN[i], 0)));
const OUT = W2.map((r) => r.reduce((a, w, i) => a + w * H1[i], 0));
const PINKS = "#fbeaf2", PLUM = "#3a0f28";

function Values({ x, v, c, show, k, o, nums }: { x: number; v: number[]; c: RGB; show: boolean; k: number; o: number; nums: boolean }) {
  const y = (i: number) => (i - (v.length - 1) / 2) * 2.3 - 0.8, h = (q: number) => (show ? 0.5 + Math.max(0, q) * 1.2 : 0.5);
  return <g opacity={o}>
    {v.map((q, i) => <Block key={i} x={x} y={y(i)} w={1.6} d={1.6} h={h(q)} c={show ? c : hue.idle} />)}
    {nums && v.map((q, i) => { const [tx, ty] = iso(x + 0.8, y(i) + 0.8, h(q)); return <T key={i} x={tx} y={ty + 6 * k} size={20 * k} fill={PLUM}>{show ? neg(+q.toFixed(2)) : "?"}</T>; })}
  </g>;
}
function Weights({ x, m, k, o, nums }: { x: number; m: number[][]; k: number; o: number; nums: boolean }) {
  return <g opacity={o}>{m[0].flatMap((_, c) => m.map((row, r) => {
    const y = (r - m.length / 2) * 1.5, h = 0.4 + Math.abs(row[c]) * 0.5, [tx, ty] = iso(x + c * 1.5 + 0.75, y + 0.75, h);
    return <g key={`${r}-${c}`}><Block x={x + c * 1.5} y={y} w={1.5} d={1.5} h={h} c={hue.weight} />{nums && <T x={tx} y={ty + 6 * k} size={17 * k} fill="#fff">{neg(row[c])}</T>}</g>;
  }))}</g>;
}

function ForwardPass() {
  return (
    <Tour title="Walk through a forward pass" hint="Orange is input, purple is weights, green is results. Press Next stop to follow the numbers." h={350}
      label="An isometric 3 to 4 to 2 network with a camera that visits each layer"
      stops={[
        { at: [1.2, 0, 0.4], w: 540, say: "The whole network. Numbers enter on the left, pass through two blocks of weights, and leave as an answer on the right." },
        { at: [-9.5, 0, 0.5], w: 250, say: "Stop 1: three input numbers. For a photo they would be pixel brightness. For text, numbers describing a word." },
        { at: [-4, 0, 0.5], w: 260, say: "Stop 2: layer 1. Each of its 4 rows is one neuron, with a weight for each input. That makes 12 multiply-adds." },
        { at: [2, 0, 0.5], w: 260, say: "Stop 3: four new numbers. Nobody told the network what they mean. Training made them useful." },
        { at: [7.5, 0, 0.5], w: 280, say: "Stop 4: layer 2 does the same trick on those four numbers, with 2 rows of 4 weights." },
        { at: [13, 0, 0.7], w: 250, say: `Stop 5: two scores, and the bigger one wins. ${OUT[0] > OUT[1] ? "It says cat." : "It says dog."} That one trip, left to right, is a forward pass, and running it is inference.` },
      ]}
      render={(s, k) => {
        const o = (i: number) => (s === 0 || s === i ? 1 : 0.35), z = s === 0 ? 5 : s;
        const lab = (x: number, y: number, h: number, t: string, dy = 0) => { const [a, b] = iso(x, y, h); return <T x={a} y={b + dy * k} size={20 * k} fill={PLUM} halo={PINKS} hw={6 * k}>{t}</T>; };
        return <>
          <Block x={-12} y={-5.4} z={-0.6} w={27.5} d={10.8} h={0.5} c={[222, 210, 226]} gap={0} />
          <Track from={[-8.5, 0]} to={[-6.7, 0]} c={hue.input} /><Track from={[-1.6, 0]} to={[0.6, 0]} c={hue.result} />
          <Track from={[3.4, 0]} to={[4.5, 0]} c={hue.result} /><Track from={[10.8, 0]} to={[12, 0]} c={hue.result} />
          <Values x={-10.4} v={IN} c={hue.input} show k={k} o={o(1)} nums={s === 1} />
          <Weights x={-6.4} m={W1} k={k} o={o(2)} nums={s === 2} />
          <Values x={1.2} v={H1} c={hue.result} show={z >= 3} k={k} o={o(3)} nums={s === 3} />
          <Weights x={4.8} m={W2} k={k} o={o(4)} nums={s === 4} />
          <Values x={12.4} v={OUT} c={hue.result} show={z >= 5} k={k} o={o(5)} nums={s === 5} />
          {s < 2 && lab(-10.4, -3.2, 1.7, "Inputs", -12)}
          {(s === 0 || s === 2) && lab(-4.2, -3, 1, "Layer 1", -16)}
          {(s === 0 || s === 3) && lab(1.2, -4.3, 1.4, "Hidden values", -16)}
          {(s === 0 || s === 4) && lab(7.8, -1.5, 1, "Layer 2", -20)}
          {(s === 0 || s === 5) && <>{lab(13.2, -1.15, 2.2, "Cat", -16)}{lab(12.4, 2.1, 0, "Dog", 34)}</>}
        </>;
      }} />
  );
}

/* ----------------------------------------------------------------------------
 * 6. Count the parameters by dragging numbers in a sentence.
 * ------------------------------------------------------------------------- */
const INS = [4, 16, 64, 256, 784, 1024, 3072, 4096], HIDS = [4, 16, 64, 128, 256, 512, 1024, 2048, 4096, 8192], OUTS = [1, 2, 10, 100, 1000];
const words = (n: number) => (n >= 1e9 ? `${+(n / 1e9).toFixed(2)} billion` : n >= 1e6 ? `${+(n / 1e6).toFixed(2)} million` : n.toLocaleString("en-US"));

function ParamCounter() {
  const [inp, setInp] = useState(784), [hid, setHid] = useState(512), [layers, setLayers] = useState(2), [out, setOut] = useState(10);
  const n = (v: number) => v.toLocaleString("en-US");
  const first = inp * hid + hid, mid = (layers - 1) * (hid * hid + hid), end = hid * out + out, all = first + mid + end;
  const parts = [{ label: `First layer: ${words(first)}`, value: first }, ...(mid ? [{ label: `Between hidden layers: ${words(mid)}`, value: mid }] : []), { label: `Last layer: ${words(end)}`, value: end }];
  const top = [...parts].sort((a, b) => b.value - a.value)[0].label.split(":")[0].toLowerCase();
  return (
    <Scene ground="coral" title="Build a network in one sentence" hint="Drag the black numbers sideways, or use the arrow keys. The defaults make a handwritten-digit reader."
      say={`Most of the parameters sit in the ${top.replace("between", "part between")}. Double the neurons and that count ${mid >= first && mid >= end ? "grows about 4×, because every neuron connects to every neuron" : "doubles"}.`}>
      <Sentence>
        A network with <DragNumber label="Inputs" options={INS} value={inp} onChange={setInp} format={n} /> inputs, <DragNumber label="Hidden layers" options={range(6).map((i) => i + 1)} value={layers} onChange={setLayers} format={(v) => `${v} hidden layer${v > 1 ? "s" : ""}`} /> of <DragNumber label="Neurons per hidden layer" options={HIDS} value={hid} onChange={setHid} format={n} /> neurons and <DragNumber label="Outputs" options={OUTS} value={out} onChange={setOut} format={(v) => `${n(v)} output${v > 1 ? "s" : ""}`} /> has {words(all)} parameters. At 2 bytes each they fill {fmt(all * 2, "B").replace(/([KMG]?B)$/, " $1")}.
      </Sentence>
      <PlainBars items={parts} />
    </Scene>
  );
}

/* ----------------------------------------------------------------------------
 * 7. Guess how much bigger a language model is, then see it drawn to scale.
 * ------------------------------------------------------------------------- */
const DIGIT = 669706;
const MODELS: [string, number][] = [["ResNet-50", 25.6e6], ["GPT-2", 1.5e9], ["Llama 3 8B", 8e9], ["Llama 3 70B", 70e9], ["Llama 3.1 405B", 405e9]];
const nice = (v: number) => { const p = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 1); return Math.round(v / p) * p; };

function GuessScale() {
  const [m, setM] = useState("Llama 3.1 405B");
  const [e, setE] = useState(3);
  const [seen, setSeen] = useState(false);
  const real = MODELS.find((q) => q[0] === m)![1] / DIGIT, g = nice(10 ** e);
  const big = Math.max(g, seen ? real : 0), side = (v: number) => 284 * Math.sqrt(v / big), dot = side(1);
  const off = g > real ? g / real : real / g;
  const n = (v: number) => nice(v).toLocaleString("en-US") + "×";
  return (
    <Scene ground="yellow" title="How much bigger is a language model?" hint={<>The digit reader you just built has about 670 thousand parameters. How many of them fit inside {m}? Guess before you look.</>}
      controls={<>
        <SPick value={m} onChange={(v) => { setM(v); setSeen(false); }} options={MODELS.map(([k]) => [k, k])} />
        <SSlider label="Your guess" value={e} min={0} max={7} step={0.05} onChange={setE} show={g >= 1e6 ? `${(g / 1e6).toFixed(1)}M×` : g.toLocaleString("en-US") + "×"} />
        <SRow><SButton onClick={() => setSeen(!seen)}>{seen ? "Hide the answer" : "Check my guess"}</SButton></SRow>
      </>}
      say={seen ? `${off < 1.5 ? "Very close." : `You guessed ${off >= 10 ? nice(off).toLocaleString("en-US") : off.toFixed(1)}× too ${g > real ? "big" : "small"}.`} ${m} has ${words(MODELS.find((q) => q[0] === m)![1])} parameters, about ${nice(real).toLocaleString("en-US")} digit readers.`
        : "Areas are to scale: the square is your guess, and the dot in its corner is one digit reader."}>
      <Stage ground="yellow" h={330} label="Squares whose areas compare your guess with the real model size">
        {seen && <rect x={24} y={(310 - side(real)).toFixed(1)} width={side(real).toFixed(1)} height={side(real).toFixed(1)} fill="#e0381f" />}
        <rect x={24} y={(310 - side(g)).toFixed(1)} width={side(g).toFixed(1)} height={side(g).toFixed(1)} fill={seen ? "none" : "#fff"} fillOpacity={0.75} stroke="#1c1600" strokeWidth={3} strokeDasharray={seen ? "7 6" : undefined} />
        <rect x={24} y={(310 - Math.max(4, dot)).toFixed(1)} width={Math.max(4, dot).toFixed(1)} height={Math.max(4, dot).toFixed(1)} fill="#1c1600" />
        <g fill="#1c1600">
          <T x={336} y={50} a="start" size={21}>You guess</T><T x={336} y={88} a="start" size={36}>{n(g)}</T>
          <T x={336} y={152} a="start" size={21} fill={seen ? "#b3260f" : "#1c1600"}>Really</T><T x={336} y={190} a="start" size={36} fill={seen ? "#b3260f" : "#1c1600"}>{seen ? n(real) : "?"}</T>
          <T x={336} y={280} a="start" size={20}>Black corner:</T><T x={336} y={304} a="start" size={20}>{dot < 4 ? "1 digit reader, enlarged" : "1 digit reader"}</T>
        </g>
      </Stage>
    </Scene>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Every chatbot, image generator and voice assistant you have used is, underneath, a <strong>neural network</strong>.
        Before we can talk about making them fast, we need a clear picture of what one actually is and what a computer
        must do to run it. The good news: it is built from one tiny operation, repeated an enormous number of times.
        By the end of this chapter you will be able to draw a neural network, compute one by hand, and count how much
        work it takes.
      </p>

      <h2>Step 0: everything becomes numbers</h2>
      <p>
        A computer cannot look at a cat or read a sentence. It can only store and combine numbers. So the very first step of any
        AI system is to turn the input into a list of numbers:
      </p>
      <ul>
        <li>An <strong>image</strong> is a grid of pixels, and each pixel is a number for how bright it is (three numbers for red, green and blue in a colour photo).</li>
        <li><strong>Text</strong> is cut into pieces called <Term tip="A word or piece of a word, like 'cat' or 'ing'. Models have a fixed dictionary of roughly 30,000 to 200,000 of them.">tokens</Term>, and each token is looked up in a fixed dictionary that gives it an ID number.</li>
        <li><strong>Sound</strong> is a list of numbers measuring air pressure thousands of times per second.</li>
      </ul>
      <EverythingIsNumbers />
      <p>
        The output is numbers too: a score for "cat" versus "dog", or a score for every possible next word. A neural network is
        simply a machine that turns <em>input numbers</em> into <em>output numbers</em>. Everything interesting is in how it does that.
      </p>

      <h2>Step 1: one neuron is a weighted vote</h2>
      <p>
        Imagine deciding whether to go to the park. You consider a few things: is it sunny, are your friends free, do you have
        homework? Not all of them matter equally. Sunshine helps a bit, friends being free helps a lot, homework counts
        <em> against</em> going. You give each reason an importance, add them up, and if the total is high enough, you go.
      </p>
      <p>That is exactly what an artificial <strong>neuron</strong> does:</p>
      <ol>
        <li>It receives some <strong>inputs</strong> (numbers), <Tex>{"x_1, x_2, x_3"}</Tex>.</li>
        <li>Each input is multiplied by a <strong>weight</strong> <Tex>{"w_1, w_2, w_3"}</Tex>: how much that input matters. A negative weight means "this counts against".</li>
        <li>The results are added together, plus one extra number called the <strong>bias</strong> <Tex>{"b"}</Tex>: how eager the neuron is to fire regardless of inputs.</li>
        <li>The total goes through an <strong>activation function</strong> that decides the output.</li>
      </ol>
      <Tex block>{"y = f\\bigl(\\;w_1 x_1 + w_2 x_2 + w_3 x_3 + b\\;\\bigr)"}</Tex>
      <Neuron />
      <Analogy>
        <p>
          A neuron is a judge with a scorecard. Each input is a piece of evidence; each weight says how much the judge trusts that kind
          of evidence; the bias is the judge&apos;s mood before the case starts. The judge adds up the score and gives a verdict.
        </p>
      </Analogy>
      <p>
        Notice the core operation: <strong>multiply a pair of numbers, add the result to a running total</strong>. Engineers call this a
        <strong> multiply-accumulate</strong>, or <strong>MAC</strong>. Hold on to that word. Every piece of AI hardware in this course,
        from phone chips to datacenter GPUs, is ultimately judged by how many MACs it can do per second and how fast it can feed them numbers.
      </p>

      <h3>Why the activation function matters</h3>
      <p>
        If neurons only multiplied and added, then stacking them would be pointless: a sum of sums of multiplications is still just one
        big multiply-and-add. The whole network could only ever draw straight lines through the data. The activation function adds a
        <strong> bend</strong>. The most common one today is <strong>ReLU</strong>: "if the total is negative, output 0; otherwise pass it through".
        It is about the simplest bend possible, and it is enough. With many bending neurons working together, a network can trace out any shape it needs.
      </p>
      <WhyBend />

      <h2>Step 2: a layer is many neurons side by side</h2>
      <p>
        One neuron makes one small decision. To capture richer patterns we put many neurons next to each other, all reading the
        <em> same</em> inputs but each with its own weights. That group is a <strong>layer</strong>. If a layer has 4 neurons and
        3 inputs, it has <Tex>{"4 \\times 3 = 12"}</Tex> weights.
      </p>
      <p>
        Here is the key move for everything that follows. Write each neuron&apos;s weights as a row, stack the rows into a grid, and you have
        a <strong>matrix</strong>. Computing the whole layer is then one operation: <strong>multiply the weight matrix by the input vector</strong>.
      </p>
      <LayerAsMatrix />
      <Picture>
        <p>
          Picture a layer as a spreadsheet of weights. The input slides down it row by row; each row produces one output number.
          The bigger the spreadsheet, the more multiply-adds, and the more weights that must be fetched from memory.
        </p>
      </Picture>

      <h2>Step 3: stack layers to make a network</h2>
      <p>
        The outputs of one layer become the inputs of the next. Early layers find simple patterns (edges in an image, common word pairs);
        later layers combine them into complex ones (faces, meaning). Layers between the input and the output are called
        <strong> hidden layers</strong>, because you never see their values directly.
      </p>
      <p>
        Pushing an input all the way through, layer by layer, until the output appears is called the <strong>forward pass</strong>.
        Running the forward pass on new data is what <strong>inference</strong> means.
      </p>
      <ForwardPass />
      <Callout>
        Inference is the forward pass: read the input, then for each layer, multiply by its weight matrix, add the bias and apply the
        activation. Nothing more mysterious happens, even inside a chatbot. There are just far more layers and far bigger matrices.
      </Callout>

      <h2>Where do the weights come from?</h2>
      <p>
        Nobody sets the weights by hand. They start as random numbers and are nudged, millions of times, until the network&apos;s answers
        match known examples. That process is <strong>training</strong>, and it is the subject of the next chapter. For now, the important
        fact is that after training, the weights are <strong>frozen</strong>. Inference only reads them.
      </p>
      <p>
        The weights (and biases) together are called the model&apos;s <strong>parameters</strong>. When you hear "an 8-billion-parameter
        model", it means 8 billion of these numbers, which together <em>are</em> the model. The file you download is basically one long list of them.
      </p>

      <h2>How big do networks get?</h2>
      <p>
        In a fully connected layer, every input connects to every neuron, so the count is (inputs × neurons) weights plus one bias per neuron.
        Try building a classic handwritten-digit recogniser: 784 inputs (a 28×28 image), a couple of hidden layers, 10 outputs.
      </p>
      <ParamCounter />
      <p>
        Each parameter is used for exactly one multiply-add per input, so <strong>parameters ≈ MACs per input</strong> for this kind of
        network. A digit recogniser has under a million. Modern language models are vastly larger:
      </p>
      <GuessScale />
      <p>
        Now think about what running one of these means. To produce <em>one</em> word, a 70-billion-parameter model must do roughly
        70 billion multiply-adds, and it must <strong>read all 70 billion weights from memory</strong>. Stored at 2 bytes each, that is
        140 GB of data moved for a single word. A chatbot answer is hundreds of words.
      </p>

      <h2>The two costs that this whole course is about</h2>
      <p>Everything you just saw boils down to two kinds of work, and every later chapter is about one or both:</p>
      <ul>
        <li><strong>Arithmetic:</strong> doing the multiply-adds. Hardware measures this in operations per second.</li>
        <li><strong>Data movement:</strong> getting the weights (and inputs) from memory to where the arithmetic happens. Hardware measures this in bytes per second.</li>
      </ul>
      <p>
        A surprising lesson you will meet again and again: for large models, the second cost usually dominates. The arithmetic units sit
        idle, waiting for numbers to arrive. Most of the clever engineering in AI inference, from batching to quantization to special
        chips, is about feeding those units faster or needing fewer bytes.
      </p>

      <Quiz
        q="A layer has 1,000 inputs and 4,000 neurons. How many multiply-adds does it need for one input (ignoring the bias)?"
        choices={["5,000", "4,000", "4,000,000", "1,000"]}
        answer={2}
        explain="Every neuron reads every input: 1,000 × 4,000 = 4,000,000 weights, and each weight is used in one multiply-add."
      />
      <Quiz
        q="Why does a network need an activation function like ReLU?"
        choices={["To make the arithmetic faster", "Without a bend, many layers collapse into one straight-line function", "To store the weights in less memory", "To turn text into numbers"]}
        answer={1}
        explain="Multiplying and adding only ever produces straight-line (linear) functions, no matter how many layers you stack. The bend is what lets depth add power."
      />

      <Recap items={[
        <>A neural network turns input numbers into output numbers. Images, text and sound are all converted to numbers first.</>,
        <>A neuron multiplies each input by a weight, adds them up with a bias, and applies a bend (activation) such as ReLU.</>,
        <>A layer is many neurons reading the same inputs. Computing it is one <strong>matrix × vector</strong> multiply.</>,
        <>Inference is the forward pass: layer after layer of multiply-adds using frozen weights.</>,
        <>Parameters ≈ multiply-adds per input, and every parameter must be read from memory. Arithmetic and data movement are the two costs.</>,
      ]} />
      <p>Next: where those weights come from, and why learning them is such a different job from using them.</p>
    </>
  );
}
