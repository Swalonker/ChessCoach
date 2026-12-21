"""Fit the read-along word times to what the voice really says.

    python tools/book_align.py book-nimzowitsch [--only=1,2]

book_audio.py spreads each sentence's time over its words by their length, which drifts.
This listens to books/audio/<id>/<n>.mp3 with Whisper (faster-whisper, base.en, CPU),
matches its words to the book's spoken words and writes the real start of every word
back into <n>.json. Words Whisper misses get a time between their neighbours.
"""
import difflib, json, os, re, subprocess, sys

import numpy as np
from faster_whisper import WhisperModel

sys.path.insert(0, os.path.dirname(__file__))
from book_audio import ROOT, say  # noqa: E402

norm = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    opt = dict(a[2:].split("=", 1) for a in sys.argv[1:] if a.startswith("--") and "=" in a)
    book = args[0]
    only = {int(x) for x in opt["only"].split(",")} if opt.get("only") else None
    model = WhisperModel("base.en", compute_type="int8", cpu_threads=os.cpu_count() or 2)
    out_dir = os.path.join(ROOT, "books", "audio", book)
    n = 0
    while os.path.exists(os.path.join(out_dir, f"{n + 1}.json")):
        n += 1
        if only and n not in only: continue
        path = os.path.join(out_dir, f"{n}.json")
        data = json.load(open(path))
        pcm = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", os.path.join(out_dir, f"{n}.mp3"), "-f", "f32le", "-ac", "1", "-ar", "16000", "-"], capture_output=True, check=True).stdout
        audio = np.frombuffer(pcm, dtype=np.float32)
        heard = []
        segs, _ = model.transcribe(audio, beam_size=1, word_timestamps=True, condition_on_previous_text=False)
        for s in segs:
            for w in s.words:
                if norm(w.word): heard.append((norm(w.word), w.start))
        ours, owner = [], []                 # spoken tokens of the book's words, and which word each belongs to
        for p, para in enumerate(data["paras"]):
            for k, word in enumerate(para["t"].split(" ")):
                for tok in say(word).split():
                    if norm(tok): ours.append(norm(tok)); owner.append((p, k))
        sm = difflib.SequenceMatcher(None, ours, [h[0] for h in heard], autojunk=False)
        t = [None] * len(ours)
        for a, b, size in sm.get_matching_blocks():
            for i in range(size): t[a + i] = heard[b + i][1]
        first = {}
        for i, (pk) in enumerate(owner):
            if t[i] is not None and pk not in first: first[pk] = t[i]
        flat = [(p, k) for p, para in enumerate(data["paras"]) for k in range(len(para["w"]))]
        old = [data["paras"][p]["w"][k] for p, k in flat]
        new = [first.get(pk) for pk in flat]
        # A word without a match keeps its old place between the matched words around it.
        for i in range(len(new)):
            if new[i] is None:
                j = i - 1
                while j >= 0 and new[j] is None: j -= 1
                l = i + 1
                while l < len(new) and new[l] is None: l += 1
                if j >= 0 and l < len(new) and old[l] != old[j]:
                    new[i] = new[j] + (new[l] - new[j]) * (old[i] - old[j]) / (old[l] - old[j])
                else:
                    new[i] = old[i]
        for i in range(1, len(new)): new[i] = max(new[i], new[i - 1])
        hit = sum(1 for pk in flat if pk in first)
        for (p, k), v in zip(flat, new): data["paras"][p]["w"][k] = round(v, 2)
        for para in data["paras"]: para["s"] = min(para["s"], para["w"][0]) if para["w"] else para["s"]
        json.dump(data, open(path, "w"), ensure_ascii=False, separators=(",", ":"))
        print(f"section {n}: {hit} of {len(flat)} words heard", flush=True)


if __name__ == "__main__":
    main()
