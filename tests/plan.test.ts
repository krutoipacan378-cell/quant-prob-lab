import { expect, it } from 'vitest'
// @ts-expect-error скрипт без типов
import { loadModules } from '../scripts/load-content.mjs'
import { planOf } from '../src/engine/plan.ts'
import { emptyProgress, type InterviewRecord, type Progress } from '../src/engine/progress.ts'
import { find } from '../src/engine/search.ts'
import type { Notes } from '../src/engine/types.ts'

const T = '2026-07-10', course = { left: 50, passed: false }
const ids = (p: Progress, c = course) => planOf(p, c, T).map((x) => `${x.id}${x.done ? '+' : ''}`)
const talk = (at: string): InterviewRecord => ({ at, sec: 1200, used: 900, items: [{ id: 'm00-b01', v: 0, input: '', ms: 0, r: 'empty' }] })

it('план: первый день, задачи и счёт', () => {
  const p = emptyProgress()
  expect(ids(p)).toEqual(['practice', 'drill'])
  for (const id of ['a', 'b', 'c']) p.solved[id] = { quality: 'clean', wrongs: 0, at: T }
  p.drills.push({ k: 's120-asmd-n', at: T, s: 1, ok: 1, bad: 0 })
  expect(ids(p)).toEqual(['practice+', 'drill+'])
  expect(planOf(p, course, '2026-07-11').some((x) => x.done)).toBe(false)
})
it('план: повторение и интервью раз в неделю', () => {
  const p = emptyProgress(), c = { left: 0, passed: true }
  p.srs.a = { due: T, step: 0, variant: 1 }
  expect(ids(p, c)).toEqual(['review', 'drill', 'interview'])
  p.srs.a.due = '2026-07-11'; p.interviews = [talk('2026-07-04')]
  expect(ids(p, c)).toEqual(['review+', 'drill'])
  p.interviews = [talk('2026-07-03')]; expect(ids(p, c)).toContain('interview')
  p.interviews = [talk(T)]; expect(ids(p, c)).toContain('interview+')
})

const all = loadModules() as { id: string; notes: Notes }[]
const notes = (n: string) => all.find((m) => m.id === n)!.notes
it('поиск формул: темы, падежи, английские термины', () => {
  const m5 = { title: 'Дисперсия и корреляция', en: 'Variance and correlation' }, n5 = notes('m05')
  const n = (q: string, x = n5, m = m5) => find(x, m, q).reduce((a, s) => a + s.blocks.length, 0)
  expect(n('')).toBe(11)
  expect(n('дисперсию')).toBeGreaterThan(5)
  expect(n('VARIANCE')).toBe(11)
  expect(n('байес')).toBe(0)
  expect(n('байеса', notes('m02'), { title: 'Основы вероятности', en: 'Probability' })).toBeGreaterThan(0)
  expect(n('frac')).toBe(0)
  const m3 = { title: 'Случайные величины', en: 'Random variables' }
  expect(n('математического ожидания', notes('m03'), m3)).toBeGreaterThan(0)
})
