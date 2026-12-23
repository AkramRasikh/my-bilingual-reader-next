"""One local model per job. stdin contains windows, stdout is newline-delimited JSON.
Arguments: audio path, then the Whisper language code (default zh)."""
import difflib
import json
import subprocess
import sys
import tempfile
from pathlib import Path


def project(words, text, offset):
    pieces = ["".join(word.word.split()) for word in words]
    matches = difflib.SequenceMatcher(None, "".join(pieces), text, autojunk=False)
    mapping = {a+i: b+i for a, b, n in matches.get_matching_blocks() for i in range(n)}
    cursor = 0
    for piece, word in zip(pieces, words):
        start = mapping.get(cursor)
        cursor += len(piece)
        if not piece or start is None or any(
            mapping.get(cursor-len(piece)+k) != start+k for k in range(len(piece))
        ):
            continue
        a, b = round(word.start*1000)+offset, round(word.end*1000)+offset
        yield dict(start=start, end=start+len(piece), a=a, b=b,
                   uncertain=b <= a or (word.probability or 0) < .3)


def main():
    import stable_whisper
    language = sys.argv[2] if len(sys.argv) > 2 else "zh"
    windows = json.load(sys.stdin)
    model = stable_whisper.load_model("small", device="cpu")
    with tempfile.TemporaryDirectory() as directory:
        wav = str(Path(directory) / "window.wav")
        for window in windows:
            event = {"index": window["index"]}
            try:
                offset = max(0, window["a"]-500)
                subprocess.run(["ffmpeg", "-nostdin", "-loglevel", "error", "-y",
                                "-ss", str(offset/1000), "-i", sys.argv[1],
                                "-t", str((window["b"]+500-offset)/1000),
                                "-ar", "16000", "-ac", "1", wav], check=True, timeout=90)
                text = window["text"]
                result = model.align(wav, text, language=language, verbose=None)
                words = [w for segment in result.segments for w in segment.words]
                tokens = list(project(words, text, offset))
                if not any(not t["uncertain"] for t in tokens):
                    raise ValueError("No reliable token boundaries")
                event["tokens"] = tokens
            except Exception as error:
                event["error"] = str(error)
            print(json.dumps(event), flush=True)


if __name__ == "__main__":
    main()
