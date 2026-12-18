"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  applySettingsToDocument, DEFAULT_SETTINGS, normalizeSettings, readSettings, resolveTheme, writeSettings,
  type AppSettings, type SettingsGroup,
} from "@/lib/settings";

type Ctx = {
  settings: AppSettings;
  /** True once this browser's saved settings are applied (first client frame). */
  hydrated: boolean;
  resolvedTheme: "light" | "dark";
  update: <G extends SettingsGroup>(group: G, patch: Partial<AppSettings[G]>) => void;
  resetGroup: (group: SettingsGroup) => void;
  resetAll: () => void;
};
const SettingsCtx = createContext<Ctx | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [hydrated, setHydrated] = useState(false);
  const [prefersDark, setPrefersDark] = useState(false);
  const latest = useRef(settings);

  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const s = readSettings();
    latest.current = s;
    setSettings(s); setPrefersDark(media.matches); setHydrated(true);
    applySettingsToDocument(s);
    const onMedia = () => { setPrefersDark(media.matches); applySettingsToDocument(latest.current); };
    media.addEventListener("change", onMedia);
    // Another tab changed settings: follow it.
    const onStorage = (e: StorageEvent) => {
      if (e.key !== "inference:settings") return;
      const next = readSettings(); latest.current = next; setSettings(next); applySettingsToDocument(next);
    };
    window.addEventListener("storage", onStorage);
    return () => { media.removeEventListener("change", onMedia); window.removeEventListener("storage", onStorage); };
  }, []);

  const commit = useCallback((next: AppSettings) => {
    latest.current = next;
    setSettings(next);
    applySettingsToDocument(next);
    writeSettings(next);
  }, []);

  const update = useCallback(<G extends SettingsGroup>(group: G, patch: Partial<AppSettings[G]>) => {
    commit(normalizeSettings({ ...latest.current, [group]: { ...latest.current[group], ...patch } }));
  }, [commit]);
  const resetGroup = useCallback((group: SettingsGroup) => commit({ ...latest.current, [group]: DEFAULT_SETTINGS[group] }), [commit]);
  const resetAll = useCallback(() => commit(DEFAULT_SETTINGS), [commit]);

  const value = useMemo<Ctx>(() => ({
    settings, hydrated, update, resetGroup, resetAll,
    resolvedTheme: resolveTheme(settings.appearance.theme, prefersDark),
  }), [settings, hydrated, update, resetGroup, resetAll, prefersDark]);
  return <SettingsCtx.Provider value={value}>{children}</SettingsCtx.Provider>;
}

export function useSettings() {
  const c = useContext(SettingsCtx);
  if (!c) throw new Error("useSettings outside provider");
  return c;
}
