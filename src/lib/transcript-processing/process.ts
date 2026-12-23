import {
  assemble,
  isUnanalysed,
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

export async function processBatches(
  initial: Batch[],
  audio: string,
  signal: AbortSignal,
  report: (state: Batch[], progress: string) => void,
  only?: number,
  language: PreciseLanguage = 'chinese',
) {
  const batches = initial.slice();
  const pending = batches.flatMap(({ cues, tokens }, index) =>
    tokens || (only !== undefined && index !== only)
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
  if (pending.length) {
    report(batches.slice(), 'Aligning ' + pending.length + ' audio windows…');
    let done = 0;
    let failure = 'Alignment unavailable. Check Python, stable-ts and FFmpeg.';
    try {
      const response = await post(
        'alignTranscript',
        { language, audio, windows: pending },
        signal,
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
          report(batches.slice(), 'Aligned ' + ++done + ' / ' + pending.length);
        }
      }
    } catch (e) {
      if (signal.aborted) return;
      failure = String(e);
    }
    for (const { index } of pending)
      if (!batches[index].tokens)
        batches[index] = {
          ...batches[index],
          error: batches[index].error || failure,
        };
    report(batches.slice(), 'Audio pass finished');
  }
  for (let i = 0; i < batches.length; i++) {
    if (signal.aborted) return;
    const b = batches[i];
    if (
      only !== undefined
        ? i !== only
        : b.rows?.every((r) => !r.review && !isUnanalysed(r)) ||
          b.rows?.some((r) => r.manual)
    )
      continue;
    report(
      batches.slice(),
      'Analysing batch ' + (i + 1) + ' / ' + batches.length,
    );
    try {
      const request = requestFor(
        b,
        batches[i - 1]?.cues.at(-1)?.text,
        batches[i + 1]?.cues[0].text,
        language,
      );
      const analyse = async (input: typeof request): Promise<Analysis[]> => {
        const response = await post('analyseTranscriptBatch', input, signal);
        const { utterances } = await response.json();
        if (!Array.isArray(utterances)) throw Error('Missing utterances');
        return utterances;
      };
      let result: Analysis[];
      try {
        result = await analyse(request);
      } catch (error) {
        if (
          !(error instanceof BatchFailure) ||
          error.status !== 422 ||
          request.cues.length < 2
        )
          throw error;
        const mid = Math.floor(request.cues.length / 2);
        const at = request.cues[mid].start;
        const left = await analyse({
          ...request,
          cues: request.cues.slice(0, mid),
          after: request.cues[mid].text,
          pauses: request.pauses.filter((p) => p.at < at),
        });
        const right = await analyse({
          ...request,
          cues: request.cues.slice(mid),
          before: request.cues[mid - 1].text,
          pauses: request.pauses.filter((p) => p.at >= at),
        });
        result = [...left, ...right];
      }
      batches[i] = { ...b, rows: assemble(b, result) };
    } catch (error) {
      if (signal.aborted) return;
      const reason = String(error);
      batches[i] = {
        ...b,
        rows:
          b.rows?.map((r) => ({ ...r, review: reason })) ??
          assemble(b, undefined, reason),
      };
      report(batches.slice(), reason);
      if (
        (error instanceof BatchFailure && error.status !== 422) ||
        error instanceof TypeError
      )
        throw error;
    }
    report(batches.slice(), 'Processed ' + (i + 1) + ' / ' + batches.length);
  }
}
