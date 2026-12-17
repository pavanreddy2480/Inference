import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/ui";

export function Card({
  className,
  interactive,
  padded = true,
  ...props
}: HTMLAttributes<HTMLDivElement> & { interactive?: boolean; padded?: boolean }) {
  return (
    <div
      className={cn(
        "rounded-[var(--radius-lg)] border border-line bg-card shadow-sm",
        padded && "p-5",
        interactive && "transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-px hover:border-line-strong hover:shadow-md",
        className,
      )}
      {...props}
    />
  );
}

export function PageHeader({
  kicker,
  title,
  description,
  actions,
  className,
  children,
}: {
  kicker?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  /** Shows the duck mascot in this mood at the end of the header. */
  className?: string;
  children?: ReactNode;
}) {
  return (
    <header className={cn("animate-rise flex flex-col gap-5 pb-7 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0">
        {kicker ? (
          <p className="text-[11.5px] font-semibold uppercase tracking-[0.1em] text-accent-ink">{kicker}</p>
        ) : null}
        <h1 className="font-display mt-2 text-[clamp(2rem,3.6vw,2.9rem)] leading-[1.05] font-medium text-ink">
          {title}
        </h1>
        {description ? (
          <p className="mt-3 max-w-[40rem] text-[15px] leading-relaxed text-muted">{description}</p>
        ) : null}
        {children}
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {actions}
        </div>
      ) : null}
    </header>
  );
}

export function SectionHeader({
  title,
  meta,
  action,
  className,
  id,
}: {
  title: ReactNode;
  meta?: ReactNode;
  action?: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <div className={cn("mb-3.5 flex min-w-0 items-baseline justify-between gap-4", className)}>
      <div className="flex min-w-0 items-baseline gap-3">
        <h2 id={id} className="font-display shrink-0 text-[1.35rem] font-medium tracking-[-0.01em] text-ink">
          {title}
        </h2>
        {meta ? <span className="min-w-0 truncate text-[12.5px] text-muted">{meta}</span> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function Eyebrow({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn("text-[11px] font-semibold uppercase tracking-[0.09em] text-muted", className)}
      {...props}
    />
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  /** Shows the duck in this mood instead of the icon (falls back to the icon when the mascot is off). */
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-2 rounded-[var(--radius-lg)] border border-dashed border-line-strong px-6 py-10 text-center",
        className,
      )}
    >
      {icon ? <div className="mb-1 text-muted-strong [&_svg]:size-6">{icon}</div> : null}
      <p className="font-display text-lg text-ink">{title}</p>
      {description ? <p className="max-w-sm text-[13.5px] leading-relaxed text-muted">{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-[var(--radius-sm)] bg-hover", className)} aria-hidden="true" />;
}

export function Divider({ className }: { className?: string }) {
  return <hr className={cn("border-0 border-t border-line", className)} />;
}
