import { useSyncExternalStore } from 'react';

/** Levels whose definitions are hidden; remembered in localStorage under `key`. */
export function createHiddenLevelsStore(key: string, defaultHidden: number[]) {
  const listeners = new Set<() => void>();
  let cachedRaw: string | null = null;
  let cachedLevels = defaultHidden;

  // useSyncExternalStore needs the same array back until the stored value changes.
  function readHiddenLevels() {
    const raw = localStorage.getItem(key);
    if (raw === cachedRaw) return cachedLevels;
    cachedRaw = raw;
    cachedLevels = defaultHidden;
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

  function useHiddenLevels() {
    return useSyncExternalStore(
      subscribe,
      readHiddenLevels,
      () => defaultHidden,
    );
  }

  function setLevelHidden(level: number, hidden: boolean) {
    const others = readHiddenLevels().filter((item) => item !== level);
    localStorage.setItem(
      key,
      JSON.stringify(hidden ? [...others, level].sort() : others),
    );
    listeners.forEach((listener) => listener());
  }

  return { useHiddenLevels, setLevelHidden };
}
