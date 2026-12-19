import { isReady, MODULES } from '../content/modules.ts'
import { useProgress } from '../engine/store.ts'
import { Balls, Legend, modulePct } from '../ui/kit.tsx'
import { nextStep } from './Today.tsx'

export function Modules() {
  const p = useProgress(), now = nextStep(p)?.n
  return (
    <div className="page">
      <header className="page__head"><h1 className="page__title">Модули</h1></header>
      <p className="muted" style={{ maxWidth: '60ch' }}>Порядок рекомендуемый, открыть можно любой. Процент растёт от решённых задач: чисто даёт 1 балл, с подсказкой 0.6, с решением 0.2.</p>
      <div style={{ margin: 'var(--sp-4) 0' }}><Legend /></div>
      <ol className="modules sheet" style={{ paddingBlock: 'var(--sp-2)' }}>
        {MODULES.map((m) => {
          const ready = isReady(m.id)
          const body = <>
            <span className="module__n">{m.n}</span>
            <span><span className="module__title">{m.title}</span><br /><span className="term" lang="en">{m.en}</span></span>
            {ready && <Balls p={p} mod={m.id} />}
            <span className="module__pct">{ready ? `${modulePct(p, m.id)}%` : 'скоро'}</span>
          </>
          return <li key={m.id}>{ready
            ? <a className="module" href={`#/m/${m.n}/notes`} data-now={now === m.n ? '' : undefined}>{body}</a>
            : <div className="module module--soon">{body}</div>}</li>
        })}
      </ol>
    </div>
  )
}
