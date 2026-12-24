import type { Batch, Cue } from '@/lib/transcript-processing/pipeline';
import { getYoutubeVideoId } from '@/utils/youtube-video-id';

export const sameCues = (batches: Batch[], cues: Cue[]) =>
  JSON.stringify(batches.flatMap((b) => b.cues)) === JSON.stringify(cues);

/**
 * Precise drafts used to live in localStorage, keyed by URL and audio path.
 * Finds one for this video so it can move to a draft file. Never deletes it.
 */
export function findBrowserDraft(
  url: string,
  language: string,
  cues: Cue[],
): Batch[] | null {
  const prefix = (language === 'chinese' ? 'zh' : language) + '-alignment-v1:';
  const video = getYoutubeVideoId(url) ?? url;
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(prefix) || !key.includes(video)) continue;
      const saved = JSON.parse(localStorage.getItem(key) ?? 'null');
      if (Array.isArray(saved) && sameCues(saved, cues)) return saved;
    }
  } catch (error) {
    console.error('Could not read browser drafts', error);
  }
  return null;
}
