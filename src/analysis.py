"""Engine analysis: find the moves where a player threw away winning chances."""

import io
import math
import os
import shutil
from collections import Counter

import chess
import chess.engine
import chess.pgn

MISTAKE_DROP = 10.0   # percentage points of winning chances lost
BLUNDER_DROP = 20.0
MATE_CP = 10_000


_ENGINE_CACHE = None


def find_engine() -> str:
    """Locate the Stockfish binary.

    Order: STOCKFISH_PATH, the system PATH, then any stockfish*.exe unzipped in
    the project folder or up to two folders above it.
    """
    global _ENGINE_CACHE
    if _ENGINE_CACHE and os.path.isfile(_ENGINE_CACHE):
        return _ENGINE_CACHE

    candidates = [os.environ.get("STOCKFISH_PATH"), shutil.which("stockfish"),
                  "/usr/games/stockfish"]
    project = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    roots = [project, os.path.dirname(project), os.path.dirname(os.path.dirname(project))]
    if os.name == "nt":
        for root in roots:
            for folder, dirs, files in os.walk(root):
                # Skip environments and hidden folders; stay shallow.
                depth = os.path.relpath(folder, root).count(os.sep)
                dirs[:] = [] if depth >= 3 else [d for d in dirs if not d.startswith((".", "__"))]
                candidates += [os.path.join(folder, f) for f in files
                               if f.lower().startswith("stockfish") and f.lower().endswith(".exe")]
    for path in candidates:
        if path and os.path.isfile(path):
            _ENGINE_CACHE = path
            return path
    raise FileNotFoundError(
        "Stockfish not found. Unzip it into this project folder, "
        "or set STOCKFISH_PATH to the engine file (see README)."
    )


def win_pct(cp: int) -> float:
    """Convert a centipawn score into winning chances (0-100), Lichess formula."""
    cp = max(-MATE_CP, min(MATE_CP, cp))
    return 50 + 50 * (2 / (1 + math.exp(-0.00368208 * cp)) - 1)


def read_games(pgn_text: str) -> list[chess.pgn.Game]:
    games, handle = [], io.StringIO(pgn_text)
    while (game := chess.pgn.read_game(handle)) is not None:
        if game.mainline_moves():
            games.append(game)
    return games


def player_names(games: list[chess.pgn.Game]) -> list[str]:
    """Names in the PGN, most frequent first. The uploader is usually the first."""
    counts = Counter()
    for game in games:
        counts[game.headers.get("White", "?")] += 1
        counts[game.headers.get("Black", "?")] += 1
    return [name for name, _ in counts.most_common()]


def is_finished(game: chess.pgn.Game) -> bool:
    """Fair play: only games with a final result are analysed."""
    return game.headers.get("Result", "*") in {"1-0", "0-1", "1/2-1/2"}


def _evaluate(board: chess.Board, engine, depth: int) -> dict:
    """Score a position from White's point of view."""
    if board.is_checkmate():
        cp = -MATE_CP if board.turn == chess.WHITE else MATE_CP
        return {"cp": cp, "mate": 0, "pv": []}
    if board.is_game_over():
        return {"cp": 0, "mate": None, "pv": []}
    info = engine.analyse(board, chess.engine.Limit(depth=depth))
    score = info["score"].white()
    return {"cp": score.score(mate_score=MATE_CP), "mate": score.mate(), "pv": info.get("pv", [])}


def _phase(board: chess.Board) -> str:
    pieces = sum(
        len(board.pieces(pt, colour))
        for pt in (chess.KNIGHT, chess.BISHOP, chess.ROOK, chess.QUEEN)
        for colour in (chess.WHITE, chess.BLACK)
    )
    if board.fullmove_number <= 10:
        return "Opening"
    return "Endgame" if pieces <= 6 else "Middlegame"


def _tag(board, before, after, colour) -> str:
    """Rough error type. Heuristic: see the README for its limits."""
    sign = 1 if colour == chess.WHITE else -1
    mate_before = before["mate"] is not None and before["mate"] * sign > 0
    mate_after_against = after["mate"] is not None and after["mate"] * sign < 0
    if mate_before and not (after["mate"] is not None and after["mate"] * sign > 0):
        return "Missed mate"
    if mate_after_against:
        return "Allowed mate"
    if after["pv"] and after["board"].is_capture(after["pv"][0]):
        return "Lost material"
    best = before["pv"][0] if before["pv"] else None
    if best and (board.is_capture(best) or board.gives_check(best)):
        return "Missed tactic"
    return "Positional / other"


def game_key(game) -> str:
    """Identifier used to recognise a game that was uploaded before."""
    h = game.headers
    return "|".join(h.get(k, "?") for k in ("White", "Black", "Date", "Site", "Round", "UTCTime"))


def _iso_date(raw: str) -> str:
    """PGN dates look like 2026.11.20; unknown parts are question marks."""
    return raw.replace(".", "-") if raw and "?" not in raw else ""


def analyse_game(game, player: str, engine, depth: int = 12):
    """Analyse one finished game. Returns (summary, mistakes), or None if
    `player` did not play in it."""
    headers = game.headers
    if headers.get("White") == player:
        colour = chess.WHITE
    elif headers.get("Black") == player:
        colour = chess.BLACK
    else:
        return None
    sign = 1 if colour == chess.WHITE else -1
    opponent = headers.get("Black" if colour == chess.WHITE else "White", "?")
    key = game_key(game)
    # Mistakes keep the shorter key used by the first version of the app, so
    # re-analysing an old game does not duplicate its mistakes.
    mistake_key = "|".join(headers.get(k, "?") for k in ("White", "Black", "Date", "Site", "Round"))
    date = _iso_date(headers.get("UTCDate") or headers.get("Date", ""))
    losses = []

    board = game.board()
    before = _evaluate(board, engine, depth)
    mistakes = []
    last_uci, last_san = "", ""      # the move that led to the current position
    for node in game.mainline():
        move = node.move
        mover = board.turn
        position = board.copy()
        prev_uci, prev_san = last_uci, last_san
        last_uci, last_san = move.uci(), position.san(move)
        board.push(move)
        after = _evaluate(board, engine, depth)
        after["board"] = board.copy()

        if mover == colour and before["pv"]:
            wp_before = win_pct(sign * before["cp"])
            wp_after = win_pct(sign * after["cp"])
            drop = wp_before - wp_after
            losses.append(max(0.0, drop))
            best = before["pv"][0]
            if drop >= MISTAKE_DROP and move != best:
                clock = node.clock()
                mistakes.append({
                    "game_key": mistake_key,
                    "opponent": opponent,
                    "date": headers.get("Date", ""),
                    "move_no": position.fullmove_number,
                    "colour": "White" if colour == chess.WHITE else "Black",
                    "fen": position.fen(),
                    "played": position.san(move),
                    "best": position.san(best),
                    "wp_before": round(wp_before, 1),
                    "drop": round(drop, 1),
                    "severity": "Blunder" if drop >= BLUNDER_DROP else "Mistake",
                    "phase": _phase(position),
                    "tag": _tag(position, before, after, colour),
                    "clock": None if clock is None else int(clock),
                    "last_move": prev_uci,
                    "last_san": prev_san,
                })
        before = after

    result = headers.get("Result")
    won = "1-0" if colour == chess.WHITE else "0-1"
    summary = {
        "game_key": key,
        "date": date,
        "opponent": opponent,
        "colour": "White" if colour == chess.WHITE else "Black",
        "result": "Draw" if result == "1/2-1/2" else "Win" if result == won else "Loss",
        "opening": headers.get("Opening") or headers.get("ECO", ""),
        "time_control": headers.get("TimeControl", ""),
        "moves": len(losses),
        # Average winning chances lost per move: lower is better.
        "avg_loss": round(sum(losses) / len(losses), 2) if losses else 0.0,
        "mistakes": sum(m["severity"] == "Mistake" for m in mistakes),
        "blunders": sum(m["severity"] == "Blunder" for m in mistakes),
        "pgn": str(game),
    }
    return summary, mistakes


def score_attempt(fen: str, san: str, best_san: str, engine, depth: int = 12) -> float:
    """Winning chances a training answer gives up, in percentage points.

    The answer is compared with the engine's move in the same run and at the
    same depth. Comparing with a number stored during the original analysis
    would let small differences between two engine runs count as a loss.
    """
    if san == best_san:
        return 0.0
    board = chess.Board(fen)
    sign = 1 if board.turn == chess.WHITE else -1

    def chances_after(move_san: str) -> float:
        after = board.copy()
        after.push_san(move_san)
        return win_pct(sign * _evaluate(after, engine, depth)["cp"])

    return max(0.0, chances_after(best_san) - chances_after(san))


def continuation(fen: str, first_san: str, engine, depth: int = 12, plies: int = 3) -> dict:
    """The engine's expected play after a given first move.

    Returns the line in standard notation and the opponent's immediate reply.
    """
    board = chess.Board(fen)
    first = board.parse_san(first_san)
    after = board.copy()
    after.push(first)
    follow = []
    if not after.is_game_over():
        info = engine.analyse(after, chess.engine.Limit(depth=depth))
        follow = list(info.get("pv", []))[:plies]
    return {
        "line": board.variation_san([first] + follow),
        "reply": follow[0].uci() if follow else None,
    }


def find_last_move(pgn_text: str, fen: str):
    """The move that produced `fen` in an archived game: (uci, san), or None."""
    game = chess.pgn.read_game(io.StringIO(pgn_text))
    if game is None:
        return None
    board = game.board()
    for move in game.mainline_moves():
        san = board.san(move)
        board.push(move)
        if board.fen() == fen:
            return move.uci(), san
    return None
