const contentSuffix = '-contentState';

const isQuotaError = (error: unknown) =>
  error instanceof DOMException &&
  (error.name === 'QuotaExceededError' ||
    error.name === 'NS_ERROR_DOM_QUOTA_REACHED');

/**
 * Save to the browser copy of a language's data. Every language shares one
 * small quota, so when it is full the largest other languages' content is
 * dropped first: it is reloaded from the database when next opened, because a
 * language without cached content is fetched in full.
 * Returns false when it cannot fit at all, leaving the old value in place.
 */
export function writeReaderCache(key: string, value: unknown): boolean {
  const text = JSON.stringify(value);
  const language = key.slice(0, key.lastIndexOf('-'));
  const droppable = () =>
    Object.keys(localStorage)
      .filter(
        (k) => k.endsWith(contentSuffix) && k !== language + contentSuffix,
      )
      .sort(
        (a, b) =>
          (localStorage.getItem(a)?.length ?? 0) -
          (localStorage.getItem(b)?.length ?? 0),
      );
  while (true) {
    try {
      localStorage.setItem(key, text);
      return true;
    } catch (error) {
      if (!isQuotaError(error)) throw error;
      const largest = droppable().pop();
      if (!largest) return false;
      localStorage.removeItem(largest);
    }
  }
}

/** For callers that must not report success before the data is stored. */
export function writeReaderCacheOrThrow(key: string, value: unknown) {
  if (!writeReaderCache(key, value)) throw new Error('Browser storage is full');
}
