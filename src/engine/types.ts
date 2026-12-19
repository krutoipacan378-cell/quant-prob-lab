export type Params = Record<string, string | number>

export type Problem = {
  id: string // m00-p01, m00-boss
  title: string
  topic: string // ключ темы из notes.yaml, по нему считаются слабые места
  level: 1 | 2 | 3 | 4 | 5
  boss?: boolean
  trick?: boolean
  /** Вероятность: ответ обязан лежать в [0; 1], это используется в разборе ошибок. */
  prob?: boolean
  text: string
  params?: Params // числа по умолчанию
  variants?: Params[] // другие наборы чисел для повторения
  answer: string // выражение; может использовать имена параметров
  /** Буквы, которые могут стоять в ответе-формуле. */
  vars?: string[]
  /** Оценка Ферми: засчитывается всё в этих границах. */
  range?: [string, string]
  unit?: string
  hints: string[]
  wrong?: { value: string; why: string }[]
  solution: string
}

export type NoteBlock =
  | { rule: string }
  | { formula: string; lead?: string; example: string; check: string | string[]; name?: string }
export type NoteSection = { title: string; en: string; topic: string; blocks: NoteBlock[] }
export type Notes = { title: string; en: string; sections: NoteSection[] }

export type ModuleContent = { notes: Notes; problems: Problem[] }
