import Link, { type LinkProps } from "next/link";
import { forwardRef, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/ui";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "quiet" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

const base =
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[var(--radius-sm)] font-medium no-underline transition-[background,border-color,color,box-shadow,transform] duration-150 ease-out select-none disabled:pointer-events-none disabled:opacity-50 active:scale-[0.97]";

const variants: Record<ButtonVariant, string> = {
  primary:
    "bg-ink text-bg shadow-sm hover:bg-[color-mix(in_srgb,var(--ink)_86%,var(--accent))] [&_svg]:text-current",
  secondary:
    "border border-line bg-card text-ink shadow-sm hover:border-line-strong hover:bg-hover [&_svg]:text-muted hover:[&_svg]:text-ink",
  ghost: "text-ink-soft hover:bg-hover hover:text-ink [&_svg]:text-muted hover:[&_svg]:text-ink",
  quiet: "text-muted hover:text-ink",
  danger: "border border-[color-mix(in_srgb,var(--danger)_35%,var(--line))] bg-card text-danger hover:bg-danger-soft",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-8 px-2.5 text-[12.5px]",
  md: "h-[var(--control-h)] min-h-9 px-3.5 text-[13px]",
  lg: "h-11 px-5 text-[14px]",
};

export function buttonClass(variant: ButtonVariant = "secondary", size: ButtonSize = "md", className?: string) {
  return cn(base, variants[variant], sizes[size], className);
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  trailing?: ReactNode;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "md", icon, trailing, className, children, type = "button", ...props },
  ref,
) {
  return (
    <button ref={ref} type={type} className={buttonClass(variant, size, className)} {...props}>
      {icon}
      {children}
      {trailing}
    </button>
  );
});

type ButtonLinkProps = LinkProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof LinkProps> & {
    variant?: ButtonVariant;
    size?: ButtonSize;
    icon?: ReactNode;
    trailing?: ReactNode;
  };

export function ButtonLink({
  variant = "secondary",
  size = "md",
  icon,
  trailing,
  className,
  children,
  prefetch = false,
  ...props
}: ButtonLinkProps) {
  return (
    <Link prefetch={prefetch} className={buttonClass(variant, size, className)} {...props}>
      {icon}
      {children}
      {trailing}
    </Link>
  );
}

type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  size?: "sm" | "md";
  active?: boolean;
};

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, size = "md", active, className, children, type = "button", ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-muted transition-colors duration-150 hover:bg-hover hover:text-ink disabled:pointer-events-none disabled:opacity-40",
        size === "sm" ? "size-7" : "size-9",
        active && "bg-accent-soft text-accent-ink",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
});
