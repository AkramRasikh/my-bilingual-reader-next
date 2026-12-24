import clsx from 'clsx';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import useLearningScreen from './useLearningScreen';
import CountUpTimer from '@/components/custom/CountUpTimer';
import { chinese } from '@/app/languages';
import {
  HSK_LEVEL_OPTIONS,
  isHskLevelHidden,
  setHskLevelHidden,
  useHiddenHskLevels,
} from '@/app/hsk/hidden-hsk-levels';

const toggleRowClass = 'grid grid-cols-[1.25rem_2rem] items-center gap-2';
const emojiClass =
  'flex size-5 shrink-0 items-center justify-center text-sm leading-none';

const LearningScreenActionBarVideoControls = () => {
  const {
    onlyShowEngState,
    setOnlyShowEngState,
    elapsed,
    countUpTimerIsRunning,
    onCountUpTimerPress,
    trackCurrentState,
    setTrackCurrentState,
    isInReviewMode,
    isSlowAudioState,
    isHoldSlowerAudioState,
    handleToggleSlowAudio,
    autoSentenceBreakdownEnabled,
    setAutoSentenceBreakdownEnabled,
    showPlaybackCaptionsState,
    setShowPlaybackCaptionsState,
    showWordHintsState,
    setShowWordHintsState,
    isPreciseTiming,
    karaokeWordsState,
    setKaraokeWordsState,
    breakdownOpenByDefaultState,
    setBreakdownOpenByDefaultState,
    languageSelectedState,
  } = useLearningScreen();
  const hiddenHskLevels = useHiddenHskLevels();

  return (
    <div className='flex flex-col items-center gap-3'>
      <CountUpTimer
        elapsed={elapsed}
        isRunning={countUpTimerIsRunning}
        onTimerPress={onCountUpTimerPress}
      />
      <div className='flex flex-col gap-3'>
        <div className={toggleRowClass}>
          <Label data-testid='english-label' className={emojiClass}>
            🇬🇧
          </Label>
          <Switch
            checked={!onlyShowEngState}
            onCheckedChange={() => setOnlyShowEngState(!onlyShowEngState)}
            data-testid='english-switch'
          />
        </div>

        <div className={toggleRowClass}>
          <Label data-testid='track-current-label' className={emojiClass}>
            🔎
          </Label>
          <Switch
            checked={trackCurrentState}
            onCheckedChange={setTrackCurrentState}
            disabled={isInReviewMode}
            data-testid='track-current-switch'
          />
        </div>
        <div className={toggleRowClass}>
          <Label
            data-testid='slow-audio-label'
            data-slow-level={
              isHoldSlowerAudioState
                ? 'very-slow'
                : isSlowAudioState
                  ? 'slow'
                  : 'off'
            }
            className={clsx(
              emojiClass,
              'rounded-full',
              isHoldSlowerAudioState
                ? 'bg-red-500'
                : isSlowAudioState
                  ? 'bg-amber-400'
                  : 'bg-transparent',
            )}
          >
            🐢
          </Label>
          <Switch
            checked={isSlowAudioState}
            onCheckedChange={handleToggleSlowAudio}
            data-testid='slow-audio-switch'
          />
        </div>
        <div className={toggleRowClass}>
          <Label
            data-testid='auto-sentence-breakdown-label'
            className={emojiClass}
          >
            🧱
          </Label>
          <Switch
            checked={!isInReviewMode && autoSentenceBreakdownEnabled}
            onCheckedChange={setAutoSentenceBreakdownEnabled}
            disabled={isInReviewMode}
            data-testid='auto-sentence-breakdown-switch'
            aria-label='Auto sentence breakdown'
          />
        </div>
        <div className={toggleRowClass}>
          <Label data-testid='playback-captions-label' className={emojiClass}>
            💬
          </Label>
          <Switch
            checked={showPlaybackCaptionsState}
            onCheckedChange={setShowPlaybackCaptionsState}
            disabled={isInReviewMode}
            data-testid='playback-captions-switch'
            aria-label='Playback captions'
          />
        </div>
        <div className={toggleRowClass}>
          <Label data-testid='word-hints-label' className={emojiClass}>
            💡
          </Label>
          <Switch
            checked={showWordHintsState}
            onCheckedChange={setShowWordHintsState}
            data-testid='word-hints-switch'
            aria-label='Word hints'
          />
        </div>
        {isPreciseTiming ? (
          <div className={toggleRowClass}>
            <Label data-testid='karaoke-words-label' className={emojiClass}>
              🎤
            </Label>
            <Switch
              checked={karaokeWordsState}
              onCheckedChange={setKaraokeWordsState}
              data-testid='karaoke-words-switch'
              aria-label='Karaoke word highlighting'
            />
          </div>
        ) : null}
        <div className={toggleRowClass}>
          <Label
            data-testid='breakdown-open-by-default-label'
            className={emojiClass}
          >
            📖
          </Label>
          <Switch
            checked={breakdownOpenByDefaultState}
            onCheckedChange={setBreakdownOpenByDefaultState}
            data-testid='breakdown-open-by-default-switch'
            aria-label='Open sentence breakdowns by default'
          />
        </div>
        {languageSelectedState === chinese ? (
          <div
            role='group'
            aria-labelledby='hsk-definitions-label'
            data-testid='hsk-definitions-toggles'
            className='flex flex-col gap-3 border-t pt-3'
          >
            <p
              id='hsk-definitions-label'
              className='w-[3.75rem] text-center text-[10px] leading-tight'
            >
              Hide HSK definitions
            </p>
            {HSK_LEVEL_OPTIONS.map(({ level, label }) => (
              <div key={level} className={toggleRowClass}>
                <Label className='flex h-5 w-5 items-center justify-center text-xs leading-none whitespace-nowrap'>
                  {label}
                </Label>
                <Switch
                  checked={isHskLevelHidden(hiddenHskLevels, level)}
                  onCheckedChange={(hidden) => setHskLevelHidden(level, hidden)}
                  data-testid={`hsk-${level}-switch`}
                  aria-label={`Hide HSK ${label} definitions`}
                />
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default LearningScreenActionBarVideoControls;
