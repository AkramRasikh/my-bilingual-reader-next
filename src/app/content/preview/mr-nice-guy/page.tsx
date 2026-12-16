'use client';

import transcript from '../../fixtures/mr-nice-guy.json';
import { useEffect, useRef, useState } from 'react';

type Word = {
  surfaceForm: string;
  meaning: string;
  transliteration?: string;
  time?: number;
  endTime?: number;
  startEstimated?: boolean;
  endEstimated?: boolean;
};

type Line = {
  id: string;
  time: number;
  endTime?: number;
  targetLang: string;
  baseLang: string;
  meaning?: string;
  sentenceStructure?: string;
  transliteration?: string;
  vocab?: Word[];
};

const lines = transcript as Line[];

export default function MrNiceGuyPreview() {
  const media = useRef<HTMLVideoElement>(null);
  const stopAt = useRef<number>();
  const [time, setTime] = useState(0);

  useEffect(() => {
    const player = media.current;
    if (!player) return;
    let frame = 0;
    const tick = () => {
      if (stopAt.current != null && player.currentTime >= stopAt.current) {
        player.pause();
        stopAt.current = undefined;
      }
      setTime(player.currentTime);
      if (!player.paused) frame = requestAnimationFrame(tick);
    };
    const play = () => {
      cancelAnimationFrame(frame);
      tick();
    };
    player.addEventListener('play', play);
    player.addEventListener('seeked', tick);
    return () => {
      cancelAnimationFrame(frame);
      player.removeEventListener('play', play);
      player.removeEventListener('seeked', tick);
    };
  }, []);

  const active = lines.findLast(
    (line) => line.time <= time && time < (line.endTime ?? Infinity),
  );

  const replay = (start: number, end: number) => {
    const player = media.current;
    if (!player) return;
    stopAt.current = end;
    player.currentTime = start;
    void player.play();
  };

  return (
    <main className="mx-auto grid max-w-6xl gap-5 p-5 lg:grid-cols-2">
      <section className="space-y-3 lg:sticky lg:top-4 lg:self-start">
        <h1 className="text-2xl font-semibold">Mr Nice Guy · Local playback preview</h1>
        <p>Fixture transcript only. Nothing is saved to Firebase.</p>
        <video ref={media} controls className="w-full rounded" src="/youtube-video/mr-nice-guy.mp4" />
        <p>Playback time {time.toFixed(3)} s</p>
        {active && <p className="text-xl">{active.targetLang}<br/><span className="text-base">{active.baseLang}</span></p>}
      </section>
      <section className="max-h-[85vh] space-y-3 overflow-y-auto">
        {lines.map((line) => (
          <article key={line.id} className={`rounded border p-3 ${active?.id === line.id ? 'bg-sky-50' : ''}`}>
            <button onClick={() => replay(line.time, line.endTime ?? lines[lines.indexOf(line)+1]?.time ?? line.time+5)}>
              ▶ {line.time.toFixed(3)}–{line.endTime?.toFixed(3) ?? 'legacy end'}
            </button>
            <p className="text-xl">{line.targetLang}</p>
            <p>{line.baseLang}</p>
            <div className="flex flex-wrap gap-1">
              {line.vocab?.map((word, index) => (
                <button key={`${line.id}-${index}`} disabled={word.time == null || word.endTime == null}
                  onClick={() => replay(word.time!, word.endTime!)}
                  className={`rounded border p-2 ${word.time != null && time >= word.time && time < (word.endTime ?? 0) ? 'bg-sky-200' : ''}`}>
                  <strong>{word.surfaceForm}</strong><br/>{word.transliteration}<br/>{word.meaning}<br/>
                  <small>{word.time == null ? 'Untimed' : word.startEstimated || word.endEstimated ? 'Estimated edge' : 'Aligned edges'}</small>
                </button>
              ))}
            </div>
          </article>
        ))}
      </section>
    </main>
  );
}
