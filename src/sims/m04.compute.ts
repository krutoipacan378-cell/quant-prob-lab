import type { SimFactory } from './types.ts'

/** n испытаний с шансом p. hist[k]: в какой доле серий было ровно k успехов. */
const binom: SimFactory = ({ n, p }, rnd) => {
  const hist = new Array<number>(n + 1).fill(0)
  let runs = 0, total = 0
  return {
    step(k) {
      for (let r = 0; r < k; r++) {
        let s = 0
        for (let i = 0; i < n; i++) if (rnd() < p) s++
        hist[s]++; total += s; runs++
      }
    },
    snapshot: () => ({ mean: total / runs, share: hist.map((h) => h / runs) }),
  }
}

/** Палка с двумя случайными разломами: точка (x, y) в квадрате, ok значит «треугольник сложился». */
const stick: SimFactory = (_, rnd) => {
  const pts: [number, number, boolean][] = []
  let hit = 0, runs = 0
  return {
    step(k) {
      for (let r = 0; r < k; r++) {
        const x = rnd(), y = rnd(), a = Math.min(x, y), b = Math.max(x, y)
        const ok = Math.max(a, b - a, 1 - b) < 0.5
        if (ok) hit++
        runs++
        if (pts.length < 2500) pts.push([x, y, ok])
      }
    },
    snapshot: () => ({ share: hit / runs, pts }),
  }
}

export const sims = { binom, stick }
