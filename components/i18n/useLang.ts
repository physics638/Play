"use client";
import { useCallback, useEffect, useState } from "react";
import { isLang, LANG_EVENT, LANG_STORAGE_KEY, readStoredLang, writeStoredLang } from "@/lib/i18n";
import type { Lang } from "@/lib/i18n";

export function useLang(): [Lang, (next: Lang) => void] {
  const [lang, setLangState] = useState<Lang>("ko");

  useEffect(() => {
    const initial = readStoredLang();
    setLangState(initial);
    try {
      document.documentElement.lang = initial;
    } catch {
      /* ignore */
    }

    const onLangEvent = (e: Event) => {
      const detail = (e as CustomEvent<unknown>).detail;
      if (isLang(detail)) setLangState(detail);
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === LANG_STORAGE_KEY && isLang(e.newValue)) setLangState(e.newValue);
    };
    window.addEventListener(LANG_EVENT, onLangEvent);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(LANG_EVENT, onLangEvent);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    writeStoredLang(next);
  }, []);

  return [lang, setLang];
}
