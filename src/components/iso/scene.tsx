"use client";
/**
 * Anatomy figures on this site: solid isometric machines drawn with the Anatomy skill's kit (.claude/skills/anatomy).
 * iso-kit.ts, lathe.mjs and iso.css are copies of the skill's files; site.css maps their colours to the theme.
 * Art is built as SVG strings from numbers only, never from anything a reader typed.
 */
import { memo, useEffect, useRef, useState, type ReactNode } from "react";
import { Text, useWidth } from "@/components/kit/plate";
import "./iso.css";
import "./site.css";

/** `children` gets the text scale: multiply a pixel size by it to keep labels readable on a phone. */
export function Scene({ w = 640, h, label, children }: { w?: number; h: number; label: string; children: (f: number) => ReactNode }) {
  const [ref, px] = useWidth<HTMLDivElement>();
  return (
    <div ref={ref} className="iso iso-site w-full">
      <svg viewBox={`0 0 ${w} ${h}`} role="group" aria-label={label} className="iso-svg" style={{ fontFamily: "var(--font-ui)" }}>{children(w / Math.max(280, px))}</svg>
    </div>
  );
}

/** A piece of finished art. Give it a transform to move it without rebuilding it. */
export const Art = memo(function Art({ html, transform, opacity }: { html: string; transform?: string; opacity?: number }) {
  return <g transform={transform} opacity={opacity} dangerouslySetInnerHTML={{ __html: html }} />;
});

export function Name({ at, f, children, a = "middle", c, dy = 0, size = 14 }: { at: [number, number]; f: number; children: ReactNode; a?: "start" | "middle" | "end"; c?: string; dy?: number; size?: number }) {
  return <Text x={at[0]} y={at[1] + dy * f} size={+(size * f).toFixed(1)} a={a} c={c} bold halo>{children}</Text>;
}

/** Runs 0 → 1 over `ms` each time `key` changes. Rests at 1, and jumps there when the reader prefers reduced motion. */
export function useClip(key: string | number, ms: number) {
  const [t, setT] = useState(1);
  const seen = useRef(key);
  useEffect(() => {
    if (seen.current === key) return;
    seen.current = key;
    if (!ms || matchMedia("(prefers-reduced-motion: reduce)").matches) { setT(1); return; }
    let raf = 0, at = 0, last = 0;
    setT(0);
    raf = requestAnimationFrame(function tick(now) {
      at += last ? Math.min(now - last, 34) : 0; last = now;
      const p = Math.min(1, at / ms);
      setT(p);
      if (p < 1) raf = requestAnimationFrame(tick);
    });
    return () => { cancelAnimationFrame(raf); seen.current = key; };
  }, [key, ms]);
  return t;
}

/** Eased progress of one stage of a clip: 0 before `a`, 1 after `b`. */
export const stage = (t: number, a: number, b: number) => { const p = Math.max(0, Math.min(1, (t - a) / (b - a))); return p * p * (3 - 2 * p); };
