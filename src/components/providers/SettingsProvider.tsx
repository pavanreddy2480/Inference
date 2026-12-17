"use client";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { DEFAULT_SETTINGS, SETTINGS_KEY, type Settings } from "@/lib/settings";

type Ctx = { settings: Settings; update: (patch: Partial<Settings>) => void; resolvedTheme: "light" | "dark" };
const SettingsCtx = createContext<Ctx | null>(null);

function apply(s: Settings): "light" | "dark" {
  const dark = matchMedia("(prefers-color-scheme: dark)").matches;
  const theme = s.theme === "system" ? (dark ? "dark" : "light") : s.theme;
  const d = document.documentElement;
  d.dataset.theme = theme; d.dataset.palette = s.palette; d.dataset.accent = s.accent; d.dataset.sidebar = s.sidebar;
  d.style.setProperty("--reader-scale", String(s.readerScale));
  return theme;
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [resolvedTheme, setResolved] = useState<"light" | "dark">("light");
  useEffect(() => {
    let s = DEFAULT_SETTINGS;
    try { s = { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}") }; } catch {}
    setSettings(s); setResolved(apply(s));
  }, []);
  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((cur) => {
      const next = { ...cur, ...patch };
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      setResolved(apply(next));
      return next;
    });
  }, []);
  return <SettingsCtx.Provider value={{ settings, update, resolvedTheme }}>{children}</SettingsCtx.Provider>;
}
export function useSettings() {
  const c = useContext(SettingsCtx);
  if (!c) throw new Error("useSettings outside provider");
  return c;
}
