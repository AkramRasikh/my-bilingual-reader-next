import { execFile } from 'node:child_process';

export function localAnalysis(
  directory: string,
  body: unknown,
  signal: AbortSignal,
) {
  return new Promise<Response>((resolve) => {
    const child = execFile(
      process.execPath,
      [
        '-r',
        'ts-node/register/transpile-only',
        'src/routes/transcripts/local.ts',
      ],
      { cwd: directory, signal, timeout: 300000, encoding: 'utf8' },
      (error, stdout) => {
        try {
          if (error) throw error;
          const result = JSON.parse(stdout);
          resolve(Response.json(result.data, { status: result.status }));
        } catch {
          resolve(
            Response.json(
              {
                error:
                  'Local analysis failed. Check TRANSCRIPT_FUNCTIONS_DIR and the Functions dependencies.',
              },
              { status: 503 },
            ),
          );
        }
      },
    );
    child.stdin?.on('error', () => {
      /* execFile reports startup failures */
    });
    child.stdin?.end(JSON.stringify(body));
  });
}
