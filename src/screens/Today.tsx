import { useEffect } from 'react'
import { MODULES, problemsOf, READY } from '../content/modules.ts'
import { addDays, dayKey, dueIds, streak, type Progress } from '../engine/progress.ts'
import { getProgress, useProgress } from '../engine/store.ts'
import { Legend, moduleBalls, modulePct, plural, tasks } from '../ui/kit.tsx'

// шарики, которые экран уже показывал: падают только новые
const seen = new Set(Object.keys(getProgress().solved))

/** Что делать дальше: первый готовый модуль, где осталось незакрытое. */
export function nextStep(p: Progress) {
  for (const m of READY) {
    const list = problemsOf(m.id)
    const at = list.findIndex((q) => !p.solved[q.id])
    if (at < 0) continue
    const base = `#/m/${m.n}`
    if (!p.notes[m.id] && at === 0) return { title: m.title, text: `Модуль ${m.n}, конспект. Понадобится тетрадь`, btn: 'Открыть конспект', href: `${base}/notes`, n: m.n }
    if (list[at].boss) return { title: list[at].title, text: `Босс модуля ${m.n}`, btn: 'К боссу', href: `${base}/boss`, n: m.n }
    return { title: list[at].title, text: `Модуль ${m.n}, задача ${at + 1} из ${list.filter((q) => !q.boss).length}`, btn: at ? 'Продолжить' : 'Начать практику', href: `${base}/practice`, n: m.n }
  }
  return null
}

export function Today() {
  const p = useProgress()
  const today = dayKey(), days = streak(p), due = dueIds(p).length, step = nextStep(p)
  useEffect(() => () => { Object.keys(getProgress().solved).forEach((id) => seen.add(id)) }, [])
  const tomorrow = Object.values(p.srs).filter((c) => c.due === addDays(today, 1)).length

  return (
    <div className="page">
      <header className="page__head">
        <h1 className="page__title">Сегодня</h1>
        <div className="streak">
          <span className="streak__days" aria-hidden="true">
            {Array.from({ length: 7 }, (_, i) => <i key={i} data-on={p.days[addDays(today, i - 6)] ? '' : undefined} />)}
          </span>
          <span>{days ? `${plural(days, 'день', 'дня', 'дней')} подряд` : 'Серия начнётся сегодня'}</span>
        </div>
      </header>
      <section aria-labelledby="map">
        <h2 className="sr-only" id="map">Карта решённых задач по модулям</h2>
        <div className="galton">
          {MODULES.map((m) => (
            <a key={m.id} className="galton__col" href={problemsOf(m.id).length ? `#/m/${m.n}/summary` : '#/modules'} aria-current={step?.n === m.n ? 'true' : undefined}
              aria-label={`Модуль ${m.n}. ${m.title}, ${problemsOf(m.id).length ? `освоено ${modulePct(p, m.id)}%` : 'готовится'}`}>
              {moduleBalls(p, m.id, { fresh: (id) => Boolean(p.solved[id]) && !seen.has(id) })}
            </a>
          ))}
        </div>
        <div className="galton__names" aria-hidden="true">{MODULES.map((m) => <div key={m.id}><b>{m.n}</b><span>{m.short}</span></div>)}</div>
        <div style={{ marginTop: 'var(--sp-3)' }}><Legend /></div>
      </section>
      <section className="next" style={{ marginTop: 'var(--sp-6)' }}>
        {step
          ? <><div><h2 className="next__title">{step.title}</h2><p className="muted">{step.text}</p></div><a className="btn btn--primary" href={step.href}>{step.btn}</a></>
          : <div><h2 className="next__title">Все готовые модули пройдены</h2><p className="muted">Следующие модули появятся здесь. Пока можно повторять.</p></div>}
      </section>
      {Object.keys(p.srs).length > 0 && (
        <section className="page__section">
          <ul className="rows">
            <li>
              <div className="row__body">
                <h3 className="row__title">{due ? `Повторить ${plural(due, 'задачу', 'задачи', 'задач')}` : 'На сегодня повторять нечего'}</h3>
                <p className="muted">{due ? 'Те, что не решились с первого раза. Числа новые' : tomorrow ? `Завтра к повторению: ${tasks(tomorrow)}` : 'Следующие задачи ждут своего дня'}</p>
              </div>
              <a className="btn" href={due ? '#/review/go' : '#/review'}>{due ? 'Повторить' : 'Очередь'}</a>
            </li>
          </ul>
        </section>
      )}
    </div>
  )
}
