"""Модуль 5. Полная дисперсия, портфель, прогноз, границы хвостов."""
from itertools import combinations, product

from lib import F, MC, RUNS, check, math, mc, np, rng


def cov(pairs):
    """Точная ковариация по равновозможным парам."""
    n = len(pairs)
    return F(sum(x * y for x, y in pairs), n) - F(sum(x for x, _ in pairs), n) * F(sum(y for _, y in pairs), n)


@check("m05-p11", "дроби")
def coins_on_die(s):
    """Точное распределение числа орлов."""
    dist = {}
    for n in range(1, s + 1):
        for k in range(n + 1):
            dist[k] = dist.get(k, 0) + F(math.comb(n, k), 2**n * s)
    mean = sum(k * p for k, p in dist.items())
    return sum((k - mean) ** 2 * p for k, p in dist.items())


@check("m05-p12", "дроби")
def min_risk(a, b, r):
    """Вершина параболы по трём точкам, без производной."""
    def var(w):
        return w * w * a * a + (1 - w) ** 2 * b * b + 2 * w * (1 - w) * F(r) * a * b
    y0, y1, y2 = var(F(0)), var(F(1)), var(F(2))
    second = y2 - 2 * y1 + y0
    return -((y1 - y0) - second / 2) / second


@check("m05-p13", "численно")
def all_against_all(n):
    """Наименьшее r, при котором у матрицы корреляций нет отрицательных собственных чисел."""
    lo, hi = -1.0, 0.0
    for _ in range(60):
        mid = (lo + hi) / 2
        good = np.linalg.eigvalsh(np.full((n, n), mid) + (1 - mid) * np.eye(n))[0] >= 0
        lo, hi = (lo, mid) if good else (mid, hi)
    return hi


@check("m05-p14", "перебор")
def head_pairs(n):
    x = np.arange(2**n)
    y = x & (x >> 1)
    cnt = sum((y >> i) & 1 for i in range(n))
    return F(int((cnt**2).sum()), 2**n) - F(int(cnt.sum()), 2**n) ** 2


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


@check("m05-p16", "численно")
def no_profit_day(m, s):
    """Сверху: P(X ≤ 0) ≤ E(X − m − t)² / (m + t)², берём лучшее t. Снизу: пример из двух значений."""
    t = np.linspace(0, 200, 2_000_001)
    upper = float(((s * s + t * t) / (m + t) ** 2).min())
    p = F(s * s, s * s + m * m)
    big = F(s * s + m * m, m)
    assert (1 - p) * big == m and (1 - p) * big**2 - m * m == s * s
    assert abs(upper - float(p)) < 1e-6
    return upper


@check("m05-p17", "численно")
def analyst(m, u, v, x):
    """Апостериорное среднее на сетке."""
    g = np.linspace(m - 12 * math.sqrt(u), m + 12 * math.sqrt(u), 200_001)
    w = np.exp(-((g - m) ** 2) / (2 * u) - (x - g) ** 2 / (2 * v))
    return float((g * w).sum() / w.sum())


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

