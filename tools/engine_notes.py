#!/usr/bin/env python3
"""Stockfish's better moves in a book: find the moves of a book's examples that Stockfish
thinks throw a lot away, check them deeply, and write one short sentence into the move's own
{comment}, which the reader shows under the board (the voice does not read it).

  python3 tools/engine_notes.py screen tools/courses/22-book-nimzowitsch.txt out.json
        [--nodes=300000] [--depth=22] [--procs=4] [--syzygy=DIR] [--cache=FILE] [--engine=/usr/games/stockfish]
  python3 tools/engine_notes.py apply tools/courses/22-book-nimzowitsch.txt notes.json

screen: every position of every example (not the "test: yes" lines, which only hold puzzles) is
searched briefly; a move that looks at least 1.2 pawns worse than Stockfish's choice is searched
again at --depth, the book's move and the best move each on their own. It writes out.json (all
the checked moves, with a sentence) and out.md (the same, to read). With --cache a run that was
stopped goes on where it was.
apply: notes.json is a list of {"line": <row of the move in the txt, 1-based>, "ply": <half-move
of that example, from 0>, "san": <the move>, "text": <the sentence>}; each sentence goes into the
move's comment (a new {...} after the move if it has none). Running it twice adds nothing twice.

A note is kept only where (agreed between the book threads, 2026-12-24):
- at depth 20 or more, the book's move is at least 1.5 pawns worse than the best move, or it
  changes the result (with --syzygy, up to five pieces: the endgame tables decide, exactly);
- the game was not decided either way (the mover is not still clearly winning after it, and was
  not already clearly lost before it);
- the move carries no mark (?, ?!, ??) and the text does not already call it a mistake or show
  it as a wrong try on purpose: "flags" says where the comments may do so; read those by hand.
"""
import json
import multiprocessing as mp
import os
import re
import sys

import chess
import chess.engine
import chess.syzygy

TOK = re.compile(r"\{[^}]*\}|\([^)]*\)|<[^>]*>|[^\s{}()<>]+")
HEAD = re.compile(r"^(id|title|side|level|blurb|cover|group|kind|style|against|feel|teacher|play|unit|audio|shelf|order):\s*(.*)$")
NAMES = {chess.PAWN: "pawn", chess.KNIGHT: "knight", chess.BISHOP: "bishop", chess.ROOK: "rook", chess.QUEEN: "queen", chess.KING: "king"}
SAYS = re.compile(r"\b(mistake\w*|blunder\w*|errors?|errs?|wrong|weak\w*|bad|worse|loses|losing|lost|better|stronger|best|stockfish|engine|doubtful|dubious|should|instead|inaccura\w*|careless\w*|oversight|overlook\w*|miss\w*|fail\w*|throws?|gives? away|trap\w*|bait|refut\w*|faulty|unsound|premature|hast\w*|risk\w*|gambl\w*|sacrific\w*)\b", re.I)
MATE = 10000


def blocks(path):
    """The example lines of a course file, read the way tools/build_courses.mjs reads them."""
    rows = open(path, encoding="utf-8").read().split("\n")
    course, out, state = {}, [], {"chapter": None, "section": None}
    cur = {"title": None, "fen": None, "side": None, "test": False, "rows": [], "puzzles": [], "text": []}

    def flush():
        nonlocal cur
        if cur["rows"]:
            out.append(dict(cur, chapter=state["chapter"], section=state["section"]))
        cur = {"title": None, "fen": None, "side": None, "test": False, "rows": [], "puzzles": [], "text": []}

    for n, raw in enumerate(rows):
        line = raw.strip()
        if not line:
            flush()
            continue
        if line.startswith("//"):
            continue
        m = HEAD.match(line)
        if m and state["chapter"] is None:
            course[m[1]] = m[2]
            continue
        if line.startswith("## "):
            flush()
            cur["title"] = line[3:].strip()
            state["section"] = cur["title"]
            continue
        if line.startswith("part:"):
            flush()
            continue
        if line.startswith("# "):
            flush()
            state["chapter"] = line[2:].strip()
            state["section"] = None
            continue
        if line.startswith(">") and state["chapter"] and not cur["rows"] and not cur["title"]:
            continue
        if re.match(r"^\|[_?]? ", line) and state["chapter"]:
            cur["text"].append(line[1:])
            continue
        if re.match(r"^!([!?])? ", line) and cur["rows"]:
            cur["puzzles"].append(line[1:])
            continue
        if re.match(r"^test:\s*yes$", line):
            cur["test"] = True
            continue
        if (line.startswith("- ") or line.startswith("=")) and cur["rows"]:
            continue
        m = re.match(r"^fen:\s*(.*)$", line)
        if m:
            cur["fen"] = m[1]
            continue
        m = re.match(r"^as:\s*([wb])$", line)
        if m:
            cur["side"] = m[1]
            continue
        if re.match(r"^(rating:\s*\d+|source:|dia:)", line):
            continue
        cur["rows"].append((n, raw))
    flush()
    return course, out


def where(block, at):
    """Row (0-based) and column in that row of an offset in the block's joined text."""
    pos = 0
    for n, raw in block["rows"]:
        body = raw.strip()
        if at <= pos + len(body):
            return n, len(raw) - len(raw.lstrip()) + at - pos
        pos += len(body) + 1
    raise ValueError("offset outside the block")


def moves_of(block):
    text = " ".join(raw.strip() for _, raw in block["rows"])
    board = chess.Board(block["fen"]) if block["fen"] else chess.Board()
    moves = []
    for m in TOK.finditer(text):
        tok = m.group()
        if tok.startswith("{?"):
            continue
        if tok.startswith("{"):
            moves[-1]["note"] = re.sub(r"\s+", " ", tok[1:-1].strip())
            moves[-1]["close"] = m.end() - 1          # where the "}" of the comment is
            continue
        if tok[0] in "(<" or re.match(r"^\d+\.+$", tok) or re.match(r"^\d+\.\.\.", tok):
            continue
        body = re.sub(r"^\d+\.+", "", tok)
        mark = re.search(r"[?!]+$", body)
        mark = mark.group() if mark else ""
        mv = board.parse_san(body[: len(body) - len(mark)])
        moves.append({"san": board.san(mv), "uci": mv.uci(), "fen": board.fen(), "mark": mark, "end": m.end(), "note": "", "close": None})
        board.push(mv)
    return moves, board.fen()


# ---- the engine, one per worker process ----
ENGINE = None
TB = None


def start(path, syzygy):
    global ENGINE, TB
    ENGINE = chess.engine.SimpleEngine.popen_uci(path)
    opts = {"Hash": 256, "Threads": 1}
    if syzygy:
        opts["SyzygyPath"] = syzygy
        TB = chess.syzygy.open_tablebase(syzygy)
    ENGINE.configure(opts)


def cp(score):
    """Centipawns for the side to move; a mate is 10000 less the moves to it."""
    return score.relative.score(mate_score=MATE)


def wdl(board):
    """2 win, 0 draw, -2 loss for the side to move (a win or loss spoilt by the 50-move rule is a
    draw), or None when the tables do not hold the position."""
    if TB is None or chess.popcount(board.occupied) > 5 or board.castling_rights:
        return None
    try:
        v = TB.probe_wdl(board)
    except (KeyError, chess.syzygy.MissingTableError):
        return None
    return 2 if v == 2 else -2 if v == -2 else 0


def quick(job):
    fen, nodes = job
    b = chess.Board(fen)
    if b.is_checkmate():
        return fen, {"cp": -MATE, "best": None, "wdl": -2}
    if b.is_stalemate() or b.is_insufficient_material():
        return fen, {"cp": 0, "best": None, "wdl": 0}
    info = ENGINE.analyse(b, chess.engine.Limit(nodes=nodes))
    pv = info.get("pv") or [None]
    return fen, {"cp": cp(info["score"]), "best": pv[0].uci() if pv[0] else None, "wdl": wdl(b)}


def deep(job):
    key, fen, uci, depth = job
    b = chess.Board(fen)
    book = chess.Move.from_uci(uci)
    limit = chess.engine.Limit(depth=depth)
    before = wdl(b)
    root = None
    if before is not None:                         # the tables know: look only among the moves that keep the result
        keep = []
        for mv in b.legal_moves:
            b.push(mv)
            w = wdl(b)
            b.pop()
            if w is not None and -w == before:
                keep.append(mv)
        root = keep or None
    best = ENGINE.analyse(b, limit, root_moves=root, game=key)
    mine = ENGINE.analyse(b, limit, root_moves=[book], game=key + "b")
    b.push(book)
    after = wdl(b)
    b.pop()
    return key, {
        "best_cp": cp(best["score"]), "book_cp": cp(mine["score"]),
        "best_pv": [m.uci() for m in best.get("pv", [])[:8]], "book_pv": [m.uci() for m in mine.get("pv", [])[:8]],
        "depth": min(best.get("depth", 0), mine.get("depth", 0)),
        "wdl_before": before, "wdl_after": -after if after is not None else None,
    }


# ---- words ----
def say(board, move):
    """A move in words, the way the books write it: "the knight to f3", "taking the pawn on e5
    with the knight", "castling short"."""
    check = board.gives_check(move)
    tail = " with check" if check else ""
    if board.is_castling(move):
        return ("castling short" if chess.square_file(move.to_square) == 6 else "castling long") + tail
    piece = board.piece_at(move.from_square)
    to = chess.square_name(move.to_square)
    name = NAMES[piece.piece_type]
    who = f"the {name}"
    if piece.piece_type == chess.PAWN:
        if board.is_capture(move):
            who = f"the {chess.FILE_NAMES[chess.square_file(move.from_square)]}-pawn"
    elif any(m.to_square == move.to_square and m.from_square != move.from_square and board.piece_type_at(m.from_square) == piece.piece_type for m in board.legal_moves):
        who = f"the {name} on {chess.square_name(move.from_square)}"
    if move.promotion:
        made = NAMES[move.promotion]
        if board.is_capture(move):
            return f"taking on {to} and making a {made}{', giving check' if check else ''}"
        return f"making a {made} on {to}{tail}"
    if board.is_capture(move):
        taken = chess.PAWN if board.is_en_passant(move) else board.piece_type_at(move.to_square)
        return f"taking the {NAMES[taken]} on {to} with {who}{', giving check' if check else ''}"
    return f"{who} to {to}{tail}"


def side(color):
    return "White" if color == chess.WHITE else "Black"


def outcome(v, mover):
    """What the best move gives, from the mover's side."""
    if v >= MATE - 400:
        n = MATE - v
        return f"which mates in {n}" if 0 < n <= 12 else "which wins by force"
    if v >= 400:
        return "which wins"
    if v >= 200:
        return f"which leaves {mover} clearly better"
    if v >= 80:
        return f"which keeps {mover} better"
    if v > -80:
        return "which keeps the balance"
    return "which puts up far more resistance"


def after_text(v, mover, other):
    """What the book's move gives, from the mover's side."""
    if v <= -(MATE - 400):
        n = MATE + v
        return f"this move allows mate in {n}" if 0 < n <= 12 else f"after this move {other} wins by force"
    if v <= -400:
        return f"after this move {other} is winning"
    if v <= -200:
        return f"after this move {other} is clearly better"
    if v < 80:
        return "after this move the game is about level" if v > -80 else f"after this move {other} is better"
    return f"after this move {mover} keeps only part of the advantage"


def sentence(fen, uci_best, best_cp, book_cp, tb):
    b = chess.Board(fen)
    mover, other = side(b.turn), side(not b.turn)
    best = chess.Move.from_uci(uci_best)
    words = say(b, best)
    words += "" if "," in words else " instead"
    if tb:
        res = {2: "which wins", 0: "which draws"}[tb[0]]
        got = {0: "this move only draws", -2: "this move loses"}[tb[1]]
        return f"Stockfish prefers {words}, {res}; {got}."
    tail = after_text(book_cp, mover, other)
    return f"Stockfish prefers {words}, {outcome(best_cp, mover)}" + (f"; {tail}." if tail else ".")


def numbered(fen, san):
    b = chess.Board(fen)
    return f"{b.fullmove_number}{'.' if b.turn == chess.WHITE else '...'}{san}"


def sans(fen, ucis):
    b, out = chess.Board(fen), []
    for u in ucis:
        mv = chess.Move.from_uci(u)
        if mv not in b.legal_moves:
            break
        out.append(b.san(mv))
        b.push(mv)
    return out


def spans(block):
    out = []
    for p in block["puzzles"]:
        head = re.sub(r"^[!?]", "", p).split("|")[0].split()
        if len(head) >= 2 and head[0].isdigit() and head[1].isdigit():
            out.append((int(head[0]), int(head[0]) + int(head[1])))
    return out


class Cache:
    """What the engine already said, kept in a file: a run that was stopped goes on where it was."""

    def __init__(self, path):
        self.path, self.n = path, 0
        self.data = {"quick": {}, "deep": {}}
        if path and os.path.exists(path):
            self.data = json.load(open(path))

    def put(self, kind, key, value):
        self.data[kind][key] = value
        self.n += 1
        if self.n % 200 == 0:
            self.save()

    def save(self):
        if self.path:
            json.dump(self.data, open(self.path + ".tmp", "w"))
            os.replace(self.path + ".tmp", self.path)


def screen(path, out, nodes=300000, depth=22, procs=4, syzygy=None, engine="/usr/games/stockfish", cache=None):
    course, all_blocks = blocks(path)
    kept = Cache(cache)
    lines = []
    for bl in all_blocks:
        if bl["test"]:
            continue
        mv, last = moves_of(bl)
        if mv:
            lines.append((bl, mv, last))
    fens = sorted({m["fen"] for _, mv, _ in lines for m in mv} | {last for _, _, last in lines})
    print(f"{course.get('id')}: {len(lines)} examples, {sum(len(mv) for _, mv, _ in lines)} moves, {len(fens)} positions", flush=True)
    seen = {f: kept.data["quick"][f"{nodes}|{f}"] for f in fens if f"{nodes}|{f}" in kept.data["quick"]}
    with mp.Pool(procs, initializer=start, initargs=(engine, syzygy)) as pool:
        left = [f for f in fens if f not in seen]
        for i, (fen, res) in enumerate(pool.imap_unordered(quick, [(f, nodes) for f in left], chunksize=4)):
            seen[fen] = res
            kept.put("quick", f"{nodes}|{fen}", res)
            if i % 500 == 0:
                print(f"  quick {i}/{len(left)}", flush=True)
        kept.save()
        todo = []
        for li, (bl, mv, last) in enumerate(lines):
            for i, m in enumerate(mv):
                nxt = mv[i + 1]["fen"] if i + 1 < len(mv) else last
                a, z = seen[m["fen"]], seen[nxt]
                if a["best"] == m["uci"]:
                    continue
                if a["wdl"] is not None and z["wdl"] is not None:
                    if -z["wdl"] >= a["wdl"]:
                        continue
                else:
                    best, got = a["cp"], -z["cp"]
                    if best - got < 120 or got >= 300 or best <= -300:
                        continue
                todo.append((f"{li}:{i}", m["fen"], m["uci"], depth))
        print(f"  {len(todo)} moves to check at depth {depth}", flush=True)
        name = lambda job: f"{job[3]}|{job[1]}|{job[2]}"
        found = {job[0]: kept.data["deep"][name(job)] for job in todo if name(job) in kept.data["deep"]}
        left = {job[0]: job for job in todo if job[0] not in found}
        for i, (key, res) in enumerate(pool.imap_unordered(deep, list(left.values()))):
            found[key] = res
            kept.put("deep", name(left[key]), res)
            kept.save()
            if i % 50 == 0:
                print(f"  deep {i}/{len(left)}", flush=True)
    report = []
    for key in sorted(found, key=lambda k: tuple(map(int, k.split(":")))):
        li, i = map(int, key.split(":"))
        bl, mv, last = lines[li]
        m, r = mv[i], found[key]
        tb = None
        if r["wdl_before"] is not None and r["wdl_after"] is not None:
            if r["wdl_after"] >= r["wdl_before"]:
                continue
            tb = (r["wdl_before"], r["wdl_after"])
        else:
            loss = r["best_cp"] - r["book_cp"]
            if loss < 150 or r["book_cp"] >= 300 or r["best_cp"] <= -300 or not r["best_pv"] or r["best_pv"][0] == m["uci"]:
                continue
        row, _ = where(bl, m["end"])
        nxt = mv[i + 1]["note"] if i + 1 < len(mv) else ""
        flags = []
        if m["mark"]:
            flags.append(f"marked {m['mark']}")
        if SAYS.search(m["note"]):
            flags.append("its comment: " + SAYS.search(m["note"]).group())
        if SAYS.search(nxt):
            flags.append("next comment: " + SAYS.search(nxt).group())
        if any(a <= i < z for a, z in spans(bl)):
            flags.append("inside a puzzle")
        if any(m["san"].rstrip("+#") in t and SAYS.search(t) for t in bl["text"]):
            flags.append("the text around names this move")
        report.append({
            "book": course.get("id"), "chapter": bl["chapter"], "section": bl["section"], "line": row + 1, "ply": i,
            "move": numbered(m["fen"], m["san"]), "san": m["san"], "mover": side(chess.Board(m["fen"]).turn),
            "best": sans(m["fen"], r["best_pv"][:1])[0], "best_cp": r["best_cp"], "book_cp": r["book_cp"], "depth": r["depth"],
            "tables": tb, "best_line": " ".join(sans(m["fen"], r["best_pv"])),
            "book_line": " ".join(sans(m["fen"], r["book_pv"])), "note": m["note"], "next_note": nxt, "flags": flags,
            "text": sentence(m["fen"], r["best_pv"][0], r["best_cp"], r["book_cp"], tb), "fen": m["fen"],
        })
    json.dump(report, open(out, "w"), indent=1, ensure_ascii=False)
    with open(re.sub(r"\.json$", "", out) + ".md", "w") as md:
        md.write(f"# {course.get('title')}: {len(report)} moves Stockfish disagrees with (depth {depth})\n\n")
        for k, c in enumerate(report):
            md.write(f"{k}. **{c['move']}** (line {c['line']}, {c['section'] or c['chapter']}): best {c['best']} {c['best_cp']:+} v book {c['book_cp']:+}"
                     f"{' TABLES ' + str(c['tables']) if c['tables'] else ''}. Best: {c['best_line']} | Book: {c['book_line']}\n"
                     f"   - comment: {c['note'] or '(none)'}\n   - next: {c['next_note'] or '(none)'}\n"
                     f"   - flags: {', '.join(c['flags']) or 'none'}\n   - note: {c['text']}\n")
    print(f"{course.get('id')}: {len(report)} moves confirmed", flush=True)


def apply(path, notes_path):
    rows = open(path, encoding="utf-8").read().split("\n")
    notes = json.load(open(notes_path))
    _, all_blocks = blocks(path)
    edits = []                                        # (row, column, text to insert)
    for nt in notes:
        hit = None
        for bl in all_blocks:
            if not bl["rows"] or not (bl["rows"][0][0] < nt["line"] <= bl["rows"][-1][0] + 1):
                continue
            mv, _ = moves_of(bl)
            if nt["ply"] < len(mv) and mv[nt["ply"]]["san"] == nt["san"]:
                hit = (bl, mv[nt["ply"]])
        if not hit:
            sys.exit(f"no move {nt['san']} at ply {nt['ply']} near line {nt['line']}")
        bl, m = hit
        if nt["text"] in m["note"]:
            continue
        if m["close"] is not None:
            r, c = where(bl, m["close"])
            edits.append((r, c, " " + nt["text"]))
        else:
            r, c = where(bl, m["end"])
            edits.append((r, c, " {" + nt["text"] + "}"))
    for r, c, t in sorted(edits, reverse=True):
        rows[r] = rows[r][:c] + t + rows[r][c:]
    open(path, "w", encoding="utf-8").write("\n".join(rows))
    print(f"{len(edits)} notes written to {path}")


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    opts = dict(a[2:].split("=", 1) for a in sys.argv[1:] if a.startswith("--"))
    if args[0] == "screen":
        screen(args[1], args[2], nodes=int(opts.get("nodes", 300000)), depth=int(opts.get("depth", 22)),
               procs=int(opts.get("procs", 4)), syzygy=opts.get("syzygy"), engine=opts.get("engine", "/usr/games/stockfish"), cache=opts.get("cache"))
    elif args[0] == "apply":
        apply(args[1], args[2])
    else:
        sys.exit(__doc__)
