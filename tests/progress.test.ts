import { expect, it } from 'vitest'
import {
  addDays, bestOf, dueIds, emptyDraft, emptyProgress, finish, mastery, parseProgress, recordDrill, review, setDraft, solvedDrills, streak, weakTopics,
} from '../src/engine/progress.ts'

const D = '2026-12-20'

it('чистое решение не попадает в повторение, ошибка попадает', () => {
  let p = finish(emptyProgress(), 'a', D)
  expect(p.solved.a.quality).toBe('clean')
  expect(p.srs.a).toBeUndefined()
  p = finish(setDraft(p, 'b', { ...emptyDraft(), wrongs: 1 }), 'b', D)
  expect(p.solved.b.quality).toBe('hinted')
  expect(p.srs.b.due).toBe('2026-12-21')
  expect(p.drafts.b).toBeUndefined()
  expect(p.days[D]).toBe(2)
})

it('повторное решение не портит первую оценку', () => {
  let p = finish(emptyProgress(), 'a', D)
  p = finish(setDraft(p, 'a', { ...emptyDraft(), shown: true }), 'a', D)
  expect(p.solved.a.quality).toBe('clean')
})

it('интервалы 1, 3, 7, 16, 35 и сброс после ошибки', () => {
  let p = finish(setDraft(emptyProgress(), 'a', { ...emptyDraft(), shown: true }), 'a', D)
  let day = D
  for (const gap of [1, 3, 7, 16, 35]) {
    day = addDays(day, gap)
    expect(dueIds(p, addDays(day, -1))).toEqual([])
    expect(dueIds(p, day)).toEqual(['a'])
    p = review(p, 'a', true, day)
  }
  expect(p.srs.a).toBeUndefined()
  expect(p.solved.a.recovered).toBe(true)

  p = finish(setDraft(emptyProgress(), 'b', { ...emptyDraft(), hints: 1 }), 'b', D)
  p = review(p, 'b', true, '2026-12-21')
  p = review(p, 'b', false, '2026-12-24')
  expect(p.srs.b).toEqual({ due: '2026-12-25', step: 0, variant: 3 })
})

it('серия дней переживает границу года и утро без занятий', () => {
  const p = { ...emptyProgress(), days: { '2026-12-30': 1, '2026-12-31': 2, '2027-01-01': 1 } }
  expect(streak(p, '2027-01-01')).toBe(3)
  expect(streak(p, '2027-01-02')).toBe(3)
  expect(streak(p, '2027-01-03')).toBe(0)
})

it('освоение и слабые темы', () => {
  const qs = [{ id: 'a', topic: 't1' }, { id: 'b', topic: 't2' }, { id: 'c', topic: 't2', boss: true }, { id: 'f', topic: 't3', range: [] }]
  let p = finish(emptyProgress(), 'a', D)
  p = finish(setDraft(p, 'b', { ...emptyDraft(), shown: true }), 'b', D)
  expect(mastery(p, qs)).toBe(40) // (1 + 0.2) / 3
  expect(weakTopics(p, qs)).toEqual([{ topic: 't2', score: 0.2 }])
  expect(mastery(['a', 'b', 'c'].reduce((s, id) => finish(s, id, D), emptyProgress()), qs)).toBe(100)
})

it('импорт: свой файл возвращается целиком, чужой отклоняется, битые записи выбрасываются', () => {
  const p = finish(emptyProgress(), 'a', D)
  expect(parseProgress(JSON.parse(JSON.stringify(p)))).toEqual(p)
  for (const bad of [null, [], {}, 'x', { version: 2, solved: {} }]) expect(parseProgress(bad)).toBeNull()
  const dirty = { ...p, solved: { ...p.solved, z: { quality: 'god' } }, srs: { q: 1 }, days: 'x' }
  expect(parseProgress(dirty)).toMatchObject({ solved: p.solved, srs: {}, days: {} })
})

it('записи о заменённых задачах отбрасываются, остальное цело', () => {
  const rec = { quality: 'clean', wrongs: 0, at: D }, card = { due: D, step: 0, variant: 1 }
  const old = { ...emptyProgress(), solved: { 'm05-p01': rec, 'm05-p08': rec }, srs: { 'm02-p01': card, 'm02-p02': card }, days: { [D]: 4 } }
  expect(parseProgress(old)).toMatchObject({ solved: { 'm05-p08': rec }, days: { [D]: 4 } })
  expect(Object.keys(parseProgress(old)!.srs)).toEqual(['m02-p02'])
  expect(Object.keys(parseProgress(old)!.solved)).toEqual(['m05-p08'])
})

it('устный счёт: рекорд по одинаковым настройкам, битые записи отбрасываются', () => {
  const k = 's120-asmd-n', d = (s: number, key = k) => ({ k: key, at: D, s, ok: s, bad: 0 })
  let p = recordDrill(emptyProgress(), d(30))
  p = recordDrill(recordDrill(p, d(41)), d(60, 's300-asmd-n'))
  expect(bestOf(p, k)).toBe(41); expect(bestOf(p, 't80')).toBeUndefined()
  expect(solvedDrills(p)).toBe(131); expect(p.days[D]).toBe(3)
  expect(parseProgress(JSON.parse(JSON.stringify(p)))).toEqual(p)
  const { drills: _, ...old } = p
  expect(parseProgress(old)!.drills).toEqual([]) // файл из прошлой версии
  expect(parseProgress({ ...p, drills: [d(5), d(1, 's7-x-n'), { k }, 3] })!.drills).toEqual([d(5)])
})
