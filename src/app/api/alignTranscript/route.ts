import { spawn } from 'node:child_process';
import { realpath } from 'node:fs/promises';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { isPreciseLanguage } from '@/lib/transcript-processing/pipeline';

// Whisper language codes for the alignment worker.
const whisperCodes = { chinese: 'zh', french: 'fr' };

export async function POST(req: Request) {
  if (req.headers.get('content-type') !== 'application/json')
    return new Response(null, { status: 415 });
  const { audio, windows, language } = await req.json();
  if (
    !isPreciseLanguage(language) ||
    typeof audio !== 'string' ||
    !/^\/youtube\/[^/]+\.mp3$/i.test(audio) ||
    !Array.isArray(windows) ||
    windows.length > 1000 ||
    !windows.length ||
    windows.some(
      (w) =>
        !Number.isSafeInteger(w?.index) ||
        !Number.isSafeInteger(w.a) ||
        !Number.isSafeInteger(w.b) ||
        w.a < 0 ||
        w.b <= w.a ||
        w.b - w.a > 90000 ||
        typeof w.text !== 'string' ||
        w.text.length > 1200,
    )
  )
    return Response.json(
      { error: 'Invalid alignment request' },
      { status: 400 },
    );
  const dir = path.resolve('public/youtube');
  const file = await realpath(
    path.join(dir, decodeURIComponent(audio.slice(9))),
  ).catch(() => '');
  if (path.dirname(file) !== dir || !file.endsWith('.mp3'))
    return Response.json({ error: 'Missing local audio' }, { status: 404 });
  const worker = spawn(
    process.env.ALIGNMENT_PYTHON || 'python3',
    [
      path.resolve('scripts/alignment/worker.py'),
      file,
      whisperCodes[language],
    ],
    { stdio: ['pipe', 'pipe', 'inherit'] },
  );
  let cancelled = false;
  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();
      const stop = () => {
        worker.kill();
      };
      req.signal.addEventListener('abort', stop);
      worker.stdin.on('error', stop);
      worker.on('error', () => {
        /* close also fires on spawn failure */
      });
      createInterface({ input: worker.stdout }).on('line', (line) => {
        if (!cancelled && line.startsWith('{'))
          controller.enqueue(encoder.encode(line + '\n'));
      });
      worker.on('close', () => {
        req.signal.removeEventListener('abort', stop);
        if (!cancelled) controller.close();
      });
      worker.stdin.end(JSON.stringify(windows));
    },
    cancel() {
      cancelled = true;
      worker.kill();
    },
  });
  return new Response(stream, {
    headers: {
      'Content-Type': 'application/x-ndjson',
      'Cache-Control': 'no-store',
    },
  });
}
