import type { UploadDraftProgress } from '../types/upload-draft-types';

/**
 * Saves progress one request at a time per draft. Work that arrives during a
 * request replaces whatever was waiting, so the newest state always lands last.
 */
export function createDraftSaver(onResult: (error: string | null) => void) {
  const waiting = new Map<string, UploadDraftProgress>();
  const running = new Set<string>();
  async function run(key: string) {
    running.add(key);
    while (waiting.has(key)) {
      const progress = waiting.get(key)!;
      waiting.delete(key);
      try {
        const res = await fetch('/api/uploadDrafts', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key, progress }),
        });
        if (!res.ok) throw Error((await res.json()).error);
        onResult(null);
      } catch (error) {
        onResult(error instanceof Error ? error.message : String(error));
      }
    }
    running.delete(key);
  }
  return (key: string, progress: UploadDraftProgress) => {
    waiting.set(key, progress);
    if (!running.has(key)) void run(key);
  };
}
