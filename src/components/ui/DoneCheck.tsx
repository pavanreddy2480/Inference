"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/ui";

/**
 * Round "mark complete" checkbox. Plays a small pop, draw and ring burst when
 * it flips to checked (by click or keyboard shortcut), never on first render.
 */
export function DoneCheck({
  checked,
  onChange,
  label,
  size = 22,
  shape = "round",
  className,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  size?: 18 | 20 | 22;
  shape?: "round" | "square";
  className?: string;
}) {
  const [previous, setPrevious] = useState(checked);
  const [pop, setPop] = useState(false);

  if (checked !== previous) {
    setPrevious(checked);
    setPop(checked);
  }

  return (
    <label
      className={cn(
        "done-check relative grid shrink-0 cursor-pointer place-items-center",
        shape === "round" ? "rounded-full" : "rounded-[5px]",
        className,
      )}
      style={{ width: size, height: size }}
      data-pop={pop ? "true" : undefined}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) setPop(false);
      }}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.currentTarget.checked)}
        aria-label={label}
        className={cn(
          "peer size-full cursor-pointer appearance-none border-[1.5px] border-line-strong bg-card transition-colors duration-150 checked:border-success checked:bg-success hover:border-success focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]",
          shape === "round" ? "rounded-full" : "rounded-[5px]",
        )}
      />
      <Check
        size={size >= 22 ? 12 : 11}
        strokeWidth={3}
        aria-hidden="true"
        className="pointer-events-none absolute text-bg opacity-0 peer-checked:opacity-100"
      />
    </label>
  );
}
