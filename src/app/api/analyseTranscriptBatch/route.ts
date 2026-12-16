export async function POST(req: Request) {
  const { TRANSCRIPT_BATCH_URL: url, TRANSCRIPT_BATCH_KEY: key } = process.env;
  if (!url || !key)
    return Response.json(
      {
        error: 'Configure TRANSCRIPT_BATCH_URL and TRANSCRIPT_BATCH_KEY first.',
      },
      { status: 503 },
    );
  if (req.headers.get('content-type') !== 'application/json')
    return new Response(null, { status: 415 });
  const body = await req.json();
  if (body?.language !== 'chinese') return new Response(null, { status: 400 });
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
