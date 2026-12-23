"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronRight, Eye, List, Maximize2, Minus, Plus, Type, X } from "lucide-react";
import {
  LINE_HEIGHT_RANGE,
  MEASURE_RANGE,
  READ_FONTS,
  READER_SCALE_RANGE,
} from "@/lib/settings";
import { announceCourseAnchor } from "@/lib/course-anchor";
import { cn } from "@/lib/ui";
import { useCommand } from "../keys/KeybindingProvider";
import { useSettings } from "../providers/SettingsProvider";
import { useFocusMode } from "../providers/FocusModeProvider";
import { CommandKey } from "../ui/Badge";
import { IconButton } from "../ui/Button";
import { Slider, Switch } from "../ui/Field";
import { TopBarContent } from "../shell/TopBarSlot";
import { Popover } from "../ui/Popover";

export type Crumb = { label: string; href?: string };

export type OutlineItem = { id: string; level: number; text: string };

/**
 * Reads the chapter's own h2/h3 headings from the DOM (our chapters are React
 * components, not Markdown), gives each a stable id, and keeps the list fresh
 * as the chapter renders.
 */
export function useDomOutline(ref: React.RefObject<HTMLElement | null>, key: string) {
  const [outline, setOutline] = useState<OutlineItem[]>([]);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const slug = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48);
    let frame = 0;
    const collect = () => {
      frame = 0;
      const used = new Set<string>();
      const items = Array.from(root.querySelectorAll<HTMLElement>("[data-reader-markdown] :is(h2, h3)"))
        .filter((h) => !h.closest("figure, svg, [data-no-outline]"))
        .map((h) => {
          const text = (h.textContent ?? "").trim();
          if (!h.id) {
            let id = slug(text) || "section";
            for (let n = 2; used.has(id) || (document.getElementById(id) && document.getElementById(id) !== h); n += 1) id = `${slug(text)}-${n}`;
            h.id = id;
          }
          used.add(h.id);
          return { id: h.id, level: h.tagName === "H2" ? 2 : 3, text };
        });
      setOutline((cur) => (cur.length === items.length && cur.every((c, i) => c.id === items[i].id && c.text === items[i].text) ? cur : items));
    };
    collect();
    const mo = new MutationObserver(() => { if (!frame) frame = requestAnimationFrame(collect); });
    mo.observe(root, { childList: true, subtree: true });
    return () => { mo.disconnect(); if (frame) cancelAnimationFrame(frame); };
  }, [ref, key]);
  return outline;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, Math.round(value * 100) / 100));
}

/** Registers reader-scoped shortcuts: next/prev lesson, text size, typography, done. */
export function useReaderCommands({
  nextHref,
  prevHref,
  onDone,
  onTypography,
}: {
  nextHref?: string;
  prevHref?: string;
  onDone?: () => void;
  onTypography: () => void;
}) {
  const router = useRouter();
  const { settings, update } = useSettings();
  const scale = settings.typography.readerScale;

  useCommand("reader.next", () => {
    if (nextHref) router.push(nextHref);
  }, Boolean(nextHref));
  useCommand("reader.prev", () => {
    if (prevHref) router.push(prevHref);
  }, Boolean(prevHref));
  useCommand("reader.bigger", () =>
    update("typography", {
      readerScale: clamp(scale + READER_SCALE_RANGE.step, READER_SCALE_RANGE.min, READER_SCALE_RANGE.max),
    }),
  );
  useCommand("reader.smaller", () =>
    update("typography", {
      readerScale: clamp(scale - READER_SCALE_RANGE.step, READER_SCALE_RANGE.min, READER_SCALE_RANGE.max),
    }),
  );
  useCommand("reader.typography", onTypography);
  useCommand("reader.done", () => onDone?.(), Boolean(onDone));
  useCommand("reader.nextSection", () => jumpSection(1));
  useCommand("reader.prevSection", () => jumpSection(-1));
}

/** Scrolls to the next or previous h2/h3 in the chapter. */
function jumpSection(direction: 1 | -1) {
  const heads = Array.from(document.querySelectorAll<HTMLElement>("[data-reader-markdown] :is(h2, h3)[id]"));
  const line = 140;
  const target =
    direction === 1
      ? heads.find((h) => h.getBoundingClientRect().top > line + 4)
      : [...heads].reverse().find((h) => h.getBoundingClientRect().top < line - 4);
  if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
  else if (direction === -1) window.scrollTo({ top: 0, behavior: "smooth" });
}

export function ReaderToolbar({
  crumbs,
  actions,
  typographyOpen,
  onTypographyOpenChange,
}: {
  crumbs: Crumb[];
  actions?: ReactNode;
  typographyOpen: boolean;
  onTypographyOpenChange: (open: boolean) => void;
  /** Kept for callers; reading progress now lives in the outline only. */
  progress?: number;
}) {
  const focus = useFocusMode();

  return (
    <TopBarContent
      crumbs={
        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1 text-[13px] text-muted">
          {crumbs.map((crumb, index) => (
            <span key={`${crumb.label}-${index}`} className={cn("flex min-w-0 items-center gap-1", index < crumbs.length - 1 && "max-sm:hidden")}>
              {index > 0 ? <ChevronRight size={13} className="shrink-0 text-line-strong max-sm:hidden" /> : null}
              {crumb.href ? (
                <Link href={crumb.href} prefetch={false} onClick={() => announceCourseAnchor(crumb.href!)} className="truncate no-underline hover:text-ink">
                  {crumb.label}
                </Link>
              ) : (
                <span className="truncate font-medium text-ink">{crumb.label}</span>
              )}
            </span>
          ))}
        </nav>
      }
      actions={
        <>
          {actions}
          <TypographyMenu open={typographyOpen} onOpenChange={onTypographyOpenChange} />
          <IconButton
            size="sm"
            active={focus.focusMode}
            aria-pressed={focus.focusMode}
            label="Focus reading"
            onClick={() => focus.setFocusMode((current) => !current)}
          >
            <Maximize2 size={15} />
          </IconButton>
        </>
      }
    />
  );
}

export function TypographyMenu({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { settings, update } = useSettings();
  const t = settings.typography;

  return (
    <Popover
      open={open}
      onOpenChange={onOpenChange}
      label="Reading options"
      trigger={
        <IconButton label="Reading options" size="sm" active={open} onClick={() => onOpenChange(!open)}>
          <Type size={16} />
        </IconButton>
      }
    >
      <div className="flex items-center justify-between">
        <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-muted">Reading</p>
        <CommandKey command="reader.typography" />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-1.5">
        {READ_FONTS.map((font) => (
          <button
            key={font.id}
            type="button"
            onClick={() => update("typography", { readFont: font.id })}
            aria-pressed={t.readFont === font.id}
            className={cn(
              "rounded-[var(--radius-sm)] border px-2.5 py-2 text-left text-[13.5px] transition-colors",
              t.readFont === font.id
                ? "border-[color-mix(in_srgb,var(--accent)_50%,var(--line))] bg-accent-soft text-ink"
                : "border-line text-ink-soft hover:bg-hover",
            )}
            style={{ fontFamily: font.family }}
          >
            {font.label}
          </button>
        ))}
      </div>
      <div className="mt-4 flex items-center gap-2">
        <IconButton
          label="Smaller text"
          size="sm"
          onClick={() =>
            update("typography", {
              readerScale: clamp(t.readerScale - READER_SCALE_RANGE.step, READER_SCALE_RANGE.min, READER_SCALE_RANGE.max),
            })
          }
        >
          <Minus size={14} />
        </IconButton>
        <div className="flex-1">
          <Slider
            label="Text size"
            value={t.readerScale}
            {...READER_SCALE_RANGE}
            onChange={(readerScale) => update("typography", { readerScale })}
            format={(value) => `${Math.round(value * 100)}%`}
          />
        </div>
        <IconButton
          label="Larger text"
          size="sm"
          onClick={() =>
            update("typography", {
              readerScale: clamp(t.readerScale + READER_SCALE_RANGE.step, READER_SCALE_RANGE.min, READER_SCALE_RANGE.max),
            })
          }
        >
          <Plus size={14} />
        </IconButton>
      </div>
      <div className="mt-3 flex flex-col gap-3">
        <Slider
          label="Line height"
          value={t.lineHeight}
          {...LINE_HEIGHT_RANGE}
          onChange={(lineHeight) => update("typography", { lineHeight })}
          format={(value) => value.toFixed(2)}
        />
        <Slider
          label="Line length"
          value={t.measure}
          {...MEASURE_RANGE}
          onChange={(measure) => update("typography", { measure })}
          format={(value) => `${value} ch`}
        />
      </div>
      <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-3">
        <span className="flex items-center gap-2 text-[13px] text-ink-soft">
          <Eye size={14} className="text-muted" /> Spotlight paragraph in focus
        </span>
        <Switch
          label="Spotlight paragraph in focus"
          checked={settings.reading.spotlight}
          onChange={(spotlight) => update("reading", { spotlight })}
        />
      </div>
      <Link
        href="/settings/#reading"
        prefetch={false}
        className="mt-3 block text-[12px] text-muted hover:text-ink"
        onClick={() => onOpenChange(false)}
      >
        More in Settings → Reading
      </Link>
    </Popover>
  );
}

/** Reading progress (0–100) for the element's scroll span. */
export function useReadingProgress(ref: React.RefObject<HTMLElement | null>) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let frame = 0;
    function measure() {
      frame = 0;
      const element = ref.current;
      if (!element) return;
      const rect = element.getBoundingClientRect();
      const total = rect.height - window.innerHeight * 0.6;
      const read = -rect.top + window.innerHeight * 0.2;
      setProgress(total > 0 ? Math.max(0, Math.min(100, (read / total) * 100)) : 100);
    }
    function onScroll() {
      if (!frame) frame = window.requestAnimationFrame(measure);
    }
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [ref]);

  return progress;
}

export function useActiveHeading(ids: string[]) {
  const [active, setActive] = useState<string>();
  const key = ids.join("|");

  useEffect(() => {
    if (ids.length === 0) return;
    let frame = 0;
    function measure() {
      frame = 0;
      let current: string | undefined;
      for (const id of ids) {
        const element = document.getElementById(id);
        if (!element) continue;
        if (element.getBoundingClientRect().top < 140) current = id;
        else break;
      }
      setActive(current ?? ids[0]);
    }
    function onScroll() {
      if (!frame) frame = window.requestAnimationFrame(measure);
    }
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return active;
}

export function ReaderOutline({
  outline,
  progress,
  footer,
}: {
  outline: OutlineItem[];
  progress: number;
  minutes?: number;
  footer?: ReactNode;
}) {
  const active = useActiveHeading(outline.map((item) => item.id));
  const listRef = useRef<HTMLDivElement>(null);
  // Long lessons have dozens of sub-headings. Show the sections, and open only
  // the one being read, so the outline stays a map instead of a wall.
  const parents = useMemo(() => {
    const byId = new Map<string, string>();
    let section = "";
    for (const item of outline) {
      if (item.level <= 2) section = item.id;
      byId.set(item.id, section);
    }
    return byId;
  }, [outline]);
  const activeSection = active ? parents.get(active) : undefined;

  useEffect(() => {
    if (!active || !listRef.current) return;
    const link = listRef.current.querySelector<HTMLElement>(`[data-outline-id="${CSS.escape(active)}"]`);
    link?.scrollIntoView({ block: "nearest" });
  }, [active]);

  return (
    <aside
      data-focus-hide
      aria-label="Lesson outline"
      className="lesson-sidecar reader-outline sticky top-[calc(var(--topbar-h)+1.5rem)] hidden max-h-[calc(100dvh-var(--topbar-h)-3rem)] flex-col xl:flex"
    >
      <div className="mb-3 flex items-center justify-between text-[11.5px] font-medium uppercase tracking-[0.08em] text-muted">
        <span>On this page</span>
        <span className="tabular normal-case tracking-normal">{Math.round(progress)}%</span>
      </div>
      <div ref={listRef} className="lesson-sidecar__outline reader-outline__list -ml-px min-h-0 flex-1 overflow-y-auto border-l border-line pr-1">
        {outline.length === 0 ? (
          <p className="px-3 text-[12.5px] text-muted">No headings</p>
        ) : (
          outline
            .filter((heading) => heading.level <= 2 || parents.get(heading.id) === activeSection)
            .map((heading) => (
              <a
                key={heading.id}
                href={`#${heading.id}`}
                data-outline-id={heading.id}
                data-level={heading.level}
                aria-current={active === heading.id ? "location" : undefined}
                className={cn(
                  "-ml-px block border-l py-1 text-[12.5px] leading-snug no-underline transition-colors",
                  heading.level >= 3 ? "pl-6" : "pl-3",
                  active === heading.id
                    ? "border-accent font-medium text-ink"
                    : "border-transparent text-muted hover:text-ink",
                )}
              >
                {heading.text}
              </a>
            ))
        )}
      </div>
      {footer ? <div className="mt-4 border-t border-line pt-4">{footer}</div> : null}
    </aside>
  );
}

export function MobileOutline({ outline }: { outline: OutlineItem[] }) {
  if (outline.length === 0) return null;
  return (
    <details data-focus-hide className="group mb-6 rounded-[var(--radius)] border border-line bg-card xl:hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-[13px] font-medium text-ink-soft">
        On this page
        <ChevronRight size={15} className="text-muted transition-transform group-open:rotate-90" />
      </summary>
      <div className="flex max-h-72 flex-col overflow-y-auto border-t border-line px-2 py-2">
        {outline.map((heading) => (
          <a
            key={heading.id}
            href={`#${heading.id}`}
            className={cn(
              "rounded-[var(--radius-sm)] px-2 py-1.5 text-[13px] text-muted no-underline hover:bg-hover hover:text-ink",
              heading.level >= 3 && "pl-5",
            )}
          >
            {heading.text}
          </a>
        ))}
      </div>
    </details>
  );
}

/** Dims all blocks except the one nearest the reading line while focus reading. */
export function useParagraphSpotlight(containerRef: React.RefObject<HTMLElement | null>, enabled: boolean) {
  useEffect(() => {
    const root = document.documentElement;
    if (!enabled) {
      delete root.dataset.spotlight;
      return;
    }
    root.dataset.spotlight = "true";
    let frame = 0;
    let current: Element | null = null;

    function measure() {
      frame = 0;
      const container = containerRef.current?.querySelector("[data-reader-markdown]");
      if (!container) return;
      const line = window.innerHeight * 0.42;
      let next: Element | null = null;
      for (const child of Array.from(container.children)) {
        const rect = child.getBoundingClientRect();
        if (rect.bottom >= line) {
          next = child;
          break;
        }
      }
      if (next !== current) {
        current?.classList.remove("is-spotlit");
        next?.classList.add("is-spotlit");
        current = next;
      }
    }
    function onScroll() {
      if (!frame) frame = window.requestAnimationFrame(measure);
    }
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
      current?.classList.remove("is-spotlit");
      delete root.dataset.spotlight;
    };
  }, [containerRef, enabled]);
}

export function useReadingMinutes(containerRef: React.RefObject<HTMLElement | null>, key: string) {
  const [minutes, setMinutes] = useState<number>();
  useEffect(() => {
    const text = containerRef.current?.querySelector("[data-reader-markdown]")?.textContent ?? "";
    const words = text.split(/\s+/).filter(Boolean).length;
    setMinutes(words > 0 ? Math.max(1, Math.round(words / 220)) : undefined);
  }, [containerRef, key]);
  return minutes;
}

/** Shared page frame: measure-constrained article with an outline rail. */
export function ReaderFrame({
  toolbar,
  outline,
  children,
}: {
  toolbar: ReactNode;
  outline: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="reader mx-auto w-full max-w-[84rem]">
      {toolbar}
      <div className="grid-cols-1 reader-grid grid gap-12 xl:grid-cols-[minmax(0,1fr)_14.5rem]">
        <div className="reader-column mx-auto w-full min-w-0">{children}</div>
        {outline}
      </div>
    </div>
  );
}

export function useTypographyToggle() {
  const [open, setOpen] = useState(false);
  const toggle = useCallback(() => setOpen((current) => !current), []);
  return { open, setOpen, toggle };
}

/** Floating TOC overlay visible only in focus mode. Low opacity until hovered or toggled with `O`. */
export function FocusOutline({
  outline,
  progress,
  open,
  onOpenChange,
}: {
  outline: OutlineItem[];
  progress: number;
  minutes?: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const active = useActiveHeading(outline.map((item) => item.id));
  const listRef = useRef<HTMLDivElement>(null);
  // Long lessons have dozens of sub-headings. Show the sections, and open only
  // the one being read, so the outline stays a map instead of a wall.
  const parents = useMemo(() => {
    const byId = new Map<string, string>();
    let section = "";
    for (const item of outline) {
      if (item.level <= 2) section = item.id;
      byId.set(item.id, section);
    }
    return byId;
  }, [outline]);
  const activeSection = active ? parents.get(active) : undefined;

  useEffect(() => {
    if (!active || !listRef.current) return;
    const link = listRef.current.querySelector<HTMLElement>(
      `[data-outline-id="${CSS.escape(active)}"]`,
    );
    link?.scrollIntoView({ block: "nearest" });
  }, [active]);

  if (outline.length === 0) return null;

  return (
    <>
      {/* Overview button with low opacity until hover/active */}
      {!open ? (
        <button
          type="button"
          className="focus-outline fixed top-4 left-4 z-40 flex items-center gap-1.5 rounded-full border border-line bg-[color-mix(in_srgb,var(--card)_85%,transparent)] px-3 py-1.5 text-[12px] font-medium text-muted shadow-sm backdrop-blur-md transition-[opacity,color,border-color] duration-200 hover:border-line-strong hover:text-ink"
          style={{ opacity: 0.35 }}
          onMouseEnter={(e) => {
            e.currentTarget.style.opacity = "1";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.opacity = "0.35";
          }}
          onClick={() => onOpenChange(true)}
          aria-label="Show overview"
          title="Show overview (O)"
        >
          <List size={13} className="shrink-0" />
          <span>Overview</span>
          <span className="rounded bg-hover px-1 py-0.5 text-[10px] leading-none text-muted">O</span>
        </button>
      ) : null}

      <div
        className={cn(
          "focus-outline fixed top-4 left-4 z-40 flex max-h-[70vh] w-64 flex-col rounded-[var(--radius-lg)] border border-line bg-[color-mix(in_srgb,var(--card)_94%,transparent)] shadow-lg backdrop-blur-md transition-opacity duration-200",
          open
            ? "opacity-100"
            : "pointer-events-none opacity-0",
        )}
      >
        <div className="flex items-center justify-between border-b border-line px-3.5 py-2.5">
          <span className="flex items-center gap-1.5 text-[12px] font-semibold text-ink">
            <List size={13} className="text-muted" /> Overview
          </span>
          <div className="flex items-center gap-2">
            <span className="tabular text-[11px] text-muted">{Math.round(progress)}%</span>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="grid size-5 place-items-center rounded text-muted hover:bg-hover hover:text-ink"
              aria-label="Close overview"
            >
              <X size={12} />
            </button>
          </div>
        </div>
        <div
          ref={listRef}
          className="min-h-0 flex-1 overflow-y-auto px-2 py-2"
        >
          {outline
            .filter((heading) => heading.level <= 2 || parents.get(heading.id) === activeSection)
            .map((heading) => (
              <a
                key={heading.id}
                href={`#${heading.id}`}
                data-outline-id={heading.id}
                aria-current={active === heading.id ? "location" : undefined}
                onClick={() => onOpenChange(false)}
                className={cn(
                  "block rounded-[var(--radius-sm)] px-2 py-1.5 text-[12.5px] leading-snug no-underline transition-colors",
                  heading.level >= 3 ? "pl-5" : "pl-2",
                  active === heading.id
                    ? "bg-hover font-medium text-ink"
                    : "text-muted hover:bg-hover hover:text-ink",
                )}
              >
                {heading.text}
              </a>
            ))}
        </div>
      </div>
    </>
  );
}
