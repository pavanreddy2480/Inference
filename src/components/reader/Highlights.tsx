"use client";

import { useEffect, useState } from "react";
import { Copy, Highlighter, MessageSquarePlus } from "lucide-react";

type Anchor = { id: string; text: string };

export type HighlightDraft = { quote: string; anchor?: Anchor };

const QUOTE_SOURCE = /^>\s*—\s*\[(.*)\]\(#([^)]+)\)\s*$/;

/** Formats a highlight as a Markdown quote block that reads well in notes and Review. */
export function formatHighlight({ quote, anchor }: HighlightDraft, comment?: string) {
  const lines = quote
    .replace(/\s+/g, " ")
    .trim()
    .match(/.{1,96}(\s|$)/g)
    ?.map((line) => `> ${line.trim()}`) ?? [`> ${quote.trim()}`];
  if (anchor) lines.push(`> — [${anchor.text}](#${anchor.id})`);
  return comment?.trim() ? `${lines.join("\n")}\n\n${comment.trim()}` : lines.join("\n");
}

export function appendHighlight(notes: string, draft: HighlightDraft, comment?: string) {
  const block = formatHighlight(draft, comment);
  return notes.trim() ? `${notes.trimEnd()}\n\n${block}\n` : `${block}\n`;
}

/** Quote text for every `>` block in the notes, without the source line. */
export function parseHighlights(notes: string | undefined) {
  if (!notes) return [];
  return notes
    .split(/\n\s*\n/)
    .map((block) => block.split("\n").filter((line) => line.startsWith(">")))
    .filter((lines) => lines.length > 0)
    .map((lines) =>
      lines
        .filter((line) => !QUOTE_SOURCE.test(line))
        .map((line) => line.replace(/^>\s?/, ""))
        .join(" ")
        .replace(/\s+/g, " ")
        .trim(),
    )
    .filter((quote) => quote.length >= 3);
}

function nearestHeading(container: Element, node: Node): Anchor | undefined {
  const headings = Array.from(container.querySelectorAll<HTMLElement>("h1[id], h2[id], h3[id], h4[id]"));
  let match: HTMLElement | undefined;
  for (const heading of headings) {
    if (heading.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING || heading.contains(node)) {
      match = heading;
    } else {
      break;
    }
  }
  return match ? { id: match.id, text: match.textContent?.trim() ?? match.id } : undefined;
}

type ToolbarState = { top: number; left: number; draft: HighlightDraft } | null;

export function SelectionToolbar({
  containerRef,
  onHighlight,
  onNote,
}: {
  containerRef: React.RefObject<HTMLElement | null>;
  onHighlight?: (draft: HighlightDraft) => void;
  onNote?: (draft: HighlightDraft) => void;
}) {
  const [state, setState] = useState<ToolbarState>(null);

  useEffect(() => {
    function update() {
      const selection = window.getSelection();
      const container = containerRef.current?.querySelector("[data-reader-markdown]");
      if (!selection || selection.isCollapsed || selection.rangeCount === 0 || !container) {
        setState(null);
        return;
      }
      const range = selection.getRangeAt(0);
      if (!container.contains(range.commonAncestorContainer)) {
        setState(null);
        return;
      }
      const quote = selection.toString().trim();
      if (quote.length < 3 || quote.length > 800) {
        setState(null);
        return;
      }
      const rect = range.getBoundingClientRect();
      setState({
        top: rect.top - 44,
        left: Math.min(window.innerWidth - 200, Math.max(12, rect.left + rect.width / 2 - 96)),
        draft: { quote, anchor: nearestHeading(container, range.startContainer) },
      });
    }

    function onPointerUp() {
      window.setTimeout(update, 0);
    }
    function onKeyUp(event: KeyboardEvent) {
      if (event.shiftKey || event.key === "Shift") update();
    }
    function onScroll() {
      setState(null);
    }
    document.addEventListener("pointerup", onPointerUp);
    document.addEventListener("keyup", onKeyUp);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      document.removeEventListener("pointerup", onPointerUp);
      document.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("scroll", onScroll);
    };
  }, [containerRef]);

  if (!state) return null;

  function finish(action: (draft: HighlightDraft) => void) {
    if (!state) return;
    action(state.draft);
    window.getSelection()?.removeAllRanges();
    setState(null);
  }

  return (
    <div
      role="toolbar"
      aria-label="Selection actions"
      className="selection-toolbar fixed z-40 flex items-center gap-0.5 rounded-[var(--radius)] border border-line bg-ink p-1 text-bg shadow-lg"
      style={{ top: Math.max(8, state.top), left: state.left }}
      onPointerDown={(event) => event.preventDefault()}
    >
      {onHighlight ? (
        <ToolbarButton label="Highlight" onClick={() => finish(onHighlight)}>
          <Highlighter size={14} /> Highlight
        </ToolbarButton>
      ) : null}
      {onNote ? (
        <ToolbarButton label="Highlight with note" onClick={() => finish(onNote)}>
          <MessageSquarePlus size={14} /> Note
        </ToolbarButton>
      ) : null}
      <ToolbarButton
        label="Copy"
        onClick={() =>
          finish((draft) => {
            void navigator.clipboard?.writeText(draft.quote);
          })
        }
      >
        <Copy size={14} />
      </ToolbarButton>
    </div>
  );
}

function ToolbarButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="inline-flex h-7 items-center gap-1.5 rounded-[var(--radius-sm)] px-2 text-[12.5px] font-medium hover:bg-[color-mix(in_srgb,var(--bg)_16%,transparent)]"
    >
      {children}
    </button>
  );
}

/**
 * Paints saved quotes inside the chapter. Pondr wraps them in <mark>, but our
 * chapters are live React trees (interactive figures), so moving their text
 * nodes would break React. The CSS Custom Highlight API paints ranges without
 * touching the DOM (`::highlight(reader-highlight)` in lesson.css). Browsers
 * without it simply show no paint; the quotes are still in the notebook.
 */
export function useRenderedHighlights(
  containerRef: React.RefObject<HTMLElement | null>,
  quotes: string[],
  htmlKey: string,
) {
  const key = quotes.join("\u0000");

  useEffect(() => {
    const registry = (globalThis.CSS as unknown as { highlights?: Map<string, unknown> } | undefined)?.highlights;
    const HighlightCtor = (globalThis as unknown as { Highlight?: new (...ranges: Range[]) => unknown }).Highlight;
    if (!registry || !HighlightCtor) return;
    let frame = 0;
    const paint = () => {
      frame = 0;
      const container = containerRef.current?.querySelector<HTMLElement>("[data-reader-markdown]");
      if (!container || quotes.length === 0) { registry.delete("reader-highlight"); return; }
      const ranges = quotes.flatMap((quote) => findQuote(container, quote));
      if (ranges.length) registry.set("reader-highlight", new HighlightCtor(...ranges));
      else registry.delete("reader-highlight");
    };
    paint();
    // Figures re-render as the reader plays with them; repaint after DOM changes.
    const container = containerRef.current;
    const observer = new MutationObserver(() => { if (!frame) frame = requestAnimationFrame(paint); });
    if (container) observer.observe(container, { childList: true, subtree: true, characterData: true });
    return () => { observer.disconnect(); if (frame) cancelAnimationFrame(frame); registry.delete("reader-highlight"); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [containerRef, key, htmlKey]);
}

function findQuote(container: HTMLElement, quote: string): Range[] {
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) =>
      node.parentElement?.closest("svg, button, input, textarea, [data-no-highlight]") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  });
  const nodes: Text[] = [];
  const starts: number[] = [];
  let text = "";
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    starts.push(text.length);
    nodes.push(node);
    text += node.data;
  }
  const normalized = text.replace(/\s/g, " ");
  const needle = quote.replace(/\s+/g, " ");
  let start = normalized.indexOf(needle);
  let end = start + needle.length;
  if (start < 0) {
    const collapsed = collapseWithMap(normalized);
    const hit = collapsed.text.indexOf(needle);
    if (hit < 0) return [];
    start = collapsed.map[hit];
    end = collapsed.map[hit + needle.length - 1] + 1;
  }
  return rangesFor(nodes, starts, start, end);
}

function collapseWithMap(value: string) {
  let text = "";
  const map: number[] = [];
  for (let i = 0; i < value.length; i += 1) {
    if (value[i] === " " && text.endsWith(" ")) continue;
    text += value[i];
    map.push(i);
  }
  return { text, map };
}

function rangesFor(nodes: Text[], starts: number[], start: number, end: number) {
  const out: Range[] = [];
  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i];
    const nodeStart = starts[i];
    const nodeEnd = nodeStart + node.data.length;
    if (nodeEnd <= start || nodeStart >= end) continue;
    const from = Math.max(0, start - nodeStart);
    const to = Math.min(node.data.length, end - nodeStart);
    if (to <= from) continue;
    const range = document.createRange();
    range.setStart(node, from);
    range.setEnd(node, to);
    out.push(range);
  }
  return out;
}
