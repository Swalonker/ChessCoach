# What players of each rating open with: counted in Lichess rated games (Hugging Face,
# Lichess/standard-chess-games, CC0), for the Road to 2000 (courses/replies.json).
#
#   python3 tools/replies/count.py <train-xxxxx.parquet> ...   ->  tools/replies/counted.json
#
# The file in the repository comes from data/year=2025/month=09/train-00020-of-00062.parquet (1.4 million games).
# Kept: three minutes or more on the clock at the start, both ratings in the same stage of the road or next to
# each other, no bots. A game counts for the stage of the average of its two ratings. The stages end at the road's
# six signs in Lichess numbers (signs("lichess") in road.js).
#
# counted.json: { games: [per stage], tree: [[san, [games per stage], kids], ...] }, the first ten half-moves; a move
# is kept when at least one game in a thousand of some stage goes through it.
import json, re, sys
from collections import defaultdict
import pyarrow.parquet as pq

SIGNS, PLIES, LEAST = [1400, 1550, 1700, 1800, 1950, 2100], 10, 0.001
strip = re.compile(r"\{[^}]*\}|\d+\.+|[?!+#]+")
stage = lambda r: next((i for i, s in enumerate(SIGNS) if r < s), None)
count, games = defaultdict(lambda: [0] * 6), [0] * 6
for path in sys.argv[1:]:
    for batch in pq.ParquetFile(path).iter_batches(20000, columns=["WhiteElo", "BlackElo", "WhiteTitle", "BlackTitle", "TimeControl", "movetext"]):
        for w, b, wt, bt, tc, text in zip(*(c.to_pylist() for c in batch.columns)):
            if not w or not b or "BOT" in (wt, bt) or not text: continue
            base = tc.split("+")[0]
            if not base.isdigit() or int(base) < 180: continue
            at, a, c = stage((w + b) / 2), stage(w), stage(b)
            if at is None or abs((6 if a is None else a) - (6 if c is None else c)) > 1: continue
            moves = strip.sub(" ", text[:1200]).split()[:PLIES]
            if len(moves) < PLIES or any(m in ("1-0", "0-1", "1/2-1/2", "*") for m in moves): continue
            games[at] += 1
            line = ""
            for m in moves:
                line = f"{line} {m}" if line else m
                count[line][at] += 1
kids = defaultdict(list)
for line, n in count.items():
    if any(k >= LEAST * g for k, g in zip(n, games)): kids[line.rpartition(" ")[0]].append(line)
def tree(line): return [[l.rpartition(" ")[2], count[l], tree(l)] for l in sorted(kids[line], key=lambda l: -sum(count[l]))]
json.dump({"games": games, "tree": tree("")}, open(__file__.replace("count.py", "counted.json"), "w"), separators=(",", ":"))
print(games, sum(len(v) for v in kids.values()), "moves")
