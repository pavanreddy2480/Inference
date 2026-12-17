"use client";
import { useSettings } from "../providers/SettingsProvider";
import { SegmentedControl } from "../ui/Tabs";
import { PageHeader, SectionHeader } from "../ui/Surface";
import { Button } from "../ui/Button";
import type { Settings } from "@/lib/settings";

const Row = ({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-4">
    <div><p className="text-[14.5px] text-ink">{title}</p>{hint ? <p className="text-[12.5px] text-muted">{hint}</p> : null}</div>
    {children}
  </div>
);

export function SettingsPage() {
  const { settings: s, update } = useSettings();
  return (
    <div className="mx-auto w-full max-w-[44rem]">
      <PageHeader kicker="Settings" title="Make it yours" description="Saved in this browser only." />
      <SectionHeader title="Appearance" />
      <Row title="Theme"><SegmentedControl<Settings["theme"]> ariaLabel="Theme" value={s.theme} onChange={(theme) => update({ theme })} options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }, { value: "system", label: "System" }]} /></Row>
      <Row title="Palette" hint="Background and ink colours"><SegmentedControl<Settings["palette"]> ariaLabel="Palette" size="sm" value={s.palette} onChange={(palette) => update({ palette })}
        options={[{ value: "paper", label: "Paper" }, { value: "sepia", label: "Sepia" }, { value: "slate", label: "Slate" }, { value: "night-owl", label: "Night Owl" }, { value: "contrast", label: "Contrast" }]} /></Row>
      <Row title="Accent"><SegmentedControl<Settings["accent"]> ariaLabel="Accent" size="sm" value={s.accent} onChange={(accent) => update({ accent })}
        options={(["ochre", "sage", "clay", "ink", "plum", "teal"] as const).map((v) => ({ value: v, label: v[0].toUpperCase() + v.slice(1) }))} /></Row>
      <Row title="Sidebar"><SegmentedControl<Settings["sidebar"]> ariaLabel="Sidebar" value={s.sidebar} onChange={(sidebar) => update({ sidebar })} options={[{ value: "expanded", label: "Expanded" }, { value: "rail", label: "Rail" }]} /></Row>
      <Row title="Reading size" hint="Scales chapter text"><SegmentedControl<string> ariaLabel="Reading size" value={String(s.readerScale)} onChange={(v) => update({ readerScale: Number(v) })}
        options={[{ value: "0.9", label: "Small" }, { value: "1", label: "Default" }, { value: "1.1", label: "Large" }, { value: "1.2", label: "XL" }]} /></Row>
      <SectionHeader title="Progress" className="mt-10" />
      <Row title="Reset reading progress" hint="Clears which chapters are marked as read">
        <Button variant="danger" onClick={() => { if (confirm("Clear all reading progress?")) { localStorage.removeItem("inference:progress:v2"); location.reload(); } }}>Reset</Button>
      </Row>
    </div>
  );
}
