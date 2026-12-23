"use client";
import { useState } from "react";
import {
  Callout, Figure, Slider, Tex, Code, DataTable, Term,
  Analogy, Picture, Recap, Quiz, Stats, Choice, ImageSlot,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * The one small widget: the alpha-beta cost of a ring all-reduce.
 * Per-step latencies (alpha) are assumed round numbers, labelled as such.
 * ------------------------------------------------------------------------- */
const LINKS = {
  nvlink: { label: "NVLink (H100)", beta: 450, alpha: 1.5 },
  pcie: { label: "PCIe Gen5", beta: 64, alpha: 3 },
  ib: { label: "InfiniBand 400 Gb/s", beta: 50, alpha: 5 },
} as const;
type LinkId = keyof typeof LINKS;

function fmtBytes(b: number) {
  if (b >= 1 << 30) return `${(b / (1 << 30)).toFixed(1)} GiB`;
  if (b >= 1 << 20) return `${(b / (1 << 20)).toFixed(1)} MiB`;
  if (b >= 1024) return `${(b / 1024).toFixed(0)} KiB`;
  return `${b.toFixed(0)} B`;
}
function fmtTime(us: number) {
  if (us >= 1000) return `${(us / 1000).toFixed(2)} ms`;
  return `${us.toFixed(us < 10 ? 2 : 1)} µs`;
}

function AlphaBeta() {
  const [exp, setExp] = useState(17); // 2^17 B = 128 KiB, a decode-sized message
  const [n, setN] = useState(8);
  const [link, setLink] = useState<LinkId>("nvlink");
  const L = LINKS[link];
  const S = 2 ** exp;
  const lat = 2 * (n - 1) * L.alpha; // µs
  const bw = ((2 * (n - 1)) / n) * S / (L.beta * 1e9) * 1e6; // µs
  const crossover = n * L.alpha * 1e-6 * L.beta * 1e9; // bytes
  const latShare = lat / (lat + bw);
  return (
    <div>
      <Choice value={link} onChange={setLink} options={(Object.keys(LINKS) as LinkId[]).map((k) => ({ value: k, label: LINKS[k].label }))} />
      <div className="mt-3 space-y-2">
        <Slider label="Message size per GPU" value={exp} min={10} max={32} onChange={setExp} format={(v) => fmtBytes(2 ** v)} />
        <Slider label="GPUs in the ring" value={n} min={2} max={64} onChange={setN} />
      </div>
      <Stats items={[
        ["Latency term 2(N−1)α", fmtTime(lat)],
        ["Bandwidth term", fmtTime(bw)],
        ["Total", fmtTime(lat + bw)],
        ["Dominated by", latShare > 0.5 ? `latency (${(latShare * 100).toFixed(0)}%)` : `bandwidth (${((1 - latShare) * 100).toFixed(0)}%)`],
        ["Crossover size N·α·β", fmtBytes(crossover)],
      ]} />
      <p className="mt-2 font-sans text-xs text-muted">
        Assumed per-step latency α: {LINKS.nvlink.alpha} µs on NVLink, {LINKS.pcie.alpha} µs on PCIe, {LINKS.ib.alpha} µs on InfiniBand (round numbers for illustration).
        Bandwidth β is the per-direction peak; real transfers reach roughly 80–90% of it.
      </p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Llama 3 70B split across eight GPUs has a strange rhythm. Each GPU works on its own slice of a layer, and then all eight stop and do the same
        thing: each holds a vector of 8,192 partial sums, and each needs the <em>total</em> of all eight vectors before it can go on. Then the next layer,
        and the same again. That happens 160 times for every token the model writes.
      </p>
      <p>
        In <em>NVLink, NVSwitch and MIG</em> you met the wires. This chapter is about the conversations that run over them. Group conversations
        like “everyone add up your vectors and everyone get the answer” are called <strong>collectives</strong>, and almost every multi-GPU trick in the
        rest of this part is built from four or five of them. You will learn what each one does with a toy example you can check by hand, how the
        classic <strong>ring</strong> algorithm makes the most common one fast, a two-term formula that predicts how long any collective takes, why the
        small messages of decode behave completely differently from the big messages of training, and what NVIDIA’s library <strong>NCCL</strong> does under the hood.
      </p>

      <h2>Talking as a group</h2>
      <p>
        The simplest way for two GPUs to exchange data is <strong>point-to-point</strong>: GPU 0 calls <code>send</code>, GPU 1 calls <code>recv</code>,
        and a buffer moves from one to the other. That is enough for a pipeline, where each stage hands its result to the next one.
      </p>
      <p>
        A <strong>collective</strong> is different: every GPU in a group calls the same operation at the same time, each one puts something in, and each
        one gets something out. The group is fixed in advance and every member is numbered; that number is its <strong>rank</strong> (rank 0, rank 1, …).
        Because the library sees the whole group at once, it can choose a clever route for the data instead of letting everyone shout at once.
      </p>
      <p>
        We will use one tiny example through the whole chapter. Four GPUs, called A, B, C and D, each hold a vector of four numbers:
      </p>
      <DataTable
        head={["GPU", "Its vector", ""]}
        rows={[
          ["A", "[1, 2, 3, 4]", "ones"],
          ["B", "[10, 20, 30, 40]", "tens"],
          ["C", "[100, 200, 300, 400]", "hundreds"],
          ["D", "[1000, 2000, 3000, 4000]", "thousands"],
        ]}
      />
      <p>
        The numbers are chosen so you can always read off who contributed: <code>3303</code> means “D’s and A’s third numbers have been added, B’s and
        C’s have not”. The sum of all four vectors is <code>[1111, 2222, 3333, 4444]</code>.
      </p>

      <h2>Five collectives and where inference uses them</h2>
      <p>Here is what each collective does to the toy vectors. “Reduce” means combine element by element, almost always by adding.</p>
      <DataTable
        head={["Collective", "What each GPU ends up with", "In inference"]}
        rows={[
          [<strong key="b">Broadcast</strong>, "A copy of one rank’s vector (say A’s [1, 2, 3, 4]) on every GPU", "Rank 0 sends the batch’s token ids or scheduling decisions to the other workers"],
          [<strong key="ag">All-gather</strong>, "Everyone’s pieces glued together: if A holds [1], B holds [20], C holds [300], D holds [4000], all end with [1, 20, 300, 4000]", "Assembling a vocabulary-split output layer into full logits"],
          [<strong key="rs">Reduce-scatter</strong>, "One quarter of the sum each: A gets [1111], B gets [2222], C gets [3333], D gets [4444]", "Sequence-parallel variants of tensor parallelism; half of a ring all-reduce"],
          [<strong key="ar">All-reduce</strong>, "The whole sum [1111, 2222, 3333, 4444] on every GPU", "Tensor parallelism: twice per transformer layer"],
          [<strong key="a2a">All-to-all</strong>, "A different piece from every GPU: A’s k-th number goes to the k-th GPU, and so on, like transposing a 4×4 table", "Expert parallelism: sending tokens to the GPUs that hold their experts, and back"],
        ]}
      />
      <ImageSlot
        id="collectives-five-panels"
        title="The five collectives on four GPUs, before and after"
        brief={<>Five small panels side by side (or a 2-3 grid). Each panel shows four GPUs (A, B, C, D) as short rows of four cells, left column “before”, right column “after”, with an arrow between. Use the toy numbers: A = [1,2,3,4], B = [10,20,30,40], C = [100,200,300,400], D = [1000,2000,3000,4000]. Broadcast: after, every row is [1,2,3,4]. All-gather: before, each GPU has one cell (1, 20, 300, 4000), after every row is [1,20,300,4000]. Reduce-scatter: after, A has only [1111], B [2222], C [3333], D [4444]. All-reduce: after, every row is [1111,2222,3333,4444]. All-to-all: before rows are the four vectors, after the table is transposed (A gets [1,10,100,1000], B gets [2,20,200,2000]…). Colour summed cells sage, copied cells blue. The reader should notice that all-reduce is “reduce-scatter, then all-gather”.</>}
      />
      <p>
        Look at the reduce-scatter and the all-gather rows together. If every GPU first gets one quarter of the sum (reduce-scatter) and then everyone
        shares their quarter (all-gather), every GPU ends up with the whole sum. So
      </p>
      <Tex block>{"\\text{all-reduce} = \\text{reduce-scatter} + \\text{all-gather}"}</Tex>
      <p>
        That identity is not a curiosity. It is exactly how the fastest all-reduce algorithm works, and it is why engines sometimes replace one
        all-reduce with its two halves and do useful work in between.
      </p>
      <Quiz
        q="An MoE layer must send each token to whichever GPU holds the expert the router picked, and different tokens go to different GPUs. Which collective is that?"
        choices={["All-reduce", "Broadcast", "All-to-all", "All-gather"]}
        answer={2}
        explain="Every GPU has a different set of tokens for every other GPU, so each pair exchanges a different piece: that is all-to-all. All-gather would send the same data to everyone; all-reduce would add the tokens together, which makes no sense for routing."
      />

      <h2>The obvious all-reduce, and why it is slow</h2>
      <p>
        Since all-reduce is the workhorse, start there. The obvious way: everybody sends their vector to A, A adds them up, and A sends the total back to
        everybody. Count the traffic. With <Tex>{"N"}</Tex> GPUs and a vector of <Tex>{"S"}</Tex> bytes, A has to receive <Tex>{"(N-1)\\,S"}</Tex> bytes and then
        send <Tex>{"(N-1)\\,S"}</Tex> bytes. Everyone else sends and receives only <Tex>{"S"}</Tex>, and spends most of the time waiting.
      </p>
      <p>
        Put numbers on it with a big message, the kind training produces: eight H100s, 1 GB each, NVLink at about 450 GB/s each way per GPU. A must take
        in 7 GB, which takes about 15.6 ms, and then push out 7 GB, another 15.6 ms: about 31 ms in total. Meanwhile seven of the eight GPUs’ links sit almost idle.
        The bottleneck is not the wires in general; it is <em>one GPU’s</em> wires.
      </p>
      <ImageSlot
        id="naive-star-allreduce"
        title="The naive all-reduce: one GPU becomes the bottleneck"
        brief={<>Eight GPU boxes in a circle with GPU A in the centre (a star). Phase 1: seven thick arrows pointing into A, labelled “7 × 1 GB in”. Phase 2: seven arrows pointing out, “7 × 1 GB out”. Show A’s link drawn red/clay and overloaded, the other GPUs’ links thin and grey (“mostly idle”). A small time bar underneath: 15.6 ms in + 15.6 ms out ≈ 31 ms at 450 GB/s. The reader should notice that only one GPU’s links are busy.</>}
      />

      <h2>Ring all-reduce, step by step</h2>
      <p>
        The fix is to make <em>every</em> link busy all the time. Arrange the GPUs in a ring, A → B → C → D → A, where each GPU sends only to its right-hand
        neighbour and receives only from its left. Then cut every vector into <Tex>{"N"}</Tex> chunks; with four GPUs that is four chunks of one number each.
        The algorithm has two phases, and you already know their names.
      </p>
      <h3>Phase 1: reduce-scatter</h3>
      <p>
        In every round, each GPU sends one chunk to its right neighbour, and the neighbour <em>adds</em> it to its own copy of that chunk. The trick is
        which chunk: in round 1, GPU number <Tex>{"g"}</Tex> sends chunk <Tex>{"g"}</Tex>; in each later round it forwards the chunk it just received. Follow the numbers:
      </p>
      <DataTable
        head={["", "chunk 1", "chunk 2", "chunk 3", "chunk 4"]}
        rows={[
          [<strong key="s">Start</strong>, "", "", "", ""],
          ["A", "1", "2", "3", "4"],
          ["B", "10", "20", "30", "40"],
          ["C", "100", "200", "300", "400"],
          ["D", "1000", "2000", "3000", "4000"],
          [<strong key="r1">After round 1</strong>, "A→B sends chunk 1", "B→C sends chunk 2", "C→D sends chunk 3", "D→A sends chunk 4"],
          ["A", "1", "2", "3", <strong key="x">4004</strong>],
          ["B", <strong key="x">11</strong>, "20", "30", "40"],
          ["C", "100", <strong key="x">220</strong>, "300", "400"],
          ["D", "1000", "2000", <strong key="x">3300</strong>, "4000"],
          [<strong key="r2">After round 2</strong>, "", "", "", ""],
          ["A", "1", "2", <strong key="x">3303</strong>, "4004"],
          ["B", "11", "20", "30", <strong key="x">4044</strong>],
          ["C", <strong key="x">111</strong>, "220", "300", "400"],
          ["D", "1000", <strong key="x">2220</strong>, "3300", "4000"],
          [<strong key="r3">After round 3</strong>, "", "", "", ""],
          ["A", "1", <strong key="x">2222 ✓</strong>, "3303", "4004"],
          ["B", "11", "20", <strong key="x">3333 ✓</strong>, "4044"],
          ["C", "111", "220", "300", <strong key="x">4444 ✓</strong>],
          ["D", <strong key="x">1111 ✓</strong>, "2220", "3300", "4000"],
        ]}
      />
      <p>
        After <Tex>{"N-1 = 3"}</Tex> rounds, each GPU owns one chunk that holds the complete sum (four digits all filled in): A has 2222, B has 3333, C has 4444,
        D has 1111. That is a reduce-scatter. Notice that in every round all four links carried one chunk at the same time. Nobody waited.
      </p>
      <h3>Phase 2: all-gather</h3>
      <p>
        Now the finished chunks travel around the ring the same way, but the receiver <em>overwrites</em> instead of adding. Round 4: A sends 2222 to B,
        B sends 3333 to C, C sends 4444 to D, D sends 1111 to A. Two more rounds and every GPU holds <code>[1111, 2222, 3333, 4444]</code>. The all-reduce
        is done after <Tex>{"2(N-1) = 6"}</Tex> rounds.
      </p>
      <ImageSlot
        id="ring-allreduce-rounds"
        title="Ring all-reduce on four GPUs: six rounds"
        brief={<>A strip of seven small frames (start, three reduce-scatter rounds, three all-gather rounds). In each frame, four GPUs sit on a ring A→B→C→D→A, each drawn as a row of four cells with the toy numbers from the table above (e.g. after round 1: A [1,2,3,4004], B [11,20,30,40]…). One arrow per link per round, each carrying exactly one chunk, all four arrows lit at once. Cells holding a complete sum (1111, 2222, 3333, 4444) are filled sage; partial sums light blue. The reader should notice that every link is busy in every round and that after round 3 each GPU owns one finished chunk.</>}
      />
      <Analogy title="Four clerks tallying four columns">
        <p>
          Four clerks sit around a round table, each with a tally sheet of four columns. Every minute, each clerk tears off one column, passes it to the
          right, and adds the column they receive onto their own. After three minutes each clerk holds one column with everyone’s votes added in.
          Then they pass the finished columns around for three more minutes so everyone has a full copy. No clerk ever has a pile of sheets on their desk;
          everyone passes and receives one strip at a time. The analogy holds well: the clerks are GPUs, the strips are chunks, and the table is the ring.
        </p>
      </Analogy>

      <h3>Why the ring is so good</h3>
      <p>
        Count what one GPU sends. In each of the <Tex>{"2(N-1)"}</Tex> rounds it sends one chunk of size <Tex>{"S/N"}</Tex>, so in total
      </p>
      <Tex block>{"\\text{bytes sent per GPU} = 2\\,\\frac{N-1}{N}\\,S"}</Tex>
      <p>
        For our 1 GB on eight H100s, that is 1.75 GB per GPU, about 3.9 ms at 450 GB/s, against 31 ms for the naive version: eight times faster, on the
        same wires. Even better, the amount hardly depends on <Tex>{"N"}</Tex>: it approaches <Tex>{"2S"}</Tex> whether you have 8 GPUs or 800. One can prove no
        all-reduce over point-to-point links can send less, because every GPU must at least send out its own data and receive everyone else’s
        contribution to the parts it ends up with. The ring is <strong>bandwidth-optimal</strong>.
      </p>
      <p>
        It has one weakness, and it is the one that matters most for inference: it takes <Tex>{"2(N-1)"}</Tex> rounds, one after another, and each round pays
        a fixed start-up cost no matter how small the chunk.
      </p>

      <h2>A two-term formula for any collective</h2>
      <p>
        Every message pays two prices. A fixed <strong>latency</strong> <Tex>{"\\alpha"}</Tex>: the time to launch the step, cross the switch and tell the receiver
        that data has arrived, even if the message is one byte. And a <strong>bandwidth</strong> price: bytes divided by the link speed <Tex>{"\\beta"}</Tex>.
        This is called the <Term tip="A simple model of communication time: each message costs a fixed latency α plus its size divided by the bandwidth β.">alpha-beta model</Term>.
        For a ring all-reduce:
      </p>
      <Tex block>{"T \\approx \\underbrace{2(N-1)\\,\\alpha}_{\\text{latency}} \\; + \\; \\underbrace{2\\,\\frac{N-1}{N}\\,\\frac{S}{\\beta}}_{\\text{bandwidth}}"}</Tex>
      <p>
        Now compare two messages on eight H100s, using an assumed <Tex>{"\\alpha \\approx 1.5"}</Tex> µs per step on NVLink.
      </p>
      <ul>
        <li>
          <strong>Training</strong>, 1 GB of gradients: latency term 14 × 1.5 µs = 21 µs; bandwidth term 3.9 ms. Latency is half a percent.
          This message is <strong>bandwidth-bound</strong>.
        </li>
        <li>
          <strong>Decode</strong> with tensor parallelism, Llama 3 70B, 8 requests in the batch: each all-reduce carries 8 tokens × 8,192 values × 2 bytes
          = 128 KiB. Bandwidth term: 1.75 × 128 KiB ÷ 450 GB/s ≈ 0.5 µs. Latency term: still 21 µs. Latency is 97% of the time.
          This message is <strong>latency-bound</strong>.
        </li>
      </ul>
      <p>
        Where is the crossover? Setting the two terms equal gives a size <Tex>{"S^{*} = N\\,\\alpha\\,\\beta"}</Tex>. With eight GPUs, 1.5 µs and 450 GB/s,
        that is about 5 MB. Below it, making the link faster barely helps; you have to cut the number of steps or the cost of each step.
        Try it with different links and message sizes:
      </p>
      <Figure caption="Start at 128 KiB (a decode step) on NVLink: latency is almost all of the time. Drag the size up to 1 GiB (a training gradient bucket) and watch bandwidth take over. Then raise the GPU count and notice that only the latency term grows.">
        <AlphaBeta />
      </Figure>
      <ImageSlot
        id="alpha-beta-two-regimes"
        title="Time of an all-reduce against message size: two regimes"
        brief={<>A log-log plot. X axis: message size from 1 KiB to 1 GiB. Y axis: time from 1 µs to 10 ms. One curve for a ring all-reduce on 8 GPUs over NVLink: flat at about 21 µs on the left (labelled “latency-bound: 2(N−1)α”), bending at about 5 MB (mark the knee “S* = N·α·β”), then rising as a straight 45° line on the right (“bandwidth-bound: ≈ 2S/β”). Mark two dots: “decode TP all-reduce, 128 KiB” on the flat part (ochre) and “training gradient bucket, 1 GB” on the slope (blue). A second, lower-flat curve labelled “fewer steps (one-shot, NVLS)” that joins the ring curve on the right would be a bonus. The reader should notice that decode lives on the flat part, where bandwidth does not matter.</>}
      />
      <Callout>
        Collectives live in two regimes. Big messages (training gradients, prefill activations) are limited by bandwidth, and the ring is ideal for them.
        Small messages (decode activations) are limited by the number of steps and the fixed cost of each, so inference engines care more about
        latency than about link speed.
      </Callout>

      <h2>Inside NCCL</h2>
      <p>
        Nobody writes these algorithms by hand. On NVIDIA GPUs the standard library is <strong>NCCL</strong> (NVIDIA Collective Communications Library,
        pronounced “nickel”); AMD’s equivalent is RCCL, which keeps the same interface. PyTorch’s <code>torch.distributed</code>, vLLM, SGLang and
        TensorRT-LLM all call it. The interface is small: create a <strong>communicator</strong> (the group of ranks), then call a collective on a buffer and a
        CUDA stream.
      </p>
      <Code title="NCCL in C, and the same all-reduce from PyTorch">{`// C / CUDA: every rank runs this with its own rank number
ncclComm_t comm;
ncclCommInitRank(&comm, nRanks, uniqueId, myRank);      // join the group
ncclAllReduce(sendbuf, recvbuf, count, ncclBfloat16,    // add up 'count' BF16 values
              ncclSum, comm, stream);                   // queued on a CUDA stream, like a kernel

# Python: torch.distributed wraps the same call
import torch.distributed as dist
dist.init_process_group("nccl")
dist.all_reduce(partial_sums, op=dist.ReduceOp.SUM)     # in place, on the GPU`}</Code>
      <p>
        Two details matter for what follows. First, a collective is queued on a CUDA stream exactly like a kernel, and in fact it <em>is</em> a kernel: NCCL
        runs its copy-and-add loops on the GPU’s own SMs, a few thread blocks per <Term tip="NCCL splits a collective into several parallel 'channels', each driven by one thread block and using its own share of the links.">channel</Term>.
        Communication therefore borrows some compute. Second, NCCL decides <em>how</em> to run each call on its own, after reading the machine’s topology
        (which GPUs share NVLink, which PCIe switch, which network card is closest) when the communicator is created.
      </p>
      <h3>Algorithms: ring, tree and in-switch</h3>
      <DataTable
        head={["Algorithm", "Idea", "Steps for N GPUs", "Good for"]}
        rows={[
          ["Ring", "The algorithm above", "2(N−1)", "Large messages; bandwidth-optimal"],
          ["Tree", "Reduce up a binary tree, broadcast back down (NCCL uses two trees at once so every link stays busy)", "about 2 log₂N", "Many GPUs across servers, small and medium messages"],
          ["NVLS", "NVLink SHARP: GPUs send data into the NVSwitch, which adds it up and sends the sum back", "about 2 (to the switch and back)", "Inside an H100/B200 NVSwitch domain"],
          ["CollNet", "The same idea inside InfiniBand switches (SHARP)", "few", "Large clusters with SHARP-capable switches"],
        ]}
      />
      <p>
        NVLS deserves a second look, because it breaks the ring’s rule. In a ring every GPU sends about <Tex>{"2S"}</Tex>. With the switch doing the adding,
        each GPU sends its <Tex>{"S"}</Tex> bytes once and receives the result once. NVIDIA says this cuts the memory operations of an all-reduce from about
        <Tex>{" 4N "}</Tex> to <Tex>{"2N+2"}</Tex>, roughly half, and quotes about 450 GB/s of reduction bandwidth for an 8-GPU H100 system. It also needs
        far fewer steps, which helps the small messages too.
      </p>
      <ImageSlot
        id="ring-tree-nvls"
        title="Three ways NCCL can route one all-reduce"
        brief={<>Three panels with the same eight GPUs. (1) Ring: GPUs on a circle, one arrow from each to its neighbour, caption “2(N−1) = 14 steps, each GPU sends ≈ 2S”. (2) Tree: GPUs as a binary tree, arrows going up (reduce, sage) then down (broadcast, blue), caption “≈ 2·log₂8 = 6 steps”. (3) NVLS: GPUs in a row, all connected to one NVSwitch box with a “+” sign inside; up-arrows labelled “S each”, down-arrows labelled “sum”, caption “≈ 2 steps, switch does the adding”. The reader should notice that the number of steps, the thing decode cares about, drops from left to right.</>}
      />
      <h3>Protocols: how a receiver knows data has arrived</h3>
      <p>
        Below the algorithm sits a <strong>protocol</strong>, which decides how the receiving GPU finds out a chunk is ready. NCCL has three. <strong>Simple</strong>{" "}
        moves big blocks and then sets a flag; it reaches full bandwidth but each handshake costs microseconds. <strong>LL</strong> (low latency) packs
        a flag into every 8-byte word, so the receiver can use data the moment it lands; half of every word is flag, so it gets only about half the bandwidth.
        <strong> LL128</strong> puts one flag in every 128-byte line, keeping low latency at most of the bandwidth on NVLink. NCCL picks the algorithm and
        protocol per call with a built-in cost model, which is the alpha-beta idea again.
      </p>
      <Code title="seeing (and overriding) NCCL's choices">{`$ NCCL_DEBUG=INFO python serve.py        # prints the topology, rings and trees NCCL built
$ NCCL_ALGO=Ring NCCL_PROTO=Simple ...    # force a choice, for experiments only`}</Code>

      <h2>Measuring a collective</h2>
      <p>
        The standard benchmark is <strong>nccl-tests</strong>. It runs a collective over a range of message sizes and prints two speeds for each.
        <strong> Algorithm bandwidth</strong> is simply <Tex>{"S"}</Tex> divided by the time. <strong>Bus bandwidth</strong> corrects for how much data the
        algorithm really has to move per GPU, so that it can be compared with the link’s peak: for all-reduce it is algorithm bandwidth × <Tex>{"2(N-1)/N"}</Tex>.
      </p>
      <Code title="all-reduce from 8 bytes to 8 GB on the 8 GPUs of one server">{`$ ./build/all_reduce_perf -b 8 -e 8G -f 2 -g 8
#  size(B)   count  type   redop    time(us)   algbw(GB/s)   busbw(GB/s)
#        8       2  float    sum       ...        ...            ...
#      ...
#  8589934592 ...                      ...        ...            ...`}</Code>
      <p>
        When you run it, you see the two regimes from the formula. For small sizes, the time column barely changes as the size doubles: that flat floor is the
        latency term, typically some microseconds to tens of microseconds within one server. For large sizes, the time doubles when the size doubles and the
        bus bandwidth levels off at a plateau below the link’s peak. The size where the time starts to climb is the crossover <Tex>{"S^{*}"}</Tex>. Inference
        engineers should read the left half of that table; training engineers read the right half.
      </p>

      <h2>Collectives in inference, and how engines make them faster</h2>
      <p>
        Put the pieces together. Every way of splitting a model across GPUs, which you will meet in the next three chapters, uses a particular collective
        with a particular message size:
      </p>
      <DataTable
        head={["Split", "Collective", "Per decode step (example)", "Message size"]}
        rows={[
          ["Tensor parallel, Llama 3 70B, 8 GPUs", "all-reduce", "160 (2 per layer × 80 layers)", "batch × 8,192 × 2 B = 16 KiB per token in the batch"],
          ["Pipeline parallel, 2 stages", "send / recv", "1 per stage boundary", "batch × 16 KiB"],
          ["Expert parallel, DeepSeek-V3", "all-to-all", "116 (2 per MoE layer × 58)", "each token’s 7,168 values, to up to 8 experts"],
          ["Vocabulary-split output layer", "all-gather (or gather)", "1", "batch × vocabulary slice"],
        ]}
      />
      <p>
        Almost all of these are small and frequent, so they sit on the flat, latency-bound part of the curve. That explains the tricks engines use:
      </p>
      <ul>
        <li>
          <strong>One-shot all-reduce.</strong> Inside one NVLink server, every GPU can read the other GPUs’ memory directly. So instead of 14 ring steps,
          each GPU writes its 128 KiB where the others can see it, waits once, then reads all seven peers’ vectors and adds them itself. It moves 7 × 128 KiB,
          about seven times the ring’s traffic, but at 450 GB/s that is only about 2 µs, and there is only one synchronisation instead of 14. vLLM and
          TensorRT-LLM ship such custom all-reduce kernels for small messages and fall back to NCCL for large ones; a <strong>two-shot</strong> variant
          (a reduce-scatter then an all-gather, each done in one step) covers the middle sizes. NCCL itself added symmetric-memory kernels in version 2.27 and
          reports up to 9× lower latency for small all-reduces.
        </li>
        <li>
          <strong>Fusion.</strong> After an all-reduce in a transformer always comes a residual add and an RMSNorm. Engines fuse the three into one kernel so
          the result is normalised while it arrives, saving a kernel launch and a round-trip to HBM (recall <em>Models as computational graphs</em>).
        </li>
        <li>
          <strong>CUDA graphs.</strong> NCCL calls can be captured inside a CUDA graph with the rest of the decode step, removing the CPU launch cost of 160
          separate calls (recall <em>Launch overhead and CUDA graphs</em>).
        </li>
        <li>
          <strong>Overlap.</strong> Communication that runs while the GPU computes something else costs nothing. In training, gradient all-reduces overlap
          with the backward pass. In decode it is harder, because each layer needs the previous all-reduce’s result; engines split the batch in two so one
          half communicates while the other computes, as you will see in <em>Serving MoE</em>.
        </li>
      </ul>
      <ImageSlot
        id="one-shot-vs-ring"
        title="Ring versus one-shot all-reduce for a small decode message"
        brief={<>Two timelines for 8 GPUs and a 128 KiB message. Top, “ring”: 14 short, equal steps in a row, each a tiny data sliver (0.04 µs) next to a big latency block (1.5 µs), total ≈ 21 µs. Bottom, “one-shot”: one synchronisation block, then one wider data block (7 × 128 KiB ≈ 2 µs) where every GPU reads all seven peers at once, total a few µs. Draw latency blocks ochre and data blocks blue. Under the bottom bar: “7× more bytes, 14× fewer steps”. The reader should notice that for small messages, fewer steps beat fewer bytes.</>}
      />
      <Picture>
        <p>
          Picture every collective as a number of rounds, each with a fixed toll at the gate and a road whose width sets how fast the cargo moves. Big cargo
          (training) cares about the width of the road, so you use the ring, which keeps every road full. Small cargo (decode) is mostly paying tolls, so you
          want as few gates as possible: one-shot kernels, trees, or a switch that does the adding for you.
        </p>
      </Picture>
      <Quiz
        q="You double the NVLink bandwidth of a server that runs Llama 3 70B decode with tensor parallelism at batch 8. What happens to the time spent in all-reduces?"
        choices={[
          "It halves, because all-reduce is bandwidth-bound",
          "It barely changes, because 128 KiB messages are dominated by per-step latency",
          "It doubles, because more bandwidth means more steps",
          "It disappears, because NVLink is faster than HBM",
        ]}
        answer={1}
        explain="With 128 KiB per all-reduce the bandwidth term is well under a microsecond while the latency term is tens of microseconds. Doubling β halves the tiny part. To speed this up you need fewer or cheaper steps: one-shot kernels, NVLS, fusion, CUDA graphs."
      />

      <Recap items={[
        <>A collective is a group operation that every rank calls together; inference mainly uses all-reduce (tensor parallel), all-to-all (expert parallel), all-gather and broadcast.</>,
        <>All-reduce = reduce-scatter + all-gather, and the ring algorithm does exactly that in 2(N−1) rounds with every link busy.</>,
        <>The ring sends about 2S bytes per GPU regardless of N, which is the minimum: it is bandwidth-optimal.</>,
        <>Time ≈ 2(N−1)α + 2(N−1)/N · S/β: big messages are bandwidth-bound, small ones (decode, around 100 KiB) are latency-bound, with the crossover near N·α·β.</>,
        <>NCCL picks ring, tree or in-switch (NVLS) algorithms and LL, LL128 or Simple protocols per call; inference engines add one-shot kernels, fusion and CUDA graphs to cut the latency of small all-reduces.</>,
      ]} />
      <p>Next: <em>Tensor parallelism</em>, where you split every layer of a model across GPUs and see exactly where those 160 all-reduces per token come from.</p>
    </>
  );
}
