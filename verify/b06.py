"""Банк модуля 6. Цепи решаем точно, далёкие пределы считаем рекурсией."""
from itertools import product

from lib import F, check, math, np
from m06 import solve


@check("m06-b01", "численно")
def land(s):
    p = [1.0]
    for n in range(1, 3000):
        p.append(math.fsum(p[max(0, n - s):n]) / s)
    return p[-1]


@check("m06-b02", "численно")
def cliff(p, k):
    """Далеко от обрыва ставим стену: возврат оттуда практически невозможен."""
    p, n = float(F(p)), 400
    a = np.zeros((n, n))
    b = np.zeros(n)
    for i in range(n):  # i + 1 шагов до края
        a[i, i] = 1
        if i:
            a[i, i - 1] = -(1 - p)
        else:
            b[i] = 1 - p
        if i < n - 1:
            a[i, i + 1] = -p
    return float(np.linalg.solve(a, b)[k - 1])


@check("m06-b03", "дроби")
def penney(p):
    p = F(p)
    q = 1 - p
    moves = {"": [("О", p), ("", q)], "О": [("ОО", p), ("ОР", q)], "ОО": [("ОО", p), ("ООР", q)], "ОР": [("О", p), ("ОРР", q)]}
    return solve(list(moves), moves.get, 0, {"ООР": F(1), "ОРР": F(0)})[""]


@check("m06-b04", "перебор")
def square(m):
    at = {(0, 0): 1}
    for _ in range(m):
        new = {}
        for (x, y), w in at.items():
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                new[x + dx, y + dy] = new.get((x + dx, y + dy), 0) + w
        at = new
    return F(at[0, 0], 4**m)


@check("m06-b05", "дроби")
def knight(d):
    """Система уравнений на среднее время до угла, без готовой теоремы о доле времени."""
    jumps = [(a, b) for a, b in product((-2, -1, 1, 2), repeat=2) if abs(a) != abs(b)]
    near = lambda c: [(c[0] + a, c[1] + b) for a, b in jumps if 0 <= c[0] + a < 8 and 0 <= c[1] + b < 8]
    cells = [c for c in product(range(8), repeat=2) if c != (0, 0)]
    idx = {c: i for i, c in enumerate(cells)}
    a = np.eye(63)
    for c in cells:
        for t in near(c):
            if t in idx:
                a[idx[c], idx[t]] -= 1 / len(near(c))
    x = np.linalg.solve(a, np.ones(63))
    assert len(near((0, 0))) == d
    return 1 + float(np.mean([x[idx[c]] for c in near((0, 0))]))


@check("m06-b06", "дроби")
def pattern(s):
    p = F(1, s)
    moves = {"": [("1", p), ("", 1 - p)], "1": [("1", p), ("12", p), ("", 1 - 2 * p)], "12": [("121", p), ("", 1 - p)]}
    return solve(list(moves), moves.get, 1, {"121": F(0)})[""]


@check("m06-b07", "дроби")
def rooms(n, **_):
    """Состояние: где робот и какие комнаты уже видел."""
    full = (1 << n) - 1
    states = [(r, m) for m in range(1, full) for r in range(n) if m >> r & 1]
    step = lambda s: [((t, s[1] | 1 << t), F(1, n - 1)) for t in range(n) if t != s[0]]
    return solve(states, step, 1, {(r, full): F(0) for r in range(n)})[0, 1]


@check("m06-b08", "дроби")
def urn(n, k):
    red = {0: F(1)}
    for i in range(n):
        new = {}
        for r, w in red.items():
            p = F(r + 1, i + 2)
            new[r + 1] = new.get(r + 1, 0) + w * p
            new[r] = new.get(r, 0) + w * (1 - p)
        red = new
    return red[k]


@check("m06-b09", "дроби")
def bold(p):
    p = F(p)
    bet = lambda x: min(x, 5 - x)
    return solve(range(1, 5), lambda x: [(x + bet(x), p), (x - bet(x), 1 - p)], 0, {0: F(0), 5: F(1)})[1]


@check("m06-b10", "перебор")
def never(n):
    at = {0: 1}
    for _ in range(2 * n):
        new = {}
        for x, w in at.items():
            for y in (x - 1, x + 1):
                if y:
                    new[y] = new.get(y, 0) + w
        at = new
    return F(sum(at.values()), 4**n)
