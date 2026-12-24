import type { IpadicFeatures } from 'kuromoji';
import corrections from './jlpt-corrections.json';
import jlptVocab from './JLPT_vocab_ALL.json';
import { JLPT_GRAMMAR } from './jlpt-grammar';
import { toRomaji } from './romaji';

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

/** Endings that are written together with the word before them: 待っ+て. */
function continuesWord(token: IpadicFeatures, previous: IpadicFeatures) {
  const { pos, pos_detail_1: detail, surface_form: text } = token;
  return (
    previous.pos === '接頭詞' ||
    detail === '接尾' ||
    // 言っ+てる, 食べ+ちゃう; but 食べて いる.
    (detail === '非自立' && /^(て|で|ちゃ|じゃ|ちま|と[るっ])/.test(text)) ||
    /[っッ]$/.test(previous.surface_form) ||
    (pos === '助動詞' && ['動詞', '形容詞', '助動詞'].includes(previous.pos)) ||
    (detail === '接続助詞' && ['て', 'で', 'ば', 'ちゃ', 'じゃ'].includes(text))
  );
}

/** Everyday words that kuromoji reads differently when they stand alone. */
const READINGS = new Map([
  ['一人', 'ヒトリ'],
  ['１人', 'ヒトリ'],
  ['1人', 'ヒトリ'],
  ['金', 'カネ'],
  ['店', 'ミセ'],
  ['間', 'アイダ'],
  ['日本', 'ニホン'],
]);

/** Romaji of a word as pronounced in its sentence; '' when unknown. */
function wordRomaji(word: string, tokens: IpadicFeatures[]) {
  const known = READINGS.get(word);
  if (known) return toRomaji(known);
  // A word that starts or ends inside a token can only be read from its kana.
  if (tokens.map((token) => token.surface_form).join('') !== word) {
    return toRomaji(word);
  }
  const parts: string[] = [];
  tokens.forEach((token, index) => {
    if (token.pos === '記号' || !/[\p{L}\p{N}]/u.test(token.surface_form)) return;
    // 言う is pronounced ユウ but written "iu".
    const kana =
      (token.reading?.includes('イウ') ? token.reading : token.pronunciation) ??
      token.surface_form;
    if (parts.length && index && continuesWord(token, tokens[index - 1])) {
      parts[parts.length - 1] += kana;
    } else {
      parts.push(kana);
    }
  });
  const romaji = parts.map(toRomaji);
  return romaji.every(Boolean) ? romaji.join(' ') : '';
}

export type JapaneseWord = {
  /** 5–1, JLPT_GRAMMAR, or null when unlisted. */
  level: number | null;
  romaji: string;
};

/**
 * JLPT level and romaji of each vocab word of a sentence. Tokens are matched to
 * words by their position in the sentence.
 */
export function readJapaneseWords(
  sentence: string,
  words: string[],
  tokenize: (text: string) => IpadicFeatures[],
): JapaneseWord[] {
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
    if (start === -1) return { level: null, romaji: '' };
    const wordEnd = start + word.length;
    searchFrom = wordEnd;
    const wordTokens = tokens
      .filter((item) => item.start < wordEnd && item.end > start)
      .map((item) => item.token);
    return {
      level: wordLevel(word, wordTokens),
      romaji: wordRomaji(word, wordTokens),
    };
  });
}
