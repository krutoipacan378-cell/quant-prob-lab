import type { SimFactory } from './types.ts'

/** Сколько пачек до полного набора из n наклеек. hist[t]: сколько раз понадобилось ровно t (последняя ячейка: больше). */
const album: SimFactory = ({ n, max }, rnd) => {
  const hist = new Array<number>(max + 2).fill(0), seen = new Int32Array(n)
  let runs = 0, total = 0
  return {
    step(k) {
      for (let r = 0; r < k; r++) {
        runs++ // метка этого набора, чтобы не чистить массив
        let t = 0, got = 0
        while (got < n) { const c = Math.floor(rnd() * n); t++; if (seen[c] !== runs) { seen[c] = runs; got++ } }
        total += t
        hist[Math.min(t, max + 1)]++
      }
    },
    snapshot: () => ({ mean: total / runs, share: hist.map((h) => h / runs) }),
  }
}

/** Кубик с одним перебросом: забираем число не меньше порога t, иначе бросаем второй раз. */
const reroll: SimFactory = ({ t }, rnd) => {
  let runs = 0, total = 0
  const die = () => 1 + Math.floor(rnd() * 6)
  return {
    step(k) { for (let i = 0; i < k; i++) { const x = die(); total += x >= t ? x : die(); runs++ } },
    snapshot: () => ({ mean: total / runs }),
  }
}

export const sims = { album, reroll }
