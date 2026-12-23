import { useCallback, useState } from 'react'
import { findProblem, loadBanks, loadModule, moduleOf } from '../content/modules.ts'
import { addDays, dayKey, dueIds, emptyDraft, review, type Draft } from '../engine/progress.ts'
import { getProgress, update, useProgress } from '../engine/store.ts'
import { go } from '../router.ts'
import { plural } from '../ui/kit.tsx'
import { ModuleField } from '../ui/Field.tsx'
import { ProblemCard } from '../ui/ProblemCard.tsx'
import { useLoad } from '../ui/useLoad.ts'

const known = (id: string) => Boolean(findProblem(id))
const when = (d: string) => {
  const t = dayKey()
  if (d <= t) return 'сегодня'
  if (d === addDays(t, 1)) return 'завтра'
  return new Date(`${d}T12:00`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })
}

export function Review({ run }: { run: boolean }) {
  const p = useProgress()
  if (run) return <Session />
  const cards = Object.entries(p.srs).filter(([id]) => known(id)).sort((a, b) => a[1].due.localeCompare(b[1].due))
  const due = dueIds(p).filter(known)
  return (
    <div className="page">
      <header className="page__head"><h1 className="page__title">Повторение</h1></header>
      {cards.length === 0
        ? <div className="empty"><p>Очередь пуста. Сюда попадают задачи, которые не решились чисто с первого раза в практике или на интервью.</p><p>Они возвращаются через 1, 3, 7, 16 и 35 дней с другими числами. Ошибка начинает отсчёт заново.</p><a className="btn" href="#/modules">К модулям</a></div>
        : <div className="split">
          <div className="split__side empty">
            <p>Задачи, которые не решились чисто с первого раза, возвращаются с другими числами через 1, 3, 7, 16 и 35 дней.</p>
            {due.length ? <a className="btn btn--primary" href="#/review/go">Повторить {plural(due.length, 'задачу', 'задачи', 'задач')}</a>
              : <p>На сегодня всё. Следующее повторение: {when(cards[0][1].due)}.</p>}
          </div>
          <section><h2 className="sr-only">Очередь</h2>
            <ul className="rows">
              {cards.map(([id, c]) => {
                const m = moduleOf(id), q = findProblem(id)!
                return <li key={id}><div className="row__art stage"><ModuleField p={p} n={m.n} id={m.id} /></div><div className="row__body"><h3 className="row__title">{q.title}</h3><p className="muted">Модуль {m.n}. {m.title}</p></div><span className="muted">{when(c.due)}</span></li>
              })}
            </ul>
          </section>
        </div>}
    </div>
  )
}

function Session() {
  const [queue] = useState(() => dueIds(getProgress()).filter(known))
  const [at, setAt] = useState(0)
  if (at >= queue.length) {
    return <div className="page"><div className="empty"><h1 className="page__title">На сегодня повторять нечего</h1><a className="btn btn--primary" href="#/">На главную</a></div></div>
  }
  return <Card key={queue[at]} id={queue[at]} at={at} total={queue.length} next={() => (at + 1 < queue.length ? setAt(at + 1) : go('review'))} />
}

function Card({ id, at, total, next }: { id: string; at: number; total: number; next: () => void }) {
  const load = useCallback(() => {
    const mod = moduleOf(id).id
    return /-b\d/.test(id) ? loadBanks([mod]).then((b) => b.get(id)!) : loadModule(mod).then((d) => d.problems.find((x) => x.id === id)!)
  }, [id])
  const { data: q, error, retry } = useLoad(load)
  const [variant] = useState(() => getProgress().srs[id]?.variant ?? 0)
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const p = useProgress(), [done, setDone] = useState(false)
  if (error) return <div className="page"><div className="empty"><p>Задача не загрузилась. Проверь интернет.</p><button className="btn" onClick={retry}>Попробовать ещё раз</button></div></div>
  if (!q) return <div className="page" aria-busy="true" />
  const m = moduleOf(id)
  return (
    <ProblemCard problem={q} art={<ModuleField p={p} n={m.n} id={m.id} fresh={done} />} variant={variant} draft={draft} onDraft={setDraft} exit="#/review" head="Повторение"
      top={<span className="problem__count">{at + 1} из {total}</span>}
      nextLabel={at + 1 < total ? 'Следующая задача' : 'Завершить'}
      onDone={(quality) => { setDone(true); update((s) => review(s, id, quality === 'clean')) }} onNext={next} />
  )
}
