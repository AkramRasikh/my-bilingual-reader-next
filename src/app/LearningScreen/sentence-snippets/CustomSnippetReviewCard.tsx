'use client';

import { useEffect, useRef } from 'react';
import clsx from 'clsx';
import { Pause, Repeat } from 'lucide-react';
import { Button } from '@/components/ui/button';
import ReviewSRSToggles from '@/components/custom/ReviewSRSToggles';
import {
  getButtonMap,
  isGamepadButtonHeld,
} from '@/app/LearningScreen/experimental/gamepadButtonMap';
import { Snippet } from '@/app/types/content-types';
import useLearningScreen from '../useLearningScreen';
import CustomSnippetReviewText from './CustomSnippetReviewText';
import { sentenceSnippetGamepadBridge } from './sentence-snippet-gamepad-bridge';

/**
 * A custom snippet under review in the side panel. The button (or B on the
 * pad while it is the current review item) loops its start..end; pressing
 * again pauses. The grade buttons update its reviewData.
 */
const CustomSnippetReviewCard = ({
  snippet,
  isReadyForQuickReview,
}: {
  snippet: Snippet;
  isReadyForQuickReview: boolean;
}) => {
  const {
    sentenceSnippets,
    rangeLoopState,
    isVideoPlaying,
    handlePause,
    handleReviewCustomSnippet,
  } = useLearningScreen();

  const isLoopingThis = rangeLoopState?.clipId === snippet.id;
  const isPlayingThis = isLoopingThis && isVideoPlaying;

  const handleToggleLoop = () => {
    if (isPlayingThis) {
      handlePause();
      return;
    }
    if (typeof snippet.start !== 'number' || typeof snippet.end !== 'number') {
      return;
    }
    sentenceSnippets.loopForReviewItem(snippet.id, {
      start: snippet.start,
      end: snippet.end,
      snippetId: snippet.id,
    });
  };

  const toggleRef = useRef(handleToggleLoop);
  toggleRef.current = handleToggleLoop;

  useEffect(() => {
    if (!isReadyForQuickReview) return;
    let bWasDown = false;
    const intervalId = window.setInterval(() => {
      const pad = navigator.getGamepads?.()
        ? Array.from(navigator.getGamepads()).find((item) => item != null)
        : null;
      if (!pad) {
        bWasDown = false;
        return;
      }
      const map = getButtonMap(pad);
      const bDown =
        Boolean(pad.buttons[map.B_BTN]?.pressed) &&
        !isGamepadButtonHeld(pad.buttons, map.L2_BTN) &&
        !isGamepadButtonHeld(pad.buttons, map.R1_BTN);
      if (bDown && !bWasDown && !sentenceSnippetGamepadBridge.shouldIgnoreB()) {
        toggleRef.current();
      }
      bWasDown = bDown;
    }, 100);
    return () => window.clearInterval(intervalId);
  }, [isReadyForQuickReview]);

  return (
    <div
      data-testid={`custom-snippet-review-card-${snippet.id}`}
      className={clsx(
        'flex min-w-0 flex-col items-center gap-1 rounded-lg border p-2',
        isReadyForQuickReview && 'border-amber-400',
      )}
    >
      <div className='flex w-full items-start gap-2'>
        <Button
          variant='ghost'
          size='icon'
          aria-label={isPlayingThis ? 'Pause custom snippet' : 'Loop custom snippet'}
          data-testid={`custom-snippet-review-loop-${snippet.id}`}
          onClick={handleToggleLoop}
        >
          {isPlayingThis ? <Pause /> : <Repeat />}
        </Button>
        <div className='min-w-0 flex-1'>
          <CustomSnippetReviewText snippet={snippet} variant='card' />
        </div>
      </div>
      <ReviewSRSToggles
        isSnippet
        isVocab={false}
        contentItem={snippet}
        handleReviewFunc={handleReviewCustomSnippet}
        isReadyForQuickReview={isReadyForQuickReview}
      />
    </div>
  );
};

export default CustomSnippetReviewCard;
