import { isReady, MODULES } from '../content/modules.ts'
import { nextStep } from './Today.tsx'
import { useProgress } from '../engine/store.ts'
import { ModuleField } from '../ui/Field.tsx'
import { modulePct } from '../ui/kit.tsx'

export function Modules() {
  const p = useProgress(), now = nextStep(p)?.n
  return (
    <div className="page">
      <header className="page__head"><h1 className="page__title">Модули</h1><a className="btn btn--small" href="#/formulas">Все формулы</a></header>
      <p className="page__lead">Каждая картинка это живая симуляция модуля. Решаешь задачу, прогонов становится больше, и из шума проступает форма.</p>
      <ol className="wall">
        {MODULES.map((m) => {
          const ready = isReady(m.id), wide = m.n === (now ?? 0)
          const body = <>
            <ModuleField p={p} n={m.n} id={m.id} cy={0.42} zoom={0.76} cx={wide ? 0.62 : 0.5} />
            <span className="wall__text">
              <span className="wall__title">{m.n}. {m.name}</span>
              <span className="wall__meta"><span lang="en">{m.en}</span><span>{ready ? `${modulePct(p, m.id)}%` : 'скоро'}</span></span>
            </span>
          </>
          return <li key={m.id} className={wide ? 'wall__wide' : undefined}>{ready ? <a className="wall__item" href={`#/m/${m.n}/notes`}>{body}</a> : <div className="wall__item" data-soon>{body}</div>}</li>
        })}
      </ol>
      <p className="muted" style={{ marginTop: 'var(--sp-5)' }}>Процент: чисто решённая задача даёт 1 балл, с подсказкой 0.6, с открытым решением 0.2.</p>
    </div>
  )
}
