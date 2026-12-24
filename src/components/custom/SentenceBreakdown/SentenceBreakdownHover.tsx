import React, { useEffect, useRef, useState } from 'react';
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from '@/components/ui/hover-card';
import { Button } from '@/components/ui/button';
import { hiddenDefinitionStyle } from '@/app/hsk/hidden-hsk-levels';

const SentenceBreakdownHover = ({
  handleSaveFunc,
  surfaceForm,
  meaning,
  color,
  wordIsSaved,
  handleBreakdownSentence,
  sentenceId,
  definitionHidden = false,
  closeOnClick = false,
}) => {
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const openedByTouchRef = useRef(false);
  const lastTouchToggleAtRef = useRef(Number.NEGATIVE_INFINITY);
  const ignoreDismissUntilRef = useRef(0);
  // After a click the buttons stay away until the mouse leaves the word.
  const clickedRef = useRef(false);
  const triggerRef = useRef<HTMLSpanElement>(null);
  const placeholder = meaning === 'n/a';

  const handleDoubleClick = async () => {
    if (!handleBreakdownSentence) return;
    setLoading(true);
    try {
      await handleBreakdownSentence({ sentenceId, targetLang: surfaceForm });
    } finally {
      setLoading(false);
    }
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen && clickedRef.current) return;
    if (openedByTouchRef.current && !nextOpen) {
      return;
    }
    if (!nextOpen) {
      openedByTouchRef.current = false;
    }
    setOpen(nextOpen);
  };

  const handleTouchGesture = (event: { preventDefault: () => void }) => {
    event.preventDefault();

    const now =
      typeof performance !== 'undefined' ? performance.now() : Date.now();

    setOpen((currentlyOpen) => {
      if (currentlyOpen) {
        if (now - lastTouchToggleAtRef.current < 400) {
          return currentlyOpen;
        }
        openedByTouchRef.current = false;
        return false;
      }

      lastTouchToggleAtRef.current = now;
      ignoreDismissUntilRef.current = now + 400;
      openedByTouchRef.current = true;
      return true;
    });
  };

  const handleTriggerClick = () => {
    if (!closeOnClick || openedByTouchRef.current) return;
    clickedRef.current = true;
    setOpen(false);
  };

  const handleTriggerPointerDown = (event: React.PointerEvent) => {
    if (event.pointerType !== 'touch') return;
    handleTouchGesture(event);
  };

  const handleTriggerTouchStart = (event: React.TouchEvent) => {
    handleTouchGesture(event);
  };

  const handleSave = (isGoogle: boolean) => {
    openedByTouchRef.current = false;
    setOpen(false);
    handleSaveFunc(isGoogle, surfaceForm, meaning);
  };

  useEffect(() => {
    if (!open || !openedByTouchRef.current) return;

    const handleOutsidePointerDown = (event: PointerEvent) => {
      if (performance.now() < ignoreDismissUntilRef.current) return;
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (triggerRef.current?.contains(target)) return;
      if (
        target instanceof Element &&
        target.closest('[data-testid="sentence-breakdown-hover-content"]')
      ) {
        return;
      }
      openedByTouchRef.current = false;
      setOpen(false);
    };

    document.addEventListener('pointerdown', handleOutsidePointerDown, true);
    return () => {
      document.removeEventListener(
        'pointerdown',
        handleOutsidePointerDown,
        true,
      );
    };
  }, [open]);

  if (placeholder) {
    return (
      <span
        className={`text-black relative select-text shadow-md ${handleBreakdownSentence ? 'cursor-pointer' : ''} ${loading ? 'opacity-50' : ''}`}
        style={definitionHidden ? hiddenDefinitionStyle(color) : undefined}
        onDoubleClick={handleDoubleClick}
      >
        {surfaceForm}
        {loading && (
          <span
            className='absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none'
            aria-label='Loading'
          >
            <svg
              width='16'
              height='16'
              viewBox='0 0 16 16'
              fill='none'
              xmlns='http://www.w3.org/2000/svg'
              className='animate-spin'
            >
              <circle
                cx='8'
                cy='8'
                r='7'
                stroke='#888'
                strokeWidth='2'
                strokeDasharray='10 10'
                strokeLinecap='round'
              />
            </svg>
          </span>
        )}
      </span>
    );
  }
  return (
    <HoverCard open={open} onOpenChange={handleOpenChange}>
      <HoverCardTrigger
        asChild
        style={{
          textDecorationLine: wordIsSaved ? 'underline' : '',
        }}
      >
        <span
          ref={triggerRef}
          className='cursor-pointer'
          data-testid='sentence-breakdown-hover-trigger'
          style={
            definitionHidden
              ? hiddenDefinitionStyle(color, wordIsSaved)
              : { color }
          }
          onPointerDownCapture={handleTriggerPointerDown}
          onTouchStart={handleTriggerTouchStart}
          onClick={handleTriggerClick}
          onPointerLeave={() => {
            clickedRef.current = false;
          }}
        >
          {surfaceForm}
        </span>
      </HoverCardTrigger>
      <HoverCardContent
        className='w-fit p-2 flex gap-3'
        data-testid='sentence-breakdown-hover-content'
      >
        <Button
          data-testid='breakdown-save-word-deepseek-button'
          variant='secondary'
          size='icon'
          onClick={() => handleSave(false)}
        >
          <img src='/deepseek.png' alt='Deepseek logo' />
        </Button>

        <Button
          data-testid='breakdown-save-word-google-button'
          variant='secondary'
          size='icon'
          onClick={() => handleSave(true)}
        >
          <img src='/google.png' alt='Google logo' />
        </Button>
      </HoverCardContent>
    </HoverCard>
  );
};

export default SentenceBreakdownHover;
