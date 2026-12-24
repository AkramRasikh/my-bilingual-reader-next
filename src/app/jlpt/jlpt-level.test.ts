/** @jest-environment node */
import { readJapaneseWords, type JapaneseWord } from './jlpt-level';
import { getTokenizer } from './tokenizer';

let read: (sentence: string, words: string[]) => JapaneseWord[];
const levels = (sentence: string, words: string[]) =>
  read(sentence, words).map(({ level }) => level);
const romaji = (sentence: string, words: string[]) =>
  read(sentence, words).map((word) => word.romaji);
beforeAll(async () => {
  const tokenizer = await getTokenizer();
  read = (sentence, words) =>
    readJapaneseWords(sentence, words, (text) => tokenizer.tokenize(text));
});

it.each([
  ['食べました', 5],
  ['面白くなかった', 5],
  ['行きたくない', 5],
  ['勉強しています', 5],
  ['来た', 5],
  ['美味しい', 5],
])('finds the level of %s', (word, level) => {
  expect(levels(word, [word])).toEqual([level]);
});

it('treats particles and auxiliaries as grammar, even listed ones', () => {
  expect(levels('東京と京都でした。', ['と', 'でした', '。'])).toEqual([0, 0, 0]);
});

it('uses the hardest of several main words', () => {
  // 産む is N1, 子供 is N5.
  expect(levels('子供を産む', ['子供を産む'])).toEqual([1]);
});

it('gives null to unlisted words and words missing from the sentence', () => {
  expect(levels('久保井が食べた', ['久保井', '飲んだ', '食べた'])).toEqual([
    null, null, 5,
  ]);
});

it('reads words as they are pronounced in the sentence', () => {
  expect(
    romaji('待って良いことは東京の学校へ行った？', [
      '待って', '良いこと', 'は', '東京', 'の', '学校', 'へ', '行った', '？',
    ]),
  ).toEqual(['matte', 'yoi koto', 'wa', 'tōkyō', 'no', 'gakkō', 'e', 'itta', '']);
});
