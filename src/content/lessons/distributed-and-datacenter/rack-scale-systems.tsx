"use client";
import { useState, type ReactNode } from "react";
import {
  Callout, Figure, Slider, Stats, Choice, Tex, DataTable, Svg, Arrow, Label, palette, type Tone,
  Analogy, Picture, Recap, Quiz, Bars,
} from "@/components/kit";
import { TwoCircles, SpareTrays } from "@/components/figures/hardware";
import { Picture3D } from "@/components/kit/picture3d";

/* ----------------------------------------------------------------------------
 * Shared block helper: a tinted rectangle with up to three centred lines.
 * ------------------------------------------------------------------------- */
function Blk({ x, y, w, h, tone, lines, dim, size = 12.5 }: {
  x: number; y: number; w: number; h: number; tone: Tone; lines: string[]; dim?: boolean; size?: number;
}) {
  const top = y + h / 2 - ((lines.length - 1) * 14) / 2 + 4;
  return (
    <g opacity={dim ? 0.35 : 1}>
      <rect x={x} y={y} width={w} height={h} rx={8} fill={palette[tone]} fillOpacity={0.14} stroke={palette[tone]} strokeWidth={1.5} />
      {lines.map((l, i) => (
        <text key={i} x={x + w / 2} y={top + i * 14} textAnchor="middle" fontSize={i === 0 ? size : 11} fontWeight={i === 0 ? 600 : 400}
          fill={i === 0 ? palette.ink : palette.muted}>{l}</text>
      ))}
    </g>
  );
}

/* ----------------------------------------------------------------------------
 * 1. The bandwidth cliff: per-GPU bandwidth at each level (B200-class numbers).
 * ------------------------------------------------------------------------- */
function Cliff() {
  const rows: { name: string; where: string; gbs: number; tone: Tone }[] = [
    { name: "HBM", where: "on the package", gbs: 8000, tone: "blue" },
    { name: "NVLink 5", where: "inside the NVLink domain", gbs: 900, tone: "clay" },
    { name: "Network card", where: "between domains (400 Gb/s)", gbs: 50, tone: "ochre" },
  ];
  const x0 = 170, x1 = 640;
  const lx = (v: number) => x0 + ((Math.log10(v) - 1) / (Math.log10(10000) - 1)) * (x1 - x0);
  return (
    <Svg w={680} h={250} label="Per-GPU bandwidth on a log scale: HBM about 8 TB/s, NVLink about 900 GB/s each way, a 400 Gb/s network card about 50 GB/s">
      {[10, 100, 1000, 10000].map((v) => (
        <g key={v}>
          <line x1={lx(v)} y1={24} x2={lx(v)} y2={196} stroke={palette.line} strokeOpacity={0.4} />
          <Label x={lx(v)} y={214} size={11}>{v >= 1000 ? `${v / 1000} TB/s` : `${v} GB/s`}</Label>
        </g>
      ))}
      {rows.map((r, i) => {
        const y = 36 + i * 54;
        return (
          <g key={r.name}>
            <Label x={160} y={y + 14} anchor="end" size={12.5} bold tone="ink">{r.name}</Label>
            <Label x={160} y={y + 29} anchor="end" size={11}>{r.where}</Label>
            <rect x={x0} y={y} width={(lx(r.gbs) - x0).toFixed(1)} height={30} rx={6} fill={palette[r.tone]} fillOpacity={0.3} stroke={palette[r.tone]} />
            <Label x={lx(r.gbs) + (i === 0 ? -8 : 8)} y={y + 20} anchor={i === 0 ? "end" : "start"} size={12} bold tone="ink">
              {r.gbs >= 1000 ? `about ${r.gbs / 1000} TB/s` : `about ${r.gbs} GB/s`}
            </Label>
          </g>
        );
      })}
      <Label x={405} y={238} size={11}>log scale: each gridline is ×10. Bandwidth each way, per GPU.</Label>
    </Svg>
  );
}

/* ----------------------------------------------------------------------------
 * 2. All-to-all across a domain boundary.
 * ------------------------------------------------------------------------- */
function AllToAll() {
  const [n, setN] = useState(16);
  const [dom, setDom] = useState<8 | 72>(8);
  const inside = Math.min(n, dom) - 1; // peers that share my domain
  const outside = n - 1 - inside;
  const gb = 1; // each GPU sends 1 GB in total, split evenly
  const tIn = ((gb * inside) / (n - 1) / 900) * 1000;
  const tOut = ((gb * outside) / (n - 1) / 50) * 1000;
  const t = Math.max(tIn, tOut);
  // drawing: n GPUs laid out in rows of up to 24
  const perRow = 24, cell = 22;
  const rowsN = Math.ceil(n / perRow);
  const gx = (i: number) => 52 + (i % perRow) * 24;
  const gy = (i: number) => 58 + Math.floor(i / perRow) * 40;
  const domains = Math.ceil(n / dom);
  return (
    <div>
      <Choice value={dom} onChange={setDom} label="Scale-up domain" options={[{ value: 8, label: "8 GPUs (one HGX server)" }, { value: 72, label: "72 GPUs (one NVL72 rack)" }]} />
      <div className="mt-3" />
      <Slider label="GPUs in the all-to-all group" value={n} min={8} max={72} step={8} onChange={setN} />
      <Svg w={680} h={78 + rowsN * 40} label="GPUs grouped into scale-up domains; GPU 0's peers inside its domain use NVLink, peers outside use the network">
        {Array.from({ length: domains }).map((_, d) => {
          const first = d * dom, last = Math.min(n, (d + 1) * dom) - 1;
          // draw a bracket for each row segment of this domain
          const segs: [number, number][] = [];
          for (let i = first; i <= last; i++) {
            if (i === first || i % perRow === 0) segs.push([i, i]);
            segs[segs.length - 1][1] = i;
          }
          return segs.map(([a, b], k) => (
            <rect key={`${d}-${k}`} x={gx(a) - 4} y={gy(a) - 6} width={gx(b) - gx(a) + cell + 8} height={cell + 12} rx={7}
              fill="none" stroke={d === 0 ? palette.clay : palette.line} strokeWidth={1.4} strokeDasharray={d === 0 ? undefined : "4 3"} />
          ));
        })}
        {Array.from({ length: n }).map((_, i) => {
          const tone: Tone = i === 0 ? "plum" : i < Math.min(n, dom) ? "clay" : "ochre";
          return <rect key={i} x={gx(i)} y={gy(i)} width={cell - 4} height={cell} rx={3} fill={palette[tone]} fillOpacity={i === 0 ? 0.6 : 0.3} stroke={palette[tone]} />;
        })}
        <Label x={52} y={30} anchor="start" size={12} tone="ink" bold>GPU 0 (purple) sends 1 GB, split evenly among the others</Label>
        <Label x={52} y={46} anchor="start" size={11}>clay: same domain, NVLink 900 GB/s · ochre: other domains, network 50 GB/s</Label>
      </Svg>
      <Stats items={[
        ["Peers over NVLink", String(inside)],
        ["Peers over the network", String(outside)],
        ["Time on NVLink / network", `${tIn.toFixed(1)} / ${tOut.toFixed(1)} ms`],
        ["All-to-all takes about", `${t.toFixed(1)} ms`],
      ]} />
      <p className="mt-2 font-sans text-sm text-muted">Simplified: both paths run in parallel and the slower one sets the time; one 400 Gb/s card per GPU; no latency term.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Rack elevation of a GB200 NVL72.
 * ------------------------------------------------------------------------- */
function RackElevation() {
  const X = 220, W = 230, T = 22;
  const parts: { kind: "power" | "compute" | "switch"; n: number }[] = [
    { kind: "power", n: 3 }, { kind: "compute", n: 10 }, { kind: "switch", n: 9 }, { kind: "compute", n: 8 }, { kind: "power", n: 3 },
  ];
  let y = T;
  const groups: { kind: string; y0: number; y1: number; n: number }[] = [];
  const slots: ReactNode[] = [];
  parts.forEach((p, gi) => {
    const hh = p.kind === "power" ? 10 : 12.5;
    const y0 = y;
    for (let i = 0; i < p.n; i++) {
      const tone: Tone = p.kind === "power" ? "ochre" : p.kind === "switch" ? "plum" : "clay";
      slots.push(
        <g key={`${gi}-${i}`}>
          <rect x={X + 4} y={y.toFixed(1)} width={W - 8} height={hh - 2} rx={2} fill={palette[tone]} fillOpacity={0.22} stroke={palette[tone]} strokeWidth={0.9} />
          {p.kind === "compute" && [0, 1, 2, 3].map((g) => (
            <rect key={g} x={X + 40 + g * 42} y={(y + 2).toFixed(1)} width={26} height={hh - 6} rx={1.5} fill={palette.clay} fillOpacity={0.6} />
          ))}
          {p.kind === "switch" && [0, 1].map((g) => (
            <rect key={g} x={X + 70 + g * 64} y={(y + 2).toFixed(1)} width={26} height={hh - 6} rx={1.5} fill={palette.plum} fillOpacity={0.6} />
          ))}
        </g>,
      );
      y += hh;
    }
    groups.push({ kind: p.kind, y0, y1: y, n: p.n });
    y += 4;
  });
  const brace = (y0: number, y1: number, text: string[], tone: Tone) => (
    <g>
      <path d={`M${X + W + 8} ${y0 + 1} h8 V${y1 - 1} h-8`} fill="none" stroke={palette[tone]} strokeWidth={1.4} />
      {text.map((t, i) => (
        <Label key={i} x={X + W + 24} y={(y0 + y1) / 2 + 4 + (i - (text.length - 1) / 2) * 14} anchor="start" size={i === 0 ? 12 : 11} bold={i === 0} tone={i === 0 ? "ink" : "muted"}>{t}</Label>
      ))}
    </g>
  );
  return (
    <Svg w={680} h={y + 26} label="Front view of a GB200 NVL72 rack: power shelves at top and bottom, 10 compute trays, 9 NVLink switch trays, 8 compute trays">
      <rect x={X} y={T - 6} width={W} height={y - T + 8} rx={8} fill="none" stroke={palette.line} strokeWidth={2} />
      {slots}
      {brace(groups[0].y0, groups[0].y1, ["Power shelves"], "ochre")}
      {brace(groups[1].y0, groups[1].y1, ["10 compute trays", "4 GPUs + 2 CPUs each = 40 GPUs"], "clay")}
      {brace(groups[2].y0, groups[2].y1, ["9 NVLink switch trays", "2 switch chips each = 18 chips"], "plum")}
      {brace(groups[3].y0, groups[3].y1, ["8 compute trays", "= 32 GPUs"], "clay")}
      {brace(groups[4].y0, groups[4].y1, ["Power shelves"], "ochre")}
      {/* left side: liquid and spine */}
      <line x1={X - 28} y1={T} x2={X - 28} y2={y - 4} stroke={palette.blue} strokeWidth={3} strokeOpacity={0.6} />
      <line x1={X - 16} y1={T} x2={X - 16} y2={y - 4} stroke={palette.blue} strokeWidth={3} strokeOpacity={0.3} />
      <Label x={X - 40} y={groups[1].y0 + 30} anchor="end" size={12} bold tone="ink">Liquid manifold</Label>
      <Label x={X - 40} y={groups[1].y0 + 44} anchor="end" size={11}>cold in, warm out,</Label>
      <Label x={X - 40} y={groups[1].y0 + 58} anchor="end" size={11}>to every tray</Label>
      <Label x={X - 40} y={groups[3].y0 + 20} anchor="end" size={12} bold tone="ink">NVLink spine</Label>
      <Label x={X - 40} y={groups[3].y0 + 34} anchor="end" size={11}>5,000+ copper cables</Label>
      <Label x={X - 40} y={groups[3].y0 + 48} anchor="end" size={11}>at the back</Label>
      <Label x={X + W / 2} y={y + 18} size={11}>Front view, simplified. About 120 kW in one rack.</Label>
    </Svg>
  );
}

/* ----------------------------------------------------------------------------
 * 4. One compute tray: two GB200 superchips.
 * ------------------------------------------------------------------------- */
function ComputeTray() {
  const chip = (x: number, k: number) => (
    <g key={k}>
      <rect x={x} y={34} width={300} height={170} rx={12} fill="none" stroke={palette.line} strokeDasharray="5 4" />
      <Label x={x + 150} y={26} size={12} bold tone="ink">{`GB200 superchip ${k + 1}`}</Label>
      <Blk x={x + 95} y={48} w={110} h={52} tone="blue" lines={["Grace CPU", "72 Arm cores", ""]} />
      <Label x={x + 150} y={92} size={11}>LPDDR5X memory</Label>
      <Blk x={x + 14} y={134} w={120} h={56} tone="clay" lines={["B200 GPU", "186 GB HBM3e", "8 TB/s"]} />
      <Blk x={x + 166} y={134} w={120} h={56} tone="clay" lines={["B200 GPU", "186 GB HBM3e", "8 TB/s"]} />
      <line x1={x + 120} y1={100} x2={x + 74} y2={134} stroke={palette.blue} strokeWidth={2.5} />
      <line x1={x + 180} y1={100} x2={x + 226} y2={134} stroke={palette.blue} strokeWidth={2.5} />
      <Label x={x + 150} y={124} size={11} tone="blue">NVLink-C2C</Label>
      {[x + 74, x + 226].map((cx) => (
        <g key={cx}>
          <line x1={cx} y1={190} x2={cx} y2={234} stroke={palette.plum} strokeWidth={3} markerEnd="url(#arrow)" />
        </g>
      ))}
    </g>
  );
  return (
    <Svg w={680} h={290} label="One compute tray: two GB200 superchips, each a Grace CPU joined to two B200 GPUs by NVLink-C2C; every GPU sends 18 NVLink links down to the switch trays">
      {chip(26, 0)}
      {chip(354, 1)}
      <Label x={340} y={256} size={12} bold tone="plum">each GPU: 18 NVLink 5 links → the 18 switch chips (1.8 TB/s both ways)</Label>
      <Label x={340} y={276} size={11}>Plus four 400 Gb/s network cards per tray for traffic that leaves the rack.</Label>
    </Svg>
  );
}

/* ----------------------------------------------------------------------------
 * 5. NVLink switch wiring: every GPU has one link to each of the 18 switch chips.
 * ------------------------------------------------------------------------- */
function SwitchWiring() {
  const [g, setG] = useState(0);
  const sx = (i: number) => 40 + i * 35.3;
  const gpus = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  const gxp = (i: number) => (i < 6 ? 46 + i * 46 : 46 + (i + 2) * 46);
  const label = (i: number) => (i < 6 ? i + 1 : 61 + i);
  return (
    <div>
      <Svg w={680} h={260} label="Eighteen NVLink switch chips on top and a sample of the 72 GPUs below; the selected GPU has one link to every switch chip">
        {Array.from({ length: 18 }).map((_, s) => (
          <g key={s}>
            <rect x={sx(s) - 14} y={30} width={28} height={30} rx={5} fill={palette.plum} fillOpacity={0.22} stroke={palette.plum} />
            <Label x={sx(s)} y={50} size={11} tone="ink">{s + 1}</Label>
          </g>
        ))}
        <Label x={340} y={20} size={12} bold tone="ink">18 NVLink switch chips (72 ports each)</Label>
        {gpus.map((i) => (i === g ? null : Array.from({ length: 18 }).map((_, s) => (
          <line key={`${i}-${s}`} x1={gxp(i)} y1={190} x2={sx(s)} y2={60} stroke={palette.line} strokeOpacity={0.18} />
        ))))}
        {Array.from({ length: 18 }).map((_, s) => (
          <line key={`h${s}`} x1={gxp(g)} y1={190} x2={sx(s)} y2={60} stroke={palette.clay} strokeWidth={1.6} strokeOpacity={0.9} />
        ))}
        {gpus.map((i) => (
          <g key={i} onClick={() => setG(i)} style={{ cursor: "pointer" }} role="button" aria-label={`Show links of GPU ${label(i)}`}>
            <rect x={gxp(i) - 18} y={190} width={36} height={30} rx={5} fill={palette.clay} fillOpacity={i === g ? 0.5 : 0.15} stroke={palette.clay} />
            <Label x={gxp(i)} y={210} size={11} tone="ink">{label(i)}</Label>
          </g>
        ))}
        <Label x={345} y={210} size={14} bold tone="muted">…</Label>
        <Label x={340} y={244} size={11}>72 GPUs (a sample shown). Click a GPU to see its 18 links.</Label>
      </Svg>
      <p className="mt-2 font-sans text-sm text-soft">
        GPU {label(g)} has one 100 GB/s link (50 GB/s each way) to <strong>every</strong> switch chip. To reach any other GPU it sends through all
        18 chips at once, so every pair of GPUs is one switch hop apart, at the full 900 GB/s each way.
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Torus vs switch: hop counts.
 * ------------------------------------------------------------------------- */
function TorusVsSwitch() {
  const [mode, setMode] = useState<"switch" | "torus">("torus");
  const k = 4, step = 62, ox = 170, oy = 50;
  const px = (c: number) => ox + c * step, py = (r: number) => oy + r * step;
  // path from (0,0) to (2,2): wrap-free shortest is 2 right + 2 down
  const path: [number, number][] = [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]];
  return (
    <div>
      <Choice value={mode} onChange={setMode} options={[{ value: "torus", label: "TPU-style torus" }, { value: "switch", label: "NVLink-style switch" }]} />
      <Svg w={680} h={300} label="Sixteen chips wired either as a 4 by 4 torus, where each talks only to neighbours, or through a central switch">
        {mode === "torus" ? (
          <g>
            {Array.from({ length: k }).map((_, r) => (
              <g key={r}>
                <line x1={px(0)} y1={py(r)} x2={px(k - 1)} y2={py(r)} stroke={palette.line} strokeWidth={1.6} />
                <path d={`M${px(0)} ${py(r)} C${px(0) - 40} ${py(r) - 22}, ${px(0) - 40} ${py(r) - 22}, ${px(0) - 40} ${py(r)} M${px(k - 1)} ${py(r)} C${px(k - 1) + 40} ${py(r) - 22}, ${px(k - 1) + 40} ${py(r) - 22}, ${px(k - 1) + 40} ${py(r)}`}
                  fill="none" stroke={palette.line} strokeDasharray="4 3" />
                <line x1={px(r)} y1={py(0)} x2={px(r)} y2={py(k - 1)} stroke={palette.line} strokeWidth={1.6} />
                <path d={`M${px(r)} ${py(0)} C${px(r) - 22} ${py(0) - 34}, ${px(r) - 22} ${py(0) - 34}, ${px(r)} ${py(0) - 34} M${px(r)} ${py(k - 1)} C${px(r) + 22} ${py(k - 1) + 34}, ${px(r) + 22} ${py(k - 1) + 34}, ${px(r)} ${py(k - 1) + 34}`}
                  fill="none" stroke={palette.line} strokeDasharray="4 3" />
              </g>
            ))}
            {path.slice(1).map(([c, r], i) => (
              <line key={i} x1={px(path[i][0])} y1={py(path[i][1])} x2={px(c)} y2={py(r)} stroke={palette.clay} strokeWidth={4} strokeOpacity={0.8} />
            ))}
            {Array.from({ length: k * k }).map((_, i) => {
              const c = i % k, r = Math.floor(i / k);
              const end = (c === 0 && r === 0) || (c === 2 && r === 2);
              return <rect key={i} x={px(c) - 13} y={py(r) - 13} width={26} height={26} rx={5} fill={end ? palette.clay : palette.blue} fillOpacity={end ? 0.55 : 0.2} stroke={end ? palette.clay : palette.blue} />;
            })}
            <Label x={px(0)} y={py(0) + 4} size={11} bold tone="ink">A</Label>
            <Label x={px(2)} y={py(2) + 4} size={11} bold tone="ink">B</Label>
            <Label x={530} y={70} anchor="start" size={12} bold tone="ink">A → B: 4 hops</Label>
            <Label x={530} y={88} anchor="start" size={11}>through 3 other chips</Label>
            <Label x={530} y={120} anchor="start" size={11}>dashed: wrap-around</Label>
            <Label x={530} y={136} anchor="start" size={11}>links (also columns)</Label>
            <Label x={530} y={168} anchor="start" size={11}>no switch chips;</Label>
            <Label x={530} y={184} anchor="start" size={11}>each chip has 4 links</Label>
            <Label x={530} y={200} anchor="start" size={11}>here (6 in 3D)</Label>
          </g>
        ) : (
          <g>
            <rect x={300} y={128} width={80} height={44} rx={8} fill={palette.plum} fillOpacity={0.25} stroke={palette.plum} strokeWidth={1.5} />
            <Label x={340} y={155} size={12} bold tone="ink">switch</Label>
            {Array.from({ length: 16 }).map((_, i) => {
              const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
              const cx = 340 + Math.cos(a) * 200, cy = 150 + Math.sin(a) * 118;
              const end = i === 0 || i === 6;
              return (
                <g key={i}>
                  <line x1={cx.toFixed(1)} y1={cy.toFixed(1)} x2={340} y2={150} stroke={end ? palette.clay : palette.line} strokeWidth={end ? 4 : 1.4} strokeOpacity={end ? 0.8 : 0.6} />
                  <rect x={(cx - 13).toFixed(1)} y={(cy - 13).toFixed(1)} width={26} height={26} rx={5} fill={end ? palette.clay : palette.blue} fillOpacity={end ? 0.55 : 0.2} stroke={end ? palette.clay : palette.blue} />
                  {end && <Label x={cx} y={cy + 4} size={11} bold tone="ink">{i === 0 ? "A" : "B"}</Label>}
                </g>
              );
            })}
            <Label x={600} y={150} size={12} bold tone="ink">A → B: 1 switch hop</Label>
            <Label x={600} y={168} size={11}>for any pair</Label>
          </g>
        )}
      </Svg>
      <Stats items={mode === "torus" ? [
        ["Extra chips needed", "none"],
        ["Worst-case hops, 16 chips", "4"],
        ["Grows to", "thousands of chips"],
        ["Best traffic", "neighbour exchange, rings"],
      ] : [
        ["Extra chips needed", "switch chips"],
        ["Worst-case hops", "1"],
        ["Grows to", "about 72 GPUs (copper reach)"],
        ["Best traffic", "any pattern, incl. all-to-all"],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 7. TPU pod: 4×4×4 cubes stitched by optical circuit switches.
 * ------------------------------------------------------------------------- */
function OcsPod() {
  const cube = (x: number, y: number, k: number, dim?: boolean) => (
    <g key={k} opacity={dim ? 0.35 : 1}>
      <path d={`M${x} ${y + 16} l16 -16 h44 v44 l-16 16 h-44 z`} fill={palette.blue} fillOpacity={0.15} stroke={palette.blue} strokeWidth={1.3} />
      <path d={`M${x} ${y + 16} h44 l16 -16 M${x + 44} ${y + 16} v44`} fill="none" stroke={palette.blue} strokeWidth={1.1} />
      <Label x={x + 22} y={y + 44} size={11} tone="ink">64</Label>
    </g>
  );
  const xs = [40, 130, 220, 310, 400, 490, 580];
  return (
    <Svg w={680} h={282} label="A TPU pod: cubes of 64 chips whose faces connect to optical circuit switches, which can be re-pointed to build slices and skip a broken cube">
      <rect x={60} y={20} width={560} height={56} rx={10} fill={palette.teal} fillOpacity={0.12} stroke={palette.teal} strokeWidth={1.5} />
      <Label x={340} y={44} size={12.5} bold tone="ink">Optical circuit switches (tiny tilting mirrors)</Label>
      <Label x={340} y={62} size={11}>re-point light from any cube face to any other, no electronics in the path</Label>
      {xs.map((x, i) => (
        <g key={x}>
          {i !== 4 && <line x1={x + 30} y1={150} x2={x + 30} y2={78} stroke={palette.teal} strokeWidth={1.6} />}
          {i === 4 && <line x1={x + 30} y1={150} x2={x + 30} y2={78} stroke={palette.line} strokeDasharray="3 4" />}
          {cube(x, 150, i, i === 4)}
          {i === 4 && <Label x={x + 30} y={230} size={11} tone="clay" bold>broken: skipped</Label>}
        </g>
      ))}
      <Label x={340} y={252} size={11}>each cube: 4 × 4 × 4 chips wired as a torus with copper; its faces go out on optics</Label>
      <Label x={340} y={270} size={11}>TPU v4: 64 cubes → 4,096 chips. Ironwood: up to 9,216 chips in one pod.</Label>
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        The last chapter ended with a rule: keep the chatty splits on the fastest wires. But how far do the fastest wires reach? Inside a server,
        GPUs talk over NVLink at hundreds of gigabytes per second. Between servers, they talk over a network card at about 50. For years the fast zone ended at the edge of one 8-GPU box. This chapter is about what
        happens when you stretch the fast zone to a whole rack of 72 GPUs, or to a pod of thousands of TPUs, and why the biggest AI companies now buy
        computers by the rack instead of by the server.
      </p>
      <p>
        By the end you will be able to sketch a GB200 NVL72 rack from memory, explain why all 72 GPUs are one hop apart, compute how much faster a
        mixture-of-experts layer runs when its experts share a rack, and say how Google&rsquo;s TPU pods reach thousands of chips with a completely
        different shape.
      </p>

      <h2>The 8-GPU wall</h2>
      <p>
        Start with a picture of bandwidth, the number of bytes per second a GPU can push. A Blackwell B200 reads its own HBM memory at about 8 TB/s. It
        reaches another GPU over NVLink at about 900 GB/s each way. It reaches a GPU in another box over a 400 Gb/s network card at about 50 GB/s. Each
        step out is roughly ten times slower.
      </p>
      <Figure title="Each step away is ten times slower" caption="Notice the two cliffs. Each step away from the chip costs about 10× in bandwidth; the second cliff is where the NVLink domain ends.">
        <Cliff />
      </Figure>
      <p>
        The group of GPUs on one NVLink fabric is called the <strong>scale-up domain</strong>. Anything outside it is reached by <strong>scale-out</strong>,
        through the datacenter network. Remember which splits are chatty: tensor parallelism, which talks inside every layer, and expert parallelism,
        with its <strong>all-to-all</strong> where every GPU sends a slice to every other GPU. Those splits only run fast inside the scale-up domain.
      </p>
      <p>
        With 8-GPU servers, an expert-parallel group of 16 GPUs straddles two boxes. Here is a small example you can do by hand. GPU 0 must send 1 GB
        in total, split evenly among its 15 peers, so about 67 MB each. Seven peers share its server: 7 × 67 MB = 0.47 GB over NVLink at 900 GB/s takes
        about 0.5 ms. Eight peers are in the other server: 0.53 GB at 50 GB/s takes about 10.7 ms. The slow half sets the pace, so the exchange takes
        about 11 ms. Put all 16 GPUs in one fabric and the whole 1 GB goes at 900 GB/s: about 1.1 ms, ten times faster.
      </p>
      <Figure title="Leave the NVLink group and time jumps" caption="Set the domain to 8 and drag the group past 8: the ochre peers appear and the time jumps about 10×. Switch to 72 and the whole slider stays fast.">
        <AllToAll />
      </Figure>
      <Callout>
        The size of the scale-up domain decides how widely you can split a model finely. Bigger models, and especially mixture-of-experts models with
        hundreds of experts, need more than 8 GPUs to talk at NVLink speed. That is the whole reason rack-scale systems exist.
      </Callout>

      <h2>The answer: a rack of 72 GPUs</h2>
      <p>
        NVIDIA&rsquo;s answer is the <strong>GB200 NVL72</strong>: one rack, 72 Blackwell GPUs and 36 Grace CPUs, all on one NVLink fabric. Look at it from
        the front and you see a stack of flat drawers called <strong>trays</strong>, each one rack unit (1.75 inches) tall.
      </p>
      <Figure title="72 GPUs in one rack" caption="Notice the sandwich: compute trays above and below, switch trays in the middle so cables to both halves stay short. Copper cables at the back; liquid pipes to every tray.">
        <RackElevation />
      </Figure>
      <p>
        There are 18 <strong>compute trays</strong>. Each holds two <strong>GB200 superchips</strong>, and each superchip is one Grace CPU joined to two
        B200 GPUs. So a tray holds 4 GPUs and 2 CPUs, and 18 trays hold 72 GPUs and 36 CPUs. In the middle sit 9 <strong>NVLink switch trays</strong>,
        each with two NVLink switch chips: 18 switch chips in total. Power shelves at the top and bottom turn the building&rsquo;s AC into DC for a
        copper busbar running down the back of the rack.
      </p>
      <p>
        Pull out one tray and this is what you would see:
      </p>
      <Picture3D scene="rack" title="Slide out a tray and look inside" caption="Drag the slider to push the tray in and out. A simplified NVL72 rack with one compute tray pulled out. Find the 18 compute trays and the nine switch trays between them." />
      <Figure title="Inside one compute tray" caption="Notice two kinds of link. Blue NVLink-C2C ties each GPU to its CPU (shared memory); the 18 purple NVLink links per GPU go down to the switch trays.">
        <ComputeTray />
      </Figure>
      <p>
        Inside a superchip, the CPU and its two GPUs share memory over <strong>NVLink-C2C</strong> (chip-to-chip), at 900 GB/s. The GPU can read the
        CPU&rsquo;s LPDDR5X memory almost as if it were its own, a useful overflow space for KV caches or optimizer state. The real story, though, is the
        18 NVLink links that leave every GPU for the switch trays.
      </p>
      <DataTable head={["GB200 NVL72", "Per GPU", "Whole rack"]} rows={[
        ["GPUs / CPUs", "1 B200", "72 B200 + 36 Grace"],
        ["HBM3e capacity", "about 186 GB", "13.4 TB"],
        ["HBM bandwidth", "about 8 TB/s", "576 TB/s"],
        ["NVLink bandwidth (both directions)", "1.8 TB/s", "130 TB/s"],
        ["Dense BF16 tensor math", "about 2.5 PFLOP/s", "about 180 PFLOP/s (360 with 2:4 sparsity)"],
        ["Dense FP4 tensor math", "about 10 PFLOP/s", "about 720 PFLOP/s (1,440 with sparsity)"],
        ["CPU memory", "", "up to 17 TB LPDDR5X"],
        ["Power and cooling", "", "about 120 kW, liquid-cooled"],
      ]} />
      <p className="text-sm text-muted">
        Source: NVIDIA&rsquo;s GB200 NVL72 page (it lists tensor figures with sparsity; dense is half) and NVIDIA&rsquo;s Open Compute Project contribution
        (120 kW cooling capacity, 18 compute and 9 switch trays). The later GB300 NVL72 keeps the same layout with 288 GB of HBM per GPU.
      </p>

      <h2>One hop from anyone to anyone</h2>
      <p>
        How do 72 GPUs each reach the other 71 at full speed? Count the links. Every GPU has 18 NVLink 5 links, each 100 GB/s counting both directions
        (50 GB/s each way). That is where the 1.8 TB/s comes from: 18 × 100 GB/s. There are 18 switch chips, and the rule is simple: <strong>each GPU
        sends exactly one link to each switch chip</strong>.
      </p>
      <p>
        Check that it adds up. 72 GPUs × 18 links = 1,296 links. Each switch chip has 72 ports, one per GPU, and 18 chips × 72 ports = 1,296 ports.
        Every link has a home.
      </p>
      <Figure title="Any GPU to any other in one hop" caption="Click different GPUs. Every GPU fans out to all 18 switch chips, so traffic between any two GPUs spreads over 18 parallel paths, one hop each.">
        <SwitchWiring />
      </Figure>
      <p>
        Because every switch chip touches every GPU, a message from GPU 5 to GPU 60 can be cut into 18 pieces that travel through 18 different chips in
        parallel and meet at the other end. No GPU is &ldquo;far&rdquo; from any other. That is what people mean when they say the rack
        &ldquo;behaves like one giant GPU&rdquo;: for communication, the rack has no internal geography. The switch chips can also add numbers as they
        pass through (NVLink SHARP), so an all-reduce, which you met in <em>Collectives and NCCL</em>, moves less data.
      </p>
      <Analogy>
        <p>
          Picture 72 houses and 18 post offices, where every house has its own private road to every post office. To send a big parcel to any other
          house, you split it into 18 boxes, drive one to each post office, and each office drives its box straight to the destination. Every pair of
          houses is equally close, and nobody&rsquo;s parcel blocks anyone else&rsquo;s road.
        </p>
      </Analogy>

      <h2>Why it stops at one rack: copper and heat</h2>
      <p>
        Those 1,296 links are physical wires. NVIDIA runs them as more than 5,000 copper cables bundled into four cartridges at the back of the rack,
        called the <strong>NVLink spine</strong>. Why copper and not fibre optics? Each optical link needs a transceiver at both ends that turns
        electricity into light and back; those cost money, fail, and burn roughly 15 W each at 800 Gb/s. Thousands of them would add tens of kilowatts.
        Copper needs none of that, but at 200 Gb/s per lane a copper signal only travels a metre or two before it fades. So the rack is as big as it is
        because <strong>copper&rsquo;s reach sets the size of the domain</strong>, and the switch trays sit in the middle to keep every cable short.
      </p>
      <p>
        Packing 72 GPUs that close together creates the other problem: heat. About 120 kW in one rack is what forty homes might draw at peak. A typical
        air-cooled enterprise rack handles roughly 5 to 15 kW. Air cannot carry 120 kW out of a cabinet that size, so every tray has <strong>cold
        plates</strong>, metal blocks with water channels, pressed onto the chips, and a liquid manifold runs down the rack. The busbar carries up to
        1,400 amps. You will follow the heat all the way out of the building in <em>Energy, power and total cost</em>.
      </p>
      <Figure title="One rack uses the power of ten" caption="Notice the scale: one NVL72 rack draws about as much as ten air-cooled enterprise racks. Typical-rack values are rough industry ranges.">
        <Bars format={(v) => `about ${v} kW`} items={[
          { label: "Typical enterprise rack (air)", value: 10, tone: "sage", note: "roughly 5–15 kW" },
          { label: "Rack of four 8-GPU H100 servers (about 10.2 kW each)", value: 41, tone: "ochre" },
          { label: "GB200 NVL72 (liquid-cooled)", value: 120, tone: "clay" },
        ]} />
      </Figure>
      <Quiz
        q="Why are the NVLink switch trays placed in the middle of the NVL72 rack rather than at the top?"
        choices={[
          "Switch chips are the heaviest part, so they lower the centre of gravity",
          "Copper links only reach a short distance at these speeds, so the middle keeps every cable short",
          "Switch chips run hottest and the middle has the best airflow",
          "So the power shelves can feed them directly",
        ]}
        answer={1}
        explain="Every GPU in every compute tray needs 18 cables to the switch trays. Putting the switches in the middle halves the longest cable run, which matters because copper at 200 Gb/s per lane fades after a metre or two. The rack is liquid-cooled, so airflow is not the reason."
      />

      <h2>What a rack-sized domain buys you</h2>
      <p>
        For <strong>inference</strong>, think of a large mixture-of-experts model such as DeepSeek-V3: 671 billion parameters, 256 routed experts per
        layer. In FP8 its weights alone are about 671 GB, so it needs several GPUs just to hold them, and every token&rsquo;s trip to its eight chosen
        experts is an all-to-all. On 8-GPU servers you either squeeze the experts into one box, leaving little room for KV cache, or spread them across
        boxes and pay network speed on every layer. In one NVL72, you can put a few experts on each of 64 or 72 GPUs, keep the all-to-all on NVLink, and
        still have most of 13 TB of HBM free for KV cache and big batches. Large batches, as you saw in <em>Why decode is memory-bound</em>, are what turn
        memory-bound decode into efficient work.
      </p>

      <Figure title="Keep the chatty work inside" caption="The inner circle is one rack. Each blue square is another rack."><TwoCircles /></Figure>
      <p>
        For <strong>training</strong>, the rack becomes the natural home for tensor and expert parallelism, while data and pipeline parallelism, which
        talk less often, cross the network between racks. The rack is the new building block: a 100,000-GPU cluster is about 1,400 NVL72 racks joined
        by the kind of network you will meet in the next chapter.
      </p>
      <Picture>
        <p>
          Two nested circles. The inner circle is the scale-up domain: everyone one hop apart at about 900 GB/s each way, sized by how far copper
          reaches. The outer circle is the datacenter network at about 50–100 GB/s per GPU. Put the chatty work (tensor, expert) inside the inner circle
          and the patient work (data, pipeline) across the outer one. Rack-scale systems are about making the inner circle as large as possible.
        </p>
      </Picture>

      <h2>TPU pods: a different shape</h2>
      <p>
        Google reached large domains years earlier, by a different route. Remember the <strong>3D torus</strong> from <em>TPU architecture</em>: each
        chip links straight to six neighbours, and the edges wrap around. No switch chips are needed inside it, and the design scales to thousands of
        chips. The price is distance: a message to a far chip hops through several others.
      </p>
      <Figure title="A ring of neighbours or one big switch" caption="Switch between the two. The torus needs no switch chips and grows huge, but A reaches B in 4 hops; the switch makes every pair one hop apart but needs switch chips and stays rack-sized.">
        <TorusVsSwitch />
      </Figure>
      <p>
        Count hops for a 4 × 4 torus by hand. Moving 2 columns and 2 rows takes 4 hops. Thanks to the wrap-around, you never need more than half a
        ring in any direction, so the worst case on a <Tex>{"k\\times k\\times k"}</Tex> torus is <Tex>{"3\\cdot k/2"}</Tex> hops: 6 hops for a
        4 × 4 × 4 cube. Many training collectives fit this shape well: an all-reduce can run as rings along each dimension, and neighbours pass data
        to neighbours. All-to-all traffic, the kind MoE layers create, fits it less well, because most pairs are several hops apart and share links.
      </p>
      <p>
        The second trick is optical. A TPU v4 pod is built from cubes of 4 × 4 × 4 = 64 chips, wired inside with copper. The faces of each cube connect
        through the <strong>optical circuit switches</strong> (OCS) you met there: boxes of tiny mirrors that steer light from any input fibre to any
        output fibre. An OCS does not read packets; it sets up a fixed light path, a bit like an old telephone operator plugging in a cord. Re-pointing
        the mirrors lets Google carve a pod into slices of different shapes for different jobs, and route around a broken cube by plugging in a spare.
      </p>
      <Figure title="Mirrors route around a broken cube" caption="Notice the broken cube: the mirrors simply stop pointing at it, and a spare cube takes its place in the torus, without anyone touching a cable.">
        <OcsPod />
      </Figure>
      <DataTable head={["System", "Domain size", "Wiring", "Per-chip link bandwidth", "Notes"]} rows={[
        ["HGX H100 / B200", "8 GPUs", "NVSwitch (one hop)", "900 GB/s / 1.8 TB/s, both ways", "air or liquid, one server"],
        ["AMD MI300X platform", "8 GPUs", "full mesh, 7 links each", "about 64 GB/s per pair, each way", "no switch"],
        ["GB200 / GB300 NVL72", "72 GPUs", "NVLink switch trays (one hop)", "1.8 TB/s both ways", "about 120 kW, liquid"],
        ["TPU v4 pod", "4,096 chips", "3D torus + optical switches", "ICI, several links per chip", "64-chip cubes"],
        ["TPU Ironwood pod", "up to 9,216 chips", "3D torus + optical switches", "ICI 1.2 TB/s both ways", "about 42.5 EFLOP/s FP8, about 10 MW, liquid"],
      ]} />
      <p className="text-sm text-muted">
        Ironwood figures from Google&rsquo;s announcement (192 GB HBM and 7.37 TB/s per chip, 1.77 PB of HBM per 9,216-chip pod). AMD has announced a
        72-GPU rack of its own (&ldquo;Helios&rdquo;) for 2026; treat announced systems as plans until they ship.
      </p>
      <Quiz
        q="A team must run a very large MoE model whose expert layers do an all-to-all among 64 chips on every layer. All else equal, which fabric suits that traffic best?"
        choices={[
          "A 3D torus, because it scales to more chips",
          "A switched domain where every pair is one hop apart",
          "Scale-out Ethernet, because it has the most total bandwidth",
          "It makes no difference; bandwidth per chip is all that matters",
        ]}
        answer={1}
        explain="In an all-to-all every chip talks to every other chip at once. In a switched domain each pair is one hop with full bandwidth. In a torus most pairs are several hops apart, so many messages share the same links and the effective bandwidth per pair drops. Tori shine at neighbour and ring traffic; switches shine at all-to-all."
      />

      <h2>The price of a giant domain</h2>
      <p>
        A bigger fast zone is not free. Rack-scale systems trade some old comforts for speed:
      </p>

      <Figure title="Holding some back can save the job" caption="Break a tray with and without spares."><SpareTrays /></Figure>
      <ul>
        <li><strong>Blast radius.</strong> If one compute tray fails in a job that spans the whole NVLink domain, the job loses part of its fabric.
          Operators keep spare trays and often run jobs on fewer than all 72 GPUs (for example 64) so a spare can be swapped in.</li>
        <li><strong>Facility work.</strong> 120 kW racks need liquid cooling loops, reinforced floors and new power distribution. Many existing
          datacenters cannot host them without rebuilding.</li>
        <li><strong>Copper limits the size.</strong> Going past one rack with NVLink needs either optics (power and cost) or a second switching tier.
          The roadmap of every vendor is a fight between copper reach, optical power and the size of the domain.</li>
        <li><strong>Software must see the shape.</strong> Frameworks place tensor and expert groups inside the domain and data-parallel groups across
          domains. Get it wrong, and the chatty traffic falls off the cliff in the first figure.</li>
      </ul>
      <Callout kind="warn" title="“One giant GPU” is a metaphor">
        For communication the rack is flat, but memory is not shared like one GPU&rsquo;s. Each GPU still computes on its own HBM, and data moves between
        GPUs at 900 GB/s each way, about 9× slower than local HBM. Software still has to split the work and move the data explicitly.
      </Callout>

      <Recap items={[
        <>The <strong>scale-up domain</strong> is the set of chips one fast fabric joins; leaving it costs about 10× in bandwidth.</>,
        <>A <strong>GB200 NVL72</strong> is 18 compute trays (72 B200 GPUs, 36 Grace CPUs) and 9 switch trays (18 NVLink switch chips) on copper, at about 120 kW with liquid cooling.</>,
        <>Every GPU sends one link to each of the 18 switch chips (18 × 100 GB/s = 1.8 TB/s), so <strong>every pair is one hop apart</strong>; 72 × 18 = 18 × 72 = 1,296 links.</>,
        <>Chatty splits (tensor, expert all-to-all) belong inside the domain; a 16-GPU all-to-all is about 10× faster on one fabric than across two 8-GPU servers.</>,
        <><strong>TPU pods</strong> use a 3D torus (six neighbours, no switch chips) stitched by optical circuit switches, reaching 9,216 chips but with multi-hop paths.</>,
      ]} />
      <p>
        Next: <em>Network fabrics and reliability</em>, because a big training job needs hundreds of these racks, and something has to join them and cope
        when one breaks.
      </p>
    </>
  );
}
