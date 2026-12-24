import type { ReframeStatus } from '../types/reframe-types';

/** Progress the precise review panel reports to the step guide. */
export type PreciseProgress = {
  rows: number;
  toReview: number;
  unanalysed: number;
  busy: boolean;
};

export type StepState = 'done' | 'current' | 'todo' | 'optional';
export type UploadStep = {
  id:
    | 'download'
    | 'video'
    | 'reframe'
    | 'process'
    | 'review'
    | 'translate'
    | 'save';
  title: string;
  state: StepState;
  detail?: string;
};

type Input = {
  downloaded: boolean;
  lines: number;
  loading: boolean;
  formatSelectionRequired: boolean;
  /** Set for the precise flow (once its panel reports), null otherwise. */
  precise: PreciseProgress | null;
  preciseFlow: boolean;
  preciseAvailable: boolean;
  missingEnglish: number;
  uploaded: boolean;
  /** Set for a single-person video, null otherwise. */
  reframe?: { status: ReframeStatus | null; pending: boolean } | null;
};

type Draft = Omit<UploadStep, 'state'> & {
  done: boolean;
  optional?: boolean;
  hint: string;
  doneDetail?: string;
};

/**
 * The upload stages in order. The first unfinished required step is the
 * current one and carries the instruction for what to do next.
 */
export function uploadSteps(s: Input): UploadStep[] {
  const p = s.precise;
  const drafts: Draft[] = [
    {
      id: 'download',
      title: 'Download',
      done: s.downloaded,
      hint: s.loading
        ? 'Downloading audio, video and subtitles…'
        : 'Fill in the URL, language and title, then click Download Audio.' +
          (s.preciseAvailable
            ? ' Tick Precise alignment for word-level timings.'
            : ''),
      doneDetail: s.lines + ' subtitle lines',
    },
    {
      id: 'video',
      title: 'Video',
      done: s.downloaded && !s.formatSelectionRequired,
      hint: s.loading
        ? 'Downloading the video…'
        : 'YouTube needs a format choice: click Choose video format under the form.',
    },
  ];
  // Runs beside the other steps, so it never holds up the review.
  const reframing = s.reframe?.pending;
  if (s.reframe) {
    const { status, pending } = s.reframe;
    drafts.push({
      id: 'reframe',
      title: 'Reframe',
      done: !pending && status?.state !== 'error',
      optional: true,
      hint: pending
        ? `Reframing the video: ${Math.round((status?.progress ?? 0) * 100)}%. Carry on with the next step meanwhile.`
        : 'Reframing failed. Retry it under the form, or upload the original video.',
      doneDetail:
        { done: 'Reframed', skipped: 'Not needed, see under the form' }[
          status?.state as string
        ] ?? 'Using the original video',
    });
  }
  if (s.preciseFlow) {
    const rows = p?.rows ?? 0;
    const unanalysed = p?.unanalysed ?? rows;
    drafts.push(
      {
        id: 'process',
        title: 'Align and analyse',
        done: !!p && rows > 0 && unanalysed === 0 && !p.busy,
        hint: p?.busy
          ? `Working: ${rows - unanalysed} of ${rows} lines analysed. Keep this tab open.`
          : unanalysed < rows
            ? `${unanalysed} of ${rows} lines not analysed. Click Process / resume to retry them.`
            : 'Click Process / resume at the top of the review panel. It aligns the audio, then translates and breaks down each batch.',
        doneDetail: rows + ' lines analysed',
      },
      {
        id: 'review',
        title: 'Review',
        done: !!p && p.toReview === 0,
        hint: `${p?.toReview ?? 0} lines need review. Set the filter to Needs review, check each line, then open Edit and regroup and click Mark reviewed.`,
      },
    );
  } else {
    drafts.push({
      id: 'translate',
      title: 'English translations',
      done: s.missingEnglish === 0,
      optional: true,
      hint: `${s.missingEnglish} lines have no English. Paste translations in the box above the transcript, or upload without them.`,
    });
  }
  drafts.push({
    id: 'save',
    title: 'Save to database',
    done: s.uploaded,
    hint: s.loading
      ? 'Saving…'
      : reframing
        ? 'Wait until the video has been reframed.'
        : s.preciseFlow
          ? 'Click Save reviewed transcript at the top of the review panel.'
          : 'Click Upload to DB under the form.',
    doneDetail: 'Saved',
  });

  let reachedCurrent = false;
  return drafts.map(({ done, optional, hint, doneDetail, ...step }) => {
    if (done) return { ...step, state: 'done', detail: doneDetail };
    if (reachedCurrent) return { ...step, state: 'todo' };
    if (optional) return { ...step, state: 'optional', detail: hint };
    reachedCurrent = true;
    return { ...step, state: 'current', detail: hint };
  });
}
