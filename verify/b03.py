"""Банк модуля 3. Средние считаем перебором, рекурсией по состояниям или симуляцией."""
from functools import lru_cache
from itertools import combinations, permutations, product

from lib import F, RUNS, check, math, mc, np, rng


@check("m03-b01", "дроби")
def socks(n, k):
    """Распределение: j целых пар среди уцелевших 2n − k носков."""
    left, c = 2 * n - k, math.comb
    total = sum(c(n, j) * c(n - j, left - 2 * j) * 2 ** (left - 2 * j) * j for j in range(left // 2 + 1) if left - 2 * j <= n - j)
    return F(total, c(2 * n, left))


@check("m03-b02", "перебор")
def ropes(n, **_):
    """Все способы разбить концы на пары, кольца считаем обходом. Концы 2i и 2i+1 одной верёвки."""
    def pairings(ends):
        if not ends:
            yield {}
            return
        a, rest = ends[0], ends[1:]
        for i, b in enumerate(rest):
            for p in pairings(rest[:i] + rest[i + 1:]):
                yield {**p, a: b, b: a}
    loops = count = 0
    for p in pairings(list(range(2 * n))):
        count += 1
        seen = set()
        for s in range(0, 2 * n):
            if s in seen:
                continue
            loops += 1
            x = s
            while x not in seen:
                seen.update((x, p[x]))
                x = p[x] ^ 1
    return F(loops, count)


@check("m03-b03", "дроби")
def three(s):
    @lru_cache(None)
    def wait(seen):
        return F(0) if seen == 3 else (1 + F(s - seen, s) * wait(seen + 1)) / (1 - F(seen, s))
    return wait(0)


@check("m03-b04", "Монте-Карло")
def over(x):
    x = float(F(x))
    g = rng(34)
    total, count = np.zeros(RUNS), np.zeros(RUNS)
    live = np.arange(RUNS)
    while live.size:
        total[live] += g.random(live.size)
        count[live] += 1
        live = live[total[live] <= x]
    return mc(count)


@check("m03-b05", "перебор")
def gap(s):
    return F(sum(abs(a - b) for a, b in product(range(s), repeat=2)), s * s)


@check("m03-b06", "дроби")
def paid(s, m):
    """Итерации цены: V = среднее max(x, V − 1). Потом точная проверка."""
    v = F(s + 1, 2)
    for _ in range(400):
        v = F(round(sum(max(float(x), float(v) - 1) for x in range(1, s + 1)) / s * 10**14), 10**14)
    v = v.limit_denominator(1000)
    assert v == sum(max(F(x), v - 1) for x in range(1, s + 1)) / s
    assert sum(1 for x in range(1, s + 1) if x > v - 1) == m
    return v


@check("m03-b07", "перебор")
def records(n, **_):
    perms = list(permutations(range(n)))
    return F(sum(sum(1 for i in range(n) if p[i] == max(p[: i + 1])) for p in perms), len(perms))


@check("m03-b08", "Монте-Карло")
def couples(n):
    g, runs = rng(38), 1_000_000
    seat = np.argsort(g.random((runs, 2 * n)), axis=1)  # seat[i]: где сидит человек i, пары (2k, 2k+1)
    d = np.abs(seat[:, 0::2] - seat[:, 1::2])
    return mc(((d == 1) | (d == 2 * n - 1)).sum(axis=1))


@check("m03-b08", "перебор")
def couples_exact(n):
    pairs = list(combinations(range(2 * n), 2))
    return n * F(sum(1 for a, b in pairs if b - a in (1, 2 * n - 1)), len(pairs))


@check("m03-b09", "численно")
def twins(s):
    """Складываем хвосты: P(ещё не закончили после n бросков)."""
    total, p = 1.0, 1.0
    for _ in range(60 * s):
        total += p
        p *= 1 - 1 / s
    return total


@check("m03-b10", "дроби")
def until(s):
    """x = среднее по грани: грань плюс x, если игра не закончилась."""
    base = F(sum(range(1, s + 1)), s)
    return base / (1 - F(s - 1, s))


@check("m03-b10", "Монте-Карло")
def until_mc(s):
    g, runs = rng(310), 1_000_000
    total, live = np.zeros(runs), np.arange(runs)
    while live.size:
        x = g.integers(1, s + 1, live.size)
        total[live] += x
        live = live[x < s]
    return mc(total)
