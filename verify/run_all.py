"""Проверка всего содержания.

  npm run verify               всё
  python verify/run_all.py m00 один модуль (сначала node scripts/export-content.mjs)

Пишет verify/report.json. Сборка не пройдёт, если у задачи нет успешной проверки.
"""
import importlib
import json
import math
import sys
import time
from fractions import Fraction
from pathlib import Path

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE))
sys.stdout.reconfigure(encoding="utf-8")
from lib import CHECKS, F, MC, close, deriv, integ  # noqa: E402

NS = {**{k: getattr(math, k) for k in dir(math) if not k.startswith("_")},
      "F": F, "close": close, "integ": integ, "deriv": deriv}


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


def main():
    only = set(sys.argv[1:])
    content = json.loads((HERE / ".content.json").read_text(encoding="utf-8"))
    path = HERE / "report.json"
    report = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {"problems": {}, "notes": {}}
    failed, count = [], 0
    for m in content:
        if only and m["id"] not in only:
            continue
        t0 = time.time()
        importlib.import_module(m["id"])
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
            report["problems"][p["id"]] = {"ok": ok, "print": p["print"], "methods": sorted(set(methods))}
        for k in [k for k in report["notes"] if k.startswith(m["id"])]:
            del report["notes"][k]
        for c in m["notes"]:
            count += 1
            try:
                good = eval(c["expr"], NS) is True  # выражения пишем мы сами в notes.yaml
            except Exception as e:  # noqa: BLE001
                good, c["expr"] = False, f"{c['expr']} → {e}"
            if good:
                report["notes"].setdefault(c["id"], []).append(c["print"])
            else:
                failed.append(f"{c['id']}: {c['expr']}")
        known = {p["id"] for p in m["problems"]}
        for k in [k for k in report["problems"] if k.startswith(m["id"]) and k not in known]:
            del report["problems"][k]
        print(f"{m['id']}: задач {len(m['problems'])}, примеров {len(m['notes'])}, {time.time() - t0:.1f} с")
    path.write_text(json.dumps(report, ensure_ascii=False, indent=1, sort_keys=True) + "\n", encoding="utf-8")
    if failed:
        print("\nНЕ СОШЛОСЬ:\n" + "\n".join(failed))
        sys.exit(1)
    print(f"Всё сошлось: {count} проверок")


if __name__ == "__main__":
    main()
