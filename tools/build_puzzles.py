#!/usr/bin/env python3
"""Build the Quest puzzle packs from the Lichess open puzzle database (CC0).

    curl -L https://database.lichess.org/lichess_db_puzzle.csv.zst | zstd -dc | python3 tools/build_puzzles.py puzzles

Writes puzzles/<theme>-<level>.json for every Quest tactic and level, and
puzzles/index.json with the counts. A pack is a list of "id|fen|moves|rating"
strings: the position before the opponent's last move, that move, then the
solution (as in the database).

Level n (1..12) holds puzzles rated within 100 points of 600 + 200 * (n - 1).
For each tactic and level the best-liked, most-played puzzles are kept.
"""
import csv, heapq, json, os, sys

THEMES = ["fork", "pin", "skewer", "discoveredAttack", "backRankMate", "trappedPiece"]
LEVELS = 12
PER_PACK = 300
MAX_MOVES = 10          # the opponent's move and up to five moves of yours, replies included

def level_of(rating):
    n = (rating - 500) // 200 + 1
    return n if 1 <= n <= LEVELS else None

def main(out):
    os.makedirs(out, exist_ok=True)
    heaps = {(t, n): [] for t in THEMES for n in range(1, LEVELS + 1)}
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
        mine = [t for t in row["Themes"].split() if t in THEMES]
        if len(mine) != 1:              # one tactic per puzzle keeps the lesson clear
            continue
        key = (liked, plays, row["PuzzleId"])
        item = (key, f'{row["PuzzleId"]}|{row["FEN"]}|{" ".join(moves)}|{rating}')
        heap = heaps[(mine[0], n)]
        if len(heap) < PER_PACK:
            heapq.heappush(heap, item)
        elif key > heap[0][0]:
            heapq.heapreplace(heap, item)
    index = {"v": 1, "source": "Lichess open puzzle database, CC0 (database.lichess.org)", "levels": LEVELS, "packs": {}}
    for (theme, n), heap in sorted(heaps.items()):
        pack = [text for _, text in sorted(heap, key=lambda x: x[1].rsplit("|", 1)[1])]
        with open(os.path.join(out, f"{theme}-{n:02d}.json"), "w") as f:
            json.dump(pack, f, separators=(",", ":"))
        index["packs"][f"{theme}-{n:02d}"] = len(pack)
    with open(os.path.join(out, "index.json"), "w") as f:
        json.dump(index, f, indent=1)
    print(f"read {rows} puzzles, kept {sum(index['packs'].values())}", file=sys.stderr)

if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "puzzles")
