"""Банк модуля 8. Оценки, проверки и регрессия на точных распределениях."""
from itertools import product

from lib import F, MC, RUNS, check, integ, math, mc, np, rng
from m07 import upper


@check("m08-b01", "перебор")
def fish(m, n, k):
    """Ищем размер пруда, при котором доли совпадают."""
    return next(N for N in range(m + n - k, 10_000) if F(m, N) == F(k, n))


@check("m08-b02", "Монте-Карло")
def biased(v, n):
    x = rng(82).normal(7, math.sqrt(v), (RUNS, n))
    return mc(((x - x.mean(axis=1, keepdims=True)) ** 2).mean(axis=1))


@check("m08-b03", "численно")
def no_failures(n, a):
    a, lo, hi = float(F(a)), 0.0, 1.0
    for _ in range(200):
        p = (lo + hi) / 2
        lo, hi = (p, hi) if (1 - p) ** n > a else (lo, p)
    return lo


@check("m08-b04", "численно")
def versions(a, b, n):
    """Разброс разности считаем по точному биномиальному распределению при общей частоте."""
    a, b = F(a), F(b)
    p = float((a + b) / 2)
    w = [math.comb(n, k) * p**k * (1 - p) ** (n - k) for k in range(n + 1)] if n < 900 else None
    var = math.fsum(q * (k / n - p) ** 2 for k, q in enumerate(w))
    return float(a - b) / math.sqrt(2 * var)


@check("m08-b05", "численно")
def detect(m, n, c, z, **_):
    m = float(F(m))
    x = (c / math.sqrt(n) - m) * math.sqrt(n)
    assert abs(x + z) < 1e-9
    return round(integ(lambda t: math.exp(-t * t / 2) / math.sqrt(2 * math.pi), x, x + 14), 4)


@check("m08-b06", "Монте-Карло")
def noisy(b, v, e):
    """Наклон по 200 большим выборкам."""
    g, out = rng(86), []
    for _ in range(200):
        x = g.normal(0, math.sqrt(v), 10_000)
        w, y = x + g.normal(0, math.sqrt(e), 10_000), b * x + g.normal(0, 1, 10_000)
        out.append(np.cov(w, y)[0, 1] / w.var(ddof=1))
    a = np.array(out)
    return MC(float(a.mean()), float(a.std(ddof=1) / math.sqrt(200)), 2_000_000)


@check("m08-b07", "численно")
def copies(t, k):
    """Строим данные с нужной t-статистикой и повторяем строки. Число степеней свободы считаем большим."""
    t = float(F(t))
    g, n = rng(87), 1000
    x = g.normal(size=n)
    x -= x.mean()
    e = g.normal(size=n)
    e -= e.mean()
    e -= x * (x @ e) / (x @ x)
    def stat(x, y):
        b = x @ y / (x @ x)
        r = y - b * x
        return b / math.sqrt(r @ r / x.size / (x @ x))
    y = e + t * math.sqrt(e @ e / n / (x @ x)) * x
    assert abs(stat(x, y) - t) < 1e-9
    return stat(np.tile(x, k), np.tile(y, k))


@check("m08-b08", "численно")
def laplace(n, k):
    like = lambda p: p**k * (1 - p) ** (n - k)
    return integ(lambda p: p * like(p), 0, 1) / integ(like, 0, 1)


@check("m08-b09", "численно")
def smallest(n):
    """Среднее как площадь под P(все больше x)."""
    return integ(lambda x: (1 - x) ** n, 0, 1)


@check("m08-b10", "перебор")
def poll(d):
    """Наименьшее n, при котором даже худшая доля укладывается в погрешность."""
    d = F(d)
    worst = max(F(k, 100) * (1 - F(k, 100)) for k in range(101))
    n = 1
    while 4 * worst / n > d * d:
        n += 1
    return n
