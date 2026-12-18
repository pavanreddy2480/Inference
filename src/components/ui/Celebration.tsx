"use client";
import { useEffect, useRef } from "react";
import { PartyPopper, X } from "lucide-react";
import { burstConfetti, burstFrom } from "@/lib/confetti";

/** Pondr's completion toast: a small confetti burst and a line of praise. */
export function CelebrationToast({ label, detail, onDismiss }: { label: string; detail: string; onDismiss: () => void }) {
  const dismiss = useRef(onDismiss);
  const toastRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    burstFrom(toastRef.current, { count: 36, spread: 150, arc: 120 });
    const later = window.setTimeout(() => burstConfetti(window.innerWidth / 2, window.innerHeight * 0.35, { count: 28, spread: 180, arc: 360 }), 220);
    return () => window.clearTimeout(later);
  }, []);
  useEffect(() => { dismiss.current = onDismiss; }, [onDismiss]);
  useEffect(() => { const id = window.setTimeout(() => dismiss.current(), 5000); return () => window.clearTimeout(id); }, []);

  return (
    <div ref={toastRef} role="status" aria-live="polite"
      className="animate-rise fixed inset-x-0 bottom-20 z-40 mx-auto flex w-[min(24rem,calc(100%-2rem))] items-center gap-3 rounded-[var(--radius-lg)] border border-line bg-card px-4 py-3 shadow-lg md:bottom-8">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-success-soft text-success"><PartyPopper size={17} /></span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-medium text-ink">{label}</span>
        <span className="block text-[12.5px] text-muted">{detail}</span>
      </span>
      <button type="button" aria-label="Dismiss" onClick={onDismiss} className="grid size-7 shrink-0 place-items-center rounded-full text-muted hover:bg-hover hover:text-ink"><X size={14} /></button>
    </div>
  );
}
