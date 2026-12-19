"""Инструменты проверки. Каждая задача решается здесь заново, не глядя на решение в приложении."""
from dataclasses import dataclass
from fractions import Fraction as F
import math

import numpy as np

CHECKS: dict[str, list] = {}
RUNS = 2_000_000


@dataclass
class MC:
    """Оценка Монте-Карло: среднее, стандартная ошибка, число прогонов."""
    mean: float
    se: float
    n: int


def check(problem_id, method):
    """method: 'перебор', 'дроби', 'численно' или 'Монте-Карло'."""
    def deco(fn):
        CHECKS.setdefault(problem_id, []).append((method, fn))
        return fn
    return deco


def mc(samples) -> MC:
    a = np.asarray(samples, dtype=float)
    return MC(float(a.mean()), float(a.std(ddof=1) / math.sqrt(a.size)), a.size)


def rng(seed=20261220):
    return np.random.default_rng(seed)


def close(a, b, tol=5e-4):
    return abs(float(a) - float(b)) <= tol


def integ(f, a, b, n=20_000):
    """Правило Симпсона."""
    h = (b - a) / n
    s = f(a) + f(b) + sum((4 if i % 2 else 2) * f(a + i * h) for i in range(1, n))
    return s * h / 3


def deriv(f, x, h=1e-5):
    return (f(x + h) - f(x - h)) / (2 * h)
