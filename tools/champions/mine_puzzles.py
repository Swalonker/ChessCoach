"""Find "find the champion's move" puzzles in a world champion's games.

A puzzle is a moment where the opponent has just gone wrong and the champion
found the one move that wins: the champion's move is the engine's best, it wins
(+2 or more, or mate), and the second-best move is at least GAP worse. The
solution goes on while the champion's next moves stay the only winning ones.

Writes champions/<slug>-puzzles.json: a list of
  {fen, moves, rating, game, year}
where fen is the position before the opponent's last move, moves[0] that move,
then the solution in UCI (the opponent's replies are the engine's), as in the
Quest puzzle packs. `rating` is a rough difficulty estimate.

  python3 mine_puzzles.py SLUG [--games=N] [--skip=N] [--nodes=N] [--engine=PATH]
--skip=N goes on after the first N won games and adds to the file.
"""
import json, random, re, subprocess, sys
from pathlib import Path

import chess
import chess.engine
import chess.pgn
import io

ROOT = Path(__file__).resolve().parents[2]
GAP = 220            # centipawns between the winning move and the next best
WIN = 200            # the winning move's score, at least
BEFORE_MAX = 120     # before the opponent's move the game was still about level
# Events that are not classical chess, by name.
FAST = re.compile(r"titled|blitz|bullet|rapid|chess\.com|lichess|armageddon|speed|online|banter|\btue\b|\bcct\b|champions chess tour|freestyle|960|fischer random|blind|simul|exhibition|tiebreak|basque", re.I)

def names():
    src = (ROOT / "tools" / "champions" / "build_champions.mjs").read_text()
    out = {}
    for slug, pat in re.findall(r'"([a-z-]+)": /(.+)/i,', src):
        out[slug] = re.compile(pat, re.I)
    return out

def score(info, pov):
    s = info["score"].pov(pov)
    return s.score(mate_score=10000)

def read_games(slug):
    raw = subprocess.run(["zstd", "-dc", str(ROOT / "tools" / "champions" / "games" / f"{slug}.pgn.zst")], capture_output=True, check=True).stdout.decode("utf-8", "replace")
    stream = io.StringIO(raw)
    while True:
        g = chess.pgn.read_game(stream)
        if g is None:
            return
        yield g

def label(g, champ_white):
    def short(n):
        n = n.split(",")[0].strip()
        return n
    w, b = short(g.headers.get("White", "?")), short(g.headers.get("Black", "?"))
    site = g.headers.get("Event", "") or g.headers.get("Site", "")
    site = re.sub(r"\s+", " ", site).strip()
    year = (g.headers.get("Date", "") or "")[:4]
    return f"{w} vs {b}" + (f", {site}" if site and site != "?" else "") + (f" {year}" if year.isdigit() and year not in site else ""), int(year) if year.isdigit() else None

def solve_on(engine, board, champ, nodes, limit=3):
    """The champion's only-move line from here: [uci...] alternating champion, reply."""
    line = []
    for k in range(limit):
        infos = engine.analyse(board, chess.engine.Limit(nodes=nodes), multipv=2)
        if not infos or "pv" not in infos[0]:
            break
        best = score(infos[0], champ)
        second = score(infos[1], champ) if len(infos) > 1 else -10000
        if best < WIN or best - second < GAP:
            break
        mv = infos[0]["pv"][0]
        line.append(mv.uci())
        board.push(mv)
        if board.is_game_over():
            return line, True
        reply = engine.analyse(board, chess.engine.Limit(nodes=nodes))
        if "pv" not in reply:
            break
        r = reply["pv"][0]
        line.append(r.uci())
        board.push(r)
    # end on the champion's move
    if len(line) % 2 == 0 and line:
        line = line[:-1]
    return line, False

def difficulty(board, line, mate):
    b = board.copy()
    first = chess.Move.from_uci(line[0])
    quiet = not b.is_capture(first) and not b.gives_check(first)
    own = (len(line) + 1) // 2
    r = 1100 + 250 * (own - 1) + (350 if quiet else 0) + (150 if mate and own >= 2 else 0)
    piece = b.piece_at(first.from_square)
    captured = b.piece_at(first.to_square)
    if captured and piece and piece.piece_type > captured.piece_type:
        r += 200        # gives material back to win more: a sacrifice
    return r

def main():
    slug = sys.argv[1]
    opts = dict(a[2:].split("=", 1) for a in sys.argv[2:] if a.startswith("--"))
    max_games, nodes = int(opts.get("games", 400)), int(opts.get("nodes", 150000))
    pat = names()[slug]
    engine = chess.engine.SimpleEngine.popen_uci(opts.get("engine", "/usr/games/stockfish"))
    engine.configure({"Threads": 1, "Hash": 64})
    games = []
    for g in read_games(slug):
        w, b = pat.search(g.headers.get("White", "")), pat.search(g.headers.get("Black", ""))
        if bool(w) == bool(b):
            continue
        res = g.headers.get("Result", "")
        if (w and res != "1-0") or (b and res != "0-1"):
            continue
        games.append((g, chess.WHITE if w else chess.BLACK))
    random.seed(7)
    random.shuffle(games)
    # Classical games first: their moments make better stories than online blitz.
    games.sort(key=lambda x: bool(FAST.search(x[0].headers.get("Event", "") + " " + x[0].headers.get("TimeControl", ""))))
    skip = int(opts.get("skip", 0))
    target = ROOT / "champions" / f"{slug}-puzzles.json"
    out = json.loads(target.read_text()) if skip and target.exists() else []
    seen = {chess.Board(p["fen"]).board_fen() for p in out}
    for gi, (g, champ) in enumerate(games[skip:skip + max_games]):
        board = g.board()
        moves = list(g.mainline_moves())
        prev = None          # eval (champion's side) before the opponent's last move
        for i, mv in enumerate(moves):
            if board.turn == champ and i >= 12 and prev is not None and prev <= BEFORE_MAX:
                infos = engine.analyse(board, chess.engine.Limit(nodes=nodes), multipv=2)
                if infos and "pv" in infos[0]:
                    best, second = score(infos[0], champ), (score(infos[1], champ) if len(infos) > 1 else -10000)
                    if infos[0]["pv"][0] == mv and best >= WIN and best - second >= GAP:
                        start = board.copy()
                        line, mate = solve_on(engine, board.copy(), champ, nodes)
                        if line and line[0] == mv.uci():
                            before = start.copy(); last = before.pop()
                            key = before.board_fen()
                            if key not in seen:
                                seen.add(key)
                                game, year = label(g, champ == chess.WHITE)
                                out.append({"fen": before.fen(), "moves": [last.uci()] + line, "fast": bool(FAST.search(game)),
                                            "rating": difficulty(start, line, mate), "game": game, "year": year,
                                            "move": start.fullmove_number})
                                break      # one puzzle per game
            if board.turn != champ:
                info = engine.analyse(board, chess.engine.Limit(nodes=nodes // 3))
                prev = score(info, champ)
            board.push(mv)
        if gi % 20 == 0:
            print(f"{slug}: {gi} games, {len(out)} puzzles", flush=True)
    engine.quit()
    (ROOT / "champions").mkdir(exist_ok=True)
    target.write_text(json.dumps(out, separators=(",", ":")))
    print(f"{slug}: {len(out)} puzzles in all, after {min(len(games), skip + max_games)} of {len(games)} won games")

if __name__ == "__main__":
    main()
