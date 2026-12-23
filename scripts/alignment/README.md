# Precise YouTube preview (Chinese, French)

Use a local Next.js server with the existing yt-dlp setup and FFmpeg on PATH.
Install Python 3.12 and stable-ts in a virtual environment outside the repository.
The first alignment loads the Whisper small model and may download its weights.

```sh
python3.12 -m venv ~/.venvs/reader-alignment
~/.venvs/reader-alignment/bin/python -m pip install stable-ts==2.19.1
```

Set ALIGNMENT_PYTHON in .env.local to the absolute path to that Python executable.
For localhost development, set TRANSCRIPT_FUNCTIONS_DIR to the absolute path of
firebase-google-translate/functions with dependencies installed and model credentials
in its .env. The reader launches the analysis module directly. No emulator, deployment,
batch URL or batch key is required. The model calls still use external APIs.

Alternatively, set TRANSCRIPT_BATCH_URL to the analyseTranscriptBatch Firebase HTTP function URL
and TRANSCRIPT_BATCH_KEY to the same private random value configured in Functions.
Restart Next.js after changing configuration. Keep the Next server local.
Save reviewed transcript publishes the aligned transcript; the reader plays its exact intervals.

Choose Chinese or French and enable precise processing before downloading. French keeps single spaces between words. Choose Process / resume.
Audio stays local during analysis. Text, cue identifiers, context and pause hints go to
the analysis module and the existing model provider, including its configured fallback.
Without Python, the analysis uses estimated cue timings. Without analysis configuration,
the source transcript and completed alignment remain available for export.

The browser stores drafts by YouTube URL and local audio path. Reopening the same download
with identical cues restores the draft. Use distinct media titles, since the existing downloader
reuses files by title. Export draft includes source offsets and local token data.
Export transcript strips processing metadata. Retry batch replaces that batch from the original
subtitles. Manual regrouping clears affected annotations. Re-enter translations before marking
those rows reviewed. Batch boundaries constrain merging. Precise preview uses local audio.

Offsets count Unicode code points in whitespace-stripped normalized text. rawOffsets maps each
original cue boundary to a normalized offset relative to its cue. Acoustic tokens use window-relative
character offsets and absolute integer milliseconds. Reader intervals are half-open in seconds.
