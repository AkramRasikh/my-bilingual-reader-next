'use client';

import clsx from 'clsx';
import { Snippet } from '@/app/types/content-types';

/**
 * A custom snippet under review: its text with the focus marked (solid for a
 * person-chosen focusedText, dashed for a suggested one), then its English.
 */
const CustomSnippetReviewText = ({
  snippet,
  variant,
  showEnglish = true,
}: {
  snippet: Snippet;
  variant: 'overlay' | 'card';
  showEnglish?: boolean;
}) => {
  const text = snippet.targetLang ?? '';
  const focus = snippet.focusedText || snippet.suggestedFocusText || '';
  const isHumanSet = Boolean(snippet.focusedText);
  const index = focus ? text.indexOf(focus) : -1;

  return (
    <span
      data-testid={`custom-snippet-review-text-${snippet.id}`}
      className={clsx(
        'flex flex-col items-center gap-0.5 text-center',
        variant === 'overlay' ? 'text-white' : 'text-gray-900',
      )}
    >
      <span className='text-sm font-medium leading-tight'>
        {index >= 0 ? (
          <>
            {text.slice(0, index)}
            <span
              data-testid='custom-snippet-review-focus'
              data-focus={isHumanSet ? 'human' : 'suggested'}
              className={clsx(
                'underline underline-offset-4',
                isHumanSet ? 'decoration-solid' : 'decoration-dashed',
              )}
            >
              {focus}
            </span>
            {text.slice(index + focus.length)}
          </>
        ) : (
          text
        )}
      </span>
      {showEnglish && snippet.baseLang ? (
        <span
          className={clsx(
            'text-xs',
            variant === 'overlay' ? 'text-white/80' : 'text-gray-600',
          )}
        >
          {snippet.baseLang}
        </span>
      ) : null}
    </span>
  );
};

export default CustomSnippetReviewText;
