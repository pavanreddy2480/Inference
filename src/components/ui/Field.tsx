"use client";

import {
  forwardRef,
  useRef,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/ui";

const fieldBase =
  "w-full rounded-[var(--radius-sm)] border border-line bg-card text-[13.5px] text-ink shadow-sm transition-[border-color,box-shadow] placeholder:text-muted-strong focus:border-[color-mix(in_srgb,var(--accent)_50%,var(--line))] focus:shadow-[0_0_0_3px_var(--accent-soft)] focus:outline-none";

export const TextField = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function TextField({ className, ...props }, ref) {
    return <input ref={ref} className={cn(fieldBase, "h-[var(--control-h)] min-h-9 px-3", className)} {...props} />;
  },
);

const INDENT = "    ";

/**
 * Tab inserts four spaces and Shift+Tab removes up to four at the start of each
 * selected line. Uses execCommand so the change goes through React's onChange
 * and stays in the undo history. After Escape, Tab moves focus as usual.
 */
function handleIndentKey(event: KeyboardEvent<HTMLTextAreaElement>, escaped: { current: boolean }) {
  if (event.key === "Escape") {
    escaped.current = true;
    return;
  }
  // Holding Shift (for Shift+Tab) mustn't cancel the Escape.
  if (event.key === "Shift" || event.key === "Control" || event.key === "Alt" || event.key === "Meta") {
    return;
  }
  if (event.key !== "Tab" || escaped.current || event.metaKey || event.ctrlKey || event.altKey) {
    escaped.current = false;
    return;
  }
  const area = event.currentTarget;
  event.preventDefault();
  const { selectionStart: start, selectionEnd: end, value } = area;
  if (!event.shiftKey && start === end) {
    document.execCommand("insertText", false, INDENT);
    return;
  }
  const lineStart = value.lastIndexOf("\n", start - 1) + 1;
  const block = value.slice(lineStart, end);
  const lines = block.split("\n");
  const next = event.shiftKey
    ? lines.map((line) => line.replace(/^ {1,4}/, "")).join("\n")
    : lines.map((line) => INDENT + line).join("\n");
  area.setSelectionRange(lineStart, end);
  document.execCommand("insertText", false, next);
  area.setSelectionRange(lineStart, lineStart + next.length);
}

type TextAreaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  /** Tab indents with four spaces instead of leaving the field. */
  indentWithTab?: boolean;
};

export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(function TextArea(
  { className, indentWithTab = false, onKeyDown, ...props },
  ref,
) {
  const escaped = useRef(false);
  return (
    <textarea
      ref={ref}
      className={cn(fieldBase, "min-h-24 px-3 py-2.5 leading-relaxed", className)}
      onKeyDown={(event) => {
        if (indentWithTab) handleIndentKey(event, escaped);
        onKeyDown?.(event);
      }}
      {...props}
    />
  );
});

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className={cn("relative", className)}>
      <select className={cn(fieldBase, "h-[var(--control-h)] min-h-9 appearance-none pr-8 pl-3")} {...props}>
        {children}
      </select>
      <ChevronDown
        size={14}
        className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-muted"
        aria-hidden="true"
      />
    </div>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  disabled,
  id,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
  id?: string;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-[22px] w-[38px] shrink-0 items-center rounded-full border transition-colors duration-200 disabled:opacity-50",
        checked ? "border-transparent bg-accent" : "border-line-strong bg-hover",
      )}
    >
      <span
        className={cn(
          "inline-block size-4 rounded-full bg-card shadow-sm transition-transform duration-200 ease-out",
          checked ? "translate-x-[18px]" : "translate-x-[2px]",
        )}
      />
    </button>
  );
}

export function Slider({
  value,
  min,
  max,
  step,
  onChange,
  label,
  format,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  label: string;
  format?: (value: number) => ReactNode;
}) {
  const percent = ((value - min) / (max - min)) * 100;
  return (
    <div className="flex w-full items-center gap-3">
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.currentTarget.value))}
        className="ui-slider h-1.5 w-full cursor-pointer appearance-none rounded-full"
        style={{
          background: `linear-gradient(to right, var(--accent) ${percent}%, color-mix(in srgb, var(--ink) 10%, transparent) ${percent}%)`,
        }}
      />
      {format ? (
        <span className="tabular w-14 shrink-0 text-right text-[12.5px] text-muted">{format(value)}</span>
      ) : null}
    </div>
  );
}

export function FieldRow({
  label,
  description,
  children,
  htmlFor,
  className,
}: {
  label: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  htmlFor?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 border-b border-line py-4 last:border-b-0 sm:flex-row sm:items-center sm:justify-between sm:gap-8",
        className,
      )}
    >
      <div className="min-w-0 sm:max-w-[55%]">
        <label htmlFor={htmlFor} className="text-[14px] font-medium text-ink">
          {label}
        </label>
        {description ? <p className="mt-0.5 text-[12.5px] leading-relaxed text-muted">{description}</p> : null}
      </div>
      <div className="flex max-w-full min-w-0 shrink-0 items-center justify-start gap-2 overflow-x-auto sm:justify-end">{children}</div>
    </div>
  );
}
