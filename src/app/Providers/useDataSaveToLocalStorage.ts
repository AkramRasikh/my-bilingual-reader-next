import { useEffect } from 'react';
import { FetchDataContextTypes } from './FetchDataProvider';
import { isE2EMode } from '@/utils/is-e2e-mode';
import { writeReaderCache } from './reader-cache';

const isMockEnv = process.env.NEXT_PUBLIC_IS_MOCK;

// The copy only makes loading faster, so failing to keep it must not break the
// page. An outdated copy would hide new content: without one, the next visit
// loads everything from the database.
const save = (language: string, name: string, value: unknown) => {
  if (writeReaderCache(`${language}-${name}`, value)) return;
  console.warn(`Browser storage is full: ${language} will load from the DB`);
  localStorage.removeItem(`${language}-contentState`);
};

interface UseDataSaveToLocalStorageTypes {
  languageSelectedState: FetchDataContextTypes['languageSelectedState'];
  wordsState: FetchDataContextTypes['wordsState'];
  sentencesState: FetchDataContextTypes['sentencesState'];
  contentState: FetchDataContextTypes['contentState'];
  hasFetchedDataState: FetchDataContextTypes['hasFetchedDataState'];
}

const useDataSaveToLocalStorage = ({
  languageSelectedState,
  wordsState,
  sentencesState,
  contentState,
  hasFetchedDataState,
}: UseDataSaveToLocalStorageTypes) => {
  useEffect(() => {
    if (!hasFetchedDataState || isE2EMode()) {
      return;
    }

    if (!isMockEnv) {
      console.log('## Triggering save (words)', languageSelectedState);
      save(languageSelectedState, 'wordsState', wordsState);
    }
  }, [wordsState, hasFetchedDataState]);

  useEffect(() => {
    if (!hasFetchedDataState || isE2EMode()) {
      return;
    }

    if (!isMockEnv) {
      console.log('## Triggering save (sentences)', languageSelectedState);
      save(languageSelectedState, 'sentencesState', sentencesState);
    }
  }, [sentencesState, hasFetchedDataState]);

  useEffect(() => {
    if (!hasFetchedDataState || isE2EMode()) {
      return;
    }

    if (!isMockEnv) {
      console.log('## Triggering save (content)', languageSelectedState);
      save(languageSelectedState, 'contentState', contentState);
    }
  }, [contentState, hasFetchedDataState]);
};

export default useDataSaveToLocalStorage;
