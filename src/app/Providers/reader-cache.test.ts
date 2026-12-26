import { renderHook } from '@testing-library/react';
import { writeReaderCache } from './reader-cache';
import useDataSaveToLocalStorage from './useDataSaveToLocalStorage';

const text = (length: number) => 'x'.repeat(length);
let quota: number;
beforeEach(() => {
  localStorage.clear();
  quota = Infinity;
  const real = Storage.prototype.setItem;
  jest
    .spyOn(Storage.prototype, 'setItem')
    .mockImplementation(function (this: Storage, key, value) {
      const used = Object.keys(localStorage)
        .filter((k) => k !== key)
        .reduce((sum, k) => sum + localStorage.getItem(k)!.length, 0);
      if (used + value.length > quota)
        throw new DOMException('full', 'QuotaExceededError');
      real.call(this, key, value);
    });
});
afterEach(() => jest.restoreAllMocks());

test('drops only the largest other content when full', () => {
  localStorage.setItem('chinese-contentState', text(50));
  localStorage.setItem('japanese-contentState', text(20));
  localStorage.setItem('chinese-wordsState', text(5));
  localStorage.setItem('caption-size', '2');
  quota = 100;
  expect(writeReaderCache('french-contentState', text(40))).toBe(true);
  expect(Object.keys(localStorage).sort()).toEqual([
    'caption-size',
    'chinese-wordsState',
    'french-contentState',
    'japanese-contentState',
  ]);
});

test('saving content that can never fit neither crashes nor leaves an old copy', () => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(console, 'log').mockImplementation(() => {});
  localStorage.setItem('french-contentState', '[]');
  quota = 100;
  const props = {
    languageSelectedState: 'french',
    wordsState: [],
    sentencesState: [],
    contentState: [{ title: text(200) }],
    hasFetchedDataState: true,
  } as unknown as Parameters<typeof useDataSaveToLocalStorage>[0];
  expect(() =>
    renderHook(() => useDataSaveToLocalStorage(props)),
  ).not.toThrow();
  expect(localStorage.getItem('french-contentState')).toBeNull();
  expect(localStorage.getItem('french-wordsState')).toBe('[]');
});
