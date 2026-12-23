"use client";
import { useMemo, useState } from "react";
import {
  Callout, Figure, Slider, Stats, Choice, Tex, Code, DataTable, ImageSlot,
  Analogy, Picture, Recap, Quiz,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * 1. Weight-loading calculator: bytes ÷ the slowest link.
 * Bandwidths are rough, illustrative figures for one node.
 * ------------------------------------------------------------------------- */
type ModelKey = "8b" | "70b16" | "70b8" | "405b8";
const MODELS: Record<ModelKey, { label: string; gb: number; gpus: number }> = {
  "8b": { label: "Llama 3 8B, BF16", gb: 16, gpus: 1 },
  "70b16": { label: "Llama 3 70B, BF16", gb: 141, gpus: 4 },
  "70b8": { label: "Llama 3 70B, FP8", gb: 71, gpus: 2 },
  "405b8": { label: "Llama 3.1 405B, FP8", gb: 405, gpus: 8 },
};
type SrcKey = "s3one" | "s3many" | "nvme" | "ram";
const SOURCES: Record<SrcKey, { label: string; gbps: number; note: string }> = {
  s3one: { label: "Object store, 1 stream", gbps: 0.2, note: "One HTTP download at a time" },
  s3many: { label: "Object store, parallel", gbps: 10, note: "Many ranged reads, close to a 100 Gb/s NIC" },
  nvme: { label: "Local NVMe", gbps: 7, note: "One PCIe Gen4 SSD" },
  ram: { label: "Host RAM", gbps: 0, note: "Already in CPU memory; limited by PCIe to each GPU" },
};
const PCIE_PER_GPU = 50; // GB/s, PCIe Gen5 x16 achievable host→device (about 64 GB/s theoretical)

function LoadCalc() {
  const [m, setM] = useState<ModelKey>("70b16");
  const [src, setSrc] = useState<SrcKey>("nvme");
  const model = MODELS[m];
  const pcie = PCIE_PER_GPU * model.gpus;
  const srcBw = src === "ram" ? Infinity : SOURCES[src].gbps;
  const bw = Math.min(srcBw, pcie);
  const secs = model.gb / bw;
  const show = (s: number) => (s >= 120 ? `${(s / 60).toFixed(1)} min` : `${s.toFixed(s < 10 ? 1 : 0)} s`);
  return (
    <div>
      <Choice value={m} onChange={setM} options={(Object.keys(MODELS) as ModelKey[]).map((k) => ({ value: k, label: MODELS[k].label }))} />
      <div className="mt-2" />
      <Choice value={src} onChange={setSrc} options={(Object.keys(SOURCES) as SrcKey[]).map((k) => ({ value: k, label: SOURCES[k].label }))} />
      <Stats items={[
        ["Bytes to move", `${model.gb} GB`],
        ["GPUs per replica", `${model.gpus} (each loads its own slice)`],
        ["Source speed", src === "ram" ? "not the bottleneck" : `about ${SOURCES[src].gbps} GB/s`],
        ["PCIe into the GPUs", `about ${pcie} GB/s total`],
        ["Slowest link", bw === pcie ? "PCIe" : "the source"],
        ["Weight loading time", show(secs)],
      ]} />
      <p className="mt-2 font-sans text-sm text-muted">{SOURCES[src].note}. Rough, illustrative bandwidths; real numbers depend on the cloud, the disks and the software.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Autoscaling with a lag: traffic ramps, new replicas arrive late, a queue builds.
 * Deterministic second-by-second simulation. Each replica serves 10 req/s.
 * ------------------------------------------------------------------------- */
const PER_REPLICA = 10;
function scaleSim(peak: number, rampMin: number, coldMin: number, headroom: number) {
  const T = 2400, base = 40, start = 300;
  const lam = (t: number) => (t < start ? base : t < start + rampMin * 60 ? base + ((peak - base) * (t - start)) / (rampMin * 60) : peak);
  let ready = Math.ceil((base * (1 + headroom)) / PER_REPLICA);
  const pending: number[] = [];
  let q = 0, maxQ = 0, maxWait = 0, queuedSecs = 0;
  for (let t = 0; t < T; t++) {
    while (pending.length && pending[0] <= t) { pending.shift(); ready++; }
    if (t % 15 === 0) {
      const want = Math.ceil((lam(t) * (1 + headroom)) / PER_REPLICA);
      const have = ready + pending.length;
      for (let k = have; k < want; k++) pending.push(t + coldMin * 60);
    }
    const cap = ready * PER_REPLICA;
    q = Math.max(0, q + lam(t) - cap);
    if (q > 0) queuedSecs++;
    maxQ = Math.max(maxQ, q);
    maxWait = Math.max(maxWait, q / cap);
  }
  return { maxQ, maxWait, queuedSecs, finalReplicas: ready, startReplicas: Math.ceil((base * (1 + headroom)) / PER_REPLICA) };
}
function ScaleLag() {
  const [peak, setPeak] = useState(100);
  const [ramp, setRamp] = useState(5);
  const [cold, setCold] = useState(4);
  const [head, setHead] = useState(20);
  const r = useMemo(() => scaleSim(peak, ramp, cold, head / 100), [peak, ramp, cold, head]);
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Traffic rises from 40 req/s to" value={peak} min={50} max={200} step={10} onChange={setPeak} format={(v) => `${v} req/s`} />
        <Slider label="…over" value={ramp} min={1} max={30} onChange={setRamp} format={(v) => `${v} min`} />
        <Slider label="Time for a new replica to serve (cold start)" value={cold} min={0.5} max={10} step={0.5} onChange={setCold} format={(v) => `${v} min`} />
        <Slider label="Spare capacity kept above current traffic" value={head} min={0} max={100} step={10} onChange={setHead} format={(v) => `${v}%`} />
      </div>
      <Stats items={[
        ["Replicas before → after", `${r.startReplicas} → ${r.finalReplicas}`],
        ["Largest queue", `${Math.round(r.maxQ).toLocaleString("en-US")} requests`],
        ["Worst extra wait", r.maxWait < 0.05 ? "none" : `${r.maxWait.toFixed(1)} s`],
        ["Time with a queue", r.queuedSecs === 0 ? "none" : `${(r.queuedSecs / 60).toFixed(1)} min`],
      ]} />
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        It is 9:00 on a Monday. Traffic is climbing as people start work, and the autoscaler, the program that adds and removes replicas automatically,
        decides it needs four more. It asks for them at 9:01. They start answering requests at 9:07. For six minutes the existing replicas take all the
        extra load, queues grow, and time to first token climbs from half a second to ten.
      </p>
      <p>
        In <em>Capacity planning and cost</em> you saw that a fleet sized for the daily peak sits mostly idle at night, and that idle GPUs are expensive.
        The obvious fix is to grow and shrink the fleet with traffic. This chapter shows why that is harder for LLMs than for ordinary web servers: a new
        replica must move tens or hundreds of gigabytes onto its GPUs before it can say a word. You will follow one replica from &ldquo;please start&rdquo; to
        &ldquo;ready&rdquo;, compute how long each stage takes, learn the tricks that shrink the wait, and then see how an autoscaler should decide <em>when</em> to
        scale.
      </p>

      <h2>What happens when a replica starts</h2>
      <p>
        A <strong>cold start</strong> is everything that happens between deciding to add a replica and that replica serving its first request. A web server
        might cold-start in a second. An LLM replica goes through a longer list, and each step waits for the one before:
      </p>
      <ol>
        <li><strong>Get a machine.</strong> If no free GPU node exists, the cloud must provision one. That can take minutes, and at busy times the GPUs may
          not be available at all.</li>
        <li><strong>Pull the container image.</strong> Serving images bundle Python, PyTorch, CUDA libraries and the engine; they are often several gigabytes
          to over ten. If the node has not seen the image before, it downloads it.</li>
        <li><strong>Start the process.</strong> Import PyTorch, create a CUDA context on each GPU, set up communication between GPUs for tensor parallelism. Usually
          seconds to tens of seconds.</li>
        <li><strong>Load the weights.</strong> Find the model files, read them, and copy them into HBM. For big models this is the giant step.</li>
        <li><strong>Warm up.</strong> The engine runs a dummy batch to measure how much memory is left, allocates the KV cache in that space, and on many
          engines compiles kernels and captures CUDA graphs.</li>
        <li><strong>Pass the health check.</strong> The router (see <em>Request routing and load balancing</em>) only starts sending traffic once the replica
          answers its readiness probe.</li>
      </ol>
      <ImageSlot
        id="cold-start-gantt"
        title="Anatomy of a cold start, as a timeline"
        brief={<>A horizontal Gantt chart, time axis 0 to about 6 minutes, one row per stage: &ldquo;get a GPU node&rdquo; (0–2 min, grey, dashed outline with
          note &ldquo;zero if a node is already free&rdquo;), &ldquo;pull image&rdquo; (2–3 min, blue), &ldquo;start process + CUDA init&rdquo; (3–3.3 min, plum),
          &ldquo;load weights&rdquo; (3.3–5.5 min, ochre, the longest bar, labelled &ldquo;141 GB for Llama 3 70B&rdquo;), &ldquo;warm-up: KV allocation, compile, CUDA
          graphs&rdquo; (5.5–6 min, clay), then a sage diamond &ldquo;ready: router sends traffic&rdquo;. Times are illustrative. The reader should notice that the
          ochre weight-loading bar dominates, and that nothing can overlap the stages before it.</>}
      />
      <p>
        Here is a rough budget for a 70B model on a fresh node. These are illustrative ranges; your numbers depend on your cloud, your storage and your engine.
      </p>
      <DataTable
        head={["Stage", "Typical time", "What sets it"]}
        rows={[
          ["Get a GPU node", "0 (already free) to several minutes", "cloud provisioning, GPU availability"],
          ["Pull container image", "seconds (cached) to a few minutes", "image size, registry speed, node cache"],
          ["Process start, CUDA init", "seconds to tens of seconds", "Python imports, number of GPUs"],
          ["Load weights", "seconds to many minutes", "model bytes ÷ slowest link (next section)"],
          ["Warm-up", "seconds to a minute or more", "memory profiling, compilation, CUDA graph capture"],
        ]}
      />

      <h2>Weight loading is a bandwidth problem</h2>
      <p>
        You already know the shape of this problem from Part A: moving bytes takes time, and the time is set by the slowest link. Loading weights is the same
        idea at a bigger scale:
      </p>
      <Tex block>{"t_{\\text{load}} \\approx \\frac{\\text{model bytes}}{\\text{bandwidth of the slowest link on the path}}"}</Tex>
      <p>
        The path usually runs from a remote <strong>object store</strong> (a cloud storage service such as S3 or GCS, reached over the network) to the node&apos;s
        local disk, into CPU memory, and finally over <strong>PCIe</strong> into each GPU&apos;s HBM. Each hop has very different speeds:
      </p>
      <DataTable
        head={["Hop", "Rough bandwidth", "Note"]}
        rows={[
          ["Object store, one download stream", "about 0.1–0.5 GB/s", "a single HTTP stream is slow"],
          ["Object store, many parallel streams", "up to the NIC: 100 Gb/s ≈ 12.5 GB/s", "split the file into ranges and read them all at once"],
          ["Local NVMe SSD", "about 7 GB/s (Gen4), about 14 GB/s (Gen5)", "per drive; several drives add up"],
          ["CPU memory → GPU over PCIe Gen5 x16", "about 64 GB/s theoretical, around 50 achievable", "each GPU has its own link"],
        ]}
      />
      <p>
        A worked example. Llama 3 70B in BF16 is about 141 GB. Download it with one stream at 0.2 GB/s and you wait 705 seconds, almost 12 minutes. Read it
        from a local NVMe drive at 7 GB/s: 20 seconds. If it is already in CPU memory and the replica uses 4 GPUs with tensor parallelism, each GPU needs only
        its quarter (35 GB) over its own PCIe link at about 50 GB/s: under a second. The same bytes, a thousand-fold range in time, depending only on where
        they start.
      </p>
      <Figure caption="Pick a model and where its weights start. Notice that the network or disk is almost always the bottleneck, not PCIe; and that FP8 halves the loading time, a bonus of quantization people often forget.">
        <LoadCalc />
      </Figure>
      <ImageSlot
        id="storage-ladder"
        title="The ladder from object store to HBM"
        brief={<>A vertical ladder of five boxes, top to bottom: &ldquo;Object store (S3/GCS)&rdquo;, &ldquo;Node NIC&rdquo;, &ldquo;Local NVMe&rdquo;, &ldquo;CPU RAM&rdquo;,
          &ldquo;GPU HBM&rdquo; (drawn as four small GPU boxes side by side). Between each pair, an arrow whose thickness is proportional to bandwidth and labelled
          with it: 0.2 GB/s (one stream) or 12.5 GB/s (parallel), 7 GB/s, then four parallel PCIe arrows of about 50 GB/s each. Beside each box, the time to
          move 141 GB at that hop (12 min, 11 s, 20 s, under 1 s). The reader should notice that the higher the weights start on the ladder, the longer the
          wait, and that caching them lower down is the main trick.</>}
      />
      <Callout>
        Fast cold starts come from one idea: <strong>keep the weights as close to the GPU as you can afford</strong>, and move them with all the parallel
        bandwidth the hardware has.
      </Callout>

      <h2>Making weight loading fast</h2>
      <h3>Use a file format built for loading</h3>
      <p>
        Older PyTorch checkpoints were Python pickles: to load one, Python had to unpickle objects one at a time, which was slow (and unsafe, since a pickle
        can run code). The <strong>safetensors</strong> format, now the norm on Hugging Face, is a small JSON header followed by raw tensor bytes. A loader
        can memory-map the file and copy tensors straight out, with no parsing and no code execution.
      </p>
      <h3>Stream in parallel, straight to the GPU</h3>
      <p>
        A naive loader reads one tensor, copies it to the GPU, then reads the next. A streaming loader keeps many reads in flight from storage at once and
        overlaps them with the copies into HBM, so the network, the disk and PCIe all stay busy. vLLM supports several such loaders. One is the Run:ai Model
        Streamer, which can read directly from object storage:
      </p>
      <Code title="vLLM: stream weights with many concurrent reads (Run:ai Model Streamer)">{`# from local disk, 16 reads in flight
vllm serve /models/Llama-3.1-70B-Instruct \\
    --tensor-parallel-size 4 \\
    --load-format runai_streamer \\
    --model-loader-extra-config '{"concurrency":16}'

# or straight from an object store bucket
vllm serve s3://my-bucket/Llama-3.1-70B-Instruct \\
    --tensor-parallel-size 4 \\
    --load-format runai_streamer`}</Code>
      <p>
        Other options in the same spirit include CoreWeave&apos;s Tensorizer and NVIDIA&apos;s fastsafetensors. Research systems go further: ServerlessLLM
        (OSDI 2024) uses a loading-optimized checkpoint format and a multi-tier loader across GPU memory, CPU memory and SSD, and reports 10–200× lower
        latency than earlier serverless systems on its workloads.
      </p>
      <h3>Cache the weights close by</h3>
      <p>
        The biggest win is simply not downloading. Keep a copy on each node&apos;s local NVMe, pre-pull popular models and the container image onto nodes
        before they are needed, or let nodes fetch from each other over the fast datacenter network instead of all hitting the object store at once. When ten
        new replicas start together, ten parallel downloads of 141 GB from one bucket can be slower than you would guess; peer-to-peer distribution avoids that
        stampede.
      </p>
      <h3>Keep a sleeping replica</h3>
      <p>
        If the weights are already in CPU memory, waking a replica costs only the PCIe copy. vLLM&apos;s <strong>sleep mode</strong> does exactly this. At
        level 1 it moves the weights from HBM to CPU memory and throws away the KV cache, freeing most of the GPU (the docs say up to 90% or more) for
        something else, such as another model. Waking up copies the weights back. For Llama 3 8B that is 16 GB over a PCIe link at about 50 GB/s, roughly a
        third of a second in the ideal case. Level 2 discards the weights too, for cases like reinforcement learning where new weights arrive anyway.
      </p>
      <Code title="vLLM sleep mode (development endpoints)">{`VLLM_SERVER_DEV_MODE=1 vllm serve meta-llama/Llama-3.1-8B-Instruct --enable-sleep-mode

curl -X POST 'localhost:8000/sleep?level=1'   # weights → CPU RAM, KV cache dropped
curl -X POST 'localhost:8000/wake_up'         # weights back to HBM
curl 'localhost:8000/is_sleeping'`}</Code>
      <ImageSlot
        id="replica-states"
        title="Three temperatures of a replica"
        brief={<>Three columns side by side, each showing a server with CPU RAM on top and a GPU below. <b>Cold</b> (blue-grey): weights only in the object
          store, GPU empty; label &ldquo;minutes to serve&rdquo;. <b>Sleeping</b> (ochre): weights in CPU RAM, GPU mostly free (maybe running another model); label
          &ldquo;about a second to serve&rdquo;. <b>Warm</b> (sage): weights and KV cache in HBM, engine running; label &ldquo;serving now&rdquo;. Arrows between columns
          labelled &ldquo;download + load&rdquo; (cold → sleeping) and &ldquo;PCIe copy&rdquo; (sleeping → warm). Under each column, its cost: &ldquo;storage only&rdquo;,
          &ldquo;CPU RAM, a shared GPU&rdquo;, &ldquo;a whole GPU&rdquo;. The reader should notice the trade-off: the faster a replica can serve, the more it costs while idle.</>}
      />

      <h2>Warm-up: the part after loading</h2>
      <p>
        Weights in HBM are not the end. Recall from <em>Launch overhead and CUDA graphs</em> that a decode step launches hundreds of small kernels, and that
        engines record those launches once as a CUDA graph so they can replay them cheaply. Recording happens at startup, once for each of a set of batch
        sizes, and it typically takes several seconds to tens of seconds. Engines that use <code>torch.compile</code> also compile the model the first time,
        which can take longer still; vLLM caches the compiled result on disk so later starts on the same machine skip most of it. Finally the engine runs a
        test batch to measure peak memory and carves the rest of HBM into KV-cache blocks (see <em>Fragmentation and PagedAttention</em>).
      </p>
      <p>
        You can trade speed for startup time. vLLM&apos;s <code>--enforce-eager</code> flag skips CUDA graphs: the replica starts sooner, but each decode
        step pays the launch overhead you measured in Part C, so it serves more slowly for its whole life. That can make sense for a replica that will live a
        few minutes, and rarely for one that will live for days. Some platforms go further and snapshot a fully warmed-up process, GPU memory included, then
        restore that snapshot on a new machine instead of repeating the warm-up.
      </p>
      <Analogy title="Opening an extra checkout lane">
        <p>
          A supermarket can open another till when the lines get long, but someone has to walk over, log in, and load the cash drawer first. An LLM replica is a
          till whose cash drawer weighs 141 GB. The manager who waits until the lines are already long will always be late; the good one watches the door and
          opens lanes before the crowd reaches the tills. The analogy breaks in one place: a sleeping replica is like a till whose cashier is already standing
          there with the drawer in hand, a state a supermarket rarely bothers with.
        </p>
      </Analogy>

      <h2>Autoscaling: deciding when</h2>
      <p>
        An autoscaler is a control loop. Every few seconds it <strong>measures</strong> a signal, <strong>decides</strong> how many replicas the signal calls
        for, and <strong>acts</strong> by asking for more or fewer. In Kubernetes this is the Horizontal Pod Autoscaler (HPA), or KEDA, which can scale on
        almost any metric, including scaling to zero. Which signal to use matters more than anything else.
      </p>
      <ImageSlot
        id="control-loop"
        title="The autoscaling control loop"
        brief={<>A circular loop of four boxes with arrows going clockwise: &ldquo;Replicas serve traffic&rdquo; (clay) → &ldquo;Metrics: queue length, KV usage,
          TTFT&rdquo; (blue) → &ldquo;Autoscaler compares to target (every 15 s)&rdquo; (plum) → &ldquo;Add or remove replicas&rdquo; (sage) → back to the start. On the
          last arrow, a big ochre clock icon labelled &ldquo;cold start: the slow part&rdquo;. Outside the loop, an arrow labelled &ldquo;incoming traffic&rdquo; feeding
          into the first box. The reader should notice that the loop is only as fast as its slowest arrow, the cold start.</>}
      />
      <h3>GPU utilization is the wrong signal</h3>
      <p>
        The tempting choice is &ldquo;GPU utilization&rdquo;, the number <code>nvidia-smi</code> shows. It is misleading. That number is the fraction of time any
        kernel was running on the GPU, not how much of the GPU&apos;s compute or bandwidth was used. A replica decoding a single request launches kernels back
        to back and shows close to 100%, even though it could serve fifty times more requests at almost the same step time (remember the table in the last
        chapter). And memory usage is useless too: engines like vLLM grab most of HBM for the KV cache at startup, so memory looks 90% full whether the replica
        is busy or idle.
      </p>
      <h3>Better signals</h3>
      <p>Scale on signals that describe the work waiting or the latency users feel:</p>
      <DataTable
        head={["Signal", "Why it works", "Watch out for"]}
        rows={[
          [<code key="w">vllm:num_requests_waiting</code>, "requests queued and not yet in a batch: direct evidence of too little capacity", "near zero until you are already overloaded, so use a low threshold"],
          [<code key="r">vllm:num_requests_running</code>, "concurrency per replica; with Little's law it maps straight to traffic", "the right target depends on prompt lengths"],
          [<code key="k">vllm:kv_cache_usage_perc</code>, "memory pressure; near 1 means preemptions are coming", "long contexts fill it at low request counts"],
          ["TTFT p95", "exactly what users feel", "lags the cause, and is noisy at low traffic"],
        ]}
      />
      <p>A KEDA rule that scales a vLLM deployment on its queue, read from Prometheus, looks like this:</p>
      <Code title="KEDA ScaledObject: scale on queued requests (sketch)">{`apiVersion: keda.sh/v1alpha1
kind: ScaledObject
metadata:
  name: llama-8b
spec:
  scaleTargetRef:
    name: llama-8b-vllm          # the Deployment running vLLM
  minReplicaCount: 2             # never fewer than 2: no cold start for the first users
  maxReplicaCount: 20
  cooldownPeriod: 600            # wait 10 minutes of calm before scaling in
  triggers:
  - type: prometheus
    metadata:
      serverAddress: http://prometheus.monitoring:9090
      query: sum(vllm:num_requests_waiting{model_name="llama-8b"})
      threshold: "4"             # aim for about 4 waiting requests per replica`}</Code>

      <h3>The lag is the enemy</h3>
      <p>
        Even with the right signal, new capacity arrives late: the time to notice (one or two measurement periods), plus the whole cold start. During that gap,
        all the extra traffic piles into the queue. A quick estimate: traffic rises from 40 to 100 requests per second over 5 minutes, the fleet starts with 5 replicas of 10 requests per second each, and a replica takes 4 minutes to start. The autoscaler notices the rise within seconds and orders more, but the first new replica arrives 4 minutes into the ramp, when traffic is already about 88 requests per second against a capacity of 50. Every second, 38 more requests join the queue, and the replicas ordered later arrive later still. The simulation below runs this story second by second.
      </p>
      <Figure caption="Start with the defaults: a 4-minute cold start builds a queue of about 8,000 requests and makes the unluckiest users wait well over a minute. Now shorten the cold start to 30 seconds (a sleeping replica) and watch the queue vanish; or keep the slow start and raise the spare capacity instead. Each replica serves 10 req/s; the autoscaler checks every 15 s. Simulated, illustrative numbers.">
        <ScaleLag />
      </Figure>
      <ImageSlot
        id="scaling-lag"
        title="Traffic, capacity and the backlog in between"
        brief={<>A line chart over 30 minutes. A blue line for traffic: flat at 40 req/s, then ramping to 100 req/s between minute 5 and minute 10, then flat.
          A sage staircase for capacity: starting at 50 req/s and stepping up, each step arriving about 4 minutes after the traffic crossed the previous level.
          Shade the area where traffic is above capacity in clay and label it &ldquo;backlog builds here&rdquo;. Mark one step with a bracket: &ldquo;cold start = 4
          min&rdquo;. A second, dashed sage staircase that hugs the traffic line closely, labelled &ldquo;30 s cold start&rdquo;, with almost no shaded area. The reader
          should notice that the size of the clay area is set by the cold start, not by the autoscaler&apos;s cleverness.</>}
      />
      <p>You can fight the lag in four ways, and real fleets use all of them:</p>
      <ul>
        <li><strong>Make cold starts shorter</strong>: cached weights, streaming loaders, sleeping replicas, warm node pools that already have the image.</li>
        <li><strong>Keep headroom</strong>: scale on a target well below the limit (say, 60–70% of the concurrency a replica can take), so there is room to absorb
          the ramp while new replicas start. Headroom is paid for every hour, so it trades money for latency.</li>
        <li><strong>Predict</strong>: daily traffic is repetitive. Scale up at 8:45 because Mondays always rise at 9:00, rather than waiting to see it.</li>
        <li><strong>Shed and queue gracefully</strong>: when a burst outruns everything, the router&apos;s admission control (see <em>Request routing and load balancing</em>) can
          reject low-priority work early instead of letting every queue overflow.</li>
      </ul>

      <h3>Scaling in, and scaling to zero</h3>
      <p>
        Removing replicas needs care too. A replica in the middle of streaming a 2,000-token answer should finish it, so scale-in must <em>drain</em> a replica
        (stop sending new requests, wait for the running ones) before shutting it down. Removing a replica also throws away its prefix cache, which the router
        worked hard to exploit. And scaling in too eagerly causes flapping: shrink, then immediately grow again and pay another cold start. This is why
        autoscalers wait for a period of calm before scaling in (Kubernetes&apos; HPA waits 5 minutes by default; the KEDA rule above waits 10).
      </p>
      <p>
        <strong>Scaling to zero</strong>, running no replicas at all when there is no traffic, saves the most money and costs the most latency: the first user
        after a quiet spell waits for a full cold start. It suits rarely used models, fine-tuned variants and internal tools; for a customer-facing chat product,
        a minimum of one or two warm replicas is usually worth it. Many fine-tuned variants can also share one warm base model as LoRA adapters (see
        <em> Multi-LoRA serving</em>), which avoids most of these cold starts entirely.
      </p>
      <p>
        Disaggregated serving adds one more twist: prefill and decode workers can be scaled separately, because prompt-heavy and output-heavy traffic stress
        different pools (see <em>Disaggregated prefill and decode</em>). NVIDIA Dynamo&apos;s planner, for example, adjusts the numbers of prefill and decode
        workers against latency targets.
      </p>
      <Picture>
        <p>
          Picture a replica with a temperature. Cold: weights in a bucket somewhere, minutes away. Sleeping: weights in CPU memory, a second away. Warm: weights in
          HBM, serving now. Every degree warmer costs more money while idle and less time when traffic arrives. Autoscaling is choosing how many replicas to keep
          at each temperature, and moving them between temperatures before users notice.
        </p>
      </Picture>
      <Callout kind="warn" title="What this picture leaves out">
        In a busy region, GPUs may simply be unavailable: the autoscaler asks, and the cloud says no. Many teams therefore reserve capacity for their baseline and
        autoscale only the burst, or spill burst traffic to another region or provider. The simulation also assumes every replica is identical; in reality new
        replicas start with empty prefix caches and serve slightly slower until they warm up.
      </Callout>

      <Quiz
        q="A team autoscales on nvidia-smi GPU utilization with a target of 80%. Their replicas sit at 95–100% around the clock, so the autoscaler keeps adding replicas, yet queues are empty and latency is fine. What is going on?"
        choices={[
          "The GPUs are genuinely overloaded and need more replicas",
          "GPU utilization only says a kernel was running; a decode loop shows near 100% even at small batch, so it is a poor scaling signal",
          "The KV cache is too small",
          "The autoscaler checks too often",
        ]}
        answer={1}
        explain="nvidia-smi utilization is the fraction of time some kernel was active, not how much compute or bandwidth was used. A decoding engine keeps launching kernels even with a handful of requests, so it reads near 100%. Scale on queue length, concurrency, KV usage or TTFT instead."
      />
      <Quiz
        q="A replica of Llama 3 70B (BF16, 4 GPUs) downloads its 141 GB of weights from an object store with one stream at about 0.2 GB/s. Which change shortens the cold start the most?"
        choices={[
          "Upgrade from PCIe Gen4 to Gen5",
          "Use 8 GPUs instead of 4",
          "Read the weights from a local NVMe cache, or stream them with many parallel reads",
          "Turn off CUDA graphs",
        ]}
        answer={2}
        explain="The single download stream is the slowest link by far: 141 GB ÷ 0.2 GB/s ≈ 12 minutes. NVMe at about 7 GB/s takes about 20 s, and parallel streams can approach the NIC's speed. PCIe is already about 50 GB/s per GPU, and skipping CUDA graphs saves seconds while slowing every later token."
      />

      <Recap items={[
        <>A cold start is: get a node, pull the image, start the process, load the weights, warm up, pass the health check. For big models, weight loading dominates.</>,
        <>Loading time ≈ model bytes ÷ the slowest link. One object-store stream can take minutes; local NVMe takes seconds; CPU RAM to HBM over PCIe takes about a second.</>,
        <>Speed it up with safetensors, parallel streaming loaders, local caches, sleeping replicas (weights parked in CPU RAM), and fewer bytes (quantization).</>,
        <>Autoscale on queue length, concurrency, KV usage or TTFT, never on nvidia-smi utilization or memory used.</>,
        <>The cold start sets the autoscaler&apos;s lag; fight it with headroom, prediction, a warm minimum and graceful load shedding, and scale in slowly.</>,
      ]} />
      <p>Next: once the fleet is running and scaling, how do you know it is healthy? <em>Observability and debugging</em> covers what to measure and how to find out what went wrong.</p>
    </>
  );
}
