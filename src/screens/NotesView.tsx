import { useEffect, useRef } from 'react'
import type { ModuleMeta } from '../content/modules.ts'
import { readNotes } from '../engine/progress.ts'
import { update } from '../engine/store.ts'
import type { Notes } from '../engine/types.ts'
import { Inline, Tex } from '../ui/Rich.tsx'

/** Формула шире экрана: край тает и блок получает фокус, чтобы прокручивать с клавиатуры. */
function useOverflow() {
  const box = useRef<HTMLElement>(null)
  useEffect(() => {
    const mark = () => box.current?.querySelectorAll<HTMLElement>('.fx__formula, .fx__example').forEach((e) => {
      e.dataset.overflow = String(e.scrollWidth - e.clientWidth - e.scrollLeft > 2)
      if (e.scrollWidth > e.clientWidth + 2) { e.tabIndex = 0; e.setAttribute('role', 'group'); e.setAttribute('aria-label', 'Формула, прокручивается вбок') }
      else { e.removeAttribute('tabindex'); e.removeAttribute('role'); e.removeAttribute('aria-label') }
      e.onscroll = mark
    })
    mark(); document.fonts.ready.then(mark)
    addEventListener('resize', mark)
    return () => removeEventListener('resize', mark)
  }, [])
  return box
}

export function NotesView({ m, notes, at }: { m: ModuleMeta; notes: Notes; at?: string }) {
  const box = useOverflow()
  useEffect(() => {
    if (at) document.fonts.ready.then(() => document.getElementById(`t-${at}`)?.scrollIntoView())
  }, [at])
  return (
    <article className="notes sheet" ref={box}>
      <header className="notes__head"><h2 className="notes__title">{m.about}</h2></header>
      {notes.sections.map((s) => (
        <section className="topic" id={`t-${s.topic}`} key={s.topic}>
          <h2 className="topic__title">{s.title}</h2>
          <p className="topic__term" lang="en">{s.en}</p>
          {s.blocks.map((b, i) => 'rule' in b
            ? <p className="rule" key={i}><Inline s={b.rule} /></p>
            : (
              <div className="fx" key={i}>
                {b.name && <p className="fx__name">{b.name}</p>}
                <div className="fx__formula"><Tex t={b.formula} block /></div>
                <div className="fx__example"><div><Inline s={b.example} /></div></div>
              </div>
            ))}
        </section>
      ))}
      <div className="notes__end">
        <a className="btn btn--primary" href={`#/m/${m.n}/sim`} onClick={() => update((p) => readNotes(p, m.id))}>Конспект записан, к симуляции</a>
      </div>
    </article>
  )
}
