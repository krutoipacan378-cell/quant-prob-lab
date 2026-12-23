// Выгружает задачи и примеры конспектов для Python-проверки.
import { writeFileSync } from 'node:fs'
import { expand, fingerprint, loadModules, noteChecks, notePrint } from './load-content.mjs'
const out = loadModules().map((m) => ({
  id: m.id,
  problems: [...m.problems, ...m.bank].map((p) => ({ id: p.id, print: fingerprint(p), cases: expand(p) })),
  notes: noteChecks(m).map((c) => ({ ...c, print: notePrint(c) })),
}))
writeFileSync(new URL('../verify/.content.json', import.meta.url), JSON.stringify(out))
