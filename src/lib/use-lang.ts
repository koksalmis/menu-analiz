"use client";

import { useSyncExternalStore } from "react";
import { isLang, type Lang } from "./i18n";

const KEY = "menu-analiz:lang";
const listeners = new Set<() => void>();

function read(): Lang {
  const saved = localStorage.getItem(KEY);
  if (saved && isLang(saved)) return saved;
  return navigator.language.toLowerCase().startsWith("tr") ? "tr" : "en";
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function setLang(lang: Lang) {
  localStorage.setItem(KEY, lang);
  document.documentElement.lang = lang;
  listeners.forEach((l) => l());
}

/** Seçili arayüz dili: kayıtlı tercih, yoksa tarayıcı dili; sunucuda Türkçe. */
export function useLang(): Lang {
  return useSyncExternalStore(subscribe, read, () => "tr");
}
