"""Drag-and-drop chessboard as a small Streamlit component."""

from pathlib import Path

import chess
import chess.svg
import streamlit.components.v1 as components

_component = components.declare_component(
    "drag_board", path=str(Path(__file__).parent / "board_component")
)

# Piece drawings from python-chess, one standalone SVG per piece symbol.
_PIECES = {
    symbol: f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 45 45">{shape}</svg>'
    for symbol, shape in chess.svg.PIECES.items()
}


def drag_board(fen: str, key: str, interactive: bool = True, last_move: str = ""):
    """Show the position; return the move the player made as UCI, or None.

    Pieces can be dragged, or clicked and then placed. Only legal moves are
    accepted. A pawn reaching the last rank promotes to a queen. `last_move`
    (UCI) is highlighted as the move that led to the position.
    """
    board = chess.Board(fen)
    value = _component(
        fen=fen,
        legal=[move.uci() for move in board.legal_moves],
        flipped=board.turn == chess.BLACK,
        pieces=_PIECES,
        interactive=interactive,
        last=[last_move[:2], last_move[2:4]] if last_move else None,
        key=key,
        default=None,
    )
    return value["uci"] if value else None
