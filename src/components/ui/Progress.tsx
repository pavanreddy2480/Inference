"use client";

import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/ui";

export function ProgressBar({
  value,
  max = 100,
  color,
  className,
  size = "md",
  label,
}: {
  value: number;
  max?: number;
  color?: string;
  className?: string;
  size?: "xs" | "sm" | "md";
  label?: string;
}) {
  const percent = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-label={label}
      className={cn(
        "w-full overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--ink)_8%,transparent)]",
        size === "xs" ? "h-1" : size === "sm" ? "h-1.5" : "h-2",
        className,
      )}
    >
      <div
        className="animate-grow-x h-full origin-left rounded-full transition-[width] duration-500 ease-out"
        style={{ width: `${percent}%`, background: color ?? "var(--accent)" }}
      />
    </div>
  );
}

export function ProgressRing({
  value,
  max = 100,
  size = 44,
  stroke = 4,
  color,
  children,
  className,
  label,
}: {
  value: number;
  max?: number;
  size?: number;
  stroke?: number;
  color?: string;
  children?: ReactNode;
  className?: string;
  label?: string;
}) {
  const percent = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  return (
    <div
      className={cn("relative inline-grid shrink-0 place-items-center", className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={label ?? `${Math.round(percent * 100)}%`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          stroke="color-mix(in srgb, var(--ink) 9%, transparent)"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          stroke={color ?? "var(--accent)"}
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - percent)}
          className="animate-ring-in"
          style={{ transition: "stroke-dashoffset 600ms var(--ease-out)", ["--ring-c" as string]: circumference } as CSSProperties}
        />
      </svg>
      {children ? <div className="absolute inset-0 grid place-items-center">{children}</div> : null}
    </div>
  );
}

export type HeatmapDay = { day: string; value: number; label?: string };

/** Minutes → shade. Fixed steps (not relative to the best day) so a normal study day reads clearly. */
const EMPTY_CELL = "color-mix(in srgb, var(--ink) 7%, transparent)";

/**
 * Study calendar: one column per week (Sunday on top). Any day you studied is
 * full accent, so worked days pop; days off stay a faint grey.
 */
export function Heatmap({
  days,
  weeks = 12,
  className,
  cell = 13,
  legend = true,
}: {
  days: HeatmapDay[];
  weeks?: number;
  /** @deprecated Every studied day is the same colour now. */
  max?: number;
  className?: string;
  cell?: number;
  legend?: boolean;
}) {
  const byDay = new Map(days.map((item) => [item.day, item]));
  const today = new Date();
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const start = new Date(end);
  start.setDate(end.getDate() - (weeks - 1) * 7 - end.getDay());

  const columns: Array<Array<{ key: string; value: number; label?: string; future: boolean }>> = [];
  const cursor = new Date(start);
  while (columns.length < weeks) {
    const column: (typeof columns)[number] = [];
    for (let weekday = 0; weekday < 7; weekday++) {
      const key = toKey(cursor);
      const item = byDay.get(key);
      column.push({ key, value: item?.value ?? 0, label: item?.label, future: cursor > end });
      cursor.setDate(cursor.getDate() + 1);
    }
    columns.push(column);
  }

  return (
    <div className={cn("w-full", className)}>
      <div className="flex gap-[3px]" role="img" aria-label="Study activity heatmap">
        {columns.map((column, index) => (
          <div
            key={index}
            className="animate-cell-in flex min-w-0 flex-col gap-[3px]"
            // Full size when there's room; shrinks evenly instead of scrolling when there isn't.
            style={{ flex: `0 1 ${cell}px`, animationDelay: `${index * 18}ms` }}
          >
            {column.map((item) => (
              <span
                key={item.key}
                title={item.future ? undefined : `${item.key}: ${item.value > 0 ? (item.label ?? "Studied") : "No study"}`}
                className="aspect-square w-full rounded-[3px]"
                style={{
                  background: item.future ? "transparent" : item.value > 0 ? "var(--accent)" : EMPTY_CELL,
                }}
              />
            ))}
          </div>
        ))}
      </div>
      {legend ? (
        <div className="mt-3 flex items-center justify-end gap-3 text-[11.5px] text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-[2px]" style={{ background: EMPTY_CELL }} /> No study
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-[2px] bg-accent" /> Studied
          </span>
        </div>
      ) : null}
    </div>
  );
}

function toKey(date: Date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

export function Stat({
  label,
  value,
  hint,
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <p className="text-[11.5px] font-medium uppercase tracking-[0.08em] text-muted">{label}</p>
      <p className="font-display tabular mt-1 text-[1.9rem] leading-none font-medium text-ink">{value}</p>
      {hint ? <p className="mt-1.5 text-[12.5px] text-muted">{hint}</p> : null}
    </div>
  );
}
