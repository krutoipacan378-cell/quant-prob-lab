"""Банк модуля 7. Ответ по ЦПТ это нормальный интеграл, рядом проверяем, что точное значение близко."""
from lib import F, MC, RUNS, check, integ, math, np, rng
from m07 import binom, upper


def pmf(n, p):
    """Биномиальное распределение целиком."""
    p = float(F(p))
    return [math.exp(math.lgamma(n + 1) - math.lgamma(k + 1) - math.lgamma(n - k + 1) + k * math.log(p) + (n - k) * math.log(1 - p)) for k in range(n + 1)]


@check("m07-b01", "численно")
def years(s, t, z, **_):
    s = float(F(s))
    days = 250 * t
    x = days * s / 250 / math.sqrt(days / 250)  # среднее и сигма суммы по дням
    assert abs(x - z) < 1e-9
    return round(upper(x), 4)


@check("m07-b02", "Монте-Карло")
def yearly(d, n):
    """Дни берём равномерными: форма распределения не важна."""
    d, g, runs = float(F(d)), rng(72), 1_000_000
    x = np.zeros(runs)
    for _ in range(n):
        x += (g.random(runs, dtype=np.float32) - 0.5) * math.sqrt(12) * d
    v = x**2
    sd = math.sqrt(v.mean())
    return MC(sd, float(v.std()) / math.sqrt(runs) / (2 * sd), runs)


@check("m07-b03", "численно")
def option(s, n):
    sd = s * math.sqrt(n)
    approx = integ(lambda x: x * math.exp(-x * x / 2 / sd**2) / (sd * math.sqrt(2 * math.pi)), 0, 14 * sd)
    exact = s * sum(binom(n, k) * max(0, 2 * k - n) for k in range(n + 1))  # каждый день плюс или минус s
    assert abs(exact / approx - 1) < 0.03
    return approx


@check("m07-b04", "численно")
def pi_points(d):
    """Площадь круга интегралом, потом разброс индикатора."""
    d = float(F(d))
    p = integ(lambda t: math.cos(t) ** 2, 0, math.pi / 2)  # четверть круга, x = sin t
    var = 16 * (p * (1 - p) ** 2 + (1 - p) * p**2)
    return var / d**2


@check("m07-b05", "численно")
def roulette(n, z, **_):
    exact = sum(pmf(n, F(18, 37))[n // 2 + 1:])
    approx = upper(n / 37 / math.sqrt(n))
    assert abs(exact - approx) < 0.012, (exact, approx)
    return round(approx, 4)


@check("m07-b06", "численно")
def rounding(n, k, **_):
    approx = 2 * upper(k / math.sqrt(n / 12))
    g, hits, runs = rng(76), 0, 20_000
    for _ in range(10):
        x = np.zeros(runs // 10)
        for _ in range(0, n, 100):
            x += g.random((100, runs // 10)).sum(axis=0) - 50
        hits += int((np.abs(x) > k).sum())
    assert abs(hits / runs - approx) < 0.016, (hits / runs, approx)
    return round(approx / 2, 4) * 2


@check("m07-b07", "численно")
def lognormal(s):
    s = float(F(s))
    return integ(lambda z: math.exp(s * z - z * z / 2) / math.sqrt(2 * math.pi), -14, 14)


@check("m07-b08", "численно")
def crowd(s, r):
    """Дисперсия среднего по ковариационной матрице; предел по двум размерам."""
    r = float(F(r))
    var = lambda n: float((s * s * (r * np.ones((n, n)) + (1 - r) * np.eye(n))).sum()) / n**2
    a, b = var(500), var(1000)
    return math.sqrt(2 * b - a)  # остаток убывает как 1/n


@check("m07-b09", "численно")
def seats(n, p, z, f):
    q = pmf(n, p)
    m = math.fsum(k * w for k, w in enumerate(q))
    sd = math.sqrt(math.fsum((k - m) ** 2 * w for k, w in enumerate(q)))
    ans = m + z * sd
    assert abs(math.fsum(q[: round(ans) + 1]) - float(f)) < 0.025
    return round(ans, 7)


@check("m07-b10", "численно")
def touch(n, a, z, **_):
    """Точно считаем путь с поглощением на уровне a, потом сравниваем с нормальной оценкой."""
    w = min(n, 1400)
    p = np.zeros(w + a + 1)  # места от −w до a
    p[w] = 1
    done = 0.0
    for _ in range(n):
        q = np.zeros_like(p)
        q[1:] += p[:-1] / 2
        q[:-1] += p[1:] / 2
        done += q[-1]
        q[-1] = 0
        p = q
    approx = 2 * upper(a / math.sqrt(n))
    assert abs(done - approx) < 0.005, (done, approx)
    return round(approx / 2, 4) * 2
