"""Модуль 4. Распределения."""
from itertools import product

from lib import F, MC, RUNS, check, integ, math, mc, np, rng


@check("m04-p01", "перебор")
def heads(n, k):
    return F(sum(1 for s in product((0, 1), repeat=n) if sum(s) == k), 2**n)


@check("m04-p02", "дроби")
def series(p):
    p = F(p)

    def win(a, b):
        if a == 2 or b == 2:
            return F(a == 2)
        return p * win(a + 1, b) + (1 - p) * win(a, b + 1)
    return win(0, 0)


@check("m04-p03", "Монте-Карло")
def trades(l, t):
    """Честный поток: складываем случайные промежутки и смотрим, успела ли вторая сделка."""
    gaps = rng().exponential(60 / l, (RUNS, 2))
    return mc(gaps.sum(axis=1) <= t)


@check("m04-p03", "численно")
def trades_exact(l, t):
    m = l * t / 60
    return sum(math.exp(-m) * m**k / math.factorial(k) for k in range(2, 80))


@check("m04-p04", "Монте-Карло")
def servers(a, b):
    r = rng()
    return mc(np.minimum(r.exponential(a, RUNS), r.exponential(b, RUNS)))


@check("m04-p05", "Монте-Карло")
def meeting(w):
    x = rng().random((RUNS, 2)) * 60
    return mc(abs(x[:, 0] - x[:, 1]) <= w)


@check("m04-p06", "Монте-Карло")
def spread(n, d):
    x = rng().random((RUNS, n)) * d
    return mc(x.max(axis=1) - x.min(axis=1))


@check("m04-p06", "численно")
def spread_exact(n, d):
    """Сумма хвостов: P(max > x) минус P(min > x)."""
    return d * integ(lambda x: (1 - x**n) - (1 - x) ** n, 0, 1)


@check("m04-p07", "Монте-Карло")
def stocks(a, b, s, t, **_):
    r = rng()
    return mc(r.normal(b, t, RUNS) > r.normal(a, s, RUNS))


@check("m04-p08", "Монте-Карло")
def buses(m):
    """Много остановок по 60 средних промежутков; смотрим промежуток, накрывший случайный момент из середины."""
    r = rng()
    parts = []
    for _ in range(12):
        n = 100_000
        t = r.exponential(m, (n, 90)).cumsum(axis=1)
        me = r.uniform(20 * m, 40 * m, n)[:, None]
        after = np.where(t > me, t, np.inf).min(axis=1)
        before = np.where(t <= me, t, 0).max(axis=1)
        parts.append(after - before)
    return mc(np.concatenate(parts))


@check("m04-boss", "Монте-Карло")
def stick(c):
    x = np.sort(rng().random((RUNS, c)), axis=1)
    parts = np.diff(x, axis=1, prepend=0, append=1)
    return mc(parts.max(axis=1) < 1 - parts.max(axis=1))
