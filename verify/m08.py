"""Модуль 8. Статистика. Оценки проверяются полным перебором, регрессия на сгенерированных данных."""
from itertools import combinations, product

from lib import F, MC, RUNS, check, integ, math, mc, np, rng


def upper(z):
    return integ(lambda x: math.exp(-x * x / 2) / math.sqrt(2 * math.pi), z, z + 12)


def log_pmf(n, p):
    k = np.arange(n + 1)
    lg = np.concatenate([[0.0], np.cumsum(np.log(np.arange(1, n + 1)))])
    return lg[n] - lg[k] - lg[n - k] + k * math.log(p) + (n - k) * math.log(1 - p)


@check("m08-p01", "дроби")
def sample_var(a, b, c):
    """Через попарные разности. Несмещённость проверена перебором всех выборок из трёх чисел."""
    def s2(xs):
        return F(sum((x - y) ** 2 for x, y in combinations(xs, 2)), len(xs) * (len(xs) - 1))
    pop = [0, 1, 5, 6]
    mean = F(sum(pop), 4)
    assert F(sum(s2(t) for t in product(pop, repeat=3)), 4**3) == sum((x - mean) ** 2 for x in pop) / 4
    return s2([a, b, c])


@check("m08-p02", "численно")
def poll(n, p):
    k, w = np.arange(n + 1), np.exp(log_pmf(n, float(F(p))))
    share = k / n
    m = (w * share).sum()
    return round(2 * math.sqrt((w * (share - m) ** 2).sum()), 9)


@check("m08-p03", "перебор")
def pvalue(n, k):
    seen = abs(2 * k - n)
    return F(sum(abs(2 * sum(t) - n) >= seen for t in product((0, 1), repeat=n)), 2**n)


@check("m08-p04", "Монте-Карло")
def many_tests(m, a):
    a, r = float(F(a)), rng(4)
    return mc(np.concatenate([(r.random((100_000, m), dtype=np.float32) < a).any(axis=1) for _ in range(20)]))


@check("m08-p05", "Монте-Карло")
def father(m, r, x):
    """Средний рост сыновей у отцов именно такого роста; разброс роста 7 см."""
    rho, g = float(F(r)), rng(5)
    z = (x - m) / 7
    common, own = math.sqrt(rho), math.sqrt(1 - rho)
    # рост = общая часть + своя; общая часть при известном росте отца
    c = common * z + own * g.standard_normal(RUNS)
    return mc(m + 7 * (common * c + own * g.standard_normal(RUNS)))


@check("m08-p06", "дроби")
def tanks(n, m):
    """Единственная оценка t(max) с E[t] = N для всех N: находим её по очереди для N = n, n+1, ..."""
    t = {}
    for N in range(n, m + 1):
        ways = {k: math.comb(k - 1, n - 1) for k in range(n, N + 1)}
        t[N] = (F(N) * math.comb(N, n) - sum(ways[k] * t[k] for k in range(n, N))) / ways[N]
    return t[m]


@check("m08-p07", "Монте-Карло")
def discovery(p, w, a):
    p, w, a = (float(F(v)) for v in (p, w, a))
    r = rng(7)
    n = 20_000_000 if p < 0.05 else 10_000_000
    works = r.random(n, dtype=np.float32) < p
    praised = r.random(n, dtype=np.float32) < np.where(works, np.float32(w), np.float32(a))
    return mc(works[praised])


@check("m08-p08", "численно")
def reverse(b, r):
    """Строим данные с нужным наклоном и R² и решаем обе задачи наименьших квадратов."""
    b, r2 = float(F(b)), float(F(r))
    x, e = rng(8).standard_normal((2, 1000))
    x -= x.mean()
    e -= e.mean()
    e -= x * (e @ x) / (x @ x)
    e *= math.sqrt(b * b * (x @ x) * (1 / r2 - 1) / (e @ e))
    y = b * x + e
    assert abs(np.polyfit(x, y, 1)[0] - b) < 1e-9 and abs(np.corrcoef(x, y)[0, 1] ** 2 - r2) < 1e-9
    return round(float(np.polyfit(y, x, 1)[0]), 9)


@check("m08-boss", "численно")
def coins(d, z, f):
    d, target = float(F(d)), upper(z)
    assert abs(target - (1 - float(f))) < 6e-5
    lo, hi = 1.0, 1e8
    for _ in range(80):
        n = math.sqrt(lo * hi)
        lo, hi = (n, hi) if math.erfc(d / 2 * 2 * math.sqrt(n) / math.sqrt(2)) / 2 > target else (lo, n)
    # точные биномиальные ошибки при этом n
    n = round(hi)
    k, cut = np.arange(n + 1), n * (0.5 + d / 2)
    miss_fair = np.exp(log_pmf(n, 0.5))[k > cut].sum()
    miss_bent = np.exp(log_pmf(n, 0.5 + d))[k <= cut].sum()
    assert max(abs(miss_fair - target), abs(miss_bent - target)) < 6e-4, (miss_fair, miss_bent)
    return hi
