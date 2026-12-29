#!/usr/bin/env python3
"""The two hard sets of "Who is winning?" (winning/positions.json): "fine" and "theory".

    python3 tools/build_winning_hard.py "<games/*.parquet>" [<cache.json>]

Same needs and games as tools/build_winning.py, which made the first three sets and is left alone: this
one reads winning/positions.json and writes it again with its two sets replaced.

"fine": positions from games where counting does not answer the question. The same pieces, a single pawn more,
or an unequal trade (a rook for a knight and a pawn ...), and a verdict that is clear to the engine (two pawns
or more for five moves, or level) for a reason of technique that the board shows: a rule below. The words name
up to two of them, and what the other side has.

"theory": endings with at most six men that every strong player knows by heart (pawn against king, rook and pawn
against rook, queen against a pawn on the seventh, the wrong bishop, bishops of opposite colours, rook against a
minor piece, rook against pawn) and pawn endings. Verdict: a search of 36 moves or three seconds; a rule below says why.
"""
import json, os, random, re, sys
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
import chess, chess.engine, duckdb
sys.path.insert(0, os.path.dirname(__file__))
from build_winning import ENGINE, WORTH, NAME, NUMBER, W, B, sq, points, extra, words, reach, king, passers, opposite_bishops, reasons as first_reasons
import subprocess

EACH = 80
HERE = os.path.dirname(os.path.abspath(__file__))
rel = lambda s, c: chess.square_rank(s) if c == W else 7 - chess.square_rank(s)       # the rank as `c` sees it, 0 = home
fl = chess.square_file
FILE = "abcdefgh"

# ------------------------------------------------------------ one look, term by term
def looks(fens):
    """{ look, t: {term: pawns for White} } of each position in one glance."""
    feed = "".join(f"position fen {f}\neval\n" for f in fens) + "quit\n"
    out = subprocess.run([ENGINE], input=feed, capture_output=True, text=True).stdout.split("Contributing terms")[1:]
    for fen, text in zip(fens, out, strict=True):
        b = chess.Board(fen); t = {}
        ph = min(1, sum(len(b.pieces(k, c)) * v for k, v in ((chess.KNIGHT, 1), (chess.BISHOP, 1), (chess.ROOK, 2), (chess.QUEEN, 4)) for c in (W, B)) / 24)
        for name, mg, eg in re.findall(r"^\|\s*([A-Za-z ]+?)\s*\|.*\|\s*(-?[\d.]+)\s+(-?[\d.]+) \|$", text, re.M):
            t[name] = round(float(mg) * ph + float(eg) * (1 - ph), 2)
        look = re.search(r"Final evaluation\s+([+-][\d.]+)", text)
        yield {"look": float(look[1]) if look else None, "t": t}

def four(t):
    g = lambda *names: round(sum(t.get(n, 0) for n in names), 2)
    return [g("Material", "Imbalance"), g("King safety"), g("Mobility", "Knights", "Bishops", "Rooks", "Queens", "Threats", "Space"), g("Pawns", "Passed")]

def search(job):
    fen, depth = job
    e = chess.engine.SimpleEngine.popen_uci(ENGINE); e.configure({"Hash": 128})
    i = e.analyse(chess.Board(fen), chess.engine.Limit(depth=depth, time=3 if depth > 30 else None)); e.quit()
    return {"cp": i["score"].white().score(mate_score=10000), "pv": [m.uci() for m in i["pv"]][:12]}

# ------------------------------------------------------------ rules of technique
def weak(b, c):
    """The isolated and the doubled pawns of `c`."""
    files = Counter(fl(p) for p in b.pieces(chess.PAWN, c))
    return sorted(p for p in b.pieces(chess.PAWN, c) if files[fl(p)] > 1 or not (files[fl(p) - 1] or files[fl(p) + 1]))

def outposts(b, c):
    """Knights of `c` in the other half, held by a pawn, that no pawn can ever attack."""
    out = []
    for n in b.pieces(chess.KNIGHT, c):
        if not 3 <= rel(n, c) <= 5: continue
        if not any(b.piece_type_at(a) == chess.PAWN for a in b.attackers(c, n)): continue
        if any(abs(fl(p) - fl(n)) == 1 and rel(p, c) > rel(n, c) for p in b.pieces(chess.PAWN, not c)): continue
        out.append(n)
    return out

def bad_bishop(b, c):
    """The only bishop of `c` when most of its own pawns stand on its colour: (bishop, those pawns)."""
    bs = list(b.pieces(chess.BISHOP, c)); ps = list(b.pieces(chess.PAWN, c))
    if len(bs) != 1 or len(ps) < 5: return None
    light = lambda s: bool(chess.BB_LIGHT_SQUARES >> s & 1)
    same = [p for p in ps if light(p) == light(bs[0])]
    # Fixed pawns count: a pawn with something right in front of it.
    fixed = [p for p in same if b.piece_at(p + (8 if c == W else -8))]
    return (bs[0], same) if len(same) >= 5 and len(same) >= 0.7 * len(ps) and len(fixed) >= 2 else None

def seventh(b, c):
    """A rook of `c` on the seventh rank with the king shut in behind it: (rook, the pawns it attacks)."""
    if rel(b.king(not c), c) != 7: return None
    for r in b.pieces(chess.ROOK, c):
        if rel(r, c) != 6: continue
        hit = [s for s in b.attacks(r) if b.piece_type_at(s) == chess.PAWN and b.color_at(s) != c and rel(s, c) == 6]
        if hit and not b.attackers(not c, r): return r, hit
    return None

def endgame(b):
    return not b.queens and all(sum(len(b.pieces(t, c)) * v for t, v in ((chess.KNIGHT, 3), (chess.BISHOP, 3), (chess.ROOK, 5))) <= 5 for c in (W, B))

def reasons(b, c, t):
    """What speaks for `c`, the strongest first: [(weight, kind, sentence, marks)]. The first three kinds are build_winning's."""
    s = 1 if c == W else -1; g = lambda *names: s * sum(t.get(n, 0) for n in names)
    out = list(first_reasons(b, c, four(t)))
    q = 0.5 if b.queens else 0          # with queens on, the pawns and the bishops seldom decide: they must weigh more to be named first
    mine, theirs = weak(b, c), weak(b, not c)
    if len(theirs) >= 2 and len(theirs) - len(mine) >= 2 and g("Pawns") >= 0.25:
        text = f"{NUMBER[len(theirs)]} of {{their}} pawns are isolated or doubled, {'none' if not mine else NUMBER[len(mine)]} of {{mine}}"
        out.append((g("Pawns") + 0.3 - q, "pawn", text, {"rings": [sq(p) for p in theirs], "arrows": []}))
    posts = outposts(b, c)
    if posts and not outposts(b, not c) and g("Knights", "Mobility") >= 0.2:
        n = max(posts, key=lambda x: rel(x, c))
        out.append((0.55 + 0.1 * rel(n, c) + max(0, g("Knights")), "room", f"{{my}} knight on {sq(n)} is held by a pawn, and no pawn can ever drive it away", {"rings": [sq(n)], "arrows": []}))
    bad = bad_bishop(b, not c)
    if bad and not bad_bishop(b, c) and g("Bishops", "Mobility") >= 0.3 and (b.pieces(chess.KNIGHT, c) or b.pieces(chess.BISHOP, c)):
        out.append((0.5 + g("Bishops") - q, "room", f"{{their}} bishop on {sq(bad[0])} is shut in by its own pawns: {NUMBER[len(bad[1])]} of them stand on its colour", {"rings": [sq(bad[0])] + [sq(p) for p in bad[1]], "arrows": []}))
    sev = seventh(b, c)
    if sev and not seventh(b, not c) and g("Rooks", "Threats", "Mobility") >= 0.3:
        r, hit = sev
        out.append((0.7 + 0.15 * len(hit), "room", f"{{my}} rook on {sq(r)} is on the seventh rank: it attacks {'a pawn' if len(hit) == 1 else NUMBER[len(hit)] + ' pawns'} and keeps {{their}} king on the back rank", {"rings": [], "arrows": [sq(r) + sq(h) for h in hit]}))
    if endgame(b) and rel(b.king(c), c) >= 4 and rel(b.king(not c), not c) <= 1 and b.pieces(chess.PAWN, not c):
        k = b.king(c); near = min(chess.square_distance(k, p) for p in b.pieces(chess.PAWN, not c))
        if near <= 2:
            out.append((0.75, "king", f"{{my}} king on {sq(k)} has crossed the middle of the board and stands beside {{their}} pawns, while {{their}} king is back on {sq(b.king(not c))}", {"rings": [sq(k)], "arrows": []}))
    if len(b.pieces(chess.BISHOP, c)) == 2 and len(b.pieces(chess.BISHOP, not c)) < 2 and chess.popcount(b.pawns) <= 10 and g("Imbalance", "Bishops", "Mobility") >= 0.4:
        bs = list(b.pieces(chess.BISHOP, c))
        if bool(chess.BB_LIGHT_SQUARES >> bs[0] & 1) != bool(chess.BB_LIGHT_SQUARES >> bs[1] & 1):
            out.append((0.5 - q, "room", "{my} two bishops cover both colours on an open board, and {their} side has only " + ("one" if b.pieces(chess.BISHOP, not c) else "knights"), {"rings": [sq(x) for x in bs], "arrows": []}))
    ours = passers(b, c)
    if ours and not any(r[1] == "pawn" and "queen" in r[2] or "side by side" in r[2] for r in out):
        n, p = ours[0]
        if n <= 4 and any(b.piece_type_at(a) == chess.PAWN for a in b.attackers(c, p)) and g("Passed") >= 0.4 and not passers(b, not c):
            out.append((g("Passed"), "pawn", f"{{my}} pawn on {sq(p)} is passed and protected by a pawn", {"rings": [sq(p)], "arrows": []}))
    return sorted(out, key=lambda r: -r[0])

def sayer(me):
    low = lambda x: x[0].lower() + x[1:]
    def say(text, c, cap=True):
        x = text.format(my="your" if c == me else "their", their="their" if c == me else "your", theirs="theirs" if c == me else "yours", mine="yours" if c == me else "theirs")
        return x[0].upper() + x[1:] if cap else x
    return say, low

def rule(text):
    """Which rule a sentence comes from, so that every rule gets its share of a set."""
    return re.sub(r"^(\w+) of ", "", re.sub(r" (on [a-h][1-8]|have \d).*", "", text))[:22]

def merge(*marks):
    out = {"rings": [], "arrows": []}
    for m in marks[:1]:                                  # the board shows the first reason; the words name both
        for k, v in m.items(): out[k] = v
    return out

# ------------------------------------------------------------ fine judgement
def fine_candidates(parquet):
    rows = duckdb.sql(f"select Site, movetext from '{parquet}' where movetext like '%[%eval%' and WhiteElo > 1900 and BlackElo > 1900 order by Site").fetchall()
    rng = random.Random(17)
    for site, text in rows:
        found = re.findall(r"([KQRBNa-hO][^\s{]*)\s*\{[^}]*\[%eval (#?-?[\d.]+)\]", text)
        if len(found) < 34: continue
        b, plies = chess.Board(), []
        try:
            for san, ev in found:
                m = b.parse_san(re.sub(r"[?!]+$", "", san)); took = b.is_capture(m); b.push(m)
                plies.append((b.fen(), m.uci(), took, None if ev[0] == "#" else float(ev), b.is_check()))
        except ValueError: continue
        good = {}
        for i in range(24, len(plies) - 3):
            fen, last, took, ev, check = plies[i]
            around = [p[3] for p in plies[i - 2:i + 3]]
            if took or check or None in around: continue
            won = min(abs(x) for x in around) >= 1.8 and max(abs(x) for x in around) < 6 and len({x > 0 for x in around}) == 1
            even = max(abs(x) for x in around) <= 0.4
            if not won and not even: continue
            x = chess.Board(fen); d = points(x, W) - points(x, B); up, down = extra(x, W)
            if len(x.piece_map()) < 8: continue
            if not up and not down: kind = "same"
            elif abs(d) == 1 and set(up) | set(down) == {chess.PAWN}: kind = "pawn"
            elif up and down and abs(d) <= 2: kind = "trade"
            else: continue
            good.setdefault((kind, won), []).append((fen, last, ev))
        for (kind, won), list_ in good.items():
            fen, last, ev = rng.choice(list_)
            yield {"kind": kind, "won": won, "fen": fen, "last": last, "ev": ev, "id": site.rsplit("/", 1)[-1]}

def fine_told(b, me, kind, cp, t):
    """The answer and the words of a position seen by `me`, or None when the rules do not show why."""
    won = abs(cp) >= 200; win = W if cp > 0 else B; say, low = sayer(me)
    mine, theirs = reasons(b, me, t), reasons(b, not me, t)
    up, down = extra(b, me)
    have = "The same pieces on both sides" if kind == "same" else f"You're a pawn {'up' if up else 'down'}" if kind == "pawn" else f"You have {words(up)} for {words(down)}"
    if won:
        for_, against = (mine, theirs) if win == me else (theirs, mine)
        if not for_ or for_[0][0] < 0.45: return None
        if against and against[0][0] >= for_[0][0]: return None        # the stronger reason must be the winner's
        lead = None if kind != "pawn" else me if up else (not me)
        text = f"{have}, but {say(for_[0][2], win, False)}" if lead is not None and lead != win else f"{have}. {say(for_[0][2], win)}"
        text += "."
        if len(for_) > 1 and for_[1][0] >= 0.5: text += f" {say(for_[1][2], win)}."
        if kind == "trade" and (points(b, win) - points(b, not win)) >= 2: return None      # that is counting
        if against: text += f" {say(against[0][2], not win)}, but that counts for less."
        return {"text": text, "why": for_[0][1], "rule": rule(for_[0][2]), "marks": merge(for_[0][3]), "answer": 1 if win == me else -1}
    lead = None if kind != "pawn" else me if up else (not me)
    if kind == "pawn":
        comp = theirs if lead == me else mine
        if not comp or comp[0][0] < 0.45 or (mine if lead == me else theirs): return None
        text = f"{have}, but {say(comp[0][2], not lead, False)}. That is worth the pawn."
        return {"text": text, "why": comp[0][1], "rule": rule(comp[0][2]), "marks": merge(comp[0][3]), "answer": 0}
    if mine and theirs and abs(mine[0][0] - theirs[0][0]) <= 0.6:
        text = f"{have}. {say(mine[0][2], me)}. {say(theirs[0][2], not me)}. One is worth the other."
        return {"text": text, "why": "even", "rule": "both", "marks": merge(mine[0][3]), "answer": 0}
    if kind == "trade" and not mine and not theirs and max(abs(x) for x in four(t)[1:]) <= 0.5:
        return {"text": f"{have}. Here that is level, and neither side has anything else.", "why": "even", "rule": "level", "marks": {}, "answer": 0}
    return None

# ------------------------------------------------------------ endings that are known
def theory_candidates(parquet):
    """Quiet positions with at most six men, or pawns only, one of each kind per game."""
    rows = duckdb.sql(f"select Site, movetext from '{parquet}' where WhiteElo > 1900 and BlackElo > 1900 and movetext like '% 45. %' order by Site").fetchall()
    rng = random.Random(23)
    for site, text in rows:
        sans = re.findall(r"(?:\d+\.+\s*)?([KQRBNa-hO][^\s{]*)", re.sub(r"\{[^}]*\}", " ", text))
        b = chess.Board(); good = {}
        try:
            for i, san in enumerate(sans):
                m = b.parse_san(re.sub(r"[?!]+$", "", san)); took = b.is_capture(m); b.push(m)
                if i < 50: continue
                n = chess.popcount(b.occupied)
                if n > 10 or took or b.is_check() or b.is_game_over(): continue
                sig = signature(b)
                if sig: good.setdefault(sig, []).append((b.fen(), m.uci()))
        except ValueError: pass
        for sig, list_ in good.items():
            fen, last = rng.choice(list_)
            yield {"sig": sig, "fen": fen, "last": last, "id": site.rsplit("/", 1)[-1] + sig[:2]}

def men(b, c):
    return "".join(chess.piece_symbol(t).upper() * len(b.pieces(t, c)) for t in (chess.QUEEN, chess.ROOK, chess.BISHOP, chess.KNIGHT, chess.PAWN))

def signature(b):
    w, k = men(b, W), men(b, B); pair = (w, k) if (points(b, W), len(w)) >= (points(b, B), len(k)) else (k, w)
    known = {("P", ""): "KPK", ("RP", "R"): "KRPKR", ("Q", "P"): "KQKP", ("BP", ""): "KBPK", ("R", "B"): "KRKB", ("R", "N"): "KRKN", ("R", "P"): "KRKP",
             ("BPP", "B"): "OPP", ("BPPP", "BP"): "OPP", ("BPP", "BP"): "OPP", ("BPPP", "B"): "OPP", ("NN", ""): "KNNK"}
    if pair in known:
        if known[pair] == "OPP" and not opposite_bishops(b): return None
        return known[pair]
    if set(w + k) == {"P"} and 3 <= len(w + k) <= 8 and abs(len(w) - len(k)) <= 1 and w and k: return "PAWNS"
    return None

def late(b, c, p):
    """By how many steps the king of the other side comes too late for the pawn `p` of `c` (the rule of the square); 0 or less: it catches it."""
    steps = 7 - rel(p, c) - (1 if rel(p, c) == 1 else 0)
    goal = chess.square(fl(p), 7 if c == W else 0)
    return chess.square_distance(b.king(not c), goal) - (1 if b.turn != c else 0) - steps
catches = lambda b, c, p: late(b, c, p) <= 0
# A close call that the pawn decides alone: one or two steps too late, and the pawn's own king is not beside it.
close = lambda b, c, p: 1 <= late(b, c, p) <= 2 and chess.square_distance(b.king(c), p) >= 2

def theory_told(b, me, sig, cp):
    """The answer and the words, or None. `strong` is the side with more."""
    won = abs(cp) >= 600; drawn = abs(cp) <= (60 if sig in ("KRKB", "KRKN") else 15)
    if not won and not drawn: return None
    win = W if cp > 0 else B
    strong = W if len(men(b, W)) > len(men(b, B)) or (len(men(b, W)) == len(men(b, B)) and points(b, W) > points(b, B)) else B
    if won and win != strong and sig != "PAWNS": return None
    i = strong == me; you, they = ("your", "their") if i else ("their", "your"); You = you.capitalize(); They = they.capitalize()
    ks, kw = b.king(strong), b.king(not strong); marks = {"rings": [], "arrows": []}; text = None; why = "pawn"
    ps = list(b.pieces(chess.PAWN, strong))
    end = lambda p, c=strong: chess.square(fl(p), 7 if c == W else 0)
    if sig == "KPK":
        p = ps[0]; r = rel(p, strong); f = fl(p); edge = f in (0, 7)
        path_clear = not any(fl(s) == f and rel(s, strong) > r for s in (ks,))
        key = [chess.square(x, y if strong == W else 7 - y) for x in (f - 1, f, f + 1) if 0 <= x <= 7 for y in ([r + 2] if r <= 3 else [r + 1, r + 2]) if y <= 7]
        if won and path_clear and not catches(b, strong, p):
            if not close(b, strong, p): return None
            n = late(b, strong, p)
            text = f"{They} king is outside the square of {you} pawn on {sq(p)}: it comes {'one step' if n == 1 else 'two steps'} too late, and the pawn queens by itself."; marks["arrows"] = [sq(p) + sq(end(p))]
        elif won and not edge and ks in key:
            text = f"King and pawn against king. {You} king stands on {sq(ks)}, a key square in front of the pawn: from there it always clears the way to the queening square."; marks["rings"] = [sq(ks)]; why = "king"
        elif drawn and edge and abs(fl(kw) - f) <= 1 and rel(kw, strong) > r:
            text = f"A rook's pawn. {They} king is in front of it and cannot be driven out of the corner: a draw."; marks["rings"] = [sq(kw), sq(end(p))]; why = "even"
        elif drawn and not edge and fl(kw) == f and 1 <= rel(kw, strong) - r <= 2 and rel(ks, strong) <= r:
            text = f"King and pawn against king. {They} king blocks the pawn and {you} king is not in front of it: a draw."; marks["rings"] = [sq(kw)]; why = "even"
    elif sig == "KRPKR":
        p = ps[0]; r = rel(p, strong); f = fl(p); rook = list(b.pieces(chess.ROOK, strong))[0]
        if drawn and abs(fl(kw) - f) <= 1 and rel(kw, strong) > r:
            text = f"Rook and pawn against rook. {They} king stands in front of the pawn, and that holds the draw."; marks["rings"] = [sq(kw)]; why = "even"
        elif won and min(f, fl(kw)) < fl(rook) < max(f, fl(kw)) and r >= 3:
            n = abs(fl(kw) - f)
            text = f"Rook and pawn against rook. {You} rook on the {FILE[fl(rook)]}-file cuts {they} king off, {NUMBER[n]} files from the pawn: it cannot get in front."; marks["rings"] = [sq(kw)]; marks["arrows"] = [sq(rook) + sq(chess.square(fl(rook), chess.square_rank(kw)))]; why = "room"
        elif won and r == 6 and fl(ks) == f and rel(ks, strong) == 7 and 0 < f < 7 and abs(fl(kw) - f) >= 2:
            text = f"Rook and pawn against rook. {You} king is in front of its pawn on the seventh and {they} king is cut off: the rook builds a bridge for the king, and the pawn queens."; marks["rings"] = [sq(ks)]; marks["arrows"] = [sq(p) + sq(end(p))]
    elif sig == "KQKP":
        weak_ = not strong; p = list(b.pieces(chess.PAWN, weak_))[0]; f = fl(p)
        if rel(p, weak_) != 6 or chess.square_distance(kw, p) != 1: return None
        name = "rook's" if f in (0, 7) else "bishop's" if f in (2, 5) else "knight's" if f in (1, 6) else "centre"
        d = chess.square_distance(ks, end(p, weak_)); marks["rings"] = [sq(p)]
        if drawn and f in (0, 2, 5, 7) and d >= 4:
            text = f"A queen against a pawn on the seventh. A {name} pawn is the exception: {you} king is {NUMBER[d] if d < 9 else d} steps away, and stalemate saves the pawn. A draw."; why = "even"
        elif won and f in (1, 3, 4, 6):
            text = f"A queen against a pawn on the seventh. Against a {name} pawn the queen wins: she checks the king in front of its pawn, and each time {you} king comes a step closer."; marks["arrows"] = [sq(ks) + sq(p)]; why = "material"
        elif won and f in (0, 2, 5, 7) and d <= 3:
            text = f"A queen against a {name} pawn on the seventh is often a draw, but here {you} king is only {NUMBER[d]} {'step' if d == 1 else 'steps'} from the queening square: close enough to win."; marks["arrows"] = [sq(ks) + sq(end(p, weak_))]; why = "king"
    elif sig == "KBPK":
        p = ps[0]; f = fl(p); bishop = list(b.pieces(chess.BISHOP, strong))[0]; corner = end(p)
        light = lambda s: bool(chess.BB_LIGHT_SQUARES >> s & 1)
        if f not in (0, 7): return None
        if drawn and light(bishop) != light(corner) and chess.square_distance(kw, corner) <= 1:
            text = f"{'You have' if i else 'They have'} a bishop and a pawn more, but it is a rook's pawn and the bishop does not cover the corner {sq(corner)}. {They} king sits there and cannot be driven out: a draw."; marks["rings"] = [sq(corner), sq(bishop)]; why = "even"
        elif won and light(bishop) == light(corner):
            text = f"A rook's pawn, and {you} bishop covers the corner {sq(corner)}, so {they} king cannot stay there: the pawn queens."; marks["arrows"] = [sq(bishop) + sq(corner)] if corner in b.attacks(bishop) else []; marks["rings"] = [sq(corner)]; why = "material"
        elif won and light(bishop) != light(corner) and chess.square_distance(kw, corner) >= 4:
            text = f"The bishop does not cover the corner {sq(corner)}, which is often a draw. But {they} king is {NUMBER[chess.square_distance(kw, corner)]} steps from that corner and will not get there."; marks["rings"] = [sq(corner), sq(kw)]; why = "king"
    elif sig == "OPP":
        n = len(ps) - len(b.pieces(chess.PAWN, not strong))
        if drawn and n >= 1:
            text = f"{'You have' if i else 'They have'} {NUMBER[n]} {'pawn' if n == 1 else 'pawns'} more, but the bishops stand on different colours: the weaker side's bishop and king hold the squares the other bishop cannot reach. A draw."
            marks["rings"] = [sq(x) for c in (W, B) for x in b.pieces(chess.BISHOP, c)]; why = "bishops"
    elif sig in ("KRKB", "KRKN"):
        piece = "bishop" if sig == "KRKB" else "knight"
        if drawn: text = f"A rook against a {piece} with no pawns left. The rook is worth more, but alone it cannot force mate: a draw."; why = "even"
    elif sig == "KNNK":
        if drawn: text = f"{'You have' if i else 'They have'} two knights and nothing else is left: two knights cannot force mate. A draw."; why = "even"
    elif sig == "KRKP":
        weak_ = not strong; p = list(b.pieces(chess.PAWN, weak_))[0]; goal = end(p, weak_)
        ds, dw = chess.square_distance(ks, goal), chess.square_distance(kw, p)
        if rel(p, weak_) < 4 or dw > 1: return None
        if drawn and ds >= 3:
            text = f"A rook against a pawn that {they} king escorts. {You} king is {NUMBER[ds] if ds < 9 else ds} steps from the queening square, too far to help: the rook will have to give itself for the pawn. A draw."; marks["arrows"] = [sq(p) + sq(goal)]; why = "even"
        elif won and ds <= 2:
            text = f"A rook against a pawn. {You} king is close, {NUMBER[ds] if ds else 'no'} {'step' if ds == 1 else 'steps'} from the queening square: rook and king stop the pawn and win it."; marks["rings"] = [sq(ks)]; why = "king"
    elif sig == "PAWNS":
        return pawns_told(b, me, cp, won, drawn, win)
    if not text: return None
    return {"text": text, "why": why, "marks": marks, "answer": 0 if not won else 1 if win == me else -1}

def pawns_told(b, me, cp, won, drawn, win):
    """Pawn endings: the reason is the winner's passed pawn that the king cannot catch, the outside passed pawn, or the king that is in first."""
    say, low = sayer(me); d = len(b.pieces(chess.PAWN, me)) - len(b.pieces(chess.PAWN, not me))
    have = "A pawn ending with the same number of pawns" if not d else f"A pawn ending, and you're a pawn {'up' if d > 0 else 'down'}"
    if drawn:
        if not d: return None
        lead = me if d > 0 else (not me)
        if passers(b, lead): return None
        files = {fl(p) for p in chess.SquareSet(b.pawns)}
        if max(files) - min(files) > 3: return None
        return {"text": f"{have}. But all the pawns stand on one side and there is no passed pawn: not enough to win. A draw.", "why": "even", "marks": {"rings": [sq(b.king(not lead))], "arrows": []}, "answer": 0}
    c = win; ours, theirs = passers(b, c), passers(b, not c)
    if any(not catches(b, c, p) for n, p in ours) and not any(close(b, c, p) for n, p in ours): return None      # a pawn that simply runs: nothing to judge
    run = [p for n, p in ours if close(b, c, p) and not any(fl(s) == fl(p) and rel(s, c) > rel(p, c) for s in chess.SquareSet(b.occupied))]
    their_run = [p for n, p in theirs if not catches(b, not c, p)]
    goal = lambda p: chess.square(fl(p), 7 if c == W else 0)
    if run and not their_run:
        p = run[0]; n = late(b, c, p); text = f"{have}. {say('{their} king is outside the square of {my} pawn on ' + sq(p), c)}: it comes {'one step' if n == 1 else 'two steps'} too late."; marks = {"rings": [], "arrows": [sq(p) + sq(goal(p))]}; why = "pawn"
    elif ours and not theirs:
        n, p = ours[0]; others = [fl(x) for x in chess.SquareSet(b.pawns) if x != p]
        if others and min(abs(fl(p) - x) for x in others) >= 3:
            text = f"{have}. {say('{my} passed pawn on ' + sq(p), c)} is far from all the others: it draws {say('{their}', c, False)} king away, and {say('{my}', c, False)} king takes the pawns that are left behind."; marks = {"rings": [sq(p)], "arrows": []}; why = "pawn"
        elif any(b.piece_type_at(a) == chess.PAWN for a in b.attackers(c, p)):
            text = f"{have}. {say('{my} pawn on ' + sq(p), c)} is passed and protected by a pawn: {say('{their}', c, False)} king has to watch it for ever, and {say('{my}', c, False)} king is free."; marks = {"rings": [sq(p)], "arrows": []}; why = "pawn"
        else: return None
    elif rel(b.king(c), c) >= 4 and rel(b.king(not c), not c) <= 2 and not theirs:
        k = b.king(c); near = [p for p in b.pieces(chess.PAWN, not c) if chess.square_distance(k, p) <= 2]
        if not near: return None
        text = f"{have}. {say('{my} king on ' + sq(k), c)} is in among the pawns first and wins one: in a pawn ending the more active king decides."; marks = {"rings": [sq(k)], "arrows": [sq(k) + sq(near[0])]}; why = "king"
    else: return None
    return {"text": text, "why": why, "marks": marks, "answer": 1 if win == me else -1}

# ------------------------------------------------------------ the two sets
def take(got, each, rng):
    """`each` per answer, the kinds in turn, a game only once."""
    out, used = [], set()
    for answer in (1, 0, -1):
        kinds = {k: v for (a, k), v in got.items() if a == answer}; picked = []
        for v in kinds.values(): rng.shuffle(v)
        while len(picked) < each and any(kinds.values()):
            for list_ in kinds.values():
                while list_:
                    p = list_.pop()
                    if p["id"] in used: continue
                    used.add(p["id"]); picked.append(p); break
                if len(picked) >= each: break
        out += picked
    return out

def entry(c, cp, pv, me, t, signs):
    s = 1 if me == W else -1
    return {"id": c["id"], "fen": c["fen"], "me": "w" if me == W else "b", "last": c["last"], "answer": t["answer"], "cp": max(-1500, min(1500, cp * s)),
            "signs": [round(x * s, 1) + 0 for x in signs], "why": t["why"], "text": t["text"], **{k: v for k, v in t["marks"].items() if v}, "line": pv[:8]}

def main():
    parquet, cache = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else "/tmp/winning-cache.json"
    known = json.load(open(cache)) if os.path.exists(cache) else {}
    rng = random.Random(29)
    def searched(jobs, depth):
        miss = sorted({f for f in jobs if f"{f}@{depth}" not in known})
        with ThreadPoolExecutor(4) as ex:
            for n, (fen, ev) in enumerate(zip(miss, ex.map(search, [(f, depth) for f in miss]))):
                known[f"{fen}@{depth}"] = ev
                if n % 100 == 99: json.dump(known, open(cache, "w")); print("searched", n + 1, "of", len(miss), flush=True)
        json.dump(known, open(cache, "w"))

    # --- fine
    pool = list(fine_candidates(parquet)); rng.shuffle(pool)
    print("fine candidates", Counter((c["kind"], c["won"]) for c in pool), flush=True)
    miss = [c["fen"] for c in pool if c["fen"] + "?t" not in known]
    known.update((f + "?t", ev) for f, ev in zip(miss, looks(miss)))
    todo, show = [], Counter()
    for c in pool:
        ev = known[c["fen"] + "?t"]; s = 1 if c["ev"] > 0 else -1
        if ev["look"] is None or (ev["look"] * s < 0.6 if c["won"] else abs(ev["look"]) > 0.9): continue
        b = chess.Board(c["fen"]); t = fine_told(b, W, c["kind"], s * 300 if c["won"] else 0, ev["t"])
        key = (c["kind"], c["won"], t and t["rule"])
        if t and show[key] < 110: show[key] += 1; todo.append(c)
    print("fine to search", len(todo), show, flush=True)
    searched([c["fen"] for c in todo], 22)
    got = {}
    for c in todo:
        ev, look, b = known[c["fen"] + "@22"], known[c["fen"] + "?t"], chess.Board(c["fen"]); cp = ev["cp"]
        won = abs(cp) >= 200
        if c["won"] != won or (not won and abs(cp) > 30) or abs(cp) > 700 or (won and (cp > 0) != (c["ev"] > 0)): continue
        if len(ev["pv"]) < 6 or b.is_capture(chess.Move.from_uci(ev["pv"][0])): continue
        for me in (W, B):
            t = fine_told(b, me, c["kind"], cp, look["t"])
            if t: got.setdefault((t["answer"], (c["kind"], t["rule"])), []).append(entry(c, cp, ev["pv"], me, t, ([0] if c["kind"] == "same" else four(look["t"])[:1]) + four(look["t"])[1:]))
    print("fine", {k: len(v) for k, v in sorted(got.items(), key=str)}, flush=True)
    fine = take(got, EACH, rng)

    # --- theory
    pool = list(theory_candidates(parquet)); rng.shuffle(pool)
    print("theory candidates", Counter(c["sig"] for c in pool), flush=True)
    cap = Counter(); todo = []
    for c in pool:
        if cap[c["sig"]] < (500 if c["sig"] == "PAWNS" else 260): cap[c["sig"]] += 1; todo.append(c)
    searched([c["fen"] for c in todo], 36)
    miss = [c["fen"] for c in todo if c["fen"] + "?t" not in known]
    known.update((f + "?t", ev) for f, ev in zip(miss, looks(miss)))
    got = {}
    for c in todo:
        ev, b = known[c["fen"] + "@36"], chess.Board(c["fen"]); cp = ev["cp"]
        if len(ev["pv"]) < 4 or any(b.is_capture(chess.Move.from_uci(m)) or len(m) > 4 or b.push(chess.Move.from_uci(m)) for m in ev["pv"][:2]): continue
        b = chess.Board(c["fen"])
        for me in (W, B):
            t = theory_told(b, me, c["sig"], cp)
            if t: got.setdefault((t["answer"], c["sig"] + ":" + t["text"][:28]), []).append(entry(c, cp, ev["pv"], me, t, four(known[c["fen"] + "?t"]["t"])))
    print("theory", {k: len(v) for k, v in sorted(got.items(), key=str)}, flush=True)
    theory = take(got, EACH, rng)

    path = os.path.join(HERE, "..", "winning", "positions.json")
    sets = json.load(open(path)); sets["fine"], sets["theory"] = fine, theory
    print({k: Counter((p["answer"], p["why"]) for p in v) for k, v in sets.items()})
    with open(path, "w") as f:
        f.write("{\n" + ",\n".join(f'"{k}": [\n' + ",\n".join(json.dumps(p, separators=(",", ":")) for p in sets[k]) + "\n]" for k in ("count", "look", "trap", "fine", "theory")) + "\n}\n")

if __name__ == "__main__": main()
