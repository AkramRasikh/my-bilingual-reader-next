import { useSyncExternalStore } from 'react';

/** Hides the definitions of the `count` most common words; 0 hides none. */
export const FRENCH_COMMON_WORDS_OPTIONS = [
  { count: 0, label: 'Off', name: 'Off' },
  { count: 500, label: '500', name: '500 most common words' },
  { count: 1000, label: '1,000', name: '1,000 most common words' },
  { count: 2000, label: '2,000', name: '2,000 most common words' },
  { count: 3000, label: '3,000', name: '3,000 most common words' },
];

export const HIDDEN_FRENCH_COMMON_WORDS_KEY = 'hidden-french-common-words';
const DEFAULT_COUNT = 1000;

const listeners = new Set<() => void>();

function readCount() {
  const raw = localStorage.getItem(HIDDEN_FRENCH_COMMON_WORDS_KEY);
  const saved = FRENCH_COMMON_WORDS_OPTIONS.find(
    ({ count }) => String(count) === raw,
  );
  return saved?.count ?? DEFAULT_COUNT;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

export function useHiddenFrenchCommonWords() {
  return useSyncExternalStore(subscribe, readCount, () => DEFAULT_COUNT);
}

export function setHiddenFrenchCommonWords(count: number) {
  localStorage.setItem(HIDDEN_FRENCH_COMMON_WORDS_KEY, String(count));
  listeners.forEach((listener) => listener());
}
