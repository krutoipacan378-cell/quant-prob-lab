"""Модуль 7. ЗБЧ и ЦПТ. Ответы по ЦПТ сверяются с нормальным интегралом, а он с точным распределением."""
from lib import F, MC, RUNS, check, integ, math, mc, np, rng


def upper(z):
    return integ(lambda x: math.exp(-x * x / 2) / math.sqrt(2 * math.pi), z, z + 12)


def binom(n, k):
    return math.exp(math.lgamma(n + 1) - math.lgamma(k + 1) - math.lgamma(n - k + 1) - n * math.log(2))


@check("m07-p01", "Монте-Карло")
def mean_sd(s, n):
    r, var = rng(), []
    for _ in range(20):
        x = r.choice(np.array([-s, s], dtype=np.float32), (60_000, n)).mean(axis=1, dtype=float)
        var.append(x**2)
    v = np.concatenate(var)
    sd = math.sqrt(v.mean())
    return MC(sd, float(v.std()) / math.sqrt(v.size) / (2 * sd), v.size)


@check("m07-p02", "численно")
def flips(d):
    """Точный разброс доли по биномиальному распределению; ищем n."""
    d = float(F(d))
    n = 2
    while True:
        var = n / 4  # проверяем формулу перебором на малых n
        if n <= 12:
            exact = sum(math.comb(n, k) * (k - n / 2) ** 2 for k in range(n + 1)) / 2**n
            assert abs(exact - var) < 1e-9
        if math.sqrt(var) / n <= d * (1 + 1e-12):
            return n
        n += 1


@check("m07-p03", "численно")
def sigmas(n, k):
    p = np.array([binom(n, j) for j in range(n + 1)])
    j = np.arange(n + 1)
    m = float((p * j).sum())
    return round((k - m) / math.sqrt(float((p * (j - m) ** 2).sum())), 7)


@check("m07-p04", "численно")
def heads(n, k, **_):
    approx = upper((k - n / 2) / (math.sqrt(n) / 2))
    exact = sum(binom(n, j) for j in range(k + 1, n + 1))
    assert abs(exact - approx) < 0.004, (exact, approx)
    return round(approx, 4)


@check("m07-p05", "численно")
def uniforms(n, k, **_):
    approx = upper((k - n / 2) / math.sqrt(n / 12))
    real = mc(np.concatenate([rng(s).random((50_000, n), dtype=np.float32).sum(axis=1) for s in range(20)]) > k)
    assert abs(real.mean - approx) < 0.004, (real, approx)
    return round(approx, 4)


@check("m07-p06", "численно")
def drunk(n):
    approx = math.sqrt(n) * integ(lambda x: 2 * x * math.exp(-x * x / 2) / math.sqrt(2 * math.pi), 0, 12)
    exact = sum(binom(n, j) * abs(2 * j - n) for j in range(n + 1))
    assert abs(exact / approx - 1) < 0.005
    return approx


@check("m07-p07", "численно")
def even_split(n):
    s = math.sqrt(n) / 2
    approx = 1 / (s * integ(lambda x: math.exp(-x * x / 2), -12, 12))
    assert abs(binom(n, n // 2) / approx - 1) < 0.005
    return approx


@check("m07-p08", "численно")
def growth(u, d):
    """Медиана капитала после чётного числа дней; берём корень нужной степени."""
    u, d, n = float(F(u)), float(F(d)), 1000
    p, total = [binom(n, j) for j in range(n + 1)], 0
    for j, q in enumerate(p):
        total += q
        if total >= 0.5:
            return math.exp((j * math.log(u) + (n - j) * math.log(d)) / n)


@check("m07-boss", "численно")
def bets(m, z, f):
    """Ищем n, при котором нормальный хвост ниже нуля равен хвосту за z сигм."""
    m, target = float(F(m)), upper(z)
    assert abs(target - (1 - float(f))) < 6e-5
    lo, hi = 1.0, 1e7
    for _ in range(70):
        n = math.sqrt(lo * hi)
        lo, hi = (lo, n) if math.erfc(m * n / math.sqrt(n) / math.sqrt(2)) / 2 < target else (n, hi)
    return hi
