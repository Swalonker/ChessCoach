"""Counts where the pieces stand in master games of each opening, and lists
candidate games for tools/masters/games.pgn.

    python3 tools/masters/mine.py <folder with .pgn files> [--candidates out.tsv] [--only scotch,vienna]

The games come from the Lumbra Gigabase (over-the-board games; on Hugging Face as
Lumbra74/LumbrasGigabaseCCBYNC40, 7z archives of PGN files). Only games with a
well-known player in them are read, and no blitz, rapid or online games.

Writes tools/masters/heat.json: per opening, how many games were counted and,
for each of the learner's pieces (N B R Q K), on which square it stood after each
of moves 12 to 30 (64 counts, a1 b1 ... h8). tools/build_masters.mjs turns the
counts into the digits the page draws.

With --only: just these openings are counted, the others keep the numbers they have.

With --candidates: one line per game the learner's side won in 50 moves or
fewer: how many moves it follows the course, the players, the date, the event
and the moves. That list is where the games in games.pgn were picked from.

OPENINGS mirrors OPENINGS in openpath.js: keep the two in step. Needs python-chess.
"""
import glob
import json
import os
import re
import sys

import chess

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# id: (course, the learner's side, the moves (UCI) its course lines start with, the moves (SAN) a game must start with)
OPENINGS = {
    "italian": ("rep-e4", "w", "e2e4 e7e5", ["e4 e5 Nf3 Nc6 Bc4"]),
    "ruy": ("rep-ruy", "w", "", ["e4 e5 Nf3 Nc6 Bb5"]),
    "alapin": ("rep-e4", "w", "e2e4 c7c5", ["e4 c5 c3"]),
    "open-sicilian": ("rep-open-sicilian", "w", "", ["e4 c5 Nf3 d6 d4 cxd4 Nxd4", "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4", "e4 c5 Nf3 e6 d4 cxd4 Nxd4"]),
    "london": ("rep-london", "w", "", ["d4 d5 Bf4", "d4 Nf6 Bf4", "d4 d5 Nf3 Nf6 Bf4", "d4 Nf6 Nf3 e6 Bf4", "d4 Nf6 Nf3 g6 Bf4", "d4 Nf6 Nf3 d5 Bf4"]),
    "queens-gambit": ("rep-d4", "w", "d2d4 d7d5", ["d4 d5 c4"]),
    "english": ("rep-english", "w", "", ["c4"]),
    "accelerated-dragon": ("sicilian-dragon", "b", "", ["e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6", "e4 c5 Nf3 g6 d4 cxd4 Nxd4 Nc6", "e4 c5 Nf3 g6 d4 cxd4 Nxd4 Bg7"]),
    "e5": ("rep-e5", "b", "", ["e4 e5"]),
    "french": ("rep-french", "b", "", ["e4 e6 d4 d5"]),
    "caro": ("rep-caro", "b", "", ["e4 c6 d4 d5"]),
    "scandi": ("rep-scandi", "b", "", ["e4 d5 exd5 Qxd5"]),
    "kid": ("rep-kid", "b", "", ["d4 Nf6 c4 g6 Nc3 Bg7"]),
    "nimzo": ("rep-qgd", "b", "d2d4 g8f6 c2c4 e7e6 b1c3", ["d4 Nf6 c4 e6 Nc3 Bb4"]),
    "qgd": ("rep-qgd", "b", "d2d4 g8f6 c2c4 e7e6 g1f3", ["d4 Nf6 c4 e6 Nf3 d5", "d4 d5 c4 e6 Nc3 Nf6", "d4 d5 c4 e6 Nf3 Nf6", "d4 Nf6 c4 e6 Nc3 d5"]),
    "scotch": ("rep-scotch", "w", "", ["e4 e5 Nf3 Nc6 d4 exd4 Nxd4"]),
    "vienna": ("rep-vienna", "w", "", ["e4 e5 Nc3"]),
    "najdorf": ("rep-najdorf", "b", "", ["e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6"]),
    "slav": ("rep-slav", "b", "", ["d4 d5 c4 c6", "d4 d5 Nf3 Nf6 c4 c6", "d4 Nf6 c4 c6 Nf3 d5", "d4 Nf6 c4 c6 Nc3 d5"]),
    "kings-gambit": ("rep-kings-gambit", "w", "", ["e4 e5 f4"]),
    "catalan": ("rep-catalan", "w", "", ["d4 Nf6 c4 e6 g3", "d4 Nf6 c4 e6 Nf3 d5 g3", "d4 d5 c4 e6 Nf3 Nf6 g3", "d4 Nf6 Nf3 e6 c4 d5 g3", "d4 Nf6 Nf3 d5 c4 e6 g3"]),
    "grunfeld": ("rep-grunfeld", "b", "", ["d4 Nf6 c4 g6 Nc3 d5", "d4 Nf6 Nf3 g6 c4 Bg7 Nc3 d5", "d4 Nf6 c4 g6 Nf3 Bg7 Nc3 d5"]),
    "dutch": ("rep-dutch", "b", "", ["d4 f5"]),
    "vs-caro": ("rep-vs-caro", "w", "", ["e4 c6 d4 d5 e5"]),
}
# A game counts when one of its players is on this list (surnames as the database writes them).
KNOWN = """Morphy Anderssen Steinitz Lasker Capablanca Alekhine Euwe Botvinnik Smyslov Tal Petrosian Spassky Fischer
Karpov Kasparov Kramnik Anand Carlsen Rubinstein Nimzowitsch Tarrasch Keres Bronstein Korchnoi Larsen Geller
Polugaevsky Caruana Kamsky Ivanchuk Topalov Aronian Gelfand Shirov Short Timman Portisch Reshevsky Fine Marshall
Pillsbury Chigorin Zukertort Schlechter Maroczy Reti Spielmann Flohr Najdorf Gligoric Stein Taimanov Boleslavsky
Tiviakov Nakamura Ding Giri So Vachier Nepomniachtchi Gukesh Firouzja Svidler Leko Adams Morozevich Grischuk
Mamedyarov Radjabov Bacrot Dreev Bareev Khalifman Ponomariov Kasimdzhanov Seirawan Nunn Speelman Miles Andersson
Hort Uhlmann Vaganian Beliavsky Yusupov Dolmatov Sveshnikov Malakhov""".split()
KNOWN_RE = re.compile(r"^(" + "|".join(KNOWN) + r")\b")
# Not counted: fast, online and exhibition games (words in the event or the site).
SKIP = ("blitz", "rapid", "simul", "blind", "bullet", "960", "exhib", "odds", "titled tue", "lichess", "chess.com", "online",
        "express", "armageddon", "speed", "advanced", "tour ", "showdown", "skilling", "airthings", "carlsen inv",
        "nic classic", "legends of", "chessable", "cct ")
FIRST, LAST = 24, 60          # plies: the pieces are counted after each of moves 12 to 30
NUMBERS = re.compile(r"\d+\.(\.\.)?\s*")


def course_trees():
    """Per opening: every run of moves its course lines start with."""
    book = json.load(open(os.path.join(ROOT, "courses", "book.json")))
    trees = {}
    for oid, (course, _side, key, _pre) in OPENINGS.items():
        tree = set()
        for line in book[course]:
            if not line.startswith(key):
                continue
            moves = line.split(" ")
            for k in range(1, len(moves) + 1):
                tree.add(" ".join(moves[:k]))
        trees[oid] = tree
    return trees


def main():
    folder = sys.argv[1]
    cand_path = sys.argv[sys.argv.index("--candidates") + 1] if "--candidates" in sys.argv else None
    out = os.path.join(ROOT, "tools", "masters", "heat.json")
    kept = json.load(open(out)) if "--only" in sys.argv else {}
    if "--only" in sys.argv:
        only = sys.argv[sys.argv.index("--only") + 1].split(",")
        for oid in [o for o in OPENINGS if o not in only]:
            del OPENINGS[oid]
    trees = course_trees()
    heat = {oid: {p: [0] * 64 for p in "NBRQK"} for oid in OPENINGS}
    count = {oid: 0 for oid in OPENINGS}
    cands = []
    for path in sorted(glob.glob(os.path.join(folder, "*.pgn"))):
        head = {}
        with open(path, encoding="utf-8", errors="replace") as fh:
            for raw in fh:
                if raw.startswith("["):
                    m = re.match(r'\[(\w+) "(.*)"\]', raw)
                    if m:
                        head[m.group(1)] = m.group(2)
                    continue
                if not raw.strip():
                    continue
                h, head = head, {}
                res = h.get("Result")
                if res not in ("1-0", "0-1", "1/2-1/2") or int(h.get("PlyCount") or 0) < 40:
                    continue
                white, black = h.get("White", ""), h.get("Black", "")
                if not (KNOWN_RE.match(white) or KNOWN_RE.match(black)):
                    continue
                where = (h.get("Event", "") + h.get("Site", "")).lower()
                if any(word in where for word in SKIP):
                    continue
                sans = NUMBERS.sub("", raw.split(" 1-0")[0].split(" 0-1")[0].split(" 1/2")[0]).strip()
                for oid, (_course, side, _key, starts) in OPENINGS.items():
                    if not any(sans.startswith(s + " ") for s in starts):
                        continue
                    if not KNOWN_RE.match(white if side == "w" else black):
                        continue
                    won = res != "1/2-1/2" and (side == "w") == (res == "1-0")
                    keep = won and int(h.get("PlyCount") or 0) <= 100
                    board, ucis, key, depth, on = chess.Board(), [], "", 0, True
                    try:
                        for i, san in enumerate(sans.split(" ")):
                            move = board.parse_san(san)
                            board.push(move)
                            ucis.append(move.uci())
                            if on:
                                nxt = (key + " " + move.uci()).strip()
                                if nxt in trees[oid]:
                                    key, depth = nxt, depth + 1
                                else:
                                    on = False
                            n = i + 1
                            if FIRST <= n <= LAST and n % 2 == 0:
                                for sq, piece in board.piece_map().items():
                                    if (piece.color == chess.WHITE) == (side == "w") and piece.piece_type != chess.PAWN:
                                        heat[oid][piece.symbol().upper()][sq] += 1
                            if n >= LAST and not keep:
                                break
                    except ValueError:
                        continue
                    count[oid] += 1
                    if keep and cand_path:
                        cands.append((oid, depth, h.get("Date", ""), white, black, h.get("Event", ""), h.get("Site", ""), res, " ".join(ucis)))
        print(path, sum(count.values()), "games", flush=True)
    new = {**kept, **{oid: {"games": count[oid], **heat[oid]} for oid in OPENINGS}}
    with open(out, "w") as fh:
        fh.write("{\n" + ",\n".join(' "%s": %s' % (oid, json.dumps(row, separators=(",", ":"))) for oid, row in new.items()) + "\n}\n")
    if cand_path:
        with open(cand_path, "w", encoding="utf-8") as fh:
            for c in sorted(cands, key=lambda c: (c[0], -c[1], c[2])):
                fh.write("\t".join(str(x) for x in c) + "\n")
    print("wrote", out, count)


if __name__ == "__main__":
    main()
