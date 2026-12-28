// Задача с подставленными числами.
import { approx, calc, valToTeX, type Val } from './expr.ts'
import type { Params, Problem } from './types.ts'

export type Instance = Problem & { variant: number; env: Params; value: Val }

export const variantCount = (p: Problem) => 1 + (p.variants?.length ?? 0)

const VARS_SAMPLE = [0.37, 0.61, 0.83, 0.29, 0.53]

const form = (n: number, [one, few, many]: string[]) =>
  n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many

/** {{n|раз|раза|раз}} и {{=n-1|раз|раза|раз}} — число с нужной формой слова, {{n}} — число, {{=n+1}} — точное значение выражения, {{~n/7}} — приближение. */
export function fill(text: string, env: Params): string {
  return text.replace(/\{\{([=~]?)([^}]+)\}\}/g, (_, mode: string, expr: string) => {
    const [e, ...words] = expr.split('|').map((s) => s.trim())
    if (words.length) {
      if (words.length !== 3 || mode === '~' || (!mode && !(e in env))) throw new Error(`Неверная форма числа: ${expr}`)
      const n = mode ? calc(e, env).x : Number(env[e])
      return `${n}\u00a0${form(n, words)}`
    }
    if (!mode) {
      if (!(e in env)) throw new Error(`Нет параметра ${e}`)
      const v = env[e]
      return typeof v === 'number' ? String(v) : valToTeX(calc(v))
    }
    const v = calc(e, env)
    return mode === '~' ? approx(v.x) : valToTeX(v)
  }).replace(/(?<!C_\{[^}]*\})\^\{ ?1 ?\}/g, '') // x в первой степени пишется без показателя, но C_n^1 остаётся
}

export function instantiate(p: Problem, variant = 0): Instance {
  const k = variant % variantCount(p)
  const env: Params = { ...p.params, ...(k > 0 ? p.variants![k - 1] : {}) }
  const f = (s: string) => fill(s, env)
  const sample = Object.fromEntries((p.vars ?? []).map((v, i) => [v, VARS_SAMPLE[i]]))
  return {
    ...p, variant: k, env,
    title: f(p.title), text: f(p.text), hints: p.hints.map(f), solution: f(p.solution),
    wrong: p.wrong?.map((w) => ({ value: w.value, why: f(w.why) })),
    value: calc(p.answer, { ...env, ...sample }),
  }
}
