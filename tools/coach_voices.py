"""The champions' voices: English said with the accent each champion would have had.

Every voice is a stock Kokoro voice (or a mix of two), never a copy of the real man's voice: the
site says so wherever a champion speaks. The accent comes from swapping English sounds for the
ones a speaker of that language uses ("w" becomes "v", the last consonant of a word loses its
voice, and so on), then handing the sounds straight to Kokoro.

    from coach_voices import champion_audio
    audio, sr = champion_audio(kokoro, "tal", "Shall we sacrifice something?")

Needs piper-tts for its espeak phonemizer (pip install piper-tts), beside what book_audio.py needs.
Sebastian chose these by ear on 2026-12-26: Tal's is the model Russian voice, and the slow
am_michael voice sounded Dutch to him, so it is Euwe's.
"""
import re

VOW = "aeiouɛɔəɪʊæʌɑɒAIOWY"
# espeak's pairs -> one letter (Kokoro's own letters for the double vowels)
MULTI = [("tʃ", "ʧ"), ("dʒ", "ʤ"), ("eɪ", "A"), ("aɪ", "I"), ("oʊ", "O"), ("aʊ", "W"), ("ɔɪ", "Y"), ("ɜː", "3"), ("ɚ", "R"), ("ɝ", "3"), ("ɾ", "t"), ("ᵻ", "ɪ"), ("ɐ", "ə")]
UNVOICE = {"b": "p", "d": "t", "ɡ": "k", "v": "f", "z": "s", "ʒ": "ʃ", "ʤ": "ʧ"}
ACCENTS = {
    "ru": dict(m={"w": "v", "ɹ": "r", "h": "x", "θ": "s", "ð": "z", "ɪ": "i", "æ": "ɛ", "ː": "", "3": "ɛr", "R": "ər", "A": "ɛj", "O": "o"}, unvoice=True, soft="l"),
    "es": dict(m={"ɹ": "ɾ", "v": "b", "z": "s", "h": "x", "θ": "t", "ɪ": "i", "ʊ": "u", "æ": "a", "ʌ": "a", "ə": "a", "ð": "d", "ː": "", "ʤ": "ʝ", "j": "ʝ", "3": "eɾ", "R": "eɾ", "A": "ei", "O": "o", "ɑ": "a", "ɔ": "o", "ɛ": "e"}, unvoice=False, soft="", es=True),
    "de": dict(m={"w": "v", "ɹ": "ʁ", "θ": "s", "ð": "z", "æ": "ɛ", "ʌ": "a", "ʤ": "ʧ", "3": "œʁ", "R": "ɐ", "A": "eː", "O": "oː"}, unvoice=True, soft=""),
    "us": dict(m={"3": "ɜɹ", "R": "ɚ"}, unvoice=False, soft=""),
}
# champion -> (voice or mix of voices, accent, speed)
VOICES = {
    "steinitz": ("bm_george", "de", 0.9),
    "lasker": ("bm_daniel", "de", 0.92),
    "capablanca": ("em_alex", "es", 0.95),
    "alekhine": ({"am_adam": 0.7, "am_santa": 0.3}, "ru", 0.97),
    "euwe": ("am_michael", "ru", 0.88),
    "botvinnik": ({"am_adam": 0.65, "am_onyx": 0.35}, "ru", 0.94),
    "smyslov": ("am_onyx", "ru", 0.9),
    "tal": ("am_adam", "ru", 1.0),
    "petrosian": ({"am_adam": 0.7, "bm_george": 0.3}, "ru", 0.95),
    "spassky": ({"am_adam": 0.7, "am_eric": 0.3}, "ru", 1.0),
    "fischer": ("am_eric", "us", 1.08),
}
_espeak = None


def sounds(text):
    """English text as espeak's sounds, one list of letters per sentence."""
    global _espeak
    if _espeak is None:
        from piper.phonemize_espeak import EspeakPhonemizer
        _espeak = EspeakPhonemizer()
    # Kokoro and espeak both say a lone "A" as "uh": the a-file is "ay"
    text = re.sub(r"\bA (?=(?:one|two|three|four|five|six|seven|eight)\b|file\b|pawn\b)", "ay ", text)
    return _espeak.phonemize("en-us", text)


def accent(sentence, kind):
    """One sentence of espeak sounds, said the way a speaker with that accent would."""
    p = ACCENTS[kind]
    s = "".join(sentence)
    for a, b in MULTI: s = s.replace(a, b)
    out = []
    for w in s.split(" "):
        core = w.rstrip(".,!?;:")
        tail = w[len(core):]
        bare = core.replace("ˈ", "").replace("ˌ", "")
        if p.get("es") and re.match(r"s[ptkmnl]", bare): core = "e" + core          # "estop"
        r = "".join(p["m"].get(c, c) for c in core)
        if p.get("es") and r.lstrip("ˈˌ").startswith("ɾ"): r = r.replace("ɾ", "r", 1)   # rolled at the start
        if p["unvoice"] and r and r[-1] in UNVOICE: r = r[:-1] + UNVOICE[r[-1]]
        o = ""
        for i, c in enumerate(r):
            o += c
            nxt = r[i + 1:i + 3].replace("ˈ", "").replace("ˌ", "")[:1]
            if c in p["soft"] and nxt == "i": o += "ʲ"
        out.append(o + tail)
    return " ".join(out)


def style(kokoro, voice):
    if isinstance(voice, str): return voice
    return sum(kokoro.get_voice_style(name) * share for name, share in voice.items())


def champion_audio(kokoro, who, text, speed=None):
    """`text` in the voice of champion `who`: (samples, sample rate)."""
    voice, kind, pace = VOICES[who]
    said = " ".join(accent(x, kind) for x in sounds(text))
    return kokoro.create(said, voice=style(kokoro, voice), speed=speed or pace, is_phonemes=True)
