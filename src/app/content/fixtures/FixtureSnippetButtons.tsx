'use client';

import { Button } from '@/components/ui/button';
import useLearningScreen from '@/app/LearningScreen/useLearningScreen';

/** Fixture-only stand-ins for the gamepad snippet gestures. */
const FixtureSnippetButtons = () => {
  const { handleLoopThis3Second, handleQuickSaveSnippet, sentenceSnippets } =
    useLearningScreen();

  return (
    <div
      data-testid='fixture-snippet-buttons'
      className='flex flex-wrap items-center justify-center gap-2'
    >
      <Button size='sm' variant='outline' onClick={handleLoopThis3Second}>
        3 s loop
      </Button>
      <Button size='sm' variant='outline' onClick={() => handleQuickSaveSnippet(false)}>
        Save 3 s
      </Button>
      <Button size='sm' variant='outline' onClick={() => handleQuickSaveSnippet(true)}>
        Save contracted
      </Button>
      <Button
        size='sm'
        variant='outline'
        disabled={!sentenceSnippets.canCreate}
        onPointerDown={sentenceSnippets.holdStart}
        onPointerUp={sentenceSnippets.holdEnd}
        onPointerLeave={() => sentenceSnippets.hold && sentenceSnippets.holdEnd()}
      >
        {sentenceSnippets.hold ? 'Release to end' : 'Hold: custom'}
      </Button>
      <Button
        size='sm'
        variant='outline'
        disabled={!sentenceSnippets.focused}
        onClick={() => void sentenceSnippets.save()}
      >
        Save custom
      </Button>
    </div>
  );
};

export default FixtureSnippetButtons;
