// Полоса всех модулей: и карта, и прогресс.
import { MODULES, problemsOf } from '../content/modules.ts'
import type { Progress } from '../engine/progress.ts'
import { ModuleField } from './Field.tsx'
import { modulePct } from './kit.tsx'

export function Shelf({ p, now, to }: { p: Progress; now?: number; to: 'notes' | 'summary' }) {
  return (
    <ol className="shelf">
      {MODULES.map((m) => {
        const ready = problemsOf(m.id).length > 0, pct = modulePct(p, m.id)
        const body = <>
          <span className="shelf__art"><ModuleField p={p} n={m.n} id={m.id} /></span>
          <span className="shelf__n" aria-hidden="true">{m.n}<small>{ready ? `${pct}%` : 'скоро'}</small></span>
          <span className="shelf__t" aria-hidden="true">{m.short}</span>
        </>
        return <li key={m.id}>{ready
          ? <a className="shelf__item" href={`#/m/${m.n}/${to}`} aria-current={now === m.n ? 'true' : undefined} aria-label={`Модуль ${m.n}. ${m.title}, освоено ${pct}%`}>{body}</a>
          : <div className="shelf__item" data-soon role="img" aria-label={`Модуль ${m.n}. ${m.title}, готовится`}>{body}</div>}</li>
      })}
    </ol>
  )
}
