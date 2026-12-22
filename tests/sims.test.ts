import { expect, it } from 'vitest'
import { sims } from '../src/sims/m00.compute.ts'
import { sims as m01 } from '../src/sims/m01.compute.ts'
import { sims as m02 } from '../src/sims/m02.compute.ts'
import { sims as m03 } from '../src/sims/m03.compute.ts'
import { sims as m04 } from '../src/sims/m04.compute.ts'
import { sims as m05 } from '../src/sims/m05.compute.ts'
import { sims as m06 } from '../src/sims/m06.compute.ts'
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
it('м01: никто не взял свою шляпу', () => {
  const run = m01.hats({ n: 4 }, makeRng(3)); run.step(N)
  const d = run.snapshot() as { share: number[] }
  ;[9, 8, 6, 0, 1].forEach((k, i) => expect(Math.abs(d.share[i] - k / 24)).toBeLessThan(0.004))
})
it('м02: Монти Холл', () => {
  for (const [n, k] of [[3, 1], [6, 2]]) {
    const run = m02.doors({ n, k }, makeRng(4)); run.step(N)
    const d = run.snapshot() as { move: number; stay: number }
    expect(Math.abs(d.move - (n - 1) / n / (n - 1 - k))).toBeLessThan(0.004)
    expect(Math.abs(d.stay - 1 / n)).toBeLessThan(0.004)
  }
})
it('м02: тест и Байес', () => {
  const run = m02.test({ p: 10, s: 90, f: 10 }, makeRng(5)); run.step(N)
  expect(Math.abs((run.snapshot() as { share: number }).share - 0.5)).toBeLessThan(0.01)
})
it('м03: наклейки и переброс', () => {
  const a = m03.album({ n: 6, max: 40 }, makeRng(6)); a.step(N)
  expect(Math.abs((a.snapshot() as { mean: number }).mean - 14.7)).toBeLessThan(0.05)
  const r = m03.reroll({ t: 4 }, makeRng(7)); r.step(N)
  expect(Math.abs((r.snapshot() as { mean: number }).mean - 4.25)).toBeLessThan(0.01)
})
const near = (a: number, b: number, tol: number) => expect(Math.abs(a - b)).toBeLessThan(tol)
it('м04: биномиальное и палка', () => {
  const b = m04.binom({ n: 10, p: 0.3 }, makeRng(8)); b.step(N)
  const d = b.snapshot() as { mean: number; share: number[] }
  near(d.mean, 3, 0.02); near(d.share[0], 0.7 ** 10, 0.002)
  const s = m04.stick({}, makeRng(9)); s.step(N)
  near((s.snapshot() as { share: number }).share, 0.25, 0.005)
})
it('м05: корреляция и хвосты', () => {
  for (const rho of [-1, -0.5, 0.8]) {
    const r = m05.pairs({ rho }, makeRng(10)); r.step(N)
    near((r.snapshot() as { r: number }).r, rho, 0.01)
  }
  ;[0.0455, Math.exp(-3), 0].forEach((v, kind) => {
    const t = m05.tails({ k: 2, kind }, makeRng(11)); t.step(N)
    const d = t.snapshot() as { own: number; share: number[] }
    near(d.own, v, 0.002); expect(d.share[15]).toBe(d.own)
  })
})
it('м06: разорение и узоры', () => {
  const r = m06.ruin({ a: 2, n: 4, p: 0.4 }, makeRng(12)); r.step(N)
  near((r.snapshot() as { share: number }).share, 4 / 13, 0.005)
  ;[[7, 14], [5, 10], [6, 8], [4, 8]].forEach(([code, mean]) => {
    const w = m06.wait({ code, max: 42 }, makeRng(13)); w.step(N)
    near((w.snapshot() as { mean: number }).mean, mean, 0.12)
  })
})
