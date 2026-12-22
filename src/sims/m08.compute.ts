import type { Rng, SimFactory } from './types.ts'

const normal = (rnd: Rng) => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd())

/** Доверительный интервал среднего по n нормальным измерениям (правда 0, сигма 1) шириной ±k сигм. */
const ci: SimFactory = ({ n, k }, rnd) => {
  const first: number[] = [], half = k / Math.sqrt(n)
  let runs = 0, hit = 0
  return {
    step(m) {
      for (let r = 0; r < m; r++) {
        let s = 0
        for (let i = 0; i < n; i++) s += normal(rnd)
        const mean = s / n
        if (Math.abs(mean) <= half) hit++
        if (first.length < 50) first.push(mean)
        runs++
      }
    },
    snapshot: () => ({ cover: hit / runs, first }),
  }
}

export const SLOPE = 1
export const xs = (n: number) => Array.from({ length: n }, (_, i) => -1 + (2 * i) / (n - 1))
/** Регрессия по n точкам: y = x + шум с сигмой s. Смотрим, как гуляет найденный наклон. */
const reg: SimFactory = ({ n, s }, rnd) => {
  const x = xs(n), sxx = x.reduce((a, v) => a + v * v, 0), lines: [number, number][] = []
  let runs = 0, sum = 0, sq = 0, pts: [number, number][] = []
  return {
    step(m) {
      for (let r = 0; r < m; r++) {
        let sy = 0, sxy = 0
        const keep: [number, number][] | null = runs === 0 ? [] : null
        for (const v of x) { const y = SLOPE * v + s * normal(rnd); sy += y; sxy += v * y; keep?.push([v, y]) }
        const b = sxy / sxx
        if (keep) pts = keep
        if (lines.length < 40) lines.push([sy / n, b])
        runs++; sum += b; sq += b * b
      }
    },
    snapshot: () => ({ sd: Math.sqrt(Math.max(0, sq / runs - (sum / runs) ** 2)), mean: sum / runs, lines, pts }),
  }
}

export const sims = { ci, reg }
