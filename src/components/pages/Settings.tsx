"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { Accessibility, Check, Database, Download, Keyboard, Palette, RotateCcw, Search, Type, Upload, type LucideIcon } from "lucide-react";
import { COMMANDS, type CommandGroup } from "@/lib/commands";
import {
  LINE_HEIGHT_RANGE, MEASURE_RANGE, READ_FONTS, READER_SCALE_RANGE,
  type KeymapPreset, type SettingsGroup,
} from "@/lib/settings";
import { cn } from "@/lib/ui";
import { useKeybindings } from "../keys/KeybindingProvider";
import { useSettings } from "../providers/SettingsProvider";
import { KeyCombo } from "../ui/Badge";
import { Button } from "../ui/Button";
import { FieldRow, Slider, Switch, TextField } from "../ui/Field";
import { SegmentedControl } from "../ui/Tabs";
import { PageHeader } from "../ui/Surface";

type AccentSetting = "ochre" | "sage" | "clay" | "ink" | "plum" | "teal";
type PaletteSetting = "paper" | "sepia" | "slate" | "contrast" | "night-owl";

type SectionId = "appearance" | "reading" | "keyboard" | "accessibility" | "data";
const SECTIONS: Array<{ id: SectionId; label: string; icon: LucideIcon }> = [
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "reading", label: "Reading", icon: Type },
  { id: "keyboard", label: "Keyboard", icon: Keyboard },
  { id: "accessibility", label: "Accessibility", icon: Accessibility },
  { id: "data", label: "Your data", icon: Database },
];

const SearchContext = createContext("");

function SettingItem({
  label,
  description,
  keywords = "",
  children,
}: {
  label: string;
  description?: ReactNode;
  keywords?: string;
  children: ReactNode;
}) {
  const query = useContext(SearchContext);
  if (query) {
    const haystack = `${label} ${typeof description === "string" ? description : ""} ${keywords}`.toLowerCase();
    if (!query.split(/\s+/).every((term) => haystack.includes(term))) return null;
  }
  return (
    <div data-setting-item>
      <FieldRow label={label} description={description}>
        {children}
      </FieldRow>
    </div>
  );
}

function SectionBlock({
  id,
  title,
  description,
  group,
  children,
}: {
  id: string;
  title: string;
  description: string;
  group?: SettingsGroup;
  children: ReactNode;
}) {
  const { resetGroup } = useSettings();
  return (
    <section id={id} className="settings-section scroll-mt-24">
      <div className="mb-2 flex items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-[1.6rem] font-medium text-ink">{title}</h2>
          <p className="text-[13px] text-muted">{description}</p>
        </div>
        {group ? (
          <Button size="sm" variant="ghost" icon={<RotateCcw size={13} />} onClick={() => resetGroup(group)}>
            Reset
          </Button>
        ) : null}
      </div>
      <div className="rounded-[var(--radius-lg)] border border-line bg-card px-5 shadow-sm">{children}</div>
    </section>
  );
}

function Swatch({
  value,
  color,
  selected,
  onSelect,
  onArrow,
}: {
  value: string;
  color: string;
  selected: boolean;
  onSelect: () => void;
  onArrow: (delta: number) => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={value}
      title={value[0].toUpperCase() + value.slice(1)}
      tabIndex={selected ? 0 : -1}
      onClick={onSelect}
      onKeyDown={(event) => {
        if (event.key === "ArrowRight" || event.key === "ArrowDown") {
          event.preventDefault();
          onArrow(1);
        } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
          event.preventDefault();
          onArrow(-1);
        }
      }}
      // The ring is the button's own border, so it never reaches past the swatch's box.
      className={cn(
        "grid size-8 place-items-center rounded-full border-2 p-[2px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent)]",
        selected ? "border-ink" : "border-transparent hover:border-line-strong",
      )}
    >
      <span className="grid size-full place-items-center rounded-full text-white" style={{ background: color }}>
        {selected ? <Check size={13} strokeWidth={3} aria-hidden="true" /> : null}
      </span>
    </button>
  );
}

type PaletteSwatch = { bg: string; card: string; ink: string };

// Light and dark swatches, so the preview matches the theme you will actually see.
const PALETTE_PREVIEW: Record<PaletteSetting, { label: string; light: PaletteSwatch; dark: PaletteSwatch }> = {
  paper: {
    label: "Paper",
    light: { bg: "#f6f1e7", card: "#fffcf6", ink: "#1e1a15" },
    dark: { bg: "#1b1916", card: "#23211d", ink: "#ede5d6" },
  },
  sepia: {
    label: "Sepia",
    light: { bg: "#f1e7d3", card: "#fbf4e4", ink: "#2b2115" },
    dark: { bg: "#1f1a13", card: "#29231a", ink: "#f0e2c8" },
  },
  slate: {
    label: "Slate",
    light: { bg: "#f3f4f5", card: "#ffffff", ink: "#1b1f24" },
    dark: { bg: "#15171a", card: "#1d2024", ink: "#e6e9ec" },
  },
  contrast: {
    label: "High contrast",
    light: { bg: "#ffffff", card: "#ffffff", ink: "#000000" },
    dark: { bg: "#000000", card: "#0d0d0d", ink: "#ffffff" },
  },
  "night-owl": {
    label: "Night Owl",
    light: { bg: "#f7f8fa", card: "#ffffff", ink: "#403f53" },
    dark: { bg: "#011627", card: "#0b2942", ink: "#d6deeb" },
  },
};

function PaletteChip({ swatch, className }: { swatch: PaletteSwatch; className: string }) {
  return (
    <span className={cn("h-9 w-14 items-end gap-1 rounded-[6px] p-1.5", className)} style={{ background: swatch.bg }}>
      <span className="h-full w-full rounded-[3px]" style={{ background: swatch.card, boxShadow: "0 0 0 1px rgba(0,0,0,.06)" }}>
        <span className="mx-1 mt-1.5 block h-0.5 rounded" style={{ background: swatch.ink }} />
        <span className="mx-1 mt-1 block h-0.5 w-2/3 rounded opacity-50" style={{ background: swatch.ink }} />
      </span>
    </span>
  );
}

// Theme tokens, so each swatch shows the exact shade the current theme will use.
const ACCENTS: Array<{ id: AccentSetting; color: string }> = [
  { id: "ochre", color: "var(--ochre)" },
  { id: "sage", color: "var(--sage)" },
  { id: "clay", color: "var(--clay)" },
  { id: "ink", color: "var(--ink-blue)" },
  { id: "plum", color: "var(--plum)" },
  { id: "teal", color: "var(--teal)" },
];

function FontPicker<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: Array<{ id: T; label: string; family: string }>;
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap justify-end gap-1.5">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          role="radio"
          aria-checked={option.id === value}
          onClick={() => onChange(option.id)}
          className={cn(
            "h-9 rounded-[var(--radius-sm)] border px-3 text-[13.5px] transition-colors",
            option.id === value
              ? "border-[color-mix(in_srgb,var(--accent)_50%,var(--line))] bg-accent-soft text-ink"
              : "border-line bg-card text-ink-soft hover:border-line-strong",
          )}
          style={{ fontFamily: option.family }}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function AppearanceSection() {
  const { settings, update } = useSettings();
  const a = settings.appearance;
  return (
    <SectionBlock id="appearance" title="Appearance" description="Theme, colour, density, and layout." group="appearance">
      <SettingItem label="Theme" description="System follows your OS setting." keywords="dark light mode colour scheme">
        <SegmentedControl
          ariaLabel="Theme"
          value={a.theme}
          onChange={(theme) => update("appearance", { theme })}
          options={[
            { value: "light", label: "Light" },
            { value: "dark", label: "Dark" },
            { value: "system", label: "System" },
          ]}
        />
      </SettingItem>
      <SettingItem label="Palette" description="Base paper and ink colours." keywords="preset sepia slate contrast paper night owl">
        <div role="radiogroup" aria-label="Palette" className="flex flex-wrap justify-end gap-2">
          {(Object.keys(PALETTE_PREVIEW) as PaletteSetting[]).map((id) => {
            const preview = PALETTE_PREVIEW[id];
            const selected = a.palette === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => update("appearance", { palette: id })}
                className={cn(
                  "flex flex-col items-center gap-1.5 rounded-[var(--radius)] border p-1.5 pb-1 text-[11.5px] transition-colors",
                  selected ? "border-ink text-ink" : "border-line text-muted hover:border-line-strong",
                )}
              >
                <PaletteChip swatch={preview.light} className="flex dark:hidden" />
                <PaletteChip swatch={preview.dark} className="hidden dark:flex" />
                {preview.label}
              </button>
            );
          })}
        </div>
      </SettingItem>
      <SettingItem label="Accent colour" description="Used for highlights, progress, and the active item." keywords="colour color accent">
        <div role="radiogroup" aria-label="Accent colour" className="flex flex-wrap gap-1.5 p-1">
          {ACCENTS.map((accent, index) => (
            <Swatch
              key={accent.id}
              value={accent.id}
              color={accent.color}
              selected={a.accent === accent.id}
              onSelect={() => update("appearance", { accent: accent.id })}
              onArrow={(delta) => {
                const next = ACCENTS[(index + delta + ACCENTS.length) % ACCENTS.length];
                update("appearance", { accent: next.id });
                requestAnimationFrame(() =>
                  document.querySelector<HTMLButtonElement>(`[role="radio"][aria-label="${next.id}"]`)?.focus(),
                );
              }}
            />
          ))}
        </div>
      </SettingItem>
      <SettingItem label="Density" description="Compact fits more rows on screen." keywords="compact comfortable spacing">
        <SegmentedControl
          ariaLabel="Density"
          value={a.density}
          onChange={(density) => update("appearance", { density })}
          options={[
            { value: "comfortable", label: "Comfortable" },
            { value: "compact", label: "Compact" },
          ]}
        />
      </SettingItem>
      <SettingItem label="Corners" keywords="radius rounded sharp">
        <SegmentedControl
          ariaLabel="Corners"
          value={a.radius}
          onChange={(radius) => update("appearance", { radius })}
          options={[
            { value: "soft", label: "Soft" },
            { value: "sharp", label: "Sharp" },
          ]}
        />
      </SettingItem>
      <SettingItem label="Sidebar" description="The rail shows icons only." keywords="navigation nav collapse rail">
        <SegmentedControl
          ariaLabel="Sidebar"
          value={a.sidebar}
          onChange={(sidebar) => update("appearance", { sidebar })}
          options={[
            { value: "expanded", label: "Expanded" },
            { value: "rail", label: "Rail" },
          ]}
        />
      </SettingItem>
    </SectionBlock>
  );
}

function ReadingSection() {
  const { settings, update } = useSettings();
  const t = settings.typography;
  const r = settings.reading;
  return (
    <SectionBlock id="reading" title="Reading" description="How chapters look and behave while you read." group="typography">
      <SettingItem label="Reading font" description="Used for chapter text. Change it any time from the Aa button while reading." keywords="font serif reader mono">
        <FontPicker label="Reading font" options={READ_FONTS} value={t.readFont} onChange={(readFont) => update("typography", { readFont })} />
      </SettingItem>
      <SettingItem label="Text size" keywords="font size scale bigger smaller">
        <div className="w-64"><Slider label="Text size" {...READER_SCALE_RANGE} value={t.readerScale} onChange={(readerScale) => update("typography", { readerScale })} format={(v) => `${Math.round(v * 100)}%`} /></div>
      </SettingItem>
      <SettingItem label="Line height" keywords="leading spacing">
        <div className="w-64"><Slider label="Line height" {...LINE_HEIGHT_RANGE} value={t.lineHeight} onChange={(lineHeight) => update("typography", { lineHeight })} format={(v) => v.toFixed(2)} /></div>
      </SettingItem>
      <SettingItem label="Line length" description="Characters per line. Diagrams fit the same width." keywords="measure width column">
        <div className="w-64"><Slider label="Line length" {...MEASURE_RANGE} value={t.measure} onChange={(measure) => update("typography", { measure })} format={(v) => `${v} ch`} /></div>
      </SettingItem>
      <TypographyPreview />
      <SettingItem label="Spotlight paragraph in focus" description="In focus reading (F), dims everything but the paragraph you are on." keywords="focus dim paragraph">
        <Switch label="Spotlight paragraph in focus" checked={r.spotlight} onChange={(spotlight) => update("reading", { spotlight })} />
      </SettingItem>
      <SettingItem label="Go to the next chapter when done" description="After marking a chapter read, open the next one." keywords="auto advance next">
        <Switch label="Go to the next chapter when done" checked={r.autoAdvance} onChange={(autoAdvance) => update("reading", { autoAdvance })} />
      </SettingItem>
      <SettingItem label="Celebrate finished chapters" description="A small burst of confetti when you mark a chapter read." keywords="confetti celebration">
        <Switch label="Celebrate finished chapters" checked={r.celebrate} onChange={(celebrate) => update("reading", { celebrate })} />
      </SettingItem>
      <SettingItem label="Show the answer as soon as you pick" description="Off: pick, then press Check answer." keywords="practice questions quiz">
        <Switch label="Show the answer as soon as you pick" checked={r.revealOnAnswer} onChange={(revealOnAnswer) => update("reading", { revealOnAnswer })} />
      </SettingItem>
      <SettingItem label="Shuffle answer options" description="Practice questions show their options in a mixed order." keywords="practice questions quiz">
        <Switch label="Shuffle answer options" checked={r.shuffleOptions} onChange={(shuffleOptions) => update("reading", { shuffleOptions })} />
      </SettingItem>
      <SettingItem label="Go to the next question after rating" description="For quick practice runs." keywords="practice questions quiz">
        <Switch label="Go to the next question after rating" checked={r.nextAfterRating} onChange={(nextAfterRating) => update("reading", { nextAfterRating })} />
      </SettingItem>
    </SectionBlock>
  );
}

function TypographyPreview() {
  const query = useContext(SearchContext);
  if (query) return null;
  return (
    <div className="border-b border-line py-5">
      <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.09em] text-muted-strong">Preview</p>
      <div className="rounded-[var(--radius)] bg-panel px-6 py-5">
        <div className="prose-lesson" style={{ maxWidth: "var(--reader-measure)", fontSize: "calc(1.1875rem * var(--reader-scale))" }}>
          <h3 style={{ marginTop: 0 }}>Why decode is memory-bound</h3>
          <p style={{ marginBottom: 0 }}>
            To write each new token, the GPU reads every weight of the model once, but does only two operations per weight. A
            70-billion-parameter model in 16-bit numbers is <strong>140 GB</strong>; at 3.35 TB/s that takes about <code>42 ms</code>, no
            matter how fast the arithmetic units are.
          </p>
        </div>
      </div>
    </div>
  );
}

const GROUPS: CommandGroup[] = ["Reading", "Practice", "General", "Navigation"];

function KeyboardSection() {
  const { settings, update } = useSettings();
  const { bindings } = useKeybindings();
  const query = useContext(SearchContext);
  return (
    <SectionBlock id="keyboard" title="Keyboard" description="Read without the mouse. Press ? anywhere for the cheat sheet." group="keybindings">
      <SettingItem label="Preset" description="Vim moves between sections with j / k and chapters with H / L. None keeps only ⌘K." keywords="vim keymap preset none">
        <SegmentedControl<KeymapPreset> ariaLabel="Keymap preset" value={settings.keybindings.preset} onChange={(preset) => update("keybindings", { preset })}
          options={[{ value: "default", label: "Default" }, { value: "vim", label: "Vim" }, { value: "none", label: "None" }]} />
      </SettingItem>
      {query ? null : (
        <div className="grid grid-cols-1 gap-x-10 gap-y-5 py-5 sm:grid-cols-2">
          {GROUPS.map((group) => {
            const commands = COMMANDS.filter((c) => c.group === group && bindings.get(c.id));
            if (!commands.length) return null;
            return (
              <section key={group}>
                <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.09em] text-muted-strong">{group}</h3>
                <ul className="divide-y divide-line">
                  {commands.map((c) => (
                    <li key={c.id} className="flex items-center justify-between gap-4 py-2 text-[13px] text-ink-soft">
                      <span>{c.label}</span><KeyCombo binding={bindings.get(c.id)} />
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </SectionBlock>
  );
}

function AccessibilitySection() {
  const { settings, update } = useSettings();
  const x = settings.accessibility;
  return (
    <SectionBlock id="accessibility" title="Accessibility" description="Motion, links, focus, and targets." group="accessibility">
      <SettingItem label="Reduce motion" description="System follows your OS preference." keywords="animation motion">
        <SegmentedControl
          ariaLabel="Reduce motion"
          value={x.reduceMotion}
          onChange={(reduceMotion) => update("accessibility", { reduceMotion })}
          options={[
            { value: "system", label: "System" },
            { value: "on", label: "On" },
            { value: "off", label: "Off" },
          ]}
        />
      </SettingItem>
      <SettingItem label="Underline links" keywords="links underline">
        <Switch label="Underline links" checked={x.underlineLinks} onChange={(underlineLinks) => update("accessibility", { underlineLinks })} />
      </SettingItem>
      <SettingItem label="Stronger focus rings" keywords="focus outline keyboard">
        <Switch label="Stronger focus rings" checked={x.strongFocus} onChange={(strongFocus) => update("accessibility", { strongFocus })} />
      </SettingItem>
      <SettingItem label="Larger click targets" keywords="touch target size buttons">
        <Switch label="Larger click targets" checked={x.largeTargets} onChange={(largeTargets) => update("accessibility", { largeTargets })} />
      </SettingItem>
    </SectionBlock>
  );
}

const PROGRESS_KEY = "inference:progress:v2";
const PRACTICE_KEY = "inference:practice:v1";

function DataSection() {
  const { resetAll } = useSettings();
  const file = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string>();

  function exportData() {
    const payload = {
      app: "inference", version: 1, exportedAt: new Date().toISOString(),
      progress: JSON.parse(localStorage.getItem(PROGRESS_KEY) || "{}"),
      settings: JSON.parse(localStorage.getItem("inference:settings") || "{}"),
      practice: JSON.parse(localStorage.getItem(PRACTICE_KEY) || "{}"),
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url; a.download = `inference-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
    URL.revokeObjectURL(url);
    setMessage("Backup downloaded.");
  }

  async function importData(event: ChangeEvent<HTMLInputElement>) {
    const f = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (data?.app !== "inference" || typeof data.progress !== "object") throw new Error("not a backup");
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(data.progress));
      if (data.settings && typeof data.settings === "object") localStorage.setItem("inference:settings", JSON.stringify(data.settings));
      if (data.practice && typeof data.practice === "object") localStorage.setItem(PRACTICE_KEY, JSON.stringify(data.practice));
      location.reload();
    } catch {
      setMessage("That file is not an Inference backup.");
    }
  }

  return (
    <SectionBlock id="data" title="Your data" description="Progress, practice, saved chapters, notes and settings live in this browser only.">
      <SettingItem label="Back up" description="Download everything as one file, to keep or move to another browser." keywords="export backup download">
        <Button icon={<Download size={14} />} onClick={exportData}>Download backup</Button>
      </SettingItem>
      <SettingItem label="Restore" description="Replace what is in this browser with a backup file." keywords="import restore upload">
        <Button icon={<Upload size={14} />} onClick={() => file.current?.click()}>Restore from file</Button>
        <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={importData} />
      </SettingItem>
      <SettingItem label="Reset settings" description="Theme, fonts and shortcuts go back to their defaults." keywords="reset defaults">
        <Button variant="ghost" icon={<RotateCcw size={14} />} onClick={resetAll}>Reset settings</Button>
      </SettingItem>
      <SettingItem label="Clear reading data" description="Forgets read chapters, saved chapters, notes and highlights." keywords="reset progress clear delete">
        <Button variant="danger" onClick={() => { if (confirm("Clear all progress, saved chapters and notes?")) { localStorage.removeItem(PROGRESS_KEY); location.reload(); } }}>Clear</Button>
      </SettingItem>
      {message ? <p className="pb-4 text-[12.5px] text-muted" role="status">{message}</p> : null}
    </SectionBlock>
  );
}

const SECTION_COMPONENTS: Record<SectionId, () => ReactNode> = {
  appearance: AppearanceSection, reading: ReadingSection, keyboard: KeyboardSection, accessibility: AccessibilitySection, data: DataSection,
};

export function SettingsPage() {
  const [query, setQuery] = useState("");
  const [current, setCurrent] = useState<SectionId>("appearance");
  const normalized = query.trim().toLowerCase();

  useEffect(() => {
    const hash = window.location.hash.slice(1) as SectionId;
    if (SECTIONS.some((s) => s.id === hash)) {
      const id = window.setTimeout(() => { setCurrent(hash); document.getElementById(hash)?.scrollIntoView({ block: "start" }); }, 50);
      return () => window.clearTimeout(id);
    }
  }, []);

  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (visible) setCurrent(visible.target.id as SectionId);
    }, { rootMargin: "-20% 0px -65% 0px" });
    for (const s of SECTIONS) { const el = document.getElementById(s.id); if (el) observer.observe(el); }
    return () => observer.disconnect();
  }, [normalized]);

  const select = (id: SectionId) => {
    setQuery(""); setCurrent(id);
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }));
    window.history.replaceState(null, "", `#${id}`);
  };

  const sections = useMemo(() => SECTIONS, []);

  return (
    <div className="mx-auto w-full max-w-[64rem]">
      <PageHeader kicker="Settings" title="Make it yours" description="Changes apply instantly and are saved in this browser." />
      <SearchContext.Provider value={normalized}>
        <div className="flex items-start gap-8">
          <nav aria-label="Settings sections" className="sticky top-[calc(var(--topbar-h)+2rem)] hidden w-52 shrink-0 flex-col gap-0.5 md:flex">
            <div className="relative mb-3">
              <Search size={14} className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-muted" />
              <TextField value={query} onChange={(e) => setQuery(e.currentTarget.value)} placeholder="Search settings" aria-label="Search settings" className="h-9 pl-8" />
            </div>
            {sections.map((s) => {
              const Icon = s.icon;
              const selected = !normalized && current === s.id;
              return (
                <button key={s.id} type="button" onClick={() => select(s.id)}
                  className={cn("flex h-9 items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 text-left text-[13.5px] transition-colors",
                    selected ? "bg-card font-medium text-ink shadow-sm ring-1 ring-line" : "text-ink-soft hover:bg-hover")}>
                  <Icon size={15} className={selected ? "text-accent-ink" : "text-muted"} />{s.label}
                </button>
              );
            })}
          </nav>
          <div className="min-w-0 flex-1">
            <div className="mb-4 md:hidden">
              <TextField value={query} onChange={(e) => setQuery(e.currentTarget.value)} placeholder="Search settings" aria-label="Search settings" />
              {!normalized ? (
                <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
                  {sections.map((s) => (
                    <button key={s.id} type="button" onClick={() => select(s.id)}
                      className={cn("h-8 shrink-0 rounded-full border px-3 text-[12.5px]", current === s.id ? "border-ink text-ink" : "border-line text-muted")}>{s.label}</button>
                  ))}
                </div>
              ) : null}
            </div>
            <div className="settings-results flex flex-col gap-10">
              {sections.map((s) => { const Section = SECTION_COMPONENTS[s.id]; return <Section key={s.id} />; })}
            </div>
          </div>
        </div>
      </SearchContext.Provider>
    </div>
  );
}
