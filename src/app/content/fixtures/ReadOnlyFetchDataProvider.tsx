'use client';

import { ReactNode, useMemo } from 'react';
import {
  FetchDataContext,
  FetchDataContextTypes,
  useFetchData,
} from '@/app/Providers/FetchDataProvider';

const NOT_SAVED = 'Fixture mode: nothing is saved';

/**
 * Re-provides the app's data context with every write (Firebase calls,
 * breakdown requests, deletes, local cache dispatches) replaced by a no-op
 * that shows a toast. Reads (words, language, toasts) pass through, so the
 * learning screen runs normally against fixture content.
 */
export const ReadOnlyFetchDataProvider = ({
  children,
}: {
  children: ReactNode;
}) => {
  const parent = useFetchData();
  const { setToastMessageState } = parent;

  const value = useMemo<FetchDataContextTypes>(() => {
    const blocked = (result?: unknown) => () => {
      setToastMessageState(NOT_SAVED);
      return result as never;
    };
    const blockedAsync = (result?: unknown) => async () => {
      setToastMessageState(NOT_SAVED);
      return result as never;
    };
    return {
      ...parent,
      dispatchSentences: () => {},
      dispatchContent: () => {},
      dispatchWords: () => {},
      breakdownSentence: blockedAsync(),
      sentenceReviewBulk: blockedAsync(),
      updateContentMetaData: blockedAsync(),
      handleSaveWord: blockedAsync(false),
      handleDeleteWordDataProvider: blockedAsync(false),
      updateWordDataProvider: blockedAsync(false),
      updateSentenceData: blocked(false),
      addImageDataProvider: blockedAsync(),
      deleteContent: blockedAsync(),
      deleteVideo: blockedAsync(false),
      deleteNetflixMedia: blockedAsync(false),
      adhocSentenceCustomWord: blockedAsync(),
      handleSaveSnippetFetchProvider: blockedAsync(false),
      handleDeleteSnippetFetchProvider: blockedAsync(),
    };
  }, [parent, setToastMessageState]);

  return (
    <FetchDataContext.Provider value={value}>
      {children}
    </FetchDataContext.Provider>
  );
};
