// Прогресс ученика: чистые функции над одним объектом, который лежит в localStorage.
import { setupOf } from './drill.ts'

export type Quality = 'clean' | 'hinted' | 'shown'
export type ProblemRecord = {
  quality: Quality // как решена впервые
  wrongs: number
  at: string // день первого решения
  /** Позже решена чисто на повторении. */
  recovered?: boolean
}
export type SrsCard = { due: string; step: number; variant: number }
/** Незаконченная попытка: переживает перезагрузку страницы. */
export type Draft = { wrongs: number; hints: number; shown: boolean; input: string }

/** Попытка устного счёта. k: настройки (см. drill.ts), s: результат. */
export type DrillRecord = { k: string; at: string; s: number; ok: number; bad: number }

/** Interview Mode: одна задача. v: набор чисел, ms: сколько времени ушло. */
export type InterviewItem = { id: string; v: number; input: string; ms: number }
export type Outcome = 'right' | 'wrong' | 'coarse' | 'empty'
/** Идущее интервью: переживает перезагрузку, часы не останавливаются. */
export type LiveInterview = { until: number; sec: number; items: InterviewItem[] }
export type InterviewRecord = { at: string; sec: number; used: number; items: (InterviewItem & { r: Outcome })[] }

export type Progress = {
  version: 1
  solved: Record<string, ProblemRecord>
  srs: Record<string, SrsCard>
  drafts: Record<string, Draft>
  /** День, когда конспект модуля записан в тетрадь. */
  notes: Record<string, string>
  /** Сколько заданий закрыто в день. */
  days: Record<string, number>
  drills: DrillRecord[]
  interview: LiveInterview | null
  interviews: InterviewRecord[]
  settings: { theme: 'dark' | 'light' }
}

export const emptyProgress = (): Progress => ({
  version: 1, solved: {}, srs: {}, drafts: {}, notes: {}, days: {}, drills: [], interview: null, interviews: [], settings: { theme: 'dark' },
})

// ---------- даты ----------
export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number)
  return dayKey(new Date(y, m - 1, d + n))
}

// ---------- решение задач ----------
export const SRS_STEPS = [1, 3, 7, 16, 35]
export const qualityOf = (d: Draft): Quality => (d.shown ? 'shown' : d.wrongs + d.hints > 0 ? 'hinted' : 'clean')
export const emptyDraft = (): Draft => ({ wrongs: 0, hints: 0, shown: false, input: '' })

const bump = (p: Progress, day: string) => ({ ...p.days, [day]: (p.days[day] ?? 0) + 1 })

export function setDraft(p: Progress, id: string, d: Draft): Progress {
  return { ...p, drafts: { ...p.drafts, [id]: d } }
}

/** Задача закрыта: решена сама, с подсказкой или с открытым решением. Не чисто — попадает в повторение. */
export function finish(p: Progress, id: string, today = dayKey()): Progress {
  const draft = p.drafts[id] ?? emptyDraft()
  const { [id]: _, ...drafts } = p.drafts
  if (p.solved[id]) return { ...p, drafts, days: bump(p, today) }
  const quality = qualityOf(draft)
  const srs = quality === 'clean' ? p.srs : { ...p.srs, [id]: { due: addDays(today, SRS_STEPS[0]), step: 0, variant: 1 } }
  return { ...p, drafts, srs, days: bump(p, today), solved: { ...p.solved, [id]: { quality, wrongs: draft.wrongs, at: today } } }
}

/** Итог повторения. Чисто — интервал растёт, с ошибкой — всё сначала. После последнего шага карточка уходит. */
export function review(p: Progress, id: string, clean: boolean, today = dayKey()): Progress {
  const card = p.srs[id]
  if (!card) return p
  const { [id]: _, ...rest } = p.srs
  const days = bump(p, today)
  if (!clean) return { ...p, days, srs: { ...rest, [id]: { due: addDays(today, SRS_STEPS[0]), step: 0, variant: card.variant + 1 } } }
  const rec = p.solved[id]
  const solved = rec ? { ...p.solved, [id]: { ...rec, recovered: true } } : p.solved
  const step = card.step + 1
  if (step >= SRS_STEPS.length) return { ...p, days, solved, srs: rest }
  return { ...p, days, solved, srs: { ...rest, [id]: { due: addDays(today, SRS_STEPS[step]), step, variant: card.variant + 1 } } }
}

export const dueIds = (p: Progress, today = dayKey()) =>
  Object.entries(p.srs).filter(([, c]) => c.due <= today).sort((a, b) => a[1].due.localeCompare(b[1].due)).map(([id]) => id)

export const readNotes = (p: Progress, mod: string, day = dayKey()): Progress =>
  p.notes[mod] ? p : { ...p, notes: { ...p.notes, [mod]: day }, days: bump(p, day) }

// ---------- устный счёт ----------
export const recordDrill = (p: Progress, d: DrillRecord): Progress => ({ ...p, drills: [...p.drills, d], days: bump(p, d.at) })
export const drillsOf = (p: Progress, k: string) => p.drills.filter((d) => d.k === k)
export const bestOf = (p: Progress, k: string): number | undefined => {
  const s = drillsOf(p, k).map((d) => d.s)
  return s.length ? Math.max(...s) : undefined
}
export const solvedDrills = (p: Progress) => p.drills.reduce((n, d) => n + d.ok, 0)

// ---------- сводки ----------
/** Дни подряд. Сегодня ещё не занимался — серия держится до конца дня. */
export function streak(p: Progress, today = dayKey()): number {
  let d = p.days[today] ? today : addDays(today, -1)
  let n = 0
  while (p.days[d]) { n++; d = addDays(d, -1) }
  return n
}

const SCORE: Record<Quality, number> = { clean: 1, hinted: 0.6, shown: 0.2 }
export const scoreOf = (r?: ProblemRecord) => (!r ? 0 : r.recovered ? Math.max(0.9, SCORE[r.quality]) : SCORE[r.quality])

type Light = { id: string; topic: string; boss?: boolean; range?: unknown }
/** % освоения модуля. Оценки Ферми не входят. */
export function mastery(p: Progress, problems: Light[]): number {
  let got = 0, all = 0
  for (const q of problems) {
    if (q.range) continue
    all++; got += scoreOf(p.solved[q.id])
  }
  return all ? Math.round((100 * got) / all) : 0
}

/** Темы, где средний балл решённых задач ниже 0.75, от слабых к сильным. */
export function weakTopics(p: Progress, problems: Light[]): { topic: string; score: number }[] {
  const by = new Map<string, number[]>()
  for (const q of problems) if (p.solved[q.id]) by.set(q.topic, [...(by.get(q.topic) ?? []), scoreOf(p.solved[q.id])])
  return [...by].map(([topic, s]) => ({ topic, score: s.reduce((a, b) => a + b, 0) / s.length }))
    .filter((t) => t.score < 0.75).sort((a, b) => a.score - b.score)
}

// ---------- импорт ----------
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const DAY = /^\d{4}-\d{2}-\d{2}$/
const nat = (x: unknown) => Number.isInteger(x) && (x as number) >= 0
const isItem = (x: unknown) => isObj(x) && /^m\d\d-b\d\d$/.test(String(x.id)) && nat(x.v) && typeof x.input === 'string' && nat(x.ms)
const isRun = (x: unknown): x is Record<string, unknown> & { items: unknown[] } => isObj(x) && nat(x.sec) && Array.isArray(x.items) && x.items.length > 0 && x.items.every(isItem)
const isRecord = (x: unknown) => isRun(x) && DAY.test(String(x.at)) && nat(x.used) && x.items.every((i) => ['right', 'wrong', 'coarse', 'empty'].includes((i as { r: string }).r))

/** Эти задачи заменены более сложными. Номера больше не используем, старые записи о них отбрасываем. */
const RETIRED = new Set([
  'm00-p01', 'm01-p01', 'm01-p02', 'm02-p01', 'm02-p03', 'm03-p01',
  'm04-p01', 'm04-p02', 'm05-p01', 'm05-p02', 'm05-p03', 'm05-p04',
  'm05-p05', 'm05-p07', 'm07-p01', 'm08-p01',
])

/** Разбирает сохранённые данные. Возвращает null, если это не файл прогресса; битые записи отбрасывает. */
export function parseProgress(raw: unknown): Progress | null {
  if (!isObj(raw) || raw.version !== 1 || !isObj(raw.solved)) return null
  const pick = <T>(x: unknown, ok: (v: unknown) => boolean) =>
    Object.fromEntries(Object.entries(isObj(x) ? x : {}).filter(([k, v]) => !RETIRED.has(k) && ok(v))) as Record<string, T>
  return {
    version: 1,
    solved: pick(raw.solved, (v) => isObj(v) && ['clean', 'hinted', 'shown'].includes(v.quality as string) && nat(v.wrongs) && DAY.test(String(v.at))),
    srs: pick(raw.srs, (v) => isObj(v) && DAY.test(String(v.due)) && nat(v.step) && nat(v.variant)),
    drafts: pick(raw.drafts, (v) => isObj(v) && nat(v.wrongs) && nat(v.hints) && typeof v.shown === 'boolean' && typeof v.input === 'string'),
    notes: pick(raw.notes, (v) => DAY.test(String(v))),
    days: pick(raw.days, nat),
    drills: (Array.isArray(raw.drills) ? raw.drills : []).filter((d) => isObj(d) && typeof d.k === 'string' && setupOf(d.k) && DAY.test(String(d.at)) && Number.isInteger(d.s) && nat(d.ok) && nat(d.bad)) as DrillRecord[],
    interview: isRun(raw.interview) && nat(raw.interview.until) ? raw.interview as unknown as LiveInterview : null,
    interviews: (Array.isArray(raw.interviews) ? raw.interviews : []).filter(isRecord) as InterviewRecord[],
    settings: { theme: isObj(raw.settings) && raw.settings.theme === 'light' ? 'light' : 'dark' },
  }
}
