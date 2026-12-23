"""Счёт в уме: разбираем каждый пример с экрана и решаем его в точных дробях.

Приложение придумывает примеры на ходу, поэтому проверяем генератор на 160 тысячах примеров.
"""
import json
import re
import sys
from collections import Counter
from fractions import Fraction as F
from pathlib import Path

HERE = Path(__file__).parent
sys.stdout.reconfigure(encoding="utf-8")
NUM = r"\d+(?:\.\d+)?"


def number(s):
    """Число или дробь, как они написаны в варианте ответа."""
    m = re.fullmatch(r"\\dfrac\{(\d+)\}\{(\d+)\}", s)
    if m:
        a, b = map(int, m.groups())
        assert F(a, b).denominator == b, f"дробь {s} не сокращена"
        return F(a, b)
    assert re.fullmatch(NUM, s), f"не число: {s!r}"
    return F(s)


def solve(show):
    """Ответ на пример. В примерах со знаком вопроса находим неизвестное."""
    s = show.strip("$")
    if m := re.fullmatch(rf"({NUM})% от ({NUM})", s):
        return F(m[1]) * F(m[2]) / 100
    if m := re.fullmatch(rf"\? ([+−×÷]) ({NUM}) = ({NUM})", s):
        a, b = F(m[2]), F(m[3])
        return {"+": b - a, "−": b + a, "×": b / a, "÷": b * a}[m[1]]
    a, op, b = s.split(" ")
    a, b = number(a), number(b)
    return {"+": a + b, "−": a - b, "-": a - b, "×": a * b, r"\cdot": a * b, "÷": a / b, r"\div": a / b}[op]


def main():
    data = json.loads((HERE / ".drill.json").read_text(encoding="utf-8"))
    bad, kinds, place = [], Counter(), Counter()
    for q in data["items"]:
        kinds[q["kind"]] += 1
        try:
            want, got = solve(q["show"]), number(q["answer"].strip("$"))
            assert got == want, f"ответ {got}, верно {want}"
            assert want > 0, "ответ не положительный"
            if "options" in q:
                values = [number(o.strip("$")) for o in q["options"]]
                assert len(values) == 4 and len(set(values)) == 4, f"варианты повторяются: {q['options']}"
                assert values.count(want) == 1, f"верного варианта нет: {q['options']}"
                assert min(values) > 0, f"вариант не положительный: {q['options']}"
                place[values.index(want)] += 1
        except (AssertionError, ValueError, KeyError) as e:
            bad.append(f"{q['kind']}: {q['show']} = {q['answer']}: {e}")
    share = [place[i] / sum(place.values()) for i in range(4)]
    if max(share) - min(share) > 0.02:
        bad.append(f"верный ответ стоит на одних местах чаще: {share}")
    path = HERE / "report.json"
    report = json.loads(path.read_text(encoding="utf-8"))
    report["drill"] = {"ok": not bad, "print": data["print"], "checked": len(data["items"])}
    path.write_text(json.dumps(report, ensure_ascii=False, indent=1, sort_keys=True) + "\n", encoding="utf-8")
    if bad:
        print(f"НЕ СОШЛОСЬ в устном счёте: {len(bad)}\n" + "\n".join(bad[:20]))
        sys.exit(1)
    print(f"Счёт в уме: примеров {len(data['items'])}, видов {len(kinds)}, все сошлись")


if __name__ == "__main__":
    main()
