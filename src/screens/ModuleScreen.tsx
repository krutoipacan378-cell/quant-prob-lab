import { lazy, Suspense, useEffect, useState, type ComponentType } from 'react'
import { toggleTheme } from '../App.tsx'
import { isReady, loadModule, MODULES, problemsOf, topicsOf, type ModuleMeta } from '../content/modules.ts'
import { finish, setDraft, type ProblemRecord } from '../engine/progress.ts'
import { update, useProgress } from '../engine/store.ts'
import type { ModuleContent } from '../engine/types.ts'
import { go } from '../router.ts'
import { Balls, Icon, modulePct, Seg } from '../ui/kit.tsx'
import { ProblemCard } from '../ui/ProblemCard.tsx'
import { Inline } from '../ui/Rich.tsx'
import { NotesView } from './NotesView.tsx'

const TABS = [['notes', 'Конспект'], ['sim', 'Симуляция'], ['practice', 'Практика'], ['boss', 'Босс'], ['summary', 'Сводка']]

const simFiles = import.meta.glob<{ default: ComponentType }>('../sims/*.view.tsx')
const SIMS = Object.fromEntries(Object.entries(simFiles).map(([f, load]) => [/(m\d+)\.view/.exec(f)![1], lazy(load)]))

export function useModule(id: string) {
  const [c, set] = useState<{ id: string; data?: ModuleContent; error?: boolean }>({ id })
  const [again, retry] = useState(0)
  useEffect(() => {
    let live = true
    loadModule(id).then((data) => live && set({ id, data }), () => live && set({ id, error: true }))
    return () => { live = false }
  }, [id, again])
  const cur = c.id === id ? c : { id }
  return { data: cur.data, error: cur.error, retry: () => { set({ id }); retry((n) => n + 1) } }
}

export function ModuleScreen({ n, sub, extra }: { n: number; sub: string; extra?: string }) {
  const m = MODULES[n]
  if (!m || !isReady(m.id)) {
    return <div className="page"><div className="empty"><h1 className="page__title">{m ? `Модуль ${n} ещё готовится` : 'Такого модуля нет'}</h1><a className="btn" href="#/modules">К списку модулей</a></div></div>
  }
  return <Ready key={m.id} m={m} sub={sub} extra={extra} />
}

function Ready({ m, sub, extra }: { m: ModuleMeta; sub: string; extra?: string }) {
  const { data, error, retry } = useModule(m.id)
  if (error) return <div className="page"><div className="empty"><p>Модуль не загрузился. Проверь интернет.</p><button className="btn" onClick={retry}>Попробовать ещё раз</button></div></div>
  if (!data) return <div className="page" aria-busy="true" />
  if (sub === 'practice' || sub === 'boss') return <Practice key={`${sub}/${extra ?? ''}`} m={m} data={data} boss={sub === 'boss'} start={extra} />
  const Sim = SIMS[m.id]
  return (
    <div className="page">
      <header className="page__head">
        <div><h1 className="page__title">Модуль {m.n}. {m.title}</h1><p className="term" lang="en">{m.en}</p></div>
        <button className="btn btn--icon only-phone" type="button" onClick={toggleTheme} aria-label="Сменить тему"><Icon n="theme" /></button>
      </header>
      <nav className="tabs" aria-label="Разделы модуля" ref={(nav) => { const a = nav?.querySelector<HTMLElement>('[aria-current]'); if (nav && a) nav.scrollLeft = a.offsetLeft - nav.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2 }}>
        {TABS.map(([id, t]) => <a key={id} href={`#/m/${m.n}/${id}`} aria-current={sub === id ? 'page' : undefined}>{t}</a>)}
      </nav>
      {sub === 'sim' ? <Suspense fallback={null}>{Sim && <Sim />}<p style={{ marginTop: 'var(--sp-6)' }}><a className="btn" href={`#/m/${m.n}/practice`}>К практике</a></p></Suspense>
        : sub === 'summary' ? <Summary m={m} />
          : <NotesView m={m} notes={data.notes} at={extra} />}
    </div>
  )
}

function Practice({ m, data, boss, start }: { m: ModuleMeta; data: ModuleContent; boss: boolean; start?: string }) {
  const p = useProgress()
  const list = data.problems.filter((q) => Boolean(q.boss) === boss)
  const open = () => list.find((q) => !p.solved[q.id])?.id
  const [id, setId] = useState(() => (start && list[+start - 1] ? list[+start - 1].id : open() ?? (boss ? list[0].id : undefined)))
  const [fresh, setFresh] = useState<string>()
  const at = list.findIndex((q) => q.id === id)
  const bossDone = Boolean(p.solved[`${m.id}-boss`])

  if (at < 0) {
    return (
      <div className="page"><div className="empty">
        <h1 className="page__title">Практика модуля {m.n} пройдена</h1>
        <Balls p={p} mod={m.id} />
        <p>{bossDone ? 'Босс тоже решён. В сводке видно слабые места.' : 'Остался босс: задача уровня настоящего собеседования.'}</p>
        <div className="chips">
          {!bossDone && <a className="btn btn--primary" href={`#/m/${m.n}/boss`}>К боссу</a>}
          <a className="btn" href={`#/m/${m.n}/summary`}>Сводка</a>
        </div>
      </div></div>
    )
  }
  const q = list[at]
  const left = list.filter((x) => !p.solved[x.id] && x.id !== id).length
  return (
    <ProblemCard key={id} problem={q} draft={p.drafts[q.id]} onDraft={(d) => update((s) => setDraft(s, q.id, d))}
      exit={`#/m/${m.n}/${boss ? 'notes' : 'summary'}`}
      head={boss ? `Босс модуля ${m.n}` : `Задача ${at + 1}`}
      top={<><Balls p={p} mod={m.id} now={q.id} fresh={fresh} />{!boss && <span className="problem__count">{at + 1} из {list.length}</span>}</>}
      nextLabel={boss ? 'К сводке' : left ? 'Следующая задача' : 'Завершить практику'}
      onDone={() => { setFresh(q.id); update((s) => finish(s, q.id)) }}
      onNext={() => {
        if (boss) return go(`m/${m.n}/summary`)
        // сначала те, что дальше по порядку, потом пропущенные раньше
        const todo = [...list.slice(at + 1), ...list.slice(0, at)].find((x) => !p.solved[x.id] && x.id !== id)
        setId(todo?.id)
      }} />
  )
}

const WORD = { clean: 'решена чисто', hinted: 'понадобилась подсказка', shown: 'решение было открыто' }
const how = (r: ProblemRecord) => (r.recovered ? 'решена чисто при повторении' : WORD[r.quality])

function Summary({ m }: { m: ModuleMeta }) {
  const p = useProgress()
  const [tab, setTab] = useState<'weak' | 'all'>('weak')
  const list = problemsOf(m.id), topics = topicsOf(m.id)
  const recs = list.map((q) => p.solved[q.id]).filter(Boolean)
  const cnt = (k: string) => recs.filter((r) => (r.recovered ? 'clean' : r.quality) === k).length
  const weak = list.filter((q) => p.solved[q.id] && !p.solved[q.id].recovered && p.solved[q.id].quality !== 'clean')
  const left = list.length - recs.length
  const shown = tab === 'all' ? list : weak
  const next = MODULES[m.n + 1]
  return (
    <>
      <section className="sheet">
        <h2 className="h2">Освоено {modulePct(p, m.id)}%</h2>
        <div style={{ marginBottom: 'var(--sp-5)' }}><Balls p={p} mod={m.id} /></div>
        <dl className="tally">
          <div><dt>Чисто</dt><dd><i className="ball" data-r="clean" />{cnt('clean')}</dd></div>
          <div><dt>С подсказкой</dt><dd><i className="ball" data-r="hint" />{cnt('hinted')}</dd></div>
          <div><dt>С решением</dt><dd><i className="ball" data-r="solution" />{cnt('shown')}</dd></div>
        </dl>
      </section>
      <section className="page__section">
        <div style={{ marginBottom: 'var(--sp-3)' }}>
          <Seg value={tab} onChange={setTab} label="Какие задачи показать" options={[{ v: 'weak', t: 'Слабые места' }, { v: 'all', t: 'Все задачи' }]} />
        </div>
        {shown.length === 0 && <p className="muted">{recs.length ? 'Слабых мест нет: всё решено чисто.' : 'Здесь появятся задачи, которые не решились с первого раза.'}</p>}
        <ul className="rows">
          {shown.map((q) => {
            const t = topics.find((x) => x.topic === q.topic)!, r = p.solved[q.id], i = list.indexOf(q)
            return (
              <li key={q.id}>
                <div className="row__body">
                  <h3 className="row__title">{q.boss ? 'Босс. ' : `${i + 1}. `}{q.title}</h3>
                  <p className="muted"><Inline s={t.title} />{r && `, ${how(r)}`}</p>
                </div>
                {tab === 'weak' ? <a className="btn" href={`#/m/${m.n}/notes/${q.topic}`}>Конспект</a>
                  : <a className="btn" href={q.boss ? `#/m/${m.n}/boss` : `#/m/${m.n}/practice/${i + 1}`}>{r ? 'Ещё раз' : 'Решать'}</a>}
              </li>
            )
          })}
        </ul>
      </section>
      <section className="page__section">
        {left ? <a className="btn btn--primary" href={list.some((q) => !q.boss && !p.solved[q.id]) ? `#/m/${m.n}/practice` : `#/m/${m.n}/boss`}>{recs.length ? 'Продолжить практику' : 'Начать практику'}</a>
          : next && isReady(next.id) ? <a className="btn btn--primary" href={`#/m/${next.n}/notes`}>К модулю {next.n}</a> : <a className="btn" href="#/modules">К списку модулей</a>}
      </section>
    </>
  )
}
