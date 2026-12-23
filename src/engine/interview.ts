// Interview Mode: подбор задач, ход интервью, оценка. Чистые функции, случайность приходит снаружи.
import { grade } from './grade.ts'
import { instantiate } from './problem.ts'
import { addDays, dayKey, SRS_STEPS, type InterviewItem, type InterviewRecord, type LiveInterview, type Outcome, type Progress } from './progress.ts'
import type { Problem } from './types.ts'

export type Plan = { count: number; sec: number }
export const PLANS: Plan[] = [{ count: 5, sec: 20 * 60 }, { count: 10, sec: 45 * 60 }]

export type BankEntry = { id: string; topic: string; level: number }

/** Сколько раз задача уже встречалась на интервью. */
export function seenCounts(p: Progress): Map<string, number> {
  const n = new Map<string, number>()
  for (const r of p.interviews) for (const i of r.items) n.set(i.id, (n.get(i.id) ?? 0) + 1)
  return n
}

const shuffle = <T>(a: T[], rnd: () => number): T[] => {
  const b = [...a]
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] }
  return b
}

/** Модули по очереди, из каждого сначала те задачи, которые ещё не попадались. Встречалась: придёт с другими числами. От простых к сложным. */
export function pick(banks: BankEntry[][], p: Progress, count: number, rnd: () => number): InterviewItem[] {
  const seen = seenCounts(p), times = (id: string) => seen.get(id) ?? 0
  const queues = shuffle(banks.filter((b) => b.length), rnd).map((b) => shuffle(b, rnd).sort((x, y) => times(x.id) - times(y.id)))
  const out: BankEntry[] = []
  while (out.length < count && queues.some((q) => q.length)) for (const q of queues) { const x = q.shift(); if (x && out.length < count) out.push(x) }
  return out.sort((a, b) => a.level - b.level).map((x) => ({ id: x.id, v: times(x.id), input: '', ms: 0 }))
}

export const begin = (p: Progress, plan: Plan, items: InterviewItem[], now: number): Progress =>
  ({ ...p, interview: { until: now + plan.sec * 1000, sec: plan.sec, items } })

/** Правка одной задачи идущего интервью: ответ и потраченное время. */
export function edit(p: Progress, at: number, change: { input?: string; ms?: number }): Progress {
  const l = p.interview
  if (!l || !l.items[at]) return p
  const items = l.items.map((x, i) => (i === at ? { ...x, input: change.input ?? x.input, ms: x.ms + Math.max(0, Math.round(change.ms ?? 0)) } : x))
  return { ...p, interview: { ...l, items } }
}

/** Попытка одна. Грубое округление отдельно: правило написано до начала. */
export function judge(problem: Problem, item: InterviewItem): { r: Outcome; why?: string } {
  const g = grade(item.input, instantiate(problem, item.v))
  if (g.status === 'right') return { r: 'right' }
  if (g.status === 'empty') return { r: 'empty' }
  if (g.status === 'coarse') return { r: 'coarse', why: 'Число похоже на верное, но нужны хотя бы три значащие цифры или точная запись.' }
  if (g.status === 'unreadable') return { r: 'wrong', why: `Ответ не прочитался. ${g.message}` }
  // общий совет «проверь с подсказкой» здесь не к месту
  return { r: 'wrong', why: g.why.includes('подсказк') ? undefined : g.why }
}

/** Конец интервью. Без единого ответа ничего не записываем. Нерешённое уходит в повторение на завтра. */
export function complete(p: Progress, live: LiveInterview, problems: Map<string, Problem>, now: number): Progress {
  if (p.interview === null) return p // другая вкладка уже закончила
  if (live.items.every((i) => !i.input.trim() || !problems.has(i.id))) return { ...p, interview: null }
  const end = Math.min(now, live.until), day = dayKey(new Date(end))
  const items = live.items.filter((i) => problems.has(i.id)).map((i) => ({ ...i, r: judge(problems.get(i.id)!, i).r }))
  const record: InterviewRecord = { at: day, sec: live.sec, used: Math.min(live.sec, Math.max(0, Math.round(live.sec - (live.until - end) / 1000))), items }
  const srs = { ...p.srs }
  for (const i of items) if (i.r !== 'right' && !srs[i.id]) srs[i.id] = { due: addDays(day, SRS_STEPS[0]), step: 0, variant: i.v + 1 }
  return { ...p, interview: null, srs, interviews: [...p.interviews, record], days: { ...p.days, [day]: (p.days[day] ?? 0) + 1 } }
}

export const rightOf = (r: InterviewRecord) => r.items.filter((i) => i.r === 'right').length
export const rightTotal = (p: Progress) => p.interviews.reduce((n, r) => n + rightOf(r), 0)

/** Верно и всего по модулям, от слабых к сильным. */
export function byModule(p: Progress): { mod: string; ok: number; all: number }[] {
  const m = new Map<string, { ok: number; all: number }>()
  for (const r of p.interviews) for (const i of r.items) {
    const mod = i.id.slice(0, 3), x = m.get(mod) ?? { ok: 0, all: 0 }
    m.set(mod, { ok: x.ok + (i.r === 'right' ? 1 : 0), all: x.all + 1 })
  }
  return [...m].map(([mod, x]) => ({ mod, ...x })).sort((a, b) => a.ok / a.all - b.ok / b.all || a.mod.localeCompare(b.mod))
}
