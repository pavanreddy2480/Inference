"use client";
/** Live 3D drawings whose shape follows a slider. */
import { useMemo, useState } from "react";
import { Choice, fmt, Slider, Stats, type Tone } from "@/components/kit";
import { Solid, type Block, type Tag } from "@/components/kit/solid";

const seq = (n: number) => Array.from({ length: n }, (_, i) => i);
/** Repeatable numbers between 0 and 1. */
const noise = (i: number) => (Math.imul(i + 11, 2654435761) >>> 0) / 2 ** 32;

export function LineSheetCube() {
  const [l, setL] = useState(3), [n, setN] = useState(6);
  const d = (k: number) => (l >= k ? n : 1), blocks: Block[] = [{ at: [0, 0, 0.8], size: [n, d(2), d(3)], tone: "clay", cells: [n, d(2), d(3)] }];
  if (l === 1) blocks.push({ at: [0, -1.7, 0], size: [n, 0.8, 0.5], tone: "teal", cells: [n, 1, 1] }, { at: [0, 1.9, 0], size: [n, 0.8, 0.5], tone: "blue", cells: [n, 1, 1] });
  if (l === 2) blocks.push({ at: [0, 0, 0], size: [n, n, 0.4], tone: "teal", cells: [n, n, 1] }, { at: [-1.6, 0, 0], size: [0.8, n, 0.5], tone: "blue", cells: [1, n, 1] });
  if (l === 3) blocks.push({ at: [0, 0, 0], size: [n, n, 0.4], tone: "teal", cells: [n, n, 1] }, { at: [-1.2, 0, 0.8], size: [0.4, n, n], tone: "blue", cells: [1, n, n] });
  const work = n ** l, data = [0, 3 * n, n * n + 2 * n, 3 * n * n][l];
  return (
    <>
      <Choice value={l} onChange={setL} options={[{ value: 1, label: "List · list" }, { value: 2, label: "Matrix × list" }, { value: 3, label: "Matrix × matrix" }]} />
      <Solid blocks={blocks} center={[n / 2, d(2) / 2, d(3) / 2 + 0.6]} span={Math.max(14, l === 3 ? n * 3.1 : n * 2)} label={`Work of level ${l}: ${work} multiply-adds`} />
      <Slider label="Size n" value={n} min={2} max={8} onChange={setN} />
      <Stats items={[["Multiply-adds (red cells)", work], ["Numbers to move", data], ["Work per number", (work / data).toFixed(2)]]} />
    </>
  );
}

const UNITS = [["Plain multiply-add", [1, 1, 1], 1], ["Vector (AVX-512)", [16, 1, 1], 16], ["Tile (AMX)", [16, 16, 32], 8192]] as const;
export function OneInstruction() {
  const [k, setK] = useState(2), [name, s, n] = UNITS[k];
  const blocks: Block[] = [{ at: [0, 0, 0], size: [16, 16, 0.25], tone: "line", alpha: 0.35, cells: [16, 16, 1] }, { at: [0, 0, 0.3], size: [s[0], s[1], s[2] / 2], tone: "clay", cells: [s[0], s[1], s[2]] }];
  return (
    <>
      <Choice value={k} onChange={setK} options={UNITS.map((u, i) => ({ value: i, label: u[0] }))} />
      <Solid blocks={blocks} center={[8, 8, 6.5]} span={46} label={`${name}: ${n} multiply-adds in one instruction`} />
      <Stats items={[["Multiply-adds in one instruction", n.toLocaleString("en-US")], ["Number format", k === 2 ? "BF16" : "FP32"]]} />
    </>
  );
}

export function MemoryTowers() {
  const [t, setT] = useState(6), [l, setL] = useState(8);
  const blocks = useMemo(() => {
    const b: Block[] = [{ at: [-9, -7, 0], size: [18, 14, 0.5], tone: "line", alpha: 0.55 }, { at: [-3.2, -5.5, 0.55], size: [6.4, 11, 1], tone: "clay", cells: [8, 12, 1] }];
    seq(t).forEach((i) => { const side = i % 2 ? 1 : -1, y = -5.8 + Math.floor(i / 2) * 3; seq(l).forEach((k) => b.push({ at: [side > 0 ? 4 : -7.4, y, 0.55 + k * 0.42], size: [3.4, 2.6, 0.34], tone: k ? "teal" : "ink", alpha: k ? 1 : 0.75 })); });
    return b;
  }, [t, l]);
  return (
    <>
      <Solid blocks={blocks} center={[0, 0, 2.4]} span={30} label={`${t} memory towers with ${l} layers each around a processor`} tags={[{ at: [0, 0, 1.9], text: "processor" }, { at: [-5.7, -4.5, 1.6 + l * 0.42], text: "memory tower", tone: "teal" }]} />
      <Slider label="Towers" value={t} min={1} max={8} onChange={setT} />
      <Slider label="Layers in each" value={l} min={4} max={16} step={4} onChange={setL} />
      <Stats items={[["Room for data (24 Gb per layer)", `${t * l * 3} GB`], ["Speed (HBM3E at 9.2 Gb/s)", `${(t * 1.178).toFixed(1)} TB/s`]]} />
    </>
  );
}

const W = seq(150).map((i) => Math.abs(Math.sqrt(-2 * Math.log(noise(i * 2) + 1e-6)) * Math.cos(2 * Math.PI * noise(i * 2 + 1)))), RANK = [...W].sort((a, b) => a - b);
export function CutTheShort() {
  const [p, setP] = useState(50);
  const cut = Math.round((p / 100) * W.length), line = cut ? RANK[cut - 1] : 0;
  const blocks = useMemo(() => W.map((v, i): Block => { const gone = v <= line; return { at: [i % 15, Math.floor(i / 15), 0], size: [0.8, 0.8, gone ? 0.06 : v * 2.3], tone: gone ? "line" : "clay" }; }), [line]);
  const lost = W.reduce((a, v) => a + (v <= line ? v * v : 0), 0) / W.reduce((a, v) => a + v * v, 0);
  return (
    <>
      <Solid blocks={blocks} center={[7.4, 4.9, 1.6]} span={20} label={`${cut} of 150 weights removed`} />
      <Slider label="Weights removed" value={p} min={0} max={95} step={5} onChange={setP} format={(v) => `${v}%`} />
      <Stats items={[["Weights left", W.length - cut], ["Height lost (squared)", `${(lost * 100).toFixed(0)}%`]]} />
    </>
  );
}

export function ThinStrips() {
  const [e, setE] = useState(4);
  const r = 2 ** e, t = Math.max(0.035, (r / 4096) * 10);
  return (
    <>
      <Solid blocks={[{ at: [0, 0, 0], size: [10, 10, 0.6], tone: "blue", cells: [16, 16, 1] }, { at: [-2 - t, 0, 0], size: [t, 10, 0.6], tone: "clay" }, { at: [0, 12, 0], size: [10, t, 0.6], tone: "clay" }]} center={[4, 5.6, 0]} span={20}
        tags={[{ at: [5, 5, 0.7], text: "one weight matrix: 4,096 × 4,096" }, { at: [-3, 1, 1.4], text: `4,096 × ${r}`, tone: "clay" }, { at: [8, 12.6, 1.4], text: `${r} × 4,096`, tone: "clay" }]} label={`Two strips of rank ${r} beside a large matrix`} />
      <Slider label="Rank" value={e} min={2} max={8} onChange={setE} format={(v) => String(2 ** v)} />
      <Stats items={[["Numbers in the matrix", fmt(4096 ** 2)], ["Numbers in both strips", fmt(2 * 4096 * r)], ["Share", `${((2 * r) / 4096 * 100).toFixed(2)}%`]]} />
    </>
  );
}

const WORDS = [["mat", 5], ["sofa", 4.2], ["floor", 3.8], ["chair", 3.1], ["roof", 2.6], ["table", 2.1], ["moon", 0.8], ["idea", 0.2]] as const, TEMPS = [0.3, 0.6, 1, 1.5, 2.5];
export function ChanceField() {
  const [k, setK] = useState(2);
  const share = (t: number) => { const x = WORDS.map((w) => Math.exp(w[1] / t)), s = x.reduce((a, b) => a + b); return x.map((v) => v / s); };
  const blocks = useMemo(() => TEMPS.flatMap((t, r) => share(t).map((p, c): Block => ({ at: [c * 1.5, 8 - r * 2, 0], size: [1.1, 1.3, 0.06 + p * 7], tone: r === k ? "clay" : "blue", alpha: r === k ? 1 : 0.45 }))), [k]);
  const p = share(TEMPS[k]);
  return (
    <>
      <Solid blocks={blocks} center={[5.6, 4.4, 2.2]} span={20} height={340} tags={[0, 4, 7].map((i): Tag => ({ at: [i * 1.5 + 0.5, -1.1, 0], text: WORDS[i][0] }))} label={`At temperature ${TEMPS[k]} the top word has ${Math.round(p[0] * 100)} percent`} />
      <Slider label="Temperature" value={k} min={0} max={4} onChange={setK} format={(v) => String(TEMPS[v])} />
      <Stats items={[["Chance of “mat”", `${Math.round(p[0] * 100)}%`], ["Chance of “idea”", `${(p[7] * 100).toFixed(1)}%`]]} />
    </>
  );
}

export function SplitGrid() {
  const [t, setT] = useState(4), [p, setP] = useState(3), [d, setD] = useState(2);
  const blocks = useMemo(() => seq(d).flatMap((y) => seq(p).flatMap((z) => seq(t).map((x): Block => ({ at: [x * 1.5, y * 3, z * 1.5], size: [1.1, 1.6, 0.8], tone: y === 0 ? (z === 0 ? "clay" : "ochre") : "blue", alpha: y ? 0.75 : 1 })))), [t, p, d]);
  return (
    <>
      <Solid blocks={blocks} center={[t * 0.75 - 0.2, d * 1.5 - 0.7, p * 0.75 - 0.3]} span={Math.max(13, t * 1.5 + d * 3)} label={`${t * p * d} GPUs: ${t} by ${p} by ${d}`} />
      <Slider label="GPUs per layer" value={t} min={1} max={8} onChange={setT} />
      <Slider label="Groups of layers" value={p} min={1} max={6} onChange={setP} />
      <Slider label="Copies" value={d} min={1} max={4} onChange={setD} />
      <Stats items={[["GPUs in total", t * p * d], ["GPUs that hold one copy", t * p], ["Share of the model on each", `1/${t * p}`]]} />
    </>
  );
}

export function CacheBox() {
  const [e, setE] = useState(5), [h, setH] = useState(8);
  const tokens = 1024 * 2 ** e, L = (tokens / 131072) * 14, gib = (2 * 32 * h * 128 * tokens * 2) / 2 ** 30;
  return (
    <>
      <Choice label="KV heads" value={h} onChange={setH} options={[{ value: 32, label: "32 (MHA)" }, { value: 8, label: "8 (Llama 3 8B)" }, { value: 1, label: "1 (MQA)" }]} />
      <Solid blocks={[{ at: [0, 0, 0], size: [14, 5, 5], tone: "line", alpha: 0.16 }, { at: [0, 0, 0], size: [Math.max(0.12, L), Math.max(0.16, (h / 32) * 5), 5], tone: "plum", cells: [Math.max(1, Math.round(L)), Math.max(1, h / 4), 8] }]} center={[7, 2.5, 2.2]} span={20}
        tags={[{ at: [7, -1, 0], text: "tokens →" }, { at: [-1, 0, 2.6], text: "32 layers" }, { at: [15.2, 3, 0], text: "heads" }]} label={`A cache of ${tokens} tokens and ${h} heads takes ${gib.toFixed(1)} gibibytes`} />
      <Slider label="Tokens in the chat" value={e} min={0} max={7} onChange={setE} format={(v) => `${2 ** v}K`} />
      <Stats items={[["Cache for one chat", `${gib < 1 ? gib.toFixed(2) : gib.toFixed(0)} GiB`], ["Chats that fit in 60 GiB", Math.floor(60 / gib).toLocaleString("en-US")]]} />
    </>
  );
}

const BATCH = seq(8).map((i) => 2 ** i), CTX = seq(7).map((i) => 2 ** (i + 10));
export function SpeedField() {
  const [b, setB] = useState(4), [c, setC] = useState(2);
  const rate = (B: number, C: number) => { const kv = B * C * 131072; return kv > 60e9 ? 0 : (B * 3.35e12) / (16e9 + kv); }, top = 9000;
  const blocks = useMemo(() => CTX.flatMap((C, y) => BATCH.map((B, x): Block => { const v = rate(B, C), on = x === b && y === c; return { at: [x * 1.5, y * 1.5, 0], size: [1.15, 1.15, v ? 0.1 + (v / top) * 7 : 0.06], tone: !v ? "line" : on ? "clay" : "teal", alpha: on || !v ? 1 : 0.7 }; })), [b, c]);
  const v = rate(BATCH[b], CTX[c]);
  return (
    <>
      <Solid blocks={blocks} center={[5.8, 5, 2.6]} span={23} height={360} tags={[{ at: [6, -1.4, 0], text: "more chats →" }, { at: [-1.6, 6, 0], text: "longer chats →" }]} label={`${BATCH[b]} chats of ${CTX[c]} tokens: ${Math.round(v)} tokens per second`} />
      <Slider label="Chats at once" value={b} min={0} max={7} onChange={setB} format={(i) => String(BATCH[i])} />
      <Slider label="Tokens in each" value={c} min={0} max={6} onChange={setC} format={(i) => `${CTX[i] / 1024}K`} />
      <Stats items={[["All chats together", v ? `${Math.round(v).toLocaleString("en-US")} tok/s` : "does not fit"], ["Each chat", v ? `${Math.round(v / BATCH[b])} tok/s` : "does not fit"]]} />
    </>
  );
}

const MODELS = { "8B": 8, "70B": 70.6, "405B": 405 } as const;
export function FitsInside() {
  const [m, setM] = useState<keyof typeof MODELS>("70B");
  const F: [string, number, Tone][] = [["FP32", 4, "clay"], ["FP16", 2, "ochre"], ["INT8", 1, "sage"], ["INT4", 0.5, "teal"]], u = 4 / Math.cbrt(80), ghost = 4;
  let x = 5.6; const blocks: Block[] = [{ at: [0, -2, 0], size: [4, 4, 4], tone: "ink", alpha: 0.35 }], tags: Tag[] = [{ at: [2, -3.2, 0], text: "H100" }];
  F.forEach(([n, b, t]) => { const gb = MODELS[m] * b, s = u * Math.cbrt(gb), w = Math.max(s, ghost); blocks.push({ at: [x + (w - s) / 2, -s / 2, 0], size: [s, s, s], tone: t }); if (s < ghost) blocks.push({ at: [x + (w - ghost) / 2, -ghost / 2, 0], size: [ghost, ghost, ghost], tone: "ink", alpha: 0.07 }); tags.push({ at: [x + w / 2, -w / 2 - 1, 0], text: n }); x += w + 1.6; });
  return (
    <>
      <Choice label="Model" value={m} onChange={setM} options={(Object.keys(MODELS) as (keyof typeof MODELS)[]).map((k) => ({ value: k, label: k }))} />
      <Solid blocks={blocks} tags={tags} center={[(x - 1.6) / 2, 0, 1.6]} span={x + 3} yaw={-0.3} label={`${m} model in four formats compared with 80 gigabytes`} />
      <Stats items={F.map(([n, b]) => [`${n}: ${(MODELS[m] * b).toFixed(0)} GB`, `${Math.ceil((MODELS[m] * b) / 80)} GPU${MODELS[m] * b > 80 ? "s" : ""}`])} />
    </>
  );
}

const ORDERS = { ijk: "ijk", ikj: "ikj", kij: "kij" } as const;
export function LoopWalk() {
  const [o, setO] = useState<keyof typeof ORDERS>("ijk"), [s, setS] = useState(10), n = 4;
  const when = (i: number, j: number, k: number) => { const v = { i, j, k } as Record<string, number>; return v[o[0]] * n * n + v[o[1]] * n + v[o[2]]; };
  const blocks = useMemo(() => seq(n).flatMap((i) => seq(n).flatMap((j) => seq(n).map((k): Block => { const t = when(i, j, k); return { at: [j * 1.4, k * 1.4, (n - 1 - i) * 1.4], size: [1, 1, 1], tone: t === s ? "clay" : t < s ? "sage" : "line", alpha: t === s ? 1 : t < s ? 0.75 : 0.22 }; }))), [o, s]);
  return (
    <>
      <Choice label="Loop order" value={o} onChange={setO} options={[{ value: "ijk", label: "i, j, k" }, { value: "ikj", label: "i, k, j" }, { value: "kij", label: "k, i, j" }]} />
      <Solid blocks={blocks} center={[2.6, 2.6, 2.4]} span={14} label={`Step ${s + 1} of 64 in loop order ${o}`} tags={[{ at: [2.6, -1.1, 0], text: "j →" }, { at: [-1.1, 2.6, 0], text: "k →" }, { at: [-0.6, -0.6, 5.6], text: "i ↓" }]} />
      <Slider label="Step" value={s} min={0} max={63} onChange={setS} format={(v) => `${v + 1} of 64`} />
    </>
  );
}

export function ReadThenWrite() {
  const [s, setS] = useState(0), P = 8, N = 6;
  const blocks = useMemo(() => seq(P + N).flatMap((x) => { const pass = x < P ? 0 : x - P + 1; return seq(8).map((z): Block => ({ at: [x * 1.25, 0, z * 0.85], size: [1, 2.4, 0.55], tone: pass === s ? "clay" : pass < s ? "plum" : "line", alpha: pass === s ? 1 : pass < s ? 0.6 : 0.2 })); }), [s]);
  return (
    <>
      <Solid blocks={blocks} center={[8.6, 1.2, 3]} span={22} yaw={-0.45} tags={[{ at: [4.6, -1.2, 0], text: "the prompt" }, { at: [13.6, -1.2, 0], text: "the answer" }]} label={s ? `Pass ${s + 1}: one new token goes through 8 layers` : "Pass 1: all 8 prompt tokens go through 8 layers together"} />
      <Slider label="Pass" value={s} min={0} max={N} onChange={setS} format={(v) => String(v + 1)} />
      <Stats items={[["Phase", s ? "Decode" : "Prefill"], ["Tokens in this pass", s ? 1 : P], ["Tokens saved from before", s ? P + s - 1 : 0]]} />
    </>
  );
}

const COSTS: [string, number, Tone][] = [["INT8 multiply", 0.2, "sage"], ["FP16 multiply-add", 1.5, "blue"], ["FP32 multiply", 3.7, "plum"], ["Memory read, 64 bits", 1300, "ochre"]];
export function EnergyCubes() {
  const side = COSTS.map((c) => 9 * Math.cbrt(c[1] / 1300)), xs = [0, 2.3, 5, 8.6];
  return (
    <>
      <Solid blocks={COSTS.map((c, i) => ({ at: [xs[i], -side[i] / 2, 0], size: [side[i], side[i], side[i]], tone: c[2] }))} center={[7, 0, 4.4]} span={28} yaw={-0.4} label="Energy of four operations drawn as volumes, with a memory read far larger than the rest" />
      <Stats items={COSTS.map((c) => [c[0], `${c[1].toLocaleString("en-US")} pJ`])} />
    </>
  );
}

export function VideoBox() {
  const [s, setS] = useState(5), [r, setR] = useState<"480p" | "720p">("720p");
  const f = 4 * s + 1, [h, w] = r === "720p" ? [45, 80] : [30, 52], n = f * h * w;
  return (
    <>
      <Choice label="Picture size" value={r} onChange={setR} options={[{ value: "480p", label: "480p" }, { value: "720p", label: "720p" }]} />
      <Solid blocks={[{ at: [0, 0, 0], size: [w / 8, f / 3, h / 8], tone: "clay", cells: [Math.round(w / 4), f, Math.round(h / 4)] }]} center={[4.5, 5, 2.8]} span={30} yaw={-0.75} tags={[{ at: [w / 16, -1.3, 0], text: "one picture" }, { at: [w / 8 + 1.6, f / 6, 0], text: "time →" }]} label={`${n} tokens for ${s} seconds of ${r} video`} />
      <Slider label="Length" value={s} min={1} max={10} onChange={setS} format={(v) => `${v} s`} />
      <Stats items={[["Tokens in every pass", n.toLocaleString("en-US")], ["Pairs for attention", `${(n * n / 1e9).toFixed(1)} billion`]]} />
    </>
  );
}

export function RackField() {
  const [k, setK] = useState(100);
  const racks = Math.ceil((k * 1000) / 72);
  const blocks = useMemo(() => { const b: Block[] = []; for (let r = 0; r * 20 < racks; r++) { const n = Math.min(20, racks - r * 20); b.push({ at: [(r % 5) * 11, Math.floor(r / 5) * 2, 0], size: [n * 0.5, 0.8, 1.5], tone: "clay", cells: [n, 1, 1] }); } return b; }, [racks]);
  const rows = Math.ceil(Math.ceil(racks / 20) / 5);
  return (
    <>
      <Solid blocks={blocks} center={[26, rows - 1, 0.6]} span={Math.max(58, 46 + rows * 1.7)} label={`${racks} racks for ${k} thousand GPUs`} />
      <Slider label="GPUs" value={k} min={1} max={100} onChange={setK} format={(v) => `${v},000`} />
      <Stats items={[["Racks of 72 GPUs", racks.toLocaleString("en-US")], ["Power of the racks", `${(racks * 0.12).toFixed(racks < 100 ? 1 : 0)} MW`]]} />
    </>
  );
}

export function DiaryOrNotepad() {
  const [e, setE] = useState(5);
  const kib = 2 ** e, kv = kib * 1024 * 131072, state = 64 * 5120 * 20 * 2, side = (v: number) => 8 * Math.cbrt(v / (131072 * 131072)), a = side(kv), b = side(state);
  return (
    <>
      <Solid blocks={[{ at: [-a / 2 - 1.5, -a / 2, 0], size: [a, a, a], tone: "plum", cells: [8, 8, 8] }, { at: [6, -b / 2, 0], size: [b, b, b], tone: "sage" }]} center={[0.6, 0, 3.6]} span={24} yaw={-0.4} tags={[{ at: [-1.5, -a / 2 - 1.3, 0], text: "KV cache", tone: "plum" }, { at: [6.4, -1.8, 0], text: "Mamba state", tone: "sage" }]} label={`Cache of ${(kv / 2 ** 30).toFixed(2)} gibibytes beside a state of 13 megabytes`} />
      <Slider label="Text length" value={e} min={0} max={7} onChange={setE} format={(v) => `${2 ** v}K`} />
      <Stats items={[["KV cache (Llama 3 8B)", kv < 2 ** 30 ? `${kv / 2 ** 20} MiB` : `${kv / 2 ** 30} GiB`], ["State (Mamba 2.8B)", "13 MB, always"], ["Difference", `${Math.round(kv / state).toLocaleString("en-US")}×`]]} />
    </>
  );
}

const FAMILY: [string, number, Tone][] = [["671B", 671, "clay"], ["70B", 70, "ochre"], ["32B", 32, "sage"], ["8B", 8, "teal"], ["1.5B", 1.5, "blue"]];
export function TeacherAndStudents() {
  let x = 0;
  const blocks: Block[] = [], tags: Tag[] = [];
  FAMILY.forEach(([n, p, t]) => { const s = 8 * Math.cbrt(p / 671); blocks.push({ at: [x, -s / 2, 0], size: [s, s, s], tone: t }); tags.push({ at: [x + s / 2, -s / 2 - 1.2, 0], text: n }); x += s + 1.5; });
  return <Solid blocks={blocks} tags={tags} center={[x / 2 - 1, 0, 2.6]} span={27} yaw={-0.35} label="A 671 billion parameter teacher beside students of 70, 32, 8 and 1.5 billion" />;
}
