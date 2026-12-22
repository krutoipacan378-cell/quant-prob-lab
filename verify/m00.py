"""Модуль 0. Мост."""
from lib import F, MC, RUNS, check, integ, math, mc, np, rng


@check("m00-p11", "перебор")
def know_all(n, a, b, c):
    """Перебираем все размеры пересечений у незнающих. Все числа делятся на 5, считаем пятёрками."""
    n, x, y, z = n // 5, (n - a) // 5, (n - b) // 5, (n - c) // 5
    best = n
    for i in range(min(x, y) + 1):
        for j in range(min(x + y - i, z) + 1):
            miss = x + y - i + z - j
            if miss <= n:
                best = min(best, n - miss)
    return best * 5


@check("m00-p02", "перебор")
def multiples(n, **_):
    return sum(k for k in range(1, n + 1) if k % 3 == 0 or k % 5 == 0)


@check("m00-p03", "дроби")
def tail(a, b):
    return float(sum(F(a, b) ** k for k in range(2, 400)))


@check("m00-p04", "численно")
def ball(h, a, b):
    path, height = float(h), float(h)
    while height > 1e-14:
        height *= a / b
        path += 2 * height
    return path


@check("m00-p05", "перебор")
def peak(n):
    grid = 10 * 12 * 100  # сетка содержит все точки вида n/(n+1)
    return max(F(k, grid) ** n * (1 - F(k, grid)) for k in range(grid + 1))


@check("m00-p06", "численно")
def density(b):
    return 1 / integ(lambda x: x * (b - x), 0, b)


@check("m00-p07", "численно")
def exp_tail(l, t):
    return integ(lambda x: l * math.exp(-l * x), t, t + 40 / l)


@check("m00-p07", "Монте-Карло")
def exp_tail_mc(l, t):
    return mc(rng().exponential(1 / l, RUNS) > t)


@check("m00-p08", "численно")
def fly(d, v, f):
    """Честно складываем перелёты по одному."""
    left, right, pos, to_right, path = 0.0, float(d), 0.0, True, 0.0
    while right - left > 1e-12:
        gap = right - pos if to_right else pos - left
        t = gap / (f + v)
        left, right, path = left + v * t, right - v * t, path + f * t
        pos = right if to_right else left
        to_right = not to_right
    return path


@check("m00-boss", "Монте-Карло")
def first_six(s):
    """Номер первого удачного броска; Алиса бросает нечётные."""
    r = rng()
    done = np.zeros(RUNS, dtype=bool)
    alice = np.zeros(RUNS, dtype=bool)
    turn = 1
    while not done.all():
        hit = ~done & (r.integers(1, s + 1, RUNS) == s)
        if turn % 2:
            alice |= hit
        done |= hit
        turn += 1
    return mc(alice)


@check("m00-boss", "дроби")
def first_six_exact(s):
    return float(sum(F(s - 1, s) ** (turn - 1) * F(1, s) for turn in range(1, 400, 2)))
