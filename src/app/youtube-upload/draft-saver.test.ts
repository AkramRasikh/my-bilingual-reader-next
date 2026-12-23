import { createDraftSaver } from './draft-saver';

const t = (baseLang: string) => ({
  transcript: [{ id: 'a', baseLang, targetLang: 'x', time: 1 }],
});
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

test('saves in order, skipping states already replaced by a newer one', async () => {
  const release: (() => void)[] = [];
  const bodies: string[] = [];
  global.fetch = jest.fn((_url, init) => {
    bodies.push(JSON.parse(init.body).progress.transcript[0].baseLang);
    return new Promise((resolve) => release.push(() => resolve({ ok: true })));
  }) as unknown as typeof fetch;
  const save = createDraftSaver(jest.fn());
  save('k', t('1'));
  save('k', t('2'));
  save('k', t('3'));
  expect(bodies).toEqual(['1']);
  release[0]();
  await flush();
  expect(bodies).toEqual(['1', '3']);
  release[1]();
  await flush();
  expect(bodies).toHaveLength(2);
});
test('reports a failure, then clears it once a save works', async () => {
  const results = jest.fn();
  global.fetch = jest
    .fn()
    .mockResolvedValueOnce({ ok: false, json: async () => ({ error: 'full' }) })
    .mockResolvedValue({ ok: true }) as unknown as typeof fetch;
  const save = createDraftSaver(results);
  save('k', t('1'));
  await flush();
  expect(results).toHaveBeenLastCalledWith('full');
  save('k', t('2'));
  await flush();
  expect(results).toHaveBeenLastCalledWith(null);
});
