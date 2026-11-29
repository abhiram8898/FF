"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const PREFIX = "freighttask:draft:";

export interface SavedDraft<T> {
  at: string;
  value: T;
}

/** A form's unsaved changes kept in the browser, if any */
export function readDraft<T>(key: string | null | undefined): SavedDraft<T> | null {
  if (!key || typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as SavedDraft<T>) : null;
  } catch {
    return null;
  }
}

export function clearDraft(key: string | null | undefined) {
  if (!key) return;
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {
    /* storage blocked: nothing kept */
  }
}

/**
 * Item 20c: while a form has unsaved changes they are kept in the browser (a moment after each edit), so a
 * reload, a dropped connection or a closed tab never loses the typing. Saving or discarding calls `clear`.
 */
export function useAutosave<T>(key: string | null | undefined, value: T, dirty: boolean) {
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // After `clear` nothing is kept until the form changes again
  const cleared = useRef(false);
  const last = useRef(value);

  useEffect(() => {
    if (!key) return;
    if (last.current !== value) cleared.current = false;
    last.current = value;
    if (timer.current) clearTimeout(timer.current);
    if (!dirty) {
      clearDraft(key);
      return;
    }
    if (cleared.current) return;
    timer.current = setTimeout(() => {
      const at = new Date().toISOString();
      try {
        localStorage.setItem(PREFIX + key, JSON.stringify({ at, value }));
        setSavedAt(at);
      } catch {
        /* storage full: the form still works, it just isn't kept */
      }
    }, 400);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [key, value, dirty]);

  const clear = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    cleared.current = true;
    clearDraft(key);
    setSavedAt(null);
  }, [key]);

  return { savedAt, clear };
}
