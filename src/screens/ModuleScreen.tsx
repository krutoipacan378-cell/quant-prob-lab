import { lazy, Suspense, useEffect, useState, type ComponentType } from 'react'
import { isReady, loadModule, MODULES, problemsOf, topicsOf, type ModuleMeta } from '../content/modules.ts'
import { finish, setDraft, type ProblemRecord } from '../engine/progress.ts'
import { update, useProgress } from '../engine/store.ts'
import type { ModuleContent } from '../engine/types.ts'
import { go } from '../router.ts'
import { lookOf, Marks, modulePct, Seg, useWide } from '../ui/kit.tsx'
import { Field, ModuleField } from '../ui/Field.tsx'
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
  const m = MODULES[n], wide = useWide()
  if (m && !isReady(m.id)) {
    return (
      <section className="hero stage">
        <Field n={n} solved={0} total={0} intro cx={wide ? 0.7 : 0.5} cy={wide ? 0.5 : 0.36} zoom={wide ? 0.9 : 0.62} />
        <div className="hero__in">
          <p>Модуль {n}</p><h1 className="hero__title">{m.name}</h1>
          <p className="hero__next">Модуль ещё готовится. {m.about}.</p>
          <div className="hero__act"><a className="btn btn--primary" href="#/modules">К списку модулей</a></div>
        </div>
      </section>
    )
  }
  if (!m) {
    return <div className="page"><div className="empty"><h1 className="page__title">Такого модуля нет</h1><a className="btn" href="#/modules">К списку модулей</a></div></div>
  }
  return <Ready key={m.id} m={m} sub={sub} extra={extra} />
}

function Ready({ m, sub, extra }: { m: ModuleMeta; sub: string; extra?: string }) {
  const { data, error, retry } = useModule(m.id)
  const p = useProgress(), wide = useWide()
  if (error) return <div className="page"><div className="empty"><p>Модуль не загрузился. Проверь интернет.</p><button className="btn" onClick={retry}>Попробовать ещё раз</button></div></div>
  if (!data) return <div className="page" aria-busy="true" />
  if (sub === 'practice' || sub === 'boss') return <Practice key={`${sub}/${extra ?? ''}`} m={m} data={data} boss={sub === 'boss'} start={extra} />
  const Sim = SIMS[m.id]
  return (
    <>
      <header className="cover stage">
        <ModuleField p={p} n={m.n} id={m.id} cx={wide ? 0.76 : 0.92} cy={wide ? 0.5 : 0.4} zoom={wide ? 1.02 : 0.72} />
        <div className="cover__in">
          <p>Модуль {m.n}. <span lang="en">{m.en}</span></p>
          <h1 className="cover__title">{m.name}</h1>
          <p className="cover__about">{m.about}</p>
          <nav className="tabs" aria-label="Разделы модуля" ref={(nav) => { const a = nav?.querySelector<HTMLElement>('[aria-current]'); if (nav && a) nav.scrollLeft = a.offsetLeft - nav.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2 }}>
            {TABS.map(([id, t]) => <a key={id} href={`#/m/${m.n}/${id}`} aria-current={sub === id ? 'page' : undefined}>{t}</a>)}
          </nav>
        </div>
      </header>
      <div className="page">
        {sub === 'sim' ? <Suspense fallback={null}>{Sim && <Sim />}<p style={{ marginTop: 'var(--sp-6)' }}><a className="btn" href={`#/m/${m.n}/practice`}>К практике</a></p></Suspense>
          : sub === 'summary' ? <Summary m={m} />
            : <NotesView m={m} notes={data.notes} at={extra} />}
      </div>
    </>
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
        <div className="stage done-art"><ModuleField p={p} n={m.n} id={m.id} intro /></div>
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
    <ProblemCard key={id} problem={q} art={<ModuleField p={p} n={m.n} id={m.id} fresh={fresh === q.id} warm={boss} />} draft={p.drafts[q.id]} onDraft={(d) => update((s) => setDraft(s, q.id, d))}
      exit={`#/m/${m.n}/${boss ? 'notes' : 'summary'}`}
      head={boss ? `Босс модуля ${m.n}` : `Задача ${at + 1}`}
      top={<><Marks p={p} mod={m.id} now={q.id} />{!boss && <span className="problem__count">{at + 1} из {list.length}</span>}</>}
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
      <section className="summary">
        <h2 className="summary__pct">Освоено {modulePct(p, m.id)}%</h2>
        <div>
          <dl className="tally">
            <div><dt><i className="mark" data-r="clean" /><span>Чисто</span></dt><dd>{cnt('clean')}</dd></div>
            <div><dt><i className="mark" data-r="hint" /><span>С подсказкой</span></dt><dd>{cnt('hinted')}</dd></div>
            <div><dt><i className="mark" data-r="solution" /><span>С решением</span></dt><dd>{cnt('shown')}</dd></div>
            <div><dt><i className="mark" /><span>Впереди</span></dt><dd>{left}</dd></div>
          </dl>
        </div>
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
                <i className={`mark mark--row${q.boss ? ' mark--boss' : ''}`} data-r={lookOf(r)} />
                <div className="row__body">
                  <h3 className="row__title">{q.boss ? 'Босс. ' : `${i + 1}. `}{q.title}</h3>
                  <p className="muted"><Inline s={t.title} />{r && `, ${how(r)}`}</p>
                </div>
                {tab === 'weak' ? <a className="btn btn--small" href={`#/m/${m.n}/notes/${q.topic}`}>Конспект</a>
                  : <a className="btn btn--small" href={q.boss ? `#/m/${m.n}/boss` : `#/m/${m.n}/practice/${i + 1}`}>{r ? 'Ещё раз' : 'Решать'}</a>}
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
