import chess,chess.engine
SF="/home/user/sf/node_modules/stockfish/bin/stockfish-19-single.js"
def eng(hash=64):
    e=chess.engine.SimpleEngine.popen_uci(["node",SF],timeout=60)
    e.configure({"Hash":hash}); return e
