Stockfish 19, the "lite, single-threaded" WebAssembly build of
[stockfish.js](https://github.com/nmrugg/stockfish.js) by Nathan Rugg and Chess.com,
based on [Stockfish](https://github.com/official-stockfish/Stockfish). Licence: GPLv3
(https://github.com/nmrugg/stockfish.js/blob/master/Copying.txt); the source code is in
those two repositories.

The two files are copied unchanged from the npm package `stockfish` 19.0.1
(`bin/stockfish-19-lite-single.js` and `.wasm`). core.js loads them in a Web Worker.
To update: replace both files and change `STOCKFISH` in core.js.

sha256
ccb130d7ff29408531c47d859a49f91d59d4f482d05a53eb1a3231a4f624c91a  stockfish-19-lite-single.js
ee4f115bdb2d32cadf96cada104a05b5ec257d7ad6f57582190b49bc71f096de  stockfish-19-lite-single.wasm
