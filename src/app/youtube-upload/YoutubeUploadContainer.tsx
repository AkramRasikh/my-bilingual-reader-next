import PreciseReview from './PreciseReview';
import clsx from 'clsx';
import YouTubeUploadForm from './YoutubeUploadForm';
import YoutubeUploadIframe from './YoutubeUploadIframe';
import { useYoutubeUpload } from './YoutubeUploadProvider';
import YoutubeUploadTranscriptActions from './YoutubeUploadTranscriptActions';
import YoutubeUploadTranscript from './YoutubeUploadTranscript';
import YoutubeUploadAudioEl from './YoutubeUploadAudioEl';
import YoutubeUploadFormatDialog from './YoutubeUploadFormatDialog';
import YoutubeUploadRemoveSlashH from './YoutubeUploadRemoveSlashH';
import YoutubeUploadDrafts from './YoutubeUploadDrafts';
import YoutubeUploadReframe from './YoutubeUploadReframe';
import YoutubeUploadSteps from './YoutubeUploadSteps';

const YoutubeUploadContainer = () => {
  const { sourceCues, videoTitleState, transcriptState, publicAudioUrlState } =
    useYoutubeUpload();

  const hasTranscript = transcriptState?.length > 0;

  return (
    <div
      className={clsx(
        videoTitleState || hasTranscript
          ? 'flex flex-row justify-center gap-5'
          : '',
      )}
    >
      <div
        className={clsx(
          videoTitleState ? 'flex gap-2 ' : '',
          hasTranscript ? 'flex-col' : 'mx-auto',
        )}
      >
        <div>
          <YouTubeUploadForm />
          <YoutubeUploadReframe />
          <YoutubeUploadDrafts />
        </div>
        {videoTitleState && <YoutubeUploadIframe />}
      </div>
      {sourceCues.length ? (
        <PreciseReview key={transcriptState[0]?.id} />
      ) : (
        hasTranscript && (
          <div className={clsx('w-lg', hasTranscript ? '' : 'mx-auto')}>
            <YoutubeUploadTranscriptActions />
            {publicAudioUrlState && <YoutubeUploadAudioEl />}
            <YoutubeUploadRemoveSlashH />
            <YoutubeUploadTranscript />
          </div>
        )
      )}
      <YoutubeUploadFormatDialog />
      <YoutubeUploadSteps />
    </div>
  );
};

export default YoutubeUploadContainer;
