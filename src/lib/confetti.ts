/**
 * Tiny DOM confetti. Spawns short-lived particles at a screen point and cleans
 * them up after the animation. No-ops when reduced motion is on.
 */

const COLORS = ["#FFD93B", "#FF9224", "#FF7AA2", "#5AC8FA", "#7ED67E", "#B58CFF"];

export type ConfettiOptions = {
  /** Number of particles. Small wins use ~12, big ones ~40. */
  count?: number;
  /** How far particles travel, in px. */
  spread?: number;
  /** Launch direction in degrees (-90 is straight up). */
  angle?: number;
  /** Arc width in degrees around `angle`. */
  arc?: number;
};

function motionReduced() {
  if (typeof window === "undefined") return true;
  const pref = document.documentElement.dataset.reduceMotion;
  if (pref === "true") return true;
  if (pref === "false") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function burstConfetti(x: number, y: number, options: ConfettiOptions = {}) {
  if (motionReduced()) return;
  const { count = 14, spread = 70, angle = -90, arc = 140 } = options;
  const layer = document.createElement("div");
  layer.className = "confetti-layer";
  layer.style.left = `${x}px`;
  layer.style.top = `${y}px`;

  for (let i = 0; i < count; i++) {
    const piece = document.createElement("span");
    const direction = ((angle + (Math.random() - 0.5) * arc) * Math.PI) / 180;
    const distance = spread * (0.55 + Math.random() * 0.6);
    const dx = Math.cos(direction) * distance;
    const dy = Math.sin(direction) * distance;
    const round = Math.random() < 0.35;
    piece.className = "confetti-piece";
    piece.style.background = COLORS[i % COLORS.length];
    piece.style.width = `${round ? 6 : 5}px`;
    piece.style.height = `${round ? 6 : 9}px`;
    piece.style.borderRadius = round ? "50%" : "1.5px";
    piece.style.setProperty("--dx", `${dx.toFixed(1)}px`);
    piece.style.setProperty("--dy", `${dy.toFixed(1)}px`);
    piece.style.setProperty("--fall", `${(24 + Math.random() * 36).toFixed(1)}px`);
    piece.style.setProperty("--spin", `${Math.round((Math.random() - 0.5) * 720)}deg`);
    piece.style.animationDuration = `${700 + Math.random() * 450}ms`;
    layer.appendChild(piece);
  }

  document.body.appendChild(layer);
  window.setTimeout(() => layer.remove(), 1400);
}

/** Bursts from the centre of an element. */
export function burstFrom(element: Element | null, options?: ConfettiOptions) {
  if (!element) return;
  const rect = element.getBoundingClientRect();
  burstConfetti(rect.left + rect.width / 2, rect.top + rect.height / 2, options);
}
