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
from book_audio import ROOT, spoken  # noqa: E402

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
        if "--resume" in sys.argv and data.get("aligned") == 2: continue
        pcm = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", os.path.join(out_dir, f"{n}.mp3"), "-f", "f32le", "-ac", "1", "-ar", "16000", "-"], capture_output=True, check=True).stdout
        audio = np.frombuffer(pcm, dtype=np.float32)
        # One paragraph at a time: over a whole section Whisper can drop a sentence where its 30-second windows meet.
        edge = [int(max(0, para["s"] - 0.1) * 16000) for para in data["paras"]] + [len(audio)]
        hit = total = 0
        for p, para in enumerate(data["paras"]):
            words = para["t"].split(" ")
            piece, begin = audio[edge[p]:edge[p + 1]], edge[p] / 16000
            ours, owner = [], []             # the spoken tokens, and which word each belongs to
            said = spoken(words)
            for k, word in enumerate(words):
                for tok in said[k].split():
                    if norm(tok): ours.append(norm(tok)); owner.append(k)
            first = {}
            for beam in (1, 5):              # a second, slower try when too much was missed
                segs, _ = model.transcribe(piece, beam_size=beam, word_timestamps=True, condition_on_previous_text=False)
                heard = [(norm(w.word), w.start + begin) for s in segs for w in s.words if norm(w.word)]
                sm = difflib.SequenceMatcher(None, ours, [h[0] for h in heard], autojunk=False)
                got = {}
                for x, y, size in sm.get_matching_blocks():
                    for i in range(size): got.setdefault(owner[x + i], heard[y + i][1])
                if len(got) > len(first): first = got
                if len(first) >= 0.95 * len(words): break
            hit += len(first); total += len(words)
            # Words that were missed share the time between their neighbours by their length.
            loud = np.nonzero(np.abs(piece) > 0.01)[0]
            first.setdefault(0, para["s"])
            marks = sorted(first.items()) + [(len(words), begin + (loud[-1] / 16000 if len(loud) else 0))]
            for (j, tj), (l, tl) in zip(marks, marks[1:]):
                size = [len(x) + 1 for x in said[j:l]]
                for i in range(j, l): para["w"][i] = tj + max(0, tl - tj) * sum(size[:i - j]) / sum(size)
        last = 0
        for para in data["paras"]:
            for k, v in enumerate(para["w"]): para["w"][k] = last = round(max(v, last), 2)
        for para in data["paras"]: para["s"] = min(para["s"], para["w"][0]) if para["w"] else para["s"]
        data["aligned"] = 2
        json.dump(data, open(path, "w"), ensure_ascii=False, separators=(",", ":"))
        print(f"section {n}: {hit} of {total} words heard", flush=True)


if __name__ == "__main__":
    main()
