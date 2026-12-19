import { expect, it } from 'vitest'
import { sims } from '../src/sims/m00.compute.ts'
import { makeRng } from '../src/sims/rng.ts'

const N = 400_000
it('генератор равномерный', () => {
  const r = makeRng(7); let s = 0, s2 = 0
  for (let i = 0; i < N; i++) { const x = r(); s += x; s2 += x * x }
  expect(s / N).toBeCloseTo(0.5, 2); expect(s2 / N).toBeCloseTo(1 / 3, 2)
})
it('м00: ряд сходится к 1/(1-q)', () => {
  const run = sims.series({ q: 5 / 6 }, makeRng(1)); run.step(N)
  const d = run.snapshot() as { mean: number; reach: number[] }
  expect(Math.abs(d.mean - 6)).toBeLessThan(0.05)
  expect(Math.abs(d.reach[3] - (5 / 6) ** 3)).toBeLessThan(0.005)
})
it('м00: площадь под x^n', () => {
  const run = sims.area({ n: 2, b: 2 }, makeRng(2)); run.step(N)
  expect(Math.abs((run.snapshot() as { area: number }).area - 8 / 3)).toBeLessThan(0.04)
})
