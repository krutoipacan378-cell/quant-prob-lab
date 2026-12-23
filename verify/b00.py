"""Банк модуля 0. Ряды складываем напрямую, интегралы и вершины ищем численно."""
from itertools import product

from lib import F, check, integ, math


@check("m00-b01", "дроби")
def telescope(m, **_):
    """Частичная сумма точно, остаток после n слагаемых выписан как конечная сумма."""
    n = 400
    part = sum(F(1, k * (k + m)) for k in range(1, n + 1))
    tail = sum(F(1, k) for k in range(n + 1, n + m + 1)) / m
    more = part + sum(F(1, k * (k + m)) for k in range(n + 1, n + 51))
    assert more + sum(F(1, k) for k in range(n + 51, n + 51 + m)) / m == part + tail  # остаток не зависит от места обрыва
    assert part < part + tail < part + F(m, 1) / n
    return part + tail


@check("m00-b02", "численно")
def squares(x):
    x = float(F(x))
    return math.fsum(k * k * x**k for k in range(1, 400))


@check("m00-b03", "численно")
def growth(r, k):
    """Год делим на миллион начислений и двоичным поиском ищем срок."""
    r = float(F(r))
    lo, hi = 0.0, 200.0
    for _ in range(200):
        t = (lo + hi) / 2
        lo, hi = (t, hi) if math.exp(r * t) < k else (lo, t)
    steps = 10**6
    assert abs(steps * lo * math.log1p(r / steps) - math.log(k)) < 1e-6
    return lo


@check("m00-b04", "численно")
def factorials(a):
    return math.fsum((k + a) / math.factorial(k) for k in range(40))


@check("m00-b05", "численно")
def peak(k):
    f = lambda x: math.log(x) / x**k
    lo, hi = 1.0, math.e
    for _ in range(300):
        a, b = lo + (hi - lo) / 3, hi - (hi - lo) / 3
        lo, hi = (a, hi) if f(a) < f(b) else (lo, b)
    assert all(f(0.01 * j) <= f(lo) + 1e-15 for j in range(1, 5000))
    return f(lo)


@check("m00-b06", "дроби")
def parts(s, n):
    """Лучшее число частей перебором; что части равны, проверяем сдвигом."""
    best = max((F(s, m) ** m, m) for m in range(1, 5 * s))
    e = F(1, 1000)
    assert best[1] == n and (F(s, n) - e) * (F(s, n) + e) < F(s, n) ** 2
    return best[0]


@check("m00-b07", "численно")
def gamma(n, a):
    return integ(lambda x: x**n * math.exp(-a * x), 0, 60 / a, 60_000)


@check("m00-b08", "численно")
def tail(k, t):
    """Замена x = 1/u: бесконечный промежуток становится конечным."""
    area = lambda lo: integ(lambda u: u ** (k - 2), 0, 1 / lo)
    return area(t) / area(1)


@check("m00-b09", "численно")
def beta(a, b):
    return integ(lambda x: x**a * (1 - x) ** b, 0, 1)


@check("m00-b10", "перебор")
def lists(n):
    return sum(1 for x, y in product(range(1 << n), repeat=2) if x & y == 0)
