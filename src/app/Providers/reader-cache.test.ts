import { renderHook, waitFor } from '@testing-library/react';
import {
  clearReaderCache,
  readReaderCache,
  serial,
  writeReaderCache,
} from './reader-cache';
import useSaveReaderCache from './useSaveReaderCache';
import useFetchInitData from './useFetchInitData';
import { apiRequestWrapper } from '@/lib/api-request-wrapper';

jest.mock('@/lib/api-request-wrapper', () => ({ apiRequestWrapper: jest.fn() }));
const request = apiRequestWrapper as jest.Mock;

// First: this happens once, when the database is first opened.
test('old copies are removed from localStorage, settings are kept', async () => {
  localStorage.setItem('french-contentState', '[1]');
  localStorage.setItem('chinese-wordsState', '[1]');
  localStorage.setItem('selectedLanguage', 'french');
  expect(await readReaderCache('french-contentState')).toBeNull();
  expect(Object.keys(localStorage)).toEqual(['selectedLanguage']);
});

describe('with a clean copy', () => {
  beforeEach(async () => {
    jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    request.mockReset();
    await clearReaderCache('french');
    await clearReaderCache('chinese');
  });
  afterEach(() => jest.restoreAllMocks());

  test('keeps far more than localStorage could, and clears one language', async () => {
    const big = [{ text: '好'.repeat(8_000_000) }];
    await writeReaderCache('chinese-contentState', big);
    await writeReaderCache('french-contentState', [{ id: 'a' }]);
    expect(await readReaderCache('chinese-contentState')).toEqual(big);
    await clearReaderCache('chinese');
    expect(await readReaderCache('chinese-contentState')).toBeNull();
    expect(await readReaderCache('french-contentState')).toEqual([{ id: 'a' }]);
  });

  test('a failed save drops the outdated copy instead of crashing', async () => {
    await writeReaderCache('french-contentState', [{ id: 'old' }]);
    jest.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    const props = {
      languageSelectedState: 'french',
      wordsState: [],
      sentencesState: [],
      contentState: [{ id: 'new' }],
      hasFetchedDataState: true,
    } as unknown as Parameters<typeof useSaveReaderCache>[0];
    renderHook(() => useSaveReaderCache(props));
    await waitFor(async () =>
      expect(await readReaderCache('french-contentState')).toBeNull(),
    );
  });

  const load = () => {
    const props = {
      hasFetchedDataState: false,
      languageSelectedState: 'french',
      setHasFetchedDataState: jest.fn(),
      setHasFetchInitErrorState: jest.fn(),
      dispatchWords: jest.fn(),
      dispatchContent: jest.fn(),
      dispatchSentences: jest.fn(),
      setToastMessageState: jest.fn(),
    };
    const hook = renderHook(() =>
      useFetchInitData(
        props as unknown as Parameters<typeof useFetchInitData>[0],
      ),
    );
    return { ...props, ...hook };
  };
  const database = {
    wordsData: [{ id: 'w' }],
    sentencesData: [],
    contentData: [{ id: 'from-db' }],
  };

  test('opens from a full copy without asking the database', async () => {
    await writeReaderCache('french-wordsState', []);
    await writeReaderCache('french-sentencesState', []);
    await writeReaderCache('french-contentState', [{ id: 'copy' }]);
    const { dispatchContent, setHasFetchedDataState } = load();
    await waitFor(() => expect(setHasFetchedDataState).toHaveBeenCalled());
    expect(dispatchContent.mock.calls[0][0].content).toEqual([{ id: 'copy' }]);
    expect(request).not.toHaveBeenCalled();
  });

  test('a copy without its words loads everything from the database', async () => {
    await writeReaderCache('french-contentState', [{ id: 'copy' }]);
    request.mockResolvedValue(database);
    const { dispatchContent, dispatchWords, setHasFetchedDataState } = load();
    await waitFor(() => expect(setHasFetchedDataState).toHaveBeenCalled());
    expect(dispatchContent.mock.calls[0][0].content).toEqual([
      { id: 'from-db' },
    ]);
    expect(dispatchWords.mock.calls[0][0].words).toEqual([{ id: 'w' }]);
  });

  test('ignores data that arrives after leaving', async () => {
    let answer!: (data: unknown) => void;
    request.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const { dispatchContent, unmount } = load();
    await waitFor(() => expect(request).toHaveBeenCalled());
    unmount();
    answer(database);
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(dispatchContent).not.toHaveBeenCalled();
  });
});

test('serial runs once more for calls made while running', async () => {
  let runs = 0;
  let overlap = 0;
  const go = serial(async () => {
    overlap++;
    expect(overlap).toBe(1);
    await Promise.resolve();
    runs++;
    overlap--;
  });
  await Promise.all([go(), go(), go()]);
  expect(runs).toBe(2);
});
