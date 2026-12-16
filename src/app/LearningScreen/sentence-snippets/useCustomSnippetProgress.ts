'use client';

import { Snippet } from '@/app/types/content-types';
import {
  getCurrentTimeRangePhase,
  getTimeRangeProgress,
  type ReviewTimeRangePhase,
} from '../learning-screen-review-time-range';
import useLearningScreen from '../useLearningScreen';
import { useLiveMediaTime } from './SentenceSnippetClips';

export type CustomSnippetProgress = {
  progress: number;
  phase: ReviewTimeRangePhase | null;
};

/**
 * Playback progress through a custom snippet's start..end, for the bar on
 * its review card and overlay. Follows the media every frame while `active`
 * and the video plays; otherwise uses the last known time. Null when the
 * snippet has no times.
 */
export const useCustomSnippetProgress = (
  snippet: Pick<Snippet, 'start' | 'end'> | null | undefined,
  active: boolean,
): CustomSnippetProgress | null => {
  const { ref, currentTime, isVideoPlaying } = useLearningScreen();
  const hasRange =
    typeof snippet?.start === 'number' && typeof snippet?.end === 'number';
  const time = useLiveMediaTime(
    ref,
    hasRange && active && isVideoPlaying,
    currentTime,
  );
  if (!hasRange) return null;
  const start = snippet!.start as number;
  const end = snippet!.end as number;
  return {
    progress: getTimeRangeProgress(time, start, end),
    phase: getCurrentTimeRangePhase(time, start, end),
  };
};
