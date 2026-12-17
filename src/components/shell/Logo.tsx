import { cn } from "@/lib/ui";

/** Inference mark: a neuron-like node feeding forward through three layers. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("shrink-0", className)} aria-hidden="true">
      <rect x="2" y="2" width="60" height="60" rx="16" fill="var(--accent)" fillOpacity="0.16" stroke="var(--accent)" strokeOpacity="0.5" strokeWidth="2.5" />
      {[[16, 20], [16, 44], [32, 14], [32, 32], [32, 50], [48, 32]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="4.2" fill="var(--accent-strong)" />
      ))}
      <g stroke="var(--accent-strong)" strokeWidth="1.6" strokeOpacity="0.6" fill="none">
        <path d="M16 20 L32 14 M16 20 L32 32 M16 44 L32 32 M16 44 L32 50 M32 14 L48 32 M32 32 L48 32 M32 50 L48 32" />
      </g>
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("font-display font-medium tracking-[-0.01em] text-ink", className)}>
      Infer<em className="text-accent-ink">ence</em>
    </span>
  );
}
