"""Download a player's finished games from Chess.com or Lichess.

Both sites offer a public, read-only API for this. No password or login is
needed: a username is enough, because finished games are public.
"""

import requests

import analysis

HEADERS = {"User-Agent": "chess-coach (personal training app)"}
STANDARD_LICHESS = "ultraBullet,bullet,blitz,rapid,classical,correspondence"


class ImportError_(Exception):
    """A problem worth showing to the user as-is."""


def _get(url: str, **kwargs) -> requests.Response:
    try:
        response = requests.get(url, headers={**HEADERS, **kwargs.pop("headers", {})},
                                timeout=kwargs.pop("timeout", 60), **kwargs)
    except requests.RequestException as err:
        raise ImportError_(f"Could not reach the site. Check your internet connection. ({err})")
    if response.status_code == 404:
        raise ImportError_("No player with that username was found.")
    if response.status_code == 429:
        raise ImportError_("The site asks us to slow down. Wait a minute and try again.")
    if not response.ok:
        raise ImportError_(f"The site answered with error {response.status_code}.")
    return response


def _is_standard(game) -> bool:
    return game.headers.get("Variant", "Standard") in ("Standard", "standard")


def _when(game) -> str:
    h = game.headers
    return (h.get("UTCDate") or h.get("Date", "")) + " " + h.get("UTCTime", "")


def chesscom(username: str, limit: int, progress=None) -> list:
    """The player's most recent finished games on Chess.com, newest first."""
    name = username.strip().lower()
    archives = _get(f"https://api.chess.com/pub/player/{name}/games/archives").json()["archives"]
    games = []
    for done, url in enumerate(reversed(archives), start=1):      # newest month first
        month = [g for g in analysis.read_games(_get(url + "/pgn").text)
                 if _is_standard(g) and analysis.is_finished(g)]
        games += sorted(month, key=_when, reverse=True)
        if progress:
            progress(f"Downloaded {done} of {len(archives)} months, {len(games)} games so far")
        if len(games) >= limit:
            break
    return games[:limit]


def lichess(username: str, limit: int, progress=None) -> list:
    """The player's most recent finished games on Lichess, newest first."""
    if progress:
        progress("Downloading from Lichess…")
    response = _get(
        f"https://lichess.org/api/games/user/{username.strip()}",
        params={"max": limit, "clocks": "true", "opening": "true",
                "perfType": STANDARD_LICHESS, "finished": "true"},
        headers={"Accept": "application/x-chess-pgn"},
        timeout=300,
    )
    games = [g for g in analysis.read_games(response.text)
             if _is_standard(g) and analysis.is_finished(g)]
    return games[:limit]


def player_name(games: list, username: str) -> str | None:
    """The username exactly as the PGN spells it (sites differ in letter case)."""
    wanted = username.strip().lower()
    for game in games:
        for side in ("White", "Black"):
            if game.headers.get(side, "").lower() == wanted:
                return game.headers[side]
    return None
