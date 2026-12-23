"""Модуль 9. Теория игр. Равновесия ищем численно или перебором и проверяем, что отклоняться невыгодно."""

from lib import F, check, integ, math, np


def argmax(f, lo, hi):
    """Вершина вогнутой функции: троичный поиск."""
    for _ in range(300):
        a, b = lo + (hi - lo) / 3, hi - (hi - lo) / 3
        lo, hi = (a, hi) if f(a) < f(b) else (lo, b)
    return (lo + hi) / 2


@check("m09-p01", "численно")
def stranger(a, b, c):
    """Гарантия первого и второго игрока совпадают: это и есть цена игры."""
    mine = lambda p: min(p * a - (1 - p) * c, -p * c + (1 - p) * b)
    his = lambda q: -max(q * a - (1 - q) * c, -q * c + (1 - q) * b)
    low, high = mine(argmax(mine, 0, 1)), -his(argmax(his, 0, 1))
    assert abs(low - high) < 1e-12
    return low


@check("m09-p02", "численно")
def witnesses(n, b, r):
    """Делим отрезок пополам: где молчать становится выгоднее, чем звонить."""
    lo, hi = 0.0, 1.0
    for _ in range(100):
        x = (lo + hi) / 2
        silent = sum(math.comb(n - 1, k) * (1 - x) ** k * x ** (n - 1 - k) for k in range(1, n)) * b
        lo, hi = (x, hi) if silent > b - 1 else (lo, x)
    return lo**n


@check("m09-p03", "перебор")
def bridge(t, k, c):
    """Водители по одному переходят на лучший путь, пока кому-то это выгодно."""
    def settle(roads):
        n = [t] + [0] * (len(roads) - 1)
        def time(i, extra):
            m = list(n)
            if extra is not None:
                m[extra] -= 1
                m[i] += 1
            narrow = [m[0] + (m[2] if len(m) > 2 else 0), m[1] + (m[2] if len(m) > 2 else 0)]
            return sum(F(narrow[j], k) if j < 2 else F(c) for j in roads[i])
        while True:
            for i in range(len(n)):
                if n[i]:
                    best = min(range(len(n)), key=lambda j: time(j, i))
                    if time(best, i) < time(i, None):
                        n[i] -= 1
                        n[best] += 1
                        break
            else:
                return max(time(i, None) for i in range(len(n)) if n[i])
    # дороги 0 и 1 узкие, 2 и 3 широкие; третий путь идёт по двум узким через мост
    return settle([(0, 2), (3, 1), (0, 1)]) - settle([(0, 2), (3, 1)])


@check("m09-p04", "перебор")
def pirates(n, k, g):
    """Обратная индукция: дешевле всего купить голоса тех, кто потом получит меньше."""
    share = [g]
    for m in range(2, n + 1):
        need = (m + 1) // 2 - 1
        price = sorted(range(m - 1), key=lambda i: share[i])[:need]
        new = [0] * (m - 1)
        for i in price:
            new[i] = share[i] + 1
        # новый старший стоит последним
        share = new + [g - sum(new)]
    return share[-1]


@check("m09-p05", "численно")
def reserve(m):
    """Средний доход при минимуме r: прямой интеграл по лучшей ставке."""
    def income(r):
        # лучшая ставка x > r, вторая y равномерна от 0 до x, платят max(y, r)
        return integ(lambda x: 2 * x / m**2 * ((r * r + (x * x - r * r) / 2) / x), r, m, 200)
    return round(argmax(income, 1e-9, m), 5)


@check("m09-p06", "численно")
def bluff(p, b):
    """Доход при частоте блефа x против лучшего ответа соперника."""
    return argmax(lambda x: min((p + x * p) / 2, ((p + b) - x * b) / 2), 0, 1)


@check("m09-p07", "численно")
def truel(a, b):
    acc = [float(F(a)), float(F(b)), 1.0]

    def duel(i, j):
        """Шансы (i, j), первым стреляет i."""
        x = acc[i] / (1 - (1 - acc[i]) * (1 - acc[j]))
        return {i: x, j: 1 - x}

    def shot(i, target, later):
        """Шансы всех после хода i. later: шансы, если все трое живы."""
        if target is None:
            return later
        other = 3 - i - target
        after = duel(other, i) if (i + 1) % 3 == other or (i + 1) % 3 == target else duel(i, other)
        return [acc[i] * after.get(j, 0.0) + (1 - acc[i]) * later[j] for j in range(3)]

    plan = [None, 2, 1]
    turn = [[0.0] * 3 for _ in range(3)]
    for _ in range(500):
        for i in (2, 1, 0):
            turn[i] = shot(i, plan[i], turn[(i + 1) % 3])
    # никому не выгодно один раз выстрелить иначе
    for i in range(3):
        for target in [None] + [j for j in range(3) if j != i]:
            assert shot(i, target, turn[(i + 1) % 3])[i] <= turn[i][i] + 1e-12, (i, target)
    return turn[0][0]


@check("m09-p08", "дроби")
def company(k):
    """Средний доход при каждой цене от 0 до 100: сделка есть, когда X не больше цены."""
    def gain(c):
        # X на сетке из 1000 значений
        return sum(F(k) * F(2 * i + 1, 20) - c for i in range(1000) if F(2 * i + 1, 20) <= c) / 1000
    return max(range(101), key=gain)


@check("m09-boss", "численно")
def one_swap(m):
    """Порог, против которого он сам лучший ответ."""
    def below(x, t):
        return t * x + max(0.0, x - t)
    lo, hi = 0.0, 1.0
    for _ in range(60):
        t = (lo + hi) / 2
        swap = integ(lambda x: below(x, t), 0, t, 20) + integ(lambda x: below(x, t), t, 1, 20)
        lo, hi = (t, hi) if below(t, t) < swap else (lo, t)
    # прямая проверка на сетке порогов: против t никакой другой порог не лучше
    grid = np.linspace(0, 1, 2001)
    keep = np.array([below(x, t) for x in grid])
    wins = [t2 * swap + integ(lambda x: below(x, t), t2, 1, 2000) for t2 in (t - 0.05, t - 0.01, t, t + 0.01, t + 0.05)]
    assert max(wins) - wins[2] < 1e-6 and abs(keep[np.searchsorted(grid, t)] - swap) < 2e-3
    return m * t
