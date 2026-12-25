"""The names of the 64 squares read aloud, for the Squares page: voice/squares.mp3.

    python tools/square_voice.py

Needs what tools/book_audio.py needs (Kokoro, soundfile, ffmpeg; KOKORO_DIR, default ~/tts).
One file with a slot of SLOT seconds per square, a1 a2 … a8 b1 … h8. squaresview.js plays a slot.
"""
import os, subprocess, tempfile
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KDIR = os.environ.get("KOKORO_DIR", os.path.expanduser("~/tts"))
SLOT, LEAD = 1.2, 0.05          # seconds; the same SLOT as in squaresview.js
NUM = "one two three four five six seven eight".split()

k = Kokoro(os.path.join(KDIR, "kokoro-v1.0.onnx"), os.path.join(KDIR, "voices-v1.0.bin"))
track, longest = [], 0
for f in "ABCDEFGH":
    for n in NUM:
        sounds = k.tokenizer.phonemize(f"{f} {n}.", "en-gb")
        if f == "A": sounds = sounds.replace("ɐ", "ˈeɪ", 1)          # the letter, not "a one"
        snd, rate = k.create(sounds, voice="bm_lewis", speed=1.0, is_phonemes=True)
        loud = np.flatnonzero(np.abs(snd) > 0.01 * np.abs(snd).max())
        snd = snd[max(0, loud[0] - rate // 100): loud[-1] + rate // 20]
        longest = max(longest, len(snd) / rate)
        slot = np.zeros(int(SLOT * rate), dtype=np.float32)
        at = int(LEAD * rate)
        assert at + len(snd) <= len(slot), f"{f} {n} is longer than its slot"
        slot[at: at + len(snd)] = snd
        track.append(slot)
os.makedirs(os.path.join(ROOT, "voice"), exist_ok=True)
with tempfile.NamedTemporaryFile(suffix=".wav") as tmp:
    sf.write(tmp.name, np.concatenate(track), rate)
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", tmp.name, "-ac", "1", "-b:a", "40k", os.path.join(ROOT, "voice", "squares.mp3")], check=True)
print(f"voice/squares.mp3: 64 squares, the longest {longest:.2f} s")
