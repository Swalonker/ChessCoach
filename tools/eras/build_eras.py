"""Opening books for the Quest's era characters (Sebastian's Chess-Cards).

Reads the world champions' game files (tools/champions/games/<slug>.pgn.zst, made by
.github/workflows/fetch-champions.yml; pass their folder) and keeps every game played
in an era's years. The book is what was played in those games over the first 10 moves,
by both sides: { "<fen, 4 fields>": { "<uci>": times } }. Writes eras/<era>.json.

    python3 tools/eras/build_eras.py <games folder> [out folder]
"""
import io, json, os, re, sys
import chess, chess.pgn, zstandard

ERAS = {  # folder name on the cards -> the years whose games make its book
    "1950s": (1950, 1959), "1953-1962": (1953, 1962), "1991-2001": (1991, 2001),
    "1991-2014": (1991, 2014), "1996-1999": (1996, 1999), "2001-2004": (2001, 2004),
    "2006-2008": (2006, 2008), "2010-2017": (2010, 2017),
}
PLIES = 20

class Opening(chess.pgn.BaseVisitor):
    """Only the first PLIES moves of the main line, as UCI with the FEN before each."""
    def begin_game(self):
        self.board, self.steps, self.headers, self.stop = chess.Board(), [], {}, False
    def visit_header(self, k, v): self.headers[k] = v
    def begin_variation(self): return chess.pgn.SKIP
    def visit_move(self, board, move):
        if len(self.steps) < PLIES:
            self.steps.append((" ".join(board.fen().split(" ")[:4]), move.uci()))
    def result(self): return self.headers, self.steps

def year(h):
    m = re.match(r"(\d{4})", h.get("Date", "") or "")
    return int(m.group(1)) if m else None

def main(src, out):
    games = []
    for name in sorted(os.listdir(src)):
        if not name.endswith(".pgn.zst"): continue
        raw = zstandard.ZstdDecompressor().stream_reader(open(os.path.join(src, name), "rb"))
        text = io.TextIOWrapper(raw, encoding="utf-8", errors="replace")
        while True:
            try: g = chess.pgn.read_game(text, Visitor=Opening)
            except Exception: continue
            if g is None: break
            h, steps = g
            y = year(h)
            if y and len(steps) >= 8: games.append((y, h.get("White", ""), h.get("Black", ""), tuple(steps)))
        print(name, len(games), flush=True)
    seen, uniq = set(), []
    for y, w, b, steps in games:      # the same game can be in two champions' files
        key = (y, w.split(",")[0].strip().lower(), b.split(",")[0].strip().lower(), steps[:16])
        if key in seen: continue
        seen.add(key); uniq.append((y, steps))
    os.makedirs(out, exist_ok=True)
    for era, (lo, hi) in ERAS.items():
        pick = [s for y, s in uniq if lo <= y <= hi]
        book = {}
        for steps in pick:
            for fen, uci in steps:
                e = book.setdefault(fen, {}); e[uci] = e.get(uci, 0) + 1
        need = max(2, round(len(pick) / 1500))
        trimmed = {}
        for fen, e in book.items():
            e = {u: n for u, n in e.items() if n >= need}
            if sum(e.values()) >= need and e: trimmed[fen] = e
        data = json.dumps({"era": era, "years": [lo, hi], "games": len(pick), "book": trimmed}, separators=(",", ":"))
        open(os.path.join(out, f"{era}.json"), "w").write(data)
        print(era, len(pick), "games", len(trimmed), "positions", len(data) // 1024, "KB")

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else "eras")
