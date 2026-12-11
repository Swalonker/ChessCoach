#!/usr/bin/env python3
"""Build the Quest puzzle packs from the Lichess open puzzle database (CC0).

    curl -L https://database.lichess.org/lichess_db_puzzle.csv.zst | zstd -dc | python3 tools/build_puzzles.py puzzles

Writes puzzles/<theme>-<level>.json for every Quest tactic and level,
puzzles/mixed-<level>.json with puzzles of every kind for that level, and
puzzles/index.json with the counts. A pack is a list of "id|fen|moves|rating"
strings: the position before the opponent's last move, that move, then the
solution (as in the database). A mixed pack adds a fifth field, the puzzle's
themes separated by spaces.

The weak-spot practice on Training uses packs of further themes (EXTRA): a
puzzle goes into each of those it is tagged with. Give a second argument, a
comma-separated list of themes, to write only those packs and leave the rest
(and their counts in index.json) as they are.

Level n (1..12) holds puzzles rated within 100 points of 600 + 200 * (n - 1).
For each tactic and level the best-liked, most-played puzzles are kept.
"""
import csv, heapq, json, os, sys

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

def level_of(rating):
    n = (rating - 500) // 200 + 1
    return n if 1 <= n <= LEVELS else None

def keep(heap, size, key, text):
    """Keep the `size` best-liked puzzles in `heap`."""
    if len(heap) < size:
        heapq.heappush(heap, (key, text))
    elif key > heap[0][0]:
        heapq.heapreplace(heap, (key, text))

def main(out, only=None):
    os.makedirs(out, exist_ok=True)
    heaps = {(t, n): [] for t in THEMES + EXTRA + [MIXED] for n in range(1, LEVELS + 1)}
    rows = 0
    for row in csv.DictReader(sys.stdin):
        rows += 1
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
        keep(heaps[(MIXED, n)], PER_MIXED, key, text + "|" + " ".join(t for t in themes if t not in PLAIN))
        mine = [t for t in themes if t in THEMES]
        if len(mine) == 1:              # one tactic per puzzle keeps the lesson clear
            keep(heaps[(mine[0], n)], PER_PACK, key, text)
        for t in themes:
            if t in EXTRA:
                keep(heaps[(t, n)], PER_PACK, key, text)
    index = {"v": 2, "source": "Lichess open puzzle database, CC0 (database.lichess.org)", "levels": LEVELS, "packs": {}}
    if only:
        try:
            with open(os.path.join(out, "index.json")) as f:
                index["packs"] = json.load(f).get("packs", {})
        except (OSError, ValueError):
            pass
    for (theme, n), heap in sorted(heaps.items()):
        if only and theme not in only:
            continue
        pack = [text for _, text in sorted(heap, key=lambda x: int(x[1].split("|")[3]))]
        with open(os.path.join(out, f"{theme}-{n:02d}.json"), "w") as f:
            json.dump(pack, f, separators=(",", ":"))
        index["packs"][f"{theme}-{n:02d}"] = len(pack)
    with open(os.path.join(out, "index.json"), "w") as f:
        json.dump(index, f, indent=1)
    print(f"read {rows} puzzles, kept {sum(index['packs'].values())}", file=sys.stderr)

if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "puzzles",
         set(sys.argv[2].split(",")) if len(sys.argv) > 2 else None)
