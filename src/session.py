"""Choose the puzzles for a training session.

A session spreads its puzzles over your error categories in proportion to how
many winning chances each category costs you. Within a category it takes the
most expensive mistakes first.
"""

from datetime import date

SESSION_SIZE = 10
MASTERED_BOX = 5      # puzzles in the last review box are left out


def category(mistake) -> str:
    return f"{mistake['phase']} · {mistake['tag']}"


def plan(mistakes: list, size: int = SESSION_SIZE, today: str | None = None) -> dict:
    """Return the chosen puzzle ids and a table explaining the choice.

    `mistakes` are rows or dicts with id, phase, tag, drop, box and due.
    """
    today = today or date.today().isoformat()

    # Weight of a category: its share of all winning chances you have lost.
    lost = {}
    for m in mistakes:
        lost[category(m)] = lost.get(category(m), 0.0) + m["drop"]
    total = sum(lost.values()) or 1.0

    # Candidates per category: not yet mastered; due puzzles first, then the costliest.
    pool = {}
    for m in mistakes:
        if m["box"] < MASTERED_BOX:
            pool.setdefault(category(m), []).append(m)
    for items in pool.values():
        items.sort(key=lambda m: (m["due"] > today, -m["drop"]))

    slots = min(size, sum(len(items) for items in pool.values()))
    pool_weight = sum(lost[c] for c in pool) or 1.0
    ideal = {c: slots * lost[c] / pool_weight for c in pool}
    quota = {c: min(int(ideal[c]), len(pool[c])) for c in pool}
    # Hand out the remaining slots to the categories furthest below their ideal share.
    while sum(quota.values()) < slots:
        open_cats = [c for c in pool if quota[c] < len(pool[c])]
        best = max(open_cats, key=lambda c: (ideal[c] - quota[c], lost[c]))
        quota[best] += 1

    chosen = [m for c in pool for m in pool[c][:quota[c]]]
    chosen.sort(key=lambda m: -m["drop"])       # start with the most expensive mistake

    table = [
        {"Category": c, "Share of your losses": round(100 * lost[c] / total),
         "Points lost": round(lost[c]), "Puzzles available": len(pool.get(c, [])),
         "In this session": quota.get(c, 0)}
        for c in sorted(lost, key=lambda c: -lost[c])
    ]
    return {"ids": [m["id"] for m in chosen], "table": table}
