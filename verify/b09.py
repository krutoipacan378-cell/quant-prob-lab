"""Банк модуля 9. Равновесия ищем численно и проверяем, что отклоняться невыгодно."""
from functools import lru_cache

from lib import F, check, integ, math, np
from m09 import argmax


@check("m09-b01", "численно")
def cournot(a, c):
    """Фирмы по очереди отвечают лучшим образом, пока не успокоятся."""
    q = [0.0, 0.0]
    for t in range(200):
        i, rival = t % 2, q[1 - t % 2]
        # вершина по трём точкам: прибыль это парабола
        f = lambda x: x * (a - x - rival - c)
        y0, y1, y2 = f(0), f(1), f(2)
        second = y2 - 2 * y1 + y0
        q[i] = -((y1 - y0) - second / 2) / second
    return a - sum(q)


def value(m):
    """Цена матричной игры 2 на 2 для того, кто хочет больше: перебор точек излома."""
    (a, b), (c, d) = m
    xs = [F(0), F(1)]
    if a - b - c + d:
        xs.append((d - c) / (a - b - c + d))
    return max(min(x * a + (1 - x) * c, x * b + (1 - x) * d) for x in xs if 0 <= x <= 1)


@check("m09-b02", "дроби")
def penalty(a, b, c, d):
    a, b, c, d = map(F, (a, b, c, d))
    v = value([[a, b], [c, d]])
    assert 1 - value([[1 - a, 1 - c], [1 - b, 1 - d]]) == v  # вратарь тоже может удержать это число
    return v


@check("m09-b03", "перебор")
def stones(n, k, q):
    win = [False]
    for m in range(1, n + 1):
        win.append(any(not win[m - x] for x in range(1, min(k, m) + 1)))
    good = [x for x in range(1, k + 1) if not win[n - x]]
    assert len(good) == 1
    return good[0]


@check("m09-b04", "численно")
def bargain(d):
    """Конечный торг с конца: последний предлагающий забирает всё."""
    d, x = float(F(d)), 1.0
    for _ in range(2000):
        x = 1 - d * x
    return x


@check("m09-b05", "численно")
def all_pay(n, v):
    """Ставка кандидата задана на сетке; лучший ответ каждого типа совпадает с самим типом."""
    v = float(F(v))
    b = lambda w: integ(lambda t: t * (n - 1) * t ** (n - 2), 0, w, 400)  # b' = v · плотность наибольшей чужой ценности
    for t in (0.2, 0.5, v, 0.95):
        profit = lambda w: t * w ** (n - 1) - b(w)
        assert abs(argmax(profit, 0, 1) - t) < 1e-4
    return b(v)


@check("m09-b06", "численно")
def revenue(n, m):
    """Среднее второй ценности как площадь под P(она больше x)."""
    f = lambda x: 1 - x**n - n * x ** (n - 1) * (1 - x)
    return m * integ(f, 0, 1)


@check("m09-b07", "дроби")
def hawks(v, c):
    """Разница между дракой и уступкой линейна по p: находим ноль по двум точкам."""
    fight = lambda p: p * F(v - c, 2) + (1 - p) * v
    give = lambda p: (1 - p) * F(v, 2)
    g0, g1 = fight(0) - give(0), fight(1) - give(1)
    p = g0 / (g0 - g1)
    assert fight(p) == give(p) and g0 > 0 > g1
    return p


@check("m09-b08", "дроби")
def guess(n, **_):
    """Проверяем обе стороны: одна стратегия гарантирует V, другая не даёт больше."""
    weights = [F(1, k) for k in range(1, n + 1)]
    p = [w / sum(weights) for w in weights]
    caller = min(p[k - 1] * k for k in range(1, n + 1))  # соперник написал k
    hider = max(p[k - 1] * k for k in range(1, n + 1))  # ты назвал k
    assert caller == hider
    return caller


@check("m09-b09", "численно")
def respin(m):
    """Шанс победы с итогом t: соперник меняет число, только если проигрывает."""
    def win(t, steps=1):
        beat = 1 - t  # первое число соперника больше t
        return 1 - (beat + t * (1 - t))
    again = integ(win, 0, 1)
    lo, hi = 0.0, 1.0
    for _ in range(100):
        t = (lo + hi) / 2
        lo, hi = (t, hi) if win(t) < again else (lo, t)
    return m * lo


@check("m09-b10", "перебор")
def luggage(a, b, r):
    pay = lambda x, y: x if x == y else x + r if x < y else y - r
    best = {y: max(pay(x, y) for x in range(a, b + 1)) for y in range(a, b + 1)}
    eq = [(x, y) for x in range(a, b + 1) for y in range(a, b + 1) if pay(x, y) == best[y] and pay(y, x) == best[x]]
    assert len(eq) == 1 and eq[0][0] == eq[0][1]
    return eq[0][0]
