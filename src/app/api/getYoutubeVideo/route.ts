import type { ContentTranscriptTypes } from '@/app/types/content-types';
import { startDraft } from '../uploadDrafts/drafts';
import {
  runYoutubeDownload,
  type YoutubeDownloadBody,
} from './runYoutubeDownload';

export async function POST(req: Request) {
  try {
    const body: YoutubeDownloadBody = await req.json();
    const result = await runYoutubeDownload(body);
    // Saved here, not in the browser, so a refresh mid-download loses nothing.
    if (result.status === 200 && result.body.transcript) {
      try {
        const { sourceCues, transcript, publicUrl, formats, formatListError } =
          result.body;
        result.body.draftKey = await startDraft({
          form: {
            url: body.url!,
            title: body.title!,
            language: body.language!,
          },
          sourceCues,
          transcript: transcript as ContentTranscriptTypes[],
          publicUrl: publicUrl!,
          formatSelectionRequired: !!result.body.formatSelectionRequired,
          formats,
          formatListError,
          singlePerson: body.singlePerson === true,
        });
      } catch (error) {
        console.error('Could not save the upload draft', error);
      }
    }
    return Response.json(result.body, { status: result.status });
  } catch (err) {
    console.error(err);
    return Response.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
