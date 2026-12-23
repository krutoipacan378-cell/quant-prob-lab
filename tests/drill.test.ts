import { expect, it } from 'vitest'
import { dec, DEFAULT, hit, keyOf, KIND_NAMES, OPS, setupOf, sprint, TEST, testOrder, testQuestion, TIMES } from '../src/engine/drill.ts'
import { makeRng } from '../src/sims/rng.ts'

it('настройки и ключ рекорда переводятся друг в друга', () => {
  for (const sec of TIMES) for (const hard of [false, true]) for (const { v } of OPS) {
    const s = { mode: 'sprint' as const, sec, hard, ops: [v] }
    expect(setupOf(keyOf(s))).toEqual(s)
  }
  expect(keyOf({ ...DEFAULT, ops: ['d', 'a'] })).toBe('s120-ad-n') // порядок нажатий не важен
  expect(setupOf('t80')!.mode).toBe('test')
  for (const bad of ['', 's120--n', 's90-a-n', 's120-xa-n', 't81']) expect(setupOf(bad)).toBeNull()
})
it('ответ засчитывается с точкой и запятой, но не раньше времени', () => {
  expect(hit('92,5', '92.5')).toBe(true); expect(hit('92.50', '92.5')).toBe(true); expect(hit(' 28 ', '28')).toBe(true)
  for (const t of ['', '92', '92.', '.', '2e1', '-28']) expect(hit(t, '92.5')).toBe(false)
  expect(hit('28.', '28')).toBe(false)
})
it('десятичная запись точная', () => {
  expect([dec([3, 20]), dec([5, 1]), dec([1, 8]), dec([-7, 2])]).toEqual(['0.15', '5', '0.125', '−3.5'])
  expect(() => dec([1, 3])).toThrow()
})
it('обычные числа как на Zetamac', () => {
  const r = makeRng(1)
  for (let i = 0; i < 5000; i++) {
    const { show, answer } = sprint(DEFAULT, r), [a, op, b] = show.split(' ')
    expect(+answer).toBeGreaterThanOrEqual(2)
    if (op === '+') expect(Math.max(+a, +b)).toBeLessThanOrEqual(100)
    if (op === '×') expect(Math.min(+a, +b)).toBeLessThanOrEqual(12)
    if (op === '÷') expect(+b).toBeLessThanOrEqual(12)
  }
})
it('в тесте 80 вопросов, все виды поровну', () => {
  const r = makeRng(2), order = testOrder(r)
  expect(order).toHaveLength(TEST.count)
  for (const k of KIND_NAMES) expect(order.filter((x) => x === k)).toHaveLength(TEST.count / KIND_NAMES.length)
  order.forEach((_, i) => { const q = testQuestion(i, r, order); expect(q.options).toHaveLength(4); expect(q.options).toContain(q.answer) })
})
