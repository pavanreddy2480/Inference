"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Unsaved note text, kept on this device only until the user presses Save.
 * Leaving the page, reloading or closing the tab no longer loses it: coming
 * back restores the draft, still unsaved.
 */
const PREFIX = "inference:draft:";

export function readNoteDraft(key: string): string | undefined {
  try {
    return window.localStorage.getItem(PREFIX + key) ?? undefined;
  } catch {
    return undefined;
  }
}

function writeNoteDraft(key: string, text: string, saved: string) {
  try {
    if (text === saved) window.localStorage.removeItem(PREFIX + key);
    else window.localStorage.setItem(PREFIX + key, text);
  } catch {
    // Without storage the draft just lives on the page, as before.
  }
}

/** Forgets the stored draft, e.g. right after the note is saved or cleared. */
export function clearNoteDraft(key: string) {
  try {
    window.localStorage.removeItem(PREFIX + key);
  } catch {}
}

/**
 * The draft for one note. `saved` is the stored note; the draft starts from it
 * and is replaced by a draft left on this device, if there is one.
 * Returns [draft, setDraft]; the note is unsaved while draft !== saved.
 */
export function useNoteDraft(key: string, saved: string) {
  const [state, setState] = useState({ key, saved, draft: saved });
  if (state.key !== key || state.saved !== saved) {
    // Another note, or the note changed elsewhere: start from what's stored.
    setState({ key, saved, draft: saved });
  }

  useEffect(() => {
    const stored = readNoteDraft(key);
    if (stored === undefined) return;
    if (stored === saved) {
      clearNoteDraft(key);
      return;
    }
    const timeoutId = window.setTimeout(
      () => setState((current) => (current.key === key && current.saved === saved ? { ...current, draft: stored } : current)),
      0,
    );
    return () => window.clearTimeout(timeoutId);
  }, [key, saved]);

  const setDraft = useCallback(
    (text: string) => {
      setState((current) => ({ ...current, draft: text }));
      writeNoteDraft(key, text, saved);
    },
    [key, saved],
  );

  return [state.key === key && state.saved === saved ? state.draft : saved, setDraft] as const;
}
