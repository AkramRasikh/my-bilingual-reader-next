/** Written by the reframe tool (see its status.py), plus `original` from here. */
export type ReframeStatus = {
  state:
    | 'queued'
    | 'detecting'
    | 'rendering'
    | 'done'
    /** The tool kept the original on purpose; see `reason`. */
    | 'skipped'
    | 'error'
    /** The user chose the original over the reframed video. */
    | 'original';
  progress: number;
  pid: number;
  updatedAt: number;
  reason?: string;
  error?: string;
  stats?: { fitted: number; bytesBefore: number; bytesAfter?: number };
};

export const isReframing = (status: ReframeStatus | null) =>
  !!status && ['queued', 'detecting', 'rendering'].includes(status.state);
