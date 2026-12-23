"""Банк модуля 1. Всё пересчитываем перебором на настоящих объектах."""
from functools import lru_cache
from itertools import combinations, permutations, product

from lib import F, check, math


@check("m01-b01", "перебор")
def quarrel(n):
    """Место гостя 0 закреплено: повороты сняты. В ссоре гости 0 и 1."""
    return sum(1 for p in permutations(range(1, n)) if p[0] != 1 and p[-1] != 1)


@check("m01-b02", "перебор")
def letters(n, d):
    assert d == sum(1 for p in permutations(range(n - 1)) if all(i != x for i, x in enumerate(p)))
    return sum(1 for p in permutations(range(n)) if sum(i == x for i, x in enumerate(p)) == 1)


@check("m01-b03", "перебор")
def rising(s, k):
    return sum(1 for t in product(range(s), repeat=k) if all(a <= b for a, b in zip(t, t[1:])))


def tilings(n, h=3):
    """Кладём костяшки по клеткам, маска занятых клеток вперёд."""
    @lru_cache(None)
    def go(cell, mask):
        if cell == n * h:
            return int(mask == 0)
        if mask & 1:
            return go(cell + 1, mask >> 1)
        total = 0
        if cell % h < h - 1 and not mask & 2:
            total += go(cell + 1, (mask | 2) >> 1)
        if cell // h < n - 1:
            total += go(cell + 1, (mask | 1 << h) >> 1)
        return total
    return go(0, 0)


@check("m01-b04", "перебор")
def domino(n, a, b):
    assert (tilings(n - 2), tilings(n - 4)) == (a, b)
    return tilings(n)


@check("m01-b05", "перебор")
def queue(a, b):
    good = total = 0
    for tens in combinations(range(a + b), b):
        total += 1
        cash, ok = 0, True
        for i in range(a + b):
            cash += -1 if i in tens else 1
            ok &= cash >= 0
        good += ok
    return F(good, total)


@check("m01-b06", "перебор")
def crossings(n):
    diag = [(i, j) for i, j in combinations(range(n), 2) if j - i not in (1, n - 1)]
    return sum(1 for (a, b), (c, d) in combinations(diag, 2) if a < c < b < d or c < a < d < b)


@check("m01-b07", "перебор")
def team(n):
    return sum(bin(m).count("1") * (bin(m).count("1") - 1) for m in range(1 << n))


@check("m01-b08", "перебор")
def gifts(n):
    return sum(1 for t in product(range(3), repeat=n) if len(set(t)) == 3)


@check("m01-b09", "перебор")
def stairs(n, a, b, c):
    ways = lambda m: sum(1 for k in range(m + 1) for t in product((1, 2, 3), repeat=k) if sum(t) == m) if m < 9 else None
    f = [1]
    for m in range(1, n + 1):
        f.append(sum(f[max(0, m - 3):m]))
        assert ways(m) in (None, f[m])
    assert (f[n - 1], f[n - 2], f[n - 3]) == (a, b, c)
    return f[n]


@check("m01-b10", "перебор")
def cube(k):
    """Группа поворотов из двух порождающих; считаем классы раскрасок."""
    gens = [(0, 1, 4, 5, 3, 2), (4, 5, 2, 3, 1, 0)]  # грани: ±x, ±y, ±z; повороты вокруг x и y
    group = {tuple(range(6))}
    while True:
        new = {tuple(g[i] for i in h) for g in gens for h in group} | group
        if new == group:
            break
        group = new
    assert len(group) == 24
    return len({min(tuple(c[i] for i in g) for g in group) for c in product(range(k), repeat=6)})
