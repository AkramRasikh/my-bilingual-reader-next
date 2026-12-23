'use client';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  isPreciseLanguage,
  type Cue,
  type DraftRow,
} from '@/lib/transcript-processing/pipeline';
import type { ContentTranscriptTypes } from '../types/content-types';
import useMapTranscriptToSeconds from '../LearningScreen/hooks/useMapTranscriptToSeconds';
import { useFetchData } from '../Providers/FetchDataProvider';
import type { PreciseProgress } from './upload-steps';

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

function useUploadState() {
  const [precise, setPrecise] = useState(false);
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
          transcript:
            reviewed ??
            transcriptState.map(({ originalIndex, ...rest }) => rest),
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setUploaded(true);
        setMessage(
          `Success! ${data.contentUploaded ? 'Content uploaded ' : ''} ${
            data.audioUploaded ? 'Audio uploaded' : ''
          }`,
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
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setUploaded(false);
        setPreciseProgress(null);
        setSourceCues(data.sourceCues ?? []);
        setSourceForm(form);
        setPublicAudioUrlState(data.publicUrl);
        setTranscriptState(
          data.transcript.map((item: DraftRow, index: number) => ({
            ...item,
            originalIndex: index,
          })),
        );
        if (data.formatSelectionRequired) {
          setFormats(data.formats ?? []);
          setFormatListError(data.formatListError ?? null);
          setFormatSelectionRequired(true);
          setFormatDialogOpen(true);
          setMessage(
            'Audio downloaded. Pick a video and audio format to finish the video.',
          );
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
        setFormatSelectionRequired(false);
        setFormatDialogOpen(false);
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
