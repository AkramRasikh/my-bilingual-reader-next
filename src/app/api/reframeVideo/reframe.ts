import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { open } from 'node:fs/promises';
import path from 'node:path';
import { isReframing, type ReframeStatus } from '@/app/types/reframe-types';
import {
  originalVideoFile,
  restoreOriginalVideo,
  videoFile,
} from '../getYoutubeVideo/videoFiles';
import {
  draftFile,
  readDraft,
  readJson,
  writeJson,
} from '../uploadDrafts/drafts';

const toolDirectory = () =>
  process.env.REFRAME_DIR ||
  path.join(process.cwd(), '..', 'video-reframe-service');
const statusFile = (key: string) => draftFile(key, 'reframe.json');

const save = async (
  key: string,
  status: Omit<ReframeStatus, 'progress' | 'pid' | 'updatedAt'>,
) => {
  const full = {
    progress: 0,
    pid: process.pid,
    updatedAt: Date.now(),
    ...status,
  };
  await writeJson(statusFile(key), full);
  return full;
};

function running(pid: number) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM';
  }
}

/** Null when this upload was never reframed. A job that died reads as an error. */
export async function reframeStatus(
  key: string,
): Promise<ReframeStatus | null> {
  const status = await readJson<ReframeStatus>(statusFile(key));
  if (!status || !isReframing(status)) return status;
  // The tool reports at least every few seconds. The age also catches a
  // process number that something else took over after a restart.
  if (running(status.pid) && Date.now() - status.updatedAt < 120_000)
    return status;
  return {
    ...status,
    state: 'error',
    error: 'Reframing was interrupted. The original video is untouched.',
  };
}

const baseNameOf = (publicAudioUrl: string) =>
  path.basename(decodeURIComponent(publicAudioUrl), '.mp3');

/** Starts the tool and returns at once; it keeps going without this server. */
export async function startReframe(key: string): Promise<ReframeStatus | null> {
  const draft = await readDraft(key);
  if (!draft) return null;
  const current = await reframeStatus(key);
  if (isReframing(current)) return current;
  const baseName = baseNameOf(draft.source.publicUrl);
  const directory = toolDirectory();
  const python = path.join(directory, '.venv', 'bin', 'python');
  if (!existsSync(python))
    return save(key, {
      state: 'error',
      error: `The reframe tool is not set up. Run ${path.join(directory, 'scripts', 'setup.sh')}`,
    });
  if (!existsSync(videoFile(baseName)))
    return save(key, { state: 'error', error: 'The video file is missing.' });
  const status = await save(key, { state: 'queued' });
  const log = await open(draftFile(key, 'reframe.log'), 'w');
  try {
    const child = spawn(
      python,
      [
        '-m',
        'reframe',
        videoFile(baseName),
        '--original',
        originalVideoFile(baseName),
        '--status',
        statusFile(key),
      ],
      { cwd: directory, detached: true, stdio: ['ignore', log.fd, log.fd] },
    );
    child.on('error', (error) => {
      void save(key, { state: 'error', error: error.message });
    });
    // Stopping before its first report would otherwise look like "queued".
    child.on('exit', async (code) => {
      const last = await readJson<ReframeStatus>(statusFile(key));
      if (code && last?.pid === process.pid && isReframing(last))
        await save(key, {
          state: 'error',
          error: `The reframe tool stopped. See ${draftFile(key, 'reframe.log')}`,
        });
    });
    child.unref();
  } finally {
    await log.close();
  }
  return status;
}

export async function chooseOriginal(
  key: string,
): Promise<ReframeStatus | null> {
  const draft = await readDraft(key);
  if (!draft) return null;
  const current = await reframeStatus(key);
  if (isReframing(current)) return current;
  await restoreOriginalVideo(baseNameOf(draft.source.publicUrl));
  return save(key, { state: 'original' });
}
