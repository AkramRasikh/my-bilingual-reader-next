import { type CSSProperties, useSyncExternalStore } from 'react';

export const HSK_LEVEL_OPTIONS = [
  { level: 1, label: '1' },
  { level: 2, label: '2' },
  { level: 3, label: '3' },
  { level: 4, label: '4' },
  { level: 5, label: '5' },
  { level: 6, label: '6' },
  { level: 7, label: '7–9' },
];

export const HIDDEN_HSK_LEVELS_KEY = 'hidden-hsk-levels';
const DEFAULT_HIDDEN: number[] = [1, 2, 3];

const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedLevels = DEFAULT_HIDDEN;

// useSyncExternalStore needs the same array back until the stored value changes.
function readHiddenLevels() {
  const raw = localStorage.getItem(HIDDEN_HSK_LEVELS_KEY);
  if (raw === cachedRaw) return cachedLevels;
  cachedRaw = raw;
  cachedLevels = DEFAULT_HIDDEN;
  try {
    const parsed = JSON.parse(raw ?? 'null');
    if (Array.isArray(parsed)) cachedLevels = parsed;
  } catch {
    // Unreadable setting: use the default.
  }
  return cachedLevels;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

/** Levels whose definitions are hidden; remembered in localStorage. */
export function useHiddenHskLevels() {
  return useSyncExternalStore(
    subscribe,
    readHiddenLevels,
    () => DEFAULT_HIDDEN,
  );
}

export function setHskLevelHidden(level: number, hidden: boolean) {
  const others = readHiddenLevels().filter((item) => item !== level);
  localStorage.setItem(
    HIDDEN_HSK_LEVELS_KEY,
    JSON.stringify(hidden ? [...others, level].sort() : others),
  );
  listeners.forEach((listener) => listener());
}

export function isHskLevelHidden(
  hiddenLevels: number[],
  hskLevel: number | null | undefined,
) {
  return hskLevel != null && hiddenLevels.includes(hskLevel);
}

/**
 * Chinese whose definition is hidden: normal text colour with a thin, faded
 * underline in the word's colour. Saved words keep their solid underline.
 */
export function hiddenDefinitionStyle(
  color: string,
  wordIsSaved = false,
): CSSProperties {
  return {
    color: 'inherit',
    textDecorationLine: 'underline',
    textDecorationColor: wordIsSaved ? color : `${color}80`,
    textDecorationThickness: wordIsSaved ? undefined : 'max(1px, 0.0625em)',
    textUnderlineOffset: wordIsSaved ? undefined : '0.1875em',
  };
}
