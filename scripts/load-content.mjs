// Общая загрузка содержания для скриптов: читает YAML и подставляет числа тем же кодом, что и приложение.
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { parse } from 'yaml'
import { calc } from '../src/engine/expr.ts'
import { instantiate, variantCount } from '../src/engine/problem.ts'

const ROOT = new URL('../src/content/', import.meta.url)
const read = (p) => parse(readFileSync(new URL(p, ROOT), 'utf8'))

export function loadModules() {
  return readdirSync(ROOT, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort().map((id) => {
    const problems = read(`${id}/problems.yaml`)
    const bank = existsSync(new URL(`${id}/bank.yaml`, ROOT)) ? read(`${id}/bank.yaml`) : [] // задачи Interview Mode
    return { id, notes: read(`${id}/notes.yaml`), problems, bank }
  })
}

const pack = (v) => (v.q ? { frac: `${v.q.n}/${v.q.d}`, x: v.x } : { x: v.x })

/** Каждая задача с каждым набором чисел: условие, ответ приложения, типичные ошибки. */
export function expand(p) {
  return Array.from({ length: variantCount(p) }, (_, k) => {
    const i = instantiate(p, k)
    return {
      id: p.id, variant: k, params: i.env, vars: p.vars ?? [],
      answer: pack(i.value),
      range: p.range?.map((r) => calc(r, i.env).x),
      wrong: (p.vars ? [] : p.wrong ?? []).map((w) => ({ expr: w.value, ...pack(calc(w.value, i.env)) })),
    }
  })
}

/** Отпечаток того, от чего зависит ответ. Изменилось условие — задачу надо проверять заново. */
export const fingerprint = (p) =>
  createHash('sha256').update(JSON.stringify([p.text, p.params, p.variants, p.answer, p.vars, p.range, p.wrong?.map((w) => w.value)])).digest('hex').slice(0, 16)

export const noteChecks = (m) => m.notes.sections.flatMap((s, i) => s.blocks.flatMap((b, j) =>
  'formula' in b ? [b.check].flat().map((expr) => ({ id: `${m.id}-notes-${i + 1}.${j + 1}`, expr: expr ?? null, formula: b.formula, lead: b.lead, example: b.example })) : []))
export const notePrint = (c) => createHash('sha256').update(JSON.stringify([c.formula, c.lead, c.example, c.expr])).digest('hex').slice(0, 16)
