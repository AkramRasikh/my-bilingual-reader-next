'use client';

import { notFound, useParams } from 'next/navigation';
import { useEffect } from 'react';
import { LearningScreenProvider } from '@/app/LearningScreen/LearningScreenProvider';
import LearningScreen from '@/app/LearningScreen';
import { useFetchData } from '@/app/Providers/FetchDataProvider';
import LoadingSpinner from '@/components/custom/LoadingSpinner';
import PageContainer from '@/components/custom/PageContainer';
import { localFixtures } from '../../fixtures';
import { ReadOnlyFetchDataProvider } from '../../fixtures/ReadOnlyFetchDataProvider';

/**
 * Development only: plays a local fixture transcript and video through the
 * standard LearningScreenProvider and learning screen, without selecting
 * saved content. All writes are blocked (ReadOnlyFetchDataProvider).
 *
 *   /content/fixture/mr-nice-guy
 */
export default function FixtureContentPage() {
  const { slug } = useParams<{ slug: string }>();
  const fixture = localFixtures[slug];
  const {
    languageSelectedState,
    setLanguageSelectedState,
    hasFetchedDataState,
    hasFetchInitErrorState,
    toastMessageState,
    setToastMessageState,
  } = useFetchData();

  const isAvailable = process.env.NODE_ENV === 'development' && !!fixture;
  const fixtureLanguage = fixture?.language;

  useEffect(() => {
    if (!isAvailable || !fixtureLanguage) return;
    if (languageSelectedState === fixtureLanguage) return;
    localStorage.setItem('selectedLanguage', fixtureLanguage);
    setLanguageSelectedState(fixtureLanguage);
  }, [isAvailable, fixtureLanguage, languageSelectedState, setLanguageSelectedState]);

  if (!isAvailable) {
    notFound();
  }

  const ready =
    languageSelectedState === fixture.language &&
    (hasFetchedDataState || hasFetchInitErrorState);

  if (!ready) {
    return <LoadingSpinner big />;
  }

  return (
    <ReadOnlyFetchDataProvider>
      <LearningScreenProvider
        selectedContentStateMemoized={fixture.content}
        mediaUrl={fixture.mediaUrl}
      >
        <PageContainer
          toastMessageState={toastMessageState}
          setToastMessageState={setToastMessageState}
        >
          <p className='text-center text-sm text-amber-700'>
            Local fixture: {fixture.content.title}. Edits and reviews are not
            saved.
          </p>
          <LearningScreen />
        </PageContainer>
      </LearningScreenProvider>
    </ReadOnlyFetchDataProvider>
  );
}
