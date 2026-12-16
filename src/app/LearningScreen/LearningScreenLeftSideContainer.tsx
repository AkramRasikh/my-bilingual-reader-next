import { useMemo } from 'react';
import { getAudioURL, getCloudflareVideoURL } from '../../utils/get-media-url';
import KeyListener from './LearningScreenKeyListener';
import LearningScreenVideoPlayer from './LearningScreenVideoPlayer';
import NetflixReviewAudio from './NetflixReviewAudio';
import LearningScreenReviewContentOnScreen from './LearningScreenReviewContentOnScreen';
import TranscriptItemSecondary from '../../components/custom/TranscriptItem/TranscriptItemSecondary';
import useLearningScreen from './useLearningScreen';
import { useFetchData } from '../Providers/FetchDataProvider';
import AudioPlayer from '@/components/AudioPlayer';
import clsx from 'clsx';
import LearningScreenLoopBtn from './LearningScreenLoopBtn';
import LearningScreenLoopUI from './LearningScreenLoopUI';
import useCheckVideoIsWorking from './useCheckVideoIsWorking';
import TranscriptTimeline from '@/components/experimental/TranscriptTimeline';

type LearningScreenLeftSideContainerProps = {
  isRightPanelOpen: boolean;
};

const LearningScreenLeftSideContainer = ({
  isRightPanelOpen,
}: LearningScreenLeftSideContainerProps) => {
  const {
    masterPlayComprehensive,
    setIsVideoPlaying,
    threeSecondLoopState,
    ref,
    handleTimeUpdate,
    handleLoadedMetadata,
    mediaDuration,
    selectedContentState,
    errorVideoState,
    setErrorVideoState,
    wordsForSelectedTopic,
    learnFormattedTranscript,
    firstTime,
    snippetsWithDueStatusMemoized,
    isInReviewMode,
    isBreakingDownSentenceArrState,
    handleSaveWord,
    handleDeleteWordDataProvider,
    mediaUrlOverride,
  } = useLearningScreen();
  const { languageSelectedState } = useFetchData();

  const generalTopic = selectedContentState?.title;
  const videoUrl =
    mediaUrlOverride ??
    getCloudflareVideoURL(generalTopic, languageSelectedState);

  useCheckVideoIsWorking(ref, setErrorVideoState);

  const audioUrl = getAudioURL(
    selectedContentState.title,
    languageSelectedState,
  );

  const timelineContentMemoized = useMemo(() => {
    return {
      words: wordsForSelectedTopic.filter((item) => item.isDue),
      sentences: learnFormattedTranscript.filter((item) => item.isDue),
    };
  }, [wordsForSelectedTopic, learnFormattedTranscript]);

  const { words, sentences } = timelineContentMemoized;
  const noTimelineEls =
    !sentences.length && !words.length && !snippetsWithDueStatusMemoized.length;

  return (
    <div
      data-testid='learning-screen-video-column'
      className={clsx(
        'min-w-0 w-full flex-1 basis-0 xl:mx-auto xl:basis-auto',
        isRightPanelOpen
          ? 'xl:max-w-none xl:w-[45rem]'
          : 'mx-auto max-w-[min(50rem,calc((100dvh-18rem)*16/9))] xl:w-[min(calc(45rem+27rem+1.25rem),50rem,calc((100dvh-18rem)*16/9))]',
      )}
    >
      {isInReviewMode && selectedContentState.origin === 'netflix' ? (
        <>
          <div className='relative min-h-48 bg-zinc-950 text-white'>
            <LearningScreenReviewContentOnScreen />
          </div>
          <NetflixReviewAudio key={JSON.stringify([languageSelectedState, selectedContentState.id])} />
        </>
      ) : !errorVideoState ? (
        <LearningScreenVideoPlayer
          url={videoUrl}
          languageSelectedState={languageSelectedState}
          isRightPanelOpen={isRightPanelOpen}
        />
      ) : (
        <div>
          <AudioPlayer
            ref={ref}
            handleTimeUpdate={handleTimeUpdate}
            onLoadedMetadata={handleLoadedMetadata}
            audioUrl={audioUrl}
            setIsVideoPlaying={setIsVideoPlaying}
          />
          {threeSecondLoopState && <LearningScreenLoopUI />}
          <div
            className={clsx(
              threeSecondLoopState ? 'flex w-full justify-between' : '',
            )}
          >
            {masterPlayComprehensive?.targetLang && (
              <p className='text-center font-bold text-xl text-blue-900  backdrop-blur-xs backdrop-brightness-75 p-1 m-1 rounded-lg'>
                {masterPlayComprehensive.targetLang}
              </p>
            )}
            {threeSecondLoopState && <LearningScreenLoopBtn />}
          </div>
        </div>
      )}
      {mediaDuration && !noTimelineEls ? (
        <TranscriptTimeline
          videoDuration={mediaDuration}
          words={words}
          sentences={sentences}
          snippets={snippetsWithDueStatusMemoized}
          onSelectSentence={(e) => console.log('## onSelectSentence', e)}
          onSelectWord={(e) => console.log('## onSelectWord', e)}
          onSelectSnippet={(e) => console.log('## onSelectSnippet', e)}
          firstTime={firstTime}
        />
      ) : null}
      {isRightPanelOpen && masterPlayComprehensive && (
        <TranscriptItemSecondary
          contentItem={masterPlayComprehensive}
          handleSaveWord={handleSaveWord}
          handleDeleteWordDataProvider={handleDeleteWordDataProvider}
          isBreakdownSentenceLoadingState={isBreakingDownSentenceArrState.includes(
            masterPlayComprehensive.id,
          )}
          languageSelectedState={languageSelectedState}
        />
      )}
      <KeyListener />
    </div>
  );
};

export default LearningScreenLeftSideContainer;
