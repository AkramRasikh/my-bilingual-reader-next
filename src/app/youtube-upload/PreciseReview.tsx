'use client';
import { useEffect, useRef, useState } from 'react';
import {
  active,
  assemble,
  isPreciseLanguage,
  isOverlong,
  isUntranslated,
  isUntried,
  publish,
  windows,
  type DraftRow,
  type Batch,
} from '@/lib/transcript-processing/pipeline';
import { processBatches } from '@/lib/transcript-processing/process';
import { sameCues } from './browser-drafts';
import { useYoutubeUpload } from './YoutubeUploadProvider';

function download(data: unknown, name: string) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = name + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function label(word: DraftRow['vocab'][number]) {
  if (word.time == null) return 'Untimed';
  if (word.startEstimated && word.endEstimated) return 'Estimated';
  if (word.startEstimated) return 'Estimated start';
  if (word.endEstimated) return 'Estimated end';
  return 'Model';
}
// Enough to work through without burying the rest of the page.
const maxAttention = 10;
const initialRows = (b: Batch) => b.rows ?? assemble(b);
export default function PreciseReview() {
  const {
    sourceCues,
    sourceForm,
    publicAudioUrlState: audio,
    uploadContentToDb,
    loading,
    setLoading,
    formatSelectionRequired,
    setPreciseProgress,
    savedBatches,
    saveBatches,
    reframe,
  } = useYoutubeUpload();
  const language = isPreciseLanguage(sourceForm?.language)
    ? sourceForm.language
    : 'chinese';
  const spaced = language !== 'chinese';
  const [batches, setBatches] = useState<Batch[]>(() => {
    if (savedBatches && sameCues(savedBatches, sourceCues)) return savedBatches;
    return windows(sourceCues, language).map((b) => ({
      ...b,
      rows: assemble(b),
    }));
  });
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState('All');
  const [time, setTime] = useState(0);
  const [wordStart, setWordStart] = useState<number>();
  const [page, setPage] = useState(0);

  const media = useRef<HTMLAudioElement>(null);
  const job = useRef<AbortController | null>(null);
  const end = useRef<number | undefined>(undefined);
  const rows = batches.flatMap(initialRows);
  const latest = useRef(rows);
  latest.current = rows;
  const current = active(rows, time);
  useEffect(() => () => job.current?.abort(), []);
  useEffect(() => {
    const player = media.current!;
    let frame = 0;
    function tick() {
      if (end.current != null && player.currentTime >= end.current) {
        player.pause();
        end.current = undefined;
      }
      const t = player.currentTime;
      const list = latest.current;
      const row = active(list, t);
      const word = row?.vocab.find(
        (w) => w.time != null && w.time <= t && t < w.endTime!,
      );
      setTime(row?.time ?? -1);
      setWordStart(word?.start);
      if (!player.paused) frame = requestAnimationFrame(tick);
    }
    const play = () => {
      cancelAnimationFrame(frame);
      tick();
    };
    player.addEventListener('play', play);
    return () => {
      player.removeEventListener('play', play);
      cancelAnimationFrame(frame);
    };
  }, []);
  function replay(a: number, b: number) {
    const player = media.current!;
    end.current = b;
    player.currentTime = a;
    void player.play().catch((e) => setStatus(String(e)));
  }
  function save(next: Batch[], message: string) {
    setBatches(next);
    setStatus(message);
    saveBatches(next);
  }
  async function run(index?: number) {
    if (
      index !== undefined &&
      batches[index].rows?.some((r) => r.manual) &&
      !confirm('Replace manual edits in this batch?')
    )
      return;
    setStatus('Starting…');
    const controller = new AbortController();
    job.current = controller;
    setBusy(true);
    try {
      await processBatches(
        batches,
        audio,
        controller.signal,
        save,
        index,
        language,
      );
      setStatus('');
      if (controller.signal.aborted) setStatus('Stopped. Everything finished so far is saved.');
    } catch (e) {
      setStatus(String(e));
    } finally {
      setBusy(false);
    }
  }
  function change(i: number, r: DraftRow, replacement: DraftRow[], remove = 1) {
    const next = batches.slice(),
      group = initialRows(next[i]).slice();
    group.splice(
      group.indexOf(r),
      remove,
      ...replacement.map((x) => ({ ...x, manual: true })),
    );
    next[i] = { ...next[i], rows: group };
    save(next, 'Edited locally');
  }
  function regroup(i: number, row: DraftRow, split?: number) {
    const b = batches[i],
      group = initialRows(b);
    const following = group[group.indexOf(row) + 1];
    const stop = split ? row.end : following.end;
    const cuts = split ? [row.start, split, stop] : [row.start, stop];
    const text = Array.from(b.cues.map((c) => c.text).join(''));
    const offset = b.cues[0].start;
    // A split in a spaced language falls on a space: start the next row after it.
    const skipSpace = (at: number) => {
      while (at < stop && /\s/u.test(text[at - offset])) at++;
      return at;
    };
    const replacement = cuts.slice(1).map((end, j) => ({
      start: skipSpace(cuts[j]),
      end,
      targetLang: text.slice(skipSpace(cuts[j]) - offset, end - offset).join(''),
      baseLang: '',
      vocab: [],
    }));
    const all = group.map((other) => ({
      ...other,
      targetLang: text.slice(other.start - offset, other.end - offset).join(''),
      vocab: [],
    }));
    all.splice(
      group.indexOf(row),
      split ? 1 : 2,
      ...replacement.map((x) => ({ ...row, ...x })),
    );
    // Recompute just the affected intervals, preserving surrounding manual edits.
    const projected = assemble(b, undefined, 'Regrouped', all).filter(
      (r) => r.start >= row.start && r.end <= stop,
    );
    change(
      i,
      row,
      projected.map(({ start, end, time, endTime, id, targetLang }) => ({
        start,
        end,
        time,
        endTime,
        id,
        targetLang,
        baseLang: '',
        vocab: [],
        review: 'Grouping corrected. Review translation.',
      })),
      split ? 1 : 2,
    );
  }
  const matches = (r: DraftRow) =>
    filter === 'All' ||
    (filter === 'Needs review' && r.review) ||
    (filter === 'Estimated' && r.vocab.some((w) => label(w) !== 'Model')) ||
    (filter === 'Manually edited' && r.manual);
  const visible = batches
    .map((b, i) => ({ b, i }))
    .filter(({ b }) => initialRows(b).some(matches));
  const lastPage = Math.max(0, Math.ceil(visible.length / 3) - 1);
  const pageIndex = Math.min(lastPage, page);
  const untranslated = rows.filter(isUntranslated).length;
  const untried = rows.filter(isUntried).length;
  // Lines worth the user's time: failed, flagged, or too long to study from.
  const attention = batches.flatMap((batch, i) =>
    initialRows(batch)
      .filter((r) =>
        isUntranslated(r)
          ? !isUntried(r)
          : r.review || (!r.manual && isOverlong(r, batch, language)),
      )
      .map((row) => ({ i, row })),
  );
  const optional = attention.filter(({ row }) => !isUntranslated(row)).length;
  const retryable = batches.some((b) => {
    const list = initialRows(b);
    return list.some(isUntranslated) && !list.some((r) => r.manual);
  });
  const ready = !untranslated && !busy;
  const plural = (n: number, one: string, many: string) =>
    n + ' ' + (n === 1 ? one : many);
  const summary = busy
    ? `Preparing: ${rows.length - untranslated} of ${rows.length} lines translated`
    : ready
      ? 'Ready to upload'
      : untried === rows.length
        ? `${rows.length} subtitle lines to translate and break down`
        : untried
          ? plural(untranslated, 'line is', 'lines are') + ' not translated yet'
          : plural(untranslated, 'line needs', 'lines need') + ' a translation';
  // Feeds the step guide; counts change only as batches finish or rows are edited.
  useEffect(() => {
    setPreciseProgress({ rows: rows.length, untranslated, untried, busy });
  }, [setPreciseProgress, rows.length, untranslated, untried, busy]);
  return (
    <section className='w-lg space-y-3 rounded-lg border p-4 text-sm [&_button]:rounded [&_button]:border [&_button]:px-2 [&_button]:py-1 [&_button:disabled]:opacity-40 [&_input]:border-b'>
      <h2 className='text-base font-semibold'>{summary}</h2>
      {busy && (
        <progress
          aria-label='Lines translated'
          className='w-full'
          max={rows.length}
          value={rows.length - untranslated}
        />
      )}
      <div className='flex flex-wrap items-center gap-2'>
        {busy ? (
          <button onClick={() => job.current?.abort()}>Stop</button>
        ) : ready ? (
          <button
            className='bg-black font-medium text-white'
            disabled={loading || reframe.pending || formatSelectionRequired}
            onClick={() => {
              setLoading(true);
              void uploadContentToDb(publish(rows));
            }}
          >
            {loading ? 'Uploading…' : 'Upload video'}
          </button>
        ) : (
          retryable && (
            <button
              className='bg-black font-medium text-white'
              onClick={() => run()}
            >
              {untried === rows.length
                ? 'Prepare transcript'
                : untried
                  ? 'Continue preparing'
                  : 'Try all failed lines again'}
            </button>
          )
        )}
        {ready && (reframe.pending || formatSelectionRequired) && (
          <span className='text-amber-800'>
            {reframe.pending
              ? 'Waiting for the video to be reframed.'
              : 'Choose a video format under the form first.'}
          </span>
        )}
      </div>
      <p role='status'>{status}</p>
      <audio
        className='w-full'
        controls
        src={audio}
        ref={media}
        onSeeked={(e) => {
          setTime(e.currentTarget.currentTime);
          setWordStart(undefined);
        }}
        onPause={() => {
          end.current = undefined;
        }}
      />
      {!busy && attention.length > 0 && (
        <section aria-label='Lines to check' className='space-y-2'>
          <p className='text-gray-600'>
            {untranslated - untried > 0 &&
              'Lines without a translation must be fixed before uploading. '}
            {optional > 0 &&
              plural(optional, 'line is', 'lines are') +
                ' worth a look, but you can upload without checking.'}
          </p>
          {attention.slice(0, maxAttention).map(({ i, row }) => {
            const failed = isUntranslated(row);
            return (
              <article
                key={row.id}
                className={
                  'space-y-2 rounded border p-3 ' +
                  (failed ? 'border-red-300' : 'border-amber-300')
                }
              >
                <p className={failed ? 'text-red-700' : 'text-amber-800'}>
                  {failed
                    ? 'Needs a translation'
                    : isOverlong(row, batches[i], language)
                      ? 'Several subtitles were joined into one long line.'
                      : row.review}
                </p>
                <p className='text-lg'>{row.targetLang}</p>
                <textarea
                  aria-label='English translation'
                  className='field-sizing-content w-full resize-none border-b'
                  rows={1}
                  placeholder='Type the English here'
                  value={row.baseLang ?? ''}
                  onChange={(e) =>
                    change(i, row, [{ ...row, baseLang: e.target.value }])
                  }
                />
                <div className='flex gap-2'>
                  <button onClick={() => replay(row.time, row.endTime)}>
                    ▶ Listen
                  </button>
                  <button
                    title={`Redoes this line and the ${initialRows(batches[i]).length - 1} around it`}
                    onClick={() => run(i)}
                  >
                    Try again
                  </button>
                  <button
                    disabled={failed}
                    onClick={() =>
                      change(i, row, [{ ...row, review: undefined }])
                    }
                  >
                    Looks fine
                  </button>
                </div>
              </article>
            );
          })}
          {attention.length > maxAttention && (
            <p>
              {attention.length - maxAttention} more will show as you clear
              these.
            </p>
          )}
        </section>
      )}
      <details>
        <summary className='cursor-pointer'>All lines and advanced tools</summary>
        <div className='mt-2 flex flex-wrap gap-2'>
          <button
            onClick={() => {
              if (
                untranslated > 0 &&
                !confirm(
                  untranslated +
                    ' lines have no translation. Export anyway?',
                )
              )
                return;
              download(publish(rows), 'transcript');
            }}
          >
            Export transcript
          </button>
          <button onClick={() => download(batches, 'alignment-draft')}>
            Export draft
          </button>
        </div>
      <select
        aria-label='Show utterances'
        value={filter}
        onChange={(e) => {
          setFilter(e.target.value);
          setPage(0);
        }}
      >
        {['All', 'Needs review', 'Estimated', 'Manually edited'].map((f) => (
          <option key={f}>{f}</option>
        ))}
      </select>
      <div className='max-h-160 overflow-auto'>
        <div className='flex items-center justify-between'>
          <button disabled={!pageIndex} onClick={() => setPage(pageIndex - 1)}>
            Previous
          </button>
          {visible.length
            ? 'Page ' + (pageIndex + 1) + ' / ' + (lastPage + 1)
            : 'No matches'}
          <button
            disabled={pageIndex >= lastPage}
            onClick={() => setPage(pageIndex + 1)}
          >
            Next
          </button>
        </div>
        {visible
          .slice(pageIndex * 3, pageIndex * 3 + 3)
          .map(({ b: batch, i }) => (
            <div key={i}>
              <div className='my-2 flex items-center justify-between bg-slate-100 p-2'>
                Batch {i + 1} · {batch.tokens ? 'Audio aligned' : 'Cue timing'}
                <button disabled={busy} onClick={() => run(i)}>
                  Retry batch
                </button>
              </div>
              {batch.error && <p className='text-amber-800'>{batch.error}</p>}
              {initialRows(batch).map((r, j, group) => {
                if (!matches(r)) return null;
                const unchanged = (line: DraftRow) =>
                  Array.from(batch.cues.map((c) => c.text).join(''))
                    .slice(
                      line.start - batch.cues[0].start,
                      line.end - batch.cues[0].start,
                    )
                    .join('') === line.targetLang;
                const edit = (patch: Partial<DraftRow>) =>
                  change(i, r, [{ ...r, ...patch }]);
                return (
                  <article
                    key={r.id}
                    className={
                      'space-y-2 border-b p-3 ' +
                      (current?.id === r.id ? 'bg-sky-50' : '')
                    }
                  >
                    <button onClick={() => replay(r.time, r.endTime)}>
                      ▶ {r.time.toFixed(3)} – {r.endTime.toFixed(3)}
                    </button>
                    {r.manual && <span> Edited</span>}
                    {r.review && <p className='text-amber-800'>{r.review}</p>}
                    <p className='text-xl'>{r.targetLang}</p>
                    <p>{r.transliteration}</p>
                    <p>{r.baseLang}</p>
                    <div className='flex flex-wrap gap-1'>
                      {r.vocab.map((w) => (
                        <button
                          key={w.start}
                          disabled={w.time == null}
                          onClick={() => replay(w.time!, w.endTime!)}
                          className={
                            current?.id === r.id && wordStart === w.start
                              ? 'bg-sky-200'
                              : ''
                          }
                        >
                          <b>{w.surfaceForm}</b>
                          <br />
                          {w.transliteration}
                          <br />
                          {w.meaning}
                          <br />
                          <small
                            className={
                              label(w) === 'Model'
                                ? 'text-green-800'
                                : 'text-amber-800'
                            }
                          >
                            {label(w)}
                          </small>
                        </button>
                      ))}
                    </div>
                    <details>
                      <summary>Source and breakdown</summary>
                      {batch.cues
                        .filter(
                          (c) =>
                            c.start < r.end &&
                            c.start + Array.from(c.text).length > r.start,
                        )
                        .map((c) => (
                          <p key={c.start}>
                            {c.id} · {c.rawText}
                          </p>
                        ))}
                      <p>{r.meaning}</p>
                      <p>{r.sentenceStructure}</p>
                    </details>
                    <details>
                      <summary>Edit and regroup</summary>
                      <fieldset disabled={busy} className='space-y-2'>
                        {(
                          [
                            'targetLang',
                            'baseLang',
                            'transliteration',
                            'meaning',
                            'sentenceStructure',
                          ] as const
                        ).map((k) => (
                          <label key={k} className='block'>
                            {k}
                            <input
                              className='w-full'
                              value={r[k] ?? ''}
                              onChange={(e) =>
                                edit(
                                  k === 'targetLang'
                                    ? {
                                        targetLang: e.target.value,
                                        vocab: [],
                                        meaning: '',
                                        sentenceStructure: '',
                                        transliteration: '',
                                        baseLang: '',
                                        review:
                                          'Text changed. Check timing and translation.',
                                      }
                                    : { [k]: e.target.value },
                                )
                              }
                            />
                          </label>
                        ))}
                        {r.vocab.map((w, n) => (
                          <div key={w.start}>
                            {w.surfaceForm}{' '}
                            {(['meaning', 'transliteration'] as const).map(
                              (k) => (
                                <input
                                  key={k}
                                  aria-label={k}
                                  value={w[k] ?? ''}
                                  onChange={(e) =>
                                    edit({
                                      vocab: r.vocab.map((v, m) =>
                                        m === n
                                          ? { ...v, [k]: e.target.value }
                                          : v,
                                      ),
                                    })
                                  }
                                />
                              ),
                            )}
                          </div>
                        ))}
                        <button
                          disabled={
                            !group[j + 1] ||
                            !unchanged(r) ||
                            !unchanged(group[j + 1])
                          }
                          onClick={() => regroup(i, r)}
                        >
                          Merge with next
                        </button>
                        <select
                          disabled={!unchanged(r)}
                          aria-label='Split after'
                          value=''
                          onChange={(e) =>
                            regroup(i, r, Number(e.target.value))
                          }
                        >
                          <option disabled value=''>
                            Split after…
                          </option>
                          {Array.from(r.targetLang).map((c, k, all) =>
                            spaced ? (
                              // Split at each space, after the word before it.
                              c === ' ' && (
                                <option key={k} value={r.start + k}>
                                  …{all.slice(Math.max(0, k - 20), k).join('')}
                                </option>
                              )
                            ) : (
                              k < all.length - 1 && (
                                <option key={k} value={r.start + k + 1}>
                                  {k + 1} · {c}
                                </option>
                              )
                            ),
                          )}
                        </select>
                        {r.review && (
                          <button
                            disabled={
                              !r.targetLang.trim() || !r.baseLang.trim()
                            }
                            onClick={() => edit({ review: undefined })}
                          >
                            Mark reviewed
                          </button>
                        )}
                      </fieldset>
                    </details>
                  </article>
                );
              })}
            </div>
          ))}
      </div>
      </details>
    </section>
  );
}
