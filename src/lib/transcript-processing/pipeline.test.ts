/** @jest-environment node */
import {
  active,
  assemble,
  isOverlong,
  isUntranslated,
  isUntried,
  type Cue,
  parseCues,
  publish,
  windows,
  requestFor,
} from './pipeline';
import { readFileSync } from 'node:fs';
const raw =
  '1\n00:00:13,213 --> 00:00:13,847\n對 對\n\n2\n00:00:13,947 --> 00:00:14,481\n嗯';
const cues = parseCues(raw, (s) => s.replace(/對/g, '对'));
const word = (start: number, surfaceForm = '对') => ({
  start,
  end: start + 1,
  surfaceForm,
  meaning: 'yes',
  transliteration: 'duì',
});
const analysis = [
  {
    start: 0,
    end: 3,
    targetLang: '对对嗯',
    baseLang: 'yes',
    vocab: [word(0), word(1), word(2, '嗯')],
  },
];
test('same-second boundaries, conversion, whitespace, silence and legacy-safe export', () => {
  const rows = assemble({ cues });
  expect(cues[0].rawOffsets).toEqual([0, 1, 1, 2]);
  expect(active(rows, 13.213)).toBe(rows[0]);
  expect(active(rows, 13.847)).toBeUndefined();
  expect(active(rows, 13.9)).toBeUndefined();
  expect(active(rows, 13.947)).toBe(rows[1]);
  expect(rows[0].id).not.toBe(rows[1].id);
  expect(publish(rows)[0]).not.toHaveProperty('start');
  expect(assemble({ cues, rows })[0].id).toBe(rows[0].id);
});
test('skips a cue with no text, which leaves extra blank lines', () => {
  const parsed = parseCues(
    '1\n00:00:07,900 --> 00:00:08,900\n\n\n2\n00:00:10,560 --> 00:00:12,080\n嗯',
  );
  expect(parsed.map(({ id, text }) => [id, text])).toEqual([['2', '嗯']]);
});
test('merged spans, mixed provenance, silence, missing tokens and roundtrip', () => {
  const tokens = [
    { start: 0, end: 2, a: 13220, b: 13800, uncertain: false },
    { start: 2, end: 3, a: 14000, b: 14000, uncertain: true },
  ];
  const rows = assemble({ cues, tokens }, analysis);
  expect(JSON.parse(JSON.stringify(publish(rows)))[0].vocab).toMatchObject([
    { time: 13.22, startEstimated: false, endEstimated: true },
    { endTime: 13.8, startEstimated: true, endEstimated: false },
    { time: 13.947, endTime: 14.481, startEstimated: true, endEstimated: true },
  ]);
  expect(requestFor({ cues, tokens }).cues[1].pauseBeforeMs).toBe(100);
  expect(
    assemble({ cues }, analysis)[0].vocab.every(
      (w) => w.startEstimated && w.endEstimated,
    ),
  ).toBe(true);
});
test('split inside cue and reject omissions or duplicate spans', () => {
  const rows = assemble(
    { cues },
    analysis[0].vocab.map((w) => ({
      start: w.start,
      end: w.end,
      targetLang: w.surfaceForm,
      baseLang: 'yes',
      vocab: [w],
    })),
  );
  expect(rows[0].endTime).toBe(rows[1].time);
  expect(() => assemble({ cues }, [])).toThrow();
  expect(() => assemble({ cues }, [...analysis, ...analysis])).toThrow();
  expect(() =>
    assemble({ cues }, [{ ...analysis[0], vocab: [word(0), word(0)] }]),
  ).toThrow();
  expect(windows([cues[0], { ...cues[1], a: 18000, b: 19000 }])).toHaveLength(
    2,
  );
});
if (process.env.CHINESE_FIXTURE)
  test('local SRT regression', () => {
    const input = parseCues(readFileSync(process.env.CHINESE_FIXTURE!, 'utf8'));
    expect(input.length).toBe(617);
    const rows = windows(input).flatMap((b) => assemble(b));
    expect(rows.map((r) => r.targetLang)).toEqual(input.map((c) => c.text));
    expect(active(rows, 13.9)).toBeUndefined();
  });

test('untried rows are untranslated rows whose analysis never ran', () => {
  expect(isUntranslated({ baseLang: '  ' })).toBe(true);
  expect(isUntranslated({ baseLang: 'OK' })).toBe(false);
  expect(isUntried({ baseLang: '', review: 'Source cue' })).toBe(true);
  expect(isUntried({ baseLang: '' })).toBe(true);
  expect(isUntried({ baseLang: '', review: 'Error: failed' })).toBe(false);
  expect(isUntried({ baseLang: 'OK', review: 'Source cue' })).toBe(false);
});
test('overlong rows join many subtitles', () => {
  const cues = Array.from({ length: 6 }, (_, i) => ({
    start: i * 10,
    text: '好'.repeat(10),
  })) as Cue[];
  expect(isOverlong({ start: 0, end: 60 }, { cues })).toBe(true);
  expect(isOverlong({ start: 0, end: 40 }, { cues })).toBe(false);
  expect(isOverlong({ start: 0, end: 60 }, { cues }, 'french')).toBe(false);
});

describe('French (spaced) transcripts', () => {
  const frenchCues = parseCues(
    '1\n00:00:01,000 --> 00:00:02,000\nBonjour à\ntous.\n\n2\n00:00:02,500 --> 00:00:03,500\nJe suis là.',
    undefined,
    'french',
  );
  const w = (start: number, surfaceForm: string) => ({
    start,
    end: start + surfaceForm.length,
    surfaceForm,
    meaning: 'x',
  });
  const row = (start: number, targetLang: string, words: [number, string][]) => ({
    start,
    end: start + targetLang.length,
    targetLang,
    baseLang: 'x',
    vocab: words.map(([s, f]) => w(s, f)),
  });
  test('keeps single spaces and joins cues with one', () => {
    expect(frenchCues.map((c) => [c.start, c.text])).toEqual([
      [0, 'Bonjour à tous. '],
      [16, 'Je suis là. '],
    ]);
  });
  test('source rows are trimmed and keep cue timing', () => {
    const rows = assemble({ cues: frenchCues });
    expect(rows.map((r) => [r.targetLang, r.time, r.endTime])).toEqual([
      ['Bonjour à tous.', 1, 2],
      ['Je suis là.', 2.5, 3.5],
    ]);
  });
  test('analysis rows may be separated by spaces, words by spaces', () => {
    const rows = assemble({ cues: frenchCues }, [
      row(0, 'Bonjour à tous.', [
        [0, 'Bonjour'],
        [8, 'à tous'],
      ]),
      row(16, 'Je suis là.', [
        [16, 'Je'],
        [19, 'suis'],
        [24, 'là'],
      ]),
    ]);
    expect(rows[1].vocab.map((v) => v.surfaceForm)).toEqual(['Je', 'suis', 'là']);
    expect(rows[1].endTime).toBe(3.5);
    const merged = assemble({ cues: frenchCues }, [
      row(0, 'Bonjour à tous. Je suis là.', [
        [0, 'Bonjour'],
        [8, 'à tous'],
        [16, 'Je'],
        [19, 'suis'],
        [24, 'là'],
      ]),
    ]);
    expect([merged[0].time, merged[0].endTime]).toEqual([1, 3.5]);
  });
  test('rejects gaps that are not whitespace', () => {
    expect(() =>
      assemble({ cues: frenchCues }, [
        row(0, 'Bonjour à tous.', [[0, 'Bonjour'], [8, 'à tous']]),
        row(19, 'suis là.', [[19, 'suis'], [24, 'là']]),
      ]),
    ).toThrow('Invalid source spans');
    expect(() =>
      assemble({ cues: frenchCues }, [
        row(0, 'Bonjour à tous.', [[0, 'Bonjour']]),
      ]),
    ).toThrow('Incomplete vocabulary');
  });
  test('requests and windows carry the language', () => {
    expect(requestFor({ cues: frenchCues }, '', '', 'french').language).toBe(
      'french',
    );
    expect(windows(frenchCues, 'french')).toHaveLength(1);
  });
});
