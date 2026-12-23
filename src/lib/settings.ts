/**
 * Reader and app settings, modeled on Pondr's grouped settings. Everything is
 * kept in this browser (localStorage); there is no account or server.
 */
export const THEME_OPTIONS = ["light", "dark", "system"] as const;
export const PALETTE_OPTIONS = ["paper", "sepia", "slate", "contrast", "night-owl"] as const;
export const ACCENT_OPTIONS = ["ochre", "sage", "clay", "ink", "plum", "teal"] as const;
export const DENSITY_OPTIONS = ["comfortable", "compact"] as const;
export const RADIUS_OPTIONS = ["soft", "sharp"] as const;
export const SIDEBAR_OPTIONS = ["expanded", "rail"] as const;
export const READ_FONT_OPTIONS = ["newsreader", "source-serif", "literata", "atkinson", "geist", "jetbrains"] as const;
export const KEYMAP_PRESETS = ["default", "vim", "none"] as const;
export const REDUCE_MOTION_OPTIONS = ["system", "on", "off"] as const;

export type ThemeSetting = (typeof THEME_OPTIONS)[number];
export type ReadFontSetting = (typeof READ_FONT_OPTIONS)[number];
export type KeymapPreset = (typeof KEYMAP_PRESETS)[number];

export type AppSettings = {
  appearance: {
    theme: ThemeSetting;
    palette: (typeof PALETTE_OPTIONS)[number];
    accent: (typeof ACCENT_OPTIONS)[number];
    density: (typeof DENSITY_OPTIONS)[number];
    radius: (typeof RADIUS_OPTIONS)[number];
    sidebar: (typeof SIDEBAR_OPTIONS)[number];
  };
  typography: {
    readFont: ReadFontSetting;
    readerScale: number;
    lineHeight: number;
    /** Line length of reading text, in ch. */
    measure: number;
  };
  keybindings: { preset: KeymapPreset };
  reading: {
    /** Dim every paragraph but the one being read while in focus reading. */
    spotlight: boolean;
    /** Go to the next chapter shortly after marking one done. */
    autoAdvance: boolean;
    /** Show the confetti toast when a chapter is marked done. */
    celebrate: boolean;
    /** Practice: show the options of a question in a shuffled order. */
    shuffleOptions: boolean;
    /** Practice: show the answer as soon as an option is picked. */
    revealOnAnswer: boolean;
    /** Practice: go to the next question after rating one. */
    nextAfterRating: boolean;
  };
  accessibility: {
    reduceMotion: (typeof REDUCE_MOTION_OPTIONS)[number];
    underlineLinks: boolean;
    strongFocus: boolean;
    largeTargets: boolean;
  };
};

export type SettingsGroup = keyof AppSettings;

export const DEFAULT_SETTINGS: AppSettings = {
  appearance: { theme: "light", palette: "paper", accent: "ochre", density: "comfortable", radius: "soft", sidebar: "expanded" },
  typography: { readFont: "newsreader", readerScale: 1, lineHeight: 1.72, measure: 72 },
  keybindings: { preset: "default" },
  reading: { spotlight: false, autoAdvance: false, celebrate: true, shuffleOptions: false, revealOnAnswer: true, nextAfterRating: false },
  accessibility: { reduceMotion: "system", underlineLinks: false, strongFocus: false, largeTargets: false },
};

export const SETTINGS_KEY = "inference:settings";

export const READ_FONTS: Array<{ id: ReadFontSetting; label: string; family: string }> = [
  { id: "newsreader", label: "Newsreader", family: "var(--font-newsreader)" },
  { id: "source-serif", label: "Source Serif", family: "var(--font-source-serif)" },
  { id: "literata", label: "Literata", family: "var(--font-literata)" },
  { id: "atkinson", label: "Atkinson", family: "var(--font-atkinson)" },
  { id: "geist", label: "Geist", family: "var(--font-geist)" },
  { id: "jetbrains", label: "JetBrains Mono", family: "var(--font-jetbrains)" },
];

export const READER_SCALE_RANGE = { min: 0.8, max: 1.3, step: 0.05 } as const;
export const LINE_HEIGHT_RANGE = { min: 1.4, max: 2, step: 0.04 } as const;
export const MEASURE_RANGE = { min: 56, max: 96, step: 2 } as const;

function pick<T extends readonly string[]>(options: T, value: unknown, fallback: T[number]): T[number] {
  return typeof value === "string" && (options as readonly string[]).includes(value) ? (value as T[number]) : fallback;
}
function num(value: unknown, min: number, max: number, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}
function bool(value: unknown, fallback: boolean) {
  return typeof value === "boolean" ? value : fallback;
}
function rec(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

/** Accepts anything (including the old flat settings shape) and returns valid settings. */
export function normalizeSettings(input: unknown): AppSettings {
  const s = rec(input);
  const a = rec(s.appearance), t = rec(s.typography), k = rec(s.keybindings), r = rec(s.reading), x = rec(s.accessibility);
  const d = DEFAULT_SETTINGS;
  return {
    appearance: {
      theme: pick(THEME_OPTIONS, a.theme ?? s.theme, d.appearance.theme),
      palette: pick(PALETTE_OPTIONS, a.palette ?? s.palette, d.appearance.palette),
      accent: pick(ACCENT_OPTIONS, a.accent ?? s.accent, d.appearance.accent),
      density: pick(DENSITY_OPTIONS, a.density, d.appearance.density),
      radius: pick(RADIUS_OPTIONS, a.radius, d.appearance.radius),
      sidebar: pick(SIDEBAR_OPTIONS, a.sidebar ?? s.sidebar, d.appearance.sidebar),
    },
    typography: {
      readFont: pick(READ_FONT_OPTIONS, t.readFont, d.typography.readFont),
      readerScale: num(t.readerScale ?? s.readerScale, READER_SCALE_RANGE.min, READER_SCALE_RANGE.max, d.typography.readerScale),
      lineHeight: num(t.lineHeight, LINE_HEIGHT_RANGE.min, LINE_HEIGHT_RANGE.max, d.typography.lineHeight),
      measure: num(t.measure, MEASURE_RANGE.min, MEASURE_RANGE.max, d.typography.measure),
    },
    keybindings: { preset: pick(KEYMAP_PRESETS, k.preset, d.keybindings.preset) },
    reading: {
      spotlight: bool(r.spotlight, d.reading.spotlight),
      autoAdvance: bool(r.autoAdvance, d.reading.autoAdvance),
      celebrate: bool(r.celebrate, d.reading.celebrate),
      shuffleOptions: bool(r.shuffleOptions, d.reading.shuffleOptions),
      revealOnAnswer: bool(r.revealOnAnswer, d.reading.revealOnAnswer),
      nextAfterRating: bool(r.nextAfterRating, d.reading.nextAfterRating),
    },
    accessibility: {
      reduceMotion: pick(REDUCE_MOTION_OPTIONS, x.reduceMotion, d.accessibility.reduceMotion),
      underlineLinks: bool(x.underlineLinks, d.accessibility.underlineLinks),
      strongFocus: bool(x.strongFocus, d.accessibility.strongFocus),
      largeTargets: bool(x.largeTargets, d.accessibility.largeTargets),
    },
  };
}

export function resolveTheme(theme: ThemeSetting, prefersDark: boolean): "light" | "dark" {
  return theme === "system" ? (prefersDark ? "dark" : "light") : theme;
}

export function readSettings(): AppSettings {
  try {
    return normalizeSettings(JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}"));
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function writeSettings(settings: AppSettings) {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch {}
}

/** Writes settings onto <html> as data-* attributes and CSS variables. Mirrors SETTINGS_INIT_SCRIPT. */
export function applySettingsToDocument(settings: AppSettings) {
  const root = document.documentElement;
  const { appearance: a, typography: t, accessibility: x } = settings;
  const theme = resolveTheme(a.theme, matchMedia("(prefers-color-scheme: dark)").matches);
  const data: Record<string, string> = {
    theme, palette: a.palette, accent: a.accent, density: a.density, radius: a.radius, sidebar: a.sidebar,
    readFont: t.readFont,
    reduceMotion: x.reduceMotion === "system" ? "" : String(x.reduceMotion === "on"),
    underlineLinks: String(x.underlineLinks),
    focusRings: x.strongFocus ? "strong" : "normal",
    targets: x.largeTargets ? "large" : "normal",
  };
  for (const [key, value] of Object.entries(data)) {
    if (value) root.dataset[key] = value; else delete root.dataset[key];
  }
  root.style.colorScheme = theme;
  root.style.setProperty("--reader-scale", t.readerScale.toFixed(2));
  root.style.setProperty("--reader-line-height", String(t.lineHeight));
  root.style.setProperty("--reader-measure", `${t.measure}ch`);
  const bg = getComputedStyle(root).getPropertyValue("--bg").trim();
  if (bg) document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", bg));
}

/** Runs before paint so there is no flash of the wrong theme or text size. */
export const SETTINGS_INIT_SCRIPT = `(()=>{try{var s=JSON.parse(localStorage.getItem(${JSON.stringify(SETTINGS_KEY)})||"{}")||{};var a=s.appearance||s,t=s.typography||{},x=s.accessibility||{};var d=document.documentElement;var dark=matchMedia("(prefers-color-scheme: dark)").matches;var p=a.theme||"light";var th=p==="system"?(dark?"dark":"light"):p;d.dataset.theme=th;d.style.colorScheme=th;d.dataset.palette=a.palette||"paper";d.dataset.accent=a.accent||"ochre";d.dataset.sidebar=a.sidebar||"expanded";if(a.density)d.dataset.density=a.density;if(a.radius)d.dataset.radius=a.radius;d.dataset.readFont=t.readFont||"newsreader";if(x.reduceMotion&&x.reduceMotion!=="system")d.dataset.reduceMotion=String(x.reduceMotion==="on");if(x.underlineLinks)d.dataset.underlineLinks="true";if(x.strongFocus)d.dataset.focusRings="strong";if(x.largeTargets)d.dataset.targets="large";var sc=t.readerScale||s.readerScale;if(sc)d.style.setProperty("--reader-scale",String(sc));if(t.lineHeight)d.style.setProperty("--reader-line-height",String(t.lineHeight));d.style.setProperty("--reader-measure",(t.measure||72)+"ch")}catch(e){}})();`;
