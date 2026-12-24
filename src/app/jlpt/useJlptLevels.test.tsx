import { renderHook, waitFor } from '@testing-library/react';
import { apiRequestWrapper } from '@/lib/api-request-wrapper';
import type { ContentStateTypes } from '../reducers/content-reducer';
import { useJlptLevels, withoutJlptLevels } from './useJlptLevels';

jest.mock('@/lib/api-request-wrapper', () => ({ apiRequestWrapper: jest.fn() }));
const request = apiRequestWrapper as jest.Mock;

const content = [
  {
    id: 'c1',
    content: [
      { id: 's1', targetLang: '本を', vocab: [{ surfaceForm: '本', meaning: 'book' }, { surfaceForm: 'を', meaning: 'object' }] },
      { id: 's2', targetLang: 'はい' },
    ],
  },
] as unknown as ContentStateTypes[];

beforeEach(() => request.mockReset().mockResolvedValue({ levels: [[5, 0]], romaji: [['hon', 'o']] }));

it('adds levels to a copy, asks once, and keeps identities', async () => {
  const before = JSON.stringify(content);
  const { result, rerender } = renderHook(({ items }) => useJlptLevels(items, true), {
    initialProps: { items: content },
  });
  await waitFor(() =>
    expect(result.current[0].content[0].vocab?.map((w) => w.jlptLevel)).toEqual([5, 0]),
  );
  expect(result.current[0].content[0].vocab?.map((w) => w.romaji)).toEqual(['hon', 'o']);
  expect(JSON.stringify(content)).toBe(before);
  const first = result.current[0];
  rerender({ items: [...content] });
  expect(result.current[0]).toBe(first);
  expect(request).toHaveBeenCalledTimes(1);
});

it('does nothing for other languages', () => {
  const { result } = renderHook(() => useJlptLevels(content, false));
  expect(result.current).toBe(content);
  expect(request).not.toHaveBeenCalled();
});

it('removes levels before saving', () => {
  expect(
    withoutJlptLevels({ vocab: [{ surfaceForm: '本', meaning: 'book', jlptLevel: 5, romaji: 'hon' }] }),
  ).toEqual({ vocab: [{ surfaceForm: '本', meaning: 'book' }] });
});
