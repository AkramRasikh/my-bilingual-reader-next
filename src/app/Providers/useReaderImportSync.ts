import {useEffect, useRef} from 'react';
import type {Dispatch} from 'react';
import type {ContentAction, ContentStateTypes} from '../reducers/content-reducer';
import {mergeReaderImport, normalizeReaderImport} from './reader-import-cache';
import {onReaderCacheChange, readReaderCache, serial, writeReaderCache} from './reader-cache';

type Pending = {key: string; origin: string; language: string; content: unknown};
export function useReaderImportSync({language, ready, content, dispatch}: {
  language: string; ready: boolean; content: ContentStateTypes[]; dispatch: Dispatch<ContentAction>;
}) {
  const latest = useRef({language, ready, content});
  latest.current = {language, ready, content};
  const pending = useRef(new Map<string, Pending>());
  const work = useRef<() => Promise<void>>(async () => {});
  const drain = useRef(serial(() => work.current()));
  work.current = async () => {
      for (const [key, entry] of pending.current) {
        if (entry.language === latest.current.language && !latest.current.ready) continue;
        try {
          const incoming = normalizeReaderImport(entry.content);
          const cacheKey = `${entry.language}-contentState` as const;
          let cached = await readReaderCache<ContentStateTypes>(cacheKey);
          if (!Array.isArray(cached) && entry.language === latest.current.language && latest.current.ready) cached = latest.current.content;
          if (!Array.isArray(cached)) {
            // Do not seed a partial language cache with just the new upload.
            const response = await fetch('/api/getOnLoadData', {method: 'POST', headers: {'Content-Type': 'application/json'},
              body: JSON.stringify({language: entry.language, refs: ['content', 'words', 'sentences']})});
            if (!response.ok) throw new Error('Could not load the complete reader cache');
            const data = await response.json();
            if (!Array.isArray(data.contentData)) throw new Error('Invalid reader cache response');
            cached = data.contentData;
          }
          // Recheck readiness if the user changed languages during the fetch.
          if (entry.language === latest.current.language && !latest.current.ready) continue;
          const active = entry.language === latest.current.language;
          const before = latest.current.content;
          const stored: ContentStateTypes[] = cached ?? [];
          let base = active ? before : stored;
          if (active) for (const item of stored) base = mergeReaderImport(base, item);
          const merged = mergeReaderImport(base, incoming);
          await writeReaderCache(cacheKey, merged);
          if (active) {
            // The reader changed while this was being stored: start from that.
            if (latest.current.content !== before) {void drain.current(); continue;}
            // Keep the ref current between multiple events in one React render.
            latest.current.content = merged;
            dispatch({type: 'mergeImportedContent', items: merged});
          }
          if (pending.current.get(key) === entry) pending.current.delete(key);
          window.postMessage({type: 'll-reader-import-applied', key}, location.origin);
        } catch (error) {
          console.warn('Reader import cached in extension for retry:', error);
          // Keep this entry queued; it must not be acknowledged before persistence.
        }
      }
  };
  useEffect(() => {
    if (!['localhost', '127.0.0.1'].includes(location.hostname)) return;
    const receive = (event: MessageEvent) => {
      if (event.source !== window || event.origin !== location.origin) return;
      if (event.data?.type === 'll-reader-bridge-ready') window.postMessage({type: 'll-reader-ready'}, location.origin);
      const entry = event.data?.entry;
      if(entry?.kind==='word' || entry?.kind==='review')return; // Word-only updates have their own cache/state hook.
      if (event.data?.type !== 'll-reader-import' || entry?.origin !== location.origin ||
          typeof entry.key !== 'string' || !['arabic', 'chinese', 'french', 'japanese'].includes(entry.language)) return;
      pending.current.set(entry.key, entry);
      void drain.current();
    };
    const otherTabWrote = async (key: string) => {
      const {language} = latest.current;
      if (!latest.current.ready || key !== `${language}-contentState`) return;
      try {
        const items = await readReaderCache<ContentStateTypes>(`${language}-contentState`);
        if (!items || latest.current.language !== language) return;
        const merged = items.reduce((current, item) => mergeReaderImport(current, normalizeReaderImport(item)), latest.current.content);
        if (merged !== latest.current.content) {
          latest.current.content = merged;
          dispatch({type: 'mergeImportedContent', items: merged});
        }
      } catch { /* Preserve current state if another tab writes invalid data. */ }
    };
    const stopListening = onReaderCacheChange(key => void otherTabWrote(key));
    const retry = () => {window.postMessage({type: 'll-reader-ready'}, location.origin); void drain.current();};
    window.addEventListener('message', receive);
    window.addEventListener('focus', retry);
    window.postMessage({type: 'll-reader-ready'}, location.origin);
    return () => {stopListening(); window.removeEventListener('message', receive); window.removeEventListener('focus', retry);};
  }, [dispatch]);
  useEffect(() => {void drain.current();}, [ready, language, content]);
}
