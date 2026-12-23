#!/usr/bin/env python3
"""Build the Quest puzzle packs from the Lichess open puzzle database (CC0).

    curl -L https://database.lichess.org/lichess_db_puzzle.csv.zst | zstd -dc | python3 tools/build_puzzles.py puzzles

Writes puzzles/<theme>-<level>.json for every Quest tactic and level,
puzzles/mixed-<level>.json with puzzles of every kind for that level, and
puzzles/index.json with the counts. A pack is a list of "id|fen|moves|rating"
strings: the position before the opponent's last move, that move, then the
solution (as in the database). A mixed pack adds a fifth field, the puzzle's
themes separated by spaces.

A sixth field holds the game's moves just before that position, oldest first,
so the app can show how the position came about. They come from the puzzle's
source game (Lichess game export, needs the python "chess" package and network
access to lichess.org; without either the field is left out). Each is a move in
UCI form that can be taken back without knowing the game: ":<piece>" names a
captured piece and a trailing "e" marks en passant, e.g. "e4d5:p", "e5d6:pe".

The weak-spot practice on Training uses packs of further themes (EXTRA): a
puzzle goes into each of those it is tagged with. Give a second argument, a
comma-separated list of themes, to write only those packs and leave the rest
(and their counts in index.json) as they are.

Level n (1..12) holds puzzles rated within 100 points of 600 + 200 * (n - 1).
For each tactic and level the best-liked, most-played puzzles are kept.
"""
import csv, heapq, json, os, re, sys, time, urllib.error, urllib.request

THEMES = ["fork", "pin", "skewer", "discoveredAttack", "backRankMate", "trappedPiece"]
# Themes for the weak spots on Training (weakspots.js), beside the Quest tactics above.
EXTRA = ["hangingPiece", "mateIn2", "defensiveMove", "quietMove", "opening", "endgame"]
LEVELS = 12
PER_PACK = 300
MIXED = "mixed"
PER_MIXED = 720
# Database tags that say nothing about the idea of a puzzle.
PLAIN = {"short", "long", "veryLong", "oneMove", "opening", "middlegame", "endgame", "master", "masterVsMaster",
         "superGM", "crushing", "advantage", "equality", "mate"}
MAX_MOVES = 10          # the opponent's move and up to five moves of yours, replies included
BEFORE = 5              # moves of the game kept before each puzzle's position
GAMES_URL = "https://lichess.org/api/games/export/_ids?moves=true&tags=false&clocks=false&evals=false&opening=false"
GAMES_PER_REQUEST = 300

def game_id(url):
    """The game behind a puzzle: "https://lichess.org/game/787zsVup/black#48" (or without "game/") -> "787zsVup"."""
    found = re.search(r"lichess\.org/(?:game/)?([A-Za-z0-9]{8})(?![A-Za-z0-9])", url or "")
    return found.group(1) if found else None

def fetch_games(ids):
    """The moves (SAN) of standard games by id, {id: [san, ...]}. Stops quietly when Lichess cannot be reached."""
    games, ids = {}, sorted(ids)
    for start in range(0, len(ids), GAMES_PER_REQUEST):
        chunk = ids[start:start + GAMES_PER_REQUEST]
        req = urllib.request.Request(GAMES_URL, data=",".join(chunk).encode(), method="POST", headers={
            "Accept": "application/x-ndjson", "Content-Type": "text/plain", "User-Agent": "quest-puzzle-pack-builder"})
        for attempt in range(6):
            try:
                with urllib.request.urlopen(req, timeout=300) as res:
                    for line in res:
                        line = line.strip()
                        if not line:
                            continue
                        g = json.loads(line)
                        if g.get("variant", "standard") == "standard" and not g.get("initialFen") and g.get("moves"):
                            games[g["id"]] = g["moves"].split()
                break
            except urllib.error.HTTPError as err:
                print(f"games {start}: HTTP {err.code}", file=sys.stderr)
                time.sleep(70 if err.code == 429 else 15)
            except Exception as err:          # network trouble: try again, then give up
                print(f"games {start}: {err}", file=sys.stderr)
                time.sleep(15)
        else:
            print(f"gave up on the games after {len(games)}", file=sys.stderr)
            return games
        if start % 3000 == 0:
            print(f"games: {len(games)} of {len(ids)}", file=sys.stderr)
        time.sleep(1)
    return games

def moves_before(sans, fen, count=BEFORE):
    """The last `count` moves of a game before it reaches `fen`, as take-back tokens, or None."""
    import chess
    placement, turn = fen.split()[:2]
    board, tokens = chess.Board(), []
    for san in sans + [None]:
        if board.board_fen() == placement and ("w" if board.turn else "b") == turn:
            return tokens[-count:] if tokens else None
        if san is None:
            return None
        try:
            move = board.parse_san(san)
        except ValueError:
            return None
        token = move.uci()
        if board.is_en_passant(move):
            token += ":pe"
        elif board.piece_at(move.to_square):
            token += ":" + board.piece_at(move.to_square).symbol().lower()
        tokens.append(token)
        board.push(move)
    return None

def add_before(heaps, only=None):
    """Give every kept puzzle (of the packs being written) its sixth field. Returns how many got one."""
    try:
        import chess  # noqa: F401
    except ImportError:
        print("no python chess package: packs are written without the moves before", file=sys.stderr)
        return 0
    written = {key: heap for key, heap in heaps.items() if not only or key[0] in only}
    ids = {gid for heap in written.values() for _, _, gid in heap if gid}
    print(f"games to fetch: {len(ids)}", file=sys.stderr)
    if os.environ.get("QUEST_GAMES_LIMIT"):
        ids = set(sorted(ids)[:int(os.environ["QUEST_GAMES_LIMIT"])])
    games = fetch_games(ids) if os.environ.get("QUEST_NO_GAMES") != "1" else {}
    done = 0
    for (theme, _), heap in written.items():
        for i, (key, text, gid) in enumerate(heap):
            sans = games.get(gid)
            before = moves_before(sans, text.split("|")[1]) if sans else None
            if before:
                heap[i] = (key, text + ("|" if theme == MIXED else "||") + " ".join(before), gid)
                done += 1
    return done

def level_of(rating):
    n = (rating - 500) // 200 + 1
    return n if 1 <= n <= LEVELS else None

def keep(heap, size, key, text, gid=None):
    """Keep the `size` best-liked puzzles in `heap`."""
    if len(heap) < size:
        heapq.heappush(heap, (key, text, gid))
    elif key > heap[0][0]:
        heapq.heapreplace(heap, (key, text, gid))

def main(out, only=None):
    os.makedirs(out, exist_ok=True)
    heaps = {(t, n): [] for t in THEMES + EXTRA + [MIXED] for n in range(1, LEVELS + 1)}
    rows = 0
    for row in csv.DictReader(sys.stdin):
        rows += 1
        if rows == 1:
            print(f"columns: {list(row)}; game: {row.get('GameUrl')!r}", file=sys.stderr)
        try:
            rating, dev = int(row["Rating"]), int(row["RatingDeviation"])
            liked, plays = int(row["Popularity"]), int(row["NbPlays"])
        except (KeyError, ValueError):
            continue
        n = level_of(rating)
        if n is None or dev > 100 or liked < 70 or plays < 50:
            continue
        moves = row["Moves"].split()
        if len(moves) < 2 or len(moves) > MAX_MOVES or len(moves) % 2:
            continue
        key = (liked, plays, row["PuzzleId"])
        text = f'{row["PuzzleId"]}|{row["FEN"]}|{" ".join(moves)}|{rating}'
        themes = row["Themes"].split()
        gid = game_id(row.get("GameUrl") or "")
        keep(heaps[(MIXED, n)], PER_MIXED, key, text + "|" + " ".join(t for t in themes if t not in PLAIN), gid)
        mine = [t for t in themes if t in THEMES]
        if len(mine) == 1:              # one tactic per puzzle keeps the lesson clear
            keep(heaps[(mine[0], n)], PER_PACK, key, text, gid)
        for t in themes:
            if t in EXTRA:
                keep(heaps[(t, n)], PER_PACK, key, text, gid)
    with_before = add_before(heaps, only)
    try:
        with open(os.path.join(out, "index.json")) as f:
            was = json.load(f)
    except (OSError, ValueError):
        was = {}
    # The packs of the Puzzles page (tools/build_lichess_packs.py) stay. Browsers keep a pack until "v" changes.
    page = set(was.get("page", []))
    index = {**was, "v": was.get("v", 0) + 1, "source": "Lichess open puzzle database, CC0 (database.lichess.org)", "levels": LEVELS,
             "packs": {k: n for k, n in was.get("packs", {}).items() if only or k.rsplit("-", 1)[0] in page}}
    for (theme, n), heap in sorted(heaps.items()):
        if only and theme not in only:
            continue
        pack = [text for _, text, _ in sorted(heap, key=lambda x: int(x[1].split("|")[3]))]
        with open(os.path.join(out, f"{theme}-{n:02d}.json"), "w") as f:
            json.dump(pack, f, separators=(",", ":"))
        index["packs"][f"{theme}-{n:02d}"] = len(pack)
    index["before"] = with_before
    with open(os.path.join(out, "index.json"), "w") as f:
        json.dump(index, f, separators=(",", ":"))
    print(f"read {rows} puzzles, kept {sum(index['packs'].values())}, {with_before} with the moves before", file=sys.stderr)

if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "puzzles",
         set(sys.argv[2].split(",")) if len(sys.argv) > 2 else None)
