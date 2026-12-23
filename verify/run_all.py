"""Проверка всего содержания.

  npm run verify               всё
  python verify/run_all.py m00 один модуль (сначала node scripts/export-content.mjs)

Пишет verify/report.json. Сборка не пройдёт, если у задачи нет успешной проверки.
"""
import importlib
import itertools
import json
import math
import sys
import time
from concurrent.futures import ProcessPoolExecutor
from fractions import Fraction
from pathlib import Path

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE))
sys.stdout.reconfigure(encoding="utf-8")
from lib import CHECKS, F, MC, close, deriv, integ  # noqa: E402

NS = {**{k: getattr(math, k) for k in dir(math) if not k.startswith("_")},
      "math": math, "permutations": itertools.permutations, "combinations": itertools.combinations, "product": itertools.product, "F": F, "close": close, "integ": integ, "deriv": deriv}


def agrees(got, case):
    """Сходится ли независимый результат с ответом приложения."""
    x = case["answer"]["x"]
    if case.get("range"):
        lo, hi = case["range"]
        v = got.mean if isinstance(got, MC) else float(got)
        return lo <= v <= hi, f"{v:.6g} в [{lo:.6g}; {hi:.6g}]"
    if isinstance(got, MC):
        if got.n < 1_000_000:
            return False, "меньше 10^6 прогонов"
        z = abs(got.mean - x) / got.se if got.se else (0 if got.mean == x else math.inf)
        return z < 4.5, f"{got.mean:.6f} ± {got.se:.6f}, z = {z:.2f}"
    if isinstance(got, (int, Fraction)) and "frac" in case["answer"]:
        return Fraction(got) == Fraction(case["answer"]["frac"]), str(got)
    return math.isclose(float(got), x, rel_tol=1e-8, abs_tol=1e-10), f"{float(got):.10g}"


def run(m):
    """Проверяет один модуль в своём процессе."""
    sys.stdout.reconfigure(encoding="utf-8")
    t0, failed, count, problems, notes = time.time(), [], 0, {}, {}
    importlib.import_module(m["id"])
    importlib.import_module("b" + m["id"][1:])  # банк Interview Mode
    for p in m["problems"]:
        ok, methods = bool(CHECKS.get(p["id"])), []
        if not ok:
            failed.append(f"{p['id']}: нет проверки")
        for method, fn in CHECKS.get(p["id"], []):
            methods.append(method)
            for case in p["cases"]:
                count += 1
                good, info = agrees(fn(**case["params"]), case)
                if not good:
                    ok = False
                    failed.append(f"{p['id']}#{case['variant']} {method}: скрипт {info}, приложение {case['answer']['x']:.10g}")
        problems[p["id"]] = {"ok": ok, "print": p["print"], "methods": sorted(set(methods))}
    for c in m["notes"]:
        count += 1
        expr = c["expr"]
        try:
            good = eval(expr, NS) is True  # выражения пишем мы сами в notes.yaml
        except Exception as e:  # noqa: BLE001
            good, expr = False, f"{expr} → {e}"
        if good:
            notes.setdefault(c["id"], []).append(c["print"])
        else:
            failed.append(f"{c['id']}: {expr}")
    return m["id"], problems, notes, failed, count, time.time() - t0


def main():
    only = set(sys.argv[1:])
    content = json.loads((HERE / ".content.json").read_text(encoding="utf-8"))
    path = HERE / "report.json"
    report = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {"problems": {}, "notes": {}}
    failed, count = [], 0
    todo = [m for m in content if not only or m["id"] in only]
    with ProcessPoolExecutor(max_workers=min(4, len(todo) or 1)) as pool:
        for mid, problems, notes, bad, n, sec in pool.map(run, todo):
            for part, fresh in (("problems", problems), ("notes", notes)):
                report[part] = {k: v for k, v in report[part].items() if not k.startswith(mid + "-")} | fresh
            failed += bad
            count += n
            print(f"{mid}: задач {len(problems)}, примеров {sum(map(len, notes.values()))}, {sec:.1f} с")
    path.write_text(json.dumps(report, ensure_ascii=False, indent=1, sort_keys=True) + "\n", encoding="utf-8")
    if failed:
        print("\nНЕ СОШЛОСЬ:\n" + "\n".join(failed))
        sys.exit(1)
    print(f"Всё сошлось: {count} проверок")


if __name__ == "__main__":
    main()
