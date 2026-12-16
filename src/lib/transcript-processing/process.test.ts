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
