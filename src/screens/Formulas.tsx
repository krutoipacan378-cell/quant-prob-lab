// Все формулы курса на одной странице, с поиском. Адрес: #/formulas.
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react'
import { loadNotes, READY } from '../content/modules.ts'
import { find } from '../engine/search.ts'
import { Icon, plural } from '../ui/kit.tsx'
import { Inline, Tex } from '../ui/Rich.tsx'
import { useLoad } from '../ui/useLoad.ts'
import { useOverflow } from '../ui/useOverflow.ts'

// запрос не теряется, если уйти в конспект и вернуться
let asked = ''

export function Formulas() {
  const { data, error, retry } = useLoad(useCallback(() => loadNotes(), []))
  const [text, setText] = useState(asked), q = useDeferredValue(text)
  useEffect(() => { asked = text }, [text])
  const found = useMemo(() => (data ? READY.map((m) => ({ m, topics: find(data.get(m.id)!, m, q) })).filter((x) => x.topics.length) : []), [data, q])
  const box = useOverflow<HTMLDivElement>('.sheetf__f', found)
  const n = found.reduce((a, x) => a + x.topics.reduce((b, t) => b + t.blocks.length, 0), 0)
  return (
    <div className="page">
      <header className="page__head"><h1 className="page__title">Формулы</h1></header>
      <div className="search">
        <Icon n="search" />
        <input type="search" aria-label="Поиск по формулам" placeholder="Байес, дисперсия, martingale" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" spellCheck={false} />
      </div>
      {error ? <div className="empty"><p>Формулы не загрузились. Проверь интернет.</p><button className="btn" type="button" onClick={retry}>Попробовать ещё раз</button></div>
        : !data ? <div aria-busy="true" />
          : <div className="notes sheetf" ref={box}>
            <nav className="toc" aria-label="Модули">
              {found.map(({ m }) => <button key={m.id} type="button" onClick={() => { const s = document.getElementById(`f-${m.id}`); s?.scrollIntoView(); s?.querySelector('h2')?.focus({ preventScroll: true }) }}>{m.title}</button>)}
            </nav>
            <div>
              <p className="muted" role="status">{q.trim() ? (n ? `Нашлось: ${n}` : 'Ничего не нашлось. Попробуй одно слово, по-русски или по-английски.') : `Всего ${plural(n, 'формула', 'формулы', 'формул')}. Название темы ведёт в конспект с примерами.`}</p>
              {found.map(({ m, topics }) => (
                <section key={m.id} id={`f-${m.id}`} className="sheetf__mod">
                  <h2 className="topic__title" tabIndex={-1}>{m.title}</h2>
                  {topics.map((t) => (
                    <div key={t.topic} className="sheetf__topic">
                      <h3><a href={`#/m/${m.n}/notes/${t.topic}`}><Inline s={t.title} /></a> <span className="term" lang="en">{t.en}</span></h3>
                      <ul>{t.blocks.map((b, i) => (
                        <li key={i}>{'rule' in b ? <p className="sheetf__rule"><Inline s={b.rule} /></p>
                          : <><p className="sheetf__n">{b.name}</p><div className="sheetf__f"><Tex t={b.formula} block /></div></>}</li>
                      ))}</ul>
                    </div>
                  ))}
                </section>
              ))}
            </div>
          </div>}
    </div>
  )
}
