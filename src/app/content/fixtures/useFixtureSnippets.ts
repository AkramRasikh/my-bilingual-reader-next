import { useEffect, useMemo, useState } from 'react';
import { Snippet } from '@/app/types/content-types';
import { FixtureSnippetStore } from './ReadOnlyFetchDataProvider';

/** Fixture snippets, kept in localStorage so they survive a reload. */
export const useFixtureSnippets = (slug: string) => {
  const key = `fixture-snippets-${slug}`;
  const [snippets, setSnippets] = useState<Snippet[]>([]);

  useEffect(() => {
    try {
      setSnippets(JSON.parse(localStorage.getItem(key) ?? '[]'));
    } catch {
      setSnippets([]);
    }
  }, [key]);

  const store = useMemo<FixtureSnippetStore>(() => {
    const update = (change: (prev: Snippet[]) => Snippet[]) =>
      setSnippets((prev) => {
        const next = change(prev);
        localStorage.setItem(key, JSON.stringify(next));
        return next;
      });
    return {
      save: (snippet, isUpdate) =>
        update((prev) =>
          isUpdate && prev.some((item) => item.id === snippet.id)
            ? prev.map((item) => (item.id === snippet.id ? snippet : item))
            : [...prev.filter((item) => item.id !== snippet.id), snippet],
        ),
      remove: (snippetId) =>
        update((prev) => prev.filter((item) => item.id !== snippetId)),
    };
  }, [key]);

  return { snippets, store };
};
