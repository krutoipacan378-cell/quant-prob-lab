"""Модуль 1. Комбинаторика. Всё считается перебором или пошаговой раздачей, без формул из решений."""
from functools import lru_cache
from itertools import combinations, product

from lib import F, RUNS, check, mc, np, rng


@check("m01-p11", "перебор")
def apart(a, b, c):
    @lru_cache(None)
    def go(x, y, z, red):
        if x == y == z == 0:
            return 1
        return (go(x - 1, y, z, True) if x and not red else 0) + (go(x, y - 1, z, False) if y else 0) + (go(x, y, z - 1, False) if z else 0)
    return go(a, b, c, False)


@check("m01-p12", "перебор")
def coins(n, k, m):
    return sum(1 for s in product(range(m + 1), repeat=k) if sum(s) == n)


@check("m01-p03", "перебор")
def equation(n, k, m):
    return sum(1 for s in product(range(m, n + 1), repeat=k) if sum(s) == n)


@check("m01-p04", "перебор")
def coprime(n, **_):
    return sum(1 for x in range(1, n + 1) if x % 2 and x % 3 and x % 5)


@check("m01-p05", "перебор")
def no_two_heads(n, **_):
    return sum(1 for s in product("ОР", repeat=n) if "ОО" not in "".join(s))


@check("m01-p06", "перебор")
def squares(n):
    row = [1]
    for _ in range(n):
        row = [x + y for x, y in zip([0] + row, row + [0])]
    return sum(x * x for x in row)


@check("m01-p07", "перебор")
def city(a, b, c, d):
    count = 0
    for ups in combinations(range(a + b), b):
        x = y = 0
        ok = True
        for i in range(a + b):
            if i in ups:
                y += 1
            else:
                x += 1
            ok &= (x, y) != (c, d)
        count += ok
    return count


@check("m01-p08", "перебор")
def pairs(m):
    def go(people):
        if not people:
            return 1
        return sum(go(people[1:i] + people[i + 1:]) for i in range(1, len(people)))
    return go(tuple(range(2 * m)))


@check("m01-boss", "перебор")
def ballot(a, b):
    good = total = 0
    for forb in combinations(range(a + b), b):
        lead, ok = 0, True
        for i in range(a + b):
            lead += -1 if i in forb else 1
            ok &= lead > 0
        good += ok
        total += 1
    return F(good, total)


@check("m01-boss", "Монте-Карло")
def ballot_mc(a, b):
    votes = np.tile(np.array([1] * a + [-1] * b, dtype=np.int8), (RUNS // 2, 1))
    rng().permuted(votes, axis=1, out=votes)
    return mc((votes.cumsum(axis=1) > 0).all(axis=1))
