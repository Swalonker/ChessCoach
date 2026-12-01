"""The coach: thinking prompts, graded hints and the theory behind a mistake.

Everything here is rule-based and built on facts read from the position, so
the coach never invents a move or a line. It speaks to the side to move.
"""

import chess

VALUE = {chess.PAWN: 1, chess.KNIGHT: 3, chess.BISHOP: 3, chess.ROOK: 5,
         chess.QUEEN: 9, chess.KING: 0}
NAME = {chess.PAWN: "pawn", chess.KNIGHT: "knight", chess.BISHOP: "bishop",
        chess.ROOK: "rook", chess.QUEEN: "queen", chess.KING: "king"}

# ------------------------------------------------------------------ theory
ROUTINE = {
    "Opening": (
        "**Before you move, ask three things.**\n"
        "1. What did my opponent's last move threaten?\n"
        "2. Does my move develop a piece, fight for the centre or get my king safe?\n"
        "3. After my move, what are their checks, captures and threats?"
    ),
    "Middlegame": (
        "**Before you move, run the checklist.**\n"
        "1. What did my opponent's last move threaten?\n"
        "2. Checks, captures, threats: list them for both sides.\n"
        "3. Which of my pieces are undefended?\n"
        "4. After my move, what is their best reply?"
    ),
    "Endgame": (
        "**Before you move, ask three things.**\n"
        "1. Where are the passed pawns, and who stops them?\n"
        "2. Is my king as active as it can be?\n"
        "3. Checks, captures, threats: have I counted the pawn race exactly?"
    ),
}

THEORY = {
    "Allowed mate": {
        "title": "King safety and the blunder check",
        "idea": (
            "Checkmate ends the game whatever the material count, so threats to the king "
            "outrank everything else. Most mates at club level follow a few patterns: the "
            "queen and a helper attacking f7 or f2 (the square only the king defends at the "
            "start), the back-rank mate against a king boxed in by its own pawns, and the "
            "smothered mate by a knight. The cure is a fixed habit called the blunder check: "
            "before you release a piece, list every check your opponent can give in reply."
        ),
        "habit": "Next time, ask: after my move, can my opponent give a check that I cannot answer?",
    },
    "Missed mate": {
        "title": "Forcing moves first",
        "idea": (
            "A check limits your opponent to a handful of replies, which makes the position "
            "easy to calculate. Strong players therefore look at forcing moves in a fixed "
            "order: checks, then captures, then threats. A mating attack usually needs two "
            "ingredients, more attackers than defenders near the king and a king with no "
            "escape squares. When both are present, calculate every check to the end before "
            "you consider anything quieter."
        ),
        "habit": "Next time, ask: have I looked at every check, including the ones that look absurd?",
    },
    "Lost material": {
        "title": "Loose pieces drop off",
        "idea": (
            "John Nunn's rule: loose pieces drop off. A piece with no defender is a target for "
            "forks, pins and double attacks, even when nothing attacks it yet. To judge whether "
            "a piece is safe, count attackers and defenders on its square, then compare values: "
            "a defended piece is still lost when a cheaper piece attacks it. The standard scale "
            "is pawn 1, knight 3, bishop 3, rook 5, queen 9."
        ),
        "habit": "Next time, ask: which of my pieces are undefended, and does my move leave another one loose?",
    },
    "Missed tactic": {
        "title": "Tactical motifs",
        "idea": (
            "Tactics appear when a position has targets: loose pieces, an exposed king, or "
            "pieces lined up on a file, rank or diagonal. The main motifs are the fork (one "
            "piece attacks two), the pin (a piece cannot move without exposing a more valuable "
            "one), the skewer (the valuable piece is in front), the discovered attack (a piece "
            "moves away and unmasks another) and removing the defender. You find them by "
            "scanning forcing moves in order: checks, captures, threats."
        ),
        "habit": "Next time, ask: what are my checks and captures, and does my opponent have a loose piece?",
    },
    "Positional / other": {
        "title": "Improving your position",
        "idea": (
            "When no tactic is available, the position is decided by small advantages: active "
            "pieces, a safe king, a sound pawn structure and control of open files. A useful "
            "method is to find your worst-placed piece and improve it. Also compare each trade "
            "before you make it: exchange your passive pieces for your opponent's active ones, "
            "not the reverse."
        ),
        "habit": "Next time, ask: which of my pieces is doing the least, and how do I improve it?",
    },
}

PHASE_NOTE = {
    "Opening": (
        "Opening principles: develop knights and bishops before moving a piece twice, "
        "control the centre with pawns and pieces, castle early, and keep the queen back "
        "until the minor pieces are out."
    ),
    "Middlegame": (
        "Middlegame principles: coordinate your pieces before you attack, put rooks on open "
        "files, and open the position only when your king is the safer one."
    ),
    "Endgame": (
        "Endgame principles: the king becomes a fighting piece and belongs in the centre, "
        "passed pawns must be pushed, and rooks belong behind passed pawns, yours or theirs."
    ),
}


# ----------------------------------------------------------- board facts
def _piece_name(board: chess.Board, square: int) -> str:
    piece = board.piece_at(square)
    return NAME[piece.piece_type] if piece else "pawn"   # en passant target is empty


def hanging(board: chess.Board, colour: bool) -> list[int]:
    """Squares of `colour` pieces that can be captured at a profit."""
    loose = []
    for square, piece in board.piece_map().items():
        if piece.color != colour or piece.piece_type == chess.KING:
            continue
        attackers = board.attackers(not colour, square)
        if not attackers:
            continue
        cheapest = min(VALUE[board.piece_type_at(a)] for a in attackers)
        if not board.attackers(colour, square) or cheapest < VALUE[piece.piece_type]:
            loose.append(square)
    return sorted(loose, key=lambda s: -VALUE[board.piece_type_at(s)])


def mate_threat(board: chess.Board):
    """The opponent's mating move if the side to move did nothing, else None."""
    if board.is_check():
        return None
    probe = board.copy()
    probe.push(chess.Move.null())
    for move in probe.legal_moves:
        probe.push(move)
        mate = probe.is_checkmate()
        probe.pop()
        if mate:
            return move
    return None


def observations(board: chess.Board) -> list[str]:
    """Second-level hint: facts about the position, without naming the move."""
    me, them = board.turn, not board.turn
    notes = []

    if board.is_check():
        notes.append("You are in check, so only moves that answer the check are legal.")

    threat = mate_threat(board)
    if threat is not None:
        square = chess.square_name(threat.to_square)
        aimed = sorted({NAME[board.piece_type_at(a)] for a in board.attackers(them, threat.to_square)})
        notes.append(
            f"Your opponent threatens checkmate on the next move. Look at **{square}**: "
            f"their {' and '.join(aimed)} aim at it. Your move has to deal with that."
        )

    for square in hanging(board, me)[:2]:
        defended = bool(board.attackers(me, square))
        why = "attacked by a cheaper piece" if defended else "attacked and has no defender"
        notes.append(f"Your {_piece_name(board, square)} on **{chess.square_name(square)}** is {why}.")

    for square in hanging(board, them)[:2]:
        notes.append(
            f"Your opponent's {_piece_name(board, square)} on **{chess.square_name(square)}** "
            "is loose. Can you take it or attack it with gain of time?"
        )

    checks = sum(1 for m in board.legal_moves if board.gives_check(m))
    captures = sum(1 for m in board.legal_moves if board.is_capture(m))
    if checks or captures:
        notes.append(
            f"You have {checks} check{'s' if checks != 1 else ''} and {captures} "
            f"capture{'s' if captures != 1 else ''} available. Calculate each one before a quiet move."
        )

    pinned = [s for s, p in board.piece_map().items()
              if p.color == me and p.piece_type != chess.KING and board.is_pinned(me, s)]
    for square in pinned[:1]:
        notes.append(
            f"Your {_piece_name(board, square)} on **{chess.square_name(square)}** is pinned "
            "to your king and cannot leave its line."
        )

    if board.fullmove_number >= 8 and board.has_castling_rights(me) and chess.square_file(board.king(me)) == 4:
        notes.append("Your king is still in the centre. Castling would connect your rooks.")

    if not notes:
        notes.append("No immediate tactic stands out. Find your worst-placed piece and improve it.")
    return notes[:4]


def nudge(board: chess.Board, best: chess.Move) -> str:
    """Third-level hint: the type of the best move, without the move itself."""
    piece = _piece_name(board, best.from_square)
    if board.is_castling(best):
        return "The strongest move is a king move that also brings a rook into play."
    if board.gives_check(best):
        kind = "and it gives check"
    elif board.is_capture(best):
        kind = "and it captures something"
    else:
        kind = "and it is a quiet move: no check, no capture"
    return f"The strongest move is a **{piece}** move, {kind}."


# ------------------------------------------------------------ explanation
def _what_it_allowed(board: chess.Board, played: chess.Move, reply) -> str:
    after = board.copy()
    after.push(played)
    if reply is None:
        return "It throws away part of your advantage."
    reply_san = after.san(reply)
    victim = _piece_name(after, reply.to_square) if after.is_capture(reply) else None
    square = chess.square_name(reply.to_square)
    after.push(reply)
    if after.is_checkmate():
        return f"It allows **{reply_san}**, which is checkmate."
    if victim:
        return f"It allows **{reply_san}**, capturing your {victim} on {square}."
    if after.is_check():
        return f"It allows **{reply_san}** with check, and your opponent takes over."
    return f"It allows **{reply_san}**, after which your position is clearly worse."


def _why_best_works(board: chess.Board, best: chess.Move) -> str:
    me = board.turn
    reasons = []
    if board.is_castling(best):
        reasons.append("gets your king to safety and brings a rook into the game")
    if board.is_capture(best):
        reasons.append(f"captures the {_piece_name(board, best.to_square)} on "
                       f"{chess.square_name(best.to_square)}")
    if board.gives_check(best):
        reasons.append("gives check, which forces the reply")
    if best.from_square in hanging(board, me):
        reasons.append(f"moves your attacked {_piece_name(board, best.from_square)} out of danger")

    after = board.copy()
    after.push(best)
    if mate_threat(board) is not None:
        # After the move it is the opponent's turn: is a mate in one still on?
        still = any(_is_mate(after, m) for m in after.legal_moves)
        if not still:
            reasons.append("stops the checkmate threat")
    if not reasons and not hanging(after, me):
        reasons.append("leaves none of your pieces loose and allows no tactic")
    if not reasons:
        reasons.append("is the most resilient move in a difficult position")
    return "It " + ", ".join(reasons[:-1]) + (" and " if len(reasons) > 1 else "") + reasons[-1] + "."


def _is_mate(board: chess.Board, move: chess.Move) -> bool:
    board.push(move)
    mate = board.is_checkmate()
    board.pop()
    return mate


def explain(fen: str, played_san: str, best_san: str, tag: str, phase: str,
            refutation_line: str = "", best_line: str = "", reply_uci: str | None = None) -> dict:
    """Everything the coach says after an answer, as separate paragraphs."""
    board = chess.Board(fen)
    played = board.parse_san(played_san)
    best = board.parse_san(best_san)
    reply = chess.Move.from_uci(reply_uci) if reply_uci else None
    theory = THEORY.get(tag, THEORY["Positional / other"])

    game = f"In the game you played **{played_san}**. " + _what_it_allowed(board, played, reply)
    if refutation_line:
        game += f" The line: {refutation_line}."
    better = f"The engine prefers **{best_san}**. " + _why_best_works(board, best)
    if best_line:
        better += f" A likely continuation: {best_line}."

    return {
        "game": game,
        "best": better,
        "theory_title": theory["title"],
        "theory": theory["idea"],
        "phase_note": PHASE_NOTE.get(phase, ""),
        "habit": theory["habit"],
    }
