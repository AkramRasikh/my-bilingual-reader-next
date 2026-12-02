'use client';

import clsx from 'clsx';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import useLearningScreen from './useLearningScreen';
import { isDueCheck } from '@/utils/is-due-check';
import { filterWordsForCustomSnippetReview } from './hooks/useComprehensiveReviewModeData';

const filters = [
  {
    id: 'closed-panel-words-toggle',
    label: 'Words in review',
    emoji: '🔤',
    countKey: 'words',
  },
  {
    id: 'closed-panel-sentences-toggle',
    label: 'Sentences in review',
    emoji: '📝',
    countKey: 'sentences',
  },
  {
    id: 'closed-panel-snippets-toggle',
    label: 'Snippets in review',
    emoji: '✂️',
    countKey: 'snippets',
  },
  {
    id: 'closed-panel-custom-snippets-toggle',
    label: 'Custom snippets in review',
    emoji: '🎞️',
    countKey: 'customSnippets',
  },
] as const;

const LearningScreenClosedPanelReviewFilters = () => {
  const {
    enableWordReviewState,
    setEnableWordReviewState,
    enableTranscriptReviewState,
    setEnableTranscriptReviewState,
    enableSnippetReviewState,
    setEnableSnippetReviewState,
    postWordsMemoized,
    postSentencesMemoized,
    postSnippetsMemoized,
    isInReviewMode,
    setIsInReviewMode,
    sentencesNeedReview,
    contentMetaWordMemoized,
    contentSnippets,
    onlyCustomSnippetWordsState,
    setOnlyCustomSnippetWordsState,
    sentenceSnippetRecords,
    postCustomSnippetsMemoized,
    dueCustomSnippetsCount,
    enableCustomSnippetReviewState,
    setEnableCustomSnippetReviewState,
  } = useLearningScreen();

  // Words inside a custom snippet: in this review window / due overall.
  // Filtering is idempotent, so this holds whether the toggle is on or off.
  const customSnippetWordCounts = {
    inWindow: filterWordsForCustomSnippetReview(
      postWordsMemoized,
      sentenceSnippetRecords,
      true,
    ).length,
    due: filterWordsForCustomSnippetReview(
      contentMetaWordMemoized,
      sentenceSnippetRecords,
      true,
    ).length,
  };

  const counts = {
    words: postWordsMemoized.length,
    sentences: postSentencesMemoized.length,
    snippets: postSnippetsMemoized.length,
    customSnippets: postCustomSnippetsMemoized.length,
  };

  const now = new Date();
  // Total due right now for this content, regardless of the review window.
  const dueTotals = {
    words: contentMetaWordMemoized.length,
    sentences: sentencesNeedReview,
    snippets: contentSnippets.filter((item) => isDueCheck(item, now)).length,
    customSnippets: dueCustomSnippetsCount,
  };

  const checked = {
    words: enableWordReviewState,
    sentences: enableTranscriptReviewState,
    snippets: enableSnippetReviewState,
    customSnippets: enableCustomSnippetReviewState,
  };

  const setChecked = {
    words: setEnableWordReviewState,
    sentences: setEnableTranscriptReviewState,
    snippets: setEnableSnippetReviewState,
    customSnippets: setEnableCustomSnippetReviewState,
  };

  return (
    <div
      className='flex flex-col items-center gap-2'
      data-testid='closed-panel-review-filters'
    >
      <div
        data-testid='closed-panel-review-mode'
        data-review-mode={isInReviewMode ? 'on' : 'off'}
        className='flex items-center gap-1.5'
      >
        <Label
          htmlFor='closed-panel-review-switch'
          className='cursor-pointer text-xs font-medium leading-none'
        >
          📚
        </Label>
        <Switch
          id='closed-panel-review-switch'
          data-testid='closed-panel-review-switch'
          aria-label='Review mode'
          checked={isInReviewMode}
          onCheckedChange={setIsInReviewMode}
        />
      </div>
      <div
        className={clsx(
          'flex flex-col items-start gap-2',
          isInReviewMode ? 'opacity-100' : 'opacity-40',
        )}
      >
        {filters.map((filter) => (
          <div key={filter.id} className='flex flex-col items-start gap-2'>
            <div className='flex items-center gap-2'>
              <Checkbox
                id={filter.id}
                data-testid={filter.id}
                checked={checked[filter.countKey]}
                disabled={!isInReviewMode}
                onCheckedChange={(value) =>
                  setChecked[filter.countKey](value === true)
                }
              />
              <Label
                htmlFor={filter.id}
                className={clsx(
                  'text-xs font-medium',
                  isInReviewMode ? 'cursor-pointer' : 'cursor-not-allowed',
                )}
              >
                {filter.emoji} ({counts[filter.countKey]}/{dueTotals[filter.countKey]})
                <span className='sr-only'> {filter.label}</span>
              </Label>
            </div>
            {filter.countKey === 'words' && enableWordReviewState ? (
              <div className='flex items-center gap-2 pl-4'>
                <Checkbox
                  id='closed-panel-custom-snippet-words-toggle'
                  data-testid='closed-panel-custom-snippet-words-toggle'
                  checked={onlyCustomSnippetWordsState}
                  disabled={!isInReviewMode}
                  onCheckedChange={(value) =>
                    setOnlyCustomSnippetWordsState(value === true)
                  }
                />
                <Label
                  htmlFor='closed-panel-custom-snippet-words-toggle'
                  className={clsx(
                    'text-[10px] font-medium',
                    isInReviewMode ? 'cursor-pointer' : 'cursor-not-allowed',
                  )}
                >
                  {`↳ from ✂️ (${customSnippetWordCounts.inWindow}/${customSnippetWordCounts.due})`}
                </Label>
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
};

export default LearningScreenClosedPanelReviewFilters;
