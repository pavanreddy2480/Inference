"use client";
import { useState } from "react";
import { Callout, Figure, Slider, Svg, Label, Tex, Box, Arrow, palette, fmt } from "@/components/kit";

function Scaling() {
  const [cores, setCores] = useState(16);
  const [serial, setSerial] = useState(5);
  const [bw, setBw] = useState(100);
  // Each core can stream ~12 GB/s on a memory-bound kernel; the socket's DRAM caps total.
  const perCore = 12;
  const amdahl = (n: number) => 1 / (serial / 100 + (1 - serial / 100) / n);
  const memCap = bw / perCore;
  const speed = (n: number) => Math.min(amdahl(n), memCap);
  const W = 600, H = 260, L = 50, R = 20, T = 15, B = 40, maxN = 64;
  const X = (n: number) => L + ((n - 1) / (maxN - 1)) * (W - L - R);
  const maxY = 64;
  const Y = (s: number) => T + (1 - s / maxY) * (H - T - B);
  const pts = (f: (n: number) => number) => Array.from({ length: maxN }, (_, i) => `${i ? "L" : "M"}${X(i + 1)},${Y(f(i + 1))}`).join(" ");
  return (
    <div>
      <Svg w={W} h={H} label="Speed-up versus core count, capped by serial fraction and memory bandwidth">
        {[0, 16, 32, 48, 64].map((v) => (
          <g key={v}><line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke={palette.line} strokeOpacity={0.3} /><Label x={L - 8} y={Y(v) + 4} anchor="end" size={11}>{v}×</Label></g>
        ))}
        {[1, 16, 32, 48, 64].map((v) => <Label key={v} x={X(v)} y={H - 20} size={11}>{v}</Label>)}
        <Label x={(L + W - R) / 2} y={H - 3} size={12} bold>Cores</Label>
        <path d={pts((n) => n)} fill="none" stroke={palette.line} strokeDasharray="4 4" />
        <path d={pts(amdahl)} fill="none" stroke={palette.blue} strokeWidth={2} />
        <path d={pts(speed)} fill="none" stroke={palette.clay} strokeWidth={3} />
        <circle cx={X(cores)} cy={Y(speed(cores))} r={7} fill={palette.clay} stroke="var(--card-strong)" strokeWidth={2} />
        <Label x={W - R} y={Y(maxY) + 14} anchor="end" size={11}>dashed: ideal · blue: Amdahl · clay: also bandwidth-capped</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Threads" value={cores} min={1} max={64} onChange={setCores} />
        <Slider label="Serial fraction" value={serial} min={0} max={30} onChange={setSerial} format={(v) => `${v}%`} />
        <Slider label="Socket DRAM bandwidth" value={bw} min={40} max={400} step={10} onChange={setBw} format={(v) => `${v} GB/s`} />
      </div>
      <p className="mt-3 text-center text-sm text-muted">
        Speed-up at {cores} threads: <span className="font-mono text-ink">{speed(cores).toFixed(1)}×</span>. Bandwidth cap: <span className="font-mono text-ink">{memCap.toFixed(1)}×</span> (≈ {fmt(bw * 1e9 / 1, "B/s")} shared by all cores).
      </p>
    </div>
  );
}

function Numa() {
  return (
    <Svg w={600} h={230} label="Two-socket NUMA system: each socket has local memory; reaching the other socket's memory crosses a slower link">
      {[0, 1].map((s) => (
        <g key={s}>
          <rect x={30 + s * 300} y={20} width={240} height={190} rx={14} fill={palette.sunken} stroke={palette.line} />
          <Label x={150 + s * 300} y={42} size={12} bold tone="ink">Socket {s}</Label>
          {[0, 1, 2, 3].map((c) => <Box key={c} x={44 + s * 300 + c * 54} y={56} w={46} h={34} label={`C${c + s * 4}`} tone={s ? "plum" : "blue"} fill size={12} />)}
          <Box x={44 + s * 300} y={110} w={212} h={30} label="Shared L3 cache" tone={s ? "plum" : "blue"} size={12} />
          <Box x={64 + s * 300} y={160} w={172} h={38} label="Local DRAM" sub="~100 ns, full bandwidth" tone="sage" fill size={12} />
          <Arrow x1={150 + s * 300} y1={140} x2={150 + s * 300} y2={160} />
        </g>
      ))}
      <Arrow x1={272} y1={110} x2={328} y2={110} tone="clay" />
      <Arrow x1={328} y1={118} x2={272} y2={118} tone="clay" />
      <Label x={300} y={102} size={11} tone="clay" bold>link</Label>
      <Label x={300} y={150} size={11} tone="clay">remote: ~1.5–2× latency</Label>
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        A server CPU has dozens of cores, so the obvious next step is to split the work across them. Whether that scales depends on
        two things: how much of the work is truly parallel, and whether memory can feed every core.
      </p>

      <h2>Splitting a matmul across threads</h2>
      <p>
        Matrix multiplication parallelizes naturally: give each thread a block of output rows or tiles. Threads share the read-only
        weights, so there is no communication until the end of a layer, where a barrier waits for the slowest thread. Frameworks
        use a thread pool pinned to cores (one thread per physical core is typical) to avoid the cost of the OS migrating them.
      </p>

      <h2>Two ceilings on scaling</h2>
      <p>
        <strong>Amdahl's law</strong>: if a fraction <Tex>{"s"}</Tex> of the work is serial, speed-up on <Tex>{"n"}</Tex> cores is at most
      </p>
      <Tex block>{"S(n) = \\frac{1}{s + (1-s)/n}"}</Tex>
      <p>
        Serial work includes sampling, tokenization, framework overhead and barriers. The second ceiling is <strong>memory bandwidth</strong>:
        all cores share the same DRAM channels. One core cannot saturate them, a handful can, and more cores then add nothing for
        memory-bound kernels such as batch-1 LLM decoding.
      </p>
      <Figure caption="Raise the thread count and watch the clay curve flatten once bandwidth (or the serial fraction) takes over. Per-core streaming rate is assumed ≈ 12 GB/s.">
        <Scaling />
      </Figure>

      <Callout>
        For LLM decoding on a CPU, throughput ≈ memory bandwidth ÷ model size in bytes. Adding cores past the point that saturates
        DRAM does nothing; quantizing the model (fewer bytes) does.
      </Callout>

      <h2>NUMA: memory has a location</h2>
      <p>
        Multi-socket servers (and some large single chips) are <strong>NUMA</strong>: non-uniform memory access. Each socket has its
        own memory controllers; touching the other socket's memory crosses an interconnect with higher latency and lower bandwidth.
      </p>
      <Figure caption="Two sockets. Memory is placed on the socket whose thread first touches it, so allocate and use it on the same side.">
        <Numa />
      </Figure>
      <ul>
        <li><strong>First-touch placement:</strong> initialize each weight shard from the thread that will use it.</li>
        <li><strong>Pin threads</strong> to cores and, for serving, run one process per socket instead of one process spanning both.</li>
        <li><strong>Hyper-threads</strong> share a core's vector units, so they rarely help compute-bound GEMM.</li>
      </ul>
      <Callout kind="warn">
        Too many threads is a common mistake: oversubscribed threads fight for caches and the scheduler, and a single slow thread stalls every barrier.
      </Callout>
      <p>Next: even one core is limited by how well it uses its caches.</p>
    </>
  );
}
