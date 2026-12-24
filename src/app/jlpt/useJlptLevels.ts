import { useEffect, useMemo, useRef, useState } from 'react';
import { apiRequestWrapper } from '@/lib/api-request-wrapper';
import type { ContentStateTypes } from '../reducers/content-reducer';
import type { ContentTranscriptTypes, Vocab } from '../types/content-types';

type SentenceWords = { jlptLevel: number | null; romaji: string }[];
type LevelsBySentence = Map<string, SentenceWords>;

const wordsOf = (vocab: Vocab[]) => vocab.map((item) => item.surfaceForm ?? '');
const keyOf = (sentence: ContentTranscriptTypes) =>
  JSON.stringify([sentence.targetLang, wordsOf(sentence.vocab ?? [])]);
const hasVocab = (sentence: ContentTranscriptTypes) =>
  Array.isArray(sentence.vocab) && sentence.vocab.length > 0;

/**
 * Content with a jlptLevel and romaji on each Japanese vocab item. The levels live only in
 * this copy: the state it is made from, which is what gets cached, stays clean.
 */
export function useJlptLevels(
  content: ContentStateTypes[],
  enabled: boolean,
): ContentStateTypes[] {
  const [levels, setLevels] = useState<LevelsBySentence>(() => new Map());
  const requested = useRef(new Set<string>());
  // Unchanged sentences and items keep their identity between updates.
  const levelled = useRef(
    new WeakMap<ContentTranscriptTypes, ContentTranscriptTypes>(),
  );
  const levelledItems = useRef(
    new WeakMap<ContentStateTypes, ContentStateTypes>(),
  );

  useEffect(() => {
    if (!enabled) return;
    const missing = new Map<string, { targetLang: string; words: string[] }>();
    for (const item of content) {
      for (const sentence of item.content ?? []) {
        if (!hasVocab(sentence)) continue;
        const key = keyOf(sentence);
        if (requested.current.has(key)) continue;
        missing.set(key, {
          targetLang: sentence.targetLang,
          words: wordsOf(sentence.vocab!),
        });
      }
    }
    if (missing.size === 0) return;

    const keys = [...missing.keys()];
    keys.forEach((key) => requested.current.add(key));
    apiRequestWrapper<{ levels: (number | null)[][]; romaji: string[][] }>({
      url: '/api/jlptLevels',
      body: { sentences: [...missing.values()] },
    })
      .then((response) =>
        setLevels((current) => {
          const next = new Map(current);
          keys.forEach((key, index) =>
            next.set(
              key,
              response.levels[index].map((jlptLevel, word) => ({
                jlptLevel,
                romaji: response.romaji[index][word],
              })),
            ),
          );
          return next;
        }),
      )
      .catch((error) => {
        // Definitions stay visible; the next content change tries again.
        keys.forEach((key) => requested.current.delete(key));
        console.error('## jlptLevels', error);
      });
  }, [content, enabled]);

  return useMemo(() => {
    if (!enabled || levels.size === 0) return content;
    return content.map((item) => {
      if (!Array.isArray(item.content)) return item;
      const sentences = item.content.map((sentence) => {
        if (!hasVocab(sentence)) return sentence;
        const known = levelled.current.get(sentence);
        if (known) return known;
        const sentenceLevels = levels.get(keyOf(sentence));
        if (!sentenceLevels) return sentence;
        const next = {
          ...sentence,
          vocab: sentence.vocab!.map((word, index) => ({
            ...word,
            ...sentenceLevels[index],
          })),
        };
        levelled.current.set(sentence, next);
        return next;
      });
      const previous = levelledItems.current.get(item);
      if (previous?.content.every((row, index) => row === sentences[index])) {
        return previous;
      }
      const next = { ...item, content: sentences };
      levelledItems.current.set(item, next);
      return next;
    });
  }, [content, enabled, levels]);
}

/** Levels are runtime-only: removes them from vocab before it is saved to the DB. */
export function withoutJlptLevels<T extends { vocab?: Vocab[] }>(item: T): T {
  if (!Array.isArray(item.vocab)) return item;
  const vocab = item.vocab.map((word) => {
    const saved = { ...word };
    delete saved.jlptLevel;
    delete saved.romaji;
    return saved;
  });
  return { ...item, vocab };
}
