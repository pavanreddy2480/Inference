"use client";
import { useState } from "react";
import {
  Callout, Figure, Slider, Stats, Choice, Tex, DataTable, Svg, Label, Arrow, palette, type Tone,
  Analogy, Picture, Recap, Quiz, Bars,
} from "@/components/kit";
import { RackField } from "@/components/figures/solids";
import { PowerPlant } from "@/components/figures/hardware";
import { Picture3D } from "@/components/kit/picture3d";

function Blk({ x, y, w, h, tone, lines, size = 12.5 }: {
  x: number; y: number; w: number; h: number; tone: Tone; lines: string[]; size?: number;
}) {
  const top = y + h / 2 - ((lines.length - 1) * 14) / 2 + 4;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={8} fill={palette[tone]} fillOpacity={0.14} stroke={palette[tone]} strokeWidth={1.5} />
      {lines.map((l, i) => (
        <text key={i} x={x + w / 2} y={top + i * 14} textAnchor="middle" fontSize={i === 0 ? size : 11} fontWeight={i === 0 ? 600 : 400}
          fill={i === 0 ? palette.ink : palette.muted}>{l}</text>
      ))}
    </g>
  );
}

const money = (v: number) => (v >= 100 ? `$${v.toFixed(0)}` : v >= 1 ? `$${v.toFixed(2)}` : `$${v.toFixed(3)}`);

/* ----------------------------------------------------------------------------
 * 1. Watts to joules per token to dollars.
 * ------------------------------------------------------------------------- */
function JoulesPerToken() {
  const [watts, setWatts] = useState(1275); // per GPU, incl. its share of the server
  const [tps, setTps] = useState(2000); // tokens per second per GPU
  const [pue, setPue] = useState(1.3);
  const [price, setPrice] = useState(0.08);
  const jIt = watts / tps;
  const jWall = jIt * pue;
  const kwhPerM = (jWall * 1e6) / 3.6e6;
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Power per GPU (with its share of the server)" value={watts} min={300} max={2000} step={25} onChange={setWatts} format={(v) => `${v} W`} />
        <Slider label="Tokens per second per GPU" value={tps} min={50} max={10000} step={50} onChange={setTps} format={(v) => v.toLocaleString("en-US")} />
        <Slider label="PUE (facility overhead)" value={pue} min={1.05} max={2} step={0.05} onChange={setPue} format={(v) => v.toFixed(2)} />
        <Slider label="Electricity price" value={price} min={0.03} max={0.3} step={0.01} onChange={setPrice} format={(v) => `$${v.toFixed(2)}/kWh`} />
      </div>
      <Stats items={[
        ["Energy per token at the GPU", `${jIt.toFixed(2)} J`],
        ["At the wall (× PUE)", `${jWall.toFixed(2)} J`],
        ["Per million tokens", `${kwhPerM.toFixed(2)} kWh`],
        ["Electricity per million tokens", money(kwhPerM * price)],
      ]} />
      <p className="mt-2 font-sans text-sm text-muted">Throughput is yours to set: it depends on the model, batch size and precision. Defaults are illustrative.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Where a decode token's joules go: weight reads (shared by the batch) vs math.
 * Illustrative: Llama-3-8B-sized model, FP16 weights (16 GB), HBM about 4 pJ/bit,
 * about 0.7 pJ per FLOP for the whole GPU at peak (700 W / 989 TFLOP/s).
 * ------------------------------------------------------------------------- */
function DecodeEnergy() {
  const [b, setB] = useState(1);
  const weightJ = 16e9 * 8 * 4e-12; // per decode step
  const memJ = weightJ / b;
  const mathJ = 2 * 8e9 * 0.7e-12;
  const total = memJ + mathJ;
  const maxJ = weightJ + mathJ;
  const X0 = 150, W = 480;
  const sc = (j: number) => (Math.log10(j * 1000 + 1) / Math.log10(maxJ * 1000 + 1)) * W;
  const wTot = sc(total);
  const wMem = (memJ / total) * wTot;
  return (
    <div>
      <Slider label="Decode batch (sequences sharing one weight read)" value={Math.round(Math.log2(b))} min={0} max={9} onChange={(v) => setB(2 ** v)} format={() => String(b)} />
      <Svg w={680} h={150} label="Energy per generated token, split into reading the weights from HBM and doing the arithmetic">
        <Label x={140} y={58} anchor="end" size={12.5} bold tone="ink">One token</Label>
        <Label x={140} y={74} anchor="end" size={11}>{`batch ${b}`}</Label>
        <rect x={X0} y={44} width={W} height={36} rx={6} fill={palette.sunken} />
        <rect x={X0} y={44} width={wMem.toFixed(1)} height={36} rx={6} fill={palette.ochre} fillOpacity={0.5} stroke={palette.ochre} />
        <rect x={(X0 + wMem).toFixed(1)} y={44} width={Math.max(2, wTot - wMem).toFixed(1)} height={36} rx={4} fill={palette.clay} fillOpacity={0.6} stroke={palette.clay} />
        <rect x={150} y={106} width={14} height={14} rx={3} fill={palette.ochre} fillOpacity={0.5} stroke={palette.ochre} />
        <Label x={170} y={118} anchor="start" size={11}>{`reading weights: ${(memJ * 1000).toFixed(memJ < 0.01 ? 1 : 0)} mJ`}</Label>
        <rect x={400} y={106} width={14} height={14} rx={3} fill={palette.clay} fillOpacity={0.6} stroke={palette.clay} />
        <Label x={420} y={118} anchor="start" size={11}>{`arithmetic: ${(mathJ * 1000).toFixed(0)} mJ`}</Label>
        <Label x={X0} y={30} anchor="start" size={11}>bar length on a log scale</Label>
      </Svg>
      <Stats items={[
        ["Energy per token", `${(total * 1000).toFixed(total < 0.1 ? 1 : 0)} mJ`],
        ["Share spent moving weights", `${((memJ / total) * 100).toFixed(0)}%`],
        ["Tokens per watt-hour", (3600 / total).toLocaleString("en-US", { maximumFractionDigits: 0 })],
      ]} />
      <p className="mt-2 font-sans text-sm text-muted">Illustrative: an 8B model in FP16 (16 GB of weights), about 4 pJ per HBM bit, about 0.7 pJ per FLOP; KV-cache reads and idle power ignored.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. From chip to wall: the power chain.
 * ------------------------------------------------------------------------- */
function PowerChain() {
  const [pue, setPue] = useState<1.1 | 1.5>(1.5);
  const gpu = 700, server = 1275, wall = server * pue;
  const sc = (w: number) => (w / 1950) * 560;
  const rows: { name: string; sub: string; w: number; tone: Tone }[] = [
    { name: "GPU chip", sub: "H100 SXM, at its limit", w: gpu, tone: "clay" },
    { name: "+ rest of the server", sub: "CPUs, memory, NICs, fans, power supplies", w: server, tone: "ochre" },
    { name: "+ facility", sub: "cooling, power conversion, lights", w: wall, tone: "blue" },
  ];
  return (
    <div>
      <Choice value={pue} onChange={setPue} label="Facility" options={[{ value: 1.5, label: "Typical (PUE about 1.5)" }, { value: 1.1, label: "Best hyperscale (PUE about 1.1)" }]} />
      <Svg w={680} h={230} label="Power for one H100: 700 W at the chip, about 1,275 W with its share of the server, and more at the wall depending on PUE">
        {rows.map((r, i) => {
          const y = 22 + i * 64;
          return (
            <g key={r.name}>
              <rect x={60} y={y} width={sc(r.w).toFixed(1)} height={34} rx={6} fill={palette[r.tone]} fillOpacity={0.3} stroke={palette[r.tone]} />
              {i > 0 && <rect x={60} y={y} width={sc(rows[i - 1].w).toFixed(1)} height={34} rx={6} fill={palette[rows[i - 1].tone]} fillOpacity={0.25} />}
              <Label x={68} y={y + 22} anchor="start" size={12.5} bold tone="ink">{r.name}</Label>
              <Label x={60 + sc(r.w) + 8} y={y + 22} anchor="start" size={12.5} bold tone="ink">{`${Math.round(r.w).toLocaleString("en-US")} W`}</Label>
              <Label x={60} y={y + 50} anchor="start" size={11}>{r.sub}</Label>
            </g>
          );
        })}
        <Label x={340} y={220} size={11}>{`Only ${((gpu / wall) * 100).toFixed(0)}% of the electricity entering the building reaches the GPU chip.`}</Label>
      </Svg>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Liquid cooling loop.
 * ------------------------------------------------------------------------- */
function CoolingLoop() {
  return (
    <Svg w={680} h={270} label="Heat path in a liquid-cooled datacenter: chip to cold plate, rack manifold, coolant distribution unit, facility water loop, and cooling tower or dry cooler outdoors">
      <Blk x={14} y={90} w={110} h={64} tone="clay" lines={["Chip", "about 1 kW of heat"]} />
      <Blk x={150} y={90} w={110} h={64} tone="clay" lines={["Cold plate", "water channels", "on the chip"]} />
      <Blk x={286} y={90} w={110} h={64} tone="ochre" lines={["Rack manifold", "warm coolant out"]} />
      <Blk x={422} y={90} w={110} h={64} tone="plum" lines={["CDU", "heat exchanger,", "pumps"]} />
      <Blk x={558} y={90} w={110} h={64} tone="blue" lines={["Outdoors", "cooling tower or", "dry cooler"]} />
      {[124, 260, 396, 532].map((x) => (
        <Arrow key={x} x1={x + 2} y1={112} x2={x + 24} y2={112} tone="clay" />
      ))}
      {[150, 286, 422, 558].map((x) => (
        <Arrow key={x} x1={x - 2} y1={136} x2={x - 24} y2={136} tone="blue" />
      ))}
      <rect x={140} y={40} width={268} height={130} rx={14} fill="none" stroke={palette.line} strokeDasharray="5 4" />
      <Label x={274} y={32} size={11}>technology loop (inside the rack)</Label>
      <rect x={412} y={40} width={266} height={130} rx={14} fill="none" stroke={palette.line} strokeDasharray="5 4" />
      <Label x={545} y={32} size={11}>facility water loop</Label>
      <Label x={340} y={196} size={11.5} bold tone="clay">warm flows right, carrying heat out →</Label>
      <Label x={340} y={214} size={11.5} bold tone="blue">← cool flows back</Label>
      <Label x={340} y={246} size={11}>Water holds about 3,500 times more heat per litre than air, which is why it can cool a 120 kW rack.</Label>
    </Svg>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Total cost of ownership calculator for one 8-GPU server.
 * ------------------------------------------------------------------------- */
function Tco() {
  const [price, setPrice] = useState(300); // $k per 8-GPU server
  const [life, setLife] = useState(4);
  const [kw, setKw] = useState(8); // average draw
  const [pue, setPue] = useState(1.3);
  const [elec, setElec] = useState(0.08);
  const [util, setUtil] = useState(70);
  const [tps, setTps] = useState(1000);
  const serverY = (price * 1000) / life;
  const networkY = (price * 1000 * 0.15) / life;
  const facilityY = (10.2 * 1000 * 10) / 15; // $10 per watt of IT capacity over 15 years
  const opsY = price * 1000 * 0.05;
  const energyY = kw * pue * 8760 * elec;
  const total = serverY + networkY + facilityY + opsY + energyY;
  const gpuHour = total / (8 * 8760);
  const usefulHour = gpuHour / (util / 100);
  const perM = usefulHour / ((tps * 3600) / 1e6);
  const parts: { name: string; v: number; tone: Tone }[] = [
    { name: "GPU servers", v: serverY, tone: "clay" },
    { name: "Network", v: networkY, tone: "ochre" },
    { name: "Building", v: facilityY, tone: "plum" },
    { name: "Ops, repairs", v: opsY, tone: "teal" },
    { name: "Electricity", v: energyY, tone: "blue" },
  ];
  let acc = 0;
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Price of an 8-GPU server" value={price} min={100} max={600} step={10} onChange={setPrice} format={(v) => `$${v}k`} />
        <Slider label="Years of use" value={life} min={2} max={7} onChange={setLife} format={(v) => `${v} years`} />
        <Slider label="Average power draw" value={kw} min={3} max={15} step={0.5} onChange={setKw} format={(v) => `${v} kW`} />
        <Slider label="PUE" value={pue} min={1.05} max={2} step={0.05} onChange={setPue} format={(v) => v.toFixed(2)} />
        <Slider label="Electricity price" value={elec} min={0.03} max={0.3} step={0.01} onChange={setElec} format={(v) => `$${v.toFixed(2)}/kWh`} />
        <Slider label="Utilization (busy time)" value={util} min={10} max={100} step={5} onChange={setUtil} format={(v) => `${v}%`} />
        <Slider label="Tokens per second per GPU" value={tps} min={100} max={10000} step={100} onChange={setTps} format={(v) => v.toLocaleString("en-US")} />
      </div>
      <Svg w={680} h={110} label="Stacked bar of yearly cost for one 8-GPU server: servers, network, building, operations, electricity">
        {parts.map((p) => {
          const x = 20 + (acc / total) * 640;
          const w = (p.v / total) * 640;
          acc += p.v;
          return (
            <g key={p.name}>
              <rect x={x.toFixed(1)} y={14} width={Math.max(1, w - 2).toFixed(1)} height={36} rx={4} fill={palette[p.tone]} fillOpacity={0.45} stroke={palette[p.tone]} />
              {w > 60 && <Label x={x + w / 2} y={37} size={11} tone="ink" bold>{`${((p.v / total) * 100).toFixed(0)}%`}</Label>}
            </g>
          );
        })}
        {parts.map((p, i) => (
          <g key={`l${p.name}`}>
            <rect x={20 + i * 132} y={72} width={12} height={12} rx={3} fill={palette[p.tone]} fillOpacity={0.45} stroke={palette[p.tone]} />
            <Label x={37 + i * 132} y={82} anchor="start" size={11}>{`${p.name} $${(p.v / 1000).toFixed(1)}k`}</Label>
          </g>
        ))}
      </Svg>
      <Stats items={[
        ["Cost per year, one server", `$${(total / 1000).toFixed(0)}k`],
        ["Per GPU-hour (always on)", money(gpuHour)],
        ["Per busy GPU-hour", money(usefulHour)],
        ["Per million tokens", money(perM)],
      ]} />
      <p className="mt-2 font-sans text-sm text-muted">
        Illustrative model: network = 15% of server price, building = $10 per watt of IT capacity (10.2 kW) spread over 15 years, operations and repairs = 5% of
        server price per year. Real prices vary a lot by buyer, year and region.
      </p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        You have now built the machine: chips, racks, and a network of thousands of them. One question is left. What does it take to keep it running, and
        what does it cost? A single H100 draws 700 W, about as much as a microwave oven on full power, and it does so all day, every day. A 100,000-GPU training cluster,
        with its servers, network and cooling, draws on the order of 150 megawatts: the electricity of a small city. The biggest AI companies now talk
        about new datacenters in gigawatts and sign contracts with power plants. Energy is no longer a footnote on the bill; it decides where AI
        datacenters can be built at all.
      </p>
      <p>
        This chapter follows the electricity. You will learn to turn watts into <strong>joules per token</strong>, see why moving data costs more energy than
        computing on it, follow the power from the chip to the wall and the heat from the chip to the sky, and then put it all together into the
        <strong> total cost of ownership</strong>: what a GPU-hour and a million tokens really cost.
      </p>

      <h2>Watts, joules and tokens</h2>
      <p>
        Two units, one relationship. A <strong>joule</strong> (J) is an amount of energy. A <strong>watt</strong> (W) is a rate: one joule per second. A
        GPU drawing 700 W uses 700 joules every second. Electricity is billed in <strong>kilowatt-hours</strong> (kWh): 1,000 W for one hour, which is
        3.6 million joules.
      </p>
      <p>
        So the energy per token is simply power divided by throughput:
      </p>
      <Tex block>{"\\text{J per token} = \\frac{\\text{watts}}{\\text{tokens per second}}"}</Tex>
      <p>
        Try one by hand. An 8-GPU H100 server is rated at up to about 10.2 kW, so each GPU with its share of CPUs, fans and network cards is about
        1,275 W at full load. Suppose each GPU serves 2,000 tokens per second across a batch of users. Then each token costs 1,275 ÷ 2,000 ≈ 0.64 J.
        A million tokens cost 640,000 J ≈ 0.18 kWh, about 1.4 cents of electricity at 8 cents per kWh. Hold that number; we will compare it to the price
        of the GPU itself later.
      </p>
      <Figure title="A lonely user costs 20 times the energy" caption="Drag tokens per second down to a small batch (say 100). Energy per token jumps 20×: the GPU burns almost the same power whether it serves one user or a hundred.">
        <JoulesPerToken />
      </Figure>
      <p>
        That last point is the most useful one in this chapter. A busy GPU&rsquo;s power is roughly fixed, so <strong>throughput is energy
        efficiency</strong>. Everything that raises tokens per second (batching, quantization, speculative decoding, better kernels) also lowers joules
        per token. Even an idle GPU draws a good fraction of its power, so an unused GPU is pure waste.
      </p>

      <h2>Where the joules go: moving bits costs more than math</h2>
      <p>
        You have known since Part A that fetching a number costs far more than multiplying it. HBM is far better than older DRAM, but reading one bit still
        costs about 4 picojoules, which is more than a whole multiply-add on the tensor cores.
      </p>
      <p>
        Do the sum for decoding one token of an 8-billion-parameter model in FP16. The GPU reads 16 GB of weights: 128 billion bits × about 4 pJ ≈
        0.5 J. The arithmetic is about 2 × 8 billion = 16 billion FLOPs; an H100 at full speed spends about 700 W ÷ 989 TFLOP/s ≈ 0.7 pJ per FLOP,
        so about 0.011 J. At batch 1, more than 97% of the energy goes into moving weights. At batch 64, the same weight read serves 64 tokens, and
        the split flips.
      </p>
      <Figure title="Sharing the weights shares the energy" caption="Drag the batch from 1 upward. The weight-reading share (ochre) shrinks as more tokens share each read, and the energy per token falls about 40× before the arithmetic dominates.">
        <DecodeEnergy />
      </Figure>
      <p>
        This is the energy version of what <em>Why decode is memory-bound</em> taught about time. The same fix helps both: reuse each byte you fetch.
        It also explains why chip designers obsess over data movement. Bringing memory closer (HBM next to the die, big on-chip SRAM, 3D stacking) and
        keeping links short (copper inside the NVL72 rack instead of optics) are as much about joules as about speed. Optical transceivers burn
        roughly 15 W each at 800 Gb/s, which works out to tens of picojoules per bit at both ends of every network link.
      </p>
      <Callout>
        A GPU&rsquo;s power is roughly fixed while it runs, so energy per token is set by throughput. Most of that energy goes into moving data, not
        arithmetic. Batching, lower precision and data reuse cut joules per token for the same reason they cut time.
      </Callout>

      <h2>From the chip to the wall socket</h2>
      <p>
        The GPU is not the only thing drawing power. Each server adds CPUs, memory, network cards, fans and the losses of its power supplies. The building
        adds cooling, power conversion, backup batteries and lighting. The industry measures the building&rsquo;s overhead with <strong>PUE</strong>,
        power usage effectiveness:
      </p>
      <Tex block>{"\\text{PUE} = \\frac{\\text{total facility power}}{\\text{power delivered to IT equipment}}"}</Tex>
      <p>
        A PUE of 1.0 would mean every watt reaches a computer. The Uptime Institute&rsquo;s 2025 survey put the global average around 1.54, while Google
        reports about 1.09 across its fleet. That difference is large: at 1.5, a third of the electricity never reaches a server.
      </p>
      <Figure title="Little of the power reaches the chip" caption="Switch between a typical facility and a best-in-class one. Notice how little of the incoming power reaches the GPU chip, and how much a good facility saves.">
        <PowerChain />
      </Figure>
      <p>
        GPU power has also climbed every generation, because adding more math units and faster memory costs watts. Per-chip power has more than tripled
        since 2017:
      </p>
      <Figure title="Better per joule, hungrier per chip" caption="Notice the trend: each generation does far more work per joule, but each chip draws more power. That is what pushes racks from air to liquid cooling.">
        <Bars format={(v) => `${v.toLocaleString("en-US")} W`} items={[
          { label: "V100 SXM2 (2017)", value: 300, tone: "sage" },
          { label: "A100 SXM (2020)", value: 400, tone: "sage" },
          { label: "H100 SXM (2022)", value: 700, tone: "ochre" },
          { label: "B200 in HGX B200 (2024)", value: 1000, tone: "clay" },
        ]} />
      </Figure>

      <h2>Cooling: following the heat</h2>
      <p>
        Every joule a chip uses becomes heat, and all of it has to leave the building. For decades that was the job of air: fans push cool air across
        heat sinks and the hot air is chilled by air conditioners. Air works up to roughly 30–40 kW per rack. Beyond that, you cannot move enough air
        through a cabinet without hurricane-speed fans.
      </p>
      <p>
        That is why the GB200 NVL72 rack from <em>Rack-scale systems: NVL72 and pods</em>, at about 120 kW, and Google&rsquo;s Ironwood TPU pods, about
        10 MW per 9,216-chip pod, are liquid-cooled. In <strong>direct-to-chip</strong> liquid cooling, a cold plate sits on each chip and coolant flows
        through it. Water carries about 3,500 times more heat per litre than air, so a thin pipe does the work of a gale.
      </p>
      <p>
        Here is a cold plate cut in half, sitting on its chip:
      </p>
      <Picture3D scene="coldplate" title="Water carries the heat away" caption="A cold plate cut open. Tap 1 to 6 to follow the heat from the transistors to the warm water." />
      <Figure title="Follow the heat out of the building" caption="Follow the heat from left to right: chip, cold plate, rack manifold, the coolant distribution unit (CDU) that hands heat to the building's water, and finally the outdoors.">
        <CoolingLoop />
      </Figure>
      <p>
        Liquid cooling also helps PUE: warm-water loops can often reject heat to outdoor air without running energy-hungry chillers. The trade-off is
        water use. Cooling towers cool by evaporating water, and large sites can use millions of litres a day, so operators also report <strong>WUE</strong>{" "}
        (water usage effectiveness, litres per kWh) and increasingly use closed &ldquo;dry&rdquo; coolers in water-stressed regions, at some cost in
        energy.
      </p>
      <Analogy>
        <p>
          A datacenter is a giant electric kettle that never boils. Every kilowatt-hour you pour in as electricity comes out as heat, and the whole
          building is plumbing to carry that heat outside. Air cooling is blowing on your soup; liquid cooling is putting the pot in a sink of cold
          water.
        </p>
      </Analogy>
      <Quiz
        q="A datacenter runs at PUE 1.5. The operator replaces air cooling with warm-water liquid cooling and reaches PUE 1.15, with the same servers. Roughly how much less electricity does the building use?"
        choices={["About 5%", "About 23%", "About 35%", "About 50%"]}
        answer={1}
        explain="Total power is IT power × PUE. Going from 1.5 to 1.15 with the same IT load cuts total power by 0.35 ÷ 1.5 ≈ 23%. The servers use exactly the same energy; all the saving comes from the overhead."
      />

      <h2>A whole cluster: power is the new bottleneck</h2>
      <p>
        Scale it up. Take 100,000 GB200-class GPUs. An NVL72 rack draws about 120 kW for 72 GPUs, about 1.7 kW per GPU including its CPU share and switches.
        Then 100,000 × 1.7 kW = 170 MW of IT load, and with a PUE of 1.2 the building draws about 200 MW. A large nuclear reactor produces about 1,000 MW.
        Running for a year, that cluster uses 200 MW × 8,760 h ≈ 1.75 TWh.
      </p>

      <Figure title="A big cluster needs its own power station" caption="Drag to change the number of GPUs."><PowerPlant /></Figure>
      <p>
        For scale, the International Energy Agency estimated that all of the world&rsquo;s datacenters used about 415 TWh in 2024, around 1.5% of global
        electricity, and projected that this roughly doubles by 2030, with AI the main driver. Getting a new grid connection of hundreds of megawatts
        can take years, which is why sites are now chosen by where the power is, and why some operators build their own generation.
      </p>

      <Figure title="What 100,000 GPUs look like" caption="Drag to turn. Each small box is one rack that is taller than a person. Cooling and power rooms are not drawn."><RackField /></Figure>
      <p>
        Training adds the headache from the last chapter: synchronous jobs pause all together for collectives and
        checkpoints, so the load can swing by tens of megawatts within seconds. Grids dislike that, so large sites add batteries, smooth the load in
        software, or even run dummy work to keep the draw steady.
      </p>
      <Picture>
        <p>
          A chain of multipliers from token to power plant: tokens per second per GPU sets joules per token; the server roughly doubles the chip&rsquo;s
          power; PUE adds the building&rsquo;s overhead; and the number of GPUs multiplies it all into megawatts. Every link in that chain is a place to
          save energy, but the first link, throughput, usually saves the most.
        </p>
      </Picture>

      <h2>The whole bill: total cost of ownership</h2>
      <p>
        Energy is only one part of the bill. <strong>Total cost of ownership</strong> (TCO) adds up everything it costs to own and run the hardware over its
        life, then divides by the useful work. It has two halves:
      </p>
      <ul>
        <li><strong>Capital costs (capex):</strong> money spent up front, then spread over the years of use. GPU servers, the network (switches, NICs,
          optics, cables), and the building with its power and cooling equipment.</li>
        <li><strong>Operating costs (opex):</strong> money spent every year. Electricity, maintenance and repairs, staff, software and space.</li>
      </ul>
      <p>
        Work through one 8-GPU H100 server with round, illustrative numbers. Say it costs $300,000 and is used for 4 years: $75,000 a year. Its share of
        the network, at about 15% of the server price, is $11,250 a year. Building space for 10.2 kW, at roughly $10 per watt over 15 years, is about
        $6,800 a year. Repairs and operations at 5% of the price are $15,000. Electricity at an average 8 kW, PUE 1.3 and $0.08/kWh is
        8 × 1.3 × 8,760 h × $0.08 ≈ $7,300. The total is about $115,000 a year.
      </p>
      <p>
        Divide by 8 GPUs × 8,760 hours: about <strong>$1.65 per GPU-hour</strong>, if every GPU is busy every hour. At 70% utilization the cost per busy
        hour is $2.35. That is close to what H100s rent for, which is a good sanity check. Notice where the money went: about two-thirds is the GPU
        servers themselves, and electricity is only around 6%.
      </p>
      <Figure title="Idle GPUs make expensive tokens" caption="Start with the defaults, then drag utilization down to 30%: the cost per token more than doubles while the electricity bill barely changes. Then raise the electricity price to $0.25 and see how slowly the total moves.">
        <Tco />
      </Figure>
      <p>
        Finally convert to tokens, the unit customers pay for. If each GPU produces 1,000 tokens per second while busy, that is 3.6 million tokens per
        busy hour, and $2.35 ÷ 3.6 ≈ <strong>$0.65 per million tokens</strong>. Raise throughput to 3,000 tokens per second with bigger batches or FP8
        and the cost falls to about $0.22, with the same hardware and nearly the same power bill. Compare that with the electricity from the start of the
        chapter: 1.4 cents per million tokens at 2,000 tokens per second, so about 3 cents at 1,000. The rest is mostly the price of the hardware. This is the same arithmetic as in <em>Capacity planning and
        cost</em>, now with the hardware price broken open.
      </p>
      <DataTable head={["Lever", "What it changes", "Effect on cost per token"]} rows={[
        ["Higher utilization", "fewer idle hours paid for", "large: cost per busy hour falls in direct proportion"],
        ["More tokens per second", "batching, quantization, speculative decoding, better kernels", "large: the same hardware does more work"],
        ["Newer chips", "more work per joule and per dollar", "large, but needs new capex"],
        ["Longer life", "capex spread over more years", "medium, until newer chips make old ones uncompetitive"],
        ["Better PUE, cheaper power", "the electricity line", "small for GPUs today; bigger as power prices rise"],
      ]} />
      <Callout kind="warn" title="What these numbers leave out">
        Server prices, discounts, power prices and depreciation periods vary enormously between buyers, regions and years, and GPU lifetimes are
        debated: a chip that still works may be uneconomic once a newer one does three times the work per watt. Treat the calculator as a way to see
        which terms matter, not as a price list. In places where electricity is expensive, or for older, cheaper chips, energy becomes a much larger share.
      </Callout>
      <Quiz
        q="An inference team can either cut its electricity price by 30% or raise average GPU utilization from 50% to 65%. With costs like the worked example, which saves more per token?"
        choices={[
          "Cheaper electricity, because power is the biggest cost of a datacenter",
          "Higher utilization: it spreads all the fixed costs over 30% more useful hours",
          "They save about the same",
          "Neither changes cost per token",
        ]}
        answer={1}
        explain="Electricity is only around 6% of the total here, so cutting it by 30% saves about 2%. Raising utilization from 50% to 65% means the same yearly cost buys 30% more busy hours, cutting cost per token by about 23%. Capital costs dominate, so using the hardware fully matters most."
      />

      <Recap items={[
        <>Energy per token = power ÷ tokens per second. A busy GPU&rsquo;s power is roughly fixed, so <strong>throughput is energy efficiency</strong>.</>,
        <>Moving data costs more energy than arithmetic: at batch 1 almost all of a decode token&rsquo;s energy is weight reads; batching shares them.</>,
        <><strong>PUE</strong> = facility power ÷ IT power: about 1.5 on average, about 1.1 at the best sites; a 700 W GPU needs roughly 1.3–2 kW at the wall.</>,
        <>Racks above roughly 30–40 kW need <strong>liquid cooling</strong>; NVL72 (about 120 kW) and TPU pods are liquid-cooled, and grid power now limits where clusters go.</>,
        <><strong>TCO</strong> = amortized capex (servers, network, building) + opex (power, repairs, staff); for GPUs, hardware dominates, so utilization and throughput matter most.</>,
      ]} />
      <p>
        That is the end of Part G. You now know how one accelerator is built, how thousands of them are joined into one machine, and what that machine costs
        in power and money. Part H, the last part, asks what could come after it.
      </p>
      <p>Next: <em>The memory wall</em>, because most of those joules went into moving data, and the first new idea is to stop moving it.</p>
    </>
  );
}
