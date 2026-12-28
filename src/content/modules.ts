// Программа курса. Содержание модуля подхватывается само, как только появится папка mNN.
import { fill } from '../engine/problem.ts'
import type { ModuleContent, Notes, Params, Problem } from '../engine/types.ts'

export type ModuleMeta = { id: string; short: string; /** название с местами переноса, для крупного набора */ name: string; n: number; title: string; en: string; about: string; weeks: number }

// короткие имена для столбиков карты, \u00ad отмечает место переноса
const SHORT = ['Мост', 'Комби\u00adнаторика', 'Вероят\u00adность', 'Вели\u00adчины', 'Распре\u00adделения', 'Дис\u00adперсия', 'Про\u00adцессы', 'Пределы', 'Стати\u00adстика', 'Игры', 'Квант']
const NAME: Record<number, string> = { 1: 'Комбина\u00adторика', 4: 'Распре\u00adделения', 7: 'Предельные теоремы', 10: 'Квант-специ\u00adфика' }
const M = (n: number, title: string, en: string, weeks: number, about: string): ModuleMeta =>
  ({ id: `m${String(n).padStart(2, '0')}`, n, title, en, weeks, about, short: SHORT[n], name: NAME[n] ?? title })

export const MODULES: ModuleMeta[] = [
  M(0, 'Мост', 'Prerequisites', 0.5, 'Множества, ряды, производные и интегралы для плотностей'),
  M(1, 'Комбинаторика', 'Combinatorics', 1, 'Звёзды и чёрточки, включения-исключения, рекурсии'),
  M(2, 'Основы вероятности', 'Probability', 1, 'Совпадения, условная вероятность, Байес'),
  M(3, 'Случайные величины', 'Random variables', 1, 'Матожидание, линейность, индикаторы'),
  M(4, 'Распределения', 'Distributions', 1, 'От Бернулли до нормального, порядковые статистики'),
  M(5, 'Дисперсия и корреляция', 'Variance and correlation', 1, 'Полная дисперсия, прогноз, портфель, хвосты'),
  M(6, 'Случайные процессы', 'Stochastic processes', 1, 'Цепи Маркова, разорение игрока, мартингалы'),
  M(7, 'Предельные теоремы', 'Limit theorems', 0.5, 'Закон больших чисел и ЦПТ'),
  M(8, 'Статистика', 'Statistics', 1.5, 'Оценки, интервалы, гипотезы, регрессия'),
  M(9, 'Теория игр', 'Game theory', 1, 'Нэш, смешанные стратегии, минимакс, аукционы'),
  M(10, 'Квант-специфика', 'Quant interview', 1, 'Келли, market making, Ферми, брейнтизеры'),
]

const notes = import.meta.glob<{ default: Notes }>('./*/notes.yaml')
const problems = import.meta.glob<{ default: Problem[] }>('./*/problems.yaml')
const banks = import.meta.glob<{ default: Problem[] }>('./*/bank.yaml')

export const isReady = (id: string) => `./${id}/problems.yaml` in problems
export const READY = MODULES.filter((m) => isReady(m.id))

// ---------- лёгкий индекс всех задач ----------
export type ProblemIndex = { id: string; topic: string; level: number; title: string; boss?: boolean; range?: unknown; params?: Params }
export type TopicIndex = { topic: string; title: string; en: string }
const pIdx = import.meta.glob<ProblemIndex[]>('./*/problems.yaml', { query: '?index', import: 'default', eager: true })
const bIdx = import.meta.glob<ProblemIndex[]>('./*/bank.yaml', { query: '?index', import: 'default', eager: true })
const tIdx = import.meta.glob<TopicIndex[]>('./*/notes.yaml', { query: '?index', import: 'default', eager: true })
const titled = (src: Record<string, ProblemIndex[]>, file: string) => Object.fromEntries(READY.map((m) =>
  [m.id, (src[`./${m.id}/${file}`] ?? []).map((p) => ({ ...p, title: fill(p.title, p.params ?? {}) }))]))
const practice = titled(pIdx, 'problems.yaml'), interview = titled(bIdx, 'bank.yaml')
export const problemsOf = (id: string): ProblemIndex[] => practice[id] ?? []
/** Задачи Interview Mode: в практику и в проценты освоения не входят. */
export const bankOf = (id: string): ProblemIndex[] => interview[id] ?? []
export const topicsOf = (id: string): TopicIndex[] => tIdx[`./${id}/notes.yaml`] ?? []
export const moduleOf = (problemId: string) => MODULES.find((m) => problemId.startsWith(`${m.id}-`))!
/** Задача практики или банка интервью. */
export const findProblem = (id: string): ProblemIndex | undefined => { const m = moduleOf(id); return m && [...problemsOf(m.id), ...bankOf(m.id)].find((q) => q.id === id) }

const cache = new Map<string, Promise<ModuleContent>>()
export function loadModule(id: string): Promise<ModuleContent> {
  let p = cache.get(id)
  if (!p) {
    p = Promise.all([notes[`./${id}/notes.yaml`](), problems[`./${id}/problems.yaml`]()])
      .then(([n, q]) => ({ notes: n.default, problems: q.default }))
    p.catch(() => cache.delete(id)) // сеть могла моргнуть: следующая попытка загрузит заново
    cache.set(id, p)
  }
  return p
}

/** Конспекты всех модулей: для страницы формул. */
export const loadNotes = async () => new Map(await Promise.all(READY.map(async (m) => [m.id, (await notes[`./${m.id}/notes.yaml`]()).default] as const)))

/** Полные тексты задач банка для этих модулей. */
const bankCache = new Map<string, Promise<Problem[]>>()
export async function loadBanks(ids: string[]): Promise<Map<string, Problem>> {
  const all = await Promise.all([...new Set(ids)].map((id) => {
    let p = bankCache.get(id)
    if (!p) {
      p = banks[`./${id}/bank.yaml`]().then((b) => b.default)
      p.catch(() => bankCache.delete(id))
      bankCache.set(id, p)
    }
    return p
  }))
  return new Map(all.flat().map((q) => [q.id, q]))
}
