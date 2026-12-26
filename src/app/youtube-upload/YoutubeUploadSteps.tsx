'use client';
import { useState } from 'react';
import clsx from 'clsx';
import { isPreciseLanguage } from '@/lib/transcript-processing/pipeline';
import { useYoutubeUpload } from './YoutubeUploadProvider';
import { uploadSteps, type StepState } from './upload-steps';

const marker: Record<StepState, string> = {
  done: '✓',
  current: '→',
  todo: '·',
  optional: '○',
};

/** Step guide pinned top right: where the upload is, and what to do next. */
export default function YoutubeUploadSteps() {
  const {
    form,
    precise,
    sourceCues,
    transcriptState,
    loading,
    formatSelectionRequired,
    preciseProgress,
    numberOfBaseLangLessItems,
    uploaded,
    message,
    draftKey,
    draftError,
    reframe,
    reframeWanted,
  } = useYoutubeUpload();
  const [toggled, setToggled] = useState<boolean | null>(null);
  const downloaded = transcriptState.length > 0;
  const preciseFlow =
    sourceCues.length > 0 ||
    (!downloaded && precise && isPreciseLanguage(form.language));
  const steps = uploadSteps({
    downloaded,
    lines: transcriptState.length,
    loading,
    formatSelectionRequired,
    precise: preciseProgress,
    preciseFlow,
    preciseAvailable: isPreciseLanguage(form.language),
    missingEnglish: numberOfBaseLangLessItems ?? 0,
    uploaded,
    reframe: reframeWanted ? reframe : null,
  });
  const error =
    message && /^(Error|Restore)/.test(message) ? message : undefined;
  // The transcript panel says what to do next itself, and needs the space.
  const open = toggled ?? (!sourceCues.length || !!error);
  const current = steps.findIndex((s) => s.state === 'current');

  return (
    <aside
      aria-label='Upload steps'
      className='fixed top-4 right-4 z-40 w-80 rounded-lg border bg-white/95 p-3 text-sm shadow-md'
    >
      <button
        type='button'
        className='flex w-full items-center justify-between font-semibold'
        aria-expanded={open}
        onClick={() => setToggled(!open)}
      >
        <span>
          {current === -1
            ? 'All steps done'
            : `Step ${current + 1} of ${steps.length}: ${steps[current].title}`}
        </span>
        <span aria-hidden>{open ? '▾' : '▸'}</span>
      </button>
      {open && (
        <ol className='mt-2 space-y-2'>
          {steps.map((step, i) => (
            <li
              key={step.id}
              aria-current={step.state === 'current' ? 'step' : undefined}
              className={clsx(
                'rounded p-2',
                step.state === 'current' && 'bg-sky-50 ring-1 ring-sky-300',
                step.state === 'todo' && 'text-gray-400',
              )}
            >
              <div className='flex gap-2'>
                <span
                  aria-hidden
                  className={clsx(
                    'w-4 text-center',
                    step.state === 'done' && 'text-green-700',
                    step.state === 'optional' && 'text-amber-700',
                  )}
                >
                  {marker[step.state]}
                </span>
                <span className='font-medium'>
                  {i + 1}. {step.title}
                  {step.state === 'optional' && (
                    <span className='font-normal text-amber-700'>
                      {' '}
                      (optional)
                    </span>
                  )}
                </span>
              </div>
              {step.detail && (
                <p
                  className={clsx(
                    'ml-6',
                    step.state === 'done' ? 'text-gray-500' : 'text-gray-700',
                  )}
                >
                  {step.detail}
                </p>
              )}
              {error && step.state === 'current' && (
                <p role='alert' className='ml-6 mt-1 text-red-700'>
                  {error}
                </p>
              )}
            </li>
          ))}
        </ol>
      )}
      {open && draftKey && !draftError && !uploaded && (
        <p className='mt-2 border-t pt-2 text-xs text-gray-500'>
          Progress is saved on this computer. After a refresh, click Resume.
        </p>
      )}
    </aside>
  );
}
