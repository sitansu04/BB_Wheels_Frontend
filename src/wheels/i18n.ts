'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { hi } from './hi';

/** To add a language, copy hi.ts, translate its right-hand side and list it here. Missing texts show in English. */
const LANGUAGES = { en: { name: 'English', locale: 'en-IN', texts: {} as Record<string, string> }, hi: { name: 'हिन्दी', locale: 'hi-IN', texts: hi } };
export type Language = keyof typeof LANGUAGES;
export const languageNames = Object.entries(LANGUAGES).map(([key, l]) => [key as Language, l.name] as const);

const KEY = 'bb-wheels-language';
let current: Language | null = null;
const listeners = new Set<() => void>();
const read = (): Language => {
  if (!current) {
    let saved: string | null = null;
    try { saved = localStorage.getItem(KEY); } catch { /* Storage can be blocked. */ }
    current = saved && saved in LANGUAGES ? (saved as Language) : 'en';
  }
  return current;
};
export function setLanguage(next: Language) {
  current = next;
  try { localStorage.setItem(KEY, next); } catch { /* It then lasts until the page closes. */ }
  listeners.forEach((l) => l());
}
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

export const num = (n: number) => n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
export const inr = (n: number) => `₹${num(n)}`;

export type Translate = (text: string, values?: Record<string, string | number> | null) => string;
/** `t` looks up the English text and fills in {values}. Numbers get Indian commas. */
export function useLanguage() {
  const language = useSyncExternalStore(subscribe, read, () => 'en' as Language);
  const { locale, texts } = LANGUAGES[language];
  const t: Translate = useCallback((text, values) =>
    (texts[text] ?? text).replace(/\{(\w+)\}/g, (all, key: string) => {
      const value = values?.[key];
      return value === undefined ? all : typeof value === 'number' ? num(value) : value;
    }), [texts]);
  const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const time = (iso: string) => new Date(iso).toLocaleString(locale, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  return { language, t, day, time };
}
