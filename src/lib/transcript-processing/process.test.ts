/** @jest-environment node */
import { processBatches } from './process';
import { assemble, parseCues, type Batch } from './pipeline';
const original = global.fetch;
afterEach(() => {
  global.fetch = original;
});
test('invalid analysis gets smaller batches, no repeated audio or writes', async () => {
  const cues = parseCues(
    '1\n00:00:01,000 --> 00:00:01,100\n对\n\n2\n00:00:01,200 --> 00:00:01,300\n对',
  );
  const rows = assemble({ cues });
  const request = jest
    .fn()
    .mockResolvedValueOnce(
      Response.json({ error: 'bad spans' }, { status: 422 }),
    );
  for (const { start, end, targetLang } of rows)
    request.mockResolvedValueOnce(
      Response.json({
        utterances: [
          {
            start,
            end,
            targetLang,
            baseLang: 'yes',
            vocab: [
              {
                start,
                end,
                surfaceForm: '对',
                meaning: 'yes',
                transliteration: 'duì',
              },
            ],
          },
        ],
      }),
    );
  global.fetch = request;
  let result: Batch[] = [{ cues, tokens: [], rows }];
  const run = () =>
    processBatches(result, 'audio', new AbortController().signal, (state) => {
      result = state;
    });
  await run();
  await run();
  expect(request).toHaveBeenCalledTimes(3);
  expect(result[0].rows?.map((r) => r.id)).toEqual(rows.map((r) => r.id));
  expect(result[0].rows?.map((r) => r.baseLang)).toEqual(['yes', 'yes']);
});
test('resume retries rows marked reviewed without any analysis', async () => {
  const cues = parseCues('1\n00:00:01,000 --> 00:00:01,100\n对');
  // A failed batch whose review note was cleared: no review, no analysis.
  const rows = assemble({ cues }).map((row) => ({ ...row, review: undefined }));
  expect(rows[0].review).toBeUndefined();
  const { start, end, targetLang } = rows[0];
  const request = jest.fn().mockResolvedValue(
    Response.json({
      utterances: [
        {
          start,
          end,
          targetLang,
          baseLang: 'yes',
          vocab: [{ start, end, surfaceForm: '对', meaning: 'yes', transliteration: 'duì' }],
        },
      ],
    }),
  );
  global.fetch = request;
  let result: Batch[] = [{ cues, tokens: [], rows }];
  await processBatches(result, 'audio', new AbortController().signal, (state) => {
    result = state;
  });
  expect(request).toHaveBeenCalledTimes(1);
  expect(result[0].rows?.[0].baseLang).toBe('yes');
});

const word = { surfaceForm: '对', meaning: 'yes', transliteration: 'duì' };
const manyBatches = (count: number, tokens?: []) =>
  Array.from({ length: count }, (_, i): Batch => {
    const [cue] = parseCues('1\n00:00:01,000 --> 00:00:02,000\n对');
    const cues = [{ ...cue, start: i, a: i * 1000, b: i * 1000 + 900 }];
    return { cues, tokens, rows: assemble({ cues }) };
  });
const answer = (init: RequestInit) => {
  const [{ start, text }] = JSON.parse(init.body as string).cues;
  const span = { start, end: start + 1 };
  return Response.json({
    utterances: [
      { ...span, targetLang: text, baseLang: 'yes', vocab: [{ ...span, ...word }] },
    ],
  });
};
test('analyses several batches at once, never more than eight', async () => {
  let running = 0;
  let most = 0;
  global.fetch = jest.fn(async (_url: string, init: RequestInit) => {
    most = Math.max(most, ++running);
    await new Promise((resolve) => setTimeout(resolve, 5));
    running--;
    return answer(init);
  }) as unknown as typeof fetch;
  let result = manyBatches(20, []);
  await processBatches(result, 'audio', new AbortController().signal, (s) => {
    result = s;
  });
  expect(most).toBe(8);
  expect(result.map((b) => b.rows![0].start)).toEqual([...Array(20).keys()]);
  expect(result.every((b) => b.rows![0].baseLang === 'yes')).toBe(true);
});
test('a batch waits for its own alignment, not for all of them', async () => {
  let stream!: ReadableStreamDefaultController<Uint8Array>;
  const asked: number[] = [];
  global.fetch = jest.fn(async (url: string, init: RequestInit) => {
    if (url.endsWith('alignTranscript'))
      return new Response(
        new ReadableStream<Uint8Array>({ start: (c) => void (stream = c) }),
      );
    asked.push(JSON.parse(init.body as string).cues[0].start);
    return answer(init);
  }) as unknown as typeof fetch;
  const line = (index: number) =>
    stream.enqueue(
      new TextEncoder().encode(
        JSON.stringify({
          index,
          tokens: [{ start: 0, end: 1, a: index * 1000, b: index * 1000 + 500, uncertain: false }],
        }) + '\n',
      ),
    );
  const settle = () => new Promise((resolve) => setTimeout(resolve, 20));
  let result = manyBatches(2);
  const run = processBatches(result, 'a', new AbortController().signal, (s) => {
    result = s;
  });
  await settle();
  expect(asked).toEqual([]);
  line(0);
  await settle();
  expect(asked).toEqual([0]);
  line(1);
  stream.close();
  await run;
  expect(asked).toEqual([0, 1]);
  expect(result.every((b) => b.tokens && b.rows![0].baseLang)).toBe(true);
});
test('a service failure stops the queue and leaves the rest untried', async () => {
  global.fetch = jest.fn(async () =>
    Response.json({ error: 'Not configured' }, { status: 503 }),
  ) as unknown as typeof fetch;
  let result = manyBatches(20, []);
  await expect(
    processBatches(result, 'a', new AbortController().signal, (s) => {
      result = s;
    }),
  ).rejects.toThrow('Not configured');
  expect((global.fetch as jest.Mock).mock.calls.length).toBeLessThanOrEqual(8);
  expect(result.at(-1)!.rows![0].review).toBe('Source cue');
});
test('translated batches with only a note are left alone', async () => {
  global.fetch = jest.fn();
  const [batch] = manyBatches(1, []);
  batch.rows = batch.rows!.map((r) => ({ ...r, baseLang: 'yes', review: 'A note' }));
  await processBatches([batch], 'a', new AbortController().signal, () => {});
  expect(global.fetch).not.toHaveBeenCalled();
});
