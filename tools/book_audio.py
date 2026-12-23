"""Read a book of the Books page aloud: one MP3 per section plus the time of every word.

    python tools/book_audio.py book-nimzowitsch [--only=1,2] [--voice=bm_lewis] [--speed=0.9]

Needs (not part of the site): pip install kokoro-onnx soundfile, ffmpeg, and the Kokoro model
files kokoro-v1.0.onnx and voices-v1.0.bin (github.com/thewh1teagle/kokoro-onnx releases), found
through the KOKORO_DIR environment variable (default: ~/tts). Kokoro is open source (Apache 2.0).

Writes books/audio/<id>/<n>.mp3 and <n>.json for section n (1-based). The JSON lists the
paragraphs of the section in reading order, each with its text, where it starts in the MP3, and
when each of its words starts (seconds). Words are the text split on single spaces, the same split
the reader uses, so word i of a paragraph on the page is word i here. Word times inside a
sentence are spread by the length of the spoken word: the voice model gives no timings of its own.
"""
import json, os, re, subprocess, sys, tempfile
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PIECE = {"K": "king", "Q": "queen", "R": "rook", "B": "bishop", "N": "knight"}
NUM = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty".split()
SAN = re.compile(r"^([KQRBN])?([a-h])?([1-8])?(x)?([a-h][1-8])(=[QRBN])?([+#])?$")


def num(n):
    n = int(n)
    if n < len(NUM): return NUM[n]
    tens = "twenty thirty forty fifty sixty seventy eighty ninety".split()[n // 10 - 2]
    return tens + ("-" + NUM[n % 10] if n % 10 else "")


def sq(s):
    return f"{s[0].upper()} {num(s[1])}"


def san(core):
    """How a move is said: 'Nxe5+' -> 'knight takes E five, check'."""
    if core in ("O-O", "O-O+"): return "castles"
    if core.startswith("O-O-O"): return "castles long"
    m = SAN.match(core)
    if not m: return None
    piece, ffile, frank, takes, to, promo, chk = m.groups()
    out = []
    if piece: out.append(PIECE[piece])
    if ffile and (piece or takes): out.append(ffile.upper())
    if frank: out.append(num(frank))
    if takes: out.append("takes")
    out.append(sq(to))
    if promo: out += ["becomes a", PIECE[promo[1]]]
    if chk: out.append("check" if chk == "+" else "mate")
    return " ".join(out)


def say(word):
    """The spoken form of one written word of the text."""
    w = word.replace("\u00a0", " ")
    if w in ("·", "-", "–", "—"): return ","
    m = re.match(r"^([(\"“]*)(.*?)([.,;:!?)”\"]*)$", w)
    pre, core, post = m.groups()
    mv = re.match(r"^(\d+)(\.\.\.|\.)(.+)$", core)
    if mv:
        s = san(mv.group(3))
        if s: return f"{pre}{num(mv.group(1))}, {s}{post}"
    s = san(core) if re.search(r"[a-h][1-8]", core) and not re.match(r"^[a-h][1-8]$", core) else None
    if s: return f"{pre}{s}{post}"
    if re.match(r"^[a-h][1-8]$", core): return f"{pre}{sq(core)}{post}"
    core = re.sub(r"^([a-h])-pawn", lambda x: x.group(1).upper() + " pawn", core)
    core = re.sub(r"^([a-h])-file", lambda x: x.group(1).upper() + " file", core)
    core = re.sub(r"\b(\d{4})\b", lambda x: x.group(1)[:2] + " " + x.group(1)[2:] if re.match(r"1[5-9](?!00)", x.group(1)) else x.group(1), core)
    return pre + core + post


def paragraphs(items):
    for t in items or []:
        if isinstance(t, str): yield t
        elif t.get("rule"): yield t["rule"]


def section_text(chapter):
    out = list(paragraphs(chapter.get("read") or ([chapter["about"]] if chapter.get("about") else [])))
    for line in chapter["lines"]:
        out += list(paragraphs(line.get("read")))
        out += list(paragraphs(line.get("after")))
    return out


def sentences(words):
    """Groups of word indexes, cut after a word that ends a sentence."""
    group = []
    for i, w in enumerate(words):
        group.append(i)
        if re.search(r"[.!?:]['”\")]*$", w) and not re.match(r"^\d+\.+$", w):
            yield group; group = []
    if group: yield group


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    opt = dict(a[2:].split("=", 1) for a in sys.argv[1:] if a.startswith("--") and "=" in a)
    book = args[0]
    course = json.load(open(os.path.join(ROOT, "courses", f"{book}.json")))
    only = {int(x) for x in opt["only"].split(",")} if opt.get("only") else None
    voice, speed = opt.get("voice", "bm_lewis"), float(opt.get("speed", "0.9"))
    kdir = os.environ.get("KOKORO_DIR", os.path.expanduser("~/tts"))
    k = Kokoro(os.path.join(kdir, "kokoro.onnx"), os.path.join(kdir, "voices.bin"))
    out_dir = os.path.join(ROOT, "books", "audio", book)
    os.makedirs(out_dir, exist_ok=True)
    gap_s, gap_p = 0.28, 0.7
    for n, chapter in enumerate(course["chapters"], 1):
        if only and n not in only: continue
        parts, paras, t, sr = [], [], 0.0, 24000
        for text in section_text(chapter):
            words = text.split(" ")
            spoken = [say(w) for w in words]
            times = [0.0] * len(words)
            start = t
            for group in sentences(words):
                line = " ".join(spoken[i] for i in group).strip()
                if not re.search(r"\w", line): continue
                audio, sr = k.create(line, voice=voice, speed=speed, lang="en-gb")
                # trim the silence the model puts round a sentence, so word times line up better
                loud = np.where(np.abs(audio) > 0.01)[0]
                if len(loud): audio = audio[max(loud[0] - 400, 0): loud[-1] + 1200]
                dur = len(audio) / sr
                weights = [max(len(re.sub(r"\W", "", spoken[i])), 1) + 1 for i in group]
                total, acc = sum(weights), 0
                for i, wgt in zip(group, weights):
                    times[i] = round(t + dur * acc / total, 2)
                    acc += wgt
                parts.append(audio); t += dur
                parts.append(np.zeros(int(gap_s * sr), dtype=audio.dtype)); t += gap_s
            parts.append(np.zeros(int(gap_p * sr), dtype=np.float32)); t += gap_p
            paras.append({"t": text, "s": round(start, 2), "w": times})
        with tempfile.NamedTemporaryFile(suffix=".wav") as tmp:
            sf.write(tmp.name, np.concatenate(parts), sr)
            subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", tmp.name, "-ac", "1", "-b:a", "40k", os.path.join(out_dir, f"{n}.mp3")], check=True)
        json.dump({"voice": voice, "dur": round(t, 2), "paras": paras}, open(os.path.join(out_dir, f"{n}.json"), "w"), ensure_ascii=False, separators=(",", ":"))
        print(f"section {n}: {len(paras)} paragraphs, {t / 60:.1f} min", flush=True)


if __name__ == "__main__":
    main()
