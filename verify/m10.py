"""Модуль 10. Квант-специфика."""
from functools import lru_cache
from itertools import product

from lib import F, RUNS, check, math, mc, np, rng


def argmax(f, lo, hi):
    for _ in range(300):
        a, b = lo + (hi - lo) / 3, hi - (hi - lo) / 3
        lo, hi = (a, hi) if f(a) < f(b) else (lo, b)
    return (lo + hi) / 2


@check("m10-p01", "численно")
def bookmakers(a, b):
    """Лучший худший исход по всем способам разделить 100 долларов."""
    a, b = float(F(a)), float(F(b))
    worst = lambda x: min(x * a, (100 - x) * b) - 100
    return worst(argmax(worst, 0, 100))


@check("m10-p02", "дроби")
def fraction(a, b):
    """Вершина параболы по трём точкам; рост в ней больше, чем рядом."""
    a, b = F(a), F(b)
    g = lambda f: (1 + a * f) * (1 - b * f)
    y0, y1, y2 = g(F(0)), g(F(1)), g(F(2))
    second = y2 - 2 * y1 + y0
    f = -((y1 - y0) - second / 2) / second
    log = lambda x: 0.5 * math.log(1 + float(a) * x) + 0.5 * math.log(1 - float(b) * x)
    assert log(float(f)) > max(log(float(f) - 0.01), log(float(f) + 0.01))
    return f


@check("m10-p03", "перебор")
def peek(s):
    d = range(1, s + 1)
    blind = max(F(sum(x + y - s - 1 for x, y in product(d, d)), s * s), F(0))
    seen = sum(max(F(sum(x + y - s - 1 for y in d), s), F(0)) for x in d) / s
    return seen - blind


@check("m10-p04", "перебор")
def balls(l):
    """Ровными рядами, шаг 4 см. Самая плотная укладка тоже попадает в границы."""
    rows = (l * 100 // 4) * (250 // 4) * (200 // 4)
    dense = l * 5 * math.pi / (3 * math.sqrt(2)) / (4 / 3 * math.pi * 0.02**3)
    assert 50000 * l <= rows < dense <= 130000 * l
    return rows


@check("m10-p05", "перебор")
def two_buys(m, d, q):
    """Перебираем цену и двух трейдеров: знает цену, случайный покупатель, случайный продавец."""
    q, total, money = F(q), F(0), F(0)
    kinds = {"знает": q, "купит": (1 - q) / 2, "продаст": (1 - q) / 2}
    for v in (m + d, m - d):
        for t in product(kinds, repeat=2):
            if all(k == "купит" or (k == "знает" and v > m) for k in t):
                w = F(1, 2) * kinds[t[0]] * kinds[t[1]]
                total += w
                money += w * v
    return money / total


@check("m10-p06", "перебор")
def eggs(n, k):
    @lru_cache(None)
    def need(floors, left):
        if floors == 0:
            return 0
        if left == 1:
            return floors
        return 1 + min(max(need(f - 1, left - 1), need(floors - f, left)) for f in range(1, floors + 1))
    return max(need(f, 2) for f in range(n + 1))


@check("m10-p07", "дроби")
def cards(r, b, x, y):
    @lru_cache(None)
    def v(r, b):
        if r + b == 0:
            return F(0)
        go = F(0)
        if r:
            go += F(r, r + b) * (1 + v(r - 1, b))
        if b:
            go += F(b, r + b) * (v(r, b - 1) - 1)
        return max(F(0), go)
    assert v(r - 1, b) == F(x) and v(r, b - 1) == F(y)
    return v(r, b)


@check("m10-p08", "Монте-Карло")
def ants(n):
    """Честно моделируем столкновения: муравьи разворачиваются, порядок на палке не меняется."""
    g = rng(10)
    runs = RUNS // 2
    x = np.sort(g.random((runs, n)), axis=1)
    v = g.choice(np.array([-1.0, 1.0]), (runs, n))
    alive = np.ones((runs, n), dtype=bool)
    now, last = np.zeros(runs), np.zeros(runs)
    act = np.arange(runs)
    while act.size:
        X, V, A = x[act], v[act], alive[act]
        # упавшие всегда по краям, поэтому живые соседи стоят рядом
        wall = np.where(A, np.where(V > 0, 1 - X, X), np.inf)
        meet = np.where(A[:, :-1] & A[:, 1:] & (V[:, :-1] > 0) & (V[:, 1:] < 0), (X[:, 1:] - X[:, :-1]) / 2, np.inf)
        dt = np.minimum(wall.min(axis=1), meet.min(axis=1))
        X = X + V * dt[:, None]
        hit = meet <= dt[:, None] + 1e-13
        turn = np.zeros_like(A)
        turn[:, :-1] |= hit
        turn[:, 1:] |= hit
        V = np.where(turn, -V, V)
        fall = A & (wall <= dt[:, None] + 1e-13) & ~turn
        A = A & ~fall
        now[act] += dt
        x[act], v[act], alive[act] = X, V, A
        done = ~A.any(axis=1)
        last[act[done]] = now[act[done]]
        act = act[~done]
    return mc(last)


@check("m10-boss", "дроби")
def next_card(n):
    """Ставка выбирается так, чтобы обе карты давали одинаковую гарантию."""
    @lru_cache(None)
    def v(r, b):
        if r + b == 0:
            return F(1)
        if r == 0 or b == 0:
            return 2 * v(max(r - 1, 0), max(b - 1, 0))
        red, black = v(r - 1, b), v(r, b - 1)
        f = (black - red) / (red + black)
        assert abs(f) <= 1
        return (1 + f) * red
    return v(n, n)
