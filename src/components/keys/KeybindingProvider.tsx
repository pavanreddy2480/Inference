"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type PropsWithChildren,
} from "react";
import {
  chordMatches,
  COMMAND_BY_ID,
  findConflicts,
  parseBinding,
  resolveBindings,
  type ResolvedBindings,
} from "@/lib/commands";
import { useSettings } from "../providers/SettingsProvider";

type Handler = (event: KeyboardEvent) => void | boolean;

type KeybindingValue = {
  bindings: ResolvedBindings;
  conflicts: Map<string, string[]>;
  register: (id: string, handler: Handler) => () => void;
  run: (id: string, event?: KeyboardEvent) => boolean;
};

const KeybindingContext = createContext<KeybindingValue | null>(null);

const SEQUENCE_TIMEOUT_MS = 900;

function isEditable(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target.closest(".cm-editor")) return true;
  const tag = target.tagName;
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  if (tag === "INPUT") {
    const type = (target as HTMLInputElement).type;
    return !["checkbox", "radio", "button", "submit", "range", "color"].includes(type);
  }
  return false;
}

export function KeybindingProvider({ children }: PropsWithChildren) {
  const router = useRouter();
  const { settings } = useSettings();
  const handlers = useRef(new Map<string, Handler[]>());
  const buffer = useRef<KeyboardEvent[]>([]);
  const bufferTimer = useRef<number | undefined>(undefined);

  const bindings = useMemo(
    () => resolveBindings(settings.keybindings.preset, {}),
    [settings.keybindings.preset],
  );
  const conflicts = useMemo(() => findConflicts(bindings), [bindings]);

  const bindingsRef = useRef(bindings);
  useEffect(() => {
    bindingsRef.current = bindings;
  }, [bindings]);

  const value = useMemo<KeybindingValue>(() => {
    function register(id: string, handler: Handler) {
      const list = handlers.current.get(id) ?? [];
      list.push(handler);
      handlers.current.set(id, list);
      return () => {
        const current = handlers.current.get(id) ?? [];
        handlers.current.set(
          id,
          current.filter((item) => item !== handler),
        );
      };
    }

    function run(id: string, event?: KeyboardEvent) {
      const list = handlers.current.get(id);
      const handler = list?.[list.length - 1];
      if (handler) {
        const result = handler(event ?? new KeyboardEvent("keydown"));
        return result !== false;
      }
      const href = COMMAND_BY_ID.get(id)?.href;
      if (href) {
        router.push(href);
        return true;
      }
      return false;
    }

    return { bindings, conflicts, register, run };
  }, [bindings, conflicts, router]);

  const runRef = useRef(value.run);
  useEffect(() => {
    runRef.current = value.run;
  }, [value.run]);

  useEffect(() => {
    function available(id: string) {
      return (handlers.current.get(id)?.length ?? 0) > 0 || Boolean(COMMAND_BY_ID.get(id)?.href);
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || event.repeat) return;
      const modPressed = event.metaKey || event.ctrlKey;
      if (isEditable(event.target) && !modPressed && event.key !== "Escape") return;
      if (!modPressed && document.querySelector("dialog[open]")) return;

      const sequence = [...buffer.current, event];
      const candidates: Array<{ id: string; chords: ReturnType<typeof parseBinding> }> = [];
      for (const [id, binding] of bindingsRef.current) {
        if (!binding || !available(id)) continue;
        candidates.push({ id, chords: parseBinding(binding) });
      }

      const matchesPrefix = (chords: ReturnType<typeof parseBinding>, events: KeyboardEvent[]) =>
        events.length <= chords.length && events.every((item, index) => chordMatches(chords[index], item));

      const exact = candidates.find(
        (candidate) => candidate.chords.length === sequence.length && matchesPrefix(candidate.chords, sequence),
      );
      const pending = candidates.some(
        (candidate) => candidate.chords.length > sequence.length && matchesPrefix(candidate.chords, sequence),
      );

      window.clearTimeout(bufferTimer.current);

      if (exact && !pending) {
        buffer.current = [];
        if (runRef.current(exact.id, event)) event.preventDefault();
        return;
      }

      if (pending) {
        buffer.current = sequence;
        event.preventDefault();
        bufferTimer.current = window.setTimeout(() => {
          const waiting = buffer.current;
          buffer.current = [];
          const fallback = candidates.find(
            (candidate) => candidate.chords.length === waiting.length && matchesPrefix(candidate.chords, waiting),
          );
          if (fallback) runRef.current(fallback.id);
        }, SEQUENCE_TIMEOUT_MS);
        return;
      }

      buffer.current = [];
      if (sequence.length > 1) {
        const single = candidates.find(
          (candidate) => candidate.chords.length === 1 && chordMatches(candidate.chords[0], event),
        );
        if (single && runRef.current(single.id, event)) event.preventDefault();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return <KeybindingContext.Provider value={value}>{children}</KeybindingContext.Provider>;
}

export function useKeybindings() {
  const value = useContext(KeybindingContext);
  if (!value) throw new Error("useKeybindings must be used inside KeybindingProvider");
  return value;
}

/** Register a handler for a command id while the component is mounted. */
export function useCommand(id: string, handler: Handler, enabled = true) {
  const { register } = useKeybindings();
  const handlerRef = useRef(handler);
  useEffect(() => {
    handlerRef.current = handler;
  }, [handler]);
  useEffect(() => {
    if (!enabled) return;
    return register(id, (event) => handlerRef.current(event));
  }, [enabled, id, register]);
}

export function useBinding(id: string) {
  const { bindings } = useKeybindings();
  return bindings.get(id) ?? null;
}
