import { useCallback, useEffect, useState } from 'react';
import { isReframing, type ReframeStatus } from '../types/reframe-types';

const POLL_MS = 2000;

/**
 * The reframing of the open upload. Starts it when `wanted` and never tried,
 * and follows it until it ends. `pending` means: do not upload the video yet.
 */
export function useReframe(key: string, wanted: boolean) {
  const [state, setState] = useState<{
    key: string;
    status: ReframeStatus | null;
  }>({ key: '', status: null });
  // A result for the upload that was open before never counts for this one.
  const status = wanted && state.key === key ? state.status : null;

  const request = useCallback(
    async (action?: 'start' | 'original') => {
      let next: ReframeStatus | null;
      try {
        const res = action
          ? await fetch('/api/reframeVideo', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ key, action }),
            })
          : await fetch('/api/reframeVideo?key=' + encodeURIComponent(key));
        const body = await res.json();
        if (!res.ok) throw Error(body.error);
        next = body.status;
      } catch (error) {
        next = {
          state: 'error',
          progress: 0,
          pid: 0,
          updatedAt: Date.now(),
          error: error instanceof Error ? error.message : String(error),
        };
      }
      return next;
    },
    [key],
  );

  useEffect(() => {
    if (!key || !wanted) return;
    let current = true;
    void (async () => {
      const next =
        (await request()) ?? (current ? await request('start') : null);
      if (current) setState({ key, status: next });
    })();
    return () => {
      current = false;
    };
  }, [key, wanted, request]);

  useEffect(() => {
    if (!isReframing(status)) return;
    let current = true;
    const timer = setTimeout(async () => {
      const next = await request();
      if (current) setState({ key, status: next });
    }, POLL_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [key, status, request]);

  const act = async (action: 'start' | 'original') => {
    const next = await request(action);
    setState({ key, status: next });
  };
  return {
    status,
    pending: !!key && wanted && (!status || isReframing(status)),
    start: () => act('start'),
    useOriginal: () => act('original'),
  };
}
