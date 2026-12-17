import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/ui";

export type TabItem = {
  id: string;
  label: ReactNode;
  href?: string;
  count?: ReactNode;
  icon?: ReactNode;
};

export function Tabs({
  items,
  active,
  onChange,
  className,
  ariaLabel,
}: {
  items: TabItem[];
  active: string;
  onChange?: (id: string) => void;
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <nav aria-label={ariaLabel} className={cn("flex items-center gap-1 overflow-x-auto border-b border-line", className)}>
      {items.map((item) => {
        const selected = item.id === active;
        const content = (
          <>
            {item.icon}
            <span>{item.label}</span>
            {item.count !== undefined ? (
              <span
                className={cn(
                  "tabular rounded-full px-1.5 text-[11px] leading-[18px]",
                  selected ? "bg-accent-soft text-accent-ink" : "bg-hover text-muted",
                )}
              >
                {item.count}
              </span>
            ) : null}
          </>
        );
        const classes = cn(
          "relative -mb-px inline-flex h-10 shrink-0 items-center gap-2 border-b-2 px-3 text-[13.5px] font-medium transition-colors [&_svg]:size-4",
          selected
            ? "border-ink text-ink [&_svg]:text-ink"
            : "border-transparent text-muted hover:text-ink [&_svg]:text-muted-strong",
        );
        return item.href ? (
          <Link
            key={item.id}
            href={item.href}
            prefetch={false}
            aria-current={selected ? "page" : undefined}
            className={classes}
          >
            {content}
          </Link>
        ) : (
          <button
            key={item.id}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange?.(item.id)}
            className={classes}
          >
            {content}
          </button>
        );
      })}
    </nav>
  );
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  className,
  size = "md",
  ariaLabel,
}: {
  options: Array<{ value: T; label: ReactNode; title?: string }>;
  value: T;
  onChange: (value: T) => void;
  className?: string;
  size?: "sm" | "md";
  ariaLabel?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn(
        "inline-flex items-center gap-0.5 rounded-[var(--radius)] border border-line bg-panel p-0.5",
        className,
      )}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            title={option.title}
            onClick={() => onChange(option.value)}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-[calc(var(--radius)-3px)] font-medium whitespace-nowrap transition-[background,color,box-shadow] duration-150 [&_svg]:size-3.5",
              size === "sm" ? "h-7 px-2.5 text-[12px]" : "h-8 px-3 text-[12.5px]",
              selected ? "bg-card text-ink shadow-sm" : "text-muted hover:text-ink",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
