#!/usr/bin/env python3
"""Build the Lichess packs of the Puzzles page: every theme, checkmate, endgame and opening.

The source is Lichess's own copy of its open puzzle database (CC0) on Hugging Face,
three parquet files of about 295 MB each:

    https://huggingface.co/datasets/Lichess/chess-puzzles  (data/train-0000N-of-00003.parquet)
    pip install duckdb chess
    python3 tools/build_lichess_packs.py <folder with the parquet files> puzzles [group]

With a group ("plans", "more") only the packs and tiles of that group are made again; the others stay as they are.

Writes puzzles/<key>-<level>.json for each set in GROUPS that tools/build_puzzles.py does not
already make, puzzles/mixed-b-<level>.json and mixed-c-<level>.json (more puzzles of every kind),
adds their counts to puzzles/index.json, and writes puzzles/themes.json: the groups of the page
with a board for every tile.

A pack is a list of "id|fen|moves|rating" strings: the position before the opponent's last
move, that move, then the solution. Mixed packs add a fifth field with the puzzle's themes.
The sets of the group "plans" are no themes of Lichess: tools/plan_kinds.mjs tells which kind of plan the first
move of a middlegame puzzle is (needs node). In the set "behind" the one to move is a piece or
more behind (behind below). There is no set for the one who is ahead: Lichess makes no puzzles of those.
Level n (1..12) holds puzzles rated within 100 points of 600 + 200 * (n - 1); the best-liked,
most-played ones are kept, as in build_puzzles.py.
"""
import json, os, subprocess, sys

import chess
import duckdb

LEVELS, PER_PACK, PER_MIXED = 12, 300, 720
GOOD = "rd <= 100 AND liked >= 70 AND plays >= 50 AND plies BETWEEN 2 AND 10"
PLAIN = {"short", "long", "veryLong", "oneMove", "opening", "middlegame", "endgame", "master", "masterVsMaster",
         "superGM", "crushing", "advantage", "equality", "mate"}

# key (also the Lichess name of the theme), name on the tile
GROUPS = [
    ("tactics", "Tactics", [
        ("fork", "Fork"), ("pin", "Pin"), ("skewer", "Skewer"), ("discoveredAttack", "Discovered attack"),
        ("discoveredCheck", "Discovered check"), ("doubleCheck", "Double check"),
        ("hangingPiece", "Hanging piece"), ("trappedPiece", "Trapped piece"), ("capturingDefender", "Capture the defender"),
        ("sacrifice", "Sacrifice"), ("deflection", "Deflection"), ("attraction", "Attraction"),
        ("clearance", "Clearance"), ("interference", "Interference"), ("intermezzo", "In-between move"),
        ("xRayAttack", "X-ray attack"), ("quietMove", "Quiet move"), ("defensiveMove", "Defensive move"),
        ("zugzwang", "Zugzwang"), ("advancedPawn", "Advanced pawn"), ("attackingF2F7", "Attack on f2 or f7"),
        ("exposedKing", "Exposed king"), ("kingsideAttack", "Kingside attack"), ("queensideAttack", "Queenside attack")]),
    # The kinds of plans of planskinds.js, named as on the page of what to improve (PLANS in skillsview.js).
    ("plans", "Plans", [
        ("plan-file", "Open files"), ("plan-seventh", "A rook on the seventh"), ("plan-outpost", "Strong squares"),
        ("plan-break", "Pawn breaks"), ("plan-passed", "Passed pawns"), ("plan-drive", "Push their pieces back"),
        ("plan-trade", "Trade the right pieces"), ("plan-tension", "When pawns should take"), ("plan-weak", "Weak pawns"),
        ("plan-king", "Keep your king safe"), ("plan-centre", "Pieces in the centre"), ("plan-wake", "Wake up a sleeping piece")]),
    ("mates", "Checkmates", [
        ("mateIn1", "Mate in 1"), ("mateIn2", "Mate in 2"), ("mateIn3", "Mate in 3"), ("mateIn4", "Mate in 4"),
        ("mateIn5", "Mate in 5"), ("backRankMate", "Back-rank mate"),
        ("smotheredMate", "Smothered mate"), ("operaMate", "Opera mate"), ("pillsburysMate", "Pillsbury's mate"),
        ("hookMate", "Hook mate"), ("anastasiaMate", "Anastasia's mate"), ("arabianMate", "Arabian mate"),
        ("bodenMate", "Boden's mate"), ("doubleBishopMate", "Double bishop mate"), ("dovetailMate", "Dovetail mate"),
        ("swallowstailMate", "Swallow's tail mate"), ("epauletteMate", "Epaulette mate"), ("cornerMate", "Corner mate"),
        ("triangleMate", "Triangle mate"), ("morphysMate", "Morphy's mate"), ("blindSwineMate", "Blind swine mate"),
        ("killBoxMate", "Kill box mate"), ("vukovicMate", "Vukovic mate"), ("balestraMate", "Balestra mate")]),
    ("endgames", "Endgames", [
        ("pawnEndgame", "Pawn endgame"), ("rookEndgame", "Rook endgame"), ("bishopEndgame", "Bishop endgame"),
        ("knightEndgame", "Knight endgame"), ("queenEndgame", "Queen endgame"), ("queenRookEndgame", "Queen and rook"),
        ("promotion", "Promotion"), ("underPromotion", "Underpromotion")]),
    ("openings", "Openings", [
        ("Sicilian_Defense", "Sicilian"), ("Ruy_Lopez", "Ruy Lopez"), ("Italian_Game", "Italian Game"),
        ("Queens_Gambit", "Queen's Gambit"), ("London_System", "London System"), ("English_Opening", "English"),
        ("French_Defense", "French"), ("Caro-Kann_Defense", "Caro-Kann"), ("Scandinavian_Defense", "Scandinavian"),
        ("Kings_Indian_Defense", "King's Indian"), ("Nimzo-Indian_Defense", "Nimzo-Indian"), ("Slav_Defense", "Slav"),
        ("Sicilian_Defense_Accelerated_Dragon", "Accelerated Dragon"), ("Scotch_Game", "Scotch"), ("Vienna_Game", "Vienna"),
        ("Kings_Gambit", "King's Gambit"), ("Four_Knights_Game", "Four Knights"), ("Petrovs_Defense", "Petrov"),
        ("Philidor_Defense", "Philidor"), ("Pirc_Defense", "Pirc"), ("Modern_Defense", "Modern"),
        ("Alekhine_Defense", "Alekhine"), ("Dutch_Defense", "Dutch"), ("Grunfeld_Defense", "Grünfeld")]),
    ("more", "More", [
        ("opening", "Opening"), ("middlegame", "Middlegame"), ("endgame", "Endgame"), ("veryLong", "Four moves or more"),
        ("enPassant", "En passant"), ("castling", "Castling"), ("master", "Master games"), ("superGM", "The world's best"),
        ("behind", "You are behind")]),
]
# Openings Lichess files under more than one name, the biggest first.
TAGS = {
    "Queens_Gambit": ["Queens_Gambit_Declined", "Queens_Gambit_Accepted", "Queens_Gambit"],
    "London_System": ["Queens_Pawn_Game_Accelerated_London_System", "Queens_Pawn_Game_London_System", "London_System"],
    "Kings_Gambit": ["Kings_Gambit_Accepted", "Kings_Gambit_Declined", "Kings_Gambit"],
    "Petrovs_Defense": ["Russian_Game", "Petrovs_Defense"],
}
# The board on an opening's tile: the moves that make the opening.
OPENING_MOVES = {
    "Sicilian_Defense": "e4 c5", "Ruy_Lopez": "e4 e5 Nf3 Nc6 Bb5", "Italian_Game": "e4 e5 Nf3 Nc6 Bc4",
    "Queens_Gambit": "d4 d5 c4", "London_System": "d4 d5 Nf3 Nf6 Bf4", "English_Opening": "c4",
    "French_Defense": "e4 e6 d4 d5", "Caro-Kann_Defense": "e4 c6 d4 d5", "Scandinavian_Defense": "e4 d5",
    "Kings_Indian_Defense": "d4 Nf6 c4 g6 Nc3 Bg7", "Nimzo-Indian_Defense": "d4 Nf6 c4 e6 Nc3 Bb4", "Slav_Defense": "d4 d5 c4 c6",
    "Sicilian_Defense_Accelerated_Dragon": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6", "Scotch_Game": "e4 e5 Nf3 Nc6 d4", "Vienna_Game": "e4 e5 Nc3",
    "Kings_Gambit": "e4 e5 f4", "Four_Knights_Game": "e4 e5 Nf3 Nc6 Nc3 Nf6", "Petrovs_Defense": "e4 e5 Nf3 Nf6",
    "Philidor_Defense": "e4 e5 Nf3 d6", "Pirc_Defense": "e4 d6 d4 Nf6", "Modern_Defense": "e4 g6", "Alekhine_Defense": "e4 Nf6",
    "Dutch_Defense": "d4 f5", "Grunfeld_Defense": "d4 Nf6 c4 g6 Nc3 d5",
}
WHITES = {"Four_Knights_Game"}      # White's opening although Black moved last
# The puzzle on every other tile, picked by eye: clear, and the theme is in the first move. After its id
# come the lines the move opens on what it hits ("g6h8": from g6 to h8), drawn in red.
SAMPLES = {
    "fork": "yJ0YO g6h8 g6e7", "pin": "tHjPJ h4e7", "skewer": "DKbYw a8g8", "discoveredAttack": "AMkjm c3f6",
    "discoveredCheck": "xMcYv b3f7", "doubleCheck": "mlS2d h4h8 f7h8", "hangingPiece": "B96RG",
    "trappedPiece": "tgIOO", "capturingDefender": "UV1C5", "sacrifice": "aBMYR", "deflection": "eBUiM",
    "attraction": "CND57", "clearance": "tT8I5", "interference": "kMfXa", "intermezzo": "AYLAr",
    "xRayAttack": "DRWQm", "quietMove": "k7Xbc", "defensiveMove": "xVnVr", "zugzwang": "91yHk",
    "advancedPawn": "e8vJu", "attackingF2F7": "CoDlK", "exposedKing": "mrXCu", "kingsideAttack": "LjqUA",
    "queensideAttack": "wdL7s", "mateIn1": "SzTg4", "mateIn2": "Nketk", "mateIn3": "v7Zf6", "mateIn4": "4UozU",
    "mateIn5": "omdGx", "backRankMate": "lM5Ci", "smotheredMate": "AGv2V", "operaMate": "dKTeE",
    "pillsburysMate": "QyK7O", "hookMate": "ZNXqV", "anastasiaMate": "AqLzC", "arabianMate": "200BX",
    "bodenMate": "0824f", "doubleBishopMate": "T50Qj", "dovetailMate": "80I4e", "swallowstailMate": "0RGOC",
    "epauletteMate": "9KygJ", "cornerMate": "ekmQk", "triangleMate": "BKtEz", "morphysMate": "3Z6Sc",
    "blindSwineMate": "sbAIO", "killBoxMate": "3ACS6", "vukovicMate": "w5rBz", "balestraMate": "6z8uG",
    "plan-file": "E3Mjk b1b2", "plan-seventh": "CapkT", "plan-outpost": "ocXLz", "plan-break": "GHJZC", "plan-passed": "smvLD",
    "plan-drive": "2wPRq", "plan-trade": "6GBpS", "plan-tension": "bM9L5", "plan-weak": "i5aOn f6c3", "plan-king": "q1iNk",
    "plan-centre": "k3aoa", "plan-wake": "0EGUR g5h4",
    "pawnEndgame": "brodI", "rookEndgame": "YbUY0", "bishopEndgame": "Su6CU", "knightEndgame": "r6qJD",
    "queenEndgame": "2Nufu", "queenRookEndgame": "npFkR", "promotion": "MRBP3", "underPromotion": "ydwbz",
    "enPassant": "05KCZ", "castling": "YYFFU", "veryLong": "BaTAZ", "opening": "rkYcj",
    "middlegame": "xoEE5", "endgame": "7TGIn", "master": "gzNm3", "superGM": "d6Zyn", "behind": "7gkHr e2g1 e2f4",
}


def behind(db):
    """The ids of the puzzles in which the one to move is a piece or more behind: the part "saving" of what to improve
    (skillsgames.js). Their last move takes nothing, so it is no trade that is half done."""
    count = lambda c: f"(length(board) - length(replace(board, '{c}', '')))"
    side = lambda q, r, b, n, p: f"9 * {count(q)} + 5 * {count(r)} + 3 * {count(b)} + 3 * {count(n)} + {count(p)}"
    lead = f"({side(*'QRBNP')} - ({side(*'qrbnp')})) * (CASE split_part(fen, ' ', 2) WHEN 'b' THEN 1 ELSE -1 END)"
    for i, fen, moves in db.execute(f"SELECT id, fen, moves FROM (SELECT *, split_part(fen, ' ', 1) board FROM good) WHERE {lead} <= -3").fetchall():
        move = chess.Move.from_uci(moves.split()[0])
        if not chess.Board(fen).is_capture(move) and not move.promotion:
            yield i


def main(source, out, only=None):
    db = duckdb.connect()
    db.execute("SET threads = 4")
    db.execute(f"""CREATE TABLE p AS SELECT PuzzleId id, FEN fen, Moves moves, Rating::INT r, RatingDeviation::INT rd,
        Popularity::INT liked, NbPlays::INT plays, len(string_split(Moves, ' ')) plies, Themes themes, OpeningTags tags,
        (Rating::INT - 500) // 200 + 1 lvl
        FROM read_parquet('{source}/*.parquet')""")
    db.execute(f"CREATE TABLE good AS SELECT * FROM p WHERE {GOOD} AND lvl BETWEEN 1 AND {LEVELS}")
    middle = db.execute("SELECT id, fen, moves FROM good WHERE list_contains(themes, 'middlegame')").fetchall()
    sort = subprocess.run(["node", os.path.join(os.path.dirname(os.path.abspath(__file__)), "plan_kinds.mjs")],
                          input="\n".join("|".join(row) for row in middle), capture_output=True, text=True, check=True).stdout
    kinds = os.path.join(source, "plan-kinds.txt")
    with open(kinds, "w") as f:
        f.writelines(f"{i}|plan-{kind}\n" for i, kind in (line.split("|") for line in sort.split()))
        f.writelines(f"{i}|behind\n" for i in behind(db))
    db.execute(f"CREATE TABLE kinds AS SELECT * FROM read_csv('{kinds}', delim='|', header=false, columns={{'id': 'VARCHAR', 'kind': 'VARCHAR'}})")
    with open(os.path.join(out, "index.json")) as f:
        index = json.load(f)
    index["v"] = index.get("v", 0) + 1       # browsers keep a pack until this number changes
    packs, before = index["packs"], set(index.get("page", []))
    theirs = {k.rsplit("-", 1)[0] for k in packs} - before

    def write(name, rows, with_themes=False):
        lines = ["|".join([i, fen, moves, str(r)] + ([" ".join(t for t in th if t not in PLAIN)] if with_themes else []))
                 for i, fen, moves, r, th in sorted(rows, key=lambda x: (x[3], x[0]))]
        with open(os.path.join(out, f"{name}.json"), "w") as f:
            json.dump(lines, f, separators=(",", ":"))
        packs[name] = len(lines)

    page = [key for key in index.get("page", []) if only and not any(g == only and key in dict(sets) for g, _, sets in GROUPS)]
    for group, _, sets in GROUPS:
        for key, _ in sets if only in (None, group) else []:
            if key in theirs:
                continue
            page.append(key)
            where = "id IN (SELECT id FROM kinds WHERE kind IN (SELECT unnest($names)))" if group == "plans" or key == "behind" else "list_has_any(tags, $names)" if group == "openings" else "list_has_any(themes, $names)"
            rows = db.execute(f"""SELECT lvl, id, fen, moves, r, themes FROM (
                SELECT *, row_number() OVER (PARTITION BY lvl ORDER BY liked DESC, plays DESC, id) k FROM good WHERE {where})
                WHERE k <= {PER_PACK}""", {"names": TAGS.get(key, [key])}).fetchall()
            for n in range(1, LEVELS + 1):
                mine = [x[1:] for x in rows if x[0] == n]
                name = f"{key}-{n:02d}"
                if mine:
                    write(name, mine)
                elif name in packs:
                    del packs[name]
    # More puzzles of every kind: the next best-liked ones after those in mixed-<level>.
    for n in range(1, LEVELS + 1) if not only else []:
        with open(os.path.join(out, f"mixed-{n:02d}.json")) as f:
            have = [line.split("|")[0] for line in json.load(f)]
        rows = db.execute(f"""SELECT id, fen, moves, r, themes FROM good WHERE lvl = $n AND NOT list_contains($have, id)
            ORDER BY liked DESC, plays DESC, id LIMIT {2 * PER_MIXED}""", {"n": n, "have": have}).fetchall()
        write(f"mixed-b-{n:02d}", rows[:PER_MIXED], True)
        write(f"mixed-c-{n:02d}", rows[PER_MIXED:], True)
    page += [] if only else ["mixed-b", "mixed-c"]
    for name in [n for n in packs if n.rsplit("-", 1)[0] in before - set(page)]:      # sets that left the page
        os.remove(os.path.join(out, f"{name}.json"))
        del packs[name]
    index["page"] = page
    index["packs"] = dict(sorted(packs.items()))

    groups, made = [], {}
    if only:
        with open(os.path.join(out, "themes.json")) as f:
            made = {g["id"]: g for g in json.load(f)}
    for group, title, sets in GROUPS:
        if only and group != only and group in made:
            groups.append(made[group])
            continue
        tiles = []
        for key, name in sets:
            tile = {"key": key, "name": name}
            if TAGS.get(key, [key])[0] != key:
                tile["angle"] = TAGS[key][0]        # what Lichess calls it
            if group == "openings":
                board = chess.Board()
                for san in OPENING_MOVES[key].split():
                    move = board.push_san(san)
                tile.update(fen=board.board_fen(), move=move.uci())
                if board.turn == chess.WHITE and key not in WHITES:
                    tile["black"] = True            # Black's opening: seen from Black's side
            else:
                sample, *hits = SAMPLES[key].split()
                fen, moves = db.execute("SELECT fen, moves FROM p WHERE id = ?", [sample]).fetchone()
                board = chess.Board(fen)
                board.push_uci(moves.split()[0])
                tile.update(fen=board.board_fen(), move=moves.split()[1])
                if hits:
                    tile["hits"] = hits
                if board.turn == chess.BLACK:
                    tile["black"] = True
            tiles.append(tile)
        groups.append({"id": group, "name": title, "tiles": tiles})
    with open(os.path.join(out, "themes.json"), "w") as f:
        json.dump(groups, f, ensure_ascii=False, separators=(",", ":"))
    ids = set()
    for name in packs:
        with open(os.path.join(out, f"{name}.json")) as f:
            ids.update(line.split("|")[0] for line in json.load(f))
    index["puzzles"] = len(ids)
    with open(os.path.join(out, "index.json"), "w") as f:
        json.dump(index, f, separators=(",", ":"))
    print(f"{len(packs)} packs, {sum(packs.values())} places, {len(ids)} different puzzles")


if __name__ == "__main__":
    main(*sys.argv[1:4])
