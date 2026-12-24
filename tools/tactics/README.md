# How a tactics course is written

One file per tactic: `tools/tactics/<id>.mjs`. `node tools/build_tactics.mjs <id>` checks it and
writes `courses/tactics/<id>.json`, which `tacticread.js` shows one board page at a time. The fields
of a page are at the top of `tools/lessons.mjs`; `discovered.mjs` is the model.

## What it has to do

- It is a course, not a set of puzzles. After it you see the tactic coming in your own games, also in a
  position you never studied: you know where it comes from, so you do not have to remember moves.
- **The cause first, then the move, then its name.** What do both sides want here? Which piece has one job
  too many, which line opens, which square is guarded only once? Ask for the move when the reader can
  work it out from that. Give the thing its name afterwards.
- Every tactic has its own cause. Do not open with the one of another course.
- The reader learns with the eyes. Whatever the coach says is on the board as well: an arrow, a ring, a
  lane. One look at the board should give the idea away before the words are read.

## The steps

1. **The theory** (9 to 11 pages). The cause in the smallest position that shows it, worked out by the
   reader; the name; what the old books call it; the same thing in a position where it fails, and why;
   where on the board it happens most (a counted heat map, if the count says something); three questions
   to keep.
2. **Openings** (3 or 4 chapters of 9 to 13 pages), openings in which the counts say the tactic
   really arises. Each chapter: the plan of both sides, so that the reader understands why the pieces
   stand where they stand; the natural move that allows the tactic; the reader finds it; what the best
   defence is; the board turned round ("Now you are Black": how do you avoid it, or use it?); one small
   difference that turns the answer over; a real game from Lichess; and last "In your own games": *pay
   attention when ...*. At least one chapter where the reader plays White after 1.e4 and one for Black,
   his own openings if the counts allow: the Accelerated Dragon against 1.e4, the Nimzo-Indian and the
   Queen's Gambit Declined against 1.d4.
   A tactic that belongs to the ending has "Endings" here: `names: { openings: "Endings" }`.
3. **Classic** (5 to 8 pages): one famous game where it decided things. The reader plays the key moves.
4. **Test** (6 to 8 pages): positions the reader has not seen. At least two look-alikes where it does *not* work,
   one from each side of the board, one the reader builds in two moves.

About 45 to 65 pages in all. A page that says nothing new goes out.

## Words

- At most 175 characters a bubble, 34 a heading, 16 an answer button. Short sentences, spoken to one
  person, plain English, British spelling (defence, centre). No dashes as punctuation, no exclamation
  marks to cheer, no "well done", no "correct".
- `yes` tells what the move did and what it means; it does not repeat the question. `no` gives the
  reason why that move fails, a thing you can see, and never names the right move. The words under `"*"`
  have to be true for every other legal move, so make them point at the cause. Give the two or three most
  tempting wrong moves their own words.
- No sentence that says what the reader can see anyway ("here is a board with ...").
- A heading says something ("The pawn that nobody guards"), it is not a label ("Position 3"). The same heading only once in
  a course, apart from "Now you are Black/White" and "In your own games".
- Black's moves in the text have three dots: ...Nxe4, 10...Nxe4.
- A bit of an academic air, never academic: the reason, a count, an old master who said it. A book is named
  inside the sentence, and its name opens it: `[[book-nimzowitsch:92|My System]]`. A real game or an
  article: `[[https://lichess.org/abcdefgh#20|a game on Lichess]]`. Two to five books in a course are plenty.

## What must be true

- Read the passage before you name a book; the words are ours, never a quotation of a translation that is
  still protected (My System), and nothing from modern books, Chessable or ChessBase.
- A number is counted, and the comment at the top of the file says from what and how.
- Names, places and years of games come from a source (the books here, tools/masters/games.pgn, an
  encyclopaedia), named in that comment. No author, degree or expert that is not there.
- `--engine 16` lets Stockfish look at every move that is asked. A second move that is nearly as good goes
  into `also` with words of its own, or the position is changed. A line shows the best defence, or says why
  the natural one fails. "Wins a piece" is true at the end of the best line, not only of the pretty one.
- `soft: true` only for a question of ideas, where other moves are fine too; then the words may not call them bad.

## Before anyone sees it

Every page opened and answered on a phone (390x664 and 360x640) and on a computer (1280x800): the words
are never under the buttons, the drawing says the same as the words, nothing is told twice, the wrong moves
get true answers. Then read it once more from page 1 as somebody who does not know the tactic.
