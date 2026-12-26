"""Record the coach's lines of a course in the champions' voices (coach_voices.py).

    python tools/coach_audio.py e4-starter [rep-london ...] [--voices=tal,euwe] [--hello]

Writes voice/coach/<champion>/<key>.mp3 for every line the coach says in those courses (the notes,
"think" lines, hints and whys), and voice/coach/<champion>.json: the list of keys that exist.
coachvoice.js makes the same key from the words on screen and plays the file when there is one.
--hello records each champion's own line of the coach picker (coaches.js) as hello.mp3.
A line that is already recorded is skipped, so a run that stopped can simply be started again.

Needs what book_audio.py needs, plus piper-tts (see coach_voices.py). Not part of the site.
"""
import json, os, re, subprocess, sys, tempfile
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from book_audio import ROOT, spoken  # noqa: E402
from coach_voices import VOICES, champion_audio  # noqa: E402

SAID = ("note", "think", "hint", "why")


def key(text):
    """The same in coachvoice.js: FNV-1a over the words with single spaces, plus their length."""
    t = " ".join(text.split()).encode("utf-8")
    h = 0x811c9dc5
    for b in t: h = ((h ^ b) * 0x01000193) & 0xffffffff
    return f"{h:08x}{len(t):x}"


def lines_of(course):
    out = {}
    def walk(o, k=""):
        if isinstance(o, dict):
            for a, b in o.items(): walk(b, a)
        elif isinstance(o, list):
            for b in o: walk(b, k)
        elif isinstance(o, str) and k in SAID and re.search(r"\w", o): out[key(o)] = o
    walk(course)
    return out


def record(k, who, text, path):
    said = " ".join(spoken(" ".join(text.split()).split(" ")))
    audio, sr = champion_audio(k, who, said)
    loud = np.where(np.abs(audio) > 0.01)[0]
    if len(loud): audio = audio[max(loud[0] - 600, 0): loud[-1] + 2400]
    peak = float(np.abs(audio).max()) or 1.0
    audio = audio * (0.85 / peak)
    with tempfile.NamedTemporaryFile(suffix=".wav") as tmp:
        sf.write(tmp.name, audio, sr)
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", tmp.name, "-ac", "1", "-b:a", "32k", path], check=True)
    return len(audio) / sr


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    opt = dict(a[2:].split("=", 1) for a in sys.argv[1:] if a.startswith("--") and "=" in a)
    voices = opt["voices"].split(",") if opt.get("voices") else list(VOICES)
    lines = {}
    for course in args: lines.update(lines_of(json.load(open(os.path.join(ROOT, "courses", f"{course}.json")))))
    hello = {}
    if "--hello" in sys.argv:
        src = open(os.path.join(ROOT, "coaches.js")).read()
        hello = dict(re.findall(r'\{ id: "(\w+)".*?says: "([^"]+)"', src))
    kdir = os.environ.get("KOKORO_DIR", os.path.expanduser("~/tts"))
    k = Kokoro(os.path.join(kdir, "kokoro.onnx"), os.path.join(kdir, "voices.bin"))
    for who in voices:
        folder = os.path.join(ROOT, "voice", "coach", who)
        os.makedirs(folder, exist_ok=True)
        secs = made = 0
        todo = dict(lines)
        if who in hello: todo["hello"] = hello[who]
        for name, text in todo.items():
            path = os.path.join(folder, f"{name}.mp3")
            if os.path.exists(path): continue
            secs += record(k, who, text, path); made += 1
        have = sorted(f[:-4] for f in os.listdir(folder) if f.endswith(".mp3"))
        json.dump(have, open(os.path.join(ROOT, "voice", "coach", f"{who}.json"), "w"), separators=(",", ":"))
        print(f"{who}: {made} new lines, {secs / 60:.1f} min; {len(have)} in all", flush=True)


if __name__ == "__main__":
    main()
