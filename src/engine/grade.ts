// Проверка ответа: верно, неверно (и почему), слишком грубо или не разобрать.
import { calc, evaluate, ExprError, hasDecimal, parse, toTeX, type Node, type Val } from './expr.ts'
import type { Instance } from './problem.ts'

export type Grade =
  | { status: 'empty' }
  | { status: 'unreadable'; message: string }
  | { status: 'coarse'; message: string }
  | { status: 'wrong'; why: string; matched: boolean }
  | { status: 'right' }

const COARSE = 'Округлено слишком грубо. Введи хотя бы три значащие цифры или точную дробь.'

export function preview(input: string, vars: string[] = []): { tex: string } | { error: string } | null {
  if (!input.trim()) return null
  try { return { tex: toTeX(parse(input, vars)) } }
  catch (e) { return { error: e instanceof ExprError ? e.message : 'Не могу прочитать' } }
}

export const same = (a: Val, b: Val): boolean => {
  if (a.q && b.q) return a.q.n === b.q.n && a.q.d === b.q.d
  return Math.abs(a.x - b.x) <= 1e-9 * Math.max(1e-12, Math.abs(a.x), Math.abs(b.x))
}

/** Чистая десятичная запись: «0.1667», «-16.67%». Возвращает число знаков после запятой и значащих цифр. */
function decimalShape(n: Node): { places: number; sig: number } | null {
  if (n.t === 'neg') return decimalShape(n.a)
  if (n.t === 'pct') { const s = decimalShape(n.a); return s && { ...s, places: s.places + 2 } }
  if (n.t !== 'num') return null
  const [, frac = ''] = n.raw.split('.')
  return { places: frac.length, sig: n.raw.replace('.', '').replace(/^0+/, '').length }
}

/** Насколько приближённый ответ похож на точный. */
export function closeness(node: Node, user: Val, exact: Val): 'same' | 'rounded' | 'coarse' | 'no' {
  if (same(user, exact)) return 'same'
  const shape = decimalShape(node)
  const err = Math.abs(user.x - exact.x)
  if (shape && shape.sig >= 9 && err <= 1e-8 * Math.abs(exact.x)) return 'rounded' // число с калькулятора
  if (shape) {
    const step = 10 ** -shape.places
    const fits = err <= step * 0.5 * (1 + 1e-9) + 1e-13 * Math.abs(exact.x) || (err < step * (1 - 1e-9) && Math.abs(user.x) < Math.abs(exact.x))
    // 0.65 вместо 0.6501 и 27000 вместо 26967.7: ровно три (или больше) верные цифры, нули на конце можно не писать.
    // Целый ответ округлять нельзя: там спрашивают точное число.
    if (user.x !== 0 && Math.abs(exact.x - Math.round(exact.x)) > 1e-9) for (let d = 3; d <= 8; d++) if (Number(exact.x.toPrecision(d)) === user.x) return 'rounded'
    if (!fits || shape.sig === 0) return 'no'
    // точное значение само записывается этими знаками: значит, ответ просто другой
    const scaled = exact.x / step
    if (Math.abs(scaled - Math.round(scaled)) < 1e-9) return 'no'
    return shape.sig >= 3 ? 'rounded' : 'coarse'
  }
  if (hasDecimal(node) && err <= 2e-3 * Math.abs(exact.x)) return 'rounded'
  return 'no'
}

export function grade(input: string, p: Instance): Grade {
  if (!input.trim()) return { status: 'empty' }
  const vars = p.vars ?? []
  let node: Node, user: Val
  try {
    node = parse(input, vars)
    if (vars.length) return gradeFormula(node, p, vars)
    user = evaluate(node)
  } catch (e) {
    return { status: 'unreadable', message: e instanceof ExprError ? e.message : 'Не могу прочитать ответ' }
  }

  if (p.range) {
    const lo = calc(p.range[0], p.env).x, hi = calc(p.range[1], p.env).x
    if (user.x >= lo && user.x <= hi) return { status: 'right' }
    return { status: 'wrong', matched: false, why: user.x < lo ? 'Оценка слишком мала.' : 'Оценка слишком велика.' }
  }

  const c = closeness(node, user, p.value)
  if (c === 'same' || c === 'rounded') return { status: 'right' }
  // типичная ошибка важнее «грубого округления»: 0.5 вместо 6/11 — это ошибка, а не округление
  for (const w of p.wrong ?? []) {
    const m = closeness(node, user, calc(w.value, p.env))
    if (m === 'same' || m === 'rounded') return { status: 'wrong', why: w.why, matched: true }
  }
  if (c === 'coarse') return { status: 'coarse', message: COARSE }
  return { status: 'wrong', ...diagnose(user.x, p) }
}

function gradeFormula(node: Node, p: Instance, vars: string[]): Grade {
  const target = parse(p.answer, [...Object.keys(p.env), ...vars])
  const points = [0.37, 0.61, 0.23, 0.79, 0.47].map((s, i) =>
    Object.fromEntries(vars.map((v, j) => [v, (s + 0.171 * j * (i + 1)) % 1 || 0.5])))
  const eq = (other: Node) => points.every((pt) => {
    try { return Math.abs(evaluate(node, pt).x - evaluate(other, { ...p.env, ...pt }).x) < 1e-7 } catch { return false }
  })
  if (eq(target)) return { status: 'right' }
  for (const w of p.wrong ?? []) if (eq(parse(w.value, [...Object.keys(p.env), ...vars]))) return { status: 'wrong', why: w.why, matched: true }
  return { status: 'wrong', matched: false, why: 'Формула не совпадает. Подставь простое значение и сравни с ручным расчётом.' }
}

/** Общие проверки, когда ответ не совпал ни с одной типичной ошибкой. */
export function diagnose(x: number, p: Instance): { why: string; matched: boolean } {
  const a = p.value.x
  const is = (v: number) => Number.isFinite(v) && Math.abs(x - v) <= 2e-3 * Math.max(Math.abs(v), 1e-9)
  const hit = (why: string) => ({ why, matched: true })
  if (a !== 0 && is(-a)) return hit('Число верное, а знак противоположный.')
  if (p.prob) {
    if (is(100 * a)) return hit('Похоже, это проценты. Поставь знак % или запиши долей единицы.')
    if (x < 0) return hit('Вероятность не бывает отрицательной.')
    if (x > 1) return hit('Вероятность не бывает больше 1.')
    if (is(1 - a)) return hit('Это вероятность противоположного события.')
  }
  if (a !== 0 && a !== 1 && is(1 / a)) return hit('Дробь перевёрнута: проверь, что на что делится.')
  if (Number.isInteger(a) && Math.abs(x - a) === 1) return hit('Промах на единицу: проверь, входят ли крайние значения.')
  if (is(2 * a)) return hit('Ответ ровно вдвое больше: что-то посчитано два раза.')
  if (is(a / 2)) return hit('Ответ ровно вдвое меньше: половина случаев потерялась.')
  if (Math.abs(x - a) <= 0.02 * Math.abs(a)) return { why: 'Очень близко, но не точно. Проверь арифметику и округление.', matched: false }
  return { why: 'Такой ответ не получается ни из одной частой ошибки. Проверь ход решения с подсказкой.', matched: false }
}
