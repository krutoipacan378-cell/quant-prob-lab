import type { Rng } from './types.ts'
/** sfc32: быстрый генератор с длинным периодом. */
export function makeRng(seed: number): Rng {
  let a = 0x9e3779b9, b = 0x243f6a88, c = seed | 0, d = 1
  const next = () => {
    const t = (((a + b) | 0) + d) | 0
    d = (d + 1) | 0
    a = b ^ (b >>> 9); b = (c + (c << 3)) | 0
    c = ((c << 21) | (c >>> 11)) + t | 0
    return (t >>> 0) / 4294967296
  }
  for (let i = 0; i < 16; i++) next()
  return next
}
