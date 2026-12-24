import { localOnly } from '../localOnly';
import { isDraftKey } from '../uploadDrafts/drafts';
import { chooseOriginal, reframeStatus, startReframe } from './reframe';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** ?key=<draft>: { status }, null when the upload was never reframed. */
export async function GET(req: Request) {
  const denied = localOnly(req, 'Reframing is');
  if (denied) return denied;
  const key = new URL(req.url).searchParams.get('key');
  if (!isDraftKey(key))
    return Response.json({ error: 'Invalid upload draft.' }, { status: 400 });
  return Response.json({ status: await reframeStatus(key) });
}

/** Body: { key, action: 'start' | 'original' }. */
export async function POST(req: Request) {
  const denied = localOnly(req, 'Reframing is');
  if (denied) return denied;
  if (!req.headers.get('content-type')?.startsWith('application/json'))
    return Response.json({ error: 'Expected JSON.' }, { status: 415 });
  const { key, action } = (await req.json().catch(() => null)) ?? {};
  if (!isDraftKey(key) || !['start', 'original'].includes(action))
    return Response.json({ error: 'Invalid request.' }, { status: 400 });
  const status = await (action === 'start' ? startReframe : chooseOriginal)(
    key,
  );
  return status
    ? Response.json({ status })
    : Response.json({ error: 'Upload draft not found.' }, { status: 404 });
}
