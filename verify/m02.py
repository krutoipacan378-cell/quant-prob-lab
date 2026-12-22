"""Модуль 2. Основы вероятности."""
from functools import lru_cache
from itertools import combinations, product

from lib import F, RUNS, check, mc, np, rng


@check("m02-p11", "перебор")
def rising(s):
    return F(sum(1 for a, b, c in product(range(s), repeat=3) if a < b < c), s**3)


@check("m02-p02", "перебор")
def reds(r, b):
    seen = [p for p in combinations("К" * r + "С" * b, 2) if "К" in p]
    return F(sum(p == ("К", "К") for p in seen), len(seen))


@check("m02-p13", "численно")
def road(n, q):
    """Поток с частотой r в минуту: подбираем r делением пополам, потом считаем 10 минут."""
    q = float(F(q))
    target, lo, hi = 1 - q**n, 0.0, 5.0
    for _ in range(80):
        r = (lo + hi) / 2
        lo, hi = (lo, r) if 1 - np.exp(-r * 10 * n) > target else (r, hi)
    return float(1 - np.exp(-lo * 10))


@check("m02-p04", "дроби")
def aside(n, a, k):
    """Идём по картам, помня распределение числа снятых тузов."""
    dist = {0: F(1)}
    for i in range(k):
        new = {}
        for t, p in dist.items():
            q = F(a - t, n - i)
            new[t + 1] = new.get(t + 1, 0) + p * q
            new[t] = new.get(t, 0) + p * (1 - q)
        dist = new
    return sum(p * F(a - t, n - k) for t, p in dist.items())


@check("m02-p05", "Монте-Карло")
def test(p, s, f):
    r = rng()
    n = RUNS * 12  # положительных тестов должно набраться больше миллиона
    sick = r.random(n) < p / 100
    plus = r.random(n) < np.where(sick, s / 100, f / 100)
    return mc(sick[plus])


@check("m02-p05", "дроби")
def test_exact(p, s, f):
    sick = F(p, 100) * F(s, 100)
    return sick / (sick + (1 - F(p, 100)) * F(f, 100))


@check("m02-p06", "дроби")
def coin(n, k):
    """Обновляем мнение после каждого броска."""
    special = F(1, n)
    for _ in range(k):
        head = special + (1 - special) / 2
        special /= head
    return special


@check("m02-p07", "перебор")
def drum(n):
    loaded = {0, 1}
    first = [i for i in range(n) if i not in loaded]
    return F(sum((i + 1) % n not in loaded for i in first), len(first))


@check("m02-p08", "перебор")
def host(n):
    """Равновозможные пути: где приз, какую дверь открыл ведущий, куда перешёл игрок. Игрок выбрал дверь 0."""
    win = total = 0
    for prize in range(n):
        for opened in range(1, n):
            if opened == prize:
                continue
            for new in range(1, n):
                if new != opened:
                    total += 1
                    win += new == prize
    return F(win, total)


@check("m02-boss", "дроби")
def plane_exact(n, j):
    """at[i]: вероятность, что i-й пассажир садится наугад. Он выбирает из мест 1, i+1, ..., n."""
    at = [F(0)] * (n + 1)
    at[1] = F(1)
    for i in range(1, n):
        free = n if i == 1 else n - i + 1
        for seat in range(i + 1, n + 1):
            at[seat] += at[i] / free
    return 1 - at[j]


@lru_cache(None)
def boarding(n):
    """Честная посадка: для каждого рейса помним все свободные места. own[i]: сколько раз пассажир i сел на своё."""
    r, runs = rng(), 1_000_000
    own_count = [0] * n
    for _ in range(20):
        m = runs // 20
        taken = np.zeros((m, n), dtype=bool)
        rows = np.arange(m)
        for i in range(n):
            own = ~taken[:, i] if i else np.zeros(m, dtype=bool)
            own_count[i] += int(own.sum())
            seat = np.full(m, i)
            lost = rows[~own]
            if lost.size:
                keys = r.random((lost.size, n))
                keys[taken[lost]] = -1
                seat[lost] = keys.argmax(axis=1)
            taken[rows, seat] = True
    return runs, own_count


@check("m02-boss", "Монте-Карло")
def plane(n, j):
    runs, own = boarding(n)
    hits = np.zeros(runs)
    hits[:own[j - 1]] = 1
    return mc(hits)
