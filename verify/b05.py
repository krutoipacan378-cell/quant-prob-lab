"""Банк модуля 5. Дисперсии и корреляции пересчитываем перебором, интегралом или подбором."""
from itertools import permutations, product

from lib import F, RUNS, check, integ, math, mc, np, rng


def argmin(f, lo, hi):
    for _ in range(300):
        a, b = lo + (hi - lo) / 3, hi - (hi - lo) / 3
        lo, hi = (a, hi) if f(a) > f(b) else (lo, b)
    return (lo + hi) / 2


@check("m05-b01", "дроби")
def hats(n):
    """Распределение числа совпадений через беспорядки, а их число рекурсией."""
    d = [1, 0]
    while len(d) <= n:
        d.append((len(d) - 1) * (d[-1] + d[-2]))
    if n <= 7:
        assert d[n] == sum(1 for p in permutations(range(n)) if all(i != x for i, x in enumerate(p)))
    p = [F(math.comb(n, k) * d[n - k], math.factorial(n)) for k in range(n + 1)]
    assert sum(p) == 1
    m = sum(k * q for k, q in enumerate(p))
    return sum(k * k * q for k, q in enumerate(p)) - m * m


@check("m05-b02", "дроби")
def spreads(a, b):
    """Строим пару с такими дисперсиями: X = U + V, Y = U − V, U и V независимы."""
    u, v = F(a, 4), F(b, 4)  # X + Y = 2U, X − Y = 2V
    var, cov = u + v, u - v
    return cov / var


@check("m05-b03", "численно")
def compound(l, m, s):
    """Складываем по числу сделок моменты суммы."""
    p = [math.exp(-l + n * math.log(l) - math.lgamma(n + 1)) for n in range(200)]
    e1 = math.fsum(q * n * m for n, q in enumerate(p))
    e2 = math.fsum(q * (n * s * s + (n * m) ** 2) for n, q in enumerate(p))
    return e2 - e1 * e1


@check("m05-b04", "численно")
def leftover(s, r):
    r = float(F(r))
    var = lambda h: s * s - 2 * h * r * s + h * h  # индекс с дисперсией 1
    return math.sqrt(var(argmin(var, -3 * s, 3 * s)))


@check("m05-b05", "дроби")
def hedge(n, a, b, r):
    """Вершина параболы по трём точкам."""
    r = F(r)
    var = lambda h: n * n * a * a - 2 * h * n * r * a * b + h * h * b * b
    y0, y1, y2 = var(0), var(1), var(2)
    second = y2 - 2 * y1 + y0
    h = -((y1 - y0) - F(second) / 2) / second
    assert var(h) < min(var(h - 1), var(h + 1))
    return h


@check("m05-b06", "численно")
def sharpe(n, r):
    c = np.full((n, n), float(F(r)))
    np.fill_diagonal(c, 1)
    w = np.full(n, 1 / n)
    return float(w.sum() / math.sqrt(w @ c @ w))


@check("m05-b07", "численно")
def power(n):
    e = lambda f: integ(f, 0, 1)
    mx, my = e(lambda x: x), e(lambda x: x**n)
    cov = e(lambda x: (x - mx) * (x**n - my))
    return cov / math.sqrt(e(lambda x: (x - mx) ** 2) * e(lambda x: (x**n - my) ** 2))


@check("m05-b08", "перебор")
def salaries(a, m, t):
    """Компания из N человек: больше всего богатых, если остальным хватает на минимум."""
    n = (t - a) * 6
    best = max(k for k in range(n + 1) if k * t + (n - k) * a <= m * n)
    return F(best, n)


@check("m05-b09", "дроби")
def faces(n, s):
    """Совместное распределение двух счётчиков после n бросков."""
    c, p, q = math.comb, F(1, s), F(s - 2, s)
    joint = {(i, j): c(n, i) * c(n - i, j) * p ** (i + j) * q ** (n - i - j) for i in range(n + 1) for j in range(n - i + 1)}
    assert sum(joint.values()) == 1
    e = lambda f: sum(w * f(*k) for k, w in joint.items())
    return e(lambda i, j: i * j) - e(lambda i, j: i) * e(lambda i, j: j)


@check("m05-b10", "Монте-Карло")
def stick(k):
    x = rng(510).random((k, RUNS)).prod(axis=0)
    return mc((x - 0.5**k) ** 2)  # среднее куска 1/2^k: каждый раз остаётся в среднем половина


@check("m05-b10", "численно")
def stick_exact(k):
    """Плотность произведения k равномерных: (−ln x)^(k−1)/(k−1)!. Замена x = e^(−u)."""
    m = lambda j: integ(lambda u: u ** (k - 1) / math.factorial(k - 1) * math.exp(-(j + 1) * u), 0, 60, 60_000)
    return m(2) - m(1) ** 2
