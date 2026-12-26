'use client';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import {
  FormData,
  LanguageOption,
  useYoutubeUpload,
} from './YoutubeUploadProvider';
import clsx from 'clsx';
import { useRef } from 'react';
import { slugify } from './slugify';
import { isPreciseLanguage } from '@/lib/transcript-processing/pipeline';

const YouTubeUploadForm = () => {
  const {
    form,
    precise,
    setPrecise,
    sourceCues,
    setForm,
    loading,
    setLoading,
    message,
    setMessage,
    videoTitleState,
    getYoutubeData,
    publicAudioUrlState,
    transcriptState,
    uploadContentToDb,
    formatSelectionRequired,
    setFormatDialogOpen,
    matchingDraft,
    draftKey,
    draftError,
    resumeDraft,
    preciseProgress,
    singlePerson,
    setSinglePerson,
    reframe,
  } = useYoutubeUpload();

  const handleChange = (field: keyof FormData, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  // A resumed title must keep matching its download, so only edits are slugified.
  const titleOnFocus = useRef('');
  const slugifyTitle = () => {
    const slug = slugify(form.title);
    if (slug && form.title !== titleOnFocus.current)
      handleChange('title', slug);
  };
  const titleInvalid = !!form.title.trim() && !slugify(form.title);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Enter in a field submits too: never replace saved work without asking.
    if (
      matchingDraft &&
      !confirm(
        'Download again and start over? Your saved translations and edits for this video will be replaced. One backup copy is kept.',
      )
    )
      return;
    setLoading(true);
    setMessage(null);

    await getYoutubeData();
  };

  const handleUploadToDb = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    await uploadContentToDb();
  };

  // A running batch or reframe would still be writing to what is replaced.
  const processing = !!preciseProgress?.busy || reframe.pending;
  const disableSubmit =
    loading ||
    processing ||
    !form.url ||
    !form.title.trim() ||
    titleInvalid ||
    !form.language;
  const disableUploadToDb =
    loading ||
    reframe.pending ||
    formatSelectionRequired ||
    !form.url ||
    !form.title ||
    !form.language ||
    !publicAudioUrlState ||
    !transcriptState;

  return (
    <div className={clsx('min-w-xl my-3', videoTitleState ? '' : '')}>
      <form
        onSubmit={handleSubmit}
        className={'space-y-4 max-w-lg mx-auto p-4 border rounded-md'}
      >
        <div>
          <Label htmlFor='url' className='mb-2'>
            YouTube URL
          </Label>
          <Input
            id='url'
            type='text'
            value={form.url}
            onChange={(e) => handleChange('url', e.target.value)}
            placeholder='https://www.youtube.com/watch?v=...'
            required
          />
        </div>

        <div>
          <Label htmlFor='language' className='mb-2'>
            Language
          </Label>
          <Select
            value={form.language}
            onValueChange={(value) =>
              handleChange('language', value as LanguageOption)
            }
          >
            <SelectTrigger id='language'>
              <SelectValue placeholder='Select a language' />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='japanese'>Japanese</SelectItem>
              <SelectItem value='chinese'>Chinese</SelectItem>
              <SelectItem value='arabic'>Arabic</SelectItem>
              <SelectItem value='french'>French</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label htmlFor='title' className='mb-2'>
            Title
          </Label>
          <Input
            id='title'
            type='text'
            value={form.title}
            onChange={(e) => handleChange('title', e.target.value)}
            onFocus={() => {
              titleOnFocus.current = form.title;
            }}
            onBlur={slugifyTitle}
            onKeyDown={(e) => {
              // Enter submits without a blur.
              if (e.key === 'Enter') slugifyTitle();
            }}
            placeholder='Enter a title for the audio file'
            aria-invalid={titleInvalid}
            aria-describedby='title-hint'
            required
          />
          <p
            id='title-hint'
            className={clsx(
              'mt-1 text-xs',
              titleInvalid ? 'text-red-700' : 'text-gray-500',
            )}
          >
            {titleInvalid
              ? 'Use English letters or numbers.'
              : 'Type a slug or plain English. It becomes a slug when you leave the field.'}
          </p>
        </div>

        {isPreciseLanguage(form.language) && (
          <label className='flex gap-2 text-sm'>
            <input
              type='checkbox'
              checked={precise}
              onChange={(e) => setPrecise(e.target.checked)}
            />
            Precise alignment and breakdown
          </label>
        )}
        <label className='flex gap-2 text-sm'>
          <input
            type='checkbox'
            checked={singlePerson}
            onChange={(e) => setSinglePerson(e.target.checked)}
          />
          Single person video (zoom in on the speaker)
        </label>
        {matchingDraft && matchingDraft.key !== draftKey && (
          <div className='rounded border border-sky-300 bg-sky-50 p-2 text-sm'>
            <p className='mb-2'>
              You already have saved work for this video:{' '}
              {matchingDraft.translated} of {matchingDraft.lines} lines
              translated.
            </p>
            <Button
              type='button'
              disabled={loading || !!preciseProgress?.busy}
              onClick={() => void resumeDraft(matchingDraft.key)}
            >
              Resume
            </Button>
          </div>
        )}
        <Button
          type='submit'
          variant={matchingDraft ? 'outline' : 'default'}
          disabled={disableSubmit}
        >
          {loading
            ? 'Processing...'
            : matchingDraft
              ? 'Start over'
              : 'Download Audio'}
        </Button>
        {!sourceCues.length && transcriptState && publicAudioUrlState && (
          <Button
            onClick={handleUploadToDb}
            disabled={disableUploadToDb}
            className='ml-2'
          >
            {loading && !formatSelectionRequired
              ? 'Uploading...'
              : 'Upload to DB'}
          </Button>
        )}
        {formatSelectionRequired && (
          <Button
            type='button'
            variant='outline'
            className='ml-2'
            onClick={() => setFormatDialogOpen(true)}
          >
            Choose video format
          </Button>
        )}
        {message && (
          <div className='mt-2 p-2 border rounded bg-gray-50 text-sm'>
            {message}
          </div>
        )}
        {draftError && (
          <div
            role='alert'
            className='mt-2 rounded border border-red-200 bg-red-50 p-2 text-sm text-red-700'
          >
            Progress is not being saved: {draftError}. Keep this tab open.
          </div>
        )}
      </form>
    </div>
  );
};

export default YouTubeUploadForm;
