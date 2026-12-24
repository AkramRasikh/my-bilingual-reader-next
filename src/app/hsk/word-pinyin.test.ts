import { pinyinByWord } from './word-pinyin';

const words = [
  { surfaceForm: '可是', hskLevel: 3 },
  { surfaceForm: '笑话', hskLevel: 4 },
  { surfaceForm: 'OK', hskLevel: null },
  { surfaceForm: 'T恤', hskLevel: null },
];

it('gives each word its own pinyin', () => {
  expect(pinyinByWord(words, [])).toEqual([
    'kě\u2009shì',
    'xiào\u2009huà',
    '',
    'xù',
  ]);
});

it('leaves out hidden levels', () => {
  expect(pinyinByWord(words, [3])).toEqual(['', 'xiào\u2009huà', '', 'xù']);
});
