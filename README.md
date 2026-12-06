# Chess Coach

Upload your finished games, see where you throw away winning chances, and train on your own mistakes.

**Headline result:** _to be filled in once the blunder model is estimated._

## What it does

1. **Import.** Enter your Chess.com or Lichess username and the app downloads your most recent finished games through the sites' public APIs. No login is needed. Uploading PGN files works too.
2. **Analyse.** Stockfish evaluates every position. A move counts as a mistake when it costs at least 10 percentage points of winning chances, and as a blunder from 20.
3. **Profile.** Mistakes are grouped by game phase and error type, weighted by the winning chances they cost.
4. **Train.** Each mistake becomes a puzzle: the position before your move, and the task of finding something better. You answer by dragging a piece on the board. Answers are graded by the winning chances they give up, not by matching the engine: up to 2 points is Excellent, up to 5 is Good, under 10 is Playable, and all three pass. Puzzles you miss return the same day; puzzles you solve return after 1, 3, 7 and 14 days.
   - **Sessions.** Training runs in sessions of 10 puzzles. Each error category (game phase and error type) gets puzzles in proportion to the winning chances it has cost you, and within a category the most expensive mistakes come first. A summary by category closes the session.
   - **The coach** sits next to the board. Before you move it gives a short thinking checklist for the game phase. On request it gives two levels of hint: first what it sees in the position (threats, loose pieces, pins), then the type of the best move. After your answer it explains what your game move allowed, why the engine's move works, and the theory behind that kind of mistake.
5. **Your games.** A list of every archived game with site, opponent, result and a link to the original. Click a game to replay it move by move, with your mistakes marked and the better move drawn on the board.
6. **Progress.** Every analysed game is archived with its full PGN and summary statistics. The Progress tab charts the winning chances you lose per move, your mistakes and blunders per game, and your training solve rate over time.

Everything is stored in `data/coach.db`, a single SQLite file. It survives restarts; back it up by copying that file. Games already in the archive are skipped on re-upload.

## Website version

The `docs/` folder holds a second version of Chess Coach that runs entirely in the browser: Stockfish as WebAssembly, the analysis, the coach, the player profile and the multi-move puzzles. It needs no Python and no server, so it can be hosted for free as a static site.

**Publish it with GitHub Pages**

1. On GitHub, open the repository's **Settings → Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**, then the branch that contains `docs/` and the folder **/docs**. Save.
3. After a minute the site is live at `https://<your-username>.github.io/ChessCoach/`.

**Use your own domain (optional)**

1. In **Settings → Pages → Custom domain**, enter the domain and save.
2. At your domain registrar, add the DNS records GitHub lists for that domain: A records for the bare domain, a CNAME record for `www`.
3. When the DNS check passes, tick **Enforce HTTPS**.

**What differs from the Python app**

- Your archive is stored in the browser you use (IndexedDB). It does not sync between devices, and clearing the browser's site data removes it.
- Import by username asks Chess.com and Lichess directly from the page.
- The engine is Stockfish 10 through [stockfish.js](https://github.com/nmrugg/stockfish.js) (GPLv3), loaded from a public CDN.

To try it locally, serve the folder, for example `python -m http.server --directory docs`, and open `http://localhost:8000`.

## Fair play

This tool analyses finished games only. Games without a final result are rejected, there is no way to enter a live position, and nothing in the app runs during a game. Engine help during a game against a human is cheating under the rules of every major site and of FIDE.

## Quick start

```bash
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
streamlit run app.py
```

You also need the Stockfish engine:

| System | Install |
|---|---|
| macOS | `brew install stockfish` |
| Ubuntu / Debian | `sudo apt install stockfish` |
| Windows | Download from [stockfishchess.org](https://stockfishchess.org/download/), unzip, and set `STOCKFISH_PATH` to the `.exe` |

On Windows, set the path before starting the app:

```powershell
$env:STOCKFISH_PATH = "C:\path\to\stockfish.exe"
streamlit run app.py
```

Try it first with `data/sample.pgn` and pick `SamplePlayer`.

## Project structure

```
chess-coach/
├── app.py             # Streamlit interface: upload, profile, train
├── src/
│   ├── analysis.py    # engine evaluation, mistake detection, tagging
│   ├── session.py     # picks the puzzles for a training session, weighted by category
│   ├── importer.py    # game download from Chess.com and Lichess
│   ├── coach.py       # rule-based coach: checklists, hints, explanations, theory
│   ├── board.py       # drag-and-drop board (Streamlit component)
│   ├── board_component/index.html
│   └── store.py       # SQLite storage: game archive, mistakes, spaced repetition
├── data/
│   └── sample.pgn     # three short games for testing
├── requirements.txt
├── packages.txt       # system package (Stockfish) for Streamlit Community Cloud
└── README.md
```

## Method

**Winning chances.** Engine scores in centipawns are converted to a win probability with the logistic curve Lichess uses:

$$W(cp) = 50 + 50\left(\frac{2}{1 + e^{-0.00368\,cp}} - 1\right)$$

A one-pawn advantage is worth roughly 59%, and the curve flattens for large advantages. Hence losing a pawn in an equal position counts for more than losing one when you are already a queen up.

**Accuracy.** The progress measure is the average winning chances lost per move in a game. A value of 2 means you give away two percentage points per move on average. Lower is better.

**Error types.** The tags are heuristics: `Missed mate`, `Allowed mate`, `Lost material` (the opponent's best reply is a capture), `Missed tactic` (the best move was a capture or check) and `Positional / other`.

## Roadmap

- [x] Upload, analysis, mistake list, puzzle mode
- [x] Game archive and progress tracking
- [x] Import by username from Chess.com and Lichess
- [x] Drag-and-drop board
- [x] Weighted 10-puzzle training sessions
- [x] Rule-based coach with graded hints and theory
- [ ] Blunder model: logit with player fixed effects on clock time, phase and previous result (tilt)
- [ ] Matching puzzles from the Lichess puzzle database, by weak theme
- [ ] Gradient boosting comparison for blunder probability
- [ ] LLM layer on the coach: a local model that phrases the same engine facts conversationally and answers follow-up questions
- [ ] Sparring mode against a local engine with live hints

## Limitations

- Error tags are rough. `Lost material` also fires on some even trades.
- Analysis depth is fixed per run. Depth 12 is fast and misses some deep tactics.
- One player profile per database.
- The coach is rule-based. It states facts it can verify on the board (threats, loose pieces, pins, engine lines) and cannot discuss long-term plans.
- Dragging a pawn to the last rank always promotes to a queen. Use the move list for an underpromotion.
