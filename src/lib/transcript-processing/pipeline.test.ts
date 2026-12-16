/** @jest-environment node */
import {
  active,
  assemble,
  isUnanalysed,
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

test('isUnanalysed: no translation and no words', () => {
  expect(isUnanalysed({ baseLang: '', vocab: [] })).toBe(true);
  expect(isUnanalysed({ baseLang: '  ', vocab: [] })).toBe(true);
  expect(isUnanalysed({ baseLang: 'OK', vocab: [] })).toBe(false);
  expect(
    isUnanalysed({ baseLang: '', vocab: [{ start: 0, end: 1, surfaceForm: '好', meaning: 'OK' }] }),
  ).toBe(false);
});
