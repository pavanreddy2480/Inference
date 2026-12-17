import Link from "next/link";
import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/ui";

export function DataList({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      role="list"
      className={cn("overflow-hidden rounded-[var(--radius-lg)] border border-line bg-card shadow-sm", className)}
      {...props}
    />
  );
}

type ListRowProps = {
  href?: string;
  onClick?: () => void;
  leading?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  meta?: ReactNode;
  trailing?: ReactNode;
  active?: boolean;
  muted?: boolean;
  className?: string;
  accent?: string;
  dataIndex?: number;
  ariaLabel?: string;
};

export function ListRow({
  href,
  onClick,
  leading,
  title,
  subtitle,
  meta,
  trailing,
  active,
  muted,
  className,
  accent,
  dataIndex,
  ariaLabel,
}: ListRowProps) {
  const body = (
    <>
      {leading ? <div className="flex shrink-0 items-center">{leading}</div> : null}
      <div className="min-w-0 flex-1">
        <div className={cn("truncate text-[14px] font-medium", muted ? "text-muted line-through decoration-line-strong" : "text-ink")}>
          {title}
        </div>
        {subtitle ? <div className="mt-0.5 truncate text-[12.5px] text-muted">{subtitle}</div> : null}
      </div>
      {meta ? <div className="hidden shrink-0 items-center gap-2 text-[12px] text-muted sm:flex">{meta}</div> : null}
    </>
  );

  const rowClass = cn(
    "group relative flex min-h-14 items-center gap-3.5 border-b border-line px-4 py-2.5 last:border-b-0 transition-colors duration-100",
    (href || onClick) && "hover:bg-hover",
    active && "bg-hover before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-r before:bg-accent",
    className,
  );

  return (
    <div
      role="listitem"
      className={rowClass}
      data-list-index={dataIndex}
      style={accent ? ({ "--row-accent": accent } as React.CSSProperties) : undefined}
    >
      {href ? (
        <Link href={href} prefetch={false} aria-label={ariaLabel} className="flex min-w-0 flex-1 items-center gap-3.5 no-underline outline-none after:absolute after:inset-0 focus-visible:after:rounded-[var(--radius-sm)] focus-visible:after:outline-2 focus-visible:after:outline-[var(--focus)]">
          {body}
        </Link>
      ) : onClick ? (
        <button type="button" onClick={onClick} className="flex min-w-0 flex-1 items-center gap-3.5 text-left">
          {body}
        </button>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-3.5">{body}</div>
      )}
      {trailing ? <div className="relative z-10 flex shrink-0 items-center gap-1">{trailing}</div> : null}
    </div>
  );
}
