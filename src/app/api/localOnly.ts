/** A 403 for requests that do not come from the reader on this computer. */
export function localOnly(req: Request, what: string) {
  const url = new URL(req.url);
  const origin = req.headers.get('origin');
  if (
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    (origin && new URL(origin).host !== (req.headers.get('host') ?? url.host))
  )
    return Response.json(
      { error: `${what} available only in the local reader.` },
      { status: 403 },
    );
}
