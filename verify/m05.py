"""Модуль 5. Дисперсия, ковариация, корреляция, неравенства."""
from itertools import combinations, product

from lib import F, MC, RUNS, check, math, mc, np, rng


def cov(pairs):
    """Точная ковариация по равновозможным парам."""
    n = len(pairs)
    return F(sum(x * y for x, y in pairs), n) - F(sum(x for x, _ in pairs), n) * F(sum(y for _, y in pairs), n)


@check("m05-p01", "перебор")
def die(s):
    return cov([(x, x) for x in range(1, s + 1)])


@check("m05-p02", "Монте-Карло")
def weighted(a, b, u, v):
    """X двузначная, Y нормальная: ответ не должен зависеть от вида распределения."""
    r = rng()
    x = r.choice([-1.0, 1.0], RUNS) * math.sqrt(u) + 7
    y = r.normal(-3, math.sqrt(v), RUNS)
    z = a * x - b * y
    return mc((z - (7 * a + 3 * b)) ** 2)


@check("m05-p03", "численно")
def portfolio(a, b, r):
    m = np.array([[a * a, float(F(r)) * a * b], [float(F(r)) * a * b, b * b]])
    w = np.ones(2)
    return math.sqrt(w @ m @ w)


@check("m05-p03", "Монте-Карло")
def portfolio_mc(a, b, r):
    """Проверяем саму сигму: средний квадрат, делённый на неё (дельта-метод не нужен, берём много данных)."""
    g, r = rng(), float(F(r))
    z = g.normal(size=(RUNS, 2))
    s = a * z[:, 0] + b * (r * z[:, 0] + math.sqrt(1 - r * r) * z[:, 1])
    var = float((s**2).mean())
    sd = math.sqrt(var)
    return MC(sd, float((s**2).std()) / math.sqrt(RUNS) / (2 * sd), RUNS)


@check("m05-p04", "численно")
def part(n):
    """Точные ковариации: сумму остальных кубиков накапливаем свёрткой."""
    rest = {0: F(1)}
    for _ in range(n - 1):
        new = {}
        for s, p in rest.items():
            for x in range(1, 7):
                new[s + x] = new.get(s + x, 0) + p / 6
        rest = new
    pts = [(x, x + s, p / 6) for x in range(1, 7) for s, p in rest.items()]

    def e(f):
        return sum(p * f(x, t) for x, t, p in pts)
    ex, et = e(lambda x, t: x), e(lambda x, t: t)
    return float(e(lambda x, t: x * t) - ex * et) / math.sqrt((e(lambda x, t: x * x) - ex**2) * (e(lambda x, t: t * t) - et**2))


@check("m05-p05", "дроби")
def chebyshev(m, s, d):
    """Граница достигается: значения m−d, m, m+d с дисперсией ровно s². Больше неё быть не может: d²·P ≤ s²."""
    tail = F(s * s, d * d)
    values = [(m - d, tail / 2), (m, 1 - tail), (m + d, tail / 2)]
    assert sum(p for _, p in values) == 1 and sum(x * p for x, p in values) == m
    assert sum((x - m) ** 2 * p for x, p in values) == s * s
    return sum(p for x, p in values if abs(x - m) >= d)


@check("m05-p06", "дроби")
def spades(n, a, k):
    """Идём по картам, храним распределение числа пик."""
    dist = {0: F(1)}
    for i in range(k):
        new = {}
        for t, p in dist.items():
            q = F(a - t, n - i)
            new[t + 1] = new.get(t + 1, 0) + p * q
            new[t] = new.get(t, 0) + p * (1 - q)
        dist = new
    mean = sum(t * p for t, p in dist.items())
    return sum((t - mean) ** 2 * p for t, p in dist.items())


@check("m05-p07", "дроби")
def hedge(a, b, r):
    """Вершина параболы по трём точкам, без производной."""
    def var(h):
        return F(a * a) - 2 * h * F(r) * a * b + h * h * b * b
    y0, y1, y2 = var(F(0)), var(F(1)), var(F(2))
    second = y2 - 2 * y1 + y0
    slope = (y1 - y0) - second / 2
    return -slope / second


@check("m05-p08", "перебор")
def big_small(s):
    return cov([(max(p), min(p)) for p in product(range(1, s + 1), repeat=2)])


@check("m05-boss", "численно")
def triple(a, b, **_):
    """Наименьшее r, при котором матрица корреляций не даёт отрицательных дисперсий."""
    a, b = float(F(a)), float(F(b))

    def ok(r):
        return np.linalg.det(np.array([[1, a, r], [a, 1, b], [r, b, 1]])) >= 0
    lo, hi = -1.0, a * b  # в середине определитель положителен
    for _ in range(80):
        mid = (lo + hi) / 2
        lo, hi = (lo, mid) if ok(mid) else (mid, hi)
    return hi
