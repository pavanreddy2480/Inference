"use client";

import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/ui";

export type Tone = "neutral" | "accent" | "success" | "warning" | "danger" | "info" | "plum";

const tones: Record<Tone, string> = {
  neutral: "bg-hover text-ink-soft",
  accent: "bg-accent-soft text-accent-ink",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  info: "bg-info-soft text-info",
  plum: "bg-[color-mix(in_srgb,var(--plum)_14%,transparent)] text-plum",
};

export function Badge({
  tone = "neutral",
  className,
  ...props
}: HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center gap-1 rounded-full px-2 text-[11.5px] font-medium whitespace-nowrap",
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}

export function Dot({ color, className }: { color?: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-block size-2 shrink-0 rounded-full", className)}
      style={{ background: color ?? "var(--accent)" }}
    />
  );
}

/** Chip look, shared with links that should read as chips. */
export function chipClass(active?: boolean) {
  return cn(
    "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-medium no-underline transition-colors duration-150",
    active
      ? "border-[color-mix(in_srgb,var(--accent)_45%,var(--line))] bg-accent-soft text-ink"
      : "border-line bg-card text-ink-soft hover:border-line-strong hover:bg-hover hover:text-ink",
  );
}

export function Chip({
  active,
  className,
  children,
  count,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean; count?: ReactNode }) {
  return (
    <button
      type={type}
      aria-pressed={active}
      className={cn(chipClass(active), className)}
      {...props}
    >
      {children}
      {count !== undefined ? <span className="tabular text-muted">{count}</span> : null}
    </button>
  );
}

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-[4px] border border-line border-b-2 bg-card px-1 font-mono text-[10.5px] leading-none font-medium text-muted",
        className,
      )}
    >
      {children}
    </kbd>
  );
}

function formatBinding(binding: string | null | undefined): string[][] {
  if (!binding) return [];
  const mac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
  return [binding.split("+").map((k) => (k === "Mod" ? (mac ? "⌘" : "Ctrl") : k === "Shift" ? (mac ? "⇧" : "Shift") : k))];
}

export function KeyCombo({ binding, className }: { binding: string | null | undefined; className?: string }) {
  const sequence = formatBinding(binding);
  if (sequence.length === 0) return null;
  return (
    <span className={cn("inline-flex items-center gap-1", className)} suppressHydrationWarning>
      {sequence.map((chord, chordIndex) => (
        <span key={chordIndex} className="inline-flex items-center gap-0.5">
          {chordIndex > 0 ? <span className="px-0.5 text-[10px] text-muted-strong">then</span> : null}
          {chord.map((part, index) => (
            <Kbd key={index}>{part}</Kbd>
          ))}
        </span>
      ))}
    </span>
  );
}

export function CommandKey({ command, className }: { command: string; className?: string }) {
  const binding = COMMAND_KEYS[command];
  return binding ? <KeyCombo binding={binding} className={className} /> : null;
}

const COMMAND_KEYS: Record<string, string> = { "palette.open": "Mod+K", "theme.toggle": "Mod+Shift+L", "sidebar.toggle": "Mod+B" };
