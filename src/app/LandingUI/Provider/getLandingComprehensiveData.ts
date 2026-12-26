'use client';

import { isDueCheck } from '@/utils/is-due-check';
import { ContentStateTypes } from '@/app/reducers/content-reducer';
import { WordTypes } from '@/app/types/word-types';
import {
  ContentOrigin,
  getContentOrigin,
  getContentThumbnailUrl,
  getNetflixWatchUrl,
} from '../content-thumbnail';

export interface LandingComprehensiveType {
  title: ContentStateTypes['title'];
  origin: ContentOrigin;
  thumbnailUrl: string | null;
  netflixWatchUrl: string | null;
  dueSentences: number;
  totalSentencesWithReview: number;
  dueSnippets: number;
  dueWords: number;
  totalWordsWithReview: number;
  contentHasBeenReviews: boolean;
}

interface GetLandingComprehensiveDataParams {
  contentState: ContentStateTypes[];
  wordsState: WordTypes[];
}

export const getLandingComprehensiveData = ({
  contentState,
  wordsState,
}: GetLandingComprehensiveDataParams): LandingComprehensiveType[] => {
  const timeNow = new Date();
  const wordsForReview = wordsState.filter((wordObj) => isDueCheck(wordObj, timeNow));

  const contentMetaData: LandingComprehensiveType[] = contentState.map((contentItem) => {
    const thisContentTranscripts = contentItem.content || [];
    const thisContentSnippets = contentItem.snippets || [];
    const mappedSentenceIds = thisContentTranscripts.map((transcriptItem) => transcriptItem.id);

    const dueWords = wordsForReview.filter((wordObj) =>
      mappedSentenceIds.includes(wordObj?.contexts?.[0]),
    ).length;

    const totalWordsWithReview = wordsState.filter(
      (wordObj) =>
        mappedSentenceIds.includes(wordObj?.contexts?.[0]) && Boolean(wordObj.reviewData),
    ).length;

    const totalSentencesWithReview = thisContentTranscripts.filter((transcriptItem) =>
      Boolean(transcriptItem.reviewData),
    ).length;

    return {
      origin: getContentOrigin(contentItem.origin),
      thumbnailUrl: getContentThumbnailUrl(contentItem),
      netflixWatchUrl: getNetflixWatchUrl(contentItem),
      title: contentItem.title,
      dueSentences: thisContentTranscripts.filter((transcriptItem) =>
        isDueCheck(transcriptItem, timeNow),
      ).length,
      totalSentencesWithReview,
      dueSnippets: thisContentSnippets.filter((snippetItem) => isDueCheck(snippetItem, timeNow))
        .length,
      dueWords,
      totalWordsWithReview,
      contentHasBeenReviews: Boolean(contentItem.reviewHistory?.length),
    };
  });

  return contentMetaData.sort((a, b) => b.dueSentences - a.dueSentences);
};
