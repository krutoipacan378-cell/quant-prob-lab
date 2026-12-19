// Задача с подставленными числами.
import { approx, calc, valToTeX, type Val } from './expr.ts'
import type { Params, Problem } from './types.ts'

export type Instance = Problem & { variant: number; env: Params; value: Val }

export const variantCount = (p: Problem) => 1 + (p.variants?.length ?? 0)

const VARS_SAMPLE = [0.37, 0.61, 0.83, 0.29, 0.53]

/** {{n}} — число, {{=n+1}} — точное значение выражения, {{~n/7}} — приближение. */
export function fill(text: string, env: Params): string {
  return text.replace(/\{\{([=~]?)([^}]+)\}\}/g, (_, mode: string, expr: string) => {
    const e = expr.trim()
    if (!mode) {
      if (!(e in env)) throw new Error(`Нет параметра ${e}`)
      const v = env[e]
      return typeof v === 'number' ? String(v) : valToTeX(calc(v))
    }
    const v = calc(e, env)
    return mode === '~' ? approx(v.x) : valToTeX(v)
  }).replace(/\^\{ ?1 ?\}/g, '') // x в первой степени пишется без показателя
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
