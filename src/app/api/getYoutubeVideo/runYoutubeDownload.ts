import {
  parseCues,
  assemble,
  isPreciseLanguage,
} from '@/lib/transcript-processing/pipeline';
import fs from 'fs';
import fsPromise from 'fs/promises';
import path from 'path';
import os from 'os';
import { japanese, chinese, arabic, french } from '@/app/languages';
import squashSubtitles from './squashSubtitles';
import { downloadTargetLangSubs } from './downloadTargetLangSubs';
import { downloadBaseLangHumanSubs } from './downloadBaseLangMachineSubs';
import { downloadYoutubeAudio } from './downloadYoutubeAudio';
import { sanitizeFilename } from './santizeFilename';
import { downloadYoutubeVideo } from './downloadYoutubeVideo';
import { restoreOriginalVideo } from './videoFiles';
import { listYoutubeFormats } from './listYoutubeFormats';
import { isYoutubeFormatId, type YoutubeFormat } from './youtubeFormats';
import { getYoutubeVideoId } from '@/utils/youtube-video-id';
import * as OpenCC from 'opencc-js';

const googleLanguagesKey: Record<string, string> = {
  [japanese]: 'ja',
  [chinese]: 'zh',
  [arabic]: 'ar',
  [french]: 'fr',
};

const pickChineseSubtitleFile = (files: string[]) => {
  const zhSrtFiles = files.filter((f) => f.includes('zh') && f.includes('srt'));
  const traditional = zhSrtFiles.find((f) => /zh-(TW|Hant|HK)/i.test(f));
  if (traditional) return traditional;

  const simplified = zhSrtFiles.find((f) => /zh-(Hans|CN)/i.test(f));
  if (simplified) return simplified;

  return zhSrtFiles[0];
};

const traditionalToSimplifiedTW = OpenCC.Converter({ from: 'tw', to: 'cn' });
const traditionalToSimplifiedHK = OpenCC.Converter({ from: 'hk', to: 'cn' });

const getTraditionalChineseConverter = (subtitleFile: string) =>
  /zh-(HK)/i.test(subtitleFile)
    ? traditionalToSimplifiedHK
    : traditionalToSimplifiedTW;

const youtubeAudioPath = path.join(process.cwd(), 'public', 'youtube');
const youtubeVideoPath = path.join(process.cwd(), 'public', 'youtube-video');

// Media is named after the video, so one title never picks up another video's
// file, and changing the title does not download everything again.
const mediaBaseName = (url: string, title: string) =>
  getYoutubeVideoId(url) ?? sanitizeFilename(String(title));

const findDownloadedFile = (dir: string, baseName: string) => {
  const files = fs.readdirSync(dir);
  return files.find((f) => f.startsWith(baseName + '.'));
};

export type YoutubeDownloadBody = {
  precise?: boolean;
  url?: string;
  title?: string;
  language?: string;
  retryVideoOnly?: boolean;
  /** Prefer 1080p: reframing zooms in, then makes the result 720p. */
  singlePerson?: boolean;
  /** Fetch missing media for a saved draft, leaving its transcript alone. */
  mediaOnly?: boolean;
  videoFormatId?: string;
  audioFormatId?: string;
};

export type YoutubeDownloadResponse = {
  status: number;
  body: {
    error?: string;
    transcript?: unknown;
    sourceCues?: ReturnType<typeof parseCues>;
    publicUrl?: string;
    publicVideoUrl?: string | null;
    formatSelectionRequired?: boolean;
    formats?: YoutubeFormat[];
    formatListError?: string;
    /** Where the upload page saves its progress. */
    draftKey?: string;
  };
};

const retryVideoDownload = async ({
  url,
  title,
  videoFormatId,
  audioFormatId,
}: YoutubeDownloadBody): Promise<YoutubeDownloadResponse> => {
  if (!url || !title || !videoFormatId || !audioFormatId) {
    return {
      status: 400,
      body: {
        error: 'Missing either: url, title, videoFormatId or audioFormatId',
      },
    };
  }

  if (!isYoutubeFormatId(videoFormatId) || !isYoutubeFormatId(audioFormatId)) {
    return {
      status: 400,
      body: { error: 'Invalid video or audio format id' },
    };
  }

  const baseName = mediaBaseName(url, title);
  const videoOutputPath = path.join(youtubeVideoPath, `${baseName}.%(ext)s`);

  try {
    await downloadYoutubeVideo({
      outTemplate: videoOutputPath,
      url,
      videoFormatId,
      audioFormatId,
    });
  } catch (error) {
    return {
      status: 500,
      body: {
        error: error instanceof Error ? error.message : 'Video download failed',
      },
    };
  }

  const file = findDownloadedFile(youtubeVideoPath, baseName);
  if (!file) {
    return {
      status: 500,
      body: { error: 'Video download finished but file not found.' },
    };
  }

  return {
    status: 200,
    body: {
      publicVideoUrl: `/youtube-video/${encodeURIComponent(file)}`,
      formatSelectionRequired: false,
    },
  };
};

const describeFormats = async (url: string) => {
  try {
    return { formats: await listYoutubeFormats(url) };
  } catch (error) {
    console.error('## Failed to list formats', error);
    return {
      formats: [] as YoutubeFormat[],
      formatListError:
        error instanceof Error ? error.message : 'Failed to list formats',
    };
  }
};

const downloadMissingMedia = async ({
  url,
  title,
  language,
  singlePerson,
}: YoutubeDownloadBody): Promise<YoutubeDownloadResponse> => {
  if (!url || !title || !language)
    return {
      status: 400,
      body: { error: 'Missing either: url, title or language' },
    };
  const baseName = mediaBaseName(url, title);
  if (!fs.existsSync(path.join(youtubeAudioPath, `${baseName}.mp3`)))
    await downloadYoutubeAudio({
      outTemplate: path.join(youtubeAudioPath, `${baseName}.%(ext)s`),
      url,
      automaticClient: isPreciseLanguage(language),
    });
  const videoReady =
    (await restoreOriginalVideo(baseName)) ||
    fs.existsSync(path.join(youtubeVideoPath, `${baseName}.mp4`)) ||
    (await downloadYoutubeVideo({
      outTemplate: path.join(youtubeVideoPath, `${baseName}.%(ext)s`),
      url,
      highQuality: singlePerson,
    }));
  return {
    status: 200,
    body: {
      formatSelectionRequired: !videoReady,
      ...(videoReady ? {} : await describeFormats(url)),
    },
  };
};

export async function runYoutubeDownload(
  input: YoutubeDownloadBody,
): Promise<YoutubeDownloadResponse> {
  const { url, title, language, retryVideoOnly } = input;

  if (retryVideoOnly) {
    return retryVideoDownload(input);
  }
  if (input.mediaOnly) return downloadMissingMedia(input);

  console.log('## ', {
    url,
    title,
    language,
  });

  if (!url || !title || !language) {
    return {
      status: 400,
      body: { error: 'Missing either: url, title or language' },
    };
  }

  // Step 1: Try downloading human-generated English subs
  const tmpDir = await fsPromise.mkdtemp(path.join(os.tmpdir(), 'yt-'));
  const outputTemplate = path.join(tmpDir, 'video');

  const googleLangCode = googleLanguagesKey[language] as string;
  try {
    await downloadTargetLangSubs({ outputTemplate, url, googleLangCode });
  } catch (error) {
    console.log('## Failed to get Japaneses subs');
    return {
      status: 500,
      body: {
        error:
          error instanceof Error ? error.message : 'Failed to get subtitles',
      },
    };
  }

  const targetLangFiles = await fsPromise.readdir(tmpDir);

  console.log('## targetLangFiles', targetLangFiles);

  const targetLangFilesFiltered =
    language === chinese
      ? pickChineseSubtitleFile(targetLangFiles)
      : language === arabic
        ? targetLangFiles.find((f) => f.endsWith('.ar.srt'))
        : language === french
          ? targetLangFiles.find((f) => f.endsWith('.fr.srt'))
          : targetLangFiles.find((f) => f.endsWith('.ja.srt'));

  const isTraditionalChineseSubtitle =
    language === chinese &&
    !!targetLangFilesFiltered &&
    /zh-(TW|Hant|HK)/i.test(targetLangFilesFiltered);

  if (!targetLangFilesFiltered) {
    return {
      status: 404,
      body: { error: `No ${language} subtitles found` },
    };
  }

  const baseName = mediaBaseName(url, title);
  const audioOutputPath = path.join(youtubeAudioPath, `${baseName}.%(ext)s`);
  const videoOutputPath = path.join(youtubeVideoPath, `${baseName}.%(ext)s`);

  let videoDownloaded = false;
  let audioDownloaded = false;
  try {
    await downloadYoutubeAudio({
      outTemplate: audioOutputPath,
      url,
      // The forced android client is often refused, so precise languages
      // let yt-dlp choose a working client.
      automaticClient: isPreciseLanguage(language),
    });
    audioDownloaded = true;
  } catch (error) {
    if (isPreciseLanguage(language)) {
      const detail =
        error instanceof Error
          ? error.message.split('\n').find((line) => line.startsWith('ERROR:'))
          : undefined;
      return {
        status: 502,
        body: { error: detail ?? 'Unable to download YouTube audio.' },
      };
    }
    console.log('## failed to get audio ', error);
  }
  try {
    // A fresh start must not pick up a video that was already reframed.
    if (audioDownloaded)
      videoDownloaded =
        (await restoreOriginalVideo(baseName)) ||
        (await downloadYoutubeVideo({
          outTemplate: videoOutputPath,
          url,
          highQuality: input.singlePerson,
        }));
  } catch (error) {
    console.log('## failed to get video ', error);
  }

  const file = findDownloadedFile(youtubeAudioPath, baseName);
  if (!file) {
    return {
      status: 500,
      body: { error: 'Download finished but file not found.' },
    };
  }

  const publicUrl = `/youtube/${encodeURIComponent(file)}`;
  const publicVideoUrl = `/youtube-video/${encodeURIComponent(file)}`;

  try {
    await downloadBaseLangHumanSubs({ outputTemplate, url });
  } catch (error) {
    console.log('## Failed to get English subs', error);
  }

  // Find the downloaded subtitle file
  const engFiles = await fsPromise.readdir(tmpDir);

  const engSrtFile = engFiles.find((f) => f.includes('en'));

  // Read and process subtitles
  let englishBlocks: string[] = [];
  if (engSrtFile) {
    const engRaw = await fsPromise.readFile(
      path.join(tmpDir, engSrtFile),
      'utf-8',
    );
    englishBlocks = engRaw.split(/\n\s*\n/); // split by blank lines
  }

  const targetRaw = await fsPromise.readFile(
    path.join(tmpDir, targetLangFilesFiltered),
    'utf-8',
  );

  const sourceCues =
    isPreciseLanguage(language) && input.precise === true
      ? parseCues(
          targetRaw,
          isTraditionalChineseSubtitle
            ? getTraditionalChineseConverter(targetLangFilesFiltered)
            : undefined,
          language,
        )
      : undefined;
  const subtitles: {
    index: number;
    start: string;
    end: string;
    targetLang: string;
    baseLang: string;
  }[] = [];
  const targetBlocks = targetRaw.split(/\n\s*\n/);
  if (!sourceCues)
    targetBlocks.forEach((block, index) => {
      const lines = block.trim().split('\n');
      if (lines.length >= 3) {
        const time = lines[1].split(' --> ');
        const rawText = lines.slice(2).join(' ').replace(/\r/g, '');
        const text = isTraditionalChineseSubtitle
          ? getTraditionalChineseConverter(targetLangFilesFiltered)(rawText)
          : rawText;

        // Try to find matching English block
        const engBlock = englishBlocks[index];
        let baseLang = '';
        if (engBlock) {
          const engLines = engBlock.trim().split('\n');
          if (engLines.length >= 3) {
            baseLang = engLines.slice(2).join(' ').replace(/\r/g, '');
          }
        }

        subtitles.push({
          index,
          start: time[0],
          end: time[1],
          targetLang: text,
          baseLang, // ✅ aligned English text if exists
        });
      }
    });

  const transcript = sourceCues
    ? sourceCues.flatMap((cue) => assemble({ cues: [cue] }))
    : squashSubtitles(subtitles, language === chinese || language === japanese);

  if (videoDownloaded) {
    return {
      status: 200,
      body: {
        ...(sourceCues ? { sourceCues } : {}),
        transcript,
        publicUrl,
        publicVideoUrl,
        formatSelectionRequired: false,
      },
    };
  }

  return {
    status: 200,
    body: {
      ...(sourceCues ? { sourceCues } : {}),
      transcript,
      publicUrl,
      publicVideoUrl: null,
      formatSelectionRequired: true,
      ...(await describeFormats(url)),
    },
  };
}
