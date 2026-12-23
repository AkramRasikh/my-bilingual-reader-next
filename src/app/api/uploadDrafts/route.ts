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
function guard(req: Request) {
  const url = new URL(req.url);
  const origin = req.headers.get('origin');
  const local = ['localhost', '127.0.0.1', '[::1]'];
  if (
    !local.includes(url.hostname) ||
    (origin && new URL(origin).host !== (req.headers.get('host') ?? url.host))
  )
    return Response.json(
      { error: 'Upload drafts are available only in the local reader.' },
      { status: 403 },
    );
}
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
