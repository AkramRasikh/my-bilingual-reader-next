import { localOnly } from '../localOnly';
import {
  isDraftKey,
  listDrafts,
  markUploaded,
  readDraft,
  saveProgress,
} from './drafts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Drafts are files on this computer, so only the local reader may use them.
const guard = (req: Request) => localOnly(req, 'Upload drafts are');
const missing = () =>
  Response.json({ error: 'Upload draft not found.' }, { status: 404 });

/** Without a key: every draft, summarised. With ?key=: that whole draft. */
export async function GET(req: Request) {
  const denied = guard(req);
  if (denied) return denied;
  const key = new URL(req.url).searchParams.get('key');
  if (key === null) return Response.json({ drafts: await listDrafts() });
  const draft = isDraftKey(key) ? await readDraft(key) : null;
  return draft ? Response.json(draft) : missing();
}

/** Body: { key, progress } to save work, or { key, uploaded: true }. */
export async function PUT(req: Request) {
  const denied = guard(req);
  if (denied) return denied;
  if (!req.headers.get('content-type')?.startsWith('application/json'))
    return Response.json({ error: 'Expected JSON.' }, { status: 415 });
  const body = await req.json().catch(() => null);
  const { key, progress, uploaded } = body ?? {};
  if (
    !isDraftKey(key) ||
    (uploaded !== true &&
      !Array.isArray(progress?.batches) &&
      !Array.isArray(progress?.transcript))
  )
    return Response.json({ error: 'Invalid upload draft.' }, { status: 400 });
  const saved =
    uploaded === true
      ? await markUploaded(key)
      : await saveProgress(key, progress);
  return saved ? Response.json({ saved: true }) : missing();
}
