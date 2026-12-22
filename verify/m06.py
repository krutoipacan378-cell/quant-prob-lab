"""Модуль 6. Случайные процессы. Точные ответы: линейные системы в дробях; часть перепроверена симуляцией."""
from itertools import product

from lib import F, RUNS, check, mc, np, rng


def solve(states, step, add, ends):
    """x[s] = add + сумма p·x[t]; ends: известные значения. Метод Гаусса в дробях."""
    idx = {s: i for i, s in enumerate(states)}
    n = len(states)
    a = [[F(0)] * (n + 1) for _ in range(n)]
    for s, i in idx.items():
        a[i][i] += 1
        a[i][n] += add
        for t, p in step(s):
            if t in ends:
                a[i][n] += p * ends[t]
            else:
                a[i][idx[t]] -= p
    for c in range(n):
        piv = next(r for r in range(c, n) if a[r][c] != 0)
        a[c], a[piv] = a[piv], a[c]
        d = a[c][c]
        a[c] = [x / d for x in a[c]]
        for r in range(n):
            if r != c and a[r][c] != 0:
                k = a[r][c]
                a[r] = [x - k * y for x, y in zip(a[r], a[c])]
    return {s: a[i][n] for s, i in idx.items()}


@check("m06-p01", "перебор")
def day_after(a, b):
    rain = {"д": F(a), "с": F(b)}
    total = F(0)
    for x, y in product("дс", repeat=2):
        p1 = rain["д"] if x == "д" else 1 - rain["д"]
        p2 = rain[x] if y == "д" else 1 - rain[x]
        total += p1 * p2 * (y == "д")
    return total


@check("m06-p02", "численно")
def long_run(a, b):
    a, b, x = float(F(a)), float(F(b)), 0.0
    for _ in range(500):
        x = x * a + (1 - x) * b
    return x


@check("m06-p03", "дроби")
def streak(k):
    half = F(1, 2)
    return solve(range(k), lambda s: [(s + 1, half), (0, half)], 1, {k: F(0)})[0]


@check("m06-p04", "дроби")
def duration(a, n):
    half = F(1, 2)
    return solve(range(1, n), lambda s: [(s - 1, half), (s + 1, half)], 1, {0: F(0), n: F(0)})[a]


@check("m06-p05", "дроби")
def casino(p, a, n):
    p = F(p)
    return solve(range(1, n), lambda s: [(s - 1, 1 - p), (s + 1, p)], 0, {0: F(0), n: F(1)})[a]


@check("m06-p05", "Монте-Карло")
def casino_mc(p, a, n):
    r, p = rng(), float(F(p))
    money = np.full(RUNS, a)
    live = np.arange(RUNS)
    while live.size:
        money[live] += np.where(r.random(live.size) < p, 1, -1)
        live = live[(money[live] > 0) & (money[live] < n)]
    return mc(money == n)


@check("m06-p06", "Монте-Карло")
def pattern(p):
    """Бросаем по-настоящему и смотрим на три последних броска."""
    r, p = rng(), float(F(p))
    time = np.zeros(RUNS)
    last = np.zeros(RUNS, dtype=np.int64)  # три последних броска как биты, О = 1
    live = np.arange(RUNS)
    turn = 0
    while live.size:
        turn += 1
        last[live] = ((last[live] << 1) | (r.random(live.size) < p)) & 7
        done = (last[live] == 0b101) & (turn >= 3)
        time[live[done]] = turn
        live = live[~done]
    return mc(time)


@check("m06-p06", "дроби")
def pattern_exact(p):
    p = F(p)
    moves = {"": [("О", p), ("", 1 - p)], "О": [("О", p), ("ОР", 1 - p)], "ОР": [("ОРО", p), ("", 1 - p)]}
    return solve(list(moves), moves.get, 1, {"ОРО": F(0)})[""]


@check("m06-p07", "дроби")
def race(p):
    p = F(p)
    moves = {"": [("О", p), ("Р", 1 - p)], "О": [("ОО", p), ("Р", 1 - p)], "Р": [("РО", p), ("Р", 1 - p)]}
    return solve(list(moves), moves.get, 0, {"ОО": F(0), "РО": F(1)})[""]


@check("m06-p08", "дроби")
def salt(n):
    """Состояние: какой отрезок стола уже обошли и у какого его края солонка. Сосед справа сидит на месте 1."""
    half = F(1, 2)

    def walk(length, start):
        """Солонка внутри пройденного отрезка из length мест, стоит на start; шанс выйти слева."""
        return solve(range(length), lambda s: [(s - 1, half), (s + 1, half)], 0, {-1: F(1), length: F(0)})[start]
    # left и right: сколько мест пройдено по каждую сторону от нас; сосед справа не получил, пока right == 0
    p = F(1)
    for left in range(n - 2):
        p *= walk(left + 1, 0)  # солонка у левого края, должна выйти влево и не попасть к соседу справа
    return p


@check("m06-p08", "Монте-Карло")
def salt_mc(n):
    r, runs = rng(), 1_000_000
    pos = np.zeros(runs, dtype=np.int64)
    seen = np.ones(runs, dtype=np.int64)
    last = np.zeros(runs, dtype=np.int64)
    live = np.arange(runs)
    full = (1 << n) - 1
    while live.size:
        pos[live] = (pos[live] + np.where(r.random(live.size) < 0.5, 1, -1)) % n
        seen[live] |= 1 << pos[live]
        done = seen[live] == full
        last[live[done]] = pos[live[done]]
        live = live[~done]
    return mc(last == 1)


@check("m06-boss", "дроби")
def ant(j):
    """Настоящий куб: восемь вершин, без объединения по расстоянию."""
    third = F(1, 3)
    m = solve(range(1, 8), lambda v: [(v ^ bit, third) for bit in (1, 2, 4)], 1, {0: F(0)})
    return m[(1 << j) - 1]
