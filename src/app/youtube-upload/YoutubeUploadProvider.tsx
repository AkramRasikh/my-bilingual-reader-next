'use client';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  isPreciseLanguage,
  type Batch,
  type Cue,
  type DraftRow,
} from '@/lib/transcript-processing/pipeline';
import type { ContentTranscriptTypes } from '../types/content-types';
import useMapTranscriptToSeconds from '../LearningScreen/hooks/useMapTranscriptToSeconds';
import { useFetchData } from '../Providers/FetchDataProvider';
import type { PreciseProgress } from './upload-steps';
import type { UploadDraft, UploadDraftSummary } from '../types/upload-draft-types';
import { getYoutubeVideoId } from '@/utils/youtube-video-id';
import { useReframe } from './useReframe';
import { findBrowserDraft } from './browser-drafts';
import { createDraftSaver } from './draft-saver';

const YoutubeUploadContext = createContext<ReturnType<
  typeof useUploadState
> | null>(null);

export function useYoutubeUpload() {
  const state = useContext(YoutubeUploadContext);
  if (!state) throw Error('Missing upload provider');
  return state;
}

export type LanguageOption = 'japanese' | 'chinese' | 'arabic' | 'french' | '';

export interface FormData {
  url: string;
  language: LanguageOption;
  title: string;
}

export type YoutubeFormat = {
  id: string;
  ext: string;
  resolution: string | null;
  fps: number | null;
  filesize: number | null;
  vcodec: string | null;
  acodec: string | null;
  note: string | null;
  kind: 'audio' | 'video' | 'both';
};

const sameVideo = (a: string, b: string) =>
  a === b || (!!getYoutubeVideoId(a) && getYoutubeVideoId(a) === getYoutubeVideoId(b));

const startReframe = (key: string) =>
  fetch('/api/reframeVideo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key, action: 'start' }),
  });

function useUploadState() {
  const [drafts, setDrafts] = useState<UploadDraftSummary[]>([]);
  const [draftKey, setDraftKey] = useState('');
  const [draftError, setDraftError] = useState<string | null>(null);
  const [savedBatches, setSavedBatches] = useState<Batch[] | null>(null);
  const [saveDraft] = useState(() => createDraftSaver(setDraftError));
  const [precise, setPrecise] = useState(false);
  // The checkbox for the next download, and what the open upload was started as.
  const [singlePerson, setSinglePerson] = useState(false);
  const [openSinglePerson, setOpenSinglePerson] = useState(false);
  const [sourceCues, setSourceCues] = useState<Cue[]>([]);
  const [sourceForm, setSourceForm] = useState<FormData>();
  const [preciseProgress, setPreciseProgress] =
    useState<PreciseProgress | null>(null);
  const [uploaded, setUploaded] = useState(false);
  const [form, setForm] = useState<FormData>({
    url: '',
    language: '',
    title: '',
  });

  const youtubeMediaRef = useRef<HTMLAudioElement | HTMLVideoElement | null>(
    null,
  );
  const [currentTime, setCurrentTime] = useState(0);
  const [loading, setLoading] = useState(false);
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const [videoTitleState, setVideoTitleState] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [transcriptState, setTranscriptState] = useState<
    (ContentTranscriptTypes & { originalIndex: number })[]
  >([]);
  const [publicAudioUrlState, setPublicAudioUrlState] = useState('');
  const [secondsState, setSecondsState] = useState([]);
  const [onlyShowNonBaseLangState, setOnlyShowNonBaseLangState] =
    useState(false);
  const [formats, setFormats] = useState<YoutubeFormat[]>([]);
  const [formatSelectionRequired, setFormatSelectionRequired] = useState(false);
  const [formatDialogOpen, setFormatDialogOpen] = useState(false);
  const [formatListError, setFormatListError] = useState<string | null>(null);
  const [formatRetryError, setFormatRetryError] = useState<string | null>(null);
  const masterPlay =
    secondsState?.length > 0 ? secondsState[Math.floor(currentTime)] : '';

  const transcriptItemsNoBaseLang = useMemo(
    () =>
      transcriptState?.filter(
        (item) =>
          !item?.baseLang ||
          item?.baseLang === '' ||
          item?.baseLang?.trim() === '',
      ),
    [transcriptState],
  );

  const numberOfBaseLangLessItems = transcriptItemsNoBaseLang?.length;

  const { dispatchContent, setToastMessageState } = useFetchData();

  const refreshDrafts = useCallback(async () => {
    try {
      const res = await fetch('/api/uploadDrafts');
      if (res.ok) setDrafts((await res.json()).drafts);
    } catch (error) {
      console.error('Could not list upload drafts', error);
    }
  }, []);
  useEffect(() => {
    void refreshDrafts();
  }, [refreshDrafts]);

  /** The saved draft, if any, for the video and language in the form. */
  const matchingDraft = drafts.find(
    (d) =>
      d.form.language === form.language && sameVideo(d.form.url, form.url.trim()),
  );

  const reframeWanted = openSinglePerson && !formatSelectionRequired;
  const reframe = useReframe(draftKey, reframeWanted);

  const saveBatches = useCallback(
    (batches: Batch[]) => {
      if (draftKey) saveDraft(draftKey, { batches });
    },
    [draftKey, saveDraft],
  );

  // Normal uploads: save each edit, but not the transcript just loaded.
  const loadedTranscript = useRef(transcriptState);
  useEffect(() => {
    if (!draftKey || sourceCues.length) return;
    if (transcriptState === loadedTranscript.current) return;
    saveDraft(draftKey, {
      transcript: transcriptState.map(({ originalIndex, ...rest }) => rest),
    });
  }, [draftKey, sourceCues, transcriptState, saveDraft]);

  useMapTranscriptToSeconds({
    ref: youtubeMediaRef,
    content: sourceCues.length ? [] : transcriptState,
    secondsState,
    setSecondsState,
    setLoopSecondsState: () => {},
    loopTranscriptState: [],
  });

  const handleTimeUpdate = () => {
    if (youtubeMediaRef.current) {
      setCurrentTime(youtubeMediaRef.current.currentTime);
    }
  };

  const handlePause = () => {
    youtubeMediaRef.current?.pause();
  };

  const playFromHere = (time: number) => {
    if (!youtubeMediaRef.current) return;
    youtubeMediaRef.current.currentTime = time;
    youtubeMediaRef.current.play();
  };

  const uploadContentToDb = async (reviewed?: ContentTranscriptTypes[]) => {
    if (reframe.pending) {
      setMessage('Wait until the video has been reframed.');
      setLoading(false);
      return;
    }
    if (
      sourceCues.length &&
      (!reviewed || JSON.stringify(form) !== JSON.stringify(sourceForm))
    ) {
      setMessage('Restore the original download settings before saving.');
      setLoading(false);
      return;
    }
    try {
      const res = await fetch('/api/uploadYoutubeContent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: form.url,
          title: form.title,
          language: form.language.toLowerCase(),
          publicAudioUrl: publicAudioUrlState,
          publicVideoUrl: publicAudioUrlState
            .replace(/\.mp3$/, '.mp4')
            .replace('youtube', 'youtube-video'),
          isSinglePerson: openSinglePerson,
          transcript:
            reviewed ??
            transcriptState.map(({ originalIndex, ...rest }) => rest),
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setUploaded(true);
        if (draftKey) {
          await fetch('/api/uploadDrafts', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ key: draftKey, uploaded: true }),
          }).catch((error) => console.error('Draft not marked done', error));
          void refreshDrafts();
        }
        setMessage(
          `Success! ${data.contentUploaded ? 'Content uploaded ' : ''} ${
            data.audioUploaded ? 'Audio uploaded' : ''
          }${data.videoWarning ? ` Warning: ${data.videoWarning}` : ''}`,
        );

        if (data?.newContentData) {
          dispatchContent({
            type: 'addContent',
            newContentData: data.newContentData,
          });
          setToastMessageState('New content added!');
        }
      } else {
        setMessage(`Error: ${data.error}`);
      }
    } catch (err: any) {
      setMessage(`Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const checkYoutubeVideoLoads = async () => {
      if (form.url && !videoTitleState) {
        try {
          const res = await fetch(
            `https://www.youtube.com/oembed?url=${encodeURIComponent(
              form.url,
            )}&format=json`,
          );

          if (!res.ok) {
            // 404 or video not embeddable
            console.log('Video cannot be loaded or is private/removed');
            return;
          }

          const data = await res.json();
          console.log('## Video exists!');
          setVideoTitleState(data.title);
        } catch (err) {
          console.error('Fetch failed:', err);
        }
      }
    };

    if (form?.url === '' && videoTitleState) {
      setVideoTitleState('');
    }
    checkYoutubeVideoLoads();
  }, [form, videoTitleState]);

  const clearFormatSelection = () => {
    setFormats([]);
    setFormatSelectionRequired(false);
    setFormatDialogOpen(false);
    setFormatListError(null);
    setFormatRetryError(null);
  };

  const openUpload = (upload: {
    key: string;
    form: FormData;
    sourceCues?: Cue[];
    publicUrl: string;
    transcript: (ContentTranscriptTypes | DraftRow)[];
    batches: Batch[] | null;
    uploaded: boolean;
    singlePerson: boolean;
  }) => {
    const transcript = upload.transcript.map((item, originalIndex) => ({
      ...item,
      originalIndex,
    }));
    loadedTranscript.current = transcript;
    setDraftKey(upload.key);
    setSavedBatches(upload.batches);
    setUploaded(upload.uploaded);
    setOpenSinglePerson(upload.singlePerson && !!upload.key);
    setPreciseProgress(null);
    setSourceCues(upload.sourceCues ?? []);
    setSourceForm(upload.form);
    setPublicAudioUrlState(upload.publicUrl);
    setTranscriptState(transcript);
  };

  const askForFormat = (data: {
    formats?: YoutubeFormat[];
    formatListError?: string;
  }) => {
    setFormats(data.formats ?? []);
    setFormatListError(data.formatListError ?? null);
    setFormatSelectionRequired(true);
    setFormatDialogOpen(true);
    setMessage(
      'Audio downloaded. Pick a video and audio format to finish the video.',
    );
  };

  const resumeDraft = async (key: string) => {
    setLoading(true);
    setMessage(null);
    try {
      const res = await fetch(
        '/api/uploadDrafts?key=' + encodeURIComponent(key),
      );
      if (!res.ok) throw Error((await res.json()).error);
      const draft: UploadDraft = await res.json();
      const { source, progress } = draft;
      let media: Pick<
        UploadDraft['source'],
        'formatSelectionRequired' | 'formats' | 'formatListError'
      > = source;
      if (draft.mediaMissing) {
        setMessage('Downloading the missing audio or video again…');
        const restored = await fetch('/api/getYoutubeVideo', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...source.form,
            singlePerson: source.singlePerson,
            mediaOnly: true,
          }),
        });
        media = await restored.json();
        if (!restored.ok) throw Error((media as { error?: string }).error);
        // The earlier result went with the file, so its status is out of date.
        if (source.singlePerson && !media.formatSelectionRequired)
          await startReframe(key);
      }
      const restoredForm = source.form as FormData;
      clearFormatSelection();
      setForm(restoredForm);
      setPrecise(!!source.sourceCues);
      setSinglePerson(!!source.singlePerson);
      openUpload({
        key,
        form: restoredForm,
        sourceCues: source.sourceCues,
        publicUrl: source.publicUrl,
        transcript: progress?.transcript ?? source.transcript,
        batches: progress?.batches ?? null,
        uploaded: draft.uploaded,
        singlePerson: !!source.singlePerson,
      });
      setDraftError(null);
      if (media.formatSelectionRequired) askForFormat(media);
      else setMessage('Resumed your saved progress.');
    } catch (err: any) {
      setMessage(`Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const getYoutubeData = async () => {
    try {
      clearFormatSelection();
      const res = await fetch('/api/getYoutubeVideo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: form.url,
          title: form.title,
          language: form.language,
          precise: precise && isPreciseLanguage(form.language),
          singlePerson,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        const browserDraft =
          data.sourceCues && !matchingDraft
            ? findBrowserDraft(form.url, form.language, data.sourceCues)
            : null;
        if (browserDraft && data.draftKey)
          saveDraft(data.draftKey, { batches: browserDraft });
        openUpload({
          key: data.draftKey ?? '',
          form,
          sourceCues: data.sourceCues,
          publicUrl: data.publicUrl,
          transcript: data.transcript,
          batches: browserDraft,
          uploaded: false,
          singlePerson,
        });
        setDraftError(
          data.draftKey ? null : 'the draft folder could not be written',
        );
        void refreshDrafts();
        if (data.formatSelectionRequired) {
          askForFormat(data);
        } else {
          setMessage(`Success! File URL: ${data.publicUrl}`);
        }
      } else {
        setMessage(`Error: ${data.error}`);
      }
    } catch (err: any) {
      setMessage(`Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const retryVideoDownload = async ({
    videoFormatId,
    audioFormatId,
  }: {
    videoFormatId: string;
    audioFormatId: string;
  }) => {
    try {
      setLoading(true);
      setFormatRetryError(null);
      const res = await fetch('/api/getYoutubeVideo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: form.url,
          title: form.title,
          retryVideoOnly: true,
          videoFormatId,
          audioFormatId,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        // Before the format flag clears, so an old status is never shown.
        if (openSinglePerson && draftKey) await startReframe(draftKey);
        setFormatDialogOpen(false);
        setFormatSelectionRequired(false);
        setMessage('Video downloaded.');
      } else {
        setFormatRetryError(data.error ?? 'Video download failed');
        setFormatDialogOpen(true);
      }
    } catch (err: any) {
      setFormatRetryError(err.message);
      setFormatDialogOpen(true);
    } finally {
      setLoading(false);
    }
  };

  return {
    precise,
    setPrecise,
    sourceCues,
    sourceForm,
    form,
    setForm,
    loading,
    setLoading,
    message,
    setMessage,
    videoTitleState,
    getYoutubeData,
    transcriptState,
    setTranscriptState,
    publicAudioUrlState,
    youtubeMediaRef,
    handleTimeUpdate,
    masterPlay,
    uploadContentToDb,
    handlePause,
    playFromHere,
    isVideoPlaying,
    setIsVideoPlaying,
    onlyShowNonBaseLangState,
    setOnlyShowNonBaseLangState,
    numberOfBaseLangLessItems,
    formats,
    formatSelectionRequired,
    formatDialogOpen,
    setFormatDialogOpen,
    formatListError,
    formatRetryError,
    retryVideoDownload,
    preciseProgress,
    setPreciseProgress,
    uploaded,
    drafts,
    draftKey,
    draftError,
    singlePerson,
    setSinglePerson,
    reframe,
    reframeWanted,
    matchingDraft,
    resumeDraft,
    savedBatches,
    saveBatches,
  };
}
export function YoutubeUploadProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const state = useUploadState();
  return (
    <YoutubeUploadContext.Provider value={state}>
      {children}
    </YoutubeUploadContext.Provider>
  );
}
