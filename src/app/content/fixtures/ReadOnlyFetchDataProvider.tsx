'use client';

import { ReactNode, useMemo } from 'react';
import { Snippet } from '@/app/types/content-types';
import {
  FetchDataContext,
  FetchDataContextTypes,
  useFetchData,
} from '@/app/Providers/FetchDataProvider';

const NOT_SAVED = 'Fixture mode: nothing is saved';

/** Keeps fixture snippets locally instead of in Firebase. */
export type FixtureSnippetStore = {
  save: (snippet: Snippet, isUpdate?: boolean) => void;
  remove: (snippetId: string) => void;
};

/**
 * Re-provides the app's data context with every write (Firebase calls,
 * breakdown requests, deletes, local cache dispatches) replaced by a no-op
 * that shows a toast. Reads (words, language, toasts) pass through, so the
 * learning screen runs normally against fixture content. Snippet saves and
 * deletes go to `snippetStore` when one is given.
 */
export const ReadOnlyFetchDataProvider = ({
  children,
  snippetStore,
}: {
  children: ReactNode;
  snippetStore?: FixtureSnippetStore;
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
      handleSaveSnippetFetchProvider: snippetStore
        ? async ({ snippetData, isUpdate }) => {
            snippetStore.save(snippetData, isUpdate);
            setToastMessageState('Snippet saved locally ✂️');
            return true;
          }
        : blockedAsync(false),
      handleDeleteSnippetFetchProvider: snippetStore
        ? async ({ snippetId }) => {
            snippetStore.remove(snippetId);
            setToastMessageState('Snippet deleted locally ✂️');
          }
        : blockedAsync(),
    };
  }, [parent, setToastMessageState, snippetStore]);

  return (
    <FetchDataContext.Provider value={value}>
      {children}
    </FetchDataContext.Provider>
  );
};
