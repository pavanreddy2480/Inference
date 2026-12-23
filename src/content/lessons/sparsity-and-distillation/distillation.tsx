"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Label, Tex, Code, DataTable, Box, Arrow, palette, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Term,
} from "@/components/kit";
import { TeacherAndStudents } from "@/components/figures/solids";

function softmax(z: number[], T = 1) {
  const m = Math.max(...z);
  const e = z.map((v) => Math.exp((v - m) / T));
  const s = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / s);
}
const kl = (p: number[], q: number[]) => p.reduce((a, v, i) => a + (v > 0 ? v * Math.log(v / Math.max(q[i], 1e-12)) : 0), 0);
const pct = (v: number) => `${(v * 100).toFixed(v < 0.01 ? 2 : v < 0.1 ? 1 : 0)}%`;

/* ----------------------------------------------------------------------------
 * 1. Temperature reveals the teacher's "dark knowledge".
 * ------------------------------------------------------------------------- */
const CLASSES = ["cat", "lynx", "dog", "fox", "truck"];
const T_LOGITS = [9, 7, 5.5, 4.5, 0];
function TempDemo() {
  const [T, setT] = useState(1);
  const p = softmax(T_LOGITS, T);
  const X0 = 70, SW = 112, H = 150, Y0 = 186;
  return (
    <div>
      <Svg w={640} h={226} label="Teacher output probabilities for a cat photo at the chosen temperature">
        <Label x={20} y={20} anchor="start" size={12} tone="ink" bold>Teacher&apos;s output for one photo of a cat (T = {T.toFixed(1)})</Label>
        {p.map((v, i) => (
          <g key={i}>
            <motion.rect x={X0 + i * SW} width={70} rx={5} fill={i === 0 ? palette.clay : palette.blue} fillOpacity={0.6} initial={false}
              animate={{ y: +(Y0 - v * H).toFixed(1), height: +Math.max(1, v * H).toFixed(1) }} />
            <Label x={X0 + 35 + i * SW} y={Y0 + 20} size={13} tone="ink" bold>{CLASSES[i]}</Label>
            <motion.text x={X0 + 35 + i * SW} textAnchor="middle" fontSize={12} fill={palette.ink} initial={false} animate={{ y: +(Y0 - 6 - v * H).toFixed(1) }}>{pct(v)}</motion.text>
          </g>
        ))}
        <line x1={50} x2={620} y1={Y0 + 1} y2={Y0 + 1} stroke={palette.line} />
      </Svg>
      <div className="mt-2"><Slider label="Temperature T" value={T} min={1} max={10} step={0.5} onChange={setT} format={(v) => v.toFixed(1)} /></div>
      <Stats items={[
        ["Probability on wrong classes", pct(1 - p[0])],
        ["lynx ÷ truck", `${(p[1] / p[4]).toFixed(p[1] / p[4] > 100 ? 0 : 1)}×`],
        ["Hard label says", "cat 100%, all else 0"],
      ]} />
      <p className="mt-2 text-center text-xs text-muted">Logits are illustrative: cat 9, lynx 7, dog 5.5, fox 4.5, truck 0. The order of the bars never changes with T; only how visible the small ones are.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. One training step, by hand.
 * ------------------------------------------------------------------------- */
const C4 = ["cat", "lynx", "dog", "truck"];
const TEACH = [6, 4, 2.5, -1];
const STUD = [3, 3.2, 2.8, 0.5];
const TT = 2, LR = 4;
function OneStep() {
  const p = softmax(TEACH, TT);
  const q = softmax(STUD, TT);
  const grad = q.map((v, i) => (v - p[i]) / TT);
  const stud2 = STUD.map((z, i) => z - LR * grad[i]);
  const q2 = softmax(stud2, TT);
  const steps = [
    { title: "The same input goes to both models", text: <>A photo (or, for a language model, a piece of text) is fed to the large, frozen <strong>teacher</strong> and to the small <strong>student</strong> being trained. Each produces one logit per class.</> },
    { title: "Teacher logits → soft targets", text: <>Divide the teacher&apos;s logits by T = 2 and apply softmax. Cat gets {pct(p[0])}, lynx {pct(p[1])}, dog {pct(p[2])}, truck {pct(p[3])}. These soft targets are what the student will imitate.</> },
    { title: "Student logits → student probabilities", text: <>The student is still confused: it rates lynx above cat. At the same temperature its probabilities are {q.map(pct).join(", ")}.</> },
    { title: "Measure the gap: KL divergence", text: <>KL(p ‖ q) = Σ p·log(p/q) = {kl(p, q).toFixed(3)}. It is zero only when the student&apos;s distribution equals the teacher&apos;s, and it weighs each class by how much the <em>teacher</em> believes in it.</> },
    { title: "Gradient: nudge each logit by (q − p) / T", text: <>For softmax with KL, the gradient on each student logit is simply (student prob − teacher prob) ÷ T: {grad.map((g) => (g >= 0 ? "+" : "") + g.toFixed(3)).join(", ")}. Cat is under-predicted, so its logit goes up; lynx, dog and truck are over-predicted, so theirs go down. Only the student changes; the teacher is frozen.</> },
    { title: "After one step", text: <>With a learning rate of 4 the student&apos;s logits become {stud2.map((v) => v.toFixed(2)).join(", ")}, cat now leads, and the KL has dropped from {kl(p, q).toFixed(3)} to {kl(p, q2).toFixed(3)}. Training repeats this over billions of examples.</> },
  ];
  const col = (x: number, title: string, vals: number[], probs: number[] | null, tone: Tone, on: boolean, ghost?: number[]) => (
    <motion.g initial={false} animate={{ opacity: on ? 1 : 0.28 }}>
      <Label x={x + 80} y={64} size={12} tone="ink" bold>{title}</Label>
      {C4.map((c, i) => (
        <g key={c}>
          <Label x={x} y={84 + i * 30} anchor="start" size={12} tone="ink">{c}</Label>
          <Label x={x + 50} y={84 + i * 30} anchor="start" size={11}>{vals[i].toFixed(1)}</Label>
          <rect x={x + 82} y={72 + i * 30} width={90} height={16} rx={3} fill={palette.sunken} />
          {probs && <motion.rect x={x + 82} y={72 + i * 30} height={16} rx={3} fill={palette[tone]} fillOpacity={0.6} initial={false} animate={{ width: +Math.max(1, probs[i] * 90).toFixed(1) }} />}
          {ghost && <rect x={x + 82} y={72 + i * 30} width={+Math.max(1, ghost[i] * 90).toFixed(1)} height={16} rx={3} fill="none" stroke={palette.blue} strokeWidth={1.4} strokeDasharray="3 2" />}
        </g>
      ))}
    </motion.g>
  );
  return (
    <Stepper steps={steps} render={(s) => {
      const sProbs = s >= 2 ? (s === 5 ? q2 : q) : null;
      return (
        <Svg w={640} h={230} label="Teacher and student logits and probabilities during one distillation step">
          <Box x={262} y={8} w={116} h={30} label="input" tone="teal" fill />
          {col(30, "Teacher (frozen)", TEACH, s >= 1 ? p : null, "blue", s <= 1 || s === 3)}
          {col(360, "Student (trained)", s === 5 ? stud2 : STUD, sProbs, "clay", s !== 1, s >= 3 ? p : undefined)}
          <Arrow x1={280} y1={30} x2={200} y2={42} active={s === 0} />
          <Arrow x1={360} y1={30} x2={440} y2={42} active={s === 0} />
          <Label x={60} y={208} anchor="start" size={11}>logit</Label>
          <Label x={30 + 127} y={208} size={11}>softmax(z / 2)</Label>
          {s >= 3 && (
            <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <Label x={490} y={208} size={11} tone="blue">dashed = teacher&apos;s target</Label>
              <rect x={226} y={92} width={120} height={46} rx={8} fill={palette.plum} fillOpacity={0.14} stroke={palette.plum} />
              <Label x={286} y={112} size={12} tone="ink" bold>KL = {kl(p, s === 5 ? q2 : q).toFixed(3)}</Label>
              <Label x={286} y={129} size={11}>{s >= 4 ? "gradient → student" : "teacher vs student"}</Label>
            </motion.g>
          )}
          {s === 4 && C4.map((c, i) => (
            <motion.g key={c} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.1 }}>
              <Label x={630} y={84 + i * 30} anchor="end" size={12} tone={grad[i] < 0 ? "sage" : "clay"} bold>{grad[i] < 0 ? "↑" : "↓"}</Label>
            </motion.g>
          ))}
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 3. Drag the student's logits: soft loss vs hard loss.
 * ------------------------------------------------------------------------- */
function MatchTeacher() {
  const [z, setZ] = useState([5, 0, 0, 0]);
  const [T, setT] = useState(2);
  const p = softmax(TEACH, T);
  const q = softmax(z, T);
  const q1 = softmax(z, 1);
  const soft = T * T * kl(p, q);
  const hard = -Math.log(q1[0]);
  const set = (i: number) => (v: number) => setZ(z.map((x, k) => (k === i ? v : x)));
  const X0 = 110, BWID = 420;
  return (
    <div>
      <Svg w={640} h={170} label="Teacher soft targets versus the student's probabilities, per class">
        <Label x={X0} y={18} anchor="start" size={12} tone="ink" bold>softmax at T = {T}: teacher (dashed) vs student (filled)</Label>
        {C4.map((c, i) => (
          <g key={c}>
            <Label x={X0 - 12} y={50 + i * 32} anchor="end" size={13} tone="ink" bold>{c}</Label>
            <rect x={X0} y={36 + i * 32} width={BWID} height={20} rx={4} fill={palette.sunken} />
            <motion.rect x={X0} y={36 + i * 32} height={20} rx={4} fill={palette.clay} fillOpacity={0.6} initial={false} animate={{ width: +Math.max(1, q[i] * BWID).toFixed(1) }} />
            <rect x={X0} y={36 + i * 32} width={+Math.max(1, p[i] * BWID).toFixed(1)} height={20} rx={4} fill="none" stroke={palette.blue} strokeWidth={1.6} strokeDasharray="4 3" />
            <Label x={X0 + BWID + 10} y={50 + i * 32} anchor="start" size={11} tone="ink">{pct(q[i])} vs {pct(p[i])}</Label>
          </g>
        ))}
      </Svg>
      <div className="mt-2 space-y-2">
        {C4.map((c, i) => <Slider key={c} label={`Student logit: ${c}`} value={z[i]} min={-4} max={10} step={0.5} onChange={set(i)} format={(v) => v.toFixed(1)} />)}
        <Slider label="Temperature T" value={T} min={1} max={6} step={0.5} onChange={setT} format={(v) => v.toFixed(1)} />
      </div>
      <Stats items={[
        ["Hard loss: −log q(cat)", hard.toFixed(3)],
        ["Soft loss: T²·KL", soft.toFixed(3)],
        ["Student's top class", C4[q.indexOf(Math.max(...q))]],
      ]} />
      <div className="mt-3 flex flex-wrap justify-center gap-2 text-sm">
        <button onClick={() => setZ([10, -4, -4, -4])} className="min-h-9 cursor-pointer rounded-full bg-sunken px-4 py-1.5 font-sans text-[0.92rem] font-medium text-ink transition hover:bg-hover">Overconfident student</button>
        <button onClick={() => setZ(TEACH.slice())} className="min-h-9 cursor-pointer rounded-full bg-sunken px-4 py-1.5 font-sans text-[0.92rem] font-medium text-ink transition hover:bg-hover">Copy the teacher&apos;s logits</button>
        <button onClick={() => setZ([5, 0, 0, 0])} className="min-h-9 cursor-pointer rounded-full bg-sunken px-4 py-1.5 font-sans text-[0.92rem] font-medium text-ink transition hover:bg-hover">Reset</button>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. What a language-model student sees at one position.
 * ------------------------------------------------------------------------- */
const NEXT = [["mat", 0.46], ["floor", 0.18], ["sofa", 0.12], ["chair", 0.07], ["bed", 0.05]] as const;
type Tgt = "hard" | "full" | "topk";
function TokenTargets() {
  const [t, setT] = useState<Tgt>("full");
  const other = 1 - NEXT.reduce((a, [, v]) => a + v, 0);
  const top = NEXT.reduce((a, [, v]) => a + v, 0);
  const vals: number[] = NEXT.map(([, v], i) => (t === "hard" ? (i === 0 ? 1 : 0) : t === "topk" ? v / top : v));
  const otherV = t === "full" ? other : 0;
  const X0 = 150, BWID = 380;
  const bytes = { hard: "about 4 bytes (one token id)", full: "128,256 × 2 bytes ≈ 256 KB", topk: "5 × (4-byte id + 2-byte prob) = 30 bytes" }[t];
  return (
    <div>
      <Choice value={t} onChange={setT} options={[
        { value: "hard", label: "Text only (hard token)" },
        { value: "full", label: "Full distribution" },
        { value: "topk", label: "Top-5 only" },
      ]} />
      <Svg w={640} h={250} label="The training target for the next token after 'The cat sat on the'">
        <Label x={20} y={22} anchor="start" size={13} tone="ink">Context: <tspan fontWeight={700}>&quot;The cat sat on the&quot;</tspan> → next token?</Label>
        {[...NEXT.map(([w]) => w as string), "128,251 others"].map((w, i) => {
          const v = i < 5 ? vals[i] : otherV;
          return (
            <g key={w}>
              <Label x={X0 - 12} y={58 + i * 30} anchor="end" size={12} tone="ink" bold={i < 5}>{w}</Label>
              <rect x={X0} y={45 + i * 30} width={BWID} height={18} rx={4} fill={palette.sunken} />
              <motion.rect x={X0} y={45 + i * 30} height={18} rx={4} fill={i < 5 ? palette.blue : palette.muted} fillOpacity={0.55} initial={false} animate={{ width: +Math.max(0, v * BWID).toFixed(1) }} />
              <Label x={X0 + BWID + 10} y={58 + i * 30} anchor="start" size={11} tone="ink">{v === 0 ? (t === "topk" && i === 5 ? "dropped" : "0") : pct(v)}</Label>
            </g>
          );
        })}
        <Label x={20} y={236} anchor="start" size={12} tone="ochre" bold>Stored per position: {bytes}</Label>
      </Svg>
      <p className="mt-1 text-center text-xs text-muted">Probabilities are illustrative; vocabulary size is Llama 3&apos;s. &quot;Top-5&quot; renormalizes the five largest teacher probabilities.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. The teacher's bill.
 * ------------------------------------------------------------------------- */
const TEACHERS = [{ id: "8", label: "8B", P: 8.03e9 }, { id: "70", label: "70B", P: 70.6e9 }, { id: "405", label: "405B", P: 405e9 }];
const STUDENTS = [{ id: "1", label: "1B", P: 1.23e9 }, { id: "3", label: "3B", P: 3.21e9 }];
function TeacherBill() {
  const [tid, setTid] = useState("70");
  const [sid, setSid] = useState("1");
  const [logTok, setLogTok] = useState(12.95);
  const N = 10 ** logTok;
  const Pt = TEACHERS.find((x) => x.id === tid)!.P, Ps = STUDENTS.find((x) => x.id === sid)!.P;
  const student = 6 * Ps * N, teacher = 2 * Pt * N;
  const gpuh = (f: number) => f / (989e12 * 0.4) / 3600;
  const X0 = 150, WID = 440, mx = Math.max(student, teacher);
  const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
  const fmtF = (f: number) => { const e = Math.floor(Math.log10(f)); return `${(f / 10 ** e).toFixed(1)} × 10${String(e).split("").map((d) => SUP[+d]).join("")}`; };
  const fmtH = (h: number) => (h >= 1e6 ? `${(h / 1e6).toFixed(1)}M` : h >= 1e3 ? `${(h / 1e3).toFixed(0)}K` : h.toFixed(0));
  const bar = (y: number, label: string, f: number, tone: Tone, note: string) => (
    <g>
      <Label x={X0 - 12} y={y + 20} anchor="end" size={12} tone="ink" bold>{label}</Label>
      <rect x={X0} y={y} width={WID} height={30} rx={6} fill={palette.sunken} />
      <motion.rect x={X0} y={y} height={30} rx={6} fill={palette[tone]} fillOpacity={0.6} initial={false} animate={{ width: +Math.max(2, (f / mx) * WID).toFixed(1) }} />
      <Label x={X0 + 6} y={y + 48} anchor="start" size={11}>{note}: {fmtF(f)} FLOPs ≈ {fmtH(gpuh(f))} H100-hours</Label>
    </g>
  );
  const fullPB = (N * 128256 * 2) / 1e15;
  return (
    <div>
      <div className="space-y-3">
        <Choice label="Teacher" value={tid} onChange={setTid} options={TEACHERS.map((x) => ({ value: x.id, label: x.label }))} />
        <Choice label="Student" value={sid} onChange={setSid} options={STUDENTS.map((x) => ({ value: x.id, label: x.label }))} />
        <Slider label="Training tokens" value={logTok} min={10} max={13} step={0.05} onChange={setLogTok} format={(v) => (10 ** v >= 1e12 ? `${(10 ** v / 1e12).toFixed(1)}T` : `${(10 ** v / 1e9).toFixed(0)}B`)} />
      </div>
      <Svg w={640} h={150} label="Compute for training the student versus running the teacher over the same tokens">
        {bar(12, "Train student", student, "clay", "6 × params × tokens")}
        {bar(84, "Teacher forward", teacher, "blue", "2 × params × tokens")}
      </Svg>
      <Stats items={[
        ["Teacher ÷ student compute", `${(teacher / student).toFixed(1)}×`],
        ["Full logits on disk (BF16)", fullPB >= 1000 ? `${(fullPB / 1000).toFixed(1)} EB` : `${fullPB.toFixed(0)} PB`],
        ["Top-64 logits on disk", `${((N * 64 * 6) / 1e15).toFixed(1)} PB`],
      ]} />
      <p className="mt-2 text-center text-xs text-muted">Rules of thumb: a forward pass costs about 2 FLOPs per parameter per token, training about 6. H100-hours assume 40% of the 989 TFLOP/s dense BF16 peak (an assumption, not a measurement).</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Forward vs reverse KL: covering vs seeking.
 * ------------------------------------------------------------------------- */
const XS = Array.from({ length: 121 }, (_, i) => -6 + i * 0.1);
const norm = (a: number[]) => { const s = a.reduce((x, y) => x + y, 0); return a.map((v) => v / s); };
const gaussPdf = (x: number, m: number, s: number) => Math.exp(-((x - m) ** 2) / (2 * s * s)) / s;
const PT = norm(XS.map((x) => 0.6 * gaussPdf(x, -2, 0.7) + 0.4 * gaussPdf(x, 2.2, 0.9) + 1e-12));
const FITS = (() => {
  let bf = { m: 0, s: 1, v: Infinity }, br = { m: 0, s: 1, v: Infinity };
  for (let m = -4; m <= 4.001; m += 0.1) for (let s = 0.3; s <= 4.001; s += 0.05) {
    const q = norm(XS.map((x) => gaussPdf(x, m, s) + 1e-12));
    const f = kl(PT, q), r = kl(q, PT);
    if (f < bf.v) bf = { m, s, v: f };
    if (r < br.v) br = { m, s, v: r };
  }
  return { fwd: { m: Math.round(bf.m * 10) / 10, s: Math.round(bf.s * 100) / 100 }, rev: { m: Math.round(br.m * 10) / 10, s: Math.round(br.s * 100) / 100 } };
})();
function KlDirection() {
  const [d, setD] = useState<"fwd" | "rev">("fwd");
  const fit = FITS[d];
  const Q = norm(XS.map((x) => gaussPdf(x, fit.m, fit.s) + 1e-12));
  const X0 = 30, WID = 580, H = 150, Y0 = 190;
  const ymax = Math.max(...PT, ...norm(XS.map((x) => gaussPdf(x, FITS.rev.m, FITS.rev.s))));
  const path = (a: number[]) => a.map((v, i) => `${i ? "L" : "M"} ${(X0 + (i / 120) * WID).toFixed(1)} ${(Y0 - (v / ymax) * H).toFixed(1)}`).join(" ");
  const gap = Q.reduce((a, v, i) => a + (PT[i] < 0.01 * Math.max(...PT) ? v : 0), 0);
  return (
    <div>
      <Choice value={d} onChange={setD} options={[{ value: "fwd", label: "Forward KL(teacher ‖ student)" }, { value: "rev", label: "Reverse KL(student ‖ teacher)" }]} />
      <Svg w={640} h={230} label="A two-peaked teacher distribution and the best single-peaked student under forward or reverse KL">
        <line x1={X0} x2={X0 + WID} y1={Y0} y2={Y0} stroke={palette.line} />
        <path d={`${path(PT)} L ${X0 + WID} ${Y0} L ${X0} ${Y0} Z`} fill={palette.blue} fillOpacity={0.18} stroke={palette.blue} strokeWidth={2} />
        <motion.path initial={false} animate={{ d: path(Q) }} transition={{ duration: 0.6 }} fill="none" stroke={palette.clay} strokeWidth={2.5} />
        <Label x={X0 + 0.33 * WID} y={Y0 - H - 8} size={12} tone="blue" bold>teacher</Label>
        <Label x={X0 + WID} y={24} anchor="end" size={12} tone="clay" bold>best student: one bump</Label>
        <Label x={X0 + WID / 2} y={Y0 + 20} size={11}>possible outputs (e.g. ways to continue a sentence)</Label>
      </Svg>
      <Stats items={[
        ["Student shape", d === "fwd" ? "wide, covers both peaks" : "narrow, sits on one peak"],
        ["Student mass where teacher ≈ 0", pct(gap)],
      ]} />
      <p className="mt-2 text-center text-xs text-muted">The teacher is a mix of two bumps; the student can only make one. Each curve is the best fit found by a grid search for that objective. Illustrative.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 7. The payoff: smaller students read fewer bytes per token.
 * ------------------------------------------------------------------------- */
const FAMILY = [
  { name: "Llama 3.1 70B", P: 70.6e9, mmlu: 83.6, tone: "blue" as Tone },
  { name: "Llama 3.1 8B", P: 8.03e9, mmlu: 69.4, tone: "blue" as Tone },
  { name: "Llama 3.2 3B", P: 3.21e9, mmlu: 63.4, tone: "clay" as Tone },
  { name: "Llama 3.2 1B", P: 1.23e9, mmlu: 49.3, tone: "clay" as Tone },
];
function Payoff() {
  const [w, setW] = useState<"bf16" | "int4">("bf16");
  const bpp = w === "bf16" ? 2 : 4.25 / 8;
  const L = 130, BW1 = 230, X2 = 410, BW2 = 200;
  return (
    <div>
      <Choice label="Weights" value={w} onChange={setW} options={[{ value: "bf16", label: "BF16" }, { value: "int4", label: "4-bit (4.25 bits)" }]} />
      <Svg w={640} h={230} label="Weight bytes read per token and decode speed ceiling on one H100, next to MMLU score, for four Llama models">
        <Label x={L} y={20} anchor="start" size={12} tone="ink" bold>GB read per token → tokens/s ceiling</Label>
        <Label x={X2} y={20} anchor="start" size={12} tone="ink" bold>MMLU (5-shot, instruct)</Label>
        {FAMILY.map((m, i) => {
          const gb = (m.P * bpp) / 1e9;
          const y = 40 + i * 46;
          const fits = gb < 76;
          return (
            <g key={m.name}>
              <Label x={L - 10} y={y + 17} anchor="end" size={12} tone="ink" bold>{m.name}</Label>
              <motion.rect x={L} y={y} height={24} rx={5} fill={palette.ochre} fillOpacity={0.55} initial={false} animate={{ width: +Math.max(2, (gb / 141.2) * BW1).toFixed(1) }} />
              <Label x={L} y={y + 38} anchor="start" size={11}>{gb.toFixed(1)} GB · {fits ? `≤ ${Math.round(3.35e12 / (gb * 1e9))} tok/s` : "needs 2+ GPUs"}</Label>
              <rect x={X2} y={y} width={BW2} height={24} rx={5} fill={palette.sunken} />
              <rect x={X2} y={y} width={(m.mmlu / 100) * BW2} height={24} rx={5} fill={palette[m.tone]} fillOpacity={0.55} />
              <Label x={X2 + (m.mmlu / 100) * BW2 - 6} y={y + 17} anchor="end" size={12} tone="ink" bold>{m.mmlu}</Label>
            </g>
          );
        })}
      </Svg>
      <p className="mt-2 text-center text-xs text-muted">Red rows were trained with logits from the 8B and 70B models as targets (Meta&apos;s model card). Tokens/s ceiling = H100 bandwidth (3.35 TB/s) ÷ weight bytes, one user, KV cache ignored. MMLU from Meta&apos;s Llama 3.1 and 3.2 model cards.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Chapter
 * ------------------------------------------------------------------------- */
export default function Chapter() {
  return (
    <>
      <p>
        Quantization and pruning both start from the original model and make it cheaper: fewer bits per weight, or fewer weights. <strong>Knowledge distillation</strong>{" "}
        takes a different route. You train a brand-new, small <em>student</em> model to imitate a large <em>teacher</em>. Nothing about the student is exotic: it is an
        ordinary dense model, just smaller, so it is faster on every chip, in prefill and decode alike, with no special kernels or sparse tensor cores.
      </p>
      <p>
        The catch is quality. A small model trained the ordinary way is noticeably worse than a big one. Distillation&apos;s promise is that a small model trained to copy a big
        one ends up better than the same small model trained on its own. This chapter shows why that works, walks through one training step by hand, and then looks at how it
        is done for language models today, including what it costs and where it goes wrong.
      </p>

      <h2>What a teacher knows that a label does not</h2>
      <p>
        Ordinary training uses <strong>hard labels</strong>: this photo is a cat, the next word was &quot;mat&quot;. A label says which answer is right and nothing else. A trained
        model knows more than that. Show it a cat and its output says: very likely a cat, quite possibly a lynx, a bit like a dog or a fox, certainly not a truck. Those
        relative probabilities of the <em>wrong</em> answers encode how the model sees the world, what is similar to what. Geoffrey Hinton, Oriol Vinyals and Jeff Dean, who
        named the technique in 2015, called it <strong>dark knowledge</strong>.
      </p>
      <Analogy title="Think of it like learning from a tutor instead of an answer key">
        <p>
          An answer key tells you the answer to question 7 is B. A good tutor tells you it is B, that C was a reasonable trap, and that D was nonsense. You learn the same
          answer either way, but from the tutor you also learn how the options relate, which helps on questions you have never seen. The analogy breaks in one place: a
          tutor explains <em>why</em>; the teacher model only gives its confidence in each option, and the student has to work out the why for itself.
        </p>
      </Analogy>
      <p>
        There is a practical problem. A well-trained teacher is very confident, so the wrong answers get tiny probabilities, too small to matter in a loss. The fix is the
        <strong> temperature</strong> <Tex>{"T"}</Tex> you met in <em>From scores to the next word</em>: divide the logits by <Tex>{"T"}</Tex> before the softmax.
      </p>
      <Tex block>{"p_i = \\frac{\\exp(z_i / T)}{\\sum_j \\exp(z_j / T)}"}</Tex>
      <Figure title="Warm the teacher and see what it thinks" caption="Start at T = 1: the teacher looks almost like a hard label. Drag T up to 4 or 5 and watch lynx, dog and fox rise into view while truck stays near zero. The ranking never changes; only how much of it you can see.">
        <TempDemo />
      </Figure>
      <p>
        At <Tex>{"T = 1"}</Tex> cat takes about 85% and lynx about 12%, while truck is around 0.01%: the cat-versus-truck information is there but buried. At{" "}
        <Tex>{"T = 4"}</Tex> cat keeps about 41% and the wrong classes share the other 59%, with lynx still far ahead of truck: enough to give the student a real signal. Hinton and colleagues showed how strong that
        signal is with a striking experiment on handwritten digits: they distilled a student on a training set with <em>every example of the digit 3 removed</em>. The
        student had never seen a 3, yet, after a small correction to one bias, it classified 98.6% of the test 3s correctly, purely from how the teacher&apos;s soft outputs
        for other digits resembled a 3.
      </p>

      <h2>One training step, by hand</h2>
      <p>
        Here is the whole mechanism on four classes and real numbers. The teacher is frozen; only the student learns. Both see the same input, both produce logits, both
        logits are softened with the same temperature, and the loss measures how far apart the two distributions are using the <Term tip="Kullback–Leibler divergence: Σ p·log(p/q). Zero when the two distributions are identical, positive otherwise. It weighs each outcome by p, the teacher's belief.">KL divergence</Term>.
      </p>
      <Figure title="One step closer to the teacher" caption="Step through one update. Watch the student's red bars move toward the teacher's dashed targets: cat goes up, lynx and dog come down, and the KL shrinks.">
        <OneStep />
      </Figure>
      <p>
        The gradient in step 5 is the neat part: for a softmax, the push on each logit is just the difference between what the student said and what the teacher said
        (divided by <Tex>{"T"}</Tex>). Every class contributes, not only the correct one, which is exactly how the dark knowledge reaches the student&apos;s weights.
      </p>
      <p>
        In practice the soft loss is mixed with the ordinary hard-label loss, so the student also learns from the true answers. That ordinary loss is called <strong>cross-entropy</strong> (CE below). It looks only at the probability the student gave to the right answer, and it is small when that probability is close to 1:
      </p>
      <Tex block>{"\\mathcal{L} = \\alpha\\, T^2\\, \\mathrm{KL}\\!\\left(p^{\\text{teacher}}_T \\,\\Vert\\, p^{\\text{student}}_T\\right) + (1-\\alpha)\\, \\mathrm{CE}\\!\\left(y,\\, p^{\\text{student}}_1\\right)"}</Tex>
      <p>
        The factor <Tex>{"T^2"}</Tex> is bookkeeping: the gradients of the soft term shrink by about <Tex>{"1/T^2"}</Tex> as the temperature rises, and multiplying back keeps
        the two terms balanced whatever <Tex>{"T"}</Tex> you pick.
      </p>
      <Figure title="A right answer can still be too sure" caption="Try the Overconfident student button: the hard loss is nearly perfect, yet the soft loss is large, because the student says lynx is as unlikely as truck. Then press Copy the teacher's logits: the soft loss drops to zero. Drag individual logits to feel which one the soft loss cares about most.">
        <MatchTeacher />
      </Figure>
      <Code title="Distillation loss in PyTorch">{`import torch.nn.functional as F

def distill_loss(student_logits, teacher_logits, labels, T=2.0, alpha=0.5):
    # soft part: match the teacher's softened distribution
    soft = F.kl_div(
        F.log_softmax(student_logits / T, dim=-1),
        F.log_softmax(teacher_logits / T, dim=-1),
        log_target=True, reduction="batchmean",
    ) * (T * T)
    # hard part: ordinary cross-entropy with the true labels
    hard = F.cross_entropy(student_logits, labels)
    return alpha * soft + (1 - alpha) * hard

with torch.no_grad():                 # the teacher is frozen
    t_logits = teacher(x)
loss = distill_loss(student(x), t_logits, y)
loss.backward()                       # gradients flow into the student only`}</Code>

      <h2>Distilling a language model</h2>
      <p>
        For a language model the &quot;classes&quot; are the whole vocabulary, and there is one prediction per token position. Llama 3&apos;s vocabulary has 128,256 entries,
        so at every position of every training sequence the teacher has a full 128,256-way opinion about the next token. That is a huge amount of signal compared with
        ordinary pretraining, where each position contributes one correct token.
      </p>
      <Figure title="The teacher says more than the text" caption="Switch between the three targets. Text only gives one token per position. The full distribution also says that floor and sofa were sensible, at 256 KB per position. Top-5 keeps most of that information for 30 bytes.">
        <TokenTargets />
      </Figure>
      <p>
        That last line is a real engineering problem. Somebody has to run the teacher. Either you run it <strong>online</strong>, next to the student, on every training batch,
        or you run it once <strong>offline</strong> and save its outputs. Both are expensive, and the figure below puts numbers on it.
      </p>
      <Figure title="The teacher's time is the main cost" caption="Pick a 70B teacher and a 1B student at 9T tokens (about Llama 3.2's scale). The teacher's forward passes cost about 19× more compute than training the student itself, and saving its full output would take exabytes. Switch to an 8B teacher and watch the bill shrink.">
        <TeacherBill />
      </Figure>
      <p>
        This is why distillation is not free even though the teacher already exists. A forward pass costs about 2 FLOPs per parameter per token and a training step about 6
        (forward plus backward, the rule from <em>Training vs inference</em>), so a teacher that is 57 times bigger than the student costs about 19 times more to <em>run</em>{" "}
        than the student costs to <em>train</em>. Saving the outputs does not escape the cost, it only moves it, and the full distributions are far too big to store, so offline
        pipelines keep just the top few dozen entries per position. In practice teams pick a teacher only a few times bigger than the student, distill on part of the data,
        or keep the top-k logits.
      </p>
      <p>Three main recipes are used, differing in what the student sees:</p>
      <DataTable
        head={["Recipe", "What the student trains on", "Trade-off"]}
        rows={[
          ["Logit (token-level) distillation", "The teacher's next-token distribution at every position, full or top-k", "Richest signal; teacher and student must share a tokenizer, and the teacher must be run or its logits stored"],
          ["Sequence-level distillation", "Text generated by the teacher, used as ordinary training data", "Works across tokenizers and through an API; only one sampled token per position, so less signal per token"],
          ["On-policy distillation", "Sequences generated by the student, with the teacher's distribution at each position as target", "Trains on the mistakes the student actually makes at inference time; needs the teacher during training"],
        ]}
      />

      <h2>Which way to measure the gap</h2>
      <p>
        KL divergence is not symmetric, and for language models the direction matters. The standard loss above is the <strong>forward</strong> KL, <Tex>{"\\mathrm{KL}(p\\Vert q)"}</Tex>,
        averaged over the teacher&apos;s beliefs <Tex>{"p"}</Tex>. It punishes the student heavily for giving low probability to anything the teacher considers plausible, so a
        small student that cannot represent everything spreads itself thin to cover it all. The <strong>reverse</strong> KL, <Tex>{"\\mathrm{KL}(q\\Vert p)"}</Tex>, averages over
        the student&apos;s own beliefs: it punishes the student for putting probability where the teacher puts none, so a small student picks one good answer and commits to it.
      </p>
      <Figure title="Cover both answers or choose one" caption="The teacher has two good modes; the student can only make one bump. Switch between the objectives. Forward KL makes a wide student that covers both peaks and wastes probability on the valley in between; reverse KL makes a narrow student that sits on one peak.">
        <KlDirection />
      </Figure>
      <p>
        For text generation that valley is not harmless: it is where the incoherent continuations live, the ones no good writer would produce. MiniLLM (Gu et al., ICLR 2024)
        argued that reverse KL suits generative students for exactly this reason. GKD (Agarwal et al., ICLR 2024) combined a choice of divergence with <em>on-policy</em> training:
        the student generates its own sequences and the teacher scores every position, so the student learns to recover from its own mistakes rather than only from the
        teacher&apos;s perfect text.
      </p>

      <h2>Distillation in real models</h2>
      <p>Distillation is how most small open models are made today:</p>

      <Figure title="A huge teacher and its small students" caption="Drag to turn. The volume is the number of parameters. These are DeepSeek-R1 and some of the models trained on its answers."><TeacherAndStudents /></Figure>
      <ul>
        <li>
          <strong>DistilBERT</strong> (Sanh et al., 2019): a 6-layer student of BERT-base, 40% smaller and 60% faster, keeping 97% of its language-understanding score on the
          GLUE benchmark.
        </li>
        <li>
          <strong>Gemma 2</strong> (Google, 2024): the 2B and 9B models were trained with distillation from a larger model, on 2T and 8T tokens; the 27B was trained from
          scratch. In an ablation a 2B model trained on 500B tokens averaged 60.3 from scratch and 67.7 when distilled from a 7B teacher.
        </li>
        <li>
          <strong>Llama 3.2 1B and 3B</strong> (Meta, 2024): pruned from Llama 3.1 8B (as in <em>Pruning: removing weights</em>), then pretrained with the logits
          of Llama 3.1 8B and 70B as token-level targets to recover quality.
        </li>
        <li>
          <strong>DeepSeek-R1 distilled models</strong> (DeepSeek, 2025): Qwen and Llama models from 1.5B to 70B fine-tuned on 800K samples generated by DeepSeek-R1, an example
          of sequence-level distillation of reasoning.
        </li>
      </ul>
      <DataTable
        head={["Model (DeepSeek-R1 paper)", "How it was trained", "AIME 2024 pass@1", "MATH-500 pass@1"]}
        rows={[
          ["R1-Distill-Qwen-1.5B", "Distilled from R1", "28.9", "83.9"],
          ["R1-Distill-Qwen-7B", "Distilled from R1", "55.5", "92.8"],
          ["R1-Zero-Qwen-32B", "Large-scale RL on its own", "47.0", "91.6"],
          ["R1-Distill-Qwen-32B", "Distilled from R1", "72.6", "94.3"],
        ]}
      />
      <p>
        AIME and MATH are sets of competition maths problems, and pass@1 is the percentage solved on the first try. The last two rows make the point of this chapter in one comparison: the same 32B base model learned far more math reasoning from copying a stronger teacher&apos;s
        answers than from large-scale reinforcement learning on its own.
      </p>

      <h2>What you get at inference time</h2>
      <p>
        Now back to hardware. The student is a plain dense model, so everything from <em>Why decode is memory-bound</em> applies directly: decode time per token is roughly
        weight bytes divided by bandwidth, and prefill FLOPs are about twice the parameter count per token. A model 6.5× smaller reads 6.5× fewer bytes and does 6.5× less math.
        No kernel tricks, no accuracy-for-format trade at run time.
      </p>
      <Figure title="Smaller and faster, a little less able" caption="Compare the rows: going from 8B to the distilled 3B cuts the bytes per token by 2.5× while the score on MMLU, a multiple-choice knowledge exam, drops 6 points. Then switch to 4-bit weights: distillation and quantization stack, and the 1B model reads under 1 GB per token.">
        <Payoff />
      </Figure>
      <Picture>
        <p>
          Picture a master and an apprentice working side by side. The apprentice watches not just what the master finally does but how much the master hesitated between the
          options. The apprentice will never hold all of the master&apos;s experience, but by copying those hesitations on enough examples, they learn far more per example than
          by checking an answer key. On the job, only the apprentice is hired, and they are fast and cheap.
        </p>
      </Picture>
      <Callout title="Distillation changes the architecture; quantization changes the number format">
        They are complementary. A common pipeline is: prune a big model to a smaller shape, distill to recover quality, then quantize the result for deployment. Each step
        multiplies the savings of the others.
      </Callout>
      <Callout kind="warn" title="What this picture leaves out">
        A student is bounded by its capacity: it cannot hold everything the teacher knows, and the gap is largest on rare knowledge and on inputs unlike the distillation
        data. A much bigger teacher is not always better; Mirzadeh et al. (AAAI 2020) found students can learn worse from a teacher that is too far ahead, and proposed a
        mid-sized &quot;teacher assistant&quot; in between. The student also inherits the teacher&apos;s mistakes and biases. And check the teacher&apos;s licence: some forbid using its
        outputs to train other models.
      </Callout>

      <Quiz
        q="A teacher's softmax at T = 1 gives cat 0.999, lynx 0.0009, truck 0.0000001. Why does raising T help the student?"
        choices={[
          "It changes which class the teacher thinks is correct",
          "It makes the small probabilities big enough to produce a real gradient, so the student learns that lynx is far closer to cat than truck is",
          "It makes the teacher more accurate",
          "It speeds up training by reducing the number of classes",
        ]}
        answer={1}
        explain="Dividing logits by T keeps their order but shrinks their gaps, so the softmax spreads probability onto the runners-up. The gradient on each student logit is proportional to the difference between student and teacher probabilities; when the teacher's wrong-class probabilities are 0.0009 and 1e-7, those differences are tiny. Softened, they become large enough to teach similarity between classes."
      />
      <Quiz
        q="You distill a 1B student from a 70B teacher, running the teacher online on every training token. Roughly what dominates the compute bill?"
        choices={[
          "Training the student, because training costs 3× a forward pass",
          "The teacher's forward passes: about 2 × 70B FLOPs per token against 6 × 1.2B for the student, roughly 19× more",
          "They cost about the same",
          "Neither: the KL divergence computation over the vocabulary",
        ]}
        answer={1}
        explain="Training costs about 6 FLOPs per parameter per token, a forward pass about 2. 2 × 70.6B ≈ 141 GFLOP for the teacher against 6 × 1.23B ≈ 7.4 GFLOP for the student. That is why teams cache top-k logits, distill on a subset of tokens, or use a teacher only a few times larger than the student."
      />
      <Quiz
        q="A distilled 3B model replaces an 8B model on a single GPU, both in BF16. What happens to prefill and decode speed?"
        choices={[
          "Only decode gets faster, as with weight-only quantization",
          "Only prefill gets faster",
          "Both get faster by up to about 2.5×: the student has 2.5× fewer weights to read and 2.5× fewer FLOPs per token",
          "Neither: distillation only improves accuracy",
        ]}
        answer={2}
        explain="Unlike W4A16 quantization, which only cuts bytes, a smaller dense model cuts both bytes and FLOPs. Memory-bound decode benefits from the bytes, compute-bound prefill from the FLOPs. Attention and KV cache costs shrink too if the student has fewer layers or heads."
      />

      <Recap items={[
        <>Distillation trains a small student to imitate a large teacher&apos;s output distribution, not just the correct labels; the relative probabilities of wrong answers carry the &quot;dark knowledge&quot;.</>,
        <>Temperature softens the teacher so small probabilities become usable; the loss is T²·KL to the soft targets plus ordinary cross-entropy, and the gradient per logit is (student − teacher) / T.</>,
        <>For LLMs the target at each position is a distribution over the whole vocabulary (128K entries for Llama 3), so teams run the teacher online or keep only top-k logits; the teacher&apos;s forward passes can cost more than training the student.</>,
        <>Forward KL makes students spread to cover everything the teacher allows; reverse KL and on-policy training make them commit to good modes, which suits generation.</>,
        <>Gemma 2, Llama 3.2 and the DeepSeek-R1 distilled models were all built this way; the student is a plain dense model, faster in both prefill and decode, and it stacks with quantization.</>,
      ]} />
      <p>Next: <em>Searching for a model that fits the chip</em>, because somebody still has to choose the shape of the small model, and a computer can do that with the chip in mind.</p>
    </>
  );
}
