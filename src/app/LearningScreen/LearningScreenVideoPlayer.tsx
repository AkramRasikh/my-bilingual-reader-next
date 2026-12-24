'use client';

import clsx from 'clsx';
import { useEffect, useRef, useState } from 'react';
import LearningScreenThreeSecondLoopEl from './LearningScreenThreeSecondLoopEl';
import LearningScreenReviewContentOnScreen from './LearningScreenReviewContentOnScreen';
import LearningScreenPlaybackCaptions from './LearningScreenPlaybackCaptions';
import LearningScreenOverlayWordRail from './LearningScreenOverlayWordRail';
import LearningScreenSnippetCoverageDot from './LearningScreenSnippetCoverageDot';
import useLearningScreen from './useLearningScreen';
import { LanguageEnum } from '../languages';
import {
  RotateCcw,
  Loader2,
  Maximize2,
  Pause,
  Play,
  Repeat2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { resetCaptionPosition, useCaptionPosition } from './captionPosition';
import { useCaptionTextSize } from './captionTextSize';
function formatPlaybackTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return '0:00';
  }
  const total = Math.floor(seconds);
  const s = total % 60;
  const m = Math.floor(total / 60) % 60;
  const h = Math.floor(total / 3600);
  const ss = s.toString().padStart(2, '0');
  if (h > 0) {
    return `${h}:${m.toString().padStart(2, '0')}:${ss}`;
  }
  return `${m}:${ss}`;
}

type LearningScreenVideoPlayerProps = {
  url: string;
  languageSelectedState: LanguageEnum;
  isRightPanelOpen: boolean;
};

function CaptionPositionReset() {
  const { x, y } = useCaptionPosition();
  return (
    <Button
      type='button'
      size='icon'
      variant='ghost'
      className='size-6 rounded-full bg-black/55 text-white hover:bg-black/70 hover:text-white'
      aria-label='Reset caption position'
      title='Reset caption position'
      disabled={!x && !y}
      onClick={resetCaptionPosition}
    >
      <RotateCcw className='size-3.5' />
    </Button>
  );
}

function CaptionTextSizeControl({
  percent,
  step,
  canGrow,
  canShrink,
}: ReturnType<typeof useCaptionTextSize>) {
  return (
    <div
      data-testid='caption-text-size-control'
      className='pointer-events-auto flex flex-col items-center rounded-full bg-black/55 py-0.5'
    >
      <Button
        type='button'
        size='icon'
        variant='ghost'
        className='size-6 text-xs text-white hover:bg-white/10'
        aria-label='Larger caption text'
        disabled={!canGrow}
        onClick={() => step(1)}
      >
        A+
      </Button>
      <span
        data-testid='caption-text-size-percent'
        className='text-[10px] leading-none text-white tabular-nums'
      >
        {percent}
      </span>
      <Button
        type='button'
        size='icon'
        variant='ghost'
        className='size-6 text-xs text-white hover:bg-white/10'
        aria-label='Smaller caption text'
        disabled={!canShrink}
        onClick={() => step(-1)}
      >
        A−
      </Button>
    </div>
  );
}

const LearningScreenVideoPlayer = ({
  url,
  languageSelectedState,
  isRightPanelOpen,
}: LearningScreenVideoPlayerProps) => {
  const {
    ref,
    handleTimeUpdate,
    handleLoadedMetadata,
    setIsVideoPlaying,
    threeSecondLoopState,
    handleSaveSnippet,
    overlappingTextMemoized,
    isSavedLoopPlayingState,
    isVideoPlaying,
    setThreeSecondLoopState,
    currentTime,
    mediaDuration,
    loopTranscriptState,
  } = useLearningScreen();

  const [isLoadingSaveSnippetState, setIsLoadingSaveSnippetState] =
    useState(false);
  const [highlightedTextFocusLoopState, setHighlightedTextFocusLoopState] =
    useState('');
  const [muted, setMuted] = useState(false);
  const captionTextSize = useCaptionTextSize();

  const masterTextRef = useRef<HTMLParagraphElement | null>(null);
  const playerRef = useRef<HTMLDivElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const videoRef = ref as React.RefObject<HTMLVideoElement | null>;

  useEffect(() => {
    const handleSelectionEnd = () => {
      const selection = window.getSelection();
      const selectedText = selection?.toString().trim();

      const anchorNode = selection?.anchorNode;
      if (!anchorNode || !masterTextRef.current?.contains(anchorNode)) return;

      setHighlightedTextFocusLoopState(selectedText || '');
    };

    document.addEventListener('mouseup', handleSelectionEnd);
    document.addEventListener('touchend', handleSelectionEnd);

    return () => {
      document.removeEventListener('mouseup', handleSelectionEnd);
      document.removeEventListener('touchend', handleSelectionEnd);
    };
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handlePlay = () => setIsVideoPlaying(true);
    const handlePause = () => setIsVideoPlaying(false);
    const syncMuted = () => setMuted(video.muted);

    video.addEventListener('play', handlePlay);
    video.addEventListener('pause', handlePause);
    video.addEventListener('volumechange', syncMuted);
    setMuted(video.muted);

    return () => {
      video.removeEventListener('play', handlePlay);
      video.removeEventListener('pause', handlePause);
      video.removeEventListener('volumechange', syncMuted);
    };
  }, [setIsVideoPlaying, videoRef, url]);

  useEffect(() => {
    const update = () =>
      setIsFullscreen(
        Boolean(playerRef.current) &&
          document.fullscreenElement === playerRef.current,
      );
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);

  const togglePlayPause = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      void video.play();
    } else {
      video.pause();
    }
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setMuted(video.muted);
  };

  // The whole player goes fullscreen, not just the video, so that captions and
  // controls stay visible. The same button leaves it again.
  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
      return;
    }
    playerRef.current?.requestFullscreen?.().catch((error) => {
      console.warn('Fullscreen refused', error);
    });
  };

  const handleSeek = (values: number[]) => {
    const next = values[0];
    const video = videoRef.current;
    if (!video || mediaDuration == null || !Number.isFinite(next)) return;
    video.currentTime = Math.min(Math.max(0, next), mediaDuration);
    handleTimeUpdate();
  };

  const handleSaveSnippetFlow = async () => {
    if (!handleSaveSnippet || !overlappingTextMemoized) return;

    try {
      setIsLoadingSaveSnippetState(true);
      await handleSaveSnippet({
        ...overlappingTextMemoized,
        focusedText: highlightedTextFocusLoopState,
      });
    } finally {
      setHighlightedTextFocusLoopState('');
      setIsLoadingSaveSnippetState(false);
    }
  };

  const isLooping = Boolean(threeSecondLoopState);
  const isLoopingSaved = isLooping && isSavedLoopPlayingState;
  const sentenceLoopCount = loopTranscriptState?.length ?? 0;
  const durationForSlider = mediaDuration && mediaDuration > 0 ? mediaDuration : 1;
  const scrubberValue = Math.min(currentTime, durationForSlider);

  return (
    <div className='flex items-stretch gap-1.5'>
      <div className='flex shrink-0 flex-col items-center justify-center gap-2 pb-[45px]'>
        <CaptionPositionReset />
        <CaptionTextSizeControl {...captionTextSize} />
      </div>
      <div
        ref={playerRef}
        className={clsx(
          'relative flex min-w-0 flex-1 flex-col overflow-hidden',
          isFullscreen ? 'bg-black' : 'rounded-lg shadow-lg',
        )}
      >
      <div
        data-video-area
        className={clsx('relative w-full', isFullscreen && 'min-h-0 flex-1')}
        style={
          {
            '--caption-scale': captionTextSize.percent / 100,
          } as React.CSSProperties
        }
      >
        <video
          ref={videoRef}
          src={url}
          className={clsx(
            'm-auto block w-full cursor-pointer',
            isFullscreen && 'h-full object-contain',
          )}
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleLoadedMetadata}
          onClick={togglePlayPause}
          playsInline
        >
          Your browser does not support the video tag.
        </video>

        {isLooping && !isSavedLoopPlayingState ? (
          <div className='absolute top-0 left-0 w-full rounded-t-lg px-4 py-2 text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]'>
            <div className='text-center'>
              <LearningScreenThreeSecondLoopEl
                overlappingTextMemoized={overlappingTextMemoized}
                masterTextRef={masterTextRef}
                showSaveSnippetButton={Boolean(handleSaveSnippet)}
                isLoadingSaveSnippetState={isLoadingSaveSnippetState}
                highlightedTextFocusLoopState={highlightedTextFocusLoopState}
                onSaveSnippetClick={handleSaveSnippetFlow}
                saveFromGamepad={!isRightPanelOpen}
                onSaveFocusedText={async (focusedText) => {
                  if (!handleSaveSnippet || !overlappingTextMemoized) return;
                  setIsLoadingSaveSnippetState(true);
                  try {
                    await handleSaveSnippet({
                      ...overlappingTextMemoized,
                      focusedText,
                    });
                  } finally {
                    setIsLoadingSaveSnippetState(false);
                  }
                }}
                languageSelectedState={languageSelectedState}
              />
            </div>
          </div>
        ) : null}
        {isLoopingSaved || sentenceLoopCount > 0 ? (
          <div className='pointer-events-none absolute top-0 left-0 z-30 flex items-center gap-1 px-4 py-2 text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]'>
            {isLoopingSaved ? (
              <Button
                size='icon'
                variant='ghost'
                className='pointer-events-auto my-auto h-8 w-8 rounded-full bg-transparent'
                onClick={() => setThreeSecondLoopState(null)}
              >
                <Loader2
                  className={clsx(
                    isVideoPlaying ? 'animate-spin' : '',
                    'text-amber-600',
                  )}
                />
              </Button>
            ) : null}
            {sentenceLoopCount > 0 ? (
              <div
                data-testid='learning-screen-sentence-loop-indicator'
                className={`flex items-center gap-0.5${isLoopingSaved ? '' : ' ml-[15px]'}`}
              >
                <Repeat2
                  className={clsx(
                    'size-3.5 shrink-0',
                    isVideoPlaying ? 'animate-spin' : '',
                  )}
                />
                <span
                  data-testid='learning-screen-sentence-loop-count'
                  className='text-[11px] font-semibold tabular-nums leading-none'
                >
                  {sentenceLoopCount}
                </span>
              </div>
            ) : null}
          </div>
        ) : null}
        <LearningScreenReviewContentOnScreen
          isRightPanelOpen={isRightPanelOpen}
        />
        <LearningScreenPlaybackCaptions />
        <LearningScreenOverlayWordRail
          languageSelectedState={languageSelectedState}
        />
        <LearningScreenSnippetCoverageDot />
      </div>

      <div className='flex w-full min-w-0 items-center gap-2 border-t border-white/10 bg-zinc-950/95 px-2 py-1.5 text-white'>
        <Button
          type='button'
          size='icon'
          variant='ghost'
          className='size-8 shrink-0 text-white hover:bg-white/10'
          onClick={togglePlayPause}
          aria-label={isVideoPlaying ? 'Pause' : 'Play'}
        >
          {isVideoPlaying ? (
            <Pause className='size-4' />
          ) : (
            <Play className='size-4' />
          )}
        </Button>
        <span className='shrink-0 tabular-nums text-[11px] text-zinc-300'>
          {formatPlaybackTime(currentTime)}
        </span>
        <Slider
          className='min-w-0 flex-1 py-2 [&_[data-slot=slider-track]]:bg-white/20 [&_[data-slot=slider-range]]:bg-white'
          min={0}
          max={durationForSlider}
          step={0.05}
          value={[scrubberValue]}
          onValueChange={handleSeek}
          disabled={!mediaDuration}
          aria-label='Seek'
        />
        <span className='shrink-0 tabular-nums text-[11px] text-zinc-300'>
          {formatPlaybackTime(mediaDuration ?? 0)}
        </span>
        <Button
          type='button'
          size='icon'
          variant='ghost'
          className='size-8 shrink-0 text-white hover:bg-white/10'
          onClick={toggleMute}
          aria-label={muted ? 'Unmute' : 'Mute'}
        >
          {muted ? (
            <VolumeX className='size-4' />
          ) : (
            <Volume2 className='size-4' />
          )}
        </Button>
        <Button
          type='button'
          size='icon'
          variant='ghost'
          className='size-8 shrink-0 text-white hover:bg-white/10'
          onClick={toggleFullscreen}
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
        >
          <Maximize2 className='size-4' />
        </Button>
      </div>
      </div>
    </div>
  );
};

export default LearningScreenVideoPlayer;
