import {
  uploadAudioCloudflare,
  uploadVideoCloudflare,
} from '@/app/shared-apis/upload-audio-cloudflare';
import { getVideoFolderViaLang } from '@/app/shared-apis/delete-video-cloudflare';
import { addContentLogic, contentExists } from './uploadContentToFirebase';
import { getYoutubeVideoId } from '@/utils/youtube-video-id';
import { v4 as uuidv4 } from 'uuid';

export async function POST(req: Request) {
  try {
    const {
      url,
      title,
      language,
      publicAudioUrl,
      publicVideoUrl,
      transcript,
      isSinglePerson,
    } = await req.json();

    let contentUploaded = false;
    let audioUploaded = false;

    if (!url || !title || !language || !publicAudioUrl || !transcript) {
      return new Response(
        JSON.stringify({
          error:
            'Missing either: url, title, language, publicAudioUrl or transcript',
        }),
        {
          status: 400,
        },
      );
    }

    // The YouTube video ID is the content ID (as checkpoint imports use), so
    // a video can only be uploaded once per language. Checked before any
    // media upload.
    const id = getYoutubeVideoId(url) ?? uuidv4();
    if (await contentExists({ language, id })) {
      return Response.json(
        { error: `Content for this video already exists (id ${id}).` },
        { status: 409 },
      );
    }

    audioUploaded = await uploadAudioCloudflare({
      localAudioPath: 'http://localhost:3000' + publicAudioUrl,
      cloudFlareAudioName: title,
      language,
    });
    // The content is still saved without its video: the local file is kept and
    // can be added to R2 by hand, so say where it is and what to name it.
    const videoUploaded = await uploadVideoCloudflare({
      localAudioPath: 'http://localhost:3000' + publicVideoUrl,
      cloudFlareAudioName: title,
      language,
    }).catch((error) => {
      console.error('Video upload failed', error);
      return false;
    });
    const videoWarning = videoUploaded
      ? undefined
      : `The video was not uploaded. Add public${decodeURIComponent(publicVideoUrl ?? '')} to R2 as ${getVideoFolderViaLang(language)}/${title}.mp4`;

    const newContentData = {
      id,
      title,
      hasAudio: audioUploaded,
      origin: 'youtube',
      content: transcript,
      url,
      createdAt: new Date().toISOString(),
      ...(isSinglePerson === true ? { isSinglePerson } : {}),
    };
    const resUploadContent = await addContentLogic({
      id,
      language,
      content: newContentData,
    });

    contentUploaded = Boolean(resUploadContent);

    return new Response(
      JSON.stringify({
        contentUploaded,
        audioUploaded,
        videoWarning,
        newContentData: newContentData,
      }),
      {
        headers: { 'Content-Type': 'application/json' },
      },
    );
  } catch (err) {
    console.error(err);
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : String(err),
      }),
      {
        status: 500,
      },
    );
  }
}
