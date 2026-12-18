"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

/** Focus reading (Pondr's distraction-free mode): hides the sidebar, top bar and secondary chrome. */
type Ctx = { focusMode: boolean; setFocusMode: (value: boolean | ((current: boolean) => boolean)) => void };
const FocusCtx = createContext<Ctx | null>(null);
const KEY = "inference:focus-mode";

export function FocusModeProvider({ children }: { children: ReactNode }) {
  const [focusMode, setState] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => { try { setState(sessionStorage.getItem(KEY) === "true"); } catch {} }, 0);
    return () => window.clearTimeout(id);
  }, []);
  const setFocusMode = useCallback((value: boolean | ((current: boolean) => boolean)) => {
    setState((cur) => {
      const next = typeof value === "function" ? value(cur) : value;
      try { sessionStorage.setItem(KEY, String(next)); } catch {}
      return next;
    });
  }, []);
  const value = useMemo(() => ({ focusMode, setFocusMode }), [focusMode, setFocusMode]);
  return <FocusCtx.Provider value={value}>{children}</FocusCtx.Provider>;
}

export function useFocusMode() {
  const c = useContext(FocusCtx);
  if (!c) throw new Error("useFocusMode outside provider");
  return c;
}
