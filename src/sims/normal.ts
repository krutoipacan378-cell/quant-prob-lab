/** Вероятность нормальной уйти дальше k сигм: интеграл Симпсона, точности хватает для графика. */
export function normalTail(k: number) {
  const f = (x: number) => Math.exp((-x * x) / 2) * Math.sqrt(2 / Math.PI), n = 200, h = (9 - k) / n
  let s = f(k) + f(9)
  for (let i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * f(k + i * h)
  return (s * h) / 3
}

export const density = (z: number) => Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI)
