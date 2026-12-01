"""SQLite storage for mistakes and training attempts, with spaced repetition."""

import sqlite3
from datetime import date, timedelta
from pathlib import Path

DB_PATH = Path(__file__).resolve().parents[1] / "data" / "coach.db"

# Leitner boxes: days to wait before a puzzle in box n comes back.
INTERVALS = {1: 0, 2: 1, 3: 3, 4: 7, 5: 14}

GAME_COLUMNS = ["game_key", "date", "opponent", "colour", "result", "opening",
                "time_control", "moves", "avg_loss", "mistakes", "blunders", "pgn"]

COLUMNS = ["game_key", "opponent", "date", "move_no", "colour", "fen", "played",
           "best", "wp_before", "drop", "severity", "phase", "tag", "clock",
           "last_move", "last_san"]


def connect() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(exist_ok=True)
    # Streamlit may run parts of one session on different threads.
    con = sqlite3.connect(DB_PATH, check_same_thread=False)
    con.row_factory = sqlite3.Row
    con.executescript("""
        CREATE TABLE IF NOT EXISTS mistakes (
            id INTEGER PRIMARY KEY,
            game_key TEXT, opponent TEXT, date TEXT, move_no INTEGER, colour TEXT,
            fen TEXT, played TEXT, best TEXT, wp_before REAL, "drop" REAL,
            severity TEXT, phase TEXT, tag TEXT, clock INTEGER,
            last_move TEXT, last_san TEXT,
            box INTEGER DEFAULT 1, due TEXT DEFAULT (date('now')),
            UNIQUE (game_key, fen, played)
        );
        CREATE TABLE IF NOT EXISTS games (
            id INTEGER PRIMARY KEY,
            game_key TEXT UNIQUE, date TEXT, opponent TEXT, colour TEXT, result TEXT,
            opening TEXT, time_control TEXT, moves INTEGER, avg_loss REAL,
            mistakes INTEGER, blunders INTEGER, pgn TEXT,
            added TEXT DEFAULT (datetime('now'))
        );
        CREATE TABLE IF NOT EXISTS attempts (
            id INTEGER PRIMARY KEY,
            mistake_id INTEGER REFERENCES mistakes(id),
            ts TEXT DEFAULT (datetime('now')),
            answer TEXT, correct INTEGER
        );
    """)
    # Databases from earlier versions lack the newer columns.
    present = {row["name"] for row in con.execute("PRAGMA table_info(mistakes)")}
    for column in ("last_move", "last_san"):
        if column not in present:
            con.execute(f"ALTER TABLE mistakes ADD COLUMN {column} TEXT")
    con.commit()
    return con


def add_mistakes(con, mistakes: list[dict]) -> int:
    """Insert new mistakes; re-uploading the same game adds nothing."""
    names = ", ".join(f'"{c}"' for c in COLUMNS)
    marks = ", ".join("?" for _ in COLUMNS)
    before = con.total_changes
    con.executemany(
        f"INSERT INTO mistakes ({names}) VALUES ({marks}) "
        "ON CONFLICT (game_key, fen, played) DO UPDATE SET "
        "last_move = excluded.last_move, last_san = excluded.last_san",
        [[m[c] for c in COLUMNS] for m in mistakes],
    )
    con.commit()
    return con.total_changes - before


def has_game(con, game_key: str) -> bool:
    return con.execute("SELECT 1 FROM games WHERE game_key = ?", (game_key,)).fetchone() is not None


def add_game(con, summary: dict) -> None:
    """Archive a game with its summary statistics and full PGN."""
    names = ", ".join(GAME_COLUMNS)
    marks = ", ".join("?" for _ in GAME_COLUMNS)
    con.execute(f"INSERT OR IGNORE INTO games ({names}) VALUES ({marks})",
                [summary[c] for c in GAME_COLUMNS])
    con.commit()


def all_games(con) -> list[sqlite3.Row]:
    """Archived games, oldest first. Undated games sort by upload time."""
    return con.execute(
        "SELECT * FROM games ORDER BY CASE WHEN date = '' THEN added ELSE date END, id"
    ).fetchall()


def attempts_by_day(con) -> list[sqlite3.Row]:
    return con.execute(
        "SELECT date(ts) AS day, COUNT(*) AS attempts, SUM(correct) AS correct "
        "FROM attempts GROUP BY day ORDER BY day"
    ).fetchall()


def missing_last_moves(con) -> list[sqlite3.Row]:
    return con.execute("SELECT id, fen FROM mistakes WHERE last_move IS NULL").fetchall()


def set_last_move(con, mistake_id: int, uci: str, san: str) -> None:
    con.execute("UPDATE mistakes SET last_move = ?, last_san = ? WHERE id = ?",
                (uci, san, mistake_id))
    con.commit()


def all_mistakes(con) -> list[sqlite3.Row]:
    return con.execute('SELECT * FROM mistakes ORDER BY "drop" DESC').fetchall()


def next_due(con, exclude_id: int | None = None):
    """The most costly mistake that is due for review today."""
    return con.execute(
        'SELECT * FROM mistakes WHERE due <= date("now") AND id IS NOT ? '
        'ORDER BY box, "drop" DESC LIMIT 1',
        (exclude_id,),
    ).fetchone()


def record_attempt(con, mistake_id: int, answer: str, correct: bool, promote: bool = True) -> None:
    """Log an attempt and reschedule the puzzle.

    A wrong answer returns the same day. A right answer moves up one box, unless
    it needed heavy hints (promote=False): then it stays in its box.
    """
    box = con.execute("SELECT box FROM mistakes WHERE id = ?", (mistake_id,)).fetchone()["box"]
    if not correct:
        new_box, wait = 1, 0
    elif promote:
        new_box = min(box + 1, 5)
        wait = INTERVALS[new_box]
    else:
        new_box, wait = box, 1
    due = date.today() + timedelta(days=wait)
    con.execute("INSERT INTO attempts (mistake_id, answer, correct) VALUES (?, ?, ?)",
                (mistake_id, answer, int(correct)))
    con.execute("UPDATE mistakes SET box = ?, due = ? WHERE id = ?",
                (new_box, due.isoformat(), mistake_id))
    con.commit()


def training_stats(con) -> dict:
    row = con.execute(
        "SELECT COUNT(*) AS n, COALESCE(SUM(correct), 0) AS right FROM attempts"
    ).fetchone()
    due = con.execute('SELECT COUNT(*) AS n FROM mistakes WHERE due <= date("now")').fetchone()["n"]
    return {"attempts": row["n"], "correct": row["right"], "due": due}
