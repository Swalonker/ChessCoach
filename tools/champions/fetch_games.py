"""Collect the world champions' games into tools/champions/games/<slug>.pgn.zst.

Runs in GitHub Actions (the cloud sessions cannot reach these hosts). Sources:
the player files of pgnmentor.com and, for the champions of recent years, The
Week in Chess issues. Only the moves and headers of each game are kept.
Usage: fetch_games.py OUT_DIR FIRST_TWIC LAST_TWIC
"""
import io, re, sys, time, zipfile, hashlib, subprocess, urllib.request
from pathlib import Path

OUT = Path(sys.argv[1] if len(sys.argv) > 1 else "tools/champions/games")
UA = {"User-Agent": "Mozilla/5.0 (compatible; e4c5-campaign-builder)"}

# slug, pgnmentor file names, header regex for the champion's name
CHAMPS = [
    ("wilhelm-steinitz", ["Steinitz"], r"^Steinitz\b"),
    ("emanuel-lasker", ["Lasker"], r"^Lasker,\s*(Emanuel|Em\.?|E\.?)\s*$|^Lasker\s*$"),
    ("jose-capablanca", ["Capablanca"], r"^Capablanca\b"),
    ("alexander-alekhine", ["Alekhine"], r"^(Alekhine|Aljechin|Alechin)\b"),
    ("max-euwe", ["Euwe"], r"^Euwe\b"),
    ("mikhail-botvinnik", ["Botvinnik"], r"^Botvinnik\b"),
    ("vasily-smyslov", ["Smyslov"], r"^Smyslov\b"),
    ("mikhail-tal", ["Tal"], r"^Tal,\s*(Mikhail|Mihail|M\.?)(\s*N\.?)?\s*$|^Tal\s*$"),
    ("tigran-petrosian", ["Petrosian"], r"^Petrosian,\s*(Tigran|T\.?)(\s*V\.?|\s*Vartanovich)?\s*$|^Petrosian\s*$"),
    ("boris-spassky", ["Spassky"], r"^Spassky\b"),
    ("bobby-fischer", ["Fischer"], r"^Fischer,\s*(Robert|R\.?|Bobby)"),
    ("anatoly-karpov", ["Karpov"], r"^Karpov,\s*(Anatoly|An\.?|A\.?)(\s*E\.?)?\s*$|^Karpov\s*$"),
    ("garry-kasparov", ["Kasparov"], r"^Kasparov,\s*(Garry|Gary|G\.?)\s*$|^Kasparov\s*$"),
    ("vladimir-kramnik", ["Kramnik"], r"^Kramnik\b"),
    ("viswanathan-anand", ["Anand"], r"^Anand,?\s*(Viswanathan|V\.?)?\s*$"),
    ("magnus-carlsen", ["Carlsen"], r"^Carlsen,?\s*(Magnus|M\.?)?\s*$"),
    ("ding-liren", ["Ding", "DingLiren"], r"^Ding,?\s*Liren\s*$"),
    ("gukesh-dommaraju", ["Gukesh"], r"^Gukesh\b|^(Dommaraju|D\.?),?\s*Gukesh"),
    ("javokhir-sindarov", ["Sindarov"], r"^Sindarov\b"),
]


def get(url, tries=3):
    last = None
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                return r.read()
        except Exception as err:  # noqa: BLE001
            last = err
            if getattr(err, "code", None) == 404:
                return None
            time.sleep(2 + 3 * i)
    print("  failed", url, last, flush=True)
    return None


def pgns_in_zip(blob):
    out = []
    with zipfile.ZipFile(io.BytesIO(blob)) as z:
        for n in z.namelist():
            if n.lower().endswith(".pgn"):
                out.append(z.read(n).decode("latin-1"))
    return out


def split_games(text):
    text = text.replace("\r\n", "\n")
    parts = re.split(r"\n\s*\n(?=\[Event )", "\n\n" + text)
    return [p.strip() for p in parts if p.strip().startswith("[")]


def header(game, key):
    m = re.search(r'^\[' + key + r' "([^"]*)"\]', game, re.M)
    return m.group(1).strip() if m else ""


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    texts = []
    page = (get("https://www.pgnmentor.com/files.html") or b"").decode("latin-1")
    zips = sorted(set(re.findall(r'href="(players/[A-Za-z]+\.zip)"', page)))
    print(f"pgnmentor: {len(zips)} player files listed", flush=True)
    wanted = {k.lower() for _, keys, _ in CHAMPS for k in keys}
    for z in zips:
        if z.split("/")[-1][:-4].lower() in wanted:
            blob = get("https://www.pgnmentor.com/" + z)
            if blob:
                got = pgns_in_zip(blob)
                print(f"  {z}: {sum(t.count('[Event ') for t in got)} games", flush=True)
                texts += got
            time.sleep(1)
    first = int(sys.argv[2]) if len(sys.argv) > 2 else 1450
    last = int(sys.argv[3]) if len(sys.argv) > 3 else 1700
    found = 0
    for n in range(first, last + 1):
        blob = get(f"https://theweekinchess.com/zips/twic{n}g.zip", tries=2)
        if not blob:
            continue
        try:
            texts += pgns_in_zip(blob)
            found += 1
        except zipfile.BadZipFile:
            print("  bad zip", n)
        time.sleep(0.5)
    print(f"twic: {found} issues", flush=True)

    rx = [(slug, re.compile(pat, re.I)) for slug, _, pat in CHAMPS]
    per = {slug: {} for slug, _ in rx}
    for t in texts:
        for g in split_games(t):
            w, b = header(g, "White"), header(g, "Black")
            moves = re.sub(r"\s+", " ", g[g.rfind("]") + 1:]).strip()
            key = hashlib.sha1((w.split(",")[0] + b.split(",")[0] + header(g, "Date")[:4] + moves[:400]).encode()).hexdigest()
            for slug, r in rx:
                if r.search(w) or r.search(b):
                    per[slug].setdefault(key, g)
    for slug, games in per.items():
        data = ("\n\n".join(games.values()) + "\n").encode("utf-8")
        packed = subprocess.run(["zstd", "-19", "-q", "-c"], input=data, capture_output=True, check=True).stdout
        (OUT / f"{slug}.pgn.zst").write_bytes(packed)
        print(f"{slug}: {len(games)} games", flush=True)


if __name__ == "__main__":
    main()
