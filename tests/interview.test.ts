import { expect, it } from 'vitest'
// @ts-expect-error скрипт без типов
import { loadModules } from '../scripts/load-content.mjs'
import { begin, byModule, complete, edit, judge, pick, PLANS, rightTotal } from '../src/engine/interview.ts'
import { instantiate } from '../src/engine/problem.ts'
import { emptyProgress, parseProgress, type Progress } from '../src/engine/progress.ts'
import type { Problem } from '../src/engine/types.ts'
import { makeRng } from '../src/sims/rng.ts'
import { crossings } from '../src/ui/fields.ts'

const banks = (loadModules() as { bank: Problem[] }[]).map((m) => m.bank)
const byId = new Map(banks.flat().map((q) => [q.id, q]))
const T = new Date('2026-12-23T12:00').getTime(), DAY = '2026-12-23'
const right = (id: string, v: number) => String(instantiate(byId.get(id)!, v).value.x.toPrecision(12))

it('подбор: модули по очереди, без повторов, от простых к сложным', () => {
  const r = makeRng(3)
  for (let k = 0; k < 200; k++) {
    const some = banks.slice(k % 8, (k % 8) + 1 + (k % 4)), items = pick(some, emptyProgress(), 10, r)
    expect(new Set(items.map((i) => i.id)).size).toBe(10)
    const per = some.map((b) => items.filter((i) => b.some((q) => q.id === i.id)).length)
    expect(Math.max(...per) - Math.min(...per)).toBeLessThanOrEqual(1)
    const levels = items.map((i) => byId.get(i.id)!.level)
    expect(levels).toEqual([...levels].sort((a, b) => a - b))
  }
})

it('задачи не повторяются, пока банк не кончился, потом приходят с другими числами', () => {
  const r = makeRng(4), bank = [banks[2]]
  let p: Progress = emptyProgress()
  const run = () => {
    p = begin(p, PLANS[0], pick(bank, p, 5, r), T)
    p = complete(edit(p, 0, { input: '1' }), edit(p, 0, { input: '1' }).interview!, byId, T + 1000)
    return p.interviews.at(-1)!.items
  }
  const first = [...run(), ...run()]
  expect(new Set(first.map((i) => i.id)).size).toBe(10)
  expect(first.every((i) => i.v === 0)).toBe(true)
  expect(run().every((i) => i.v === 1)).toBe(true)
})

it('оценка: верно, грубо, неверно, пусто; незакрытая скобка это ошибка', () => {
  const q = byId.get('m00-b03')!, it0 = { id: q.id, v: 0, ms: 0 }
  for (const p of byId.values()) if (!p.range) expect(judge(p, { id: p.id, v: 1, ms: 0, input: right(p.id, 1) }).r, p.id).toBe('right')
  expect(judge(q, { ...it0, input: ' ' }).r).toBe('empty')
  expect(judge(q, { ...it0, input: '(1' }).r).toBe('wrong')
  expect(judge(q, { ...it0, input: '12345' })).toMatchObject({ r: 'wrong' })
})

it('конец: запись, повторение на завтра с другими числами, день засчитан один раз', () => {
  let p = begin(emptyProgress(), PLANS[0], pick([banks[0]], emptyProgress(), 5, makeRng(1)), T)
  const ids = p.interview!.items.map((i) => i.id)
  p = edit(p, 0, { input: right(ids[0], 0), ms: 61000 })
  p = edit(p, 1, { input: '987654' })
  p = complete(p, p.interview!, byId, T + 5 * 60000)
  expect(p.interview).toBeNull()
  expect(p.interviews[0]).toMatchObject({ at: DAY, sec: 1200, used: 300 })
  expect(p.interviews[0].items.map((i) => i.r)).toEqual(['right', 'wrong', 'empty', 'empty', 'empty'])
  expect(p.interviews[0].items[0].ms).toBe(61000)
  expect(Object.keys(p.srs).sort()).toEqual(ids.slice(1).sort())
  expect(p.srs[ids[1]]).toEqual({ due: '2026-12-24', step: 0, variant: 1 })
  expect(p.days).toEqual({ [DAY]: 1 }); expect(rightTotal(p)).toBe(1); expect(p.solved).toEqual({})
  expect(byModule(p)).toEqual([{ mod: 'm00', ok: 1, all: 5 }])
  expect(parseProgress(JSON.parse(JSON.stringify(p)))).toEqual(p)
})

it('страницу открыли на следующий день: время и дата по концу интервью', () => {
  let p = begin(emptyProgress(), PLANS[0], pick([banks[0]], emptyProgress(), 5, makeRng(1)), T)
  p = edit(p, 0, { input: '7' })
  p = complete(p, p.interview!, byId, T + 30 * 3600000)
  expect(p.interviews[0]).toMatchObject({ at: DAY, used: 1200 })
})

it('без ответов ничего не записывается, второе завершение ничего не меняет', () => {
  const p = begin(emptyProgress(), PLANS[1], pick(banks, emptyProgress(), 10, makeRng(1)), T)
  const q = complete(p, p.interview!, byId, T + 1000)
  expect(q).toEqual(emptyProgress())
  expect(complete(q, p.interview!, byId, T + 1000)).toBe(q)
})

it('сохранения: старый файл читается, битые интервью отбрасываются', () => {
  const p = begin(emptyProgress(), PLANS[0], pick([banks[0]], emptyProgress(), 5, makeRng(1)), T)
  expect(parseProgress(JSON.parse(JSON.stringify(p)))).toEqual(p)
  const { interview: _, interviews: __, ...old } = p
  expect(parseProgress(old)).toEqual(emptyProgress())
  expect(parseProgress({ ...p, interview: { until: 'x', sec: 1, items: [] }, interviews: [{ at: DAY }, 1] })).toEqual(emptyProgress())
})

it('игла Бюффона: доля пересечений сходится к 2/π', () => {
  const n = 40000
  expect(Math.abs(crossings(n) / n - 2 / Math.PI)).toBeLessThan(4 * Math.sqrt((0.64 * 0.36) / n))
})
