'use client';

import { Button } from '@/components/ui/button';
import useLearningScreen from '@/app/LearningScreen/useLearningScreen';
import { getSnippetTimeRange } from '@/app/LearningScreen/learning-screen-review-time-range';
import { isSentenceSnippet } from '@/app/LearningScreen/sentence-snippets/sentence-snippet-utils';
import { splitTextByWords } from '@/app/LearningScreen/utils/precise-timing';
import { Snippet } from '@/app/types/content-types';

const rangeOf = (snippet: Snippet) =>
  isSentenceSnippet(snippet) &&
  typeof snippet.start === 'number' &&
  typeof snippet.end === 'number'
    ? { start: snippet.start, end: snippet.end }
    : (({ startTime, endTime }) => ({ start: startTime, end: endTime }))(
        getSnippetTimeRange(snippet),
      );

const kindOf = (snippet: Snippet) =>
  isSentenceSnippet(snippet)
    ? 'Custom'
    : snippet.isContracted
      ? 'Contracted'
      : '3 s';

/**
 * Fixture-only check of each snippet's audio-to-text coverage: the words of
 * every line the range touches, by their own timings. Solid: wholly inside.
 * Faded: cut by an edge. Grey: outside.
 */
const FixtureSnippetList = () => {
  const {
    selectedContentState,
    formattedTranscriptState,
    sentenceSnippets,
    handleDeleteSnippet,
  } = useLearningScreen();
  const snippets = [...(selectedContentState.snippets ?? [])].sort(
    (a, b) => rangeOf(a).start - rangeOf(b).start,
  );

  if (snippets.length === 0) {
    return (
      <p className='text-center text-sm text-gray-500'>No snippets yet.</p>
    );
  }

  return (
    <ul data-testid='fixture-snippet-list' className='mx-auto max-w-3xl space-y-2'>
      {snippets.map((snippet) => {
        const { start, end } = rangeOf(snippet);
        const lines = formattedTranscriptState.filter(
          (line) => line.time < end && (line.endTime ?? line.time) > start,
        );
        const focus = snippet.focusedText || snippet.suggestedFocusText;
        return (
          <li
            key={snippet.id}
            data-testid='fixture-snippet'
            className='rounded border bg-white p-2 text-sm'
          >
            <div className='flex items-center gap-2'>
              <span className='font-semibold'>{kindOf(snippet)}</span>
              <span className='tabular-nums text-gray-600'>
                {start.toFixed(3)}–{end.toFixed(3)} s
              </span>
              <span className='ml-auto flex gap-1'>
                <Button
                  size='sm'
                  variant='outline'
                  onClick={() => sentenceSnippets.playRangeOnce(start, end)}
                >
                  ▶ Play
                </Button>
                <Button
                  size='sm'
                  variant='outline'
                  onClick={() => void handleDeleteSnippet(snippet.id)}
                >
                  Delete
                </Button>
              </span>
            </div>
            <p className='mt-1 text-lg leading-snug'>
              {lines.map((line) => (
                <span key={line.id} className='mr-2'>
                  {splitTextByWords(line.targetLang, line.vocab ?? []).map(
                    (run, index) => {
                      const word =
                        run.wordIndex === null ? null : line.vocab![run.wordIndex];
                      const hasTimes =
                        typeof word?.time === 'number' &&
                        typeof word?.endTime === 'number';
                      const inside =
                        hasTimes && word!.time! >= start && word!.endTime! <= end;
                      const cut =
                        hasTimes && !inside && word!.time! < end && word!.endTime! > start;
                      return (
                        <span
                          key={index}
                          data-coverage={inside ? 'inside' : cut ? 'cut' : 'outside'}
                          title={
                            hasTimes
                              ? `${word!.time!.toFixed(3)}–${word!.endTime!.toFixed(3)}`
                              : undefined
                          }
                          className={
                            inside
                              ? 'rounded bg-emerald-200 text-black'
                              : cut
                                ? 'rounded bg-amber-100 text-amber-700/70'
                                : 'text-gray-400'
                          }
                        >
                          {run.text}
                        </span>
                      );
                    },
                  )}
                </span>
              ))}
            </p>
            {focus ? (
              <p className='text-xs text-gray-600'>Saved focus: {focus}</p>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
};

export default FixtureSnippetList;
