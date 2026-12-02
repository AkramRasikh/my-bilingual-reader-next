import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Minus, Plus } from 'lucide-react';
import { Switch } from '@/components/ui/switch';

interface ReviewTypeTogglesProps {
  enableWordReviewState?: boolean;
  setEnableWordReviewState?: (value: boolean) => void;
  enableTranscriptReviewState?: boolean;
  setEnableTranscriptReviewState?: (value: boolean) => void;
  enableSnippetReviewState?: boolean;
  setEnableSnippetReviewState?: (value: boolean) => void;
  wordsCount?: number;
  sentencesCount?: number;
  snippetsCount?: number;
  reviewIntervalState?: number;
  setReviewIntervalState?: (value: number) => void;
  isInReviewMode?: boolean;
  setIsInReviewMode?: (value: boolean) => void;
  onlyCustomSnippetWordsState?: boolean;
  setOnlyCustomSnippetWordsState?: (value: boolean) => void;
  /** Words inside a custom snippet: in this review window / due overall. */
  customSnippetWordCounts?: { inWindow: number; due: number };
  /** Custom snippets (saved with reviewData) as their own review type. */
  enableCustomSnippetReviewState?: boolean;
  setEnableCustomSnippetReviewState?: (value: boolean) => void;
  customSnippetsCount?: number;
}

const ReviewTypeToggles = ({
  enableWordReviewState = false,
  setEnableWordReviewState = () => { },
  enableTranscriptReviewState = false,
  setEnableTranscriptReviewState = () => { },
  enableSnippetReviewState = false,
  setEnableSnippetReviewState = () => { },
  wordsCount = 0,
  sentencesCount = 0,
  snippetsCount = 0,
  reviewIntervalState = 30,
  setReviewIntervalState = () => { },
  isInReviewMode = false,
  setIsInReviewMode = () => { },
  onlyCustomSnippetWordsState = false,
  setOnlyCustomSnippetWordsState = () => { },
  customSnippetWordCounts,
  enableCustomSnippetReviewState = false,
  setEnableCustomSnippetReviewState = () => { },
  customSnippetsCount = 0,
}: ReviewTypeTogglesProps) => {
  const handleDecrement = () => {
    if (reviewIntervalState > 30) {
      setReviewIntervalState(reviewIntervalState - 30);
    }
  };

  const handleIncrement = () => {
    if (reviewIntervalState < 210) {
      setReviewIntervalState(reviewIntervalState + 30);
    }
  };

  // When not in review mode, hardcode counts to 0 and disable checkboxes
  const displayWordsCount = isInReviewMode ? wordsCount : 0;
  const displaySentencesCount = isInReviewMode ? sentencesCount : 0;
  const displaySnippetsCount = isInReviewMode ? snippetsCount : 0;
  const checkboxesDisabled = !isInReviewMode;

  return (
    <div className='mx-2 flex min-w-0 flex-wrap items-center justify-center gap-2 border-b py-1'>
      <div className='p-1 flex justify-center gap-4'>
        <div className='flex gap-2 my-auto'>
          <Label data-testid='review-label' aria-label='Review'>
            📚
          </Label>
          <Switch
            checked={isInReviewMode}
            onCheckedChange={setIsInReviewMode}
            data-testid='review-switch'
          />
        </div>
      </div>
      <div className='my-auto flex min-w-0 flex-wrap items-center justify-center gap-3'>
        <div className='flex flex-col items-start gap-1'>
          <div className='flex items-center gap-2'>
            <Checkbox
              id='words-toggle'
              data-testid='words-toggle'
              checked={checkboxesDisabled ? false : enableWordReviewState}
              onCheckedChange={setEnableWordReviewState}
              disabled={checkboxesDisabled}
            />
            <Label
              htmlFor='words-toggle'
              data-testid='words-toggle-label'
              className='text-xs font-medium cursor-pointer'
            >
              🔤 ({displayWordsCount})
            </Label>
          </div>
          {!checkboxesDisabled && enableWordReviewState ? (
            <div className='flex items-center gap-2 pl-1'>
              <Checkbox
                id='custom-snippet-words-toggle'
                data-testid='custom-snippet-words-toggle'
                checked={onlyCustomSnippetWordsState}
                onCheckedChange={(value) =>
                  setOnlyCustomSnippetWordsState(value === true)
                }
              />
              <Label
                htmlFor='custom-snippet-words-toggle'
                className='text-[10px] font-medium cursor-pointer'
              >
                from ✂️
                {customSnippetWordCounts
                  ? ` (${customSnippetWordCounts.inWindow}/${customSnippetWordCounts.due})`
                  : null}
              </Label>
            </div>
          ) : null}
        </div>
        <div className='flex items-center gap-2'>
          <Checkbox
            id='sentences-toggle'
            data-testid='sentences-toggle'
            checked={checkboxesDisabled ? false : enableTranscriptReviewState}
            onCheckedChange={setEnableTranscriptReviewState}
            disabled={checkboxesDisabled}
          />
          <Label
            htmlFor='sentences-toggle'
            data-testid='sentences-toggle-label'
            className='text-xs font-medium cursor-pointer'
          >
            📝 ({displaySentencesCount})
          </Label>
        </div>
        <div className='flex items-center gap-2'>
          <Checkbox
            id='snippets-toggle'
            data-testid='snippets-toggle'
            checked={checkboxesDisabled ? false : enableSnippetReviewState}
            onCheckedChange={setEnableSnippetReviewState}
            disabled={checkboxesDisabled}
          />
          <Label
            htmlFor='snippets-toggle'
            data-testid='snippets-toggle-label'
            className='text-xs font-medium cursor-pointer'
          >
            ✂️ ({displaySnippetsCount})
          </Label>
        </div>
        <div className='flex items-center gap-2'>
          <Checkbox
            id='custom-snippets-toggle'
            data-testid='custom-snippets-toggle'
            checked={checkboxesDisabled ? false : enableCustomSnippetReviewState}
            onCheckedChange={(value) =>
              setEnableCustomSnippetReviewState(value === true)
            }
            disabled={checkboxesDisabled}
          />
          <Label
            htmlFor='custom-snippets-toggle'
            data-testid='custom-snippets-toggle-label'
            className='text-xs font-medium cursor-pointer'
          >
            🎞️ ({checkboxesDisabled ? 0 : customSnippetsCount})
          </Label>
        </div>
        <div className='flex items-center gap-0.5 rounded-md border px-1 py-0.5'>
          <Button
            variant='ghost'
            size='icon'
            className='size-5'
            onClick={handleDecrement}
            disabled={!isInReviewMode || reviewIntervalState <= 30}
            data-testid='review-interval-decrement'
          >
            <Minus className='size-3' />
          </Button>
          <span
            className='min-w-7 text-center text-[10px] font-medium tabular-nums'
            data-testid='review-interval-count'
          >
            {reviewIntervalState}s
          </span>
          <Button
            variant='ghost'
            size='icon'
            className='size-5'
            onClick={handleIncrement}
            disabled={!isInReviewMode || reviewIntervalState >= 210}
            data-testid='review-interval-increment'
          >
            <Plus className='size-3' />
          </Button>
        </div>
      </div>
    </div>
  );
};

export default ReviewTypeToggles;
