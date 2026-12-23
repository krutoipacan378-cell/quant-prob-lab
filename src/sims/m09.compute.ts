import type { SimFactory } from './types.ts'

/** Сетка частот орла: на каждой идёт своя серия партий. */
export const GRID = 21
export const WIN_HH = 3, WIN_TT = 1

/** Орлянка: два орла +3, две решки +1, стороны разные −c. Соперник считает твои орлы и отвечает лучшим образом. */
const pennies: SimFactory = ({ c }, rnd) => {
  const heads = new Array<number>(GRID).fill(0), sum = new Array<number>(GRID).fill(0)
  let runs = 0
  return {
    step(m) {
      for (let r = 0; r < m; r++) {
        for (let i = 0; i < GRID; i++) {
          const tails = runs - heads[i]
          const his = WIN_HH * heads[i] - c * tails < WIN_TT * tails - c * heads[i] // орёл, если он обходится дешевле
          const mine = rnd() < i / (GRID - 1)
          sum[i] += mine === his ? (mine ? WIN_HH : WIN_TT) : -c
          if (mine) heads[i]++
        }
        runs++
      }
    },
    snapshot: () => ({ mean: sum.map((s) => s / runs) }),
  }
}

export const BINS = 25
/** Аукцион, ценности равномерны от 0 до 1. kind 0: первая цена со ставкой (n−1)/n от ценности, kind 1: вторая цена. */
const auction: SimFactory = ({ n, kind }, rnd) => {
  const count = new Array<number>(BINS).fill(0)
  let runs = 0, sum = 0
  return {
    step(m) {
      for (let r = 0; r < m; r++) {
        let top = 0, next = 0
        for (let i = 0; i < n; i++) { const v = rnd(); if (v > top) { next = top; top = v } else if (v > next) next = v }
        const pay = kind ? next : (top * (n - 1)) / n
        count[Math.min(BINS - 1, Math.floor(pay * BINS))]++
        sum += pay; runs++
      }
    },
    snapshot: () => ({ mean: sum / runs, share: count.map((k) => k / runs) }),
  }
}

export const sims = { pennies, auction }
