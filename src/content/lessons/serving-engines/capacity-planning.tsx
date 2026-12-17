"use client";
import { useState } from "react";
import { Callout, Figure, Slider, Svg, Box, Arrow, Label, Tex, fmt } from "@/components/kit";

function Planner() {
  const [rps, setRps] = useState(20);
  const [inTok, setIn] = useState(1000);
  const [outTok, setOut] = useState(300);
  const [decTps, setDec] = useState(2500);
  const [preTps, setPre] = useState(20000);
  const [util, setUtil] = useState(60);
  const [price, setPrice] = useState(2.5);

  const inRate = rps * inTok, outRate = rps * outTok;
  const gpuSec = inRate / preTps + outRate / decTps; // GPU-seconds of work per second
  const gpus = Math.max(1, Math.ceil(gpuSec / (util / 100)));
  const hourly = gpus * price;
  const perM = (hourly / 3600) / (outRate / 1e6);
  const perReq = (hourly / 3600) / rps;

  return (
    <div>
      <Svg w={680} h={130} label="From requests per second to tokens per second to GPUs to cost">
        <Box x={4} y={30} w={140} h={60} label={`${rps} req/s`} sub="traffic" tone="blue" fill />
        <Arrow x1={144} y1={60} x2={186} y2={60} />
        <Box x={190} y={30} w={150} h={60} label={`${fmt(inRate)} in · ${fmt(outRate)} out`} sub="tokens/s" tone="clay" fill size={12} />
        <Arrow x1={340} y1={60} x2={382} y2={60} />
        <Box x={386} y={30} w={130} h={60} label={`${gpus} GPUs`} sub={`at ${util}% target load`} tone="sage" fill />
        <Arrow x1={516} y1={60} x2={558} y2={60} />
        <Box x={562} y={30} w={114} h={60} label={`$${hourly.toFixed(0)}/h`} sub={`$${perM.toFixed(2)} / M out`} tone="ochre" fill size={12} />
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Requests / s" value={rps} min={1} max={200} onChange={setRps} />
        <Slider label="Prompt tokens" value={inTok} min={100} max={16000} step={100} onChange={setIn} />
        <Slider label="Output tokens" value={outTok} min={20} max={2000} step={10} onChange={setOut} />
        <Slider label="Decode tok/s per GPU" value={decTps} min={200} max={8000} step={100} onChange={setDec} />
        <Slider label="Prefill tok/s per GPU" value={preTps} min={2000} max={60000} step={1000} onChange={setPre} />
        <Slider label="Target utilization" value={util} min={30} max={90} step={5} onChange={setUtil} format={(v) => `${v}%`} />
        <Slider label="GPU price" value={price} min={0.5} max={8} step={0.1} onChange={setPrice} format={(v) => `$${v.toFixed(1)}/h`} />
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3 text-center">
        {[["Prefill load", `${((inRate / preTps) * 100).toFixed(0)}% of a GPU`], ["Decode load", `${((outRate / decTps) * 100).toFixed(0)}% of a GPU`], ["Cost / request", `$${perReq.toFixed(4)}`]].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">{k}</div><div className="font-mono text-sm text-ink">{v}</div></div>
        ))}
      </div>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        “How many GPUs do we need?” has a surprisingly mechanical answer: convert traffic to tokens per second, divide by what one GPU
        sustains, then leave headroom. The hard part is knowing what one GPU sustains, and that comes from measurement.
      </p>

      <h2>The arithmetic</h2>
      <p>Prefill and decode have very different speeds, so treat them separately. For a workload with <Tex>{"R"}</Tex> requests/s:</p>
      <Tex block>{"\\text{GPUs} = \\left\\lceil \\frac{1}{u}\\left(\\frac{R\\, n_{in}}{T_{prefill}} + \\frac{R\\, n_{out}}{T_{decode}}\\right) \\right\\rceil"}</Tex>
      <p>
        where <Tex>{"n_{in}, n_{out}"}</Tex> are average prompt and output lengths, <Tex>{"T"}</Tex> are per-GPU token rates, and
        <Tex>{"u"}</Tex> is the utilization you are willing to run at. Decode usually dominates because it is so much slower per token.
      </p>

      <Figure caption="Illustrative defaults (not a benchmark): throughput numbers are placeholders for a mid-size model on one modern GPU. Replace them with your own measurements.">
        <Planner />
      </Figure>

      <h2>Where the plan breaks</h2>
      <ul>
        <li><strong>Throughput depends on the latency target.</strong> A GPU can emit many more tokens/s at batch 128 than at batch 8, but each user's streaming gets slower. Measure tokens/s <em>at your SLO</em>, not peak.</li>
        <li><strong>Memory caps the batch.</strong> The KV cache for long contexts limits concurrent requests before compute does.</li>
        <li><strong>Averages hide the tail.</strong> Traffic is bursty and lengths are skewed; provision for peak, or autoscale and queue.</li>
        <li><strong>Redundancy.</strong> Add spare capacity so a failed replica does not breach the SLO.</li>
      </ul>

      <Callout>
        Cost per token falls as utilization rises, but latency rises too. Capacity planning is choosing a point on that curve, which is
        why the target-utilization slider matters as much as the hardware.
      </Callout>
      <Callout kind="warn" title="Rent vs. own">
        On-demand prices, reserved prices and owned hardware can differ by a factor of several. The slider treats price as a single number;
        real budgets include networking, power, idle time and engineering.
      </Callout>
      <p>Next: the signals that tell you the plan is holding up in production.</p>
    </>
  );
}
