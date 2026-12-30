# How "Think Like an Engine" was measured

The book (`tools/courses/47-book-engine.txt`) gives counts and engine verdicts. These are the scripts behind them.
They are kept for checking the text later. The site does not use them.

Engine: Stockfish 19 (npm `stockfish` 19.0.2, single thread), driven by `eng.py`. Python needs `chess` and `pyarrow`.
Games: Caissabase as published on Hugging Face (`mapama247/chess_games_caissabase`, 4.8 million games), saved as
`n0.parquet` to `n4.parquet` with a column `m` (moves in SAN, no numbers) and `r` (result). The files are not in this repository.

| Script | What it measures | Where in the book |
|---|---|---|
| `exp1.py`, `st1.py` | 400 random positions, depth 1 to 18: length of the list, changes of mind, how many good moves, quiet or loud | chapters 2, 3, 12, 15, 16 |
| `exp2.py`, `st2.py` | 160 whole games: big mistakes (two pawns or more in an open game), what punished them, how often a mistake came right back | chapters 4, 7, 13, 14 |
| `thr2.py` | the same mistakes, one move earlier, with a free move for the other side | chapter 7 |
| `exp3.py` | 2,400 games stopped after move 24, verdict against result | chapter 8 |
| `kn.py` | one knight on twelve squares | chapter 10 |
| `iqp.py` | 560 positions with an isolated d-pawn, full board and few pieces | chapter 11 |
| `mine3.py` | quiet positions with one best move, used for puzzles | puzzles |
| `chkbook.py` | reads the finished book: `0` checks that every line and side line is legal, `16` also gives the engine's verdict on every move | all |

A new run draws other random games, so the counts move by a few points.
