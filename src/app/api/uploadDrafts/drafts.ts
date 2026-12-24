import { createHash, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import {
  mkdir,
  readdir,
  readFile,
  rename,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import path from 'node:path';
import type {
  UploadDraft,
  UploadDraftProgress,
  UploadDraftSource,
  UploadDraftSummary,
} from '@/app/types/upload-draft-types';
import { getYoutubeVideoId } from '@/utils/youtube-video-id';

/**
 * One folder per video and language:
 *   source.json            what was downloaded: form, subtitles, media paths
 *   progress.json          alignment, translations and edits so far
 *   progress.previous.json the progress before the last "Start over"
 *   reframe.json           status of reframing a single-person video
 *   uploaded.json          present once the content is saved to the database
 */
const root = () => path.join(process.cwd(), '.upload-drafts');
const publicDir = () => path.join(process.cwd(), 'public');

export const isDraftKey = (key: unknown): key is string =>
  typeof key === 'string' && /^[\w-]{1,80}$/.test(key);

export const draftKeyFor = (url: string, language: string) =>
  `${
    getYoutubeVideoId(url) ??
    'url-' + createHash('sha1').update(url).digest('hex').slice(0, 16)
  }-${language}`;

export const draftFile = (key: string, name: string) =>
  path.join(root(), key, name);

export async function readJson<T>(target: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(target, 'utf8')) as T;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

// Write beside the target, then rename: a crash never leaves half a file.
export async function writeJson(target: string, data: unknown) {
  await mkdir(path.dirname(target), { recursive: true });
  const temporary = `${target}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporary, JSON.stringify(data));
    await rename(temporary, target);
  } catch (error) {
    await rm(temporary, { force: true });
    throw error;
  }
}

/** Save a fresh download. Earlier progress is kept as one backup. */
export async function startDraft(source: UploadDraftSource) {
  const key = draftKeyFor(source.form.url, source.form.language);
  try {
    await rename(
      draftFile(key, 'progress.json'),
      draftFile(key, 'progress.previous.json'),
    );
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  await rm(draftFile(key, 'uploaded.json'), { force: true });
  await rm(draftFile(key, 'reframe.json'), { force: true });
  await writeJson(draftFile(key, 'source.json'), source);
  return key;
}

const draftExists = (key: string) => existsSync(draftFile(key, 'source.json'));

export async function saveProgress(key: string, progress: UploadDraftProgress) {
  if (!draftExists(key)) return false;
  await writeJson(draftFile(key, 'progress.json'), progress);
  return true;
}

export async function markUploaded(key: string) {
  if (!draftExists(key)) return false;
  await writeJson(draftFile(key, 'uploaded.json'), {
    at: new Date().toISOString(),
  });
  return true;
}

const mediaExists = (publicUrl: string) =>
  existsSync(path.join(publicDir(), decodeURIComponent(publicUrl)));
const videoUrlFor = (audioUrl: string) =>
  audioUrl.replace('/youtube/', '/youtube-video/').replace(/\.mp3$/, '.mp4');

export async function readDraft(key: string): Promise<UploadDraft | null> {
  const source = await readJson<UploadDraftSource>(
    draftFile(key, 'source.json'),
  );
  if (!source) return null;
  const videoReady = mediaExists(videoUrlFor(source.publicUrl));
  // The format may have been chosen after the source was written.
  const formatSelectionRequired = source.formatSelectionRequired && !videoReady;
  return {
    key,
    source: { ...source, formatSelectionRequired },
    progress: await readJson<UploadDraftProgress>(
      draftFile(key, 'progress.json'),
    ),
    uploaded: existsSync(draftFile(key, 'uploaded.json')),
    mediaMissing:
      !mediaExists(source.publicUrl) ||
      (!videoReady && !formatSelectionRequired),
  };
}

async function summarise(key: string): Promise<UploadDraftSummary | null> {
  const draft = await readDraft(key);
  if (!draft) return null;
  const { source, progress } = draft;
  const rows =
    progress?.batches?.flatMap((b) => b.rows ?? []) ??
    progress?.transcript ??
    source.transcript;
  const changed = await stat(
    draftFile(key, progress ? 'progress.json' : 'source.json'),
  );
  return {
    key,
    form: source.form,
    precise: !!source.sourceCues,
    lines: rows.length,
    translated: rows.filter((r) => r.baseLang?.trim()).length,
    uploaded: draft.uploaded,
    updatedAt: changed.mtime.toISOString(),
  };
}

/** Newest first. An unreadable draft is skipped, not fatal to the rest. */
export async function listDrafts(): Promise<UploadDraftSummary[]> {
  let keys: string[];
  try {
    keys = await readdir(root());
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
  const drafts = await Promise.all(
    keys.filter(isDraftKey).map((key) =>
      summarise(key).catch((error) => {
        console.error('Unreadable upload draft', key, error);
        return null;
      }),
    ),
  );
  return drafts
    .filter((draft) => draft !== null)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}
