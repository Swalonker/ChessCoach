#!/usr/bin/env python3
"""The positions of "Who is winning?" (winningview.js): winning/positions.json.

    python3 tools/build_winning.py <games.parquet> [<cache.json>]

Needs python-chess, duckdb and Stockfish 16 (the last one that also has the classical evaluation, which
says how much of a verdict is material, king, pieces and pawns; the verdict itself is a search of 20 moves).
The games are files ("june/*.parquet") of Lichess's own collection on Hugging Face, "Lichess/standard-chess-games" (CC0):
rated games with Lichess's evaluations, both players above 1900. The cache keeps what the engine said, so a
new wording needs no new search.

A position gets in when
- its verdict is clear (three pawns or more, or less than 0.35) and stood for five moves around it,
- it is quiet: no check, no capture just before or as the best move, and one look says the same as the search,
- and the reason can be seen on the board, by a rule below. Every sentence is built from those rules.

Sets: "count" (whoever has more, wins; even when nobody has), "look" (the same pieces on both sides) and "trap" (somebody has
more: he wins, it is even, or he loses). In each set winning, even and losing come equally often.
"""
import json, os, random, re, subprocess, sys
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
import chess, chess.engine, duckdb

ENGINE = os.environ.get("STOCKFISH", "/usr/games/stockfish")
EACH = 60                       # positions per answer and set
WORTH = {chess.PAWN: 1, chess.KNIGHT: 3, chess.BISHOP: 3, chess.ROOK: 5, chess.QUEEN: 9}
NAME = {chess.PAWN: "pawn", chess.KNIGHT: "knight", chess.BISHOP: "bishop", chess.ROOK: "rook", chess.QUEEN: "queen"}
NUMBER = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight"]
W, B = chess.WHITE, chess.BLACK
sq = chess.square_name

# ------------------------------------------------------------ what is on the board
def points(b, c):
    return sum(len(b.pieces(t, c)) * v for t, v in WORTH.items())

def extra(b, c):
    """What `c` has more of, after knights and bishops are set against each other: ({type: n}, {type: n})."""
    more = {t: len(b.pieces(t, c)) - len(b.pieces(t, not c)) for t in WORTH}
    n, k = more[chess.KNIGHT], more[chess.BISHOP]
    if n * k < 0:
        m = min(abs(n), abs(k))
        more[chess.KNIGHT] -= m if n > 0 else -m
        more[chess.BISHOP] -= m if k > 0 else -m
    return {t: v for t, v in more.items() if v > 0}, {t: -v for t, v in more.items() if v < 0}

def words(pieces):
    out = [f"{'a' if n == 1 else NUMBER[n]} {NAME[t]}{'' if n == 1 else 's'}" for t, n in sorted(pieces.items(), key=lambda x: -WORTH[x[0]])]
    return " and ".join([", ".join(out[:-1]), out[-1]] if len(out) > 1 else out)

def reach(b, c):
    """The squares the pieces of `c` can go to without a pawn taking them (the "good squares" of the sentences), and the pieces that have none."""
    pawns = 0
    for p in b.pieces(chess.PAWN, not c): pawns |= int(b.attacks(p))
    all_, stuck, total = set(), [], 0
    for t in (chess.KNIGHT, chess.BISHOP, chess.ROOK, chess.QUEEN):
        for p in b.pieces(t, c):
            go = [s for s in b.attacks(p) if b.color_at(s) != c and not pawns >> s & 1 and not (b.is_pinned(c, p) and s not in b.pin(c, p))]
            total += len(go); all_.update(go)
            if not go: stuck.append(p)
    return total, all_, stuck

def king(b, c):
    """The king of `c`: pawns in front of it, and the enemy pieces that aim at it or a square beside it."""
    k = b.king(c); up = 1 if c == W else -1
    cover = [s for s in b.pieces(chess.PAWN, c) if abs(chess.square_file(s) - chess.square_file(k)) <= 1 and 1 <= (chess.square_rank(s) - chess.square_rank(k)) * up <= 2]
    ring = chess.SquareSet(chess.BB_KING_ATTACKS[k] | chess.BB_SQUARES[k])
    aims = []
    for t in (chess.QUEEN, chess.ROOK, chess.BISHOP, chess.KNIGHT):
        for p in b.pieces(t, not c):
            hit = [s for s in b.attacks(p) if s in ring and b.color_at(s) != (not c)]
            if hit: aims.append((p, min(hit, key=lambda s: (chess.square_distance(s, p), s))))
    return k, cover, aims

def passers(b, c):
    out = []
    for p in b.pieces(chess.PAWN, c):
        f, r = chess.square_file(p), chess.square_rank(p)
        ahead = lambda s: (chess.square_rank(s) - r) * (1 if c == W else -1) > 0
        if any(abs(chess.square_file(s) - f) <= 1 and ahead(s) for s in b.pieces(chess.PAWN, not c)): continue
        if any(chess.square_file(s) == f and ahead(s) for s in b.pieces(chess.PAWN, c)): continue
        out.append((7 - r if c == W else r, p))
    return sorted(out)

def opposite_bishops(b):
    if any(b.pieces(t, c) for t in (chess.KNIGHT, chess.ROOK, chess.QUEEN) for c in (W, B)): return False
    w, k = list(b.pieces(chess.BISHOP, W)), list(b.pieces(chess.BISHOP, B))
    return len(w) == len(k) == 1 and bool(chess.BB_LIGHT_SQUARES >> w[0] & 1) != bool(chess.BB_LIGHT_SQUARES >> k[0] & 1)

# ------------------------------------------------------------ the engine
TERMS = {"Material": 0, "Imbalance": 0, "King safety": 1, "Mobility": 2, "Knights": 2, "Bishops": 2, "Rooks": 2, "Queens": 2, "Threats": 2, "Space": 2, "Pawns": 3, "Passed": 3}
def looks(fens):
    """{ look, terms: [material, king, pieces, pawns] } of each position in one glance, for White, in pawns."""
    feed = "".join(f"position fen {f}\neval\n" for f in fens) + "quit\n"
    out = subprocess.run([ENGINE], input=feed, capture_output=True, text=True).stdout.split("Contributing terms")[1:]
    for fen, text in zip(fens, out, strict=True):
        b = chess.Board(fen); terms = [0, 0, 0, 0]
        ph = min(1, sum(len(b.pieces(t, c)) * v for t, v in ((chess.KNIGHT, 1), (chess.BISHOP, 1), (chess.ROOK, 2), (chess.QUEEN, 4)) for c in (W, B)) / 24)
        for name, mg, eg in re.findall(r"^\|\s*([A-Za-z ]+?)\s*\|.*\|\s*(-?[\d.]+)\s+(-?[\d.]+) \|$", text, re.M):
            if name in TERMS: terms[TERMS[name]] += float(mg) * ph + float(eg) * (1 - ph)
        look = re.search(r"Final evaluation\s+([+-][\d.]+)", text)
        yield {"look": float(look[1]) if look else None, "terms": [round(t, 2) for t in terms]}

def search(fen):
    """{ cp, pv } after a search of 20 moves, for White."""
    e = chess.engine.SimpleEngine.popen_uci(ENGINE); e.configure({"Hash": 64})
    i = e.analyse(chess.Board(fen), chess.engine.Limit(depth=20)); e.quit()
    return {"cp": i["score"].white().score(mate_score=10000), "pv": [m.uci() for m in i["pv"]][:12]}

# ------------------------------------------------------------ the games
def candidates(parquet):
    rows = duckdb.sql(f"select Site, movetext from '{parquet}' where movetext like '%[%eval%' and WhiteElo > 1900 and BlackElo > 1900 order by Site").fetchall()
    rng = random.Random(7)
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
            won = min(abs(x) for x in around) > 2.3 and max(abs(x) for x in around) < 9 and len({x > 0 for x in around}) == 1
            even = max(abs(x) for x in around) <= 0.5
            if not won and not even: continue
            x = chess.Board(fen); d = points(x, W) - points(x, B); up, down = extra(x, W)
            same = not up and not down
            if not same and not d: continue                      # a rook for five pawns: neither set
            ahead = d > 0
            if same: kind = "look"
            elif won and (ev > 0) == ahead and abs(d) >= 3: kind = "count"
            elif abs(d) >= 2 or (abs(d) == 1 and won and (ev > 0) != ahead): kind = "trap"
            else: continue
            good.setdefault((kind, "won" if won else "even", (ev > 0) == ahead if won and not same else None), []).append((fen, last, ev))
        for key, list_ in good.items():
            fen, last, ev = rng.choice(list_)
            yield {"set": key[0], "won": key[1] == "won", "ahead": key[2], "fen": fen, "last": last, "ev": ev, "id": site.rsplit("/", 1)[-1]}

# ------------------------------------------------------------ why
def reasons(b, c, terms):
    """What speaks for `c`, the strongest first: [(weight, kind, sentence, marks)]. {My}/{Their} = c's side and the other."""
    sign = 1 if c == W else -1; out = []
    _, k, _, _ = [t * sign for t in terms]
    at, cover, aims = king(b, not c); _, mine, against = king(b, c)
    if k >= 0.7 and len(aims) >= 2 and b.pieces(chess.QUEEN, c) and len(aims) > len(against):
        front = "no pawn" if not cover else "one pawn" if len(cover) == 1 else f"{NUMBER[len(cover)]} pawns"
        text = f"{NUMBER[len(aims)]} of {{my}} pieces aim at {{their}} king"
        if len(cover) <= 1: text += f", and it has {front} in front of it"
        out.append((k + (0.4 if len(cover) <= 1 else 0), "king", text, {"rings": [sq(at)], "arrows": [sq(p) + sq(s) for p, s in aims[:4]]}))
    ours, theirs = passers(b, c), passers(b, not c); pw = terms[3] * sign
    if ours and pw >= 0.6 and ours[0][0] <= 3 and (not theirs or theirs[0][0] > ours[0][0]):
        n, p = ours[0]; end = chess.square(chess.square_file(p), 7 if c == W else 0)
        pair = next((q for m, q in ours[1:] if m <= 4 and abs(chess.square_file(q) - chess.square_file(p)) == 1), None)
        if pair is not None: text, arrows = f"{{my}} pawns on {sq(p)} and {sq(pair)} go side by side, and no pawn can stop them", [sq(p) + sq(end), sq(pair) + sq(chess.square(chess.square_file(pair), 7 if c == W else 0))]
        else: text, arrows = f"{{my}} pawn on {sq(p)} is {NUMBER[n]} {'step' if n == 1 else 'steps'} from a queen, and no pawn can stop it", [sq(p) + sq(end)]
        out.append((pw, "pawn", text, {"rings": [], "arrows": arrows}))
    (n, all_, _), (m, _, stuck) = reach(b, c), reach(b, not c); act = terms[2] * sign
    if act >= 0.5 and n >= m * 1.4 and n - m >= 9:
        text = f"{{my}} pieces have {n} good squares, {{theirs}} only {m}"
        if len(stuck) == 1: text += f", and {{their}} {NAME[b.piece_type_at(stuck[0])]} on {sq(stuck[0])} has none"
        elif stuck: text += f", and {NUMBER[len(stuck)]} of {{their}} pieces have none"
        out.append((act, "room", text, {"rings": [sq(s) for s in stuck[:3]], "arrows": [], "lane": sorted(map(sq, all_))}))
    return sorted(out, key=lambda r: -r[0])

def told(b, me, item, ev):
    """The set, the answer and the words of a position seen by `me`, or None when the board does not show why."""
    cp, terms = ev["cp"], ev["terms"]; mine = 1 if me == W else -1
    d = points(b, W) - points(b, B); won = abs(cp) >= 300; win = W if cp > 0 else B
    say = lambda text, c: re.sub(r"^.", lambda x: x[0].upper(), text.format(my="your" if c == me else "their", their="their" if c == me else "your", theirs="theirs" if c == me else "yours"))
    up, down = extra(b, me); have = ""
    if up and not down: have = f"You're {words(up)} up"
    elif down and not up: have = f"You're {words(down)} down"
    elif up: have = f"You have {words(up)} for {words(down)}"
    marks = {"rings": [], "arrows": []}
    if item["set"] == "look":
        if won:
            why = reasons(b, win, terms)
            if not why or sum(terms) * (1 if win == W else -1) < 0.8: return None
            text = f"The same pieces on both sides. {say(why[0][2], win)}."; kind, marks = why[0][1], why[0][3]
        else:
            if max(abs(t) for t in terms) > 0.5 or reasons(b, W, terms) or reasons(b, B, terms): return None
            (n, _, _), (m, _, _) = reach(b, me), reach(b, not me); (_, c1, a1), (_, c2, a2) = king(b, W), king(b, B)
            if max(n, m) > min(n, m) * 1.25: return None
            queens = b.pieces(chess.QUEEN, W) and b.pieces(chess.QUEEN, B)
            if queens and (len(c1) < 2 or len(c2) < 2): return None
            safe = "both kings have pawns in front of them" if queens else "no queens to fear"
            text = f"The same pieces, {safe}, and about as many good squares: {n} for yours, {m} for theirs."; kind = "even"
    elif item["set"] == "count":
        lead = W if d > 0 else B; s = 1 if lead == W else -1
        if win != lead or not won or reasons(b, not lead, terms) or min(t * s for t in terms[1:]) < -0.6: return None
        text = f"{have}, and they have nothing to show for it." if lead == me else f"{have}, with nothing to show for it."; kind = "material"
    else:
        lead = W if d > 0 else B; s = 1 if lead == W else -1
        if not won and opposite_bishops(b):
            text = f"{have}, but the bishops stand on different colours: {'theirs' if lead == me else 'yours'} holds the squares {'yours' if lead == me else 'theirs'} cannot reach."; kind = "bishops"
            marks["rings"] = [sq(p) for c in (W, B) for p in b.pieces(chess.BISHOP, c)]
        elif won and win == lead:
            against = reasons(b, not lead, terms)               # they have something for it, but not enough
            if not against: return None
            text = f"{say(against[0][2], not lead)}. Not enough: {have[0].lower() + have[1:]}."; kind, marks = "material", against[0][3]
        else:
            why = reasons(b, not lead, terms)
            if not why: return None
            text = f"{have}, but {say(why[0][2], not lead)[0].lower() + say(why[0][2], not lead)[1:]}." + ("" if won else " That is worth as much."); kind, marks = why[0][1], why[0][3]
    return {"text": text, "why": kind, "marks": marks, "answer": 0 if not won else 1 if win == me else -1}

def main():
    parquet, cache = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else "/tmp/winning-cache.json"
    known = json.load(open(cache)) if os.path.exists(cache) else {}
    pool, rng = list(candidates(parquet)), random.Random(11)
    print("candidates", Counter((c["set"], c["won"], c["ahead"]) for c in pool))
    # One look first: only what shows its reason on the board is searched.
    show = Counter(); todo = []
    rng.shuffle(pool)
    if any(c["fen"] + "?" not in known for c in pool): known.update((c["fen"] + "?", ev) for c, ev in zip(pool, looks([c["fen"] for c in pool])))
    for c, ev in ((c, known[c["fen"] + "?"]) for c in pool):
        c.update(ev); level = c["look"]; s = 1 if c["ev"] > 0 else -1
        if level is None or (level * s < 1.5 if c["won"] else abs(level) > 0.9): continue
        t = told(chess.Board(c["fen"]), W, c, {"cp": s * 400 if c["won"] else 0, "terms": c["terms"]})
        key = (c["set"], c["won"], c["ahead"], t and t["why"])
        if t and show[key] < 150: show[key] += 1; todo.append(c)
    print("to search", show)
    miss = [c["fen"] for c in todo if c["fen"] not in known]
    with ThreadPoolExecutor(4) as ex:
        for fen, ev in zip(miss, ex.map(search, miss)): known[fen] = ev
    json.dump(known, open(cache, "w"))

    got = {}
    for c in todo:
        ev, b = {**known[c["fen"]], "terms": c["terms"]}, chess.Board(c["fen"])
        won = abs(ev["cp"]) >= 300
        if c["won"] != won or (not won and abs(ev["cp"]) > 35) or abs(ev["cp"]) > 1200 or (won and (ev["cp"] > 0) != (c["ev"] > 0)): continue
        if len(ev["pv"]) < 6 or b.is_capture(chess.Move.from_uci(ev["pv"][0])): continue
        for me in (W, B):
            t = told(b, me, c, ev)
            # Even with the same pieces: some of those go to the first set, so that it has all three answers too.
            if t: got.setdefault(("count" if t["why"] == "even" and int(c["id"], 36) % 2 else c["set"], t["answer"]), {}).setdefault(t["why"], []).append((c, ev, me, t))
    print({k: {w: len(x) for w, x in v.items()} for k, v in got.items()})
    sets, used = {}, set()
    for (name, answer), kinds in sorted(got.items()):
        picked = []
        while len(picked) < EACH and any(kinds.values()):       # the reasons in turn, so that all of them come by
            for list_ in kinds.values():
                while list_ and len(picked) < EACH:
                    c, ev, me, t = list_.pop(0)
                    if c["id"] in used: continue
                    used.add(c["id"])
                    s = 1 if me == W else -1
                    picked.append({"id": c["id"], "fen": c["fen"], "me": "w" if me == W else "b", "last": c["last"], "answer": answer, "cp": ev["cp"] * s,
                        "signs": [round(x * s, 1) + 0 for x in ([0] if c["set"] == "look" or t["why"] == "even" else ev["terms"][:1]) + ev["terms"][1:]], "why": t["why"], "text": t["text"], **{k: v for k, v in t["marks"].items() if v}, "line": ev["pv"][:8]})
                    break
        sets.setdefault(name, []).extend(picked)
    print({k: Counter((p["answer"], p["why"]) for p in v) for k, v in sets.items()})
    with open(os.path.join(os.path.dirname(__file__), "..", "winning", "positions.json"), "w") as f:
        f.write("{\n" + ",\n".join(f'"{k}": [\n' + ",\n".join(json.dumps(p, separators=(",", ":")) for p in sets[k]) + "\n]" for k in ("count", "look", "trap")) + "\n}\n")

if __name__ == "__main__": main()
