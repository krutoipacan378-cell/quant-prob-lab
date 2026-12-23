"""Банк модуля 2. Перебор исходов в точных дробях."""
from functools import lru_cache
from itertools import product

from lib import F, check, math


@check("m02-b01", "перебор")
def weekday(n):
    return F(sum(1 for t in product(range(7), repeat=n) if len(set(t)) < n), 7**n)


@check("m02-b02", "дроби")
def extra_coin(n):
    c = math.comb
    return F(sum(c(n + 1, i) * c(n, j) for i in range(n + 2) for j in range(min(i, n + 1))), 2 ** (2 * n + 1))


@check("m02-b03", "перебор")
def card_side(a, b):
    cards = ["КК"] * a + ["ЧЧ"] * a + ["КЧ"] * b
    seen = [(c[i], c[1 - i]) for c in cards for i in (0, 1)]
    red = [back for face, back in seen if face == "К"]
    return F(red.count("К"), len(red))


@check("m02-b04", "перебор")
def urns(n):
    best = F(0)
    for w in range(n + 1):
        for b in range(n + 1):
            if 0 < w + b < 2 * n:
                best = max(best, F(w, w + b) / 2 + F(n - w, 2 * n - w - b) / 2)
    return best


@check("m02-b05", "перебор")
def tuesday(d):
    kids = list(product("МД", range(d)))
    fam = [f for f in product(kids, repeat=2) if ("М", 1) in f]
    return F(sum(1 for f in fam if f[0][0] == f[1][0] == "М"), len(fam))


@check("m02-b06", "перебор")
def rain(p, q):
    p, q = F(p), F(q)
    yes = {}
    for wet in (True, False):
        for honest in product((True, False), repeat=3):
            if all(h == wet for h in honest):
                w = p if wet else 1 - p
                for h in honest:
                    w *= q if h else 1 - q
                yes[wet] = yes.get(wet, 0) + w
    return yes[True] / sum(yes.values())


@check("m02-b07", "перебор")
def series(k):
    full = 0
    for t in product((0, 1), repeat=2 * k - 1):
        score = [0, 0]
        for i, x in enumerate(t):
            score[x] += 1
            if k in score:
                break
        full += i == 2 * k - 2
    return F(full, 2 ** (2 * k - 1))


@check("m02-b08", "дроби")
def aces(h):
    c = math.comb
    p, cards, left = F(1), 4 * h, 4
    while cards:
        p *= F(left * c(cards - left, h - 1), c(cards, h))
        cards, left = cards - h, left - 1
    return p


@check("m02-b09", "дроби")
def prisoners(n, **_):
    """Число перестановок, где нет цикла длиннее n: цикл с первым элементом любой разрешённой длины."""
    @lru_cache(None)
    def good(m):
        return 1 if m == 0 else sum(math.perm(m - 1, k - 1) * good(m - k) for k in range(1, min(n, m) + 1))
    return F(good(2 * n), math.factorial(2 * n))


@check("m02-b10", "дроби")
def race(a, w):
    ways = [x + y for x, y in product(range(1, 7), repeat=2)]
    pa, p7 = F(ways.count(a), 36), F(ways.count(7), 36)
    assert ways.count(a) == w
    rest = 1 - pa - p7
    return pa / (1 - rest)
