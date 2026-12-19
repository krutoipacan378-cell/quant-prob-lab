// Прогресс ученика: чистые функции над одним объектом, который лежит в localStorage.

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

export type Progress = {
  version: 1
  solved: Record<string, ProblemRecord>
  srs: Record<string, SrsCard>
  drafts: Record<string, Draft>
  /** Прочитанные разделы конспекта: m00 → [0, 1, 4]. */
  notes: Record<string, number[]>
  /** Сколько заданий закрыто в день. */
  days: Record<string, number>
  settings: { theme: 'dark' | 'light' }
}

export const emptyProgress = (): Progress => ({
  version: 1, solved: {}, srs: {}, drafts: {}, notes: {}, days: {}, settings: { theme: 'dark' },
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

export function readNote(p: Progress, mod: string, section: number): Progress {
  const had = p.notes[mod] ?? []
  return had.includes(section) ? p : { ...p, notes: { ...p.notes, [mod]: [...had, section].sort((a, b) => a - b) } }
}

// ---------- сводки ----------
/** Дни подряд. Сегодня ещё не занимался — серия держится до конца дня. */
export function streak(p: Progress, today = dayKey()): number {
  let d = p.days[today] ? today : addDays(today, -1)
  let n = 0
  while (p.days[d]) { n++; d = addDays(d, -1) }
  return n
}

const SCORE: Record<Quality, number> = { clean: 1, hinted: 0.7, shown: 0.3 }
export const scoreOf = (r?: ProblemRecord) => (!r ? 0 : r.recovered ? Math.max(0.9, SCORE[r.quality]) : SCORE[r.quality])

type Light = { id: string; topic: string; boss?: boolean; range?: unknown }
/** % освоения модуля. Босс весит вдвое, оценки Ферми не входят. */
export function mastery(p: Progress, problems: Light[]): number {
  let got = 0, all = 0
  for (const q of problems) {
    if (q.range) continue
    const w = q.boss ? 2 : 1
    all += w; got += w * scoreOf(p.solved[q.id])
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

/** Разбирает сохранённые данные. Возвращает null, если это не файл прогресса; битые записи отбрасывает. */
export function parseProgress(raw: unknown): Progress | null {
  if (!isObj(raw) || raw.version !== 1 || !isObj(raw.solved)) return null
  const pick = <T>(x: unknown, ok: (v: unknown) => boolean) =>
    Object.fromEntries(Object.entries(isObj(x) ? x : {}).filter(([, v]) => ok(v))) as Record<string, T>
  return {
    version: 1,
    solved: pick(raw.solved, (v) => isObj(v) && ['clean', 'hinted', 'shown'].includes(v.quality as string) && nat(v.wrongs) && DAY.test(String(v.at))),
    srs: pick(raw.srs, (v) => isObj(v) && DAY.test(String(v.due)) && nat(v.step) && nat(v.variant)),
    drafts: pick(raw.drafts, (v) => isObj(v) && nat(v.wrongs) && nat(v.hints) && typeof v.shown === 'boolean' && typeof v.input === 'string'),
    notes: pick(raw.notes, (v) => Array.isArray(v) && v.every(nat)),
    days: pick(raw.days, nat),
    settings: { theme: isObj(raw.settings) && raw.settings.theme === 'light' ? 'light' : 'dark' },
  }
}
