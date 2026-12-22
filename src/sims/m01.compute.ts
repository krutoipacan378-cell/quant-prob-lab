import type { SimFactory } from './types.ts'

/** n гостей разбирают шляпы наугад. hist[k]: в какой доле случаев свою взяли ровно k человек. */
const hats: SimFactory = ({ n }, rnd) => {
  const hist = new Array<number>(n + 1).fill(0), a = Array.from({ length: n }, (_, i) => i)
  let runs = 0
  return {
    step(k) {
      for (let r = 0; r < k; r++) {
        for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
        let own = 0
        for (let i = 0; i < n; i++) if (a[i] === i) own++
        hist[own]++; runs++
      }
    },
    snapshot: () => ({ share: hist.map((h) => h / runs) }),
  }
}

export const sims = { hats }
