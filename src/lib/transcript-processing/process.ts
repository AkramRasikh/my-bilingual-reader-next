import {
  assemble,
  isUntranslated,
  requestFor,
  type Batch,
  type Analysis,
  type PreciseLanguage,
} from './pipeline';

class BatchFailure extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
async function post(route: string, body: unknown, signal: AbortSignal) {
  const response = await fetch('/api/' + route, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new BatchFailure(
      response.status,
      error.error ?? 'Request failed ' + response.status,
    );
  }
  return response;
}

// Each analysis only reads its neighbours' subtitles, never their results, so
// running several at once gives the same answers sooner.
const parallelAnalyses = 8;

/**
 * Align batches with the audio and analyse them. One batch at a time is
 * aligned, and each is analysed as soon as its own alignment is known.
 */
export async function processBatches(
  initial: Batch[],
  audio: string,
  signal: AbortSignal,
  report: (state: Batch[], progress: string) => void,
  only?: number,
  language: PreciseLanguage = 'chinese',
) {
  const batches = initial.slice();
  const inScope = (index: number) => only === undefined || index === only;
  const pending = batches.flatMap(({ cues, tokens }, index) =>
    tokens || !inScope(index)
      ? []
      : [
          {
            index,
            a: cues[0].a,
            b: Math.max(...cues.map((c) => c.b)),
            text: cues.map((c) => c.text).join(''),
          },
        ],
  );
  const queue = batches.flatMap((b, i) =>
    only !== undefined
      ? i === only
        ? [i]
        : []
      : b.rows &&
          (!b.rows.some(isUntranslated) || b.rows.some((r) => r.manual))
        ? []
        : [i],
  );
  // Stops both stages together when the user stops or the service is down.
  const stop = new AbortController();
  const stopAll = () => stop.abort();
  if (signal.aborted) return;
  signal.addEventListener('abort', stopAll);

  const total = { align: pending.length, analyse: queue.length };
  const done = { align: 0, analyse: 0 };
  const update = () => {
    const parts = [];
    if (done.align < total.align)
      parts.push('Matching audio: ' + done.align + ' of ' + total.align);
    if (total.analyse)
      parts.push('Translating: ' + done.analyse + ' of ' + total.analyse);
    report(batches.slice(), parts.join(' · ') || 'Finished');
  };

  const release = new Map<number, () => void>();
  const aligned = new Map(
    pending.map(({ index }) => [
      index,
      new Promise<void>((resolve) => release.set(index, resolve)),
    ]),
  );

  async function align() {
    if (!pending.length) return;
    let failure = 'Alignment unavailable. Check Python, stable-ts and FFmpeg.';
    try {
      const response = await post(
        'alignTranscript',
        { language, audio, windows: pending },
        stop.signal,
      );
      const reader = response
        .body!.pipeThrough(new TextDecoderStream())
        .getReader();
      let buffer = '';
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        const lines = (buffer + chunk.value).split('\n');
        buffer = lines.pop()!;
        for (const line of lines) {
          const { index, tokens, error } = JSON.parse(line);
          const b = { ...batches[index], tokens, error };
          if (tokens && b.rows?.every((r) => !r.review && !r.manual))
            b.rows = assemble(b, b.rows);
          batches[index] = b;
          done.align++;
          release.get(index)?.();
          update();
        }
      }
    } catch (e) {
      failure = String(e);
    }
    if (!stop.signal.aborted) {
      for (const { index } of pending)
        if (!batches[index].tokens)
          batches[index] = {
            ...batches[index],
            error: batches[index].error || failure,
          };
      done.align = total.align;
      update();
    }
    release.forEach((resolve) => resolve());
  }

  const request = async (
    input: ReturnType<typeof requestFor>,
  ): Promise<Analysis[]> => {
    const send = async () => {
      const response = await post('analyseTranscriptBatch', input, stop.signal);
      const { utterances } = await response.json();
      if (!Array.isArray(utterances)) throw Error('Missing utterances');
      return utterances;
    };
    try {
      return await send();
    } catch (error) {
      // The model was briefly unavailable: one more try before giving up.
      if (error instanceof BatchFailure && error.status === 502)
        return await send();
      throw error;
    }
  };

  async function analyse(i: number) {
    await aligned.get(i);
    if (stop.signal.aborted) return;
    const b = batches[i];
    try {
      const input = requestFor(
        b,
        batches[i - 1]?.cues.at(-1)?.text,
        batches[i + 1]?.cues[0].text,
        language,
      );
      let result: Analysis[];
      try {
        result = await request(input);
      } catch (error) {
        if (
          !(error instanceof BatchFailure) ||
          error.status !== 422 ||
          input.cues.length < 2
        )
          throw error;
        const mid = Math.floor(input.cues.length / 2);
        const at = input.cues[mid].start;
        const left = await request({
          ...input,
          cues: input.cues.slice(0, mid),
          after: input.cues[mid].text,
          pauses: input.pauses.filter((p) => p.at < at),
        });
        const right = await request({
          ...input,
          cues: input.cues.slice(mid),
          before: input.cues[mid - 1].text,
          pauses: input.pauses.filter((p) => p.at >= at),
        });
        result = [...left, ...right];
      }
      batches[i] = { ...b, rows: assemble(b, result) };
    } catch (error) {
      if (stop.signal.aborted) return;
      const reason = String(error);
      batches[i] = {
        ...b,
        rows:
          b.rows?.map((r) => ({ ...r, review: reason })) ??
          assemble(b, undefined, reason),
      };
      if (
        (error instanceof BatchFailure && error.status !== 422) ||
        error instanceof TypeError
      ) {
        report(batches.slice(), reason);
        throw error;
      }
    }
    done.analyse++;
    update();
  }

  let next = 0;
  let fatal: unknown;
  async function worker() {
    while (next < queue.length && !stop.signal.aborted) {
      try {
        await analyse(queue[next++]);
      } catch (error) {
        // The same failure awaits every other batch, so stop here.
        fatal ??= error;
        stopAll();
      }
    }
  }
  update();
  try {
    await Promise.all([
      align(),
      ...Array.from({ length: parallelAnalyses }, worker),
    ]);
  } finally {
    signal.removeEventListener('abort', stopAll);
  }
  if (fatal && !signal.aborted) throw fatal;
}
