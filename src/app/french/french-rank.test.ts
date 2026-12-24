import {
  frenchParts,
  getFrenchRank,
  loadFrenchRanks,
  type FrenchRanks,
} from './french-rank';

let ranks: FrenchRanks;
beforeAll(async () => {
  ranks = await loadFrenchRanks();
});
const rank = (text: string) => getFrenchRank(text, ranks);

it.each([
  ['mangeait', 215],
  ['suis', 1],
  ["l'homme", 108],
  ["j'ai", 3],
])('ranks %s by its most common dictionary form', (word, expected) => {
  expect(rank(word)).toBe(expected);
});

it('ignores capitals, apostrophe style, ligatures and surrounding punctuation', () => {
  expect(rank('J’AI')).toBe(rank("j'ai"));
  expect(rank('« Mangeait ! »')).toBe(215);
  expect(rank('cœur')).toBe(rank('coeur'));
  expect(rank('cœur')).not.toBeNull();
});

it.each([
  ["aujourd'hui", ["aujourd'hui"]],
  ["quelqu'un", ["quelqu'un"]],
  ['peut-être', ['peut-être']],
  ['Parce que', ['parce que']],
  ["l'", ['le']],
  ["n'", ['ne']],
  ["d'aujourd'hui", ['de', "aujourd'hui"]],
  ["qu'il", ['que', 'il']],
  ["jusqu'à", ["jusqu'à"]],
  ["jusqu'en", ['jusque', 'en']],
  ['a-t-il', ['a', 'il']],
])('looks up %s as %j', (word, parts) => {
  expect(frenchParts(word, ranks)).toEqual(parts);
});

it('always shows phrases, unless they have their own entry', () => {
  expect(rank('il y a')).toBeNull();
  expect(rank('en fait')).toBeNull();
  expect(rank('en train de')).toBeNull();
  expect(rank('parce que')).toBe(188);
});

it('uses the rarest part of a split word', () => {
  const list = new Map([['le', 7], ['homme', 108], ['donne', 40], ['moi', 12]]);
  expect(getFrenchRank("l'homme", list)).toBe(108);
  expect(getFrenchRank('donne-moi', list)).toBe(40);
});

it('has no rank for unknown or rare words, numbers and symbols', () => {
  ['Lausanne', "l'Lausanne", 'p*tain', '20', '?!', '', 'constructor'].forEach(
    (word) => expect(rank(word)).toBeNull(),
  );
  // Each part is common, but the word itself is listed as rare.
  expect(rank('arc-en-ciel')).toBeNull();
  expect(rank("l'arc-en-ciel")).toBeNull();
});
