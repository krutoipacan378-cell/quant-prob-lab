import type { SimFactory } from './types.ts'

export const BETS = 100
/** Сто ставок доли f по честному коэффициенту 2, шанс выигрыша p. Копим логарифм капитала. */
const kelly: SimFactory = ({ p, f }, rnd) => {
  const up = Math.log10(1 + f), down = Math.log10(1 - f), paths: number[][] = []
  let runs = 0, sum = 0, below = 0
  return {
    step(m) {
      for (let r = 0; r < m; r++) {
        const keep: number[] | null = paths.length < 30 ? [0] : null
        let x = 0
        for (let i = 0; i < BETS; i++) { x += rnd() < p ? up : down; keep?.push(x) }
        if (keep) paths.push(keep)
        runs++; sum += x; if (x < -1e-9) below++
      }
    },
    snapshot: () => ({ growth: (sum * Math.LN10) / (runs * BETS), below: below / runs, paths }),
  }
}

export const SHIFT = 10, TRADERS = 20, STEPS = 21
export const spreadAt = (i: number) => (i * SHIFT) / (STEPS - 1)
/** День маркетмейкера: справедливая цена 50, настоящая 40 или 60, котировки 50 ± s. Сразу для всех s из сетки. */
const maker: SimFactory = ({ share }, rnd) => {
  const sum = new Array<number>(STEPS).fill(0)
  let runs = 0
  return {
    step(m) {
      for (let r = 0; r < m; r++) {
        const up = rnd() < 0.5 // цена одна на весь день
        for (let t = 0; t < TRADERS; t++) {
          const knows = rnd() < share
          const buys = knows ? up : rnd() < 0.5
          // незнающий согласен переплатить не больше случайного числа от 0 до 10
          const limit = knows ? SHIFT : rnd() * SHIFT
          const hurt = buys === up ? SHIFT : -SHIFT // на сколько настоящая цена против маркетмейкера
          for (let i = 0; i < STEPS; i++) if (spreadAt(i) < limit) sum[i] += spreadAt(i) - hurt
        }
        runs++
      }
    },
    snapshot: () => ({ mean: sum.map((s) => s / runs) }),
  }
}

export const sims = { kelly, maker }
