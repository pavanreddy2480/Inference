"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";
import { useSettings } from "../providers/SettingsProvider";

function motionReduced(setting: string) {
  if (setting === "on") return true;
  if (setting === "off") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Eased mouse-wheel scrolling for the page (Lenis), entirely in the browser.
 *
 * - Off when motion is reduced (Settings or the OS), when turned off in
 *   Settings → Accessibility, and on touch-only devices, where native momentum
 *   scrolling is already smooth.
 * - Only the wheel is eased. Keyboard scrolling, `#hash` jumps and code that
 *   calls scrollIntoView keep the browser's own behaviour.
 * - Scrollable areas inside the page (dialogs, lists, the code editor, the
 *   reader outline) scroll natively (`allowNestedScroll`).
 * - It only asks for animation frames while a scroll is easing, so an idle page
 *   costs nothing.
 */
export function SmoothScroll() {
  const { settings, hydrated } = useSettings();
  const { reduceMotion, smoothScroll } = settings.accessibility;
  const lenisRef = useRef<Lenis | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    if (!hydrated || !smoothScroll || motionReduced(reduceMotion)) return;
    if (!window.matchMedia("(any-pointer: fine)").matches) return;

    const lenis = new Lenis({
      autoRaf: false,
      allowNestedScroll: true,
      // Native dialogs and anything marked data-lenis-prevent keep native scrolling.
      prevent: (node) => Boolean(node.closest("dialog, [data-lenis-prevent]")),
      lerp: 0.12,
    });
    lenisRef.current = lenis;

    let frame = 0;
    const tick = (time: number) => {
      lenis.raf(time);
      frame = lenis.isScrolling ? requestAnimationFrame(tick) : 0;
    };
    // A wheel turn starts the frames; they stop once the page settles.
    const unsubscribe = lenis.on("virtual-scroll", () => {
      if (!frame) frame = requestAnimationFrame(tick);
    });

    return () => {
      unsubscribe();
      cancelAnimationFrame(frame);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [hydrated, reduceMotion, smoothScroll]);

  // A new page: drop any easing still running from the last one, so Next.js's
  // own scroll-to-top (or restored position) stands.
  useEffect(() => {
    const lenis = lenisRef.current;
    if (lenis?.isScrolling) lenis.scrollTo(window.scrollY, { immediate: true, force: true });
  }, [pathname]);

  return null;
}
