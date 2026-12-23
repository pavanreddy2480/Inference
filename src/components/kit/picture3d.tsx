"use client";
/**
 * A rendered 3D picture with numbered markers. Tap a marker, or its name underneath, to read what that part does.
 * Some pictures also move: drag one to turn it, or use its slider to step it. Those are ready-made frames, so they stay smooth and detailed.
 * The pictures come from scripts/render3d, which also works out where each marker belongs. The words are in ./scenes.ts.
 */
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import Image from "next/image";
import { FigTitle, figSay, pill, Range, ring } from "./plate";
import { scenes, type SceneName } from "./scenes";

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export function Picture3D({ scene, title, caption }: { scene: SceneName; title: string; caption: ReactNode }) {
  const { image, points, alt, parts, move } = scenes[scene];
  const count = move?.points.length ?? 0, first = move?.first ?? 0;
  const [on, setOn] = useState(0);
  const [frame, setFrame] = useState(first);
  const [near, setNear] = useState(false);
  const [ready, setReady] = useState<number[]>([]);
  const box = useRef<HTMLDivElement>(null), grab = useRef<{ x: number; frame: number } | null>(null);

  // Fetch the extra frames only when the reader gets close to the picture.
  useEffect(() => {
    if (!count || !box.current) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect(); } }, { rootMargin: "500px" });
    io.observe(box.current);
    return () => io.disconnect();
  }, [count]);

  // Until a frame has arrived, show the closest one that has.
  const shown = [first, ...ready].reduce((a, b) => (Math.abs(b - frame) < Math.abs(a - frame) ? b : a), first);
  const at = (count && shown !== first ? move!.points[shown] : points) as Record<string, number[]>;
  const [, name, text] = parts[on];
  const turn = move?.how === "turn" && count > 0;
  const drag = turn ? {
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
      if ((e.target as HTMLElement).closest("button")) return;
      grab.current = { x: e.clientX, frame }; e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
      const g = grab.current; if (!g) return;
      const step = Math.round(((e.clientX - g.x) / e.currentTarget.clientWidth) * count * 1.3);
      setFrame(Math.max(0, Math.min(count - 1, g.frame - step)));
    },
    onPointerUp: () => { grab.current = null; }, onPointerCancel: () => { grab.current = null; },
  } : {};

  return (
    <figure className="my-12 font-sans" data-no-highlight aria-label={title}>
      <div className="overflow-hidden rounded-2xl bg-card shadow-[var(--shadow-md)] ring-1 ring-line">
        <div className="px-4 pt-4 sm:px-7 sm:pt-7 [&>div]:mb-0"><FigTitle>{title}</FigTitle></div>
        <div ref={box} {...drag} className={`render3d relative ${turn ? "cursor-grab touch-pan-y select-none active:cursor-grabbing" : ""}`}>
          <Image src={image} alt={alt} draggable={false} sizes="(max-width: 760px) 100vw, 760px" className={`block h-auto w-full ${shown === first ? "" : "opacity-0"}`} />
          {near && move && move.points.map((_, i) => i !== first && (
            <img key={i} src={`${base}/3d/${scene}/${i}.webp`} alt="" draggable={false} onLoad={() => setReady((r) => [...r, i])}
              className={`pointer-events-none absolute inset-0 h-full w-full ${i === shown ? "" : "opacity-0"}`} />
          ))}
          {parts.map(([key, label], i) => {
            const [x, y] = at[key];
            return (
              <button key={key} type="button" onClick={() => setOn(i)} aria-label={label} aria-pressed={i === on} hidden={x < 0.01 || x > 0.99 || y < 0.01 || y > 0.99}
                style={{ left: `${(x * 100).toFixed(1)}%`, top: `${(y * 100).toFixed(1)}%` }}
                className={`absolute size-6 -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full text-center text-xs font-semibold tabular-nums shadow-md ring-2 sm:size-7 sm:text-sm ${ring} ${i === on ? "z-10 scale-115 bg-[#b5472f] text-white ring-white" : "bg-white text-[#2b2622] ring-black/15 hover:scale-110"}`}>
                {i + 1}
              </button>
            );
          })}
        </div>
        <div className="p-4 pt-3 sm:px-7 sm:pb-7">
          {count > 0 && <div className="mb-4"><Range label={move!.label} min={0} max={count - 1} value={frame} onChange={setFrame} show={move!.show?.[frame] ?? ""} /></div>}
          <div className="flex flex-wrap gap-2">
            {parts.map(([key, label], i) => (
              <button key={key} type="button" onClick={() => setOn(i)} aria-pressed={i === on} className={pill(i === on)}><span className="mr-1.5 tabular-nums opacity-60">{i + 1}</span>{label}</button>
            ))}
          </div>
          <div aria-live="polite" className="mt-4 min-h-[4.9em] text-[1rem] leading-relaxed text-soft sm:min-h-[3.3em]"><strong className="text-ink">{name}.</strong> {text}</div>
          <figcaption className={figSay.replace("mt-5", "mt-3")}>{caption}</figcaption>
        </div>
      </div>
    </figure>
  );
}
