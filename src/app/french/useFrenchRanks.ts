import { useEffect, useMemo, useRef, useState } from 'react';
import type { ContentStateTypes } from '../reducers/content-reducer';
import type { ContentTranscriptTypes, Vocab } from '../types/content-types';
import { getFrenchRank, loadFrenchRanks, type FrenchRanks } from './french-rank';

/**
 * Content with a commonRank on each French vocab item. The ranks live only in this copy:
 * the state it is made from, which is what gets cached, stays clean.
 */
export function useFrenchRanks(
  content: ContentStateTypes[],
  enabled: boolean,
): ContentStateTypes[] {
  const [ranks, setRanks] = useState<FrenchRanks | null>(null);
  // Unchanged sentences and items keep their identity between updates.
  const rankedSentences = useRef(
    new WeakMap<ContentTranscriptTypes, ContentTranscriptTypes>(),
  );
  const rankedItems = useRef(
    new WeakMap<ContentStateTypes, ContentStateTypes>(),
  );

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    loadFrenchRanks()
      .then((loaded) => {
        if (!cancelled) setRanks(loaded);
      })
      // Definitions stay visible.
      .catch((error) => console.error('## frenchRanks', error));
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return useMemo(() => {
    if (!enabled || !ranks) return content;

    const rankSentence = (sentence: ContentTranscriptTypes) => {
      if (!Array.isArray(sentence.vocab)) return sentence;
      const known = rankedSentences.current.get(sentence);
      if (known) return known;
      const next = {
        ...sentence,
        vocab: sentence.vocab.map((word) => ({
          ...word,
          commonRank: getFrenchRank(word.surfaceForm ?? '', ranks),
        })),
      };
      rankedSentences.current.set(sentence, next);
      return next;
    };

    return content.map((item) => {
      if (!Array.isArray(item.content)) return item;
      const known = rankedItems.current.get(item);
      if (known) return known;
      const next = { ...item, content: item.content.map(rankSentence) };
      rankedItems.current.set(item, next);
      return next;
    });
  }, [content, enabled, ranks]);
}

/** Ranks are runtime-only: removes them from vocab before it is saved to the DB. */
export function withoutFrenchRanks<T extends { vocab?: Vocab[] }>(item: T): T {
  if (!Array.isArray(item.vocab)) return item;
  const vocab = item.vocab.map((word) => {
    const saved = { ...word };
    delete saved.commonRank;
    return saved;
  });
  return { ...item, vocab };
}
