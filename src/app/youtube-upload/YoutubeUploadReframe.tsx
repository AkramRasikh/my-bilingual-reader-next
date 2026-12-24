'use client';
import { Button } from '@/components/ui/button';
import { useYoutubeUpload } from './YoutubeUploadProvider';

const megabytes = (bytes: number) => `${Math.round(bytes / 1e6)} MB`;
const labels = {
  queued: 'Waiting to start…',
  detecting: 'Finding the speaker…',
  rendering: 'Reframing…',
};

/** Progress and result of reframing a single-person video. */
export default function YoutubeUploadReframe() {
  const { reframe, reframeWanted, publicAudioUrlState, loading } =
    useYoutubeUpload();
  if (!reframeWanted) return null;
  const { status, pending } = reframe;
  const percent = Math.round((status?.progress ?? 0) * 100);
  const video = publicAudioUrlState
    .replace('/youtube/', '/youtube-video/')
    .replace(/\.mp3$/, '.mp4');
  const { bytesBefore, bytesAfter } = status?.stats ?? {};
  return (
    <section
      aria-label='Reframing'
      className='mx-auto my-3 max-w-lg space-y-2 rounded-md border p-4 text-sm'
    >
      {pending && (
        <>
          <p role='status'>
            {labels[(status?.state ?? 'queued') as keyof typeof labels]}{' '}
            {percent}%
          </p>
          <progress className='w-full' max={100} value={percent} />
          <p className='text-xs text-gray-600'>
            You can review the transcript meanwhile, or refresh this page.
          </p>
        </>
      )}
      {status?.state === 'done' && (
        <p>
          Video reframed
          {bytesBefore && bytesAfter
            ? ` (${megabytes(bytesBefore)} → ${megabytes(bytesAfter)})`
            : ''}
          .
        </p>
      )}
      {status?.state === 'skipped' && (
        <p>Not reframed. {status.reason} The normal framing is kept.</p>
      )}
      {status?.state === 'original' && <p>Using the original video.</p>}
      {status?.state === 'error' && (
        <p role='alert' className='text-red-700'>
          Reframing failed: {status.error} You can still upload the original
          video.
        </p>
      )}
      {!pending && (
        <div className='flex items-center gap-2'>
          {(status?.state === 'error' || status?.state === 'original') && (
            <Button
              type='button'
              variant='outline'
              disabled={loading}
              onClick={() => void reframe.start()}
            >
              {status.state === 'error' ? 'Retry reframe' : 'Reframe again'}
            </Button>
          )}
          {(status?.state === 'error' || status?.state === 'done') && (
            <Button
              type='button'
              variant='outline'
              disabled={loading}
              onClick={() => void reframe.useOriginal()}
            >
              Use original video
            </Button>
          )}
          <a
            className='underline'
            href={`${video}?v=${status?.updatedAt}`}
            target='_blank'
            rel='noreferrer'
          >
            Watch the video
          </a>
        </div>
      )}
    </section>
  );
}
