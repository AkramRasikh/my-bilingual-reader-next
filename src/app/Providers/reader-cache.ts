/**
 * The browser copy of each language's data, so pages open without waiting for
 * the database. Kept in IndexedDB: localStorage allows about 5 million
 * characters for all languages together, which a few long videos fill.
 *
 * Nothing lives only here. A missing copy is loaded again from the database.
 */
const names = ['wordsState', 'sentencesState', 'contentState'] as const;
type CacheName = (typeof names)[number];
export type CacheKey = `${string}-${CacheName}`;

const databaseName = 'reader-cache';
const storeName = 'copies';

/** The copies used to be in localStorage. Free that space for settings. */
function removeOldCopies() {
  for (const key of Object.keys(localStorage))
    if (names.some((name) => key.endsWith('-' + name)))
      localStorage.removeItem(key);
}

let database: Promise<IDBDatabase> | null = null;
function open() {
  database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      // Reopen on next use if the browser closes it or the user clears it.
      db.onclose = () => (database = null);
      db.onversionchange = () => {
        db.close();
        database = null;
      };
      removeOldCopies();
      resolve(db);
    };
  }).catch((error) => {
    database = null;
    throw error;
  });
  return database;
}

async function transact<T>(
  mode: IDBTransactionMode,
  use: (store: IDBObjectStore) => IDBRequest<T> | void,
): Promise<T | undefined> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, mode);
    const request = use(transaction.objectStore(storeName));
    // Only a completed transaction is really stored.
    transaction.oncomplete = () => resolve(request?.result);
    transaction.onabort = () => reject(transaction.error);
  });
}

// One channel both sends and listens, so a tab never hears itself.
let channel: BroadcastChannel | null = null;
const getChannel = () =>
  typeof BroadcastChannel === 'undefined'
    ? null
    : (channel ??= new BroadcastChannel(databaseName));

/** Null when there is no usable copy, including when storage is unavailable. */
export async function readReaderCache<T>(key: CacheKey): Promise<T[] | null> {
  try {
    const text = await transact<string>('readonly', (s) => s.get(key));
    const value = text ? JSON.parse(text) : null;
    return Array.isArray(value) ? value : null;
  } catch (error) {
    console.warn('Could not read the browser copy', key, error);
    return null;
  }
}

/** Resolves once stored, and rejects when it could not be. */
export async function writeReaderCache(key: CacheKey, value: unknown[]) {
  // Taken now, so later changes to the value cannot slip in.
  const text = JSON.stringify(value);
  await transact('readwrite', (s) => void s.put(text, key));
  getChannel()?.postMessage(key);
}

export async function clearReaderCache(language: string) {
  await transact('readwrite', (s) => {
    for (const name of names) s.delete(`${language}-${name}`);
  });
}

/** Called with the key of each copy that another tab has written. */
export function onReaderCacheChange(listener: (key: CacheKey) => void) {
  const source = getChannel();
  const receive = (event: MessageEvent) => listener(event.data);
  source?.addEventListener('message', receive);
  return () => source?.removeEventListener('message', receive);
}

/**
 * Run one at a time. A call made meanwhile causes one more run afterwards, so
 * nothing that arrived in between is missed.
 */
export function serial(run: () => Promise<void>) {
  let running = false;
  let again = false;
  return async () => {
    if (running) {
      again = true;
      return;
    }
    running = true;
    try {
      do {
        again = false;
        await run();
      } while (again);
    } finally {
      running = false;
    }
  };
}
