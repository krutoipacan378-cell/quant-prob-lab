import type { SimFactory } from './types.ts'

/** Точки, в которых рисуем путь доли: 1..n, не больше 200 штук. */
export const marks = (n: number) => [...new Set(Array.from({ length: 200 }, (_, i) => Math.max(1, Math.round(((i + 1) * n) / 200))))]

/** Доля успехов в n попытках с шансом p: средний квадратичный промах мимо p. */
const lln: SimFactory = ({ p, n }, rnd) => {
  const paths: number[][] = [], at = marks(n)
  let runs = 0, sq = 0
  return {
    step(k) {
      for (let r = 0; r < k; r++) {
        const keep: number[] | null = paths.length < 12 ? [] : null
        let hit = 0
        for (let i = 1, j = 0; i <= n; i++) {
          if (rnd() < p) hit++
          if (keep && i === at[j]) { keep.push(hit / i); j++ }
        }
        sq += (hit / n - p) ** 2; runs++
        if (keep) paths.push(keep)
      }
    },
    snapshot: () => ({ rms: Math.sqrt(sq / runs), paths }),
  }
}

/** Ячейки гистограммы стандартизованной суммы. */
export const LO = -4, STEP = 0.25, CELLS = 32
/** Сумма n слагаемых, приведённая к среднему 0 и сигме 1. kind: 0 равномерное, 1 экспоненциальное, 2 две горки. */
const clt: SimFactory = ({ kind, n }, rnd) => {
  const hist = new Array<number>(CELLS).fill(0)
  let runs = 0, out = 0
  const draw = [
    () => (rnd() - 0.5) * Math.sqrt(12),
    () => -Math.log(1 - rnd()) - 1,
    // модуль равномерен от 0.7 до 1, знак случайный; средний квадрат 0.73
    () => ((rnd() < 0.5 ? 1 : -1) * (0.7 + 0.3 * rnd())) / Math.sqrt(0.73),
  ][kind]
  return {
    step(k) {
      for (let r = 0; r < k; r++) {
        let s = 0
        for (let i = 0; i < n; i++) s += draw()
        const z = s / Math.sqrt(n), j = Math.floor((z - LO) / STEP)
        if (j >= 0 && j < CELLS) hist[j]++
        if (Math.abs(z) > 1) out++
        runs++
      }
    },
    snapshot: () => ({ out: out / runs, height: hist.map((h) => h / runs / STEP) }),
  }
}

export const sims = { lln, clt }
