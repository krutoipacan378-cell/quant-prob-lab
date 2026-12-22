"""Модуль 3. Случайные величины."""
from itertools import product

from lib import F, RUNS, check, mc, np, rng


@check("m03-p11", "дроби")
def bank(m):
    """200 бросков с запасом, остаток целиком уходит в последний член."""
    return sum(F(min(2**k, 2**m), 2**k) for k in range(1, 200)) + F(2**m, 2**199)


@check("m03-p02", "перебор")
def biggest(s):
    return F(sum(max(p) for p in product(range(1, s + 1), repeat=2)), s * s)


@check("m03-p03", "перебор")
def faces(n):
    return F(sum(len(set(p)) for p in product(range(6), repeat=n)), 6**n)


@check("m03-p04", "дроби")
def colours(r, b):
    """Выкладываем по карте; состояние: сколько красных и чёрных осталось и какой цвет последний."""
    dist, mean = {(r - 1, b, "к"): F(r, r + b), (r, b - 1, "ч"): F(b, r + b)}, F(0)
    for _ in range(r + b - 1):
        new = {}
        for (x, y, last), p in dist.items():
            for left, key, col in ((x, (x - 1, y, "к"), "к"), (y, (x, y - 1, "ч"), "ч")):
                if left:
                    q = p * F(left, x + y)
                    mean += q * (col != last)
                    new[key] = new.get(key, 0) + q
        dist = new
    return mean


@check("m03-p05", "численно")
def album_exact(n, **_):
    """Сумма хвостов: набор из n видов ещё не собран после t пачек. Состояние: число собранных видов."""
    dist, mean = [F(0)] * (n + 1), 0.0
    p = [float(x) for x in dist]
    p[0] = 1.0
    for _ in range(3000):
        mean += 1 - p[n]
        p = [(p[k] * k + (p[k - 1] * (n - k + 1) if k else 0)) / n for k in range(n + 1)]
    return mean


@check("m03-p05", "Монте-Карло")
def album(n, **_):
    r = rng()
    seen = np.zeros(RUNS, dtype=np.int64)
    packs = np.zeros(RUNS)
    live = np.arange(RUNS)
    while live.size:
        seen[live] |= 1 << r.integers(0, n, live.size)
        packs[live] += 1
        live = live[seen[live] != (1 << n) - 1]
    return mc(packs)


@check("m03-p06", "Монте-Карло")
def mouse(a, b, c):
    r = rng()
    time = np.zeros(RUNS)
    live = np.arange(RUNS)
    cost = np.array([a, b, c])
    while live.size:
        door = r.integers(0, 3, live.size)
        time[live] += cost[door]
        live = live[door != 0]
    return mc(time)


@check("m03-p07", "дроби")
def first_ace(n, a):
    """Открываем карты по одной: k-ю откроют, если среди прошлых не было туза."""
    alive, mean = F(1), F(0)
    for k in range(n - a + 1):
        mean += alive
        alive *= F(n - a - k, n - k)
    return mean


@check("m03-p08", "Монте-Карло")
def only_even(s):
    """Играем как в условии и оставляем только полностью чётные серии."""
    r = rng()
    kept = []
    have = 0
    while have < 1_100_000:
        live = RUNS
        for turn in range(1, 200):
            x = r.integers(1, s + 1, live)
            done = int((x == s).sum())
            kept.append(np.full(done, turn))
            have += done
            live = int(((x % 2 == 0) & (x != s)).sum())  # нечётное портит серию
            if not live:
                break
    return mc(np.concatenate(kept))


@check("m03-p08", "дроби")
def only_even_exact(s):
    go = F(s // 2 - 1, s)
    w = [go ** (k - 1) / s for k in range(1, 200)]
    return float(sum(k * x for k, x in enumerate(w, 1)) / sum(w))


@check("m03-boss", "перебор")
def rolls(s, **_):
    """Все пары порогов: забираем первый бросок от t1, второй от t2, третий всегда."""
    best = F(0)
    for t1, t2 in product(range(1, s + 2), repeat=2):
        total = sum(x if x >= t1 else y if y >= t2 else z for x, y, z in product(range(1, s + 1), repeat=3))
        best = max(best, F(total, s**3))
    return best
