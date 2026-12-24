import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { link, rename, rm } from 'node:fs/promises';
import path from 'node:path';

const inPublic = (folder: string, baseName: string) =>
  path.join(process.cwd(), 'public', folder, `${baseName}.mp4`);

/** The video that is played and uploaded; reframing replaces it. */
export const videoFile = (baseName: string) =>
  inPublic('youtube-video', baseName);
/** The untouched download, kept once a video has been reframed. */
export const originalVideoFile = (baseName: string) =>
  inPublic('youtube-video-original', baseName);

/** Put the untouched download back in place. False when there is none. */
export async function restoreOriginalVideo(baseName: string) {
  const original = originalVideoFile(baseName);
  if (!existsSync(original)) return false;
  // Link beside the target, then rename: the video is never missing or partial.
  const temporary = `${videoFile(baseName)}.${randomUUID()}.tmp`;
  try {
    await link(original, temporary);
    await rename(temporary, videoFile(baseName));
  } finally {
    // Renaming one link onto another of the same file leaves both in place.
    await rm(temporary, { force: true });
  }
  return true;
}
