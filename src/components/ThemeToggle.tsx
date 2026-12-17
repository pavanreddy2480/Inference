"use client";
import { useEffect, useState } from "react";

export function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(document.documentElement.dataset.theme === "dark"), []);
  return (
    <button
      aria-label="Toggle dark mode"
      onClick={() => {
        const next = dark ? "light" : "dark";
        document.documentElement.dataset.theme = next;
        localStorage.setItem("inference:theme", next);
        setDark(!dark);
      }}
      className="h-9 w-9 rounded-full border border-line text-muted hover:bg-hover hover:text-ink transition grid place-items-center"
    >
      {dark ? "☀" : "☾"}
    </button>
  );
}
