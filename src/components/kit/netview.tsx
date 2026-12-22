"use client";
/** The digit network drawn whole: image → 12 neurons (shown as their weight pictures) → 10 answers. */
import type { Net, forward } from "@/lib/digit-net";
import { Cells, Draw, ink, LOOK, NEG, POS, Text } from "./plate";

type Run = ReturnType<typeof forward>;
export function NetView({ x, net, run, stage = 3, focus, onFocus, tiles, tileMax = 0.9, back, target }: {
  x: number[]; net: Net; run: Run; stage?: number; focus?: number; onFocus?: (k: number) => void;
  /** Pictures for the neurons; their weights unless given (for example, gradients). */
  tiles?: number[][]; tileMax?: number;
  /** Draw correction flowing right to left instead of signal flowing left to right: one strength per neuron. */
  back?: number[]; target?: number;
}) {
  const f = focus ?? run.best, hm = Math.max(0.01, ...run.h);
  return (
    <Draw h={(w) => 12 * (w < 440 ? 29 : 37) + 26} label={`A network reading an image. Its answer is ${run.best}, with ${Math.round(run.p[run.best] * 100)} percent.`}>
      {(w, H) => {
        const small = w < 440, row = small ? 29 : 37, t = row - 5, g = Math.min(150, w * 0.25), top = 24, mid = top + (H - top) / 2;
        const tx = w * (small ? 0.36 : 0.43), nx = tx + t + (small ? 9 : 14), ox = w * (small ? 0.68 : 0.79), oy = (k: number) => top + ((k + 0.5) * (H - top)) / 10, ty = (i: number) => top + i * row;
        const bw = w - ox - 18 - 44, bm = Math.max(0.01, ...(back ?? [0]));
        const push = run.h.map((h, i) => h * net.V[f][i]), pm = Math.max(0.01, ...push.map(Math.abs));
        const curve = (x1: number, y1: number, x2: number, y2: number) => { const m = (x1 + x2) / 2; return `M${x1.toFixed(1)} ${y1.toFixed(1)}C${m.toFixed(1)} ${y1.toFixed(1)} ${m.toFixed(1)} ${y2.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`; };
        const lit = (n: number) => ({ opacity: stage >= n ? 1 : 0.12, transition: "opacity .45s" });
        return <>
          <Text x={g / 2} y={13} c="var(--muted)">64 inputs</Text><Text x={tx + t / 2} y={13} c="var(--muted)">12 neurons</Text><Text x={w - (w - ox) / 2} y={13} c="var(--muted)">10 answers</Text>
          <g fill="none">
            {run.h.map((h, i) => {
              const v = back ? back[i] / bm : h / hm;
              return <path key={i} d={curve(g + 4, mid + (i - 5.5) * (g / 14), tx - 5, ty(i) + t / 2)} stroke={back ? LOOK : "var(--ink)"} strokeWidth={(0.8 + 5 * v).toFixed(1)} strokeOpacity={v > 0 ? 0.25 + 0.35 * v : 0.1} style={lit(1)} />;
            })}
            <g style={lit(2)}>
              {net.V.map((r, k) => r.map((_, i) => k !== f && <path key={`${k}-${i}`} d={curve(nx + 6, ty(i) + t / 2, ox - 12, oy(k))} stroke="var(--ink)" strokeOpacity={0.05} />))}
              {push.map((v, i) => <path key={i} d={curve(nx + 6, ty(i) + t / 2, ox - 12, oy(f))} stroke={back ? LOOK : v >= 0 ? POS : NEG} strokeOpacity={back ? 0.6 : 0.8} strokeWidth={(0.6 + (small ? 5 : 7) * (back ? back[i] / bm : Math.abs(v) / pm)).toFixed(1)} />)}
            </g>
          </g>
          <Cells x={0} y={mid - g / 2} s={g} data={x} gap={1} />
          {run.h.map((h, i) => (
            <g key={i}>
              <Cells x={tx} y={ty(i)} s={t} data={(tiles ?? net.W)[i]} kind="sign" max={tileMax} />
              <circle cx={nx} cy={ty(i) + t / 2} r={small ? 6 : 8} fill={ink(stage >= 1 ? h / hm : 0)} stroke="var(--ink)" strokeOpacity={0.5} style={{ transition: "fill .4s" }} />
            </g>
          ))}
          {run.p.map((p, k) => (
            <g key={k} onClick={onFocus && (() => onFocus(k))} onKeyDown={onFocus && ((e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); onFocus(k); } })}
              role={onFocus && "button"} tabIndex={onFocus ? 0 : undefined} aria-label={onFocus && `Show why ${k}`} aria-pressed={onFocus && k === f} style={{ cursor: onFocus ? "pointer" : undefined }}>
              <rect x={ox - 10} y={oy(k) - (H - top) / 20 + 1} width={w - ox + 10} height={(H - top) / 10 - 2} rx={6} fill={k === f && onFocus ? "var(--bg-sunken)" : "transparent"} />
              <Text x={ox} y={oy(k) + 6} size={small ? 16 : 18} bold={k === f}>{k}</Text>
              <g style={lit(3)}>
                <rect x={ox + 14} y={oy(k) - 7} width={Math.max(1.5, bw * p).toFixed(1)} height={14} rx={2} fill={k === run.best ? "var(--ink)" : "var(--muted-strong)"} style={{ transition: "width .3s" }} />
                {(p >= 0.05 || k === f) && <Text x={w - 6} y={oy(k) + 5} a="end" size={small ? 12 : 14}>{Math.round(p * 100)}%</Text>}
              </g>
              {target === k && <rect x={ox + 14} y={oy(k) - 9} width={bw} height={18} rx={3} fill="none" stroke={LOOK} strokeWidth={2.5} strokeDasharray="4 3" />}
            </g>
          ))}
        </>;
      }}
    </Draw>
  );
}
