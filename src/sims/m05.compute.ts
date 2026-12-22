import type { SimFactory } from './types.ts'

/** Пары нормальных величин с корреляцией rho. Считаем выборочную корреляцию. */
const pairs: SimFactory = ({ rho }, rnd) => {
  const pts: [number, number][] = [], c = Math.sqrt(1 - rho * rho)
  let n = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0
  return {
    step(k) {
      for (let i = 0; i < k; i++) {
        const r = Math.sqrt(-2 * Math.log(1 - rnd())), a = 2 * Math.PI * rnd()
        const x = r * Math.cos(a), y = rho * x + c * r * Math.sin(a)
        n++; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y
        if (pts.length < 1500) pts.push([x, y])
      }
    },
    snapshot: () => {
      const v = (n * sxx - sx * sx) * (n * syy - sy * sy)
      return { r: v > 0 ? (n * sxy - sx * sy) / Math.sqrt(v) : null, pts }
    },
  }
}

/** Как часто величина уходит дальше k сигм. kind: 0 нормальная, 1 экспоненциальная, 2 монета ±1. */
export const GRID = Array.from({ length: 36 }, (_, i) => 0.5 + i / 10)
const tails: SimFactory = ({ k, kind }, rnd) => {
  const hits = new Array<number>(GRID.length).fill(0)
  let n = 0, own = 0
  const draw = [
    () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd()),
    () => -Math.log(1 - rnd()) - 1,
    () => (rnd() < 0.5 ? 1 : -1),
  ][kind]
  return {
    step(m) {
      for (let i = 0; i < m; i++) {
        const z = Math.abs(draw())
        n++
        if (z >= k - 1e-9) own++
        for (let j = 0; j < GRID.length && GRID[j] <= z + 1e-9; j++) hits[j]++
      }
    },
    snapshot: () => ({ own: own / n, share: hits.map((h) => h / n) }),
  }
}

export const sims = { pairs, tails }
