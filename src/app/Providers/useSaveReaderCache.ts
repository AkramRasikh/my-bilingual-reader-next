import { useEffect } from 'react';
import { FetchDataContextTypes } from './FetchDataProvider';
import { isE2EMode } from '@/utils/is-e2e-mode';
import { clearReaderCache, writeReaderCache } from './reader-cache';

const isMockEnv = process.env.NEXT_PUBLIC_IS_MOCK;

// The copy only makes loading faster, so failing to keep it must not break the
// page. An outdated copy would hide new content: without one, the next visit
// loads everything from the database.
const save = async (
  language: string,
  name: 'wordsState' | 'sentencesState' | 'contentState',
  value: unknown[] | undefined,
) => {
  try {
    await writeReaderCache(`${language}-${name}`, value ?? []);
  } catch (error) {
    console.warn(`Could not keep a browser copy of ${language}`, error);
    await clearReaderCache(language).catch(() => {});
  }
};

interface UseSaveReaderCacheTypes {
  languageSelectedState: FetchDataContextTypes['languageSelectedState'];
  wordsState: FetchDataContextTypes['wordsState'];
  sentencesState: FetchDataContextTypes['sentencesState'];
  contentState: FetchDataContextTypes['contentState'];
  hasFetchedDataState: FetchDataContextTypes['hasFetchedDataState'];
}

const useSaveReaderCache = ({
  languageSelectedState,
  wordsState,
  sentencesState,
  contentState,
  hasFetchedDataState,
}: UseSaveReaderCacheTypes) => {
  useEffect(() => {
    if (!hasFetchedDataState || isE2EMode()) {
      return;
    }

    if (!isMockEnv) {
      console.log('## Triggering save (words)', languageSelectedState);
      void save(languageSelectedState, 'wordsState', wordsState);
    }
  }, [wordsState, hasFetchedDataState]);

  useEffect(() => {
    if (!hasFetchedDataState || isE2EMode()) {
      return;
    }

    if (!isMockEnv) {
      console.log('## Triggering save (sentences)', languageSelectedState);
      void save(languageSelectedState, 'sentencesState', sentencesState);
    }
  }, [sentencesState, hasFetchedDataState]);

  useEffect(() => {
    if (!hasFetchedDataState || isE2EMode()) {
      return;
    }

    if (!isMockEnv) {
      console.log('## Triggering save (content)', languageSelectedState);
      void save(languageSelectedState, 'contentState', contentState);
    }
  }, [contentState, hasFetchedDataState]);
};

export default useSaveReaderCache;
