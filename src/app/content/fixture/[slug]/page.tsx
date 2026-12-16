'use client';

import { notFound, useParams } from 'next/navigation';
import { useEffect, useMemo } from 'react';
import { LearningScreenProvider } from '@/app/LearningScreen/LearningScreenProvider';
import LearningScreen from '@/app/LearningScreen';
import { useFetchData } from '@/app/Providers/FetchDataProvider';
import LoadingSpinner from '@/components/custom/LoadingSpinner';
import PageContainer from '@/components/custom/PageContainer';
import { localFixtures } from '../../fixtures';
import { ReadOnlyFetchDataProvider } from '../../fixtures/ReadOnlyFetchDataProvider';
import { useFixtureSnippets } from '../../fixtures/useFixtureSnippets';
import FixtureSnippetButtons from '../../fixtures/FixtureSnippetButtons';
import FixtureSnippetList from '../../fixtures/FixtureSnippetList';

/**
 * Development only: plays a local fixture transcript and video through the
 * standard LearningScreenProvider and learning screen, without selecting
 * saved content. Writes are blocked (ReadOnlyFetchDataProvider), except
 * snippets, which are kept in localStorage.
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

  const { snippets, store } = useFixtureSnippets(slug);
  const content = useMemo(
    () => fixture && { ...fixture.content, snippets },
    [fixture, snippets],
  );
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

  if (!ready || !content) {
    return <LoadingSpinner big />;
  }

  return (
    <ReadOnlyFetchDataProvider snippetStore={store}>
      <LearningScreenProvider
        selectedContentStateMemoized={content}
        mediaUrl={fixture.mediaUrl}
      >
        <PageContainer
          toastMessageState={toastMessageState}
          setToastMessageState={setToastMessageState}
        >
          <p className='text-center text-sm text-amber-700'>
            Local fixture: {fixture.content.title}. Snippets are kept in this
            browser; nothing else is saved.
          </p>
          <LearningScreen />
          <div className='mt-3'>
            <FixtureSnippetButtons />
          </div>
          <div className='mt-3'>
            <FixtureSnippetList />
          </div>
        </PageContainer>
      </LearningScreenProvider>
    </ReadOnlyFetchDataProvider>
  );
}
