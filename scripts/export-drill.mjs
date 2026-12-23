// Генерирует примеры устного счёта тем же кодом, что и приложение, для независимой проверки в verify/drill.py.
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { OPS, sprint, testOrder, testQuestion } from '../src/engine/drill.ts'
import { makeRng } from '../src/sims/rng.ts'

/** Отпечаток генератора: изменился код, значит примеры надо проверить заново. */
export const drillPrint = () =>
  createHash('sha256').update(readFileSync(new URL('../src/engine/drill.ts', import.meta.url), 'utf8').replaceAll('\r', '')).digest('hex').slice(0, 16)

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const rnd = makeRng(20261223), out = []
  for (const hard of [false, true]) for (const { v } of OPS) for (let k = 0; k < 8000; k++) out.push({ kind: `${v}${hard ? 'h' : ''}`, ...sprint({ mode: 'sprint', sec: 60, ops: [v], hard }, rnd) })
  for (let k = 0; k < 1000; k++) { const order = testOrder(rnd); order.forEach((kind, i) => out.push({ kind, ...testQuestion(i, rnd, order) })) }
  writeFileSync(new URL('../verify/.drill.json', import.meta.url), JSON.stringify({ print: drillPrint(), items: out }))
}
