import type { ContentTypes } from '../types/content-types';
import hskLevels from './hsk-levels.json';

// A Map, so that words such as "constructor" don't match object properties.
const levelByWord = new Map<string, number>(Object.entries(hskLevels));
const longestWord = Math.max(...[...levelByWord.keys()].map((w) => w.length));

/** HSK level of a word (7 means 7–9), or null when any part is unlisted. */
export function getHskLevel(surfaceForm: string): number | null {
  const word = surfaceForm.trim();
  const exact = levelByWord.get(word);
  if (exact !== undefined) return exact;

  let hardest: number | null = null;
  let start = 0;
  while (start < word.length) {
    let end = Math.min(word.length, start + longestWord);
    while (end > start && !levelByWord.has(word.slice(start, end))) end -= 1;
    if (end === start) return null;
    hardest = Math.max(hardest ?? 0, levelByWord.get(word.slice(start, end))!);
    start = end;
  }
  return hardest;
}

/** Sets hskLevel on every vocab item; unchanged sentences keep their identity. */
export function addHskLevelsToSentences<
  T extends { vocab?: { surfaceForm: string; hskLevel?: number | null }[] },
>(sentences: T[]): T[] {
  let changed = false;
  const next = sentences.map((sentence) => {
    if (!Array.isArray(sentence.vocab)) return sentence;
    let vocabChanged = false;
    const vocab = sentence.vocab.map((item) => {
      const hskLevel = getHskLevel(item.surfaceForm ?? '');
      if (item.hskLevel === hskLevel) return item;
      vocabChanged = true;
      return { ...item, hskLevel };
    });
    if (!vocabChanged) return sentence;
    changed = true;
    return { ...sentence, vocab };
  });
  return changed ? next : sentences;
}

/** The same for whole content items. */
export function addHskLevels<T extends Pick<ContentTypes, 'content'>>(
  items: T[],
): T[] {
  let changed = false;
  const next = items.map((item) => {
    if (!Array.isArray(item.content)) return item;
    const content = addHskLevelsToSentences(item.content);
    if (content === item.content) return item;
    changed = true;
    return { ...item, content };
  });
  return changed ? next : items;
}

/** Levels are runtime-only: removes them from vocab before it is saved to the DB. */
export function withoutHskLevels<
  T extends { vocab?: { hskLevel?: number | null }[] },
>(item: T): T {
  if (!Array.isArray(item.vocab)) return item;
  const vocab = item.vocab.map((word) => {
    const saved = { ...word };
    delete saved.hskLevel;
    return saved;
  });
  return { ...item, vocab };
}
