import { pinyinByWord } from '../hsk/word-pinyin';
import { chinese, french, japanese } from '../languages';

export type WordWithReading = {
  surfaceForm?: string;
  /** Saved with the breakdown. */
  transliteration?: string;
  /** Japanese only: generated when there is no transliteration. */
  romaji?: string;
};

/** Languages whose captions put each definition, and any reading, right at its word. */
export const hasWordLabels = (language?: string) =>
  language === chinese || language === japanese || language === french;

/** Pinyin or romaji of each word of a sentence; empty for other languages. */
export function readingsByWord(
  words: WordWithReading[],
  language?: string,
): string[] {
  if (language === chinese) return pinyinByWord(words, []);
  if (language !== japanese) return [];
  return words.map(
    ({ transliteration, romaji }) => transliteration?.trim() || romaji || '',
  );
}
