// Формат содержания: формулы собираются в KaTeX, дроби только \dfrac, у каждой формулы есть пример, задачи полные.
import katex from 'katex'
import { instantiate, variantCount } from '../src/engine/problem.ts'
import { calc } from '../src/engine/expr.ts'
import { grade, same } from '../src/engine/grade.ts'
import { loadModules } from './load-content.mjs'

const bad = []
const err = (id, m) => bad.push(`${id}: ${m}`)
const maths = (s) => [...s.matchAll(/\$\$([\s\S]+?)\$\$|(?<!\\)\$([^$]+?)(?<!\\)\$/g)].map((m) => m[1] ?? m[2])
function tex(id, t) {
  try { katex.renderToString(t, { throwOnError: true, strict: (c) => (c === 'unicodeTextInMathMode' ? 'ignore' : 'error') }) }
  catch (e) { err(id, `KaTeX: ${e.message} в «${t}»`) }
  if (/\\t?frac/.test(t)) err(id, `нужен \\dfrac: ${t}`)
  if (t.includes('/')) err(id, `косая черта в формуле: ${t}`)
}
function prose(id, s) {
  if ((s.replace(/\\\$/g, '').match(/\$/g) ?? []).length % 2) err(id, 'непарный знак $')
  if (/\{\{|\}\}/.test(s.replace(/\$\$[^$]*\$\$|\$[^$]*\$/g, ''))) err(id, `осталась подстановка: ${s}`)
  if (/\\(?!\$)/.test(s.replace(/\$\$[\s\S]+?\$\$|(?<!\\)\$[^$]+?(?<!\\)\$/g, ''))) err(id, `формула без знаков $: ${s}`)
  if (/—.*—/.test(s.split('\n').find((l) => (l.match(/—/g) ?? []).length > 2) ?? '')) err(id, 'слишком много тире')
  maths(s).forEach((t) => tex(id, t))
}

let total = 0
for (const m of loadModules()) {
  const topics = new Set(m.notes.sections.map((s) => s.topic))
  m.notes.sections.forEach((s, i) => s.blocks.forEach((b, j) => {
    const id = `${m.id}-notes-${i + 1}.${j + 1}`
    if ('rule' in b) return prose(id, b.rule)
    tex(id, b.formula)
    if (!b.example) err(id, 'у формулы нет численного примера'); else tex(id, b.example)
    if (b.lead) prose(id, b.lead)
    if (!b.check) err(id, 'у примера нет проверки')
  }))
  const ids = new Set()
  const main = m.problems
  if (m.bank.length < 10) err(m.id, `в банке интервью задач ${m.bank.length}, нужно хотя бы 10`)
  const practice = main.filter((p) => !p.boss)
  if (practice.length < 5 || practice.length > 8) err(m.id, `задач в практике ${practice.length}, нужно 5–8`)
  if (main.filter((p) => p.boss).length !== 1) err(m.id, 'нужен ровно один босс')
  if (!practice.at(-1)?.trick) err(m.id, 'последняя задача должна быть с подвохом')
  for (const p of [...m.problems, ...m.bank]) {
    if (/-b\d/.test(p.id) !== m.bank.includes(p)) err(p.id, 'id банка интервью начинается с b, id практики с p')
    total++
    if (ids.has(p.id)) err(p.id, 'повтор id'); ids.add(p.id)
    if (!p.id.startsWith(m.id + '-')) err(p.id, 'чужой модуль')
    if (!topics.has(p.topic)) err(p.id, `темы «${p.topic}» нет в конспекте`)
    if (!p.hints?.length) err(p.id, 'нет подсказок')
    if (!p.range && (p.wrong?.length ?? 0) < 2) err(p.id, 'мало типичных ошибок')
    for (let k = 0; k < variantCount(p); k++) {
      const id = `${p.id}#${k}`
      try {
        const q = instantiate(p, k)
        for (const s of [q.title, q.text, q.solution, ...q.hints, ...(q.wrong ?? []).map((w) => w.why)]) prose(id, s)
        if (p.vars) continue
        if (p.prob && (q.value.x < 0 || q.value.x > 1)) err(id, 'вероятность вне [0; 1]')
        if (grade(p.answer.replace(/[a-z]\w*/gi, (w) => (w in q.env ? `(${q.env[w]})` : w)), q).status !== 'right') err(id, 'движок не принимает собственный ответ')
        if (grade(String(q.value.x), q).status !== 'right') err(id, `движок не принимает ${q.value.x}`)
        for (const w of p.wrong ?? []) if (!p.range && same(calc(w.value, q.env), q.value)) err(id, `«ошибка» ${w.value} равна верному ответу`)
      } catch (e) { err(id, e.message) }
    }
  }
}
if (bad.length) { console.error(bad.join('\n')); process.exit(1) }
console.log(`Формат в порядке: задач ${total}`)
