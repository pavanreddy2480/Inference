"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Slider, Svg, Label, Tex, palette } from "@/components/kit";

function Occupancy() {
  const [threads, setThreads] = useState(256);
  const [regs, setRegs] = useState(64);
  const [smem, setSmem] = useState(32);
  // H100-like SM limits
  const maxThreads = 2048, maxRegs = 65536, maxSmemKB = 228, maxBlocks = 32;
  const warpsPerBlock = Math.ceil(threads / 32);
  const byThreads = Math.floor(maxThreads / threads);
  const byRegs = Math.floor(maxRegs / (regs * warpsPerBlock * 32));
  const bySmem = smem === 0 ? maxBlocks : Math.floor(maxSmemKB / smem);
  const blocks = Math.max(0, Math.min(byThreads, byRegs, bySmem, maxBlocks));
  const warps = Math.min(64, blocks * warpsPerBlock);
  const occ = warps / 64;
  const limits = [["Threads", byThreads], ["Registers", byRegs], ["Shared mem", bySmem]] as const;
  const minLim = Math.min(...limits.map((l) => l[1]));
  return (
    <div>
      <Svg w={600} h={170} label="64 warp slots on an SM, filled by resident blocks">
        {Array.from({ length: 64 }).map((_, i) => (
          <motion.rect key={i} x={20 + (i % 32) * 17.8} y={26 + Math.floor(i / 32) * 30} width={15} height={24} rx={3}
            animate={{ fill: i < warps ? palette.sage : palette.sunken, fillOpacity: i < warps ? 0.6 : 1 }} stroke={palette.line} strokeWidth={0.8} />
        ))}
        <Label x={20} y={14} anchor="start" size={12} bold tone="ink">64 warp slots</Label>
        <Label x={20} y={104} anchor="start" size={12}>{blocks} block{blocks === 1 ? "" : "s"} × {warpsPerBlock} warps = {warps} resident warps → occupancy {(occ * 100).toFixed(0)}%</Label>
        {limits.map(([n, v], i) => (
          <g key={n}>
            <Label x={20 + i * 190} y={130} anchor="start" size={12}>{n} allow</Label>
            <Label x={20 + i * 190} y={150} anchor="start" size={14} bold tone={v === minLim ? "clay" : "ink"}>{v} blocks{v === minLim ? " ← limit" : ""}</Label>
          </g>
        ))}
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Threads per block" value={threads} min={32} max={1024} step={32} onChange={setThreads} />
        <Slider label="Registers / thread" value={regs} min={16} max={255} onChange={setRegs} />
        <Slider label="Shared mem / block" value={smem} min={0} max={113} onChange={setSmem} format={(v) => `${v} KB`} />
      </div>
    </div>
  );
}

function Divergence() {
  const [taken, setTaken] = useState(16);
  const lanes = Array.from({ length: 32 }, (_, i) => i < taken);
  const diverged = taken > 0 && taken < 32;
  const cycles = diverged ? 2 : 1;
  return (
    <div>
      <Svg w={600} h={200} label="A warp executing an if/else: both paths run serially with inactive lanes masked off">
        <Label x={20} y={20} anchor="start" size={12} bold tone="ink">if (cond) A(); else B();</Label>
        {[{ y: 36, name: "Pass 1: run A", on: (l: boolean) => l, tone: palette.clay }, { y: 100, name: "Pass 2: run B", on: (l: boolean) => !l, tone: palette.blue }].map((p, k) => {
          const skip = !diverged && ((k === 0 && taken === 0) || (k === 1 && taken === 32));
          return (
            <g key={p.name} opacity={skip ? 0.25 : 1}>
              <Label x={20} y={p.y + 4} anchor="start" size={12}>{p.name}{skip ? " (skipped)" : ""}</Label>
              {lanes.map((l, i) => <motion.rect key={i} x={20 + i * 17.8} y={p.y + 12} width={15} height={26} rx={3} animate={{ fillOpacity: p.on(l) ? 0.7 : 0.08 }} fill={p.tone} stroke={palette.line} strokeWidth={0.8} />)}
            </g>
          );
        })}
        <Label x={20} y={172} anchor="start" size={13} tone="ink" bold>Cost: {cycles}× the instructions; lane utilization {diverged ? `${Math.round(((taken + (32 - taken)) / (32 * 2)) * 100)}%` : "100%"}</Label>
        <Label x={20} y={190} anchor="start" size={11}>Dim lanes are masked: they occupy the unit but do no useful work.</Label>
      </Svg>
      <div className="mt-3"><Slider label="Lanes taking the if" value={taken} min={0} max={32} onChange={setTaken} format={(v) => `${v} / 32`} /></div>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Two things decide whether an SM's execution units stay busy: how many warps are resident to swap between (<strong>occupancy</strong>), and
        whether the lanes of each warp actually do the same thing (<strong>divergence</strong>).
      </p>

      <h2>Occupancy</h2>
      <p>
        Occupancy is resident warps divided by the SM's maximum (64 on recent NVIDIA GPUs). Each block claims a share of three finite resources, and the scarcest one decides
        how many blocks fit:
      </p>
      <ul>
        <li><strong>Threads</strong>: at most 2048 per SM.</li>
        <li><strong>Registers</strong>: 65,536 per SM, divided among resident threads.</li>
        <li><strong>Shared memory</strong>: up to about 228 KB per SM, divided among resident blocks.</li>
      </ul>
      <Figure caption="Defaults are H100-like limits. Raise registers per thread and watch occupancy fall.">
        <Occupancy />
      </Figure>
      <Callout kind="warn" title="Occupancy is not the goal">
        Higher occupancy hides latency, but it is a means, not an end. Heavily optimized GEMM kernels run at 12–25% occupancy on purpose: they spend registers and shared memory on
        big tiles that raise data reuse, and hide latency with software pipelining instead of more warps. Use occupancy to diagnose latency-bound kernels, not as a score.
      </Callout>

      <h2>Divergence</h2>
      <p>
        All 32 lanes of a warp share one instruction stream. If a branch sends some lanes one way and some the other, the hardware runs both paths one after the other, masking
        off the lanes that did not take each path. Work is wasted in proportion to how mixed the warp is.
      </p>
      <Figure caption="Slide to 0 or 32 and the warp does not diverge: only one path executes. Anything in between pays for both.">
        <Divergence />
      </Figure>
      <p>
        Divergence only matters <em>within</em> a warp. Different warps can take different branches freely. So the fixes are about arranging data so neighbouring threads
        agree: sort or bucket by branch condition, replace short branches with arithmetic or predication (the compiler often does this), and avoid branching on <Tex>{"\\text{threadIdx}"}</Tex> modulo small numbers.
      </p>
      <Callout>
        In inference kernels, divergence appears in masking (causal attention, padded sequences), sparse or mixture-of-experts routing, and sampling. Dense GEMM has almost none.
      </Callout>
      <p>Next: how the same architecture scales down to edge devices.</p>
    </>
  );
}
