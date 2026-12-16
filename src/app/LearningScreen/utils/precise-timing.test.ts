import {
  findActiveLineId,
  findActiveWordIndex,
  findAnchorLineId,
  hasPreciseTiming,
  splitTextByWords,
} from './precise-timing';

const content = [
  { id: 'a', time: 12.979, endTime: 13.713 },
  { id: 'b', time: 14.1, endTime: 15.2 },
  { id: 'c', time: 15.2, endTime: 16 },
];

describe('precise timing', () => {
  it('detects transcripts with explicit ends', () => {
    expect(hasPreciseTiming(content)).toBe(true);
    expect(hasPreciseTiming([{ id: 'x', time: 1 }])).toBe(false);
  });

  it('selects the line by its exact interval', () => {
    expect(findActiveLineId(content, 12.97)).toBe('');
    expect(findActiveLineId(content, 12.979)).toBe('a');
    expect(findActiveLineId(content, 13.712)).toBe('a');
    expect(findActiveLineId(content, 15.199)).toBe('b');
    expect(findActiveLineId(content, 15.2)).toBe('c');
    expect(findActiveLineId(content, 16)).toBe('');
  });

  it('reports silence gaps as no line, but anchors navigation', () => {
    expect(findActiveLineId(content, 13.9)).toBe('');
    expect(findAnchorLineId(content, 13.9)).toBe('a');
    expect(findAnchorLineId(content, 1)).toBe('a');
  });

  it('falls back to the next start when a line has no end', () => {
    const legacy = [
      { id: 'a', time: 1 },
      { id: 'b', time: 3 },
    ];
    expect(findActiveLineId(legacy, 2.9)).toBe('a');
    expect(findActiveLineId(legacy, 99)).toBe('b');
  });

  it('finds the active word by absolute time', () => {
    const words = [
      { time: 12.979, endTime: 13.279 },
      {},
      { time: 13.388, endTime: 13.496 },
    ];
    expect(findActiveWordIndex(words, 13)).toBe(0);
    expect(findActiveWordIndex(words, 13.3)).toBe(-1);
    expect(findActiveWordIndex(words, 13.4)).toBe(2);
  });

  it('splits text into word runs in order', () => {
    expect(
      splitTextByWords('大家好我是阿达!', [
        { surfaceForm: '大家好' },
        { surfaceForm: '是' },
        { surfaceForm: '阿达' },
      ]),
    ).toEqual([
      { text: '大家好', wordIndex: 0 },
      { text: '我', wordIndex: null },
      { text: '是', wordIndex: 1 },
      { text: '阿达', wordIndex: 2 },
      { text: '!', wordIndex: null },
    ]);
  });
});
