import type { KeymapPreset } from "@/lib/settings";

/** Keyboard commands, ported from Pondr. A binding is chords separated by spaces ("g l"). */

export type CommandScope = "global" | "reader";

export type CommandGroup = "General" | "Navigation" | "Reading" | "Practice";

export type CommandDefinition = {
  id: string;
  label: string;
  group: CommandGroup;
  scope: CommandScope;
  keys: Record<KeymapPreset, string | null>;
  href?: string;
};

const both = (key: string) => ({ default: key, vim: key, none: null });
const always = (key: string) => ({ default: key, vim: key, none: key });

export const COMMANDS: CommandDefinition[] = [
  { id: "palette.open", label: "Search or jump to…", group: "General", scope: "global", keys: always("mod+k") },
  { id: "search.page", label: "Search in this chapter", group: "General", scope: "global", keys: both("/") },
  { id: "shortcuts.help", label: "Show keyboard shortcuts", group: "General", scope: "global", keys: both("?") },
  { id: "theme.toggle", label: "Toggle light / dark", group: "General", scope: "global", keys: both("mod+shift+l") },
  { id: "sidebar.toggle", label: "Toggle sidebar", group: "General", scope: "global", keys: both("mod+\\") },

  { id: "nav.course", label: "Go to the course", group: "Navigation", scope: "global", keys: both("g h"), href: "/" },
  { id: "nav.practice", label: "Go to Practice", group: "Navigation", scope: "global", keys: both("g p"), href: "/practice/" },
  { id: "nav.saved", label: "Go to Saved", group: "Navigation", scope: "global", keys: both("g r"), href: "/saved/" },
  { id: "nav.settings", label: "Go to Settings", group: "Navigation", scope: "global", keys: both("g s"), href: "/settings/" },
  { id: "nav.continue", label: "Continue reading", group: "Navigation", scope: "global", keys: both("g c") },

  { id: "focus.toggle", label: "Toggle focus reading", group: "Reading", scope: "reader", keys: both("f") },
  { id: "reader.next", label: "Next chapter", group: "Reading", scope: "reader", keys: { default: "]", vim: "shift+l", none: null } },
  { id: "reader.prev", label: "Previous chapter", group: "Reading", scope: "reader", keys: { default: "[", vim: "shift+h", none: null } },
  { id: "reader.nextSection", label: "Next section", group: "Reading", scope: "reader", keys: { default: "n", vim: "j", none: null } },
  { id: "reader.prevSection", label: "Previous section", group: "Reading", scope: "reader", keys: { default: "p", vim: "k", none: null } },
  { id: "reader.bigger", label: "Larger reading text", group: "Reading", scope: "reader", keys: both("alt+=") },
  { id: "reader.smaller", label: "Smaller reading text", group: "Reading", scope: "reader", keys: both("alt+-") },
  { id: "reader.typography", label: "Reading options", group: "Reading", scope: "reader", keys: both("shift+a") },
  { id: "reader.done", label: "Mark chapter done", group: "Reading", scope: "reader", keys: both("shift+d") },
  { id: "reader.bookmark", label: "Save chapter for later", group: "Reading", scope: "reader", keys: both("b") },
  { id: "reader.notes", label: "Open chapter notes", group: "Reading", scope: "reader", keys: { default: "shift+n", vim: "shift+n", none: null } },
  { id: "reader.outline", label: "Toggle outline in focus", group: "Reading", scope: "reader", keys: both("o") },

  { id: "review.reveal", label: "Reveal or check the answer", group: "Practice", scope: "global", keys: both("space") },
  { id: "review.again", label: "Rate: again", group: "Practice", scope: "global", keys: both("1") },
  { id: "review.hard", label: "Rate: hard", group: "Practice", scope: "global", keys: both("2") },
  { id: "review.good", label: "Rate: good", group: "Practice", scope: "global", keys: both("3") },
  { id: "review.easy", label: "Rate: easy", group: "Practice", scope: "global", keys: both("4") },
];

export const COMMAND_BY_ID = new Map(COMMANDS.map((command) => [command.id, command]));

export type ResolvedBindings = Map<string, string | null>;

export function resolveBindings(preset: KeymapPreset, overrides: Record<string, string>): ResolvedBindings {
  const map: ResolvedBindings = new Map();
  for (const command of COMMANDS) {
    const override = overrides[command.id];
    map.set(command.id, override !== undefined ? override || null : command.keys[preset]);
  }
  return map;
}

export type Chord = { key: string; mod: boolean; ctrl: boolean; alt: boolean; shift: boolean };

export function parseChord(chord: string): Chord {
  const parts = chord.toLowerCase().split("+");
  const key = parts.pop() ?? "";
  return {
    key: key === "" && chord.endsWith("+") ? "+" : key,
    mod: parts.includes("mod"),
    ctrl: parts.includes("ctrl"),
    alt: parts.includes("alt"),
    shift: parts.includes("shift"),
  };
}

export function parseBinding(binding: string): Chord[] {
  return binding.trim().split(/\s+/).map(parseChord);
}

const CODE_KEYS: Record<string, string> = {
  Period: ".",
  Comma: ",",
  Slash: "/",
  Backslash: "\\",
  BracketLeft: "[",
  BracketRight: "]",
  Minus: "-",
  Equal: "=",
  Semicolon: ";",
  Quote: "'",
  Backquote: "`",
  Space: "space",
};

export function eventKey(event: Pick<KeyboardEvent, "key" | "code">) {
  if (CODE_KEYS[event.code]) return CODE_KEYS[event.code];
  if (/^Key[A-Z]$/.test(event.code)) return event.code.slice(3).toLowerCase();
  if (/^Digit\d$/.test(event.code)) return event.code.slice(5);
  const key = event.key.toLowerCase();
  if (key === " ") return "space";
  return key;
}

export function isMac() {
  return typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
}

export function chordMatches(chord: Chord, event: KeyboardEvent) {
  const mac = isMac();
  const modPressed = mac ? event.metaKey : event.ctrlKey;
  const key = eventKey(event);
  if (chord.key === "?") {
    return key === "/" && event.shiftKey && !modPressed && !event.altKey;
  }
  if (key !== chord.key) return false;
  if (chord.mod !== modPressed) return false;
  if (!chord.mod && (mac ? event.ctrlKey !== chord.ctrl : false)) return false;
  if (chord.alt !== event.altKey) return false;
  if (chord.shift !== event.shiftKey) return false;
  return true;
}

export function eventToChordString(event: KeyboardEvent): string | undefined {
  const key = eventKey(event);
  if (["meta", "control", "alt", "shift", "os"].includes(key)) return undefined;
  const mac = isMac();
  const parts: string[] = [];
  if (mac ? event.metaKey : event.ctrlKey) parts.push("mod");
  if (mac && event.ctrlKey) parts.push("ctrl");
  if (event.altKey) parts.push("alt");
  if (event.shiftKey) parts.push("shift");
  parts.push(key === "escape" ? "escape" : key);
  const chord = parts.join("+");
  return chord === "shift+/" ? "?" : chord;
}

const KEY_LABELS: Record<string, string> = {
  space: "Space",
  escape: "Esc",
  enter: "↵",
  arrowup: "↑",
  arrowdown: "↓",
  arrowleft: "←",
  arrowright: "→",
  backspace: "⌫",
};

export function formatChord(chord: string, mac = isMac()): string[] {
  const parsed = parseChord(chord);
  const parts: string[] = [];
  if (parsed.mod) parts.push(mac ? "⌘" : "Ctrl");
  if (parsed.ctrl) parts.push("⌃");
  if (parsed.alt) parts.push(mac ? "⌥" : "Alt");
  if (parsed.shift) parts.push(mac ? "⇧" : "Shift");
  const key = KEY_LABELS[parsed.key] ?? (parsed.key.length === 1 ? parsed.key.toUpperCase() : parsed.key);
  parts.push(key);
  return parts;
}

export function formatBinding(binding: string | null | undefined, mac = isMac()): string[][] {
  if (!binding) return [];
  return binding.trim().split(/\s+/).map((chord) => formatChord(chord, mac));
}

const SCOPE_OVERLAP: Record<CommandScope, CommandScope[]> = {
  global: ["global", "reader"],
  reader: ["global", "reader"],
};

export function findConflicts(bindings: ResolvedBindings): Map<string, string[]> {
  const conflicts = new Map<string, string[]>();
  const entries = Array.from(bindings.entries()).filter((entry): entry is [string, string] => Boolean(entry[1]));
  for (const [id, binding] of entries) {
    const command = COMMAND_BY_ID.get(id);
    if (!command) continue;
    for (const [otherId, otherBinding] of entries) {
      if (otherId === id) continue;
      const other = COMMAND_BY_ID.get(otherId);
      if (!other || !SCOPE_OVERLAP[command.scope].includes(other.scope)) continue;
      const a = binding.trim();
      const b = otherBinding.trim();
      if (a === b || a.startsWith(`${b} `) || b.startsWith(`${a} `)) {
        conflicts.set(id, [...(conflicts.get(id) ?? []), otherId]);
      }
    }
  }
  return conflicts;
}
