// Ворота сборки: каждая задача и каждый пример должны иметь пройденную проверку с текущим условием.
import { existsSync, readFileSync } from 'node:fs'
import { drillPrint } from './export-drill.mjs'
import { fingerprint, loadModules, noteChecks, notePrint } from './load-content.mjs'
const file = new URL('../verify/report.json', import.meta.url)
const report = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { problems: {}, notes: {} }
const bad = []
let n = 0, k = 0
for (const m of loadModules()) {
  for (const p of [...m.problems, ...m.bank]) {
    n++
    const r = report.problems[p.id]
    if (!r) bad.push(`${p.id}: нет проверки`)
    else if (!r.ok) bad.push(`${p.id}: ответ не сошёлся со скриптом`)
    else if (r.print !== fingerprint(p)) bad.push(`${p.id}: условие изменилось после проверки`)
  }
  for (const c of noteChecks(m)) {
    k++
    if (!report.notes[c.id]?.includes(notePrint(c))) bad.push(`${c.id}: пример не проверен`)
  }
}
if (!report.drill?.ok) bad.push('счёт в уме: примеры не проверены')
else if (report.drill.print !== drillPrint()) bad.push('счёт в уме: генератор изменился после проверки')
if (bad.length) { console.error('Сборка остановлена. Запусти npm run verify.\n' + bad.join('\n')); process.exit(1) }
console.log(`Проверено скриптами: задач ${n}, числовых примеров ${k}, устного счёта ${report.drill.checked}`)
