import { ContentTypes } from '@/app/types/content-types';
import { LanguageEnum } from '@/app/languages';
import mrNiceGuy from './mr-nice-guy.json';

export type LocalFixture = {
  language: LanguageEnum;
  /** Served from public/ (git-ignored local media). */
  mediaUrl: string;
  content: ContentTypes & { contentIndex: number };
};

/** Local, never-saved content for testing in the standard learning screen. */
export const localFixtures: Record<string, LocalFixture> = {
  'mr-nice-guy': {
    language: LanguageEnum.Chinese,
    mediaUrl: '/youtube-video/mr-nice-guy.mp4',
    content: {
      id: 'fixture-mr-nice-guy',
      title: 'Mr Nice Guy',
      origin: 'youtube',
      url: '',
      hasAudio: false,
      createdAt: new Date(0),
      description: 'Local fixture: aligned Chinese transcript, not saved.',
      content: mrNiceGuy as ContentTypes['content'],
      snippets: [],
      contentIndex: -1,
    },
  },
};
