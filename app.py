"""Chess Coach: upload finished games, find your mistakes, train on them.

Run with:  streamlit run app.py
"""

import base64
import io
import re
import sys
from pathlib import Path

import chess
import chess.engine
import chess.pgn
import chess.svg
import pandas as pd
import streamlit as st

sys.path.insert(0, str(Path(__file__).parent / "src"))
import analysis  # noqa: E402
import coach  # noqa: E402
import importer  # noqa: E402
import session  # noqa: E402
import store  # noqa: E402
from board import drag_board  # noqa: E402

# Grading is by winning chances given up, not by matching the engine's first choice.
EXCELLENT, GOOD = 2.0, 5.0     # points; anything below the mistake threshold still passes


def grade(loss: float) -> tuple[str, bool]:
    """Label an answer and say whether it passes."""
    if loss <= EXCELLENT:
        return "Excellent", True
    if loss <= GOOD:
        return "Good", True
    if loss < analysis.MISTAKE_DROP:
        return "Playable", True
    if loss < analysis.BLUNDER_DROP:
        return "Mistake", False
    return "Blunder", False

st.set_page_config(page_title="Chess Coach", page_icon="♟️", layout="wide")
con = store.connect()

# Mistakes saved by an earlier version have no "last move" yet: recover it from the archive.
_pending = store.missing_last_moves(con)
if _pending:
    _pgns = [g["pgn"] for g in store.all_games(con)]
    for _row in _pending:
        _hit = next((h for h in (analysis.find_last_move(p, _row["fen"]) for p in _pgns) if h), None)
        store.set_last_move(con, _row["id"], *(_hit or ("", "")))


def board_image(fen: str, flipped: bool, arrows=(), last_move: str = "") -> str:
    board = chess.Board(fen)
    svg = chess.svg.board(
        board, orientation=chess.BLACK if flipped else chess.WHITE, arrows=arrows, size=480,
        lastmove=chess.Move.from_uci(last_move) if last_move else None,
        colors={"square light": "#e9edf2", "square dark": "#7a94b0",
                "margin": "#5d7691", "coord": "#e9edf2",
                "square light lastmove": "#f3e19a", "square dark lastmove": "#c9b55e"},
    )
    data = base64.b64encode(svg.encode()).decode()
    return f'<img src="data:image/svg+xml;base64,{data}" style="width:100%;max-width:480px">'


def open_engine():
    return chess.engine.SimpleEngine.popen_uci(analysis.find_engine())


# ---------------------------------------------------------------- sidebar
with st.sidebar:
    st.title("♟️ Chess Coach")
    st.caption("Analyses finished games only. It never helps during a game.")
    depth = st.slider("Engine depth", 8, 20, 12,
                      help="Higher is more accurate and slower.")
    try:
        st.success(f"Engine found: {Path(analysis.find_engine()).name}")
        engine_ok = True
    except FileNotFoundError as err:
        st.error(str(err))
        engine_ok = False
    stats = store.training_stats(con)
    st.metric("Puzzles due today", stats["due"])
    if stats["attempts"]:
        st.metric("Solve rate", f"{100 * stats['correct'] / stats['attempts']:.0f}%",
                  help=f"{stats['correct']} of {stats['attempts']} attempts")

# The current section is kept in session state, so a rerun never jumps to another one.
VIEWS = ["Import", "Your games", "Your mistakes", "Train", "Progress"]
_picked = st.segmented_control("Section", VIEWS, default=st.session_state.get("view", VIEWS[0]),
                               key="view_picker", label_visibility="collapsed")
if _picked:
    st.session_state.view = _picked
view = st.session_state.get("view", VIEWS[0])
st.divider()

# ----------------------------------------------------------------- upload
def analyse_and_archive(games: list, player: str) -> None:
    """Analyse the games that are not archived yet and save them one by one."""
    new = [g for g in games if not store.has_game(con, analysis.game_key(g))]
    known = len(games) - len(new)
    if not new:
        st.success(f"All {known} games are already in your archive. Nothing to do.")
        return
    found, archived = 0, 0
    bar = st.progress(0.0, text="Starting engine…")
    with open_engine() as engine:
        for i, game in enumerate(new, start=1):
            outcome = analysis.analyse_game(game, player, engine, depth)
            if outcome is not None:
                summary, mistakes = outcome
                # Saved game by game, so an interrupted run loses nothing.
                store.add_game(con, summary)
                store.add_mistakes(con, mistakes)
                archived += 1
                found += len(mistakes)
            bar.progress(i / len(new), text=f"Analysing game {i} of {len(new)}")
    bar.empty()
    st.success(f"Archived {archived} new games with {found} mistakes."
               + (f" Skipped {known} already in your archive." if known else "")
               + " Open Train to start practising.")


if view == "Import":
    st.subheader("Import from your account")
    st.write("Enter your username and the app downloads your finished games itself. "
             "No password is needed, because finished games are public.")
    c1, c2, c3 = st.columns([1, 1.4, 1])
    site = c1.selectbox("Site", ["Chess.com", "Lichess"])
    username = c2.text_input("Username", value=st.session_state.get("last_username", ""))
    limit = c3.number_input("Most recent games", min_value=1, max_value=5000, value=25, step=25)
    st.caption(f"Analysis takes roughly 5 to 10 seconds per game at depth {depth}, so "
               f"{int(limit)} games need about {max(1, round(int(limit) * 7.5 / 60))} minutes. "
               "Games already in your archive are skipped, and you can close the app midway "
               "without losing finished work.")
    if st.button("Import and analyse", type="primary",
                 disabled=not engine_ok or not username.strip()):
        st.session_state.last_username = username.strip()
        status = st.empty()
        try:
            fetch = importer.chesscom if site == "Chess.com" else importer.lichess
            fetched = fetch(username, int(limit), progress=status.info)
        except importer.ImportError_ as err:
            status.error(str(err))
            fetched = None
        if fetched is not None:
            player = importer.player_name(fetched, username)
            if not fetched or player is None:
                status.warning("No finished standard games were found for that username.")
            else:
                status.info(f"Downloaded {len(fetched)} games for {player}.")
                analyse_and_archive(fetched, player)

    st.divider()
    st.subheader("Or upload PGN files")
    st.write("Export a PGN file from Lichess or Chess.com and drop it here. "
             "No file at hand? Try `data/sample.pgn` from this repo.")
    files = st.file_uploader("PGN files", type=["pgn"], accept_multiple_files=True)

    if files:
        games = []
        for file in files:
            games += analysis.read_games(file.getvalue().decode("utf-8", errors="replace"))
        finished = [g for g in games if analysis.is_finished(g)]
        skipped = len(games) - len(finished)
        st.write(f"Found **{len(finished)}** finished games."
                 + (f" Skipped {skipped} without a final result." if skipped else ""))

        if finished:
            player = st.selectbox("Which player are you?", analysis.player_names(finished))
            if st.button("Analyse", disabled=not engine_ok):
                analyse_and_archive(finished, player)

# ------------------------------------------------------------------ games
def _header(pgn: str, name: str) -> str:
    found = re.search(rf'\[{name} "([^"]*)"\]', pgn)
    return found.group(1) if found else ""


def _site(pgn: str) -> str:
    site = _header(pgn, "Site")
    return "Lichess" if "lichess" in site.lower() else site or "Unknown"


def _link(pgn: str) -> str | None:
    link = _header(pgn, "Link") or _header(pgn, "Site")
    return link if link.startswith("http") else None


if view == "Your games":
    archive_rows = store.all_games(con)
    if not archive_rows:
        st.info("No games yet. Import or upload some under Import.")
    else:
        arch = pd.DataFrame([dict(r) for r in archive_rows]).iloc[::-1].reset_index(drop=True)
        arch["site"] = arch["pgn"].map(_site)
        arch["link"] = arch["pgn"].map(_link)

        wins, draws = (arch["result"] == "Win").sum(), (arch["result"] == "Draw").sum()
        c1, c2, c3, c4 = st.columns(4)
        c1.metric("Games in your archive", len(arch))
        c2.metric("Won / drawn / lost", f"{wins} / {draws} / {len(arch) - wins - draws}")
        c3.metric("Oldest game", arch["date"].replace("", pd.NA).min() or "unknown")
        c4.metric("Newest game", arch["date"].replace("", pd.NA).max() or "unknown")

        st.caption("Click a row to replay that game with your mistakes marked.")
        picked = st.dataframe(
            arch[["date", "site", "opponent", "colour", "result", "opening", "moves",
                  "avg_loss", "mistakes", "blunders", "added", "link"]].rename(columns={
                "date": "Date", "site": "Site", "opponent": "Opponent", "colour": "You played",
                "result": "Result", "opening": "Opening", "moves": "Moves",
                "avg_loss": "Chances lost per move", "mistakes": "Mistakes",
                "blunders": "Blunders", "added": "Added (UTC)", "link": "Original"}),
            column_config={"Original": st.column_config.LinkColumn(display_text="Open")},
            hide_index=True, on_select="rerun", selection_mode="single-row", key="games_table",
        )
        st.download_button("Download all archived games (PGN)",
                           "\n\n".join(arch["pgn"]) + "\n", file_name="my_games.pgn")

        chosen = picked.selection.rows if picked and picked.selection else []
        if chosen:
            row = arch.iloc[chosen[0]]
            game = chess.pgn.read_game(io.StringIO(row["pgn"]))
            moves = list(game.mainline_moves())
            positions, sans, replay = [game.board().fen()], [], game.board()
            for move in moves:
                number = f"{replay.fullmove_number}{'.' if replay.turn else '...'}"
                sans.append(f"{number} {replay.san(move)}")
                replay.push(move)
                positions.append(replay.fen())

            # Mistakes are stored under the shorter key of the first app version.
            short_key = row["game_key"].rsplit("|", 1)[0]
            errors = {m["fen"]: m for m in store.all_mistakes(con)
                      if m["game_key"] == short_key and m["fen"] in positions}

            st.divider()
            st.subheader(f"{row['colour']} against {row['opponent']} · {row['result']}"
                         + (f" · {row['date']}" if row["date"] else ""))
            left, right = st.columns([1.1, 1])
            with right:
                marks = {positions.index(fen): m for fen, m in errors.items()}
                if marks:
                    jump = st.selectbox(
                        "Jump to one of your mistakes", sorted(marks), index=None,
                        format_func=lambda i: f"Move {marks[i]['move_no']}: {marks[i]['played']} "
                                              f"(lost {marks[i]['drop']:.0f} points)",
                        key=f"jump-{row['id']}")
                    if jump is not None and st.session_state.get(f"jumped-{row['id']}") != jump:
                        st.session_state[f"ply-{row['id']}"] = jump
                        st.session_state[f"jumped-{row['id']}"] = jump
                else:
                    st.write("No mistakes found in this game.")
                ply = st.slider("Step through the game", 0, len(moves), key=f"ply-{row['id']}")
                st.write("Start position" if ply == 0 else f"Position after **{sans[ply - 1]}**")
                here = errors.get(positions[ply])
                if here is not None:
                    st.warning(f"Here you played **{here['played']}** and lost "
                               f"{here['drop']:.0f} points. Better was **{here['best']}** "
                               f"({here['tag'].lower()}).")
                elif ply < len(moves):
                    st.caption(f"Next move: {sans[ply]}")
            with left:
                arrows = []
                if here is not None:
                    shown = chess.Board(positions[ply])
                    better = shown.parse_san(here["best"])
                    arrows = [chess.svg.Arrow(better.from_square, better.to_square, color="#2e9e5b")]
                st.markdown(
                    board_image(positions[ply], row["colour"] == "Black", arrows,
                                moves[ply - 1].uci() if ply else ""),
                    unsafe_allow_html=True)

# ---------------------------------------------------------------- profile
if view == "Your mistakes":
    rows = store.all_mistakes(con)
    if not rows:
        st.info("Nothing here yet. Upload and analyse some games first.")
    else:
        df = pd.DataFrame([dict(r) for r in rows])
        c1, c2, c3 = st.columns(3)
        c1.metric("Mistakes found", len(df))
        c2.metric("Blunders", int((df["severity"] == "Blunder").sum()))
        c3.metric("Winning chances lost", f"{df['drop'].sum():.0f} pts")

        st.subheader("Where you lose the most")
        st.caption("Total winning chances lost, in percentage points, by game phase and error type.")
        pivot = df.pivot_table(index="tag", columns="phase", values="drop",
                               aggfunc="sum", fill_value=0)
        st.bar_chart(pivot, horizontal=True)

        st.subheader("All mistakes")
        table = df[["date", "opponent", "move_no", "colour", "played", "best",
                    "drop", "severity", "phase", "tag", "clock"]]
        st.dataframe(
            table.rename(columns={
                "date": "Date", "opponent": "Opponent", "move_no": "Move", "colour": "You played",
                "played": "Your move", "best": "Best move", "drop": "Chances lost",
                "severity": "Severity", "phase": "Phase", "tag": "Type", "clock": "Clock (s)"}),
            hide_index=True,
        )

# ------------------------------------------------------------------ train
COACH = "♟️"


def check_answer(puzzle, answer: str, hints: int) -> dict:
    """Score an answer, save it, and prepare what the coach says about it."""
    with open_engine() as engine:
        loss = analysis.score_attempt(puzzle["fen"], answer, puzzle["best"], engine, depth)
        refutation = analysis.continuation(puzzle["fen"], puzzle["played"], engine, depth)
        best_line = analysis.continuation(puzzle["fen"], puzzle["best"], engine, depth)
    label, correct = grade(loss)
    if answer == puzzle["played"]:
        label, correct = "Same as the game", False
    store.record_attempt(con, puzzle["id"], answer, correct, promote=hints < 2)
    return {
        "answer": answer, "loss": loss, "correct": correct, "grade": label,
        "coach": coach.explain(
            puzzle["fen"], puzzle["played"], puzzle["best"], puzzle["tag"], puzzle["phase"],
            refutation_line=refutation["line"], best_line=best_line["line"],
            reply_uci=refutation["reply"]),
    }


if view == "Train":
    state = st.session_state
    run = state.get("training")          # the active session, or None

    def start_session() -> None:
        chosen = session.plan(store.all_mistakes(con))
        state.training = {"ids": chosen["ids"], "pos": 0, "results": []}
        state.result = None
        state.hints = 0
        state.round = state.get("round", 0) + 1

    puzzle = None
    if run and run["pos"] < len(run["ids"]):
        puzzle = con.execute("SELECT * FROM mistakes WHERE id = ?",
                             (run["ids"][run["pos"]],)).fetchone()

    if puzzle is None:
        if run and run["results"]:       # a session has just been completed
            passed = sum(r["correct"] for r in run["results"])
            st.subheader(f"Session complete: {passed} of {len(run['results'])} passed")
            summary = pd.DataFrame(run["results"]).groupby("category").agg(
                Puzzles=("correct", "size"), Passed=("correct", "sum")).reset_index()
            st.dataframe(summary.rename(columns={"category": "Category"}), hide_index=True)
            st.caption("Puzzles you missed stay due and get priority in your next session.")

        preview = session.plan(store.all_mistakes(con))
        if not preview["ids"]:
            st.info("No puzzles to train on yet. Import some games first.")
        else:
            st.subheader(f"Your next session: {len(preview['ids'])} puzzles")
            st.write("The session takes the mistakes that are most worth fixing. Each category "
                     "gets puzzles in proportion to the winning chances it costs you, and within "
                     "a category the most expensive mistakes come first.")
            st.dataframe(pd.DataFrame(preview["table"]), hide_index=True, column_config={
                "Share of your losses": st.column_config.ProgressColumn(
                    format="%d%%", min_value=0, max_value=100)})
            if st.button("Start session", type="primary"):
                start_session()
                st.rerun()
    else:
        total = len(run["ids"])
        st.progress(run["pos"] / total,
                    text=f"Puzzle {run['pos'] + 1} of {total} · {session.category(puzzle)}")
        board = chess.Board(puzzle["fen"])
        flipped = board.turn == chess.BLACK
        left, right = st.columns([1.1, 1])

        with left:
            if state.result is None:
                answer = None
                uci = drag_board(puzzle["fen"], key=f"board-{puzzle['id']}-{state.round}",
                                 interactive=engine_ok, last_move=puzzle["last_move"] or "")
                if uci:
                    answer = board.san(chess.Move.from_uci(uci))
                st.caption("Drag a piece to move it, or click the piece and then the square. "
                           "Any sound move passes, not only the engine's first choice.")
                with st.expander("Choose a move from a list instead"):
                    options = sorted(board.san(m) for m in board.legal_moves)
                    picked = st.selectbox("Find a better move", options, index=None,
                                          placeholder="Choose a move…")
                    if st.button("Check", disabled=picked is None or not engine_ok):
                        answer = picked
                if answer and engine_ok:
                    with st.spinner("Checking your move…"):
                        state.result = check_answer(puzzle, answer, state.hints)
                    run["results"].append({"category": session.category(puzzle),
                                           "correct": state.result["correct"]})
                    st.rerun()
            else:
                best = board.parse_san(puzzle["best"])
                arrows = [chess.svg.Arrow(best.from_square, best.to_square, color="#2e9e5b")]
                mine = board.parse_san(state.result["answer"])
                if mine != best:
                    colour = "#d9a441" if state.result["correct"] else "#c94f4f"
                    arrows.append(chess.svg.Arrow(mine.from_square, mine.to_square, color=colour))
                st.markdown(board_image(puzzle["fen"], flipped, arrows, puzzle["last_move"] or ""),
                            unsafe_allow_html=True)
                st.caption("Green: the engine's move. Red or amber: yours. "
                           "Yellow squares: your opponent's last move.")

        with right:
            st.subheader(f"{puzzle['colour']} to move")
            st.write(f"Against **{puzzle['opponent']}**, move {puzzle['move_no']}, "
                     f"you played **{puzzle['played']}** and lost "
                     f"**{puzzle['drop']:.0f} points** of winning chances. Find a better move.")
            if puzzle["last_san"]:
                st.write(f"Your opponent just played **{puzzle['last_san']}**, highlighted on the board.")
            st.caption(f"{puzzle['phase']} · {puzzle['tag']} · review box {puzzle['box']} of 5")

            with st.chat_message("assistant", avatar=COACH):
                st.markdown(coach.ROUTINE.get(puzzle["phase"], coach.ROUTINE["Middlegame"]))
            if state.hints >= 1:
                with st.chat_message("assistant", avatar=COACH):
                    st.markdown("**What I see in this position:**\n"
                                + "\n".join(f"- {note}" for note in coach.observations(board)))
            if state.hints >= 2:
                with st.chat_message("assistant", avatar=COACH):
                    st.markdown(coach.nudge(board, board.parse_san(puzzle["best"])))

            if state.result is None:
                label = ["Give me a hint", "Give me a stronger hint", "No more hints"][state.hints]
                if st.button(label, disabled=state.hints >= 2):
                    state.hints += 1
                    st.rerun()
                if state.hints >= 2:
                    st.caption("With this much help, a correct answer stays in the same review box.")
            else:
                res = state.result
                move, lost, verdict = res["answer"], res["loss"], res["grade"]
                if verdict == "Excellent":
                    same = move == puzzle["best"]
                    st.success(f"**Excellent.** {move} is "
                               + ("the engine's choice." if same else
                                  f"as good as the engine's choice, {puzzle['best']}."))
                elif verdict == "Good":
                    st.success(f"**Good.** {move} gives up only {lost:.0f} points. "
                               f"The engine slightly prefers {puzzle['best']}.")
                elif verdict == "Playable":
                    st.info(f"**Playable.** {move} gives up {lost:.0f} points, which is below "
                            f"the level of a mistake, so it passes. {puzzle['best']} is stronger.")
                elif verdict == "Same as the game":
                    st.error("**That is the move you played in the game.** "
                             "It stays due for your next session.")
                else:
                    improved = puzzle["drop"] - lost
                    note = (f" It does improve on your game move by {improved:.0f} points."
                            if improved >= 5 else "")
                    show = st.warning if verdict == "Mistake" else st.error
                    show(f"**{verdict}.** {move} gives up {lost:.0f} points.{note} "
                         "It stays due for your next session.")
                talk = res["coach"]
                with st.chat_message("assistant", avatar=COACH):
                    st.markdown(talk["game"])
                    st.markdown(talk["best"])
                    st.markdown(f"**{talk['habit']}**")
                with st.expander(f"The theory: {talk['theory_title']}", expanded=True):
                    st.write(talk["theory"])
                    if talk["phase_note"]:
                        st.caption(talk["phase_note"])
                last = run["pos"] + 1 >= total
                if st.button("Finish session" if last else "Next puzzle", type="primary"):
                    run["pos"] += 1
                    state.result = None
                    state.hints = 0
                    state.round += 1
                    st.rerun()

# --------------------------------------------------------------- progress
if view == "Progress":
    game_rows = store.all_games(con)
    if not game_rows:
        st.info("Your archive is empty. Every game you analyse is saved here permanently.")
    else:
        games_df = pd.DataFrame([dict(r) for r in game_rows])
        games_df["game_no"] = range(1, len(games_df) + 1)
        window = min(10, len(games_df))
        games_df["trend"] = games_df["avg_loss"].rolling(window, min_periods=1).mean()

        recent = games_df.tail(window)
        earlier = games_df.iloc[:-window].tail(window)
        c1, c2, c3, c4 = st.columns(4)
        c1.metric("Games archived", len(games_df))
        c2.metric(
            f"Chances lost per move, last {window}", f"{recent['avg_loss'].mean():.2f}",
            delta=None if earlier.empty else f"{recent['avg_loss'].mean() - earlier['avg_loss'].mean():+.2f}",
            delta_color="inverse", help="Average winning chances you give away per move. Lower is better.")
        c3.metric(f"Blunders per game, last {window}", f"{recent['blunders'].mean():.1f}",
                  delta=None if earlier.empty else f"{recent['blunders'].mean() - earlier['blunders'].mean():+.1f}",
                  delta_color="inverse")
        c4.metric("Score", f"{100 * ((games_df['result'] == 'Win').sum() + 0.5 * (games_df['result'] == 'Draw').sum()) / len(games_df):.0f}%")

        st.subheader("Accuracy over time")
        st.caption(f"Winning chances lost per move, per game and as a {window}-game average. A falling line means you are improving.")
        st.line_chart(games_df.rename(columns={"avg_loss": "Per game", "trend": f"{window}-game average"}),
                      x="game_no", y=["Per game", f"{window}-game average"], x_label="Game", y_label="Chances lost per move")

        st.subheader("Mistakes and blunders per game")
        st.bar_chart(games_df.rename(columns={"mistakes": "Mistakes", "blunders": "Blunders"}),
                     x="game_no", y=["Mistakes", "Blunders"], x_label="Game", y_label="Count")

        days = store.attempts_by_day(con)
        if days:
            st.subheader("Training")
            days_df = pd.DataFrame([dict(r) for r in days])
            days_df["Solve rate (%)"] = 100 * days_df["correct"] / days_df["attempts"]
            st.line_chart(days_df, x="day", y="Solve rate (%)", x_label="Day")

        st.caption("The full list of games is under \"Your games\".")
