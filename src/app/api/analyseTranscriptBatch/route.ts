import { localAnalysis } from './local';
import { isPreciseLanguage } from '@/lib/transcript-processing/pipeline';
export async function POST(req: Request) {
  if (req.headers.get('content-type') !== 'application/json')
    return new Response(null, { status: 415 });
  const body = await req.json();
  if (!isPreciseLanguage(body?.language)) return new Response(null, { status: 400 });
  const directory = process.env.TRANSCRIPT_FUNCTIONS_DIR;
  if (directory && process.env.NODE_ENV === 'development') {
    const host = req.headers.get('host') ?? '';
    const origin = req.headers.get('origin');
    if (
      !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) ||
      (origin && origin !== 'http://' + host && origin !== 'https://' + host)
    )
      return new Response(null, { status: 403 });
    return localAnalysis(directory, body, req.signal);
  }
  const { TRANSCRIPT_BATCH_URL: url, TRANSCRIPT_BATCH_KEY: key } = process.env;
  if (!url || !key)
    return Response.json(
      {
        error: 'Configure TRANSCRIPT_BATCH_URL and TRANSCRIPT_BATCH_KEY first.',
      },
      { status: 503 },
    );
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-transcript-key': key },
    body: JSON.stringify(body),
    signal: req.signal,
    redirect: 'error',
  });
  if (!response.ok)
    return Response.json(
      { error: 'Batch analysis failed (' + response.status + ')' },
      { status: response.status },
    );
  return Response.json(await response.json());
}
