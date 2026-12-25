# Lichess rated games (Hugging Face: Lichess/standard-chess-games, CC0) -> one line per game:
# id, White's rating, Black's rating, result, ECO, opening, time control, the moves in SAN.
# Kept: both players rated 2000 or more, three minutes or more on the clock at the start, no bots, 20 moves or more.
import sys, re, os, urllib.request
import pyarrow.parquet as pq
YM, FIRST, LAST = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
TOTAL = int(sys.argv[4])
strip = re.compile(r"\{[^}]*\}|\d+\.(\.\.)?|[?!]+|1-0|0-1|1/2-1/2|\*")
out = open(f"games-{FIRST:03d}-{LAST:03d}.tsv", "w")
kept = seen = 0
for k in range(FIRST, LAST + 1):
    name = f"train-{k:05d}-of-{TOTAL:05d}.parquet"
    url = f"https://huggingface.co/datasets/Lichess/standard-chess-games/resolve/main/data/{YM}/{name}"
    tmp = f"/home/user/data/tmp-{k}.parquet"
    for attempt in range(4):
        try:
            urllib.request.urlretrieve(url, tmp); break
        except Exception as e:
            print("retry", k, e, file=sys.stderr)
    t = pq.read_table(tmp, columns=["Site", "WhiteElo", "BlackElo", "Result", "ECO", "Opening", "TimeControl", "WhiteTitle", "BlackTitle", "movetext"])
    os.remove(tmp)
    cols = {c: t[c].to_pylist() for c in t.column_names}
    for i in range(t.num_rows):
        seen += 1
        w, b = cols["WhiteElo"][i], cols["BlackElo"][i]
        if not w or not b or min(w, b) < 2000: continue
        if cols["WhiteTitle"][i] == "BOT" or cols["BlackTitle"][i] == "BOT": continue
        try: base = int(cols["TimeControl"][i].split("+")[0])
        except Exception: continue
        if base < 180: continue
        moves = strip.sub(" ", cols["movetext"][i] or "").split()
        if len(moves) < 40: continue
        out.write("\t".join([cols["Site"][i].rsplit("/", 1)[-1], str(w), str(b), cols["Result"][i], cols["ECO"][i] or "", cols["Opening"][i] or "", cols["TimeControl"][i], " ".join(moves)]) + "\n")
        kept += 1
    print(k, seen, kept, flush=True)
out.close()
