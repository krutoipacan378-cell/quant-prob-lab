import { useEffect, useState } from 'react'
import { MODULES, problemsOf, READY } from '../content/modules.ts'
import { addDays, dayKey, streak, type Progress } from '../engine/progress.ts'
import { getProgress, useProgress } from '../engine/store.ts'
import { toggleTheme } from '../App.tsx'
import { Icon, plural, tasks, useWide } from '../ui/kit.tsx'
import { FieldNote, ModuleField } from '../ui/Field.tsx'
import { planOf, DAILY, type PlanItem } from '../engine/plan.ts'
import { Shelf } from '../ui/Shelf.tsx'

// решённые задачи, которые экран уже показывал: прилетают только новые прогоны
const seen = new Set(Object.keys(getProgress().solved))

// картинка набирается на глазах один раз за запуск приложения
let built = false

/** Что делать дальше: первый готовый модуль, где осталось незакрытое. */
export function nextStep(p: Progress) {
  for (const m of READY) {
    const list = problemsOf(m.id)
    const at = list.findIndex((q) => !p.solved[q.id])
    if (at < 0) continue
    const base = `#/m/${m.n}`
    if (!p.notes[m.id] && at === 0) return { title: '', text: `Начни с конспекта. Понадобится тетрадь`, btn: 'Открыть конспект', href: `${base}/notes`, n: m.n }
    if (list[at].boss) return { title: list[at].title, text: 'Остался босс', btn: 'К боссу', href: `${base}/boss`, n: m.n }
    return { title: list[at].title, text: `Задача ${at + 1} из ${list.filter((q) => !q.boss).length}`, btn: list.some((q) => p.solved[q.id]) ? 'Продолжить' : 'Начать практику', href: `${base}/practice`, n: m.n }
  }
  return null
}

/** Пройден хотя бы один модуль: дальше раз в неделю в плане интервью. */
const passed = (p: Progress) => READY.some((m) => problemsOf(m.id).every((q) => p.solved[q.id]))
const unsolved = (p: Progress) => READY.reduce((n, m) => n + problemsOf(m.id).filter((q) => !p.solved[q.id]).length, 0)

function Plan({ p, href, tomorrow }: { p: Progress; href?: string; tomorrow: number }) {
  const list = planOf(p, { left: unsolved(p), passed: passed(p) }), done = list.filter((x) => x.done).length
  const row = (x: PlanItem): [string, string, string] => {
    if (x.id === 'review') return x.done ? ['Повторять нечего', tomorrow ? `Завтра ${tasks(tomorrow)}` : 'Ближайшие повторения позже', '#/review'] : [`Повторить ${plural(x.n, 'задачу', 'задачи', 'задач')}`, x.n === 1 ? 'Та же задача с новыми числами' : 'Те же задачи с новыми числами', '#/review/go']
    if (x.id === 'practice') return [`Решить ${plural(DAILY, 'новую задачу', 'новые задачи', 'новых задач')}`, x.n ? `Сегодня решено ${x.n}` : href?.endsWith('/notes') ? 'Сначала конспект модуля' : 'Главное на сегодня', href ?? '#/modules']
    if (x.id === 'drill') return ['Счёт в уме', x.done ? 'Попытка на сегодня есть' : 'Одна попытка, 2 минуты', '#/drill']
    return ['Интервью', x.done ? 'На этой неделе пройдено' : 'Раз в неделю, от 20 минут', '#/interview']
  }
  return (
    <section className="plan" aria-labelledby="plan">
      <h2 className="plan__head" id="plan">{done === list.length ? 'План на сегодня выполнен' : 'План на сегодня'}<span className="muted num">{done} из {list.length}</span></h2>
      <ul>{list.map((x) => { const [t, sub, to] = row(x); return (
        <li key={x.id}><a className="plan__item" href={to} data-done={x.done ? '' : undefined}>
          <span className="plan__mark">{x.done && <Icon n="ok" />}<span className="sr-only">{x.done ? 'Сделано.' : 'Не сделано.'}</span></span>
          <span className="row__body"><b>{t}</b><span className="muted">{sub}</span></span>
        </a></li>) })}</ul>
    </section>
  )
}

export function Today() {
  const p = useProgress()
  const today = dayKey(), days = streak(p), step = nextStep(p)
  useEffect(() => () => { Object.keys(getProgress().solved).forEach((id) => seen.add(id)) }, [])
  const tomorrow = Object.values(p.srs).filter((c) => c.due === addDays(today, 1)).length

  const n = step?.n ?? READY[READY.length - 1].n, m = MODULES[n], list = problemsOf(m.id)
  const [first] = useState(() => !built)
  useEffect(() => { built = true }, [])
  const wide = useWide()
  const left = (p.interview?.until ?? 0) - Date.now()
  const isNew = (id: string) => Boolean(p.solved[id]) && !seen.has(id)

  return (
    <>
      <section className="hero stage">
        <ModuleField p={p} n={n} id={m.id} intro={first} fresh={list.some((q) => isNew(q.id))} cx={wide ? 0.7 : 0.5} cy={wide ? 0.5 : 0.3} zoom={wide ? 0.9 : 0.54} />
        <div className="hero__in">
          <p>{step ? `Модуль ${n}` : 'Все модули пройдены'}</p>
          <h1 className="hero__title">{m.name}</h1>
          <p className="hero__next">{step ? <>{step.text}{step.title && <>: «{step.title}»</>}</> : 'Проверь себя на интервью: новые задачи, таймер, без подсказок.'}</p>
          <div className="hero__act">
            {step ? <a className="btn btn--primary" href={step.href}>{step.btn}</a> : <a className="btn btn--primary" href="#/interview">К интервью</a>}
            <FieldNote p={p} n={n} id={m.id} />
          </div>
        </div>
      </section>
      <div className="page">
        <div className="today__bar">
        <div className="streak">
          <span className="streak__days" aria-hidden="true">
            {Array.from({ length: 7 }, (_, i) => <i key={i} data-on={p.days[addDays(today, i - 6)] ? '' : undefined} />)}
          </span>
          <span>{days ? `${plural(days, 'день', 'дня', 'дней')} подряд` : 'Серия начнётся сегодня'}</span>
          <button className="btn btn--icon only-phone" style={{ marginLeft: 'auto' }} type="button" onClick={toggleTheme} aria-label="Сменить тему"><Icon n="theme" /></button>
        </div>
        {p.interview && (
          <section className="today__review">
            <div className="row__body">
              <h2 className="row__title">{left > 0 ? 'Интервью идёт' : 'Время интервью вышло'}</h2>
              <p className="muted">{left > 0 ? `Осталось ${plural(Math.ceil(left / 60000), 'минута', 'минуты', 'минут')}` : 'Ответы готовы к проверке'}</p>
            </div>
            <a className="btn" href={left > 0 ? '#/interview/go' : '#/interview'}>{left > 0 ? 'Вернуться' : 'К результату'}</a>
          </section>
        )}
        </div>
        <Plan p={p} href={step?.href} tomorrow={tomorrow} />
        <section className="today__map" aria-labelledby="map">
          <h2 className="sr-only" id="map">Все модули</h2>
          <Shelf p={p} now={step?.n} to="summary" />
        </section>
      </div>
    </>
  )
}
