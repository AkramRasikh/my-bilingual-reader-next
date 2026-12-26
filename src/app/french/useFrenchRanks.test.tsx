import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { apiRequestWrapper } from '@/lib/api-request-wrapper';
import { FetchDataProvider, useFetchData } from '../Providers/FetchDataProvider';
import type { ContentStateTypes } from '../reducers/content-reducer';
import type { Snippet } from '../types/content-types';
import { useFrenchRanks, withoutFrenchRanks } from './useFrenchRanks';
import { readReaderCache, writeReaderCache } from '../Providers/reader-cache';

jest.mock('@/lib/api-request-wrapper', () => ({ apiRequestWrapper: jest.fn() }));
jest.mock('next/navigation', () => ({ useRouter: () => ({}) }));
const request = apiRequestWrapper as jest.Mock;

const content = [
  {
    id: 'c1',
    contentIndex: 0,
    title: 'title',
    snippets: [],
    content: [
      {
        id: 's1',
        targetLang: "L'homme à Lausanne",
        baseLang: 'The man in Lausanne',
        vocab: [
          { surfaceForm: "L'homme", meaning: 'the man' },
          { surfaceForm: 'Lausanne', meaning: 'Lausanne' },
        ],
      },
      { id: 's2', targetLang: 'Oui', baseLang: 'Yes' },
    ],
  },
] as unknown as ContentStateTypes[];

const ranksOf = (items: ContentStateTypes[]) =>
  items[0]?.content[0].vocab?.map((word) => word.commonRank);

it('adds ranks to a copy and keeps identities', async () => {
  const before = JSON.stringify(content);
  const { result, rerender } = renderHook(
    ({ items }) => useFrenchRanks(items, true),
    { initialProps: { items: content } },
  );
  await waitFor(() => expect(ranksOf(result.current)).toEqual([108, null]));
  expect(JSON.stringify(content)).toBe(before);

  const first = result.current[0];
  expect(first.content[1]).toBe(content[0].content[1]);
  rerender({ items: [...content] });
  expect(result.current[0]).toBe(first);
  // A changed item only replaces its changed sentences.
  rerender({ items: [{ ...content[0], title: 'new' }] });
  expect(result.current[0].title).toBe('new');
  expect(result.current[0].content[0]).toBe(first.content[0]);
});

it('does nothing for other languages', () => {
  const { result } = renderHook(() => useFrenchRanks(content, false));
  expect(result.current).toBe(content);
});

it('removes ranks before saving', () => {
  expect(
    withoutFrenchRanks({
      vocab: [{ surfaceForm: 'oui', meaning: 'yes', commonRank: 20 }],
    }),
  ).toEqual({ vocab: [{ surfaceForm: 'oui', meaning: 'yes' }] });
});

it('never puts ranks in the browser cache or a save request', async () => {
  localStorage.clear();
  localStorage.setItem('selectedLanguage', 'french');
  await writeReaderCache('french-contentState', content);
  await writeReaderCache('french-wordsState', []);
  await writeReaderCache('french-sentencesState', []);
  jest.spyOn(console, 'log').mockImplementation(() => {});
  request.mockImplementation(async ({ url, body }) =>
    url === '/api/saveSnippet' ? body.snippetData : undefined,
  );

  let data!: ReturnType<typeof useFetchData>;
  const Reader = () => {
    data = useFetchData();
    return <p>{String(ranksOf(data.contentState))}</p>;
  };
  render(
    <FetchDataProvider>
      <Reader />
    </FetchDataProvider>,
  );
  await screen.findByText('108,');

  const { vocab } = data.contentState[0].content[0];
  await act(() =>
    data.handleSaveSnippetFetchProvider({
      snippetData: { id: 'n1', time: 1, targetLang: 'x', baseLang: 'x', vocab } as Snippet,
      contentId: 'c1',
      contentIndex: 0,
    }),
  );

  const save = request.mock.calls.find(([{ url }]) => url === '/api/saveSnippet');
  expect(save[0].body.snippetData.vocab).toHaveLength(2);
  expect(JSON.stringify(request.mock.calls)).not.toContain('commonRank');
  const copy = JSON.stringify(await readReaderCache('french-contentState'));
  expect(copy).toContain('n1');
  expect(copy).not.toContain('commonRank');
});
