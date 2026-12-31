"""Read a book of the Books page aloud: one MP3 per section plus the time of every word.

    python tools/book_audio.py book-nimzowitsch [--only=1,2] [--voice=bm_lewis] [--speed=0.9] [--resume] [--out=DIR]

--voice=capablanca (or any champion of coach_voices.py) reads in that champion's accent voice.
--out=DIR writes there in place of books/audio/<id> (to try a voice without touching the book).

--resume skips the sections already recorded with the current way of saying moves.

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
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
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
    """How a move is said, as what happens on the board: 'Nxe5+' -> 'knight takes on E five, check'."""
    core = re.sub(r"[!?]+$", "", core)
    chk = ""
    if core.endswith(("+", "#")): chk, core = core[-1], core[:-1]
    if core in ("O-O", "0-0"): out = "castles"
    elif core in ("O-O-O", "0-0-0"): out = "castles long"
    else:
        m = SAN.match(core)
        if not m: return None
        piece, ffile, frank, takes, to, promo, _ = m.groups()
        if piece:
            who = f"the {ffile.upper()} {PIECE[piece]}" if ffile and not takes else PIECE[piece]
            out = f"{who} takes on {sq(to)}" if takes else f"{who} to {sq(to)}"
        else:
            out = f"pawn takes on {sq(to)}" if takes else f"pawn to {sq(to)}"
        if promo: out += f", and becomes a {PIECE[promo[1]]}"
    if chk: out += ", check" if chk == "+" else ", checkmate"
    return out


THE = {"after", "with", "by", "against", "before", "until", "following", "then"}


def say(word, prev=""):
    """The spoken form of one written word of the text; `prev` is the word before it."""
    return spoken([prev, word])[1] if prev else spoken([word])[0]


def spoken(words):
    """The spoken form of each word of a paragraph. Moves are said as what happens on the board,
    without move numbers: '3...d5 4.exd5 Nxd5 5.Bc4' -> 'pawn to D five, pawn takes on D five,
    knight takes on D five, bishop to C four'."""
    out, run = [], False
    for i, word in enumerate(words):
        w = word.replace("\u00a0", " ")
        if w in ("·", "-", "–", "—"): out.append(","); run = False; continue
        pre, core, post = re.match(r"^([(\"“]*)(.*?)([.,;:!?)”\"]*)$", w).groups()
        s = None
        mv = re.match(r"^(?:\d+)?(?:\.\.\.|\.|…)(.+)$", core)
        if mv: s = san(mv.group(1))
        elif re.match(r"^O-O(?:-O)?[+#]?$", core): s = san(core)
        elif re.match(r"^[a-h][1-8]-[a-h][1-8]$", core): s = f"{sq(core[:2])} to {sq(core[3:])}"
        elif re.search(r"[a-h][1-8]", core) and not re.match(r"^[a-h][1-8]$", core): s = san(core)
        elif run and re.match(r"^[a-h][1-8]$", core): s = san(core)
        if s:
            p = re.sub(r"[!?]+", "", post)
            if s.startswith("castles") and i and words[i - 1].lower().strip("(\"“") in THE: s = s.replace("castles", "castling", 1)
            if i and words[i - 1].lower().strip("(\"“") in ("with", "by"): s = s.replace(" takes on ", " taking on ", 1)
            the = "the " if i and words[i - 1].lower().strip("(\"“") in THE and not s.startswith(("the ", "castl")) else ""
            out.append(f"{pre}{the}{s}{p if p else ','}" if i + 1 < len(words) and not p and run_next(words, i) else f"{pre}{the}{s}{p}")
            run = not p
            continue
        run = False
        if re.match(r"^[a-h][1-8]$", core): out.append(f"{pre}{sq(core)}{post}"); continue
        core = re.sub(r"^([a-h])-pawn", lambda x: x.group(1).upper() + " pawn", core)
        core = re.sub(r"^([a-h])-file", lambda x: x.group(1).upper() + " file", core)
        core = re.sub(r"\b(\d{4})\b", lambda x: x.group(1)[:2] + " " + x.group(1)[2:] if re.match(r"1[5-9](?!00)", x.group(1)) else x.group(1), core)
        out.append(pre + core + post)
    return out


def run_next(words, i):
    """True when the next word is a move too, so a pause goes between the two."""
    n = words[i + 1]
    core = re.sub(r"^[(\"“]*|[.,;:!?)”\"]*$", "", n)
    return bool(re.match(r"^(?:\d+)?(?:\.\.\.|\.)?(?:[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8]|O-O(?:-O)?)", core))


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
    champion = None
    if voice in __import__("coach_voices").VOICES:
        from coach_voices import champion_audio
        champion = voice
    kdir = os.environ.get("KOKORO_DIR", os.path.expanduser("~/tts"))
    k = Kokoro(os.path.join(kdir, "kokoro.onnx"), os.path.join(kdir, "voices.bin"))
    out_dir = opt.get("out") or os.path.join(ROOT, "books", "audio", book)
    os.makedirs(out_dir, exist_ok=True)
    gap_s, gap_p = 0.28, 0.7
    for n, chapter in enumerate(course["chapters"], 1):
        if only and n not in only: continue
        done = os.path.join(out_dir, f"{n}.json")
        if "--resume" in sys.argv and os.path.exists(done) and json.load(open(done)).get("say") == 2: continue
        parts, paras, t, sr = [], [], 0.0, 24000
        for text in section_text(chapter):
            words = text.split(" ")
            spoken_ = spoken(words)
            times = [0.0] * len(words)
            start = t
            for group in sentences(words):
                line = " ".join(spoken_[i] for i in group).strip()
                if not re.search(r"\w", line): continue
                if champion: audio, sr = champion_audio(k, champion, line, float(opt["speed"]) if opt.get("speed") else None)
                else: audio, sr = k.create(line, voice=voice, speed=speed, lang="en-gb")
                # trim the silence the model puts round a sentence, so word times line up better
                loud = np.where(np.abs(audio) > 0.01)[0]
                if len(loud): audio = audio[max(loud[0] - 400, 0): loud[-1] + 1200]
                dur = len(audio) / sr
                weights = [max(len(re.sub(r"\W", "", spoken_[i])), 1) + 1 for i in group]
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
        json.dump({"say": 2, "voice": voice, "dur": round(t, 2), "paras": paras}, open(os.path.join(out_dir, f"{n}.json"), "w"), ensure_ascii=False, separators=(",", ":"))
        print(f"section {n}: {len(paras)} paragraphs, {t / 60:.1f} min", flush=True)


if __name__ == "__main__":
    main()
