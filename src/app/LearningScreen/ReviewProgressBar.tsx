'use client';

import type { ReviewTimeRangePhase } from './learning-screen-review-time-range';

/**
 * Thin playback bar along the top edge of a review surface: amber while
 * playing through the range, green once past its end. The parent must be
 * `relative` (and `overflow-hidden` for rounded corners).
 */
const ReviewProgressBar = ({
  progress,
  phase,
  testId = 'learning-screen-review-sentence-progress',
  label = 'Sentence playback progress',
}: {
  progress: number;
  phase: ReviewTimeRangePhase | null;
  testId?: string;
  label?: string;
}) => {
  const percent = Number.isFinite(progress)
    ? Math.min(100, Math.max(0, progress * 100))
    : 0;
  const isBeyond = phase === 'beyond';
  return (
    <div
      className={`pointer-events-none absolute inset-x-0 top-0 h-1 ${isBeyond ? 'bg-green-200' : 'bg-amber-200'}`}
      data-testid={testId}
      data-phase={phase ?? undefined}
      role='progressbar'
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percent)}
      aria-label={label}
    >
      <div
        className={`h-full ${isBeyond ? 'bg-green-500' : 'bg-amber-600'}`}
        data-testid={`${testId}-fill`}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
};

export default ReviewProgressBar;
