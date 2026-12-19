import { useRef, useState } from 'react'
import { MODULES, problemsOf, READY, topicsOf } from '../content/modules.ts'
import { addDays, dayKey, parseProgress, streak, weakTopics } from '../engine/progress.ts'
import { getProgress, update, useProgress } from '../engine/store.ts'
import { Inline } from '../ui/Rich.tsx'
import { Balls, Legend, modulePct, plural, Seg, tasks } from '../ui/kit.tsx'

const MONTHS = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек']
const level = (n = 0) => (n === 0 ? undefined : n < 4 ? 1 : n < 10 ? 2 : 3)
const month = (d: string) => +d.slice(5, 7) - 1

function Calendar({ days }: { days: Record<string, number> }) {
  const today = dayKey()
  const start = addDays(today, -((new Date().getDay() + 6) % 7) - 77) // понедельник 11 недель назад
  const active = Object.keys(days).filter((d) => d >= start && days[d]).length
  return (
    <div className="cal" role="img" aria-label={`Календарь: за 12 недель ${plural(active, 'день', 'дня', 'дней')} с занятиями`}>
      <span />{['пн', '', 'ср', '', 'пт', '', 'вс'].map((d, i) => <span className="cal__w" key={i}>{d}</span>)}
      {Array.from({ length: 12 }, (_, w) => {
        const d0 = addDays(start, w * 7)
        // подпись у первой недели месяца; обрывок месяца слева не подписываем, чтобы слова не слиплись
        const first = w === 0 ? month(d0) === month(addDays(d0, 14)) : month(d0) !== month(addDays(d0, -7))
        return [<span className="cal__m" key={`m${w}`}>{first && MONTHS[month(d0)]}</span>, ...Array.from({ length: 7 }, (_, k) => {
          const d = addDays(d0, k)
          return <i key={d} className="cal__d" data-l={level(days[d])} data-today={d === today ? '' : undefined} data-future={d > today ? '' : undefined} title={`${d.split('-').reverse().join('.')}: ${tasks(days[d] ?? 0)}`} />
        })]
      })}
    </div>
  )
}

export function ProgressScreen() {
  const p = useProgress()
  const file = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')
  const say = (t: string) => { setMsg(t); setTimeout(() => setMsg(''), 4000) }
  const n = Object.keys(p.days).filter((d) => p.days[d]).length, total = Object.keys(p.solved).length, s = streak(p)
  const weak = READY.flatMap((m) => weakTopics(p, problemsOf(m.id)).map((w) => ({ ...w, m, t: topicsOf(m.id).find((t) => t.topic === w.topic)! })))
    .sort((a, b) => a.score - b.score).slice(0, 8)

  const save = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(getProgress(), null, 1)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url; a.download = `quant-prob-lab-${dayKey()}.json`; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const load = async (f?: File) => {
    if (!f) return
    let next = null
    try { next = parseProgress(JSON.parse(await f.text())) } catch { /* не JSON */ }
    if (file.current) file.current.value = ''
    if (!next) return say('Это не файл прогресса Quant Prob Lab')
    const ready = next
    if (total && !confirm(`Заменить текущий прогресс (${tasks(total)}) прогрессом из файла (${tasks(Object.keys(ready.solved).length)})?`)) return
    update(() => ready)
    say('Прогресс загружен')
  }

  return (
    <div className="page">
      <header className="page__head"><h1 className="page__title">Прогресс</h1></header>
      <section className="sheet">
        <h2 className="h2">Занятия</h2>
        <p className="muted" style={{ marginBottom: 'var(--sp-4)' }}>
          {n ? `Дней с занятиями: ${n}, решено ${tasks(total)}. ${s ? `Сейчас ${plural(s, 'день', 'дня', 'дней')} подряд.` : ''}` : 'Первое занятие появится здесь после первой решённой задачи.'}
        </p>
        <Calendar days={p.days} />
        <div className="legend" style={{ marginTop: 'var(--sp-3)' }}><span>1–3 задачи</span><span className="cal__scale"><i style={{ background: 'var(--heat-1)' }} /><i style={{ background: 'var(--heat-2)' }} /><i style={{ background: 'var(--heat-3)' }} /></span><span>10 и больше</span></div>
      </section>
      <section className="page__section"><h2>Слабые темы</h2>
        {weak.length ? (
          <ul className="rows">{weak.map((w) => (
            <li key={w.m.id + w.topic}><div className="row__body"><h3 className="row__title"><Inline s={w.t.title} /> <span className="term" lang="en">{w.t.en}</span></h3><p className="muted">Модуль {w.m.n}, освоено {Math.round(w.score * 100)}%</p></div><a className="btn" href={`#/m/${w.m.n}/notes/${w.topic}`}>Конспект</a></li>
          ))}</ul>
        ) : <p className="muted">{total ? 'Слабых тем нет.' : 'Появятся, когда будут решённые задачи.'}</p>}
      </section>
      <section className="page__section"><h2>По модулям</h2><Legend />
        <ol className="modules" style={{ marginTop: 'var(--sp-2)' }}>
          {MODULES.map((m) => <li key={m.id}>{problemsOf(m.id).length
            ? <a className="module" href={`#/m/${m.n}/summary`}><span className="module__n">{m.n}</span><span className="module__title">{m.title}</span><Balls p={p} mod={m.id} /><span className="module__pct">{modulePct(p, m.id)}%</span></a>
            : <div className="module module--soon"><span className="module__n">{m.n}</span><span className="module__title">{m.title}</span><span className="module__pct">скоро</span></div>}</li>)}
        </ol>
      </section>
      <section className="page__section"><h2>Настройки</h2>
        <ul className="rows rows--wrap">
          <li><div className="row__body"><h3 className="row__title">Тема</h3></div>
            <Seg value={p.settings.theme} label="Тема" onChange={(theme) => update((x) => ({ ...x, settings: { ...x.settings, theme } }))} options={[{ v: 'dark', t: 'Доска' }, { v: 'light', t: 'Тетрадь' }]} /></li>
          <li><div className="row__body" style={{ minWidth: 220 }}><h3 className="row__title">Данные</h3><p className="muted">Прогресс хранится только в этом браузере. Сохрани файл, чтобы перенести его на телефон.</p></div>
            <div className="chips"><button className="btn" type="button" onClick={save}>Сохранить файл</button><button className="btn" type="button" onClick={() => file.current!.click()}>Загрузить файл</button></div>
            <input ref={file} type="file" accept="application/json,.json" hidden aria-label="Файл прогресса" onChange={(e) => load(e.target.files?.[0])} /></li>
        </ul>
      </section>
      <div role="status">{msg && <div className="toast">{msg}</div>}</div>
    </div>
  )
}
