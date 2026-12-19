import type { SimFactory } from './types.ts'

/** Сколько попыток до первого успеха, если каждая неудачна с вероятностью q. В среднем 1 + q + q² + … */
const series: SimFactory = ({ q }, rnd) => {
  const hist = new Array<number>(31).fill(0) // hist[k]: дошли до попытки k+1
  let total = 0, n = 0
  return {
    step(k) {
      for (let i = 0; i < k; i++) {
        let t = 1
        while (rnd() < q) t++
        total += t; n++
        for (let j = 0; j < Math.min(t, 31); j++) hist[j]++
      }
    },
    snapshot: () => ({ mean: total / n, reach: hist.map((h) => h / n) }),
  }
}

/** Бросаем точки в прямоугольник и считаем долю попавших под кривую. */
const area: SimFactory = ({ n: pow, b }, rnd) => {
  const top = b ** pow
  const pts: [number, number, boolean][] = []
  let hit = 0, n = 0
  return {
    step(k) {
      for (let i = 0; i < k; i++) {
        const x = rnd() * b, y = rnd() * top, ok = y <= x ** pow
        if (ok) hit++
        n++
        if (pts.length < 2500) pts.push([x, y, ok])
      }
    },
    snapshot: () => ({ area: (hit / n) * b * top, share: hit / n, pts }),
  }
}

export const sims = { series, area }
