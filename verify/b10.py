"""Банк модуля 10. Арбитраж проверяем выплатами во всех исходах, головоломки рекурсией."""
from functools import lru_cache

from lib import F, check, math
from m09 import argmax


@check("m10-b01", "перебор")
def parity(s, k, c):
    """Единственная цена пута, при которой набор «колл, минус пут, минус акция, долг» всегда даёт ноль."""
    end = {max(x - k, 0) - max(k - x, 0) - x + k for x in range(0, 3 * s)}
    assert end == {0}
    return next(p for p in range(0, 200) if c - p - s + k == 0)


@check("m10-b02", "перебор")
def both(a, b):
    """Наименьшая вероятность обоих событий среди всех совместных распределений (в сотых)."""
    return min(x for x in range(0, 101) if a - x >= 0 and b - x >= 0 and 100 - a - b + x >= 0)


@check("m10-b03", "дроби")
def one_step(s, u, d, k):
    """Набор из акций и долга, который повторяет выплату в обоих исходах."""
    up, down = max(u - k, 0), max(d - k, 0)
    shares = F(up - down, u - d)
    debt = shares * d - down
    assert shares * u - debt == up and shares * d - debt == down
    return shares * s - debt


@check("m10-b04", "численно")
def kelly_growth(p):
    p = float(F(p))
    g = lambda f: p * math.log(1 + f) + (1 - p) * math.log(1 - f)
    return math.exp(g(argmax(g, 0, 0.999999)))


@check("m10-b05", "численно")
def part(f):
    """Настоящая скорость роста при крошечном перевесе; предел по двум перевесам."""
    f = float(F(f))
    def ratio(m):
        g = lambda x: (1 + m) / 2 * math.log1p(x) + (1 - m) / 2 * math.log1p(-x)
        return g(f * m) / g(m)
    a, b = ratio(0.02), ratio(0.01)
    x = (4 * b - a) / 3
    q = F(x).limit_denominator(100)  # предел рационален, численная ошибка около 1e-8
    assert abs(float(q) - x) < 1e-6
    return q


@check("m10-b06", "численно")
def heart(t):
    """От 60 до 80 ударов в минуту всё ещё в границах."""
    beats = [r * 60 * 24 * 365.25 * t for r in (60, 80)]
    assert all(25_000_000 * t <= x <= 50_000_000 * t for x in beats)
    return sum(beats) / 2


@check("m10-b07", "численно")
def air(a, b, h):
    """Уравнение состояния газа: давление 101 325 Па, 20 градусов, 29 граммов на моль."""
    return 101325 * a * b * h / (8.314 * 293.15) * 0.029


@check("m10-b08", "перебор")
def lamps(n, r):
    on = [False] * (n + 1)
    for step in range(1, n + 1):
        for i in range(step, n + 1, step):
            on[i] = not on[i]
    return sum(on)


@check("m10-b09", "перебор")
def coins(k):
    """Наименьшее число взвешиваний для n монет: перебираем, сколько положить на чаши."""
    need = [0, 0]
    while True:
        n = len(need)
        need.append(1 + min(max(need[x], need[n - 2 * x]) for x in range(1, n // 2 + 1)))
        if need[-1] > k:
            return n - 1


@check("m10-b10", "перебор")
def strips(n, k):
    """Сколько бутылок различают j полосок за r вечеров: складываем по числу потемневших."""
    @lru_cache(None)
    def most(j, r):
        return 1 if r == 0 else sum(math.comb(j, dark) * most(j - dark, r - 1) for dark in range(j + 1))
    return next(j for j in range(20) if most(j, 2) >= n)
