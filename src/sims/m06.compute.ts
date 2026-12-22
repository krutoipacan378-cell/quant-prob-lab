import type { SimFactory } from './types.ts'

/** Разорение игрока: старт a, стоп на 0 или n, шанс выиграть партию p. */
const ruin: SimFactory = ({ a, n, p }, rnd) => {
  const paths: number[][] = []
  let runs = 0, win = 0, steps = 0
  return {
    step(k) {
      for (let r = 0; r < k; r++) {
        const keep = paths.length < 12 ? [a] : null
        let x = a
        while (x > 0 && x < n) { x += rnd() < p ? 1 : -1; steps++; if (keep && keep.length < 400) keep.push(x) }
        if (x === n) win++
        if (keep) paths.push(keep)
        runs++
      }
    },
    snapshot: () => ({ share: win / runs, time: steps / runs, paths }),
  }
}

/** Сколько бросков ждать узор из трёх: code это биты, О = 1. hist[t]: доля серий ровно из t бросков. */
const wait: SimFactory = ({ code, max }, rnd) => {
  const hist = new Array<number>(max + 2).fill(0)
  let runs = 0, total = 0
  return {
    step(k) {
      for (let r = 0; r < k; r++) {
        let last = 0, t = 0
        do { last = ((last << 1) | (rnd() < 0.5 ? 1 : 0)) & 7; t++ } while (t < 3 || last !== code)
        hist[Math.min(t, max + 1)]++; total += t; runs++
      }
    },
    snapshot: () => ({ mean: total / runs, share: hist.map((h) => h / runs) }),
  }
}

export const sims = { ruin, wait }
