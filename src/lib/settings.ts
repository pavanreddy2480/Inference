export const SETTINGS_KEY = "inference:settings";
export type Settings = {
  theme: "light" | "dark" | "system";
  palette: "paper" | "sepia" | "slate" | "night-owl" | "contrast";
  accent: "ochre" | "sage" | "clay" | "ink" | "plum" | "teal";
  sidebar: "expanded" | "rail";
  readerScale: number;
};
export const DEFAULT_SETTINGS: Settings = { theme: "light", palette: "paper", accent: "ochre", sidebar: "expanded", readerScale: 1 };

/** Runs before paint so there is no flash of the wrong theme. */
export const SETTINGS_INIT_SCRIPT = `(()=>{try{var s=JSON.parse(localStorage.getItem(${JSON.stringify(SETTINGS_KEY)})||"{}")||{};var d=document.documentElement;var dark=matchMedia("(prefers-color-scheme: dark)").matches;var p=s.theme||"light";d.dataset.theme=p==="system"?(dark?"dark":"light"):p;d.dataset.palette=s.palette||"paper";d.dataset.accent=s.accent||"ochre";d.dataset.sidebar=s.sidebar||"expanded";d.style.setProperty("--reader-scale",String(s.readerScale||1))}catch(e){}})();`;
