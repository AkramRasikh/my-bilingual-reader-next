import {
  uploadAudioCloudflare,
  uploadVideoCloudflare,
} from '@/app/shared-apis/upload-audio-cloudflare';
import { addContentLogic } from './uploadContentToFirebase';
import { v4 as uuidv4 } from 'uuid';

export async function POST(req: Request) {
  try {
    const { url, title, language, publicAudioUrl, publicVideoUrl, transcript } =
      await req.json();

    if (
      language === 'chinese' &&
      Array.isArray(transcript) &&
      transcript.some(
        (row) => row.endTime != null || !Number.isInteger(row.time),
      ) &&
      process.env.NEXT_PUBLIC_ENABLE_PRECISE_PUBLISH !== 'true'
    ) {
      return Response.json(
        {
          error:
            'Precise publishing is disabled until player support is available.',
        },
        { status: 403 },
      );
    }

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

    audioUploaded = await uploadAudioCloudflare({
      localAudioPath: 'http://localhost:3000' + publicAudioUrl,
      cloudFlareAudioName: title,
      language,
    });
    await uploadVideoCloudflare({
      localAudioPath: 'http://localhost:3000' + publicVideoUrl,
      cloudFlareAudioName: title,
      language,
    });

    const id = uuidv4();

    const newContentData = {
      id,
      title,
      hasAudio: audioUploaded,
      origin: 'youtube',
      content: transcript,
      url,
      createdAt: new Date().toISOString(),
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
