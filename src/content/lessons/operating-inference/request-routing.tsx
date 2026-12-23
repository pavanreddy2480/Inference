"use client";
import { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Stepper, Svg, Box, Arrow, Label, Slider, Code, palette, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice,
  Tex,
} from "@/components/kit";

/* Seeded random numbers, so the server render and the browser render agree. */
function lcg(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
function poisson(lam: number, r: () => number) {
  const L = Math.exp(-lam);
  let k = 0, p = 1;
  do { k++; p *= r(); } while (p > L);
  return k - 1;
}
const pct = (xs: number[], q: number) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : 0;
};
const REP_TONES: Tone[] = ["clay", "blue", "sage", "plum", "teal", "ochre"];

/* ----------------------------------------------------------------------------
 * 1. Three replicas, four requests, round robin.
 * ------------------------------------------------------------------------- */
const REQS = [
  { id: "A", work: 9, label: "A: summarise a 6,000-token PDF" },
  { id: "B", work: 1, label: "B: “hi!”" },
  { id: "C", work: 1.5, label: "C: short question" },
  { id: "D", work: 8, label: "D: rewrite a long contract" },
];
function FirstScenario() {
  const steps = [
    { title: "One model, three copies", text: "The same model (say Llama 3 8B) is loaded on three GPUs. Each copy is a replica: a complete, independent server. A router in front decides which replica gets each request." },
    { title: "A arrives → replica 1", text: "The router uses round robin: replica 1, then 2, then 3, then 1 again. Request A is heavy: a 6,000-token document to read and a long summary to write." },
    { title: "B arrives → replica 2", text: "B is a one-word greeting. It will be done in a fraction of a second." },
    { title: "C arrives → replica 3", text: "C is a short question. Also quick." },
    { title: "D arrives → replica 1 again", text: "Round robin's turn comes back to replica 1, so heavy request D lands on the replica that is still busy with heavy request A." },
    { title: "A few seconds later", text: "Replicas 2 and 3 have finished and sit idle. Replica 1 is still grinding through A, and D is sharing its GPU and slowing it down. Each replica got the same number of requests, but very different amounts of work." },
  ];
  const assign = [0, 1, 2, 0];
  return (
    <Stepper steps={steps} render={(s) => {
      const arrived = s === 0 ? 0 : Math.min(4, s);
      const later = s === 5;
      return (
        <Svg w={640} h={250} label="A router sends four requests to three replicas in round-robin order">
          <Box x={14} y={95} w={110} h={56} label="Router" sub="round robin" tone="plum" fill />
          {REQS.map((q, i) => (
            <motion.g key={q.id} initial={false} animate={{ opacity: i < arrived ? 1 : 0.18 }}>
              <Label x={16} y={20 + i * 18} anchor="start" size={11} tone={i === arrived - 1 ? "ink" : "muted"} bold={i === arrived - 1}>{q.label}</Label>
            </motion.g>
          ))}
          {[0, 1, 2].map((r) => {
            const y = 34 + r * 72;
            const mine = REQS.filter((_, i) => i < arrived && assign[i] === r);
            const remaining = later ? mine.map((q) => ({ ...q, work: q.work >= 8 ? q.work - 2.5 : 0 })) : mine;
            let x = 400;
            return (
              <g key={r}>
                <Arrow x1={126} y1={123} x2={262} y2={y + 26} active={arrived > 0 && mine.length > 0} />
                <Box x={264} y={y} w={120} h={52} label={`Replica ${r + 1}`} sub={`${mine.length} request${mine.length === 1 ? "" : "s"}`} tone="clay" />
                <rect x={400} y={y + 14} width={220} height={24} rx={6} fill={palette.sunken} />
                {remaining.map((q) => {
                  const w = (q.work / 18) * 220;
                  const x0 = x; x += w;
                  return w > 0 ? (
                    <motion.g key={q.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                      <rect x={x0} y={y + 14} width={Math.max(w - 2, 2)} height={24} rx={5} fill={palette.ochre} fillOpacity={0.55} stroke={palette.ochre} />
                      {w > 16 && <Label x={x0 + w / 2} y={y + 30} size={11} tone="ink" bold>{q.id}</Label>}
                    </motion.g>
                  ) : null;
                })}
                {later && remaining.every((q) => q.work === 0) && <Label x={510} y={y + 31} size={11} tone="sage" bold>idle</Label>}
              </g>
            );
          })}
          <Label x={510} y={26} size={11}>work still to do (ochre)</Label>
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 2. Four policies on the same stream of requests.
 * ------------------------------------------------------------------------- */
type Pol = "rr" | "random" | "lor" | "lw";
const POLS: { value: Pol; label: string }[] = [
  { value: "rr", label: "Round robin" },
  { value: "random", label: "Random" },
  { value: "lor", label: "Fewest requests" },
  { value: "lw", label: "Least work" },
];
function simulate(pol: Pol, load: number) {
  const N = 4, T = 240, mu = 6, meanCost = 0.8 * 2 + 0.2 * 20;
  const r = lcg(7), rp = lcg(99);
  const lam = (load * N * mu) / meanCost;
  const last = Array(N).fill(0);
  const fins: number[][] = Array.from({ length: N }, () => []);
  const trace: number[][] = Array.from({ length: N }, () => []);
  const waits: number[] = [];
  let rr = 0;
  for (let t = 0; t < T; t++) {
    const k = poisson(lam, r);
    for (let j = 0; j < k; j++) {
      const cost = r() < 0.8 ? 1 + 2 * r() : 10 + 20 * r();
      const back = last.map((x) => Math.max(0, x - t));
      let i = 0;
      if (pol === "rr") i = rr++ % N;
      else if (pol === "random") i = Math.floor(rp() * N);
      else if (pol === "lor") {
        const cnt = fins.map((f) => f.filter((x) => x > t).length);
        for (let q = 1; q < N; q++) if (cnt[q] < cnt[i]) i = q;
      } else for (let q = 1; q < N; q++) if (back[q] < back[i]) i = q;
      waits.push(back[i]);
      last[i] = t + back[i] + cost / mu;
      fins[i].push(last[i]);
    }
    for (let q = 0; q < N; q++) trace[q].push(Math.max(0, last[q] - t));
  }
  return { trace, p50: pct(waits, 0.5), p99: pct(waits, 0.99), mean: waits.reduce((a, b) => a + b, 0) / Math.max(1, waits.length) };
}
function PolicySim() {
  const [pol, setPol] = useState<Pol>("rr");
  const [load, setLoad] = useState(80);
  const all = useMemo(() => Object.fromEntries(POLS.map((p) => [p.value, simulate(p.value, load / 100)])) as Record<Pol, ReturnType<typeof simulate>>, [load]);
  const res = all[pol];
  const W = 640, L = 78, PW = 540, rowH = 46, ymax = 15;
  const X = (t: number) => +(L + (t / 240) * PW).toFixed(1);
  const maxP99 = Math.max(...POLS.map((p) => all[p.value].p99), 1);
  return (
    <div>
      <Choice value={pol} onChange={setPol} options={POLS} />
      <Svg w={W} h={rowH * 4 + 140} label="Backlog of each of four replicas over four minutes, and the 99th-percentile wait for each routing policy">
        {res.trace.map((tr, q) => {
          const y0 = 10 + q * rowH, base = y0 + rowH - 8;
          const pts = tr.map((v, t) => `${X(t)},${(base - (Math.min(v, ymax) / ymax) * (rowH - 12)).toFixed(1)}`);
          const d = `M ${X(0)},${base} L ${pts.join(" L ")} L ${X(239)},${base} Z`;
          return (
            <g key={q}>
              <Label x={L - 8} y={base - 10} anchor="end" size={11} tone="ink" bold>Replica {q + 1}</Label>
              <line x1={L} x2={L + PW} y1={base} y2={base} stroke={palette.line} />
              <motion.path initial={false} animate={{ d }} fill={palette.ochre} fillOpacity={0.45} stroke={palette.ochre} strokeWidth={1} />
            </g>
          );
        })}
        <Label x={L + PW} y={rowH * 4 + 18} anchor="end" size={11}>time → (4 simulated minutes; height = seconds of queued work, capped at {ymax} s)</Label>
        {POLS.map((p, i) => {
          const v = all[p.value].p99, y = rowH * 4 + 36 + i * 24;
          return (
            <g key={p.value}>
              <Label x={L + 40} y={y + 13} anchor="end" size={11} tone={p.value === pol ? "ink" : "muted"} bold={p.value === pol}>{p.label}</Label>
              <motion.rect x={L + 50} y={y} height={17} rx={4} fill={p.value === pol ? palette.clay : palette.line} fillOpacity={p.value === pol ? 0.7 : 0.6}
                initial={false} animate={{ width: Math.max(2, (v / maxP99) * 380) }} />
              <motion.text initial={false} animate={{ x: L + 58 + Math.max(2, (v / maxP99) * 380) }} y={y + 13} fontSize={11} fill={palette.ink}>{`p99 wait ${v.toFixed(1)} s`}</motion.text>
            </g>
          );
        })}
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Fleet load" value={load} min={50} max={95} step={5} onChange={setLoad} format={(v) => `${v}%`} />
      </div>
      <Stats items={[["Median wait", `${res.p50.toFixed(2)} s`], ["Mean wait", `${res.mean.toFixed(2)} s`], ["p99 wait", `${res.p99.toFixed(1)} s`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Balls into bins: random vs power of two choices vs full knowledge.
 * ------------------------------------------------------------------------- */
function PowerOfTwo() {
  const [d, setD] = useState<1 | 2 | 50>(1);
  const [seed, setSeed] = useState(3);
  const NB = 50, M = 200;
  const bins = useMemo(() => {
    const r = lcg(seed * 7919 + 1);
    const b = Array(NB).fill(0);
    for (let m = 0; m < M; m++) {
      if (d === 50) { let i = 0; for (let q = 1; q < NB; q++) if (b[q] < b[i]) i = q; b[i]++; continue; }
      let best = Math.floor(r() * NB);
      for (let k = 1; k < d; k++) { const c = Math.floor(r() * NB); if (b[c] < b[best]) best = c; }
      b[best]++;
    }
    return b;
  }, [d, seed]);
  const mx = Math.max(...bins), mn = Math.min(...bins);
  const cell = 11, L = 20, base = 196;
  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <Choice value={d} onChange={setD} options={[{ value: 1, label: "Pick 1 at random" }, { value: 2, label: "Pick 2, take the lighter" }, { value: 50, label: "Check all 50" }]} />
        <button onClick={() => setSeed(seed + 1)} className="min-h-9 cursor-pointer rounded-full bg-sunken px-4 py-1.5 font-sans text-[0.92rem] font-medium text-ink transition hover:bg-hover">New run</button>
      </div>
      <Svg w={660} h={226} label="Two hundred requests spread over fifty replicas; each column is one replica's load">
        <line x1={L} x2={L + NB * cell} y1={base - 4 * cell - 1} y2={base - 4 * cell - 1} stroke={palette.sage} strokeDasharray="4 3" />
        <Label x={L + NB * cell + 6} y={base - 4 * cell + 3} anchor="start" size={11} tone="sage" bold>fair share: 4</Label>
        {bins.map((v, i) => (
          <g key={i}>
            {Array.from({ length: v }).map((_, k) => (
              <motion.rect key={k} x={L + i * cell} y={base - (k + 1) * cell} width={cell - 2} height={cell - 2} rx={2}
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: Math.min(0.6, k * 0.04) }}
                fill={v === mx ? palette.clay : palette.blue} fillOpacity={v === mx ? 0.8 : 0.45} />
            ))}
          </g>
        ))}
        <line x1={L} x2={L + NB * cell} y1={base} y2={base} stroke={palette.line} />
        <Label x={L} y={base + 20} anchor="start" size={11}>50 replicas (one column each), 200 requests</Label>
        <Label x={L + NB * cell} y={base + 20} anchor="end" size={11} tone="clay" bold>busiest replica: {mx} requests</Label>
      </Svg>
      <Stats items={[["Busiest replica", mx], ["Emptiest replica", mn], ["Replicas the router checks", d === 50 ? "all 50" : d]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. One conversation, six turns: where is the cache?
 * ------------------------------------------------------------------------- */
const SYS = 2000, PER_TURN = 600, USER = 200, PREFILL_TPS = 20000;
function CacheAffinity() {
  const [mode, setMode] = useState<"rr" | "sticky">("rr");
  const turns = 6;
  const rrAssign = [0, 2, 3, 1, 1, 0];
  const rows = Array.from({ length: turns }, (_, k) => {
    const prompt = SYS + k * PER_TURN + USER;
    const rep = mode === "sticky" ? 0 : rrAssign[k];
    let cached = SYS;
    if (mode === "sticky") cached = k === 0 ? SYS : SYS + k * PER_TURN;
    else {
      let lastJ = -1;
      for (let j = 0; j < k; j++) if (rrAssign[j] === rep) lastJ = j;
      if (lastJ >= 0) cached = SYS + (lastJ + 1) * PER_TURN;
    }
    return { prompt, rep, cached, fresh: prompt - cached };
  });
  const maxP = rows[turns - 1].prompt;
  const L = 112, BW = 380;
  const totalFresh = rows.reduce((a, r) => a + r.fresh, 0);
  return (
    <div>
      <Choice value={mode} onChange={setMode} options={[{ value: "rr", label: "Round robin" }, { value: "sticky", label: "Prefix-aware" }]} />
      <Svg w={640} h={turns * 34 + 46} label="Six turns of one conversation; each bar is the prompt, split into cached tokens and tokens that must be recomputed">
        {rows.map((r, k) => {
          const y = 12 + k * 34;
          const wc = (r.cached / maxP) * BW, wf = (r.fresh / maxP) * BW;
          return (
            <g key={k}>
              <Label x={8} y={y + 16} anchor="start" size={11} tone="ink" bold>Turn {k + 1}</Label>
              <rect x={60} y={y + 3} width={44} height={18} rx={9} fill={palette[REP_TONES[r.rep]]} fillOpacity={0.2} stroke={palette[REP_TONES[r.rep]]} />
              <Label x={82} y={y + 16} size={11} tone="ink">R{r.rep + 1}</Label>
              <motion.rect x={L} y={y} height={24} rx={4} fill={palette.sage} fillOpacity={0.5} initial={false} animate={{ width: wc }} />
              <motion.rect y={y} height={24} rx={4} fill={palette.clay} fillOpacity={0.65} initial={false} animate={{ x: L + wc, width: Math.max(wf, 1) }} />
              <motion.text initial={false} animate={{ x: L + wc + wf + 8 }} y={y + 16} fontSize={11} fill={palette.ink}>
                {`${r.fresh.toLocaleString("en-US")} new · TTFT ≈ ${Math.round((r.fresh / PREFILL_TPS) * 1000)} ms`}
              </motion.text>
            </g>
          );
        })}
        <rect x={L} y={turns * 34 + 22} width={12} height={12} rx={3} fill={palette.sage} fillOpacity={0.5} />
        <Label x={L + 18} y={turns * 34 + 32} anchor="start" size={11}>already in this replica&apos;s prefix cache</Label>
        <rect x={L + 250} y={turns * 34 + 22} width={12} height={12} rx={3} fill={palette.clay} fillOpacity={0.65} />
        <Label x={L + 268} y={turns * 34 + 32} anchor="start" size={11}>must be prefilled again</Label>
      </Svg>
      <Stats items={[["Prompt tokens sent", rows.reduce((a, r) => a + r.prompt, 0).toLocaleString("en-US")], ["Tokens recomputed", totalFresh.toLocaleString("en-US")], ["Prefill GPU time", `${((totalFresh / PREFILL_TPS) * 1000).toFixed(0)} ms`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Cache affinity vs load balance: a sweep.
 * ------------------------------------------------------------------------- */
const GAPS = [0, 0.25, 0.5, 1, 2, 4, 8, Infinity];
function affinitySim(gap: number, load: number) {
  const N = 4, T = 600, C = 30, cap = 6, mu = 6;
  const r = lcg(11);
  const w = Array.from({ length: C }, (_, i) => 1 / Math.pow(i + 1, 1.2));
  const Wt = w.reduce((a, b) => a + b, 0);
  const lam = (load * N * mu) / 3.6;
  const last = Array(N).fill(0);
  const lru: number[][] = Array.from({ length: N }, () => []);
  const owner = Array(C).fill(-1);
  const waits: number[] = [];
  const served = Array(N).fill(0);
  let hits = 0, n = 0;
  for (let t = 0; t < T; t++) {
    const k = poisson(lam, r);
    for (let j = 0; j < k; j++) {
      let u = r() * Wt, c = 0;
      while (u > w[c] && c < C - 1) { u -= w[c]; c++; }
      const b = last.map((x) => Math.max(0, x - t));
      let m = 0;
      for (let i = 1; i < N; i++) if (b[i] < b[m]) m = i;
      let ch = m;
      const o = owner[c];
      if (o >= 0 && b[o] - b[m] <= gap) ch = o;
      const hit = lru[ch].includes(c);
      if (hit) hits++;
      n++; served[ch]++;
      lru[ch] = [c, ...lru[ch].filter((x) => x !== c)].slice(0, cap);
      owner[c] = ch;
      waits.push(b[ch]);
      last[ch] = t + b[ch] + ((hit ? 0.6 : 3.0) + 2.0) / mu;
    }
  }
  return { hit: hits / Math.max(1, n), p99: pct(waits, 0.99), served: served.map((s) => s / Math.max(1, n)) };
}
function AffinityTradeoff() {
  const [gi, setGi] = useState(3);
  const [load, setLoad] = useState(90);
  const sweep = useMemo(() => GAPS.map((g) => affinitySim(g, load / 100)), [load]);
  const cur = sweep[gi];
  const W = 640, H = 270, L = 60, R = 200, T = 16, B = 46;
  const X = (h: number) => +(L + ((h - 0.5) / 0.45) * (W - L - R)).toFixed(1);
  const ymax = Math.max(4, ...sweep.map((s) => s.p99)) * 1.1;
  const Y = (v: number) => +(T + (1 - v / ymax) * (H - T - B)).toFixed(1);
  const path = sweep.map((s, i) => `${i ? "L" : "M"} ${X(s.hit)} ${Y(s.p99)}`).join(" ");
  const gapLabel = (g: number) => (g === Infinity ? "never (pure affinity)" : g === 0 ? "always (pure balance)" : `if owner is > ${g} s behind`);
  return (
    <div>
      <Svg w={W} h={H} label="Trade-off curve between prefix-cache hit rate and 99th-percentile wait as the router's affinity threshold changes">
        {[0.5, 0.6, 0.7, 0.8, 0.9].map((h) => (
          <g key={h}><line x1={X(h)} x2={X(h)} y1={T} y2={H - B} stroke={palette.line} strokeOpacity={0.3} /><Label x={X(h)} y={H - B + 16} size={11}>{`${h * 100}%`}</Label></g>
        ))}
        {[0, ymax / 2, ymax].map((v) => (
          <g key={v}><line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke={palette.line} strokeOpacity={0.3} /><Label x={L - 8} y={Y(v) + 4} anchor="end" size={11}>{`${v.toFixed(0)} s`}</Label></g>
        ))}
        <Label x={(L + W - R) / 2} y={H - 10} size={12} bold>prefix-cache hit rate →</Label>
        <text transform={`translate(16 ${(T + H - B) / 2}) rotate(-90)`} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.muted}>p99 wait</text>
        <motion.path initial={false} animate={{ d: path }} fill="none" stroke={palette.plum} strokeWidth={2} />
        {sweep.map((s, i) => <circle key={i} cx={X(s.hit)} cy={Y(s.p99)} r={3.5} fill={palette.plum} />)}
        <motion.circle initial={false} animate={{ cx: X(cur.hit), cy: Y(cur.p99) }} r={8} fill={palette.clay} stroke="var(--card-strong)" strokeWidth={2} />
        <Label x={W - R + 24} y={T + 10} anchor="start" size={11} tone="ink" bold>Share of requests</Label>
        {cur.served.map((s, i) => (
          <g key={i}>
            <Label x={W - R + 24} y={T + 36 + i * 30} anchor="start" size={11}>R{i + 1}</Label>
            <rect x={W - R + 48} y={T + 24 + i * 30} width={120} height={16} rx={4} fill={palette.sunken} />
            <motion.rect x={W - R + 48} y={T + 24 + i * 30} height={16} rx={4} fill={palette[REP_TONES[i]]} fillOpacity={0.6} initial={false} animate={{ width: Math.min(120, s * 240) }} />
            <Label x={W - R + 174} y={T + 36 + i * 30} anchor="start" size={11} tone="ink">{`${Math.round(s * 100)}%`}</Label>
          </g>
        ))}
        <line x1={W - R + 48 + 60} x2={W - R + 48 + 60} y1={T + 20} y2={T + 144} stroke={palette.sage} strokeDasharray="3 3" />
        <Label x={W - R + 108} y={T + 160} size={11} tone="sage">fair share 25%</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Leave the cache owner" value={gi} min={0} max={GAPS.length - 1} onChange={setGi} format={(v) => (GAPS[v] === Infinity ? "never" : GAPS[v] === 0 ? "always" : `> ${GAPS[v]} s`)} />
        <Slider label="Fleet load" value={load} min={70} max={90} step={10} onChange={setLoad} format={(v) => `${v}%`} />
      </div>
      <Stats items={[["Rule", gapLabel(GAPS[gi])], ["Cache hit rate", `${Math.round(cur.hit * 100)}%`], ["p99 wait", `${cur.p99.toFixed(1)} s`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Hash mod N vs a consistent-hash ring when a replica is added.
 * ------------------------------------------------------------------------- */
function HashRing() {
  const [method, setMethod] = useState<"mod" | "ring">("mod");
  const [added, setAdded] = useState(false);
  const keys = useMemo(() => { const r = lcg(2024); return Array.from({ length: 48 }, () => r()); }, []);
  const nodes = useMemo(() => {
    const r = lcg(77);
    return Array.from({ length: 5 }, (_, i) => Array.from({ length: 3 }, () => ({ pos: r(), rep: i }))).flat();
  }, []);
  const owner = (h: number, n: number) => {
    if (method === "mod") return Math.floor(h * 1e6) % n;
    const live = nodes.filter((v) => v.rep < n).sort((a, b) => a.pos - b.pos);
    const hit = live.find((v) => v.pos >= h) ?? live[0];
    return hit.rep;
  };
  const before = keys.map((h) => owner(h, 4));
  const after = keys.map((h) => owner(h, 5));
  const now = added ? after : before;
  const moved = keys.filter((_, i) => before[i] !== after[i]).length;
  const cx = 230, cy = 140, R = 105;
  const pt = (h: number, rad: number) => [+(cx + rad * Math.sin(h * 2 * Math.PI)).toFixed(1), +(cy - rad * Math.cos(h * 2 * Math.PI)).toFixed(1)];
  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <Choice value={method} onChange={(v) => { setMethod(v); setAdded(false); }} options={[{ value: "mod", label: "hash mod N" }, { value: "ring", label: "Consistent-hash ring" }]} />
        <button onClick={() => setAdded(!added)} className="min-h-9 cursor-pointer rounded-full bg-sunken px-4 py-1.5 font-sans text-[0.92rem] font-medium text-ink transition hover:bg-hover">
          {added ? "Remove replica 5" : "+ Add replica 5"}
        </button>
      </div>
      <Svg w={640} h={280} label="Forty-eight conversation keys placed on a circle, coloured by the replica that owns them, before and after adding a fifth replica">
        <circle cx={cx} cy={cy} r={R} fill="none" stroke={palette.line} strokeWidth={1.5} />
        {method === "ring" && nodes.filter((v) => v.rep < (added ? 5 : 4)).map((v, i) => {
          const [x, y] = pt(v.pos, R);
          const [lx, ly] = pt(v.pos, R + 20);
          return (
            <g key={i}>
              <rect x={x - 6} y={y - 6} width={12} height={12} rx={2} fill={palette[REP_TONES[v.rep]]} stroke="var(--card-strong)" strokeWidth={1.5} />
              <Label x={lx} y={ly + 4} size={11} tone={REP_TONES[v.rep]} bold>{`R${v.rep + 1}`}</Label>
            </g>
          );
        })}
        {keys.map((h, i) => {
          const [x, y] = pt(h, R - 18);
          const mv = added && before[i] !== after[i];
          return (
            <motion.circle key={i} cx={x} cy={y} initial={false} animate={{ r: mv ? 7 : 5, fill: palette[REP_TONES[now[i]]] }}
              stroke={mv ? palette.ink : "none"} strokeWidth={1.5} fillOpacity={0.75} />
          );
        })}
        <Label x={cx} y={cy - 4} size={12} tone="ink" bold>{added ? "5 replicas" : "4 replicas"}</Label>
        <Label x={cx} y={cy + 14} size={11}>48 conversations</Label>
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i} opacity={i === 4 && !added ? 0.3 : 1}>
            <circle cx={420} cy={40 + i * 22} r={6} fill={palette[REP_TONES[i]]} fillOpacity={0.75} />
            <Label x={434} y={44 + i * 22} anchor="start" size={11}>{`Replica ${i + 1}: ${now.filter((o) => o === i).length} conversations`}</Label>
          </g>
        ))}
        <Label x={420} y={170} anchor="start" size={12} tone={added ? "clay" : "muted"} bold>
          {added ? `${moved} of 48 conversations moved` : "Click “Add replica 5”"}
        </Label>
        <Label x={420} y={190} anchor="start" size={11}>{added ? "(outlined dots: their cache is now" : ""}</Label>
        <Label x={420} y={206} anchor="start" size={11}>{added ? "on the wrong replica)" : ""}</Label>
      </Svg>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 7. The layers of a production routing stack.
 * ------------------------------------------------------------------------- */
function Stack() {
  const steps = [
    { title: "Front door", text: "An API gateway checks the API key, applies rate limits and quotas, and terminates TLS. It knows nothing about GPUs yet." },
    { title: "Pick the pool", text: "The request names a model (\"llama-3-70b\", or a fine-tuned LoRA adapter on top of a base model). The router maps that name to a pool of replicas that can serve it. Priority (interactive chat vs overnight batch) can be decided here too." },
    { title: "Pick the replica", text: "Inside the pool, an endpoint picker scores every replica: how much of this prompt is already in its prefix cache, how long its queue is, how full its KV cache is. The best score wins." },
    { title: "Disaggregated pools", text: "If prefill and decode run on separate GPUs (see Disaggregated prefill and decode), the router picks a prefill worker and a decode worker, and the KV cache travels between them." },
    { title: "The feedback loop", text: "Replicas publish metrics (queue length, KV usage) and cache events (which blocks they stored or evicted). The router's picture of the fleet is only as fresh as this loop." },
  ];
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={640} h={250} label="A production routing stack: clients, API gateway, inference router, and pools of replicas that report metrics back">
        <Box x={8} y={96} w={84} h={50} label="Clients" tone="blue" fill />
        <Arrow x1={94} y1={121} x2={120} y2={121} />
        <Box x={122} y={86} w={110} h={70} label="API gateway" sub="auth · rate limit" tone="teal" fill active={s === 0} />
        <Arrow x1={234} y1={121} x2={262} y2={121} />
        <Box x={264} y={70} w={120} h={102} tone="plum" fill active={s >= 1 && s <= 4} />
        <Label x={324} y={94} size={12} tone="ink" bold>Inference router</Label>
        <motion.g animate={{ opacity: s === 1 ? 1 : 0.4 }}><Label x={324} y={118} size={11}>1. which pool?</Label></motion.g>
        <motion.g animate={{ opacity: s === 2 || s === 3 ? 1 : 0.4 }}><Label x={324} y={138} size={11}>2. which replica?</Label></motion.g>
        <Label x={324} y={158} size={11} tone="muted">scores · picks</Label>
        {[
          { y: 8, label: "Pool: Llama 3 70B", active: s === 1 || s === 2, n: 3 },
          { y: 92, label: "Pool: 8B + LoRA adapters", active: s === 1, n: 3 },
        ].map((p, i) => (
          <g key={i}>
            <Arrow x1={386} y1={121} x2={428} y2={p.y + 36} active={p.active} />
            <Box x={430} y={p.y} w={200} h={72} tone="clay" active={p.active} />
            <Label x={530} y={p.y + 18} size={11} tone="ink" bold>{p.label}</Label>
            {Array.from({ length: p.n }).map((_, k) => (
              <motion.rect key={k} x={446 + k * 60} y={p.y + 30} width={48} height={30} rx={6} stroke={palette.clay}
                initial={false} animate={{ fill: s === 2 && i === 0 && k === 1 ? palette.clay : palette.card, fillOpacity: s === 2 && i === 0 && k === 1 ? 0.4 : 1, opacity: p.active ? 1 : 0.35 }} />
            ))}
          </g>
        ))}
        <Arrow x1={386} y1={150} x2={428} y2={200} active={s === 3} />
        <Box x={430} y={176} w={92} h={54} label="Prefill" sub="pool" tone="ochre" fill active={s === 3} />
        <Arrow x1={524} y1={203} x2={536} y2={203} active={s === 3} tone="ochre" />
        <Box x={538} y={176} w={92} h={54} label="Decode" sub="pool" tone="ochre" fill active={s === 3} />
        <motion.path d="M 470 8 C 420 -2, 340 10, 330 66" fill="none" stroke={palette.sage} strokeWidth={1.6} strokeDasharray="5 4" markerEnd="url(#arrow)"
          initial={false} animate={{ opacity: s === 4 ? 1 : 0.15 }} />
        <motion.g initial={false} animate={{ opacity: s === 4 ? 1 : 0 }}><Label x={340} y={30} size={11} tone="sage" bold>metrics + cache events</Label></motion.g>
        <Label x={177} y={180} size={11}>{s === 0 ? "knows users, not GPUs" : ""}</Label>
      </Svg>
    )} />
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        You have chosen an engine and measured how much traffic one copy of it can take. A real service runs
        many copies at once, because one copy cannot keep up with thousands of users. That raises a question that sounds trivial and is not:{" "}
        <strong>when a request arrives, which copy should get it?</strong>
      </p>
      <p>
        This chapter builds the answer from a tiny example up to the routers that production fleets use (the SGLang router, the Kubernetes Gateway API
        Inference Extension, llm-d). You will see why the classic web answer, <strong>round robin</strong> (take turns: copy 1, copy 2, copy 3, then copy 1 again), works badly for LLMs, why &ldquo;send it to the least busy
        replica&rdquo; is better but still not enough, and why the best routers also remember <em>where each conversation&apos;s KV cache lives</em>.
      </p>

      <h2>Replicas and the router</h2>
      <p>
        A <strong>replica</strong> is one complete, independent copy of the model, ready to serve: weights loaded, engine running, its own KV cache. A small
        model fits on one GPU, so one GPU is one replica. A 70B model in BF16 needs about 141 GB of weights, so one replica might be four GPUs working
        together, each holding a slice of every layer. Either way, from the outside each replica looks the same: an HTTP endpoint that
        accepts a prompt and streams tokens back.
      </p>
      <p>
        Running many replicas side by side is the data parallelism you met in <em>Tensor parallelism</em>: every replica holds all the weights and handles different requests.
        In front of them sits a <strong>router</strong> (also called a load balancer): a small, fast program whose only job is to choose a replica for each
        incoming request. Let&apos;s watch the simplest possible router at work.
      </p>
      <Figure title="Equal turns are not equal work" caption="Step through four requests. Notice that round robin hands out equal numbers of requests, not equal amounts of work.">
        <FirstScenario />
      </Figure>
      <p>
        Round robin is what most web load balancers do by default, and for web pages it works because requests are roughly the same size. LLM requests are
        not. Recall from <em>Latency, throughput and cost</em> that a request&apos;s cost depends on how many tokens it reads (prefill) and how many it writes
        (decode). One request can be a two-token greeting, the next a 100,000-token document with a 2,000-token answer: a difference in work of more than
        10,000×. Worse, the router cannot know the output length in advance; the model decides when to stop.
      </p>

      <h2>Measuring load instead of counting turns</h2>
      <p>
        The fix is to look at the replicas before choosing. A serving engine already knows exactly how busy it is, and it publishes that. vLLM, for example,
        exposes these on its <code>/metrics</code> endpoint:
      </p>
      <ul>
        <li><code>vllm:num_requests_running</code>: how many requests are in the current batch.</li>
        <li><code>vllm:num_requests_waiting</code>: how many are queued, not yet admitted.</li>
        <li><code>vllm:kv_cache_usage_perc</code>: how full the KV cache is (1 means 100%).</li>
      </ul>
      <p>
        With those numbers a router can choose the replica with the <strong>fewest outstanding requests</strong>, or, better, the one with the <strong>least
        work queued</strong> (for example, the fewest prompt tokens waiting, or the emptiest KV cache). The simulation below sends the same stream of requests
        through four policies. Most requests are short; one in five is long, as in real chat traffic.
      </p>
      <Figure title="A smarter pick stops the pile-ups" caption="Pick a policy and drag the fleet load. Watch the ochre backlogs: round robin and random let one replica pile up while others idle. The bars compare everyone's 99th-percentile wait on the identical request stream (illustrative units).">
        <PolicySim />
      </Figure>
      <p>
        Two things stand out. First, all four policies look fine at low load; the differences explode as the fleet gets busy, because that is when a bad
        choice leaves a request stuck behind a long one. Second, the median barely moves while the <strong>tail</strong> (the p99, the wait that 1 in 100
        users suffers) changes several-fold. Routing is mostly a tail-latency tool, which is why it matters so much for the <em>SLOs</em> you met in{" "}
        <em>Scheduling, queues and SLOs</em>.
      </p>
      <Analogy title="Supermarket checkouts">
        <p>
          Round robin is a store employee sending shoppers to tills 1, 2, 3, 1, 2, 3 without looking. Fewest requests is joining the shortest line.
          Least work is glancing into the trolleys and joining the line with the fewest items. Anyone who has queued behind a full trolley knows which works
          best. The analogy breaks in one way: an LLM replica serves its whole line <em>at once</em> through continuous batching, so a long request does not
          block a short one completely; it slows everyone on that replica a little.
        </p>
      </Analogy>

      <h3>You do not need to check everyone</h3>
      <p>
        With hundreds of replicas and several router instances, asking every replica for its load on every request gets expensive, and the answers are already
        slightly stale by the time they arrive. A beautiful result from load-balancing theory helps: <strong>the power of two choices</strong>. Pick two
        replicas at random and send the request to the less loaded one. With purely random placement the busiest of <Tex>{"n"}</Tex> replicas ends up with
        roughly <Tex>{"\\ln n / \\ln \\ln n"}</Tex> extra requests; with two choices that drops to about <Tex>{"\\ln \\ln n / \\ln 2"}</Tex>, an exponential
        improvement for almost no extra effort.
      </p>
      <Figure title="Two choices beat one" caption="Throw 200 requests at 50 replicas. Switch from one random choice to two and watch the tallest column shrink; checking all 50 is only a little better than checking two. Click “New run” to reroll.">
        <PowerOfTwo />
      </Figure>
      <p>
        There is a second, subtler reason to prefer two random choices over &ldquo;always the least loaded&rdquo;: <strong>herding</strong>. If several router
        instances all read the same slightly old metrics, they all see the same replica as emptiest and all send their next requests there at once, overloading
        it. Randomness spreads them out. SGLang&apos;s router offers <code>power_of_two</code> as a policy and uses it as its fallback.
      </p>

      <h2>The cache lives on one replica</h2>
      <p>
        Load is only half the story. Recall from <em>Prefix and radix caching</em> that a serving engine keeps the KV cache of recent prompts and reuses it
        when a new prompt starts with the same tokens. In a chat, every turn resends the whole conversation so far, so turn 6 starts with turns 1 to 5 word for
        word. On the replica that served turn 5, those tokens are already cached, and prefill only has to process the new message. On any other replica they
        must all be recomputed.
      </p>
      <p>
        Here is one conversation: a 2,000-token system prompt (which every replica has cached, because every conversation uses it), then 600 tokens per turn
        (a 200-token user message and a 400-token reply). Time to first token is estimated at 20,000 prefill tokens per second, a rough figure for an 8B model
        on one H100.
      </p>
      <Figure title="Send the chat back to its cache" caption="Toggle between round robin and prefix-aware routing. With round robin, each turn lands on a replica that has not seen this conversation recently, so most of the history is prefilled again (clay). Sticking to one replica turns almost every token sage.">
        <CacheAffinity />
      </Figure>
      <p>
        By turn 6, round robin makes the user wait for about 3,000 tokens of recomputation; prefix-aware routing processes only the 200 new ones. Multiply
        that by every conversation, every agent loop and every RAG prompt that shares a long document, and the wasted prefill becomes a large fraction of the
        fleet&apos;s GPU time. This is the idea behind <strong>cache-aware</strong> (or prefix-aware) routing.
      </p>
      <Picture>
        <p>
          Picture the fleet as a row of kitchens, each with its own fridge (the KV cache). Every conversation has left ingredients in one particular fridge.
          A good router is a host who remembers which kitchen has your ingredients, and only sends you elsewhere when that kitchen is overwhelmed.
        </p>
      </Picture>

      <h3>How the router knows what is cached</h3>
      <p>
        The SGLang router (written in Rust) keeps an <strong>approximate radix tree</strong> for each worker: a cheap copy of the prefix trees inside the
        engines, built from the prompts the router itself has sent. For a new request it finds the worker with the longest matching prefix. Newer versions
        can also listen to <em>KV-cache events</em> that workers publish when they store or evict blocks, so the router&apos;s tree tracks evictions too.
        The Gateway API Inference Extension and llm-d do something similar by hashing the prompt in fixed-size blocks and remembering which server has seen
        which block hashes.
      </p>
      <p>
        The gains are real but workload-dependent. When SGLang v0.4 introduced its cache-aware router, the team reported up to <strong>1.9× higher
        throughput</strong> and a cache hit rate of 75% instead of 20% on a benchmark of many long shared prefixes across 8 workers (and noted that other
        workloads may see less).
      </p>
      <Code title="SGLang: one command starts 8 workers plus a cache-aware router">{`pip install sglang-router
python -m sglang_router.launch_server \\
    --model-path meta-llama/Meta-Llama-3.1-8B-Instruct --dp-size 8

# or, with workers already running on other machines:
python -m sglang_router.launch_router \\
    --worker-urls http://worker1:8000 http://worker2:8000`}</Code>

      <h2>Affinity fights balance</h2>
      <p>
        Cache affinity has a dark side. Conversation popularity is skewed: a few long, busy sessions (a big customer&apos;s agent, a popular shared document)
        generate a large share of the traffic. If the router always sends a conversation to the replica that owns its cache, the owner of the hottest sessions
        overloads while its neighbours idle, exactly the round-robin problem in a new form. If the router ignores the cache, it balances load perfectly but
        recomputes prefixes over and over, and that extra prefill work itself makes queues longer.
      </p>
      <p>
        Real routers therefore use a <strong>threshold</strong>: stay with the cache owner unless it is too far behind the least-loaded replica, then give up
        the cache and move. The simulation below uses 30 conversations with skewed popularity and 4 replicas that each cache only their 6 most recent
        conversations. A cache hit cuts a request&apos;s work by about half.
      </p>
      <Figure title="Too much loyalty overloads one server" caption="Drag “Leave the cache owner” from always (pure balance) to never (pure affinity). The tail wait is worst at both ends and lowest in the middle. At 90% load, watch one replica's share climb past 25% as affinity takes over. Simulated, illustrative units.">
        <AffinityTradeoff />
      </Figure>
      <Callout>
        A good LLM router optimises two things at once: <strong>where the work is cheapest</strong> (the replica that already holds this prompt&apos;s KV cache)
        and <strong>where the queue is shortest</strong>. Either one alone loses. The best setting is a balance, and it shifts with load: the busier the fleet,
        the more a hot spot hurts.
      </Callout>
      <p>
        Production routers expose exactly this knob. SGLang&apos;s router has an affinity mode that stays with the prefix owner unless its load exceeds the
        alternative&apos;s by both an absolute gap and a ratio. The Gateway API Inference Extension&apos;s endpoint picker (used by llm-d) runs several{" "}
        <strong>scorers</strong> and adds their weighted scores. A configuration in its plugin style looks like this:
      </p>
      <Code title="endpoint-picker config (sketch, Gateway API Inference Extension plugin names)">{`apiVersion: inference.networking.x-k8s.io/v1alpha1
kind: EndpointPickerConfig
plugins:
- name: prefix-cache
  type: prefix-cache-scorer     # how much of this prompt is cached there?
- name: queue
  type: queue-scorer            # how many requests are waiting there?
- name: kv-cache
  type: kv-cache-scorer         # how full is its KV cache?
- name: picker
  type: max-score-picker        # highest weighted total wins
schedulingProfiles:
- name: default
  plugins:
  - pluginRef: prefix-cache
    weight: 50
  - pluginRef: queue
    weight: 30
  - pluginRef: kv-cache
    weight: 20
  - pluginRef: picker`}</Code>
      <p>The weights are your threshold in another form: raise the prefix weight and the router clings harder to caches; raise the queue weight and it spreads load.</p>

      <h2>Adding and removing replicas without losing the caches</h2>
      <p>
        Fleets change size all the time: autoscaling adds replicas at peak, a crashed GPU removes one. A simple way to give each conversation a home is to hash
        its ID and take the remainder: <code>replica = hash(id) mod N</code>. That works until <Tex>{"N"}</Tex> changes; then almost every conversation gets a
        new home, and every cache in the fleet becomes useless at once, right at the moment you are adding capacity because you are busy.
      </p>
      <p>
        <strong>Consistent hashing</strong> fixes this. Place each replica at a few pseudo-random points on a circle, place each conversation at the point its hash
        gives, and assign every conversation to the next replica clockwise. Adding a replica only steals the conversations in the arcs just before its points;
        everyone else stays put. On average only about <Tex>{"1/(N+1)"}</Tex> of conversations move.
      </p>
      <Figure title="A ring moves few keys when servers change" caption="Pick a method, then add a fifth replica. With hash mod N most dots change colour (their caches are stranded); on the ring only the outlined few move.">
        <HashRing />
      </Figure>
      <p>
        Prefix-aware routers that track caches directly (like SGLang&apos;s radix trees) do not need the ring, because they look up where a prompt actually is.
        Hashing is still popular as a cheap way to add stickiness, for example by hashing a session ID in an ordinary load balancer.
      </p>

      <h2>The full routing stack</h2>
      <p>
        In production, &ldquo;the router&rdquo; is several layers, each making a different decision. Requests also need different treatment: an interactive
        chat should jump ahead of a nightly batch job, a request for a fine-tuned variant must go where that LoRA adapter is loaded (remember <em>Multi-LoRA serving</em>),
        and with disaggregated serving each request needs <em>two</em> workers, one for prefill and one for decode.
      </p>
      <Figure title="The path to a GPU" caption="Step through the layers a request passes before it reaches a GPU.">
        <Stack />
      </Figure>
      <p>A few more jobs land on the router because it is the one place that sees every request:</p>
      <ul>
        <li><strong>Health checks.</strong> Stop sending to a replica that has crashed, hung, or is still loading weights (see <em>Cold starts, weight loading and autoscaling</em>).</li>
        <li><strong>Admission control.</strong> When every replica is full, rejecting or queueing at the router (with an honest &ldquo;try again&rdquo;) beats
          overloading engines until their KV caches thrash and everyone slows down.</li>
        <li><strong>Retries with care.</strong> Retrying a failed request on another replica helps; blindly retrying timeouts doubles the load exactly when
          the fleet is overloaded.</li>
        <li><strong>Fairness.</strong> Per-tenant limits stop one heavy customer from filling every queue.</li>
      </ul>
      <Callout kind="warn" title="What the simple picture leaves out">
        The simulations treat a replica as a single queue. A real engine batches continuously, so a long request slows its neighbours rather than blocking
        them, and load signals arrive with a delay of tens of milliseconds or more. Geography matters too: routing to the nearest region saves network
        latency but may land on a busier fleet. None of this changes the core lesson: measure work, not request counts, and remember where the cache is.
      </Callout>

      <Quiz
        q="A fleet of 8 replicas uses round robin. Users complain about rare but very slow responses, while average latency looks fine. What is the most likely cause?"
        choices={[
          "The GPUs are too slow",
          "Request sizes vary hugely, so some replicas get several heavy requests in a row while others idle",
          "Round robin sends too many requests to the first replica",
          "The prefix cache is too large",
        ]}
        answer={1}
        explain="Round robin balances counts, not work. When a few requests are 100× heavier than the rest, an unlucky replica builds a long backlog. The mean hides it; the p99 shows it. A load-aware policy fixes most of it."
      />
      <Quiz
        q="With pure cache affinity, one replica in a busy fleet is at 100% while three others are at 60%. What should the router do?"
        choices={[
          "Keep sending to the cache owner: cache hits are always worth it",
          "Switch to round robin",
          "Send some of the hot conversations elsewhere once the owner is far enough behind, accepting a cache miss",
          "Add more replicas until the hot one is no longer busy",
        ]}
        answer={2}
        explain="A cache hit saves prefill work, but waiting in a long queue can cost far more than recomputing a prefix. Thresholds (SGLang's affinity gap and factor, or scorer weights in an endpoint picker) let the router give up a cache when the queue penalty is bigger. Adding replicas would not help: affinity would still pin the hot conversations to one of them."
      />

      <Recap items={[
        <>A replica is a full copy of the model; a router picks a replica for each request. Many replicas side by side is data parallelism.</>,
        <>LLM requests differ in cost by 1,000× or more, so round robin (equal counts) leaves some replicas overloaded and others idle.</>,
        <>Route by measured load (queue length, KV usage, waiting prompt tokens). Sampling two replicas and taking the lighter gets most of the benefit and avoids herding.</>,
        <>Each conversation&apos;s KV cache lives on one replica. Cache-aware routing sends follow-ups there and saves most of the prefill.</>,
        <>Affinity and balance pull in opposite directions; real routers use thresholds or weighted scorers, and consistent hashing keeps caches useful when the fleet resizes.</>,
      ]} />
      <p>Next: <em>Capacity planning and cost</em>, because we have shared requests between replicas without asking how many replicas you need, and what they cost.</p>
    </>
  );
}
