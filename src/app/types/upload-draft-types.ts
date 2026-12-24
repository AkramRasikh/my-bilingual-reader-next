import type { Batch, Cue } from '@/lib/transcript-processing/pipeline';
import type { ContentTranscriptTypes } from './content-types';
import type { YoutubeFormat } from '@/app/api/getYoutubeVideo/youtubeFormats';

export type UploadDraftForm = { url: string; title: string; language: string };

/** What the download produced. Never changes while the draft is worked on. */
export type UploadDraftSource = {
  form: UploadDraftForm;
  sourceCues?: Cue[];
  transcript: ContentTranscriptTypes[];
  publicUrl: string;
  formatSelectionRequired: boolean;
  formats?: YoutubeFormat[];
  formatListError?: string;
  /** Reframe the video around the speaker. */
  singlePerson?: boolean;
};

/** Precise uploads save batches; the others save the edited transcript. */
export type UploadDraftProgress = {
  batches?: Batch[];
  transcript?: ContentTranscriptTypes[];
};

export type UploadDraft = {
  key: string;
  source: UploadDraftSource;
  progress: UploadDraftProgress | null;
  uploaded: boolean;
  /** The audio or video file was deleted and must be downloaded again. */
  mediaMissing: boolean;
};

export type UploadDraftSummary = {
  key: string;
  form: UploadDraftForm;
  precise: boolean;
  lines: number;
  translated: number;
  uploaded: boolean;
  updatedAt: string;
};
