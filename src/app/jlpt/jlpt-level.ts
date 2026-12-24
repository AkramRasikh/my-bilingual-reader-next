import type { IpadicFeatures } from 'kuromoji';
import corrections from './jlpt-corrections.json';
import jlptVocab from './JLPT_vocab_ALL.json';
import { JLPT_GRAMMAR } from './jlpt-grammar';

type Entry = { reading: string; level: number };

// Maps, so that words such as "constructor" don't match object properties.
const entriesByWord = new Map<string, Entry[]>(Object.entries(jlptVocab));
const correctedLevels = new Map<string, number>(Object.entries(corrections));

const SUPPORTING_VERBS = ['する', 'いる', 'なる'];

const toHiragana = (text: string) =>
  text.replace(/[ァ-ヶ]/g, (char) =>
    String.fromCharCode(char.charCodeAt(0) - 0x60),
  );

/** Easiest level of a word (the highest N), narrowed by reading when it matches. */
function listedLevel(word: string, reading = ''): number | null {
  const corrected = correctedLevels.get(word);
  if (corrected !== undefined) return corrected;
  const entries = entriesByWord.get(word);
  if (!entries) return null;
  // 勉強 is listed as both べんきょう and べんきょうする.
  const sameReading = entries.filter(
    (entry) =>
      toHiragana(entry.reading).replace(/(.)する$/, '$1') ===
      toHiragana(reading),
  );
  return Math.max(
    ...(sameReading.length ? sameReading : entries).map(({ level }) => level),
  );
}

function isGrammar(token: IpadicFeatures) {
  const { pos, pos_detail_1: detail, surface_form: text } = token;
  return (
    ['助詞', '助動詞', '記号'].includes(pos) ||
    !/[\p{L}\p{N}]/u.test(text) ||
    // Helper verbs: 食べ(てる), 食べ(られる), 行っ(ちゃう).
    (pos === '動詞' && ['非自立', '接尾'].includes(detail)) ||
    // The の/ん of のです and んだ.
    (pos === '名詞' && detail === '非自立' && ['の', 'ん'].includes(text))
  );
}

/** Prefixes, suffixes and する/いる/なる: only count when nothing else is there. */
function isSupporting(token: IpadicFeatures) {
  return (
    token.pos === '接頭詞' ||
    (token.pos === '名詞' && token.pos_detail_1 === '接尾') ||
    SUPPORTING_VERBS.includes(token.basic_form)
  );
}

function wordLevel(word: string, tokens: IpadicFeatures[]): number | null {
  const words = tokens.filter((token) => !isGrammar(token));
  if (words.length === 0) return JLPT_GRAMMAR;

  const exact = listedLevel(
    word,
    tokens.map((token) => token.reading ?? '').join(''),
  );
  if (exact !== null) return exact;

  const independent = words.filter((token) => !isSupporting(token));
  let hardest: number | null = null;
  for (const token of independent.length ? independent : words) {
    const level = listedLevel(
      // Words unknown to kuromoji have "*" as their basic form.
      token.basic_form === '*' ? token.surface_form : token.basic_form,
      token.basic_form === token.surface_form ? token.reading : undefined,
    );
    if (level === null) return null;
    hardest = Math.min(hardest ?? level, level);
  }
  return hardest;
}

/**
 * JLPT level of each vocab word of a sentence: 5–1, JLPT_GRAMMAR, or null when
 * unlisted. Tokens are matched to words by their position in the sentence.
 */
export function getJlptLevels(
  sentence: string,
  words: string[],
  tokenize: (text: string) => IpadicFeatures[],
): (number | null)[] {
  let end = 0;
  const tokens = tokenize(sentence).map((token) => {
    const start = end;
    end += token.surface_form.length;
    return { token, start, end };
  });

  let searchFrom = 0;
  return words.map((rawWord) => {
    const word = rawWord.trim();
    const start = word ? sentence.indexOf(word, searchFrom) : -1;
    if (start === -1) return null;
    const wordEnd = start + word.length;
    searchFrom = wordEnd;
    return wordLevel(
      word,
      tokens
        .filter((item) => item.start < wordEnd && item.end > start)
        .map((item) => item.token),
    );
  });
}
