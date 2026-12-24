'use client';
import {useReaderReviewSync} from './useReaderReviewSync';
import {useReaderWordSync} from './useReaderWordSync';
import {
  ReactNode,
  createContext,
  useContext,
  useState,
  useEffect,
  useReducer,
  useMemo,
  useRef,
} from 'react';
import useLanguageSelector from './useLanguageSelector';
import {
  SentenceActions,
  sentencesReducer,
} from '../reducers/sentences-reducer';
import {
  ContentAction,
  contentReducer,
  ContentStateTypes,
} from '../reducers/content-reducer';
import { WordActions, wordsReducer } from '../reducers/words-reducer';
import {useReaderImportSync} from './useReaderImportSync';
import useDataSaveToLocalStorage from './useDataSaveToLocalStorage';
import { makeWordArrayUnique } from '@/utils/make-word-array-unique';
import { isDueCheck } from '@/utils/is-due-check';
import { underlineWordsInSentenceLegacy } from '@/utils/sentence-formatting/underline-words-in-sentences';
import {
  getEmptyCard,
  getNextScheduledOptions,
  srsRetentionKeyTypes,
} from '../srs-utils/srs-algo';
import useFetchInitData from './useFetchInitData';
import { useRouter } from 'next/navigation';
import { LanguageEnum } from '../languages';
import { addHskLevels, withoutHskLevels } from '../hsk/hsk-level';
import { useJlptLevels, withoutJlptLevels } from '../jlpt/useJlptLevels';
import { useFrenchRanks, withoutFrenchRanks } from '../french/useFrenchRanks';
import { SentenceTypes } from '../types/sentence-types';
import { WordTypes } from '../types/word-types';
import { ContentTranscriptTypes, Snippet } from '../types/content-types';
import { ReviewDataTypes } from '../types/shared-types';
import { apiRequestWrapper } from '@/lib/api-request-wrapper';
import {
  BreakdownRulesContext,
  useBreakdownRulesState,
} from './useBreakdownRules';

interface BreakDownSentenceCallTypes {
  indexKey: ContentStateTypes['id'];
  sentenceId: ContentTranscriptTypes['id'];
  targetLang: ContentTranscriptTypes['targetLang'];
  contentIndex: ContentStateTypes['contentIndex'];
  prevSentence?: string;
  nextSentence?: string;
  contentDescription?: string;
}
interface SentenceReviewBulkCallTypes {
  reviewData: ReviewDataTypes;
  sentenceIds: ContentTranscriptTypes['id'][];
  contentId: ContentStateTypes['id'];
  contentIndex: ContentStateTypes['contentIndex'];
}

interface SentenceReviewBulkAPIResponseCallTypes {
  updatedSentenceIds: ContentTranscriptTypes['id'][];
  reviewData: ReviewDataTypes;
}

interface UpdateContentMetaDataCallTypes {
  fieldToUpdate: Partial<
    Pick<
      ContentStateTypes,
      'nextReview' | 'reviewHistory' | 'snippets' | 'description'
    >
  >;
  contentId: ContentStateTypes['id'];
  contentIndex: ContentStateTypes['contentIndex'];
}

export interface HandleSaveWordCallTypes {
  highlightedWord: string;
  highlightedWordSentenceId: SentenceTypes['id'] | ContentStateTypes['id'];
  contextSentence?: string;
  meaning?: string;
  isGoogle?: boolean;
  originalContext?: string;
  time?: number;
}

interface HandleSaveWordResponseCallTypes {
  word: WordTypes;
}

interface HandleSaveSnippetCallTypes {
  snippetData: Snippet;
  contentId: ContentStateTypes['id'];
  contentIndex: ContentStateTypes['contentIndex'];
  isUpdate?: boolean;
}

interface HandleDeleteSnippetCallTypes {
  contentId: ContentStateTypes['id'];
  snippetId: Snippet['id'];
  contentIndex: ContentStateTypes['contentIndex'];
}

export interface HandleDeleteWordDataProviderCallTypes {
  wordId: WordTypes['id'];
}
export interface UpdateWordDataProviderCallTypes {
  wordId: WordTypes['id'];
  fieldToUpdate: Partial<WordTypes>;
  isRemoveReview?: boolean; /// why would this be needed?
}

interface UpdateSentenceDataCallTypes {
  sentenceId: ContentTranscriptTypes['id'];
  fieldToUpdate: Partial<ContentTranscriptTypes | { removeReview: boolean }>;
  contentIndex: ContentStateTypes['contentIndex'];
  indexKey: ContentStateTypes['id'];
  isRemoveReview?: boolean;
  topicName?: string;
}

interface AddImageDataProviderCallTypes {
  wordId: WordTypes['id'];
  formData: FormData;
}

interface DeleteContentCallTypes {
  contentId: ContentStateTypes['id'];
  title: ContentStateTypes['title'];
  wordIds?: WordTypes['id'][];
}

interface DeleteContentResponseCallTypes {
  id: ContentStateTypes['id'];
  deletedWordsIds?: WordTypes['id'][];
  sentenceIds?: ContentTranscriptTypes['id'][];
}

interface DeleteWordResponseTypes {
  id: WordTypes['id'];
  sentenceIds?: ContentTranscriptTypes['id'][];
}

export interface AdhocSentenceCustomWordCallTypes {
  id: WordTypes['id'];
  inputWord: string;
  context: string;
}

export interface FetchDataContextTypes {
  languageSelectedState: LanguageEnum;
  setLanguageSelectedState: (lang: LanguageEnum) => void;
  pureWordsMemoized: string[];
  contentState: ContentStateTypes[];
  sentencesState: SentenceTypes[];
  wordsState: WordTypes[];
  hasFetchedDataState: boolean;
  hasFetchInitErrorState: boolean;
  dispatchSentences: React.Dispatch<SentenceActions>;
  dispatchContent: React.Dispatch<ContentAction>;
  dispatchWords: React.Dispatch<WordActions>;
  wordsForReviewMemoized: [] | WordTypes[];
  sentencesDueForReviewMemoized: [] | SentenceTypes[]; // extend for formattedLang
  breakdownSentence: (params: BreakDownSentenceCallTypes) => void;
  sentenceReviewBulk: (params: SentenceReviewBulkCallTypes) => void;
  updateContentMetaData: (params: UpdateContentMetaDataCallTypes) => void;
  toastMessageState: string;
  setToastMessageState: (param: string) => void;
  handleSaveWord: (params: HandleSaveWordCallTypes) => void;
  handleDeleteWordDataProvider: (
    params: HandleDeleteWordDataProviderCallTypes,
  ) => void;
  updateWordDataProvider: (params: UpdateWordDataProviderCallTypes) => void;
  updateSentenceData: (params: UpdateSentenceDataCallTypes) => boolean | void;
  wordsToReviewOnMountState: number;
  addImageDataProvider: (params: AddImageDataProviderCallTypes) => void;
  wordsToReviewGivenOriginalContextId: Record<WordTypes['id'], WordTypes[]>;
  deleteContent: (params: DeleteContentCallTypes) => void;
  deleteVideo: (filePath: string) => Promise<boolean>;
  deleteNetflixMedia: (episodeId: string) => Promise<boolean>;
  adhocSentenceCustomWord: (
    params: AdhocSentenceCustomWordCallTypes,
  ) => Promise<void>;
  handleSaveSnippetFetchProvider: (
    params: HandleSaveSnippetCallTypes,
  ) => Promise<boolean>;
  handleDeleteSnippetFetchProvider: (
    params: HandleDeleteSnippetCallTypes,
  ) => Promise<void>;
  sentenceDataKeyMapped: Record<string, SentenceTypes>;
}

export const FetchDataContext = createContext<FetchDataContextTypes>({
  handleSaveWord: () => { },
  updateWordDataProvider: () => { },
  updateSentenceData: () => { },
  deleteContent: () => { },
  deleteVideo: async () => false,
  deleteNetflixMedia: async () => false,
  setLanguageSelectedState: () => { },
  dispatchSentences: () => { },
  dispatchContent: () => { },
  dispatchWords: () => { },
  breakdownSentence: () => { },
  sentenceReviewBulk: () => { },
  updateContentMetaData: () => { },
  setToastMessageState: () => { },
  handleDeleteWordDataProvider: () => { },
  addImageDataProvider: () => { },
  adhocSentenceCustomWord: async () => { },
  handleSaveSnippetFetchProvider: async () => false,
  handleDeleteSnippetFetchProvider: async () => { },
  wordsToReviewGivenOriginalContextId: {},
  languageSelectedState: LanguageEnum.None,
  contentState: [],
  sentencesState: [],
  wordsState: [],
  wordsForReviewMemoized: [],
  sentencesDueForReviewMemoized: [],
  toastMessageState: '',
  hasFetchedDataState: false,
  hasFetchInitErrorState: false,
  pureWordsMemoized: [],
  wordsToReviewOnMountState: 0,
  sentenceDataKeyMapped: {},
});

type FetchDataProviderProps = {
  children: ReactNode;
};
export function FetchDataProvider({ children }: FetchDataProviderProps) {
  const [languageSelectedState, setLanguageSelectedState] =
    useState<LanguageEnum>(LanguageEnum.None);

  const [hasFetchedDataState, setHasFetchedDataState] = useState(false);
  const [hasFetchInitErrorState, setHasFetchInitErrorState] = useState(false);
  const [sentencesState, dispatchSentences] = useReducer(sentencesReducer, []);
  // Chinese vocab gets its HSK level here, at runtime. It is never sent to the DB.
  const [contentState, dispatchContent] = useReducer(
    (state: ContentStateTypes[], action: ContentAction) => {
      const next = contentReducer(state, action);
      return languageSelectedState === LanguageEnum.Chinese
        ? addHskLevels(next)
        : next;
    },
    [],
  );
  // Japanese levels and French ranks go only to the screens; the caches and syncs below use
  // contentState.
  const contentWithJlptLevels = useJlptLevels(
    contentState,
    languageSelectedState === LanguageEnum.Japanese,
  );
  const contentWithLevels = useFrenchRanks(
    contentWithJlptLevels,
    languageSelectedState === LanguageEnum.French,
  );
  const [wordsState, dispatchWords] = useReducer(wordsReducer, []);
  const [wordsToReviewOnMountState, setWordsToReviewOnMountState] = useState(0);
  const [toastMessageState, setToastMessageState] = useState('');
  const isSetOneTime = useRef(true);
  const router = useRouter();

  useLanguageSelector({
    languageSelectedState,
    setLanguageSelectedState,
  });

  const breakdownRules = useBreakdownRulesState(languageSelectedState);

  useFetchInitData({
    hasFetchedDataState,
    languageSelectedState,
    setHasFetchedDataState,
    setHasFetchInitErrorState,
    dispatchWords,
    dispatchContent,
    dispatchSentences,
    setToastMessageState,
  });

  useDataSaveToLocalStorage({
    languageSelectedState,
    wordsState,
    sentencesState,
    contentState,
    hasFetchedDataState,
  });

  useReaderImportSync({language: languageSelectedState, ready: hasFetchedDataState,
    content: contentState, dispatch: dispatchContent});
  useReaderWordSync({language:languageSelectedState,ready:hasFetchedDataState,words:wordsState as WordTypes[],content:contentState,dispatch:dispatchWords});
  useReaderReviewSync({language:languageSelectedState,ready:hasFetchedDataState,words:wordsState as WordTypes[],content:contentState,dispatchWords,dispatchContent});

  const pureWordsMemoized = useMemo((): string[] => {
    const pureWords: string[] = [];
    if (wordsState.length === 0) {
      return [];
    }

    wordsState.forEach((wordData) => {
      if (wordData.baseForm) {
        pureWords.push(wordData.baseForm);
      }
      if (wordData.surfaceForm) {
        pureWords.push(wordData.surfaceForm);
      }
    });

    if (sentencesState.length === 0) {
      return makeWordArrayUnique(pureWords);
    }

    sentencesState.forEach((sentence) => {
      if (sentence?.matchedWordsSurface) {
        sentence?.matchedWordsSurface.forEach((matchedWordsWordItem) => {
          if (
            matchedWordsWordItem &&
            !pureWords.includes(matchedWordsWordItem)
          ) {
            pureWords.push(matchedWordsWordItem);
          }
        });
      }
    });
    const pureWordsUnique = makeWordArrayUnique(pureWords);
    return pureWordsUnique;
  }, [wordsState, sentencesState]);

  const wordsForReviewMemoized = useMemo((): WordTypes[] => {
    const dateNow = new Date();
    const wordsForReview = wordsState.filter((item) => {
      if (isDueCheck(item, dateNow)) {
        return true;
      }
    });
    return wordsForReview;
  }, [wordsState]);

  const wordsToReviewGivenOriginalContextId = useMemo<
    Record<WordTypes['id'], WordTypes[]>
  >(() => {
    return wordsForReviewMemoized.reduce<Record<WordTypes['id'], WordTypes[]>>(
      (acc, obj) => {
        const key = obj.contexts[0];
        if (!acc[key]) {
          acc[key] = [];
        }
        acc[key].push(obj);
        return acc;
      },
      {},
    );
  }, [wordsForReviewMemoized]);

  useEffect(() => {
    if (isSetOneTime.current && wordsForReviewMemoized.length > 0) {
      setWordsToReviewOnMountState(wordsForReviewMemoized.length);
      isSetOneTime.current = false;
    }
  }, [wordsForReviewMemoized]);

  const sentenceDataKeyMapped = useMemo(() => {
    const map: { [key: string]: SentenceTypes } = {};
    sentencesState.forEach((sentence) => {
      map[sentence.id] = sentence;
    });
    return map;
  }, [sentencesState]);

  const sentencesDueForReviewMemoized = useMemo(() => {
    if (sentencesState.length === 0) {
      return [];
    }
    const dateNow = new Date();
    const dueCardsNow = sentencesState.filter((sentence) =>
      isDueCheck(sentence, dateNow),
    );

    const formatSentence = dueCardsNow?.map((item) => {
      return {
        ...item,
        targetLangformatted: underlineWordsInSentenceLegacy(
          item.targetLang,
          pureWordsMemoized,
        ), // should all be moved eventually to new sentence sphere
      };
    });

    return formatSentence;
  }, [sentencesState]);

  const breakdownSentence = async ({
    indexKey,
    sentenceId,
    targetLang,
    contentIndex,
    prevSentence,
    nextSentence,
    contentDescription,
  }: BreakDownSentenceCallTypes) => {
    //
    try {
      const sentenceBreakdownRes = (await apiRequestWrapper({
        url: '/api/breakdownSentence',
        body: {
          id: sentenceId,
          indexKey,
          targetLang,
          prevSentence,
          nextSentence,
          contentDescription,
          language: languageSelectedState,
          structureRuleKeys: breakdownRules.enabledRuleKeys,
        },
      })) as Partial<ContentTranscriptTypes>;

      dispatchContent({
        type: 'updateSentence',
        contentIndex,
        sentenceId,
        fields: { ...sentenceBreakdownRes },
      });
      setToastMessageState('Sentence broken down 🧱🔨!');
      return true;
    } catch (error) {
      console.log('## breakdownSentence', { error });
      setToastMessageState('Sentence breakdown error 🧱🔨❌');
    }
  };

  const adhocSentenceCustomWord = async ({
    id,
    inputWord,
    context,
  }: AdhocSentenceCustomWordCallTypes) => {
    try {
      const addedSentenceRes = (await apiRequestWrapper({
        url: '/api/adhocSentenceCustomWord',
        body: {
          id,
          inputWord,
          context,
          language: languageSelectedState,
        },
      })) as SentenceTypes;

      dispatchSentences({
        type: 'addSentence',
        sentence: addedSentenceRes,
      });
      dispatchWords({
        type: 'updateWordContext',
        id: id,
        newContext: addedSentenceRes.id,
      });
      setToastMessageState(`Created sentence ${inputWord} 👨🏽‍🎨`);
    } catch (error) {
      console.log('## adhocSentenceCustomWord', { error });
      setToastMessageState('Sentence creation error ❌');
    }
  };

  const handleSaveSnippetFetchProvider = async ({
    snippetData,
    contentId,
    contentIndex,
    isUpdate,
  }: HandleSaveSnippetCallTypes) => {
    try {
      const saveSnippetResponse = (await apiRequestWrapper({
        url: '/api/saveSnippet',
        body: {
          language: languageSelectedState,
          contentId,
          snippetData: withoutFrenchRanks(
            withoutJlptLevels(withoutHskLevels(snippetData)),
          ),
        },
      })) as Snippet;

      dispatchContent({
        type: 'saveSnippet',
        contentIndex: contentIndex,
        snippetData: saveSnippetResponse,
        isUpdate,
      });
      setToastMessageState('Snippet saved ✂️✅!');
      return true;
    } catch (error) {
      console.log('## handleSaveSnippetFetchProvider', { error });
      setToastMessageState('Error saving snippet ✂️❌!');
      return false;
    }
  };

  const handleDeleteSnippetFetchProvider = async ({
    contentId,
    snippetId,
    contentIndex,
  }: HandleDeleteSnippetCallTypes) => {
    if (
      !languageSelectedState ||
      !contentId ||
      !snippetId ||
      typeof contentIndex !== 'number'
    ) {
      console.warn('## handleDeleteSnippetFetchProvider skipped', {
        language: languageSelectedState,
        contentId,
        snippetId,
        contentIndex,
      });
      setToastMessageState('Cannot delete snippet — missing content or snippet id');
      return;
    }

    try {
      await apiRequestWrapper({
        url: '/api/deleteSnippet',
        body: {
          language: languageSelectedState,
          contentId,
          snippetId,
        },
      });
      dispatchContent({
        type: 'deleteSnippet',
        contentIndex: contentIndex,
        snippetId: snippetId,
      });
      setToastMessageState('Snippet deleted ✂️✅!');
    } catch (error) {
      console.log('## handleDeleteSnippetFetchProvider', { error });
      setToastMessageState('Error deleting snippet ✂️❌!');
    }
  };

  const sentenceReviewBulk = async ({
    reviewData,
    contentIndex,
    sentenceIds,
    contentId,
  }: SentenceReviewBulkCallTypes) => {
    try {
      const resUpdatedSentenceIds = (await apiRequestWrapper({
        url: '/api/bulkSentenceReview',
        body: {
          contentId,
          language: languageSelectedState,
          reviewData,
          sentenceIds,
        },
      })) as SentenceReviewBulkAPIResponseCallTypes;

      if (resUpdatedSentenceIds) {
        dispatchContent({
          type: 'updateSentences',
          contentIndex,
          sentenceIds: resUpdatedSentenceIds.updatedSentenceIds,
          fields: { reviewData: resUpdatedSentenceIds.reviewData },
        });
      }
      setToastMessageState(`Bulk reviewed ${sentenceIds.length} sentences ✅`);
    } catch (error) {
      console.log('## sentenceReviewBulk error', error);
      setToastMessageState('Error reviewing in BULK ❌');
    }
  };

  const updateContentMetaData = async ({
    fieldToUpdate,
    contentIndex,
    contentId,
  }: UpdateContentMetaDataCallTypes) => {
    try {
      // this should be updated as a function from the API
      const resObj = await apiRequestWrapper({
        url: '/api/updateContentMetaData',
        body: {
          fieldToUpdate,
          language: languageSelectedState,
          contentId,
        },
      });

      if (resObj) {
        dispatchContent({
          type: 'updateMetaData',
          contentIndex,
          fields: fieldToUpdate, // shouldn't really be like this
        });
        setToastMessageState('Updated content data ✅!');
        return true;
      }
    } catch (error) {
      console.log('## updateContentMetaData', { error });
      setToastMessageState('Error updating content data ❌');
    }
  };

  const handleDeleteWordDataProvider = async ({
    wordId,
  }: HandleDeleteWordDataProviderCallTypes) => {
    try {
      const wordData = wordsState.find((word) => word.id === wordId);
      if (!wordData) {
        setToastMessageState('Word not found locally ❌. Clear local data');
        return;
      }
      const additionalContext =
        wordData.contexts.slice(1).length > 0
          ? wordData.contexts.slice(1)
          : undefined;

      const deleteWordResponse = (await apiRequestWrapper({
        url: '/api/deleteWord',
        body: {
          id: wordId,
          language: languageSelectedState,
          additionalContext,
        },
      })) as DeleteWordResponseTypes;

      const deletedWordId = deleteWordResponse.id;
      const deletedSentenceIds = deleteWordResponse?.sentenceIds;

      dispatchWords({ type: 'removeWord', wordId: deletedWordId });
      if (deletedSentenceIds) {
        dispatchSentences({
          type: 'removeSentences',
          sentenceIds: deletedSentenceIds,
        });
      }
      setToastMessageState('Word deleted!');
      return true;
    } catch (error) {
      console.log('## handleDeleteWordDataProvider', { error });
      setToastMessageState('Error deleting word ❌');
    }
  };

  const updateSentenceData = async ({
    sentenceId,
    fieldToUpdate,
    contentIndex,
    isRemoveReview,
    indexKey,
  }: UpdateSentenceDataCallTypes) => {
    try {
      const updatedFieldFromDB = await apiRequestWrapper({
        url: '/api/updateSentence',
        body: {
          language: languageSelectedState,
          indexKey,
          id: sentenceId,
          fieldToUpdate,
        },
      });

      if (isRemoveReview) {
        dispatchContent({
          type: 'removeReview',
          contentIndex,
          sentenceId,
        });
      } else {
        const { reviewData } =
          updatedFieldFromDB as Partial<ContentTranscriptTypes>;
        dispatchContent({
          type: 'updateSentence',
          contentIndex,
          sentenceId,
          fields: { reviewData },
        });
      }

      setToastMessageState(
        isRemoveReview
          ? 'Successful learned sentence ✅'
          : 'Sentence reviewed ✅',
      );
      return true;
    } catch (error) {
      console.log('## updateSentenceData', { error });
      setToastMessageState('Error updating sentence review ❌');
    }
  };

  // check between this and handleDelete
  const updateWordDataProvider = async ({
    wordId,
    fieldToUpdate,
    isRemoveReview,
  }: UpdateWordDataProviderCallTypes) => {
    try {
      if (isRemoveReview) {
        const res = await handleDeleteWordDataProvider({ wordId });
        return res;
      } else {
        const data = await apiRequestWrapper({
          url: '/api/updateWord',
          body: {
            id: wordId,
            fieldToUpdate,
            language: languageSelectedState,
          },
        });

        dispatchWords({
          type: 'updateWord',
          wordId,
          data,
        });
        setToastMessageState('Word updated ✅');
        return true;
      }
    } catch (error) {
      console.log('## updateWordDataProvider', { error });
      setToastMessageState('Error reviewing word ❌');
    }
  };

  const deleteContent = async ({
    contentId,
    title,
    wordIds,
  }: DeleteContentCallTypes) => {
    try {
      const additionalContext = (() => {
        if (!wordIds?.length) return undefined;
        const slices = wordIds.flatMap((id) => {
          const wordData = wordsState.find((word) => word.id === id);
          if (!wordData || wordData.contexts.length <= 1) return [];
          return wordData.contexts.slice(1);
        });
        return slices.length > 0 ? slices : undefined;
      })();

      const deletedContentResponse = (await apiRequestWrapper({
        url: '/api/deleteContent',
        body: {
          id: contentId,
          title,
          language: languageSelectedState,
          wordIds,
          additionalContext,
        },
      })) as DeleteContentResponseCallTypes;

      const deletedContentId = deletedContentResponse.id;
      const deletedContentWordsId = deletedContentResponse?.deletedWordsIds;

      if (deletedContentId) {
        router.push('/');
        dispatchContent({
          type: 'deleteContent',
          id: contentId,
        });
        if (deletedContentWordsId) {
          dispatchWords({
            type: 'removeWords',
            ids: deletedContentWordsId,
          });

          if (deletedContentResponse?.sentenceIds?.length) {
            dispatchSentences({
              type: 'removeSentences',
              sentenceIds: deletedContentResponse.sentenceIds,
            });
          }
        }
        setToastMessageState(`Content deleted!`);
      }
    } catch (error) {
      console.log('## deleteContent', { error });
      setToastMessageState(`Failed to delete content 🫤❌`);
    }
  };

  const handleSaveWord = async ({
    highlightedWord,
    highlightedWordSentenceId,
    contextSentence,
    meaning,
    isGoogle,
    originalContext,
    time,
  }: HandleSaveWordCallTypes) => {
    const normalizedHighlightedWord = highlightedWord?.trim().toLowerCase();
    const wordAlreadyExists = wordsState.some(
      (word) => word?.surfaceForm?.trim().toLowerCase() === normalizedHighlightedWord,
    );
    if (wordAlreadyExists) {
      setToastMessageState('Word already exists');
      throw new Error('WORD_ALREADY_EXISTS');
    }

    try {
      const cardDataRelativeToNow = getEmptyCard();
      const nextScheduledOptions = getNextScheduledOptions({
        card: cardDataRelativeToNow,
        contentType: srsRetentionKeyTypes.vocab,
      });

      const savedWordResponse = (await apiRequestWrapper({
        url: '/api/saveWord',
        body: {
          language: languageSelectedState,
          word: highlightedWord,
          context: highlightedWordSentenceId,
          contextSentence,
          reviewData: nextScheduledOptions['1'].card,
          meaning,
          isGoogle,
        },
      })) as HandleSaveWordResponseCallTypes;

      const wordToSave = { ...savedWordResponse.word, originalContext, time };

      if (wordToSave) {
        dispatchWords({
          type: 'addWord',
          word: wordToSave, // can be one or multiple
        });
        setToastMessageState(`${highlightedWord} saved!`);
        return wordToSave;
      }
    } catch (error) {
      console.log('## handleSaveWord', { error });
      setToastMessageState(`Failed to save word 🫤❌`);
    }
  };

  const addImageDataProvider = async ({
    wordId,
    formData,
  }: AddImageDataProviderCallTypes) => {
    try {
      formData.append('language', languageSelectedState);
      const res = await fetch('/api/addWordImage', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (data) {
        dispatchWords({
          type: 'updateWordData',
          wordId,
          fields: { imageUrl: data.imageUrl },
        });
        setToastMessageState('Image saved!');
      }
    } catch (error) {
      console.log('## addImageDataProvider', { error });
      setToastMessageState(`Failed to save image 🫤❌`);
    }
  };

  // Removes the episode's review audio and tab-recording videos from R2 (not the content itself).
  const deleteNetflixMedia = async (episodeId: string): Promise<boolean> => {
    try {
      const res = await fetch('/api/deleteNetflixMedia', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          episodeId,
          language: languageSelectedState.toLowerCase(),
        }),
      });
      if (!res.ok) throw new Error('Failed to delete Netflix media');
      const { deleted } = (await res.json()) as { deleted: number };
      setToastMessageState(
        deleted ? `Deleted ${deleted} Netflix media files` : 'No Netflix media to delete',
      );
      return true;
    } catch (error) {
      console.log('## deleteNetflixMedia error', error);
      setToastMessageState('Failed to delete Netflix media ❌');
      return false;
    }
  };

  const deleteVideo = async (filePath: string): Promise<boolean> => {
    try {
      const res = await fetch('/api/deleteVideo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filePath }),
      });

      if (!res.ok) {
        throw new Error('Failed to delete video');
      }

      setToastMessageState('Video successfully deleted');
      return true;
    } catch (error) {
      console.log('## deleteVideo error', error);
      setToastMessageState('Failed to delete video ❌');
      return false;
    }
  };

  return (
    <FetchDataContext.Provider
      value={{
        languageSelectedState,
        setLanguageSelectedState,
        dispatchSentences,
        dispatchContent,
        dispatchWords,
        sentencesState,
        contentState: contentWithLevels,
        wordsState,
        hasFetchedDataState,
        hasFetchInitErrorState,
        pureWordsMemoized,
        wordsForReviewMemoized,
        sentencesDueForReviewMemoized,
        breakdownSentence,
        sentenceReviewBulk,
        updateContentMetaData,
        toastMessageState,
        setToastMessageState,
        handleSaveWord,
        handleDeleteWordDataProvider,
        updateWordDataProvider,
        updateSentenceData,
        addImageDataProvider,
        wordsToReviewOnMountState,
        wordsToReviewGivenOriginalContextId,
        deleteContent,
        deleteVideo,
        deleteNetflixMedia,
        handleSaveSnippetFetchProvider,
        handleDeleteSnippetFetchProvider,
        adhocSentenceCustomWord,
        sentenceDataKeyMapped,
      }}
    >
      <BreakdownRulesContext.Provider value={breakdownRules}>
        {children}
      </BreakdownRulesContext.Provider>
    </FetchDataContext.Provider>
  );
}

export function useFetchData() {
  return useContext(FetchDataContext);
}
