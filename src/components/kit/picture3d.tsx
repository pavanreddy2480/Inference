"use client";
/**
 * A rendered 3D picture with numbered markers. Tap a marker, or its name underneath, to read what that part does.
 * The pictures come from scripts/render3d, which also works out where each marker belongs. The words are in ./scenes.ts.
 */
import { useState, type ReactNode } from "react";
import Image from "next/image";
import { scenes, type SceneName } from "./scenes";

const ring = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]";

export function Picture3D({ scene, caption }: { scene: SceneName; caption: ReactNode }) {
  const { image, points, alt, parts } = scenes[scene];
  const [on, setOn] = useState(0);
  const [, name, text] = parts[on];
  const at = points as unknown as Record<string, number[]>;
  return (
    <figure className="my-9 font-sans" data-no-highlight>
      <div className="overflow-hidden rounded-2xl border border-line bg-card shadow-[var(--shadow-md)]">
        <div className="render3d relative">
          <Image src={image} alt={alt} sizes="(max-width: 760px) 100vw, 760px" className="block h-auto w-full" />
          {parts.map(([key, label], i) => (
            <button key={key} type="button" onClick={() => setOn(i)} aria-label={label} aria-pressed={i === on}
              style={{ left: `${(at[key][0] * 100).toFixed(1)}%`, top: `${(at[key][1] * 100).toFixed(1)}%` }}
              className={`absolute grid size-6 -translate-x-1/2 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-xs font-semibold tabular-nums shadow-md ring-2 transition sm:size-7 sm:text-sm ${ring} ${i === on ? "z-10 scale-115 bg-[#b5472f] text-white ring-white" : "bg-white text-[#2b2622] ring-black/15 hover:scale-110"}`}>
              {i + 1}
            </button>
          ))}
        </div>
        <div className="border-t border-line p-4 sm:p-6">
          <div className="flex flex-wrap gap-2">
            {parts.map(([key, label], i) => (
              <button key={key} type="button" onClick={() => setOn(i)} aria-pressed={i === on}
                className={`min-h-9 cursor-pointer rounded-full px-3 text-sm transition ${ring} ${i === on ? "bg-[var(--ink)] text-[var(--card)]" : "bg-sunken text-ink hover:bg-hover"}`}>
                <span className="mr-1.5 tabular-nums opacity-60">{i + 1}</span>{label}
              </button>
            ))}
          </div>
          <p aria-live="polite" className="m-0! mt-4! min-h-[4.6em] text-[0.95rem] leading-relaxed text-soft sm:min-h-[3.2em]"><strong className="text-ink">{name}.</strong> {text}</p>
        </div>
      </div>
      <figcaption className="mt-2 px-1 text-center text-sm text-muted">{caption}</figcaption>
    </figure>
  );
}
