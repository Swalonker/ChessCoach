# How a plans course is written

A plans course teaches one pawn structure: what the pawns give each side, the plans that follow from
that, a famous game, a test, and the same position against the bot and in your own games. It is
played on a board, page by page. The model is `iqp.mjs` (the isolated pawn): read it first.

    node tools/build_plans.mjs                    every course, with every check but the engine
    node tools/build_plans.mjs carlsbad --engine 16 --jobs 2

`tools/plans/<id>.mjs` becomes `courses/plans/<id>.json` and its line in `courses/plans/index.json`.
The page `/middlegame/plan-<id>`, its share picture and its tile on `/middlegame/plans` follow from
the index (`tools/pages.mjs`): after a new course run `build_pages.mjs`, `share_pictures.mjs`,
`build_pages.mjs`. The fields of a page are explained at the top of `tools/lessons.mjs` (shared with
the tactics courses) and of `tools/build_plans.mjs` (what only a plans page has).

## The five steps

| step    | chapters | what it is |
|---------|----------|------------|
| `pawns` | one, 12 to 14 pages | Read the pawns. From the opening the reader plays to the moment the structure stands. Then the pieces fade (`more: { bare: true }`) and the pawns are read: the weak pawn or the chain, the squares no pawn can win back (`control`), the open and half-open files, where the pieces stood in the counted games (`where`), who wants trades, the pawn break with its score on the arrow. The name of the structure comes last, with the books. The last page: three questions to keep. |
| `plans` | three to five, 4 to 11 pages each | One plan per chapter, from real games. One chapter from the other side of the board. One chapter of mistakes to punish: the other side plays the wrong plan and the reader collects. Every chapter ends with a page "In your own games". |
| `game`  | one or two | A famous game per side, move by move, with questions only where Stockfish agrees with the move that was played. |
| `test`  | one, 8 or 9 pages | Positions the course has not shown, both colours, and among them the look-alikes where the plan does not work. |
| play    | no chapter | `about.play`: positions to play out against the bot. `about.plan`: the pawn moves that "your games" looks for. |

The order inside a chapter is always the same: the cause first (what the pawns allow), then the reader
works the move out, then its name, then the same idea in a position he has not seen.

## Words

- At most 175 characters for `say`, `yes`, `no` and every answer to a wrong move, 34 for `head`,
  16 for an answer button. The build fails beyond that. On a small phone (360x640) the words stand
  under the board above the buttons: a text that wraps to a line too many is shortened, not shrunk.
- Everything the coach says is also drawn: an arrow, a ring, a tinted line, a heat map. Dashed means
  blocked or only possible. A reader should guess the sentence from the picture.
- The idea first, its name after. No sentence that only announces the next one. No em-dashes.
- Every wrong answer gets a reason that helps to find the right one, never the bare solution.
- A `pick` question has two answers.
- Say "you" and "your" for the side the reader plays. Plain words: "small pieces" for bishops and
  knights, "lonely pawn" before "isolated pawn".
- Every statement about the board is checked on the board: count the attackers and guards again,
  follow every line. `check: ["open c", "hole d5 b"]` makes the build test facts about the pawns.

## Numbers, games and books

- Numbers come from `tools/plancount/counted.json` only: 1,775,456 rated Lichess games of June 2024
  (CC0), both players 2000 or more, three minutes or more. For each structure and owner: games, the
  owner's score, openings, where each kind of piece stood (move 10 to 30, shares of a thousand), every
  pawn move with its share and the score with and without it, and the score by what was left at move
  25. Write the numbers a course uses, with what they count, into the top comment of its file.
- Positions come from those games: `tools/plancount/mine.mjs` finds the moments where a move of the
  plan was played and Stockfish calls it clearly best (`--worse` finds the mistakes and the one answer
  that punishes them). Link the game as `[[https://lichess.org/<id>|a Panov game]]`.
- A famous game: its moves are facts and may be compared with any database; every word is our own.
  Not one of the twelve games of the book "What Do I Do Now?" (`courses/book-plan.json`), because a
  course and a book must not repeat each other. Say in the top comment where the moves were checked.
- A book is named inside the coach's sentence as `[[book-nimzowitsch:157|My System]]`, and only after
  reading that chapter in `courses/book-*.json`: the link opens the book there.
- Never copy sentences from a modern book, a paid course or a database's notes.

## The engine

`--engine 16` lets Stockfish look at every move the reader is asked to find. The move must be within
40 centipawns of its first choice, or the build fails. Where another move is as good, give it in
`also` with its own sentence. `soft: true` is for a question of ideas, where the words for other
moves do not call them bad. Where the engine disagrees with a move of a famous game, show the move
without a question, and either say what the engine prefers or stay silent about it.

## Before it is shown

1. `node tools/build_plans.mjs <id> --engine 16` ends with "all good".
2. Every page is opened and answered in a browser at 390x664 and 360x640 (touch), and at 1280x800:
   no error, the words never under the buttons, no page wider than the screen. Wrong answers too.
3. The pictures are looked at, page by page: the arrows say what the words say.
4. `node tools/build_site.mjs /tmp/site` and `node tools/check_site.mjs /tmp/site` pass.

## A new structure

Its pawns go into `SHAPES` in `planshape.js`, seen from the side that gives it its name. The site and
the counting share that definition, so the numbers are about exactly what the page shows: after a
change to a shape, count again (`tools/plancount/count.mjs`, its top comment says how).
