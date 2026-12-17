"use client";
import { useCallback, useEffect, useState } from "react";

const KEY = "inference:read";
export function useProgress() {
  const [read, setRead] = useState<Record<string, true>>({});
  useEffect(() => {
    try { setRead(JSON.parse(localStorage.getItem(KEY) || "{}")); } catch {}
  }, []);
  const toggle = useCallback((id: string) => {
    setRead((prev) => {
      const next = { ...prev };
      if (next[id]) delete next[id]; else next[id] = true;
      localStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  }, []);
  return { read, toggle };
}
