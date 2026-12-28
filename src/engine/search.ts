// Поиск по конспектам: каждое слово запроса должно найтись. Без запроса показываем все формулы.
import type { Notes } from './types.ts'

type Section = Notes['sections'][number]
/** Без регистра, без ё, без команд TeX, концы русских слов не важны: «дисперсию» находит «дисперсия». */
const plain = (s: string) => s.toLowerCase().replaceAll('ё', 'е').replaceAll('\u00ad', '').replace(/математическ[а-я]+ ожидани[а-я]+/g, 'матожидание').replace(/\\[a-z]+/g, ' ')
const stem = (w: string) => (/^[а-я]{5,}$/.test(w) ? w.replace(/[аеиойуыьэюя]{1,2}$/, '') : w)

export function find(notes: Notes, m: { title: string; en: string }, query: string): Section[] {
  const words = plain(query).split(/[^a-zа-я0-9]+/).filter(Boolean).map(stem)
  return notes.sections.map((s) => {
    const head = plain(`${m.title} ${m.en} ${s.title} ${s.en}`)
    const blocks = s.blocks.filter((b) => {
      if (!words.length) return 'formula' in b
      const own = plain('rule' in b ? b.rule : `${b.name ?? ''} ${b.lead ?? ''}`)
      // правило показываем, только если слово есть в нём самом: иначе запрос по теме выдаёт весь конспект
      return words.every((w) => own.includes(w) || ('formula' in b && head.includes(w)))
    })
    return { ...s, blocks }
  }).filter((s) => s.blocks.length)
}
