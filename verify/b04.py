"""Банк модуля 4. Интегралы и симуляции вместо готовых формул."""
from lib import F, RUNS, check, integ, math, mc, np, rng


@check("m04-b01", "Монте-Карло")
def half_circle(n):
    x = np.sort(rng(41).random((RUNS, n)), axis=1)
    gaps = np.concatenate([np.diff(x, axis=1), 1 - x[:, -1:] + x[:, :1]], axis=1)
    return mc(gaps.max(axis=1) >= 0.5)


@check("m04-b02", "численно")
def buffon(l, d):
    """Доля положений середины при данном угле, потом среднее по углам."""
    return integ(lambda t: min(1.0, l * math.sin(t) / d), 0, math.pi) / math.pi


@check("m04-b02", "Монте-Карло")
def buffon_mc(l, d):
    g = rng(42)
    y, t = g.random(RUNS) * d, g.random(RUNS) * math.pi
    return mc(np.floor((y + l * np.sin(t)) / d) != 0)


@check("m04-b03", "численно")
def small_product(a):
    a = float(F(a))
    return a + integ(lambda x: a / x, a, 1)


@check("m04-b04", "численно")
def only_spam(l, p):
    """Складываем по числу писем: все они спам."""
    p = float(F(p))
    return math.fsum(math.exp(-l) * l**n / math.factorial(n) * p**n for n in range(80))


@check("m04-b05", "численно")
def two_streams(a, b, n, k):
    pois = lambda m, j: math.exp(-m) * m**j / math.factorial(j)
    both = [pois(a, j) * pois(b, n - j) for j in range(n + 1)]
    return both[k] / math.fsum(both)


@check("m04-b06", "численно")
def last_server(n, m, **_):
    """Среднее как площадь под вероятностью, что кто-то ещё работает."""
    return m * integ(lambda t: 1 - (1 - math.exp(-t)) ** n, 0, 50, 60_000)


@check("m04-b07", "дроби")
def match(p):
    p = F(p)
    go = lambda a, b: F(1) if a == 3 else F(0) if b == 3 else p * go(a + 1, b) + (1 - p) * go(a, b + 1)
    return go(0, 0)


@check("m04-b08", "Монте-Карло")
def dart(r):
    g = rng(48)
    return mc(np.concatenate([np.hypot(g.normal(size=RUNS), g.normal(size=RUNS)) > r for _ in range(4)]))


@check("m04-b08", "численно")
def dart_exact(r):
    """1 − двойной интеграл по кругу в прямоугольных координатах; замена x = r·sin(u) убирает корень."""
    phi = lambda x: math.exp(-x * x / 2) / math.sqrt(2 * math.pi)
    inner = lambda u: phi(r * math.sin(u)) * math.erf(r * math.cos(u) / math.sqrt(2)) * r * math.cos(u)
    return 1 - integ(inner, -math.pi / 2, math.pi / 2)


@check("m04-b09", "Монте-Карло")
def closest(n):
    return mc(np.diff(np.sort(rng(49).random((RUNS, n)), axis=1), axis=1).min(axis=1))


@check("m04-b10", "Монте-Карло")
def bank(a, b):
    g = rng(410)
    x, y, z = g.exponential(a, RUNS), g.exponential(b, RUNS), g.exponential(1, RUNS)
    mine = np.where(x < y, x + a * z, y + b * z)
    return mc(mine > np.maximum(x, y))
