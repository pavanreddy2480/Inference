"use client";

import Link from "next/link";
import { X } from "lucide-react";
import { COMMANDS, type CommandGroup } from "@/lib/commands";
import { useKeybindings } from "../keys/KeybindingProvider";
import { KeyCombo } from "../ui/Badge";
import { Dialog } from "../ui/Dialog";

const GROUPS: CommandGroup[] = ["Reading", "Practice", "General", "Navigation"];

export function ShortcutsOverlay({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { bindings } = useKeybindings();

  return (
    <Dialog open={open} onOpenChange={onOpenChange} ariaLabel="Keyboard shortcuts">
      <div className="mx-auto mt-[8vh] flex max-h-[84vh] w-[min(52rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-[var(--radius-xl)] border border-line bg-card shadow-lg">
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <div>
            <h2 className="font-display text-2xl text-ink">Keyboard shortcuts</h2>
            <p className="text-[12.5px] text-muted">
              Pick a preset (default, vim or none) in{" "}
              <Link href="/settings/#keyboard" prefetch={false} onClick={() => onOpenChange(false)} className="text-accent-ink underline">
                Settings → Keyboard
              </Link>
              .
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close"
            className="grid size-8 place-items-center rounded-[var(--radius-sm)] text-muted hover:bg-hover hover:text-ink"
          >
            <X size={16} />
          </button>
        </div>
        <div className="grid grid-cols-1 gap-x-10 gap-y-6 overflow-y-auto px-6 py-5 sm:grid-cols-2">
          {GROUPS.map((group) => {
            const commands = COMMANDS.filter((command) => command.group === group && bindings.get(command.id));
            if (commands.length === 0) return null;
            return (
              <section key={group}>
                <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.09em] text-muted-strong">{group}</h3>
                <ul className="divide-y divide-line">
                  {commands.map((command) => (
                    <li key={command.id} className="flex items-center justify-between gap-4 py-2 text-[13px] text-ink-soft">
                      <span>{command.label}</span>
                      <KeyCombo binding={bindings.get(command.id)} />
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
    </Dialog>
  );
}
