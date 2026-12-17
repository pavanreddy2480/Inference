"use client";
import { useProgress } from "@/lib/progress";

export function MarkRead({ id }: { id: string }) {
  const { read, toggle } = useProgress();
  const done = !!read[id];
  return (
    <button onClick={() => toggle(id)}
      className={`rounded-full border px-4 py-2 text-sm transition ${done ? "border-sage text-sage" : "border-line2 text-soft hover:bg-hover"}`}>
      {done ? "✓ Marked as read" : "Mark as read"}
    </button>
  );
}
