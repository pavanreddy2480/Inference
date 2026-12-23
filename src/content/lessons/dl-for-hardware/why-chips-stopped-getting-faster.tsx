"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Svg, Label, Tex, palette, DataTable,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars,
} from "@/components/kit";
import { TwoLaws, DarkSilicon } from "@/components/figures/basics";
import { Picture3D } from "@/components/kit/picture3d";

/* ----------------------------------------------------------------------------
 * 1. Dynamic power: N gates, C, V, f.
 * ------------------------------------------------------------------------- */
function PowerCalc() {
  const [v, setV] = useState(1);
  const [f, setF] = useState(3);
  const power = 0.1 * 1e9 * 1e-15 * v * v * f * 1e9;
  const base = 300;
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Voltage" value={v} min={0.6} max={1.4} step={0.05} onChange={setV} format={(x) => `${x.toFixed(2)} V`} />
        <Slider label="Clock" value={f} min={1} max={6} step={0.1} onChange={setF} format={(x) => `${x.toFixed(1)} GHz`} />
      </div>
      <div className="mt-4">
        <Bars max={1200} format={(x) => `${x.toFixed(0)} W`} items={[
          { label: "This chip", value: power, tone: power > 350 ? "clay" : "sage" },
          { label: "Starting point: 1.00 V, 3.0 GHz", value: base, tone: "blue" },
        ]} />
      </div>
      <Stats items={[
        ["Energy per switch", `${(v * v).toFixed(2)} fJ`],
        ["Speed vs start", `${(f / 3).toFixed(2)}×`],
        ["Power vs start", `${(power / base).toFixed(2)}×`],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Shrinking, with and without the voltage following.
 * ------------------------------------------------------------------------- */
type Mode = "dennard" | "frozen" | "slow";
function ShrinkLab() {
  const [g, setG] = useState(0);
  const [mode, setMode] = useState<Mode>("dennard");
  const s = Math.pow(0.7, g);
  const n = 1 / (s * s), volt = mode === "dennard" ? s : 1, clock = mode === "slow" ? 1 : 1 / s;
  const density = n * s * volt * volt * clock;
  const cols = Math.round(1 / s);
  return (
    <div>
      <Choice value={mode} onChange={setMode} options={[
        { value: "dennard", label: "Voltage shrinks too" }, { value: "frozen", label: "Voltage stuck" }, { value: "slow", label: "Voltage and clock stuck" },
      ]} />
      <Svg w={560} h={214} label="A fixed patch of silicon holding more and smaller transistors each generation, with its heat shown beside it">
        <Label x={110} y={18} size={13} tone="ink" bold>the same patch of silicon</Label>
        <rect x={34} y={30} width={152} height={152} rx={8} fill={palette.sunken} stroke={palette.line} />
        {Array.from({ length: cols * cols }).map((_, i) => {
          const c = 150 / cols;
          return <motion.rect key={`${cols}-${i}`} x={+(35 + (i % cols) * c + 2).toFixed(1)} y={+(31 + Math.floor(i / cols) * c + 2).toFixed(1)} width={+(c - 4).toFixed(1)} height={+(c - 4).toFixed(1)} rx={3}
            fill={palette.blue} initial={{ opacity: 0 }} animate={{ opacity: 0.55 }} />;
        })}
        <Label x={110} y={202} size={12}>one transistor: {(100 * s).toFixed(0)}% of its first width</Label>
        <Label x={390} y={18} size={13} tone="ink" bold>heat from that patch</Label>
        <rect x={250} y={86} width={280} height={34} rx={8} fill={palette.sunken} stroke={palette.line} />
        <motion.rect x={250} y={86} height={34} rx={8} fill={density > 1.05 ? palette.clay : palette.sage} fillOpacity={0.65} initial={false} animate={{ width: Math.min(280, 280 * density / 16) }} />
        <line x1={250 + 280 / 16} y1={76} x2={250 + 280 / 16} y2={130} stroke={palette.ink} strokeWidth={1.5} />
        <Label x={274} y={70} size={12} tone="ink">what cooling can carry</Label>
        <Label x={390} y={152} size={16} tone={density > 1.05 ? "clay" : "sage"} bold>{density.toFixed(1)}×</Label>
        <Label x={390} y={174} size={12}>{density > 1.05 ? "too hot to run flat out" : "same heat as before"}</Label>
      </Svg>
      <Slider label="Generations of shrink" value={g} min={0} max={4} onChange={setG} />
      <Stats items={[
        ["Transistors", `${n.toFixed(1)}×`], ["Clock", `${clock.toFixed(1)}×`], ["Voltage", `${volt.toFixed(2)}×`], ["Heat per area", `${density.toFixed(1)}×`],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Leakage grows ten-fold for every ~90 mV of threshold.
 * ------------------------------------------------------------------------- */
function Leak() {
  const [mv, setMv] = useState(400);
  const leak = Math.pow(10, (400 - mv) / 90);
  const drops = Math.min(60, Math.max(1, Math.round(leak / 10)));
  const y = +(150 - (mv / 450) * 110).toFixed(1);
  return (
    <div>
      <Svg w={560} h={190} label="A tap whose threshold barrier gets lower; the lower the barrier, the more current leaks over it">
        <rect x={20} y={40} width={200} height={112} rx={6} fill={palette.blue} fillOpacity={0.35} />
        <Label x={120} y={100} size={13} tone="ink" bold>charge waiting</Label>
        <motion.rect x={222} width={26} fill={palette.ochre} fillOpacity={0.8} initial={false} animate={{ y, height: 152 - y }} />
        <Label x={235} y={172} size={12} tone="ochre" bold>threshold barrier</Label>
        <line x1={20} y1={152} x2={540} y2={152} stroke={palette.line} strokeWidth={1.5} />
        {Array.from({ length: drops }).map((_, i) => (
          <motion.circle key={i} cx={268 + (i % 15) * 18} cy={142 - Math.floor(i / 15) * 18} r={5} fill={palette.clay} initial={{ opacity: 0 }} animate={{ opacity: 0.8 }} />
        ))}
        <Label x={394} y={34} size={13} tone="ink" bold>current leaking while &quot;off&quot;</Label>
        <Label x={394} y={56} size={14} tone="clay" bold>{leak < 10 ? leak.toFixed(1) : Math.round(leak).toLocaleString("en-US")}×</Label>
      </Svg>
      <Slider label="Threshold voltage" value={mv} min={150} max={400} step={10} onChange={setMv} format={(x) => `${(x / 1000).toFixed(2)} V`} />
      <p className="mt-2 text-center text-sm text-soft">Leakage relative to a 0.40 V threshold, using a rule of ten times more leakage per 0.09 V.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. A fixed power budget shared by n cores. V tracks f until it hits a floor.
 * ------------------------------------------------------------------------- */
function share(n: number) {
  const floor = 0.6;
  let f = Math.pow(n, -1 / 3);
  if (f < floor) f = 1 / (n * floor * floor);
  return { f, v: Math.max(floor, f), t: n * f };
}
function CoresVsClock() {
  const [n, setN] = useState(1);
  const { f, v, t } = share(n);
  return (
    <div>
      <div className="grid grid-cols-8 gap-1.5" aria-label={`${n} cores, each at ${(f * 100).toFixed(0)} percent of full clock`}>
        {Array.from({ length: 16 }).map((_, i) => (
          <div key={i} className="relative h-14 overflow-hidden rounded-lg border border-line bg-sunken">
            {i < n && <motion.div className="absolute inset-x-0 bottom-0" style={{ background: palette.clay, opacity: 0.65 }} initial={false} animate={{ height: `${f * 100}%` }} />}
          </div>
        ))}
      </div>
      <p className="mb-3 mt-1 text-center text-xs text-muted">Each box is one core. The fill is its clock speed. All chips here use the same total power.</p>
      <Slider label="Cores" value={n} min={1} max={16} onChange={setN} />
      <Stats items={[["Clock per core", `${(f * 100).toFixed(0)}%`], ["Voltage", `${(v * 100).toFixed(0)}%`], ["Total power", "100%"], ["Total work", `${t.toFixed(2)}×`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Sharing one instruction's overhead across many lanes.
 * ------------------------------------------------------------------------- */
function Overhead() {
  const [e, setE] = useState(0);
  const lanes = 2 ** e, math = 4.6, over = 70 / lanes, tot = math + over;
  return (
    <div>
      <div className="flex h-12 overflow-hidden rounded-xl border border-line text-xs">
        <motion.div className="grid place-items-center overflow-hidden whitespace-nowrap" style={{ background: `color-mix(in srgb, ${palette.ochre} 40%, transparent)` }} initial={false} animate={{ width: `${(over / 74.6) * 100}%` }}>{over > 12 ? "running the instruction" : ""}</motion.div>
        <motion.div className="grid place-items-center overflow-hidden" style={{ background: `color-mix(in srgb, ${palette.clay} 60%, transparent)` }} initial={false} animate={{ width: `${(math / 74.6) * 100}%` }} />
      </div>
      <p className="mb-3 mt-1 text-xs text-muted">Energy for one multiply-add. Ochre is overhead, the terracotta sliver is the arithmetic itself.</p>
      <Slider label="Lanes per instruction" value={e} min={0} max={8} onChange={setE} format={(x) => `${2 ** x}`} />
      <Stats items={[["Energy per multiply-add", `${tot.toFixed(1)} pJ`], ["Spent on arithmetic", `${((math / tot) * 100).toFixed(0)}%`], ["Work per joule", `${(74.6 / tot).toFixed(1)}×`]]} />
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        The last chapter showed one wall: memory cannot keep up with the chef. This chapter is about a second wall, inside the chef. In 1994 a good desktop processor ticked about 100 million times a second. By the end of 2004 the fastest one ticked 3.8 billion times a second. If that had
        continued, your laptop would now run at well over a thousand gigahertz. Instead it runs at about 5, and an H100, one of the most powerful AI
        chips of its time, ticks at less than 2. Chips did not stop improving. They stopped improving <em>in that way</em>, and the reason is heat.
        This chapter explains what went wrong, because every AI chip in this course is an answer to it.
      </p>

      <h2>The years when software got faster by waiting</h2>
      <p>
        A chip is made of <strong>transistors</strong>, the tiny switches you met in <em>How a computer works</em>. Every couple of years, engineers
        learned to make each switch smaller. Two different things followed, and they are easy to mix up:
      </p>

      <Figure title="The count kept growing, the speed did not" caption="Follow the two lines past 2004."><TwoLaws /></Figure>
      <ul>
        <li><strong>Moore&apos;s law</strong> says that the <em>number</em> of transistors on a chip doubles about every two years. It is about counting.</li>
        <li><strong>Dennard scaling</strong> says that smaller transistors can also run <em>faster without making the chip hotter</em>. It is about heat, and it is named after Robert Dennard, whose team described it in 1974.</li>
      </ul>
      <p>
        For about thirty years both were true together. A program written in 1995 ran several times faster in 2000 without anyone touching it.
        Then, around 2005, the second one stopped. Transistors kept getting smaller, but they no longer came with free speed. To see why, we need
        to know what it costs to flip one switch.
      </p>

      <h2>What one flip costs</h2>
      <p>
        A wire inside a chip says &quot;1&quot; when it is filled with electric charge and &quot;0&quot; when it is empty. So each time a switch changes its
        mind, some charge must be poured in or thrown away. How much depends on two things.
      </p>
      <Analogy title="Filling and emptying a bucket">
        <p>
          Think of each wire as a bucket. Its width is the <strong>capacitance</strong> (C): how much charge it takes to raise the level. The height you
          fill it to is the <strong>voltage</strong> (V). Filling a bucket twice as high costs four times the work: there is twice as much water, and it has to
          be pushed up twice as far. Every tick, millions of these buckets are filled and emptied, and the water is never reused. It leaves the chip as heat.
        </p>
      </Analogy>
      <p>One full fill-and-empty costs about C × V². Multiply by how many switches flip and how often, and you have the chip&apos;s power:</p>
      <Tex block>{"P = \\alpha \\, N \\, C \\, V^2 f"}</Tex>
      <p>
        Here <Tex>N</Tex> is the number of switches, <Tex>f</Tex> is the clock, and <Tex>{"\\alpha"}</Tex> is the share of switches that actually flip on a given tick.
        Try it with round numbers. Take 1 billion switches, 10% of them flipping each tick, 1 femtofarad each (a millionth of a billionth of a farad), at 1 volt and 3 GHz:
      </p>
      <Tex block>{"0.1 \\times 10^{9} \\times 10^{-15} \\times 1^2 \\times (3\\times10^{9}) = 300 \\text{ W}"}</Tex>
      <p>
        That is a small electric heater, squeezed into a square the size of a fingernail. Notice which letter is squared. Voltage is the strongest lever by far.
      </p>
      <Figure title="A faster clock needs more voltage and much more power" caption="Drag the voltage and the clock. Raising the clock alone costs power in proportion. Now raise the voltage with it, as a real chip must to switch faster, and watch the power run away. The chip is a made-up round-number example.">
        <PowerCalc />
      </Figure>

      <h2>Dennard&apos;s recipe: shrink everything at once</h2>
      <p>
        Suppose the next generation makes every transistor 0.7 times as wide and 0.7 times as long. Its area is 0.7 × 0.7 ≈ 0.5, so <strong>twice as many fit</strong> in
        the same space. Dennard&apos;s insight was that if you also lower the voltage by the same 0.7, everything works out:
      </p>
      <DataTable head={["Per transistor", "Changes by", "Why"]} rows={[
        ["Capacitance C", "0.7×", "a smaller bucket"],
        ["Voltage V", "0.7×", "we choose to lower it"],
        ["Clock f", "1.4×", "a smaller switch flips sooner (1 / 0.7)"],
        [<strong key="p">Power C V² f</strong>, <strong key="v">0.7 × 0.49 × 1.4 ≈ 0.5×</strong>, "half the heat per transistor"],
      ]} />
      <p>
        Half the heat each, twice as many of them: the patch of silicon gives off <strong>exactly the same heat</strong>, while doing twice as many things,
        1.4 times as often. That was the free lunch. Now see what happens when the voltage refuses to follow.
      </p>
      <Figure title="When voltage stopped falling, heat took over" caption="Shrink the transistors a few generations. With the voltage following, the heat never moves. Then switch to 'Voltage stuck': four generations give 17 times the heat from the same patch. Even with the clock held still, the heat still grows.">
        <ShrinkLab />
      </Figure>
      <Picture>
        <p>
          A patch of silicon is a crowded room with one air conditioner. For thirty years, each new crowd was twice as large but every person gave off half the
          heat. Then people stopped getting cooler, and the crowds kept growing.
        </p>
      </Picture>

      <h2>Why the voltage got stuck</h2>
      <p>
        A transistor has a <strong>threshold voltage</strong>: the push needed to turn it on. Below that, it is supposed to be off. To run a chip at a lower
        voltage and still switch quickly, you must lower the threshold too. That worked until the threshold got so low that &quot;off&quot; stopped meaning off.
      </p>
      <p>
        The trouble is that charge jiggles with heat. A few electrons always have enough energy to hop over the barrier. Lower the barrier a little and
        <em> far</em> more get over. Even an ideal transistor at room temperature leaks <strong>ten times more</strong> for every 0.06 volts you remove, and real ones are a
        little worse. This is set by temperature, not by size, so making the transistor smaller does not help at all.
      </p>
      <Figure title="A small drop in the threshold, a hundredfold leak" caption="Lower the threshold and watch the leak. Going from 0.40 V to 0.22 V, less than a fifth of a volt, leaks 100 times more current, and it leaks all day long, even when the chip is doing nothing.">
        <Leak />
      </Figure>
      <p>
        So designers faced a choice between two kinds of waste: a high voltage wastes energy on every flip, and a low threshold wastes energy all the time.
        The best balance stopped moving at a little under one volt. Voltage scaling slowed after the 130 nm generation of about 2001 and has crept
        down only slightly since.
      </p>

      <p>
        Engineers also attacked the leak itself, by changing the shape of the transistor. The more sides of the channel the gate can hold, the better it shuts off the current:
      </p>
      <Picture3D scene="transistors" title="Better switches wrap the gate around" caption="Drag to turn them, and go from left to right. The gate (ochre) touches more and more sides of the channel (blue), so less current slips past when the switch is off." />
      <h2>The power wall</h2>
      <p>
        The end came quickly. Intel had planned a chip called Tejas that would push clocks far higher, and cancelled it in May 2004. In October it cancelled the 4 GHz
        Pentium 4 as well, leaving 3.8 GHz as the top speed. From then on, its roadmap was about putting <em>two</em> processors on a chip instead of one faster one.
        This limit is called the <strong>power wall</strong>: a chip can only do as much work as the heat it can get rid of.
      </p>

      <Figure title="More switches than the chip can turn on" caption="Move through four chip generations. The dark part grows."><DarkSilicon /></Figure>
      <Callout kind="note" title="Dark silicon">
        One strange result is that a modern chip often holds more transistors than it can switch on at once. The part that must stay idle, or run slowly, is
        called <strong>dark silicon</strong>. It changes what silicon is worth: if you cannot use all of it at the same moment, you might as well fill some of it with
        units that are only used for one job but do that job very cheaply. Keep that thought.
      </Callout>

      <h2>Way out 1: many slow workers instead of one fast one</h2>
      <p>
        Power depends on V² × f, and near its normal range a chip needs more voltage to run faster. So speed is paid for about three times over: roughly,
        <strong> power grows with the cube of the clock</strong>. Read backwards, that is good news. Slow down a little and you save a lot.
      </p>
      <p>
        Take one core at full speed, using 1 unit of power. Now use two cores at 80% speed. Each uses 0.8 × 0.8 × 0.8 ≈ 0.51 units, so together they use
        about 1.02, the same as before. But together they do 2 × 0.8 = <strong>1.6 times the work</strong>.
      </p>
      <Figure title="Many slow cores beat one fast one" caption="Add cores while the total power stays fixed. Work climbs quickly at first. Notice that it stops climbing after about five cores: the voltage has reached its floor, and slowing down no longer saves enough. The floor of 60% is illustrative.">
        <CoresVsClock />
      </Figure>
      <p>
        This is why your phone has eight cores and why a GPU runs thousands of simple units at under 2 GHz. There is a condition attached, though. Two
        slower cooks only beat one fast cook if the meal can be split between them. Many programs cannot be split. Neural networks can, almost perfectly.
      </p>

      <h2>Way out 2: waste less energy per operation</h2>
      <p>
        The last figure shows a plateau. Once the voltage hits its floor, adding cores gives nothing: the same joules buy the same work. The only thing left is to
        make each operation <strong>need fewer joules</strong>. And there is a lot to save, because most of the energy in an ordinary processor is not spent on
        arithmetic at all.
      </p>
      <p>
        On a 45 nm chip, Mark Horowitz (2014) put one simple add instruction at about <strong>70 picojoules</strong>. The 32-bit integer add inside it takes 0.1. The
        rest goes on fetching the instruction, working out what it means, reading registers and keeping order. It is like sending a separate letter, with
        envelope and stamp, for every word you want to say.
      </p>
      <p>
        The fix is to put more words in each envelope. If one instruction starts 8 multiply-adds at once, the 70 pJ is shared by 8. If it starts 256, the overhead almost disappears.
      </p>
      <Figure title="Wide instructions share the overhead" caption="Widen the instruction. The arithmetic costs the same each time (4.6 pJ for a 32-bit floating-point multiply and add), but its share of the bill goes from 6% to over 90%. Simplified: it uses one overhead figure for every width and ignores memory.">
        <Overhead />
      </Figure>
      <p>
        That one idea, taken further and further, gives you the whole family of chips in this course: CPU instructions that work on many numbers at once, GPUs, the matrix units inside GPUs, and TPUs (Google&apos;s own AI chips), where a single instruction can start tens of thousands of multiply-adds. Each step gives up some freedom in what the chip can run and gets more work per joule in return.
      </p>
      <Callout>
        Since about 2005 a chip&apos;s speed limit has been its <strong>power budget</strong>. Performance = power × work per joule. The power is nearly fixed,
        so progress comes from more work per joule: run in parallel, share the overhead, use smaller numbers, and move data less.
      </Callout>

      <Callout kind="warn" title="What this picture leaves out">
        Transistors have improved in other ways since 2005, with new shapes and materials that leak less, so each generation still brings some gain in energy. Power
        limits have also gone up: AI chips now use 700 watts and more, with liquid cooling to match. And the cube rule is only a rule of thumb for the upper part of a
        chip&apos;s speed range. None of this brings back the old bargain.
      </Callout>

      <Quiz
        q="A new process makes transistors half the area, but the voltage and clock both stay the same. What happens to the heat from a fully busy chip of the same size?"
        choices={["It halves", "It stays the same", "It rises by about 1.4 times", "It doubles"]}
        answer={2}
        explain="There are twice as many transistors, and each has 0.7 times the capacitance, so 2 × 0.7 = 1.4. The heat still grows even without a faster clock, which is why some of the chip may have to stay idle."
      />
      <Quiz
        q="Why couldn't engineers keep lowering the voltage and carry on?"
        choices={[
          "Low voltages make wires melt",
          "A lower voltage needs a lower threshold, and then transistors leak heavily even when they are off",
          "Power stations cannot supply low voltages",
          "Lower voltage makes each flip cost more energy",
        ]}
        answer={1}
        explain="Leakage grows about ten-fold for each small step down in the threshold, and that sensitivity is set by temperature, not by the size of the transistor. Past a point, the leak costs more than the lower voltage saves."
      />

      <Recap items={[
        <>Moore&apos;s law (more transistors) and Dennard scaling (faster at the same heat) are different. The second ended around 2005.</>,
        <>Switching power is <Tex>{"\\alpha N C V^2 f"}</Tex>. Voltage counts twice, so it was the key to the free lunch.</>,
        <>Voltage got stuck near one volt because lowering the threshold makes &quot;off&quot; transistors leak exponentially more.</>,
        <>For the same power, two cores at 80% speed do about 1.6 times the work of one at full speed, if the work can be split.</>,
        <>Most of a simple instruction&apos;s energy is overhead. Sharing it over many operations is what GPUs, tensor cores and TPUs do.</>,
      ]} />
      <p>Next: <em>Doing many things at once</em>, the four ways hardware splits work up, and why AI suits all of them.</p>
    </>
  );
}
