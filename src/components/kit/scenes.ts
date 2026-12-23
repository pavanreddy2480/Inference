/** The words for every 3D picture. Each part is [marker, name, what it does]. Markers are placed by scripts/render3d. */
import type { StaticImageData } from "next/image";
import computer from "@/figures/computer.webp";
import computerAt from "@/figures/computer.json";
import transistors from "@/figures/transistors.webp";
import transistorsAt from "@/figures/transistors.json";
import transistorsFrames from "@/figures/transistors.frames.json";
import hero from "@/figures/hero.webp";
import heroAt from "@/figures/hero.json";
import close from "@/figures/close.webp";
import closeAt from "@/figures/close.json";
import server from "@/figures/server.webp";
import serverAt from "@/figures/server.json";
import rack from "@/figures/rack.webp";
import rackAt from "@/figures/rack.json";
import rackFrames from "@/figures/rack.frames.json";
import hall from "@/figures/hall.webp";
import hallAt from "@/figures/hall.json";
import coldplate from "@/figures/coldplate.webp";
import coldplateAt from "@/figures/coldplate.json";
import mi300x from "@/figures/mi300x.webp";
import mi300xAt from "@/figures/mi300x.json";
import mi300xFrames from "@/figures/mi300x.frames.json";
import wafer from "@/figures/wafer.webp";
import waferAt from "@/figures/wafer.json";
import soc from "@/figures/soc.webp";
import socAt from "@/figures/soc.json";
import dram from "@/figures/dram.webp";
import dramAt from "@/figures/dram.json";
import crossbar from "@/figures/crossbar.webp";
import crossbarAt from "@/figures/crossbar.json";
import photonic from "@/figures/photonic.webp";
import photonicAt from "@/figures/photonic.json";
import optics from "@/figures/optics.webp";
import opticsAt from "@/figures/optics.json";
import torus from "@/figures/torus.webp";
import torusAt from "@/figures/torus.json";
import torusFrames from "@/figures/torus.frames.json";
import kvcache from "@/figures/kvcache.webp";
import kvcacheAt from "@/figures/kvcache.json";
import kvcacheFrames from "@/figures/kvcache.frames.json";
import rounding from "@/figures/rounding.webp";
import roundingAt from "@/figures/rounding.json";
import roundingFrames from "@/figures/rounding.frames.json";
import systolic from "@/figures/systolic.webp";
import systolicAt from "@/figures/systolic.json";
import systolicFrames from "@/figures/systolic.frames.json";
import matcube from "@/figures/matcube.webp";
import matcubeAt from "@/figures/matcube.json";
import matcubeFrames from "@/figures/matcube.frames.json";
import core from "@/figures/core.webp";
import coreAt from "@/figures/core.json";
import layers from "@/figures/layers.webp";
import layersAt from "@/figures/layers.json";
import sizes from "@/figures/sizes.webp";
import sizesAt from "@/figures/sizes.json";
import defects from "@/figures/defects.webp";
import defectsAt from "@/figures/defects.json";
import landscape from "@/figures/landscape.webp";
import landscapeAt from "@/figures/landscape.json";
import landscapeFrames from "@/figures/landscape.frames.json";
import wordmap from "@/figures/wordmap.webp";
import wordmapAt from "@/figures/wordmap.json";
import wordmapFrames from "@/figures/wordmap.frames.json";
import heads from "@/figures/heads.webp";
import headsAt from "@/figures/heads.json";
import sharing from "@/figures/sharing.webp";
import sharingAt from "@/figures/sharing.json";
import experts from "@/figures/experts.webp";
import expertsAt from "@/figures/experts.json";
import expertsFrames from "@/figures/experts.frames.json";
import tiers from "@/figures/tiers.webp";
import tiersAt from "@/figures/tiers.json";
import tiling from "@/figures/tiling.webp";
import tilingAt from "@/figures/tiling.json";
import tilingFrames from "@/figures/tiling.frames.json";
import tradeoff from "@/figures/tradeoff.webp";
import tradeoffAt from "@/figures/tradeoff.json";
import tradeoffFrames from "@/figures/tradeoff.frames.json";
import convolution from "@/figures/convolution.webp";
import convolutionAt from "@/figures/convolution.json";
import convolutionFrames from "@/figures/convolution.frames.json";
import pairs from "@/figures/pairs.webp";
import pairsAt from "@/figures/pairs.json";
import sockets from "@/figures/sockets.webp";
import socketsAt from "@/figures/sockets.json";
import split from "@/figures/split.webp";
import splitAt from "@/figures/split.json";
import stages from "@/figures/stages.webp";
import stagesAt from "@/figures/stages.json";
import stagesFrames from "@/figures/stages.frames.json";
import launch from "@/figures/launch.webp";
import launchAt from "@/figures/launch.json";
import turning from "@/figures/turning.webp";
import turningAt from "@/figures/turning.json";
import turningFrames from "@/figures/turning.frames.json";
import patches from "@/figures/patches.webp";
import patchesAt from "@/figures/patches.json";
import patchesFrames from "@/figures/patches.frames.json";
import denoise from "@/figures/denoise.webp";
import denoiseAt from "@/figures/denoise.json";
import denoiseFrames from "@/figures/denoise.frames.json";
import scoretiles from "@/figures/scoretiles.webp";
import scoretilesAt from "@/figures/scoretiles.json";
import scoretilesFrames from "@/figures/scoretiles.frames.json";
import threeways from "@/figures/threeways.webp";
import threewaysAt from "@/figures/threeways.json";
import devices from "@/figures/devices.webp";
import devicesAt from "@/figures/devices.json";
import spikes from "@/figures/spikes.webp";
import spikesAt from "@/figures/spikes.json";
import addertree from "@/figures/addertree.webp";
import addertreeAt from "@/figures/addertree.json";
import ringsum from "@/figures/ringsum.webp";
import ringsumAt from "@/figures/ringsum.json";
import ringsumFrames from "@/figures/ringsum.frames.json";
import handover from "@/figures/handover.webp";
import handoverAt from "@/figures/handover.json";

/** A picture that moves: drag to turn it, or step it with a slider. `points` holds the marker places in every frame. */
type Move = { how: "turn" | "slide"; first: number; label: string; show?: string[]; points: object[] };
type Scene = { image: StaticImageData; points: object; alt: string; parts: [string, string, string][]; move?: Move };

const move = (points: object[], how: Move["how"], first: number, label: string, show?: string[]): Move => ({ how, first, label, show, points });

const all = {
  computer: {
    image: computer, points: computerAt,
    alt: "The main board of a desktop computer with a processor, memory sticks, a graphics card and a storage drive",
    parts: [
      ["cpu", "CPU", "The processor that runs the computer. The chef from the kitchen works here, under this metal lid. It handles one short job after another very quickly."],
      ["ram", "Main memory (RAM)", "The pantry. These upright sticks hold whatever the computer is using right now, and they go blank when the power is off."],
      ["gpu", "Graphics card (GPU)", "A second computer on its own board, with its own memory. It is made for doing the same small sum on huge amounts of data. Most of what you see here is the metal and fans that cool it."],
      ["ssd", "Storage drive (SSD)", "The slow but permanent store. A model file waits here until it is copied into memory. It keeps its data with the power off."],
      ["board", "Motherboard", "The board that joins everything. The thin copper lines are the bus: the wires that carry numbers from one part to another."],
      ["power", "Power circuits", "They turn the incoming supply into the roughly one volt that a chip needs, right beside the processor."],
    ],
  },
  transistors: {
    image: transistors, points: transistorsAt, move: move(transistorsFrames, "turn", 6, "Turn them"),
    alt: "Three transistor shapes side by side: a flat one, one with upright fins, and one with stacked sheets",
    parts: [
      ["channel1", "Flat channel", "Current runs along this blue strip. In the older, flat design the strip is part of the silicon surface."],
      ["gate1", "Gate on top", "The gate is the control that turns the current on or off. Here it touches the strip only from above, so some current sneaks past underneath. That is the leak."],
      ["fin", "Fins", "From about 2011, chip makers stood the strip up as a thin wall, called a fin. This shape is a FinFET."],
      ["gate2", "Gate on three sides", "The gate now wraps over both sides and the top of each fin. It holds the current back much better, so the leak shrinks."],
      ["sheets", "Stacked sheets", "The newest shape cuts the fin into flat sheets, one above another. The plum blocks feed current into the sheets."],
      ["gate3", "Gate all around", "The gate now surrounds every sheet on all four sides. This is the tightest control so far, and the first chips made this way are already on sale."],
    ],
  },
  hero: {
    image: hero, points: heroAt,
    alt: "An AI chip cut open: a large processor in the middle, towers of memory on both sides, and layers of wiring underneath",
    parts: [
      ["gpu", "Processor", "One large piece of silicon that does the arithmetic. Each small orange group is a set of SMs, the cores that you met earlier in this part. The registers and shared memory are inside them."],
      ["cache", "L2 cache", "The blue band in the middle: 50 MB on an H100, shared by every SM."],
      ["tower", "Memory tower (HBM)", "The green towers hold the model. An H100 uses five of them, for 80 GB in total."],
      ["blank", "Filler block", "A plain piece of silicon with no circuits. It keeps the top level so that the cooler sits flat."],
      ["inter", "Silicon sheet", "A thin sheet of silicon full of tiny wires. It carries numbers between the towers and the processor. A later chapter calls it the interposer."],
      ["sub", "Package board", "It spreads those tiny connections out to a size that a normal circuit board can use."],
      ["bga", "Solder balls", "They join the finished chip to the server board and bring in the power."],
    ],
  },
  close: {
    image: close, points: closeAt,
    alt: "A close view of a cut memory tower beside the processor, with a red line following one weight between them",
    parts: [
      ["start", "One weight", "The red dot is one number stored in a memory die. Follow the red line from here."],
      ["down", "Down the vias", "The upright copper posts are the TSVs. The weight goes straight down through the dies below it."],
      ["base", "Base die", "The bottom die holds no memory. It gathers the data from all the dies above and drives it out of the tower."],
      ["wires", "Across the interposer", "The weight crosses to the processor through fine wires inside the silicon sheet. The trip is only a few millimetres."],
      ["end", "Into the processor", "It climbs up through a microbump and arrives next to the circuits that will multiply it."],
      ["bga", "The way it never goes", "The board and the solder balls bring in power and talk to the rest of the server. Memory traffic never comes down here."],
    ],
  },
  server: {
    image: server, points: serverAt,
    alt: "A server board with eight GPUs, seven under tall metal coolers and one uncovered, and four switch chips along the front",
    parts: [
      ["bare", "A GPU with its cooler off", "The processor sits in the middle with its memory towers on both sides. The other seven look the same underneath."],
      ["sink", "Heat sink", "A tall block of metal fins. Fans blow air through it. An H100 can use 700 watts, so the cooler is far bigger than the chip."],
      ["switch", "NVSwitch chips", "The four switches. Every GPU has links to all four, so any GPU can reach any other in one hop."],
      ["board", "The shared board", "The NVLink wires run inside this board. They are short, which is one reason they can be so fast."],
    ],
  },
  rack: {
    image: rack, points: rackAt, move: move(rackFrames, "slide", 8, "Slide the tray out"),
    alt: "A tall server rack full of flat trays, with one tray pulled out to show four GPUs and two CPUs",
    parts: [
      ["tray", "A compute tray, pulled out", "Four B200 GPUs (orange) and two Grace CPUs (blue). Pipes bring cool water in and take warm water away."],
      ["compute", "Compute trays", "18 in total: ten above the switches and eight below. 18 trays × 4 GPUs = 72 GPUs."],
      ["switch", "NVLink switch trays", "Nine trays with two switch chips each. They sit in the middle so that the copper cables to both halves stay short."],
      ["power", "Power shelves", "They turn the building's AC supply into DC for the copper bar at the back of the rack."],
      ["pipes", "Water pipes", "Blue brings cool liquid to every tray and red carries the heat away. The real pipes are at the back. They are drawn at the side here so that you can see them."],
    ],
  },
  hall: {
    image: hall, points: hallAt,
    alt: "Three rows of server racks in a datacenter, with cable trays and water pipes above them and cooling units at the end",
    parts: [
      ["rack", "A row of GPU racks", "Each dark cabinet holds servers full of GPUs. Real halls have many more rows than this."],
      ["net", "Switch racks", "The plum cabinets hold the network switches. Placing them in the middle of a row keeps the cables short."],
      ["cable", "Cable trays", "Fibres leave each rack, run along the tray and drop into the switches. The tray across the rows joins the rows together, as the spine switches do."],
      ["pipe", "Water pipes", "Cool water in, warm water out."],
      ["cool", "Cooling units", "They take the heat from the water and pass it on to the outdoors."],
    ],
  },
  coldplate: {
    image: coldplate, points: coldplateAt,
    alt: "A chip under a copper cooling plate, cut open to show thin water channels, with a blue pipe in and a red pipe out",
    parts: [
      ["chip", "The hot layer", "Nearly all the heat starts in this thin glowing layer of transistors at the bottom of the processor."],
      ["paste", "Thermal paste", "A thin soft layer that fills the tiny gaps between the chip and the metal. Trapped air would hold the heat in."],
      ["plate", "Copper base", "Copper carries heat well, so it spreads the heat out from the hot spots."],
      ["channels", "Water channels", "Thin copper fins with water between them. Many fins give the water a lot of metal to touch, so it picks up the heat quickly."],
      ["cold", "Cool water in", "It only has to be cooler than the chip. Many systems use water that feels warm to the hand."],
      ["hot", "Warm water out", "It leaves some degrees warmer and carries the heat to the rack's pipes."],
    ],
  },
  mi300x: {
    image: mi300x, points: mi300xAt, move: move(mi300xFrames, "slide", 10, "Pull it apart"),
    alt: "An MI300X-style chip pulled apart: eight compute dies floating above four larger dies, with eight memory towers around them",
    parts: [
      ["xcd", "Compute dies (XCD)", "Eight small dies do the arithmetic, with 38 working compute units on each."],
      ["link", "Upright links", "The compute dies sit directly on the dies below. They are lifted here so that you can see the join. Thousands of short copper links connect them."],
      ["iod", "I/O dies (IOD)", "Four larger dies, shown in blue. They hold the 256 MB Infinity Cache and the links to memory, and they pass data between the compute dies."],
      ["hbm", "Memory towers (HBM3)", "Eight towers of 24 GB, so 192 GB in total. Each one is a stack of 12 memory dies."],
      ["sheet", "Interposer", "The sheet of silicon wiring that joins the towers to the I/O dies."],
      ["board", "Package board", "It carries everything and connects to the server."],
    ],
  },
  wafer: {
    image: wafer, points: waferAt,
    alt: "One huge square chip on a round silicon wafer, next to a normal GPU die and a coin",
    parts: [
      ["wse", "Wafer-Scale Engine", "One chip, about 21.5 cm on each side. It covers 46,225 mm²."],
      ["piece", "One block", "The wafer is printed as a grid of blocks. Normally they would be cut apart into separate chips. Here the wires carry on across the lines."],
      ["edge", "The unused rim", "Wafers are round and 30 cm across. The parts outside the square are cut off."],
      ["gpu", "A normal GPU die", "An H100 die at the same scale: 814 mm². About 57 of them would cover the same area as the big square."],
      ["coin", "A coin", "24 mm across, at the same scale."],
    ],
  },
  soc: {
    image: soc, points: socAt,
    alt: "A laptop chip with separate blocks for the CPU, GPU and NPU, and memory chips beside it on the same package",
    parts: [
      ["cpu", "CPU cores", "A few fast cores (the larger blocks) and a few small ones that save power."],
      ["gpu", "GPU cores", "The largest block. It does wide parallel work, such as graphics and most local language models."],
      ["npu", "NPU", "A block built only for multiply-and-add. It does fewer kinds of work, but uses very little energy."],
      ["cache", "Shared cache", "Every engine passes through this cache on the way to memory."],
      ["port", "Memory controllers", "The one door to memory. All the engines share its bandwidth."],
      ["memory", "Unified memory", "The LPDDR chips sit in the same package. There is one copy of the model, and every engine reads it."],
    ],
  },
  dram: {
    image: dram, points: dramAt,
    alt: "A block of memory cells: tall cylinders, some full and some empty, standing on switches crossed by two sets of wires",
    parts: [
      ["cap", "A full capacitor", "Each tall cup stores one bit. The blue shows electric charge. A full cup means 1."],
      ["empty", "An empty capacitor", "Little or no charge means 0. Cups leak, so the chip has to refill them many times each second."],
      ["switch", "The cell's switch", "One transistor under each cup. It keeps the charge in until the row is opened."],
      ["word", "The open row", "The lit wire is a word line. Switching it on opens every cell in that row at the same moment."],
      ["bit", "Bit lines", "Each open cell lets its charge out onto the blue wire beneath it. There is one wire per column."],
      ["sense", "Sense amplifiers", "They catch the faint charge from the whole row and turn it into clean 0s and 1s. Only a few of those bits then leave the chip."],
    ],
  },
  crossbar: {
    image: crossbar, points: crossbarAt,
    alt: "A grid of wires with a small memory cell at every crossing, each filled to a different level",
    parts: [
      ["input", "Inputs (DAC)", "Each green block turns one input number into a voltage on its row."],
      ["row", "Row wire", "The voltage spreads along the whole wire, so every cell in the row feels it at once."],
      ["cell", "A cell, one weight", "The fill level shows how easily the cell lets current through. That is the stored weight. Current = voltage × weight."],
      ["col", "Column wire", "The currents from all the cells above flow into this wire and simply add up."],
      ["adc", "Outputs (ADC)", "Each plum block measures the total current in its column and turns it back into a number."],
    ],
  },
  photonic: {
    image: photonic, points: photonicAt,
    alt: "Light entering a chip from a fibre, splitting into two paths and joining again, with a heater over one path",
    parts: [
      ["fibre", "Light in", "A laser's light arrives through a glass fibre and enters the top guide. The bottom input gets nothing."],
      ["split", "First coupler", "The two guides come so close that light leaks across. It leaves split evenly between the two arms."],
      ["heater", "Heater", "The gold strip warms one arm a little. That slows its light and shifts the wave by the angle θ."],
      ["arm", "The other arm", "This light is not delayed. The two waves now reach the end out of step."],
      ["join", "Second coupler", "The waves meet. Depending on how far out of step they are, the light goes to the top output, the bottom output or both."],
      ["detect", "Light detectors", "They measure how bright each output is and turn that into an electrical signal."],
    ],
  },
  optics: {
    image: optics, points: opticsAt,
    alt: "A large switch chip with small optical engines around it on the same board, and bundles of glass fibre leaving each one",
    parts: [
      ["chip", "Switch chip", "It sorts packets from hundreds of links."],
      ["copper", "Short copper wires", "The electrical part of the trip. It is now only millimetres long, so it loses little signal and needs little power."],
      ["engine", "Optical engine", "A small chip that turns electrical signals into light, and light back into electrical signals. This drawing shows twelve."],
      ["fibre", "Glass fibres", "From here the data travels as light. The bright strand stands for the fibre that brings laser light in from the front panel."],
      ["board", "One package", "The switch and its engines share one package. That is why the idea is called co-packaged optics."],
    ],
  },
  torus: {
    image: torus, points: torusAt, move: move(torusFrames, "turn", 8, "Turn the cube"),
    alt: "Sixty-four chips joined in a four by four by four grid, with curved links joining opposite ends of a row",
    parts: [
      ["chip", "One TPU", "A chip with six links: left, right, front, back, up and down. The cube holds 4 × 4 × 4 = 64 chips."],
      ["x", "Links to neighbours", "Short direct links. A message hops from chip to chip, with no switch in between."],
      ["y", "The next direction", "Plum links go front to back and grey ones go up and down."],
      ["wrap", "Wrap-around links", "The gold links join the two ends of a line, so no chip is on an edge. Every line has one. Only four are drawn to keep the picture clear."],
    ],
  },
  kvcache: {
    image: kvcache, points: kvcacheAt, move: move(kvcacheFrames, "slide", 5, "Tokens saved", ["4", "5", "6", "7", "8", "9", "10", "11", "12", "13", "14"]),
    alt: "A block of small cubes in two layers, with one bright new column at the end and empty places after it",
    parts: [
      ["prompt", "Old tokens", "Each column of blocks belongs to one token. Once it is saved, it never changes."],
      ["new", "The newest token", "The model adds one bright column per step. It writes this column and only reads the others."],
      ["key", "Keys", "The ochre blocks. A new token compares its question with every key."],
      ["value", "Values", "The plum blocks. They hold what each old token has to say."],
      ["layer", "One row per layer", "Every layer of the model keeps its own keys and values. Six rows are drawn. Llama 3 8B has 32."],
      ["free", "Free space", "Room for tokens still to come. When it is full, no more can be added."],
    ],
  },
  rounding: {
    image: rounding, points: roundingAt, move: move(roundingFrames, "slide", 2, "Bits per weight", ["16", "8", "4", "3", "2"]),
    alt: "Two groups of bars, one with exact heights and one with heights rounded to fixed lines on a wall",
    parts: [
      ["exact", "The exact weights", "54 weights before rounding. Each bar's height is one weight. They can have any height."],
      ["rounded", "The same weights, rounded", "Each bar must now stop at the nearest line on the wall."],
      ["levels", "The allowed levels", "4 bits give 16 lines, 3 bits give 8 and 2 bits give 4. With 8 bits there would be 256, too close together to draw."],
      ["one", "Compare one bar", "Match a bar here with the same bar on the left. The difference in height is the rounding error."],
    ],
  },
  systolic: {
    image: systolic, points: systolicAt, move: move(systolicFrames, "slide", 4, "Clock tick", ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]),
    alt: "A four by four grid of cells with balls moving in from the left and small bars moving down",
    parts: [
      ["cell", "A cell", "Each square multiplies and adds once per tick. Orange squares are busy and grey ones are waiting."],
      ["weight", "A stored weight", "The ochre post is a weight. It is loaded once and does not move."],
      ["input", "Inputs move right", "The balls are input numbers. Each colour is one token. Each row starts one tick after the row above it."],
      ["sum", "Sums move down", "The bar grows in every cell, because each cell adds its own product before passing the sum on."],
      ["out", "Answers drop out", "A finished sum leaves at the bottom of its column. The first one leaves after four ticks."],
    ],
  },
  matcube: {
    image: matcube, points: matcubeAt, move: move(matcubeFrames, "turn", 6, "Turn the cube"),
    alt: "A cube made of small blocks with one grid of numbers on each of three sides",
    parts: [
      ["a", "Matrix A", "The blue wall. Its bright row is used for one answer."],
      ["b", "Matrix B", "The green floor. Its bright column is used for the same answer."],
      ["c", "The answer, C", "The ochre wall at the back. Each square is one finished number."],
      ["one", "One answer, five multiplies", "The bright line of blocks runs through the cube to its square in C. Each block multiplies one number of A by one number of B."],
      ["tile", "A tile", "Chips cannot hold the whole cube, so they work on a smaller box such as the orange one."],
    ],
  },
  core: {
    image: core, points: coreAt,
    alt: "A GPU core laid open: four identical groups of small blocks and one long shared strip",
    parts: [
      ["quarter", "Warp scheduler", "The core has four equal quarters. In each one, a scheduler picks which warp runs next."],
      ["regs", "Registers", "The numbers that threads are using right now. 64 KB in each quarter."],
      ["lanes", "Regular math units", "32 lanes, one for each thread of a warp. Each does one small sum per tick."],
      ["tensor", "Tensor core", "It multiplies whole small matrices at once. Most of the speed for AI comes from here."],
      ["loads", "Load and store units", "They send reads and writes out to memory and bring the data back."],
      ["shared", "Shared memory and L1", "One 256 KB strip for all four quarters. Kernels copy their working data here."],
    ],
  },
  layers: {
    image: layers, points: layersAt,
    alt: "Five columns rising through a stack of alternating thin blue and thick orange slabs",
    parts: [
      ["tokens", "Tokens go in", "Five words, each turned into a vector at the bottom."],
      ["stream", "The stream", "Each word's vector runs straight up through the stack. Every slab adds something to it."],
      ["attn", "Attention", "The thin blue slabs. This is the only place where the words share information."],
      ["mlp", "MLP", "The thick orange slabs. Each word is processed alone. Most of the weights are here."],
      ["last", "The last word", "Its vector has collected information from all the words before it."],
      ["out", "The next word", "Only the last vector is turned into scores. The tallest bar is the most likely next word."],
    ],
  },
  sizes: {
    image: sizes, points: sizesAt,
    alt: "A very large green cube of memory beside a small blue cube and a tiny red one",
    parts: [
      ["hbm", "HBM: 80 GB", "The big cube. A whole model fits here, but every read is a long trip."],
      ["l2", "L2 cache: 50 MB", "The blue cube, shared by all the cores. HBM holds 1,600 times more."],
      ["sm", "Shared memory of one core: 256 KB", "The red speck. This is all the space one core has for its working data."],
    ],
  },
  defects: {
    image: defects, points: defectsAt,
    alt: "Two round wafers with red specks in the same places, one cut into 12 large chips and one into 68 small chips",
    parts: [
      ["big", "Large chips", "This wafer is cut into 12 large chips."],
      ["bigbad", "A lost large chip", "One speck of dust ruins the whole chip. Here 7 of the 12 are lost, so only 5 work."],
      ["small", "Small chips", "The same wafer size, cut into chips a quarter as large. There are 68."],
      ["smallbad", "A lost small chip", "The specks are in the same places, but each one ruins less. 14 are lost and 54 work."],
    ],
  },
  landscape: {
    image: landscape, points: landscapeAt, move: move(landscapeFrames, "slide", 3, "Roll downhill", ["0", "1", "2", "3", "4", "5", "6", "7", "8"]),
    alt: "A hilly landscape made of blocks, with a red ball rolling from a high corner into a green valley",
    parts: [
      ["start", "Random start", "Training begins with random weights, so the error is large. High ground means many mistakes."],
      ["ball", "The network now", "One place on the map stands for one setting of the weights. The dots show where it has been."],
      ["slope", "The slope", "Training feels which way is down and takes a small step that way. Then it does the same again."],
      ["low", "The valley", "Here the error is small. The weights that belong to this place are kept, frozen, and used for inference."],
    ],
  },
  wordmap: {
    image: wordmap, points: wordmapAt, move: move(wordmapFrames, "turn", 6, "Turn the map"),
    alt: "Coloured points floating in space in four groups, with one red point next to the green group",
    parts: [
      ["animals", "Animals", "Cat, dog, horse and others. The model met them in similar sentences, so they got similar numbers."],
      ["food", "Food", "Another group, far from the animals. Bread and rice are near each other."],
      ["places", "Places", "City and country names."],
      ["verbs", "Actions", "Words such as run, jump and walk."],
      ["new", "Where does this one belong?", "It sits beside the animals. Even without its name, you can guess what kind of word it is."],
    ],
  },
  heads: {
    image: heads, points: headsAt,
    alt: "Four boards of towers, each with a different pattern",
    parts: [
      ["before", "The word before", "This head always looks one word back."],
      ["first", "The first word", "This head keeps looking at the start of the text."],
      ["spread", "Everyone equally", "This head takes a little from every earlier word."],
      ["topic", "A few chosen words", "This head picks out the words that matter for the meaning."],
      ["hidden", "Empty corner", "These words come later. A model that writes left to right may not look at them."],
    ],
  },
  sharing: {
    image: sharing, points: sharingAt,
    alt: "Eight blue balls connected to eight, two or one pair of blocks",
    parts: [
      ["query", "Query heads", "Eight blue questions in every row. This number never changes."],
      ["mha", "MHA: 8 sets", "Every query has its own keys (orange) and values (plum). The cache is at its largest."],
      ["gqa", "GQA: 2 sets", "Four queries share one set. The cache is 4 times smaller."],
      ["mqa", "MQA: 1 set", "All eight share a single set. The cache is 8 times smaller, at some cost in quality."],
    ],
  },
  experts: {
    image: experts, points: expertsAt, move: move(expertsFrames, "slide", 1, "Next token", ["1", "2", "3", "4", "5"]),
    alt: "Eight towers behind a router, with two of them lit",
    parts: [
      ["token", "The token", "One token arrives. The green ones wait or are already done."],
      ["router", "The router", "A very small layer. It scores the experts and picks two."],
      ["on", "Chosen experts", "Only these two do any work for this token."],
      ["off", "Resting experts", "They do nothing for this token, but their weights still take up memory."],
    ],
  },
  tiers: {
    image: tiers, points: tiersAt,
    alt: "Three steps with blocks: a small high one, a larger middle one and a long low one",
    parts: [
      ["hbm", "GPU memory (HBM)", "The smallest and fastest place. A running request must keep its cache here."],
      ["dram", "CPU memory (DRAM)", "Several times larger, but the data has to cross a much slower link to come back."],
      ["ssd", "Storage (SSD)", "The largest and slowest place. Good for chats that may continue tomorrow."],
      ["move", "Moving down", "Blocks that nobody has used for a while move down one step. They come back up when the chat continues."],
    ],
  },
  tiling: {
    image: tiling, points: tilingAt, move: move(tilingFrames, "slide", 3, "Box number", ["1", "2", "3", "4", "5", "6", "7", "8"]),
    alt: "A large cube cut into eight smaller cubes, one of them lit, beside a small tray",
    parts: [
      ["now", "The box in work", "These 27 small blocks are the multiply-adds being done now."],
      ["buffer", "The small fast memory", "It only has to hold the numbers for one box, so everything it needs is close by."],
      ["next", "Still to do", "These boxes wait. Finished boxes turn to glass."],
    ],
  },
  tradeoff: {
    image: tradeoff, points: tradeoffAt, move: move(tradeoffFrames, "turn", 6, "Turn the space"),
    alt: "Points floating above a floor with three coloured axes, some of them red",
    parts: [
      ["x", "Delay", "Further along the blue line means slower."],
      ["y", "Energy", "Further along the green line means more energy."],
      ["z", "Chip area", "Higher means a larger and more expensive chip."],
      ["front", "Not beaten", "No other design is at least as good on all three. Together the red points form the front."],
      ["beaten", "Beaten", "Some red point is better on every count, so nobody should build this one."],
    ],
  },
  convolution: {
    image: convolution, points: convolutionAt, move: move(convolutionFrames, "slide", 4, "Move the filter", ["1", "2", "3", "4", "5", "6", "7", "8", "9"]),
    alt: "A grid with a ring drawn on it, a lit 3 by 3 window, and a second grid above",
    parts: [
      ["picture", "The picture", "Each square is one pixel. This one shows a ring."],
      ["window", "The filter", "Nine weights that look at nine pixels at a time. The same nine weights are used everywhere."],
      ["out", "One output", "Nine multiply-adds become one number. A tall block means that the filter found something."],
      ["map", "The output map", "It is slightly smaller than the picture, because the filter must stay inside the edges."],
    ],
  },
  pairs: {
    image: pairs, points: pairsAt,
    alt: "Rows of bars in groups of four with two grey ones each, and a tighter board with only the red bars",
    parts: [
      ["four", "A group of four", "The rule looks at every four weights in a row."],
      ["gone", "Set to zero", "The two weights closest to zero in each group are removed."],
      ["kept", "The survivors, packed", "Only half of the weights are stored, side by side."],
      ["tag", "Address tags", "Two bits for each survivor say which of the four places it came from."],
    ],
  },
  sockets: {
    image: sockets, points: socketsAt,
    alt: "A green board with two processors, each with its own memory sticks",
    parts: [
      ["core", "Cores", "Each red block is one core."],
      ["cache", "Shared cache", "The cores of one processor share this blue strip."],
      ["local", "Memory next door", "The left processor reads these sticks directly."],
      ["link", "The link", "The only road between the two processors."],
      ["far", "Memory of the other side", "The left processor can read these too, but every byte must cross the link. That is slower."],
    ],
  },
  split: {
    image: split, points: splitAt,
    alt: "Four coloured strips of a grid, each above its own GPU, joined by a red line",
    parts: [
      ["strip", "One strip of the matrix", "The big weight matrix is cut into four strips, and each strip has a quarter of the weights."],
      ["gpu", "One GPU", "It stores and reads only its own strip, so reading takes a quarter of the time."],
      ["part", "A partial result", "Each GPU finishes with its own piece of the answer."],
      ["join", "The exchange", "The pieces are joined over fast links. This happens in every layer."],
    ],
  },
  stages: {
    image: stages, points: stagesAt, move: move(stagesFrames, "slide", 3, "Time step", ["0", "1", "2", "3", "4", "5", "6"]),
    alt: "Four GPUs in a row, each with a stack of layers, and coloured balls that move between them",
    parts: [
      ["first", "The first batch", "The red ball. Follow it: it visits every GPU, one after another."],
      ["layers", "A group of layers", "Each GPU holds a quarter of the model's layers. They take the colour of the batch they work on."],
      ["link", "The link", "Only one small result passes from GPU to GPU, so a slower link is enough."],
      ["gpu", "A GPU", "It turns grey when it has nothing to do, which happens at the start and at the end."],
    ],
  },
  launch: {
    image: launch, points: launchAt,
    alt: "A grid of small blue squares, with one square lifted out and enlarged",
    parts: [
      ["grid", "The grid", "All the blocks of one launch. Here there are 15."],
      ["block", "A block", "A team of threads that runs on one core and shares fast memory. This is one square, enlarged."],
      ["warp", "A warp", "The threads in this row move together. A real warp has 32 threads."],
      ["thread", "A thread", "The smallest worker. It uses its block number and its thread number to find its own data."],
    ],
  },
  turning: {
    image: turning, points: turningAt, move: move(turningFrames, "turn", 6, "Turn it"),
    alt: "Two rows of spokes along a line, one winding quickly and one slowly",
    parts: [
      ["fast", "A fast pair", "This pair turns a lot from word to word, so it can tell close neighbours apart."],
      ["slow", "A slow pair", "This pair hardly turns, so it can tell far places apart."],
      ["axis", "Along the text", "Every spoke is one position. The next word is one step to the right."],
      ["a", "Position 8", "The red dots mark two words on both lines."],
      ["b", "Position 12", "Four steps later. The angle between the two dots depends only on the gap, not on where the words are."],
    ],
  },
  patches: {
    image: patches, points: patchesAt, move: move(patchesFrames, "slide", 3, "Take it apart", ["whole", "", "", "", "", "row"]),
    alt: "A small picture of a hill and a sun that splits into 16 square patches",
    parts: [
      ["patch", "One patch", "A small square of pixels. It becomes one token, just like a piece of a word."],
      ["sun", "Part of the sun", "One patch rarely shows a whole thing. Attention joins the parts again later."],
      ["order", "The last patch", "The patches are read row by row, and this one comes last."],
    ],
  },
  denoise: {
    image: denoise, points: denoiseAt, move: move(denoiseFrames, "slide", 4, "Steps done", ["0", "1", "2", "3", "4", "5", "6", "7", "8"]),
    alt: "A field of bars that changes from random heights into a heart",
    parts: [
      ["on", "Inside the shape", "These bars settle high."],
      ["off", "Outside", "These bars sink until they are almost flat."],
      ["edge", "The edge", "Outlines get sharp last. Large shapes appear first."],
    ],
  },
  scoretiles: {
    image: scoretiles, points: scoretilesAt, move: move(scoretilesFrames, "slide", 7, "Tile", ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "13", "14", "15"]),
    alt: "A large dark table with one lit tile, beside a small tray that holds the same tile",
    parts: [
      ["tile", "The tile in work", "Only this part of the table exists right now."],
      ["sram", "Fast memory on the chip", "The tile fits here, so its scores never travel to the slow memory."],
      ["q", "Queries", "One block of rows. It stays until its row of tiles is done."],
      ["k", "Keys and values", "One block at a time is brought in."],
      ["out", "The answer", "The only thing that is written back. It grows with every tile."],
      ["never", "Never computed", "These tiles would look at later words, so they are skipped."],
    ],
  },
  threeways: {
    image: threeways, points: threewaysAt,
    alt: "Twenty-four small GPUs in three floors, joined by blue, plum and orange lines",
    parts: [
      ["one", "One GPU", "It belongs to three groups at once, one for each colour of line."],
      ["tensor", "Blue: split a layer", "The four GPUs in a row share the work of every layer. They talk all the time, so they need the fastest links."],
      ["pipe", "Plum: split the layers", "Each floor holds a different third of the layers."],
      ["data", "Orange: copy the model", "Front and back hold the same weights and read different texts. They compare notes once per step."],
    ],
  },
  devices: {
    image: devices, points: devicesAt,
    alt: "A phone, a laptop, a graphics card and a large server box at the same scale",
    parts: [
      ["phone", "A phone", "A few watts, and a chip the size of a fingernail."],
      ["laptop", "A laptop", "Tens of watts. The processor, the GPU and the AI unit often share one chip and one memory."],
      ["card", "A graphics card", "Hundreds of watts, with its own fast memory and large coolers."],
      ["server", "A server with eight GPUs", "Around 10,000 watts. It fills a good part of a rack and is as heavy as a motorbike."],
    ],
  },
  spikes: {
    image: spikes, points: spikesAt,
    alt: "A grid of grey squares with four red ones, and two red paths between them",
    parts: [
      ["awake", "An active core", "Something reached its neurons, so it works for a moment."],
      ["asleep", "A resting core", "Nothing arrived, so it uses very little energy."],
      ["pulse", "A spike", "A tiny message that says only which neuron fired."],
      ["wire", "The network", "Shared wires carry the messages between the cores."],
    ],
  },
  addertree: {
    image: addertree, points: addertreeAt,
    alt: "Rows of green memory cells above a tree of orange blocks that joins into one",
    parts: [
      ["row", "Inputs", "One bit of each input runs along a blue wire, past all the weights in its row."],
      ["cell", "A stored weight", "The weight stays in its memory cell."],
      ["gate", "A tiny multiplier", "It sits right beside the cell. For single bits, multiplying is just one AND gate."],
      ["tree", "Adders", "Every pair of sums is added, again and again."],
      ["sum", "The total", "One number leaves, instead of 48 weights."],
    ],
  },
  ringsum: {
    image: ringsum, points: ringsumAt, move: move(ringsumFrames, "slide", 3, "Step", ["0", "1", "2", "3", "4", "5", "6"]),
    alt: "Four boards in a ring, each with four stacks of coloured blocks",
    parts: [
      ["gpu", "A GPU", "Each one starts with its own numbers, cut into four pieces."],
      ["piece", "A piece", "The height shows how many GPUs have added their part so far."],
      ["full", "A finished piece", "Four high means that all four GPUs are in the sum. The first ones appear at step 3."],
      ["ring", "The ring", "In every step, each GPU sends one piece to the next one. All links work at the same time."],
    ],
  },
  handover: {
    image: handover, points: handoverAt,
    alt: "Two groups of four GPUs, with a block of cache travelling from one to the other",
    parts: [
      ["prompt", "Prompts arrive", "Long texts that must be read."],
      ["prefill", "The reading group", "These GPUs only do prefill, so they are always doing heavy math."],
      ["cache", "The cache travels", "The finished KV cache is sent across a fast network."],
      ["decode", "The writing group", "These GPUs only do decode. No long prompt ever interrupts them."],
      ["out", "Answers leave", "One word at a time, at a steady pace."],
    ],
  },
} satisfies Record<string, Scene>;

export type SceneName = keyof typeof all;
export const scenes: Record<SceneName, Scene> = all;
