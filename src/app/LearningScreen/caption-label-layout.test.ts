import {
  LABEL_SPACING,
  MAX_LEVELS,
  layoutRow,
  shortDefinition,
  splitRows,
  type LayoutWord,
} from './caption-label-layout';

const measure = {
  english: (text: string) => text.length * 6,
  pinyin: (text: string) => text.length * 5,
  cutWidths: (text: string) => [...text].map((_, i) => (i + 1) * 6 + 8),
};
const word = (chars: number, full?: string, pinyin = ''): LayoutWord => ({
  width: chars * 16,
  label: full ? { full, short: shortDefinition(full), pinyin } : undefined,
});

/** Checks the rules on the finished geometry, independently of the solver. */
function check(words: LayoutWord[], limit: number) {
  const row = layoutRow(words, measure, limit, 16);
  let x = 0;
  const placed = words.flatMap((item, index) => {
    x += row.gaps[index];
    const left = x;
    x += item.width;
    const label = row.labels[index];
    if (!label) return [];
    const english = label.changes.includes('cut')
      ? measure.cutWidths(label.english)[label.english.length - 2]
      : measure.english(label.english);
    const width = Math.max(
      english,
      label.pinyin ? measure.pinyin(label.pinyin) : 0,
    );
    return [{ ...label, left, right: left + width }];
  });
  for (const a of placed) {
    expect(a.level).toBeLessThanOrEqual(MAX_LEVELS[a.side]);
    expect(a.right).toBeLessThanOrEqual(limit);
    for (const b of placed) {
      // b's text shares a's level, or b's stem passes through it.
      if (b.left <= a.left || b.side !== a.side || b.level < a.level) continue;
      expect(a.right).toBeLessThanOrEqual(b.left - LABEL_SPACING + 0.001);
    }
  }
  row.gaps.forEach((gap) => expect(gap).toBeLessThanOrEqual(16));
  expect(row.gaps[0]).toBe(0);
  return row;
}

it.each([
  ['feel / think', 'feel'],
  ['mug; cup', 'mug'],
  ['24/7', '24/7'],
  ['let', 'let'],
])('shortens %p to %p', (full, short) => {
  expect(shortDefinition(full)).toBe(short);
});

it('alternates sides when neighbours would collide', () => {
  const row = check([word(2, 'already'), word(2, 'started')], 600);
  expect(row.labels.map((l) => l?.level)).toEqual([1, 1]);
  expect(new Set(row.labels.map((l) => l?.side)).size).toBe(2);
  expect(row.gaps).toEqual([0, 0]);
});

it('uses more levels before it shortens anything', () => {
  const row = check(
    [1, 1, 1, 1, 1].map(() => word(1, 'long / definition', 'cháng')),
    600,
  );
  expect(row.levels).toEqual({ above: 3, below: 2 });
  expect(row.labels.every((l) => l?.changes.length === 0)).toBe(true);
});

it('shortens at the separator, then drops pinyin, near the edge', () => {
  expect(check([word(1, 'feel / think', 'jué de')], 50).labels[0]).toMatchObject({
    english: 'feel',
    pinyin: 'jué de',
  });
  expect(check([word(1, 'feel / think', 'jué de')], 28).labels[0]).toMatchObject({
    english: 'feel',
    pinyin: '',
  });
});

it('opens the smallest gap that saves a label from being cut', () => {
  // The five long labels take all five levels. The best room left for the
  // first word is 59px (up to the fifth word), and it needs 66px.
  const tight = [
    word(1, 'abcdefghijk'),
    ...Array.from({ length: 5 }, () => word(1, 'thirteen char')),
  ];
  const gapped = check(tight, 600);
  expect(gapped.labels.every((l) => l?.changes.length === 0)).toBe(true);
  const opened = gapped.gaps.filter((gap) => gap > 0);
  expect(opened).toHaveLength(1);
  expect(opened[0]).toBeLessThan(8);
});

it('keeps every rule on dense random rows', () => {
  let seed = 7;
  const random = (n: number) => {
    seed = (seed * 16807) % 2147483647;
    return seed % n;
  };
  for (let run = 0; run < 25; run += 1) {
    const words = Array.from({ length: 6 + random(10) }, () =>
      word(
        1 + random(3),
        random(5) ? 'abcdefghij / klmnopqrs'.slice(0, 2 + random(20)).trim() : undefined,
        'pin yin pin'.slice(0, random(12)),
      ),
    );
    check(words, words.reduce((sum, w) => sum + w.width, 0) + random(200));
  }
});

it('wraps between words only', () => {
  expect(splitRows([32, 32, 32], 70)).toEqual([[0, 1], [2]]);
});
