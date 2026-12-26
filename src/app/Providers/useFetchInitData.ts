import { Dispatch, SetStateAction, useEffect } from 'react';
import { FetchDataContextTypes } from './FetchDataProvider';
import { isE2EMode } from '@/utils/is-e2e-mode';
import { apiRequestWrapper } from '@/lib/api-request-wrapper';
import { readReaderCache } from './reader-cache';

export const content = 'content';
export const words = 'words';
export const sentences = 'sentences';

interface OnLoadDataResponse {
  wordsData: FetchDataContextTypes['wordsState'];
  contentData: FetchDataContextTypes['contentState'];
  sentencesData: FetchDataContextTypes['sentencesState'];
}

// All three or nothing: a partial copy would show a language without its words.
const readCopies = async (
  language: string,
): Promise<OnLoadDataResponse | null> => {
  if (isE2EMode()) return null;
  const [wordsData, sentencesData, contentData] = await Promise.all([
    readReaderCache<OnLoadDataResponse['wordsData'][number]>(
      `${language}-wordsState`,
    ),
    readReaderCache<OnLoadDataResponse['sentencesData'][number]>(
      `${language}-sentencesState`,
    ),
    readReaderCache<OnLoadDataResponse['contentData'][number]>(
      `${language}-contentState`,
    ),
  ]);
  return wordsData && sentencesData && contentData
    ? { wordsData, sentencesData, contentData }
    : null;
};

interface UseFetchInitDataTypes {
  hasFetchedDataState: FetchDataContextTypes['hasFetchedDataState'];
  languageSelectedState: FetchDataContextTypes['languageSelectedState'];
  setHasFetchedDataState: Dispatch<SetStateAction<boolean>>;
  setHasFetchInitErrorState: Dispatch<SetStateAction<boolean>>;
  dispatchWords: FetchDataContextTypes['dispatchWords'];
  dispatchContent: FetchDataContextTypes['dispatchContent'];
  dispatchSentences: FetchDataContextTypes['dispatchSentences'];
  setToastMessageState: FetchDataContextTypes['setToastMessageState'];
}

const useFetchInitData = ({
  hasFetchedDataState,
  languageSelectedState,
  setHasFetchedDataState,
  setHasFetchInitErrorState,
  dispatchWords,
  dispatchContent,
  dispatchSentences,
  setToastMessageState,
}: UseFetchInitDataTypes) => {
  useEffect(() => {
    if (hasFetchedDataState || !languageSelectedState) return;
    // Set when the language changes or the page closes before loading ends.
    let cancelled = false;
    setHasFetchInitErrorState(false);

    const load = async () => {
      const copies = await readCopies(languageSelectedState);
      if (cancelled) return;
      const data =
        copies ??
        ((await apiRequestWrapper({
          url: '/api/getOnLoadData',
          body: {
            refs: [content, words, sentences],
            language: languageSelectedState,
          },
        })) as OnLoadDataResponse);
      if (cancelled) return;
      dispatchWords({
        type: 'initWords',
        words: data.wordsData,
        content: data.contentData,
      });
      dispatchContent({ type: 'initContent', content: data.contentData });
      dispatchSentences({
        type: 'initSentences',
        sentences: data.sentencesData,
      });
      setHasFetchedDataState(true);
      setHasFetchInitErrorState(false);
      setToastMessageState(
        copies ? 'Loaded data from this browser ✅💰' : 'Loaded data from DB ✅',
      );
    };
    load().catch((error) => {
      console.error(error);
      if (!cancelled) setHasFetchInitErrorState(true);
    });
    return () => {
      cancelled = true;
    };
  }, [
    dispatchContent,
    dispatchSentences,
    dispatchWords,
    hasFetchedDataState,
    languageSelectedState,
    setHasFetchInitErrorState,
    setHasFetchedDataState,
    setToastMessageState,
  ]);
};

export default useFetchInitData;
