import { useEffect } from 'react'
import type { ModuleMeta } from '../content/modules.ts'
import { readNotes } from '../engine/progress.ts'
import { update } from '../engine/store.ts'
import type { Notes } from '../engine/types.ts'
import { Inline, Tex } from '../ui/Rich.tsx'
import { useOverflow } from '../ui/useOverflow.ts'

export function NotesView({ m, notes, at }: { m: ModuleMeta; notes: Notes; at?: string }) {
  const box = useOverflow<HTMLElement>('.fx__formula, .fx__example')
  useEffect(() => {
    if (at) document.fonts.ready.then(() => document.getElementById(`t-${at}`)?.scrollIntoView())
  }, [at])
  return (
    <article className="notes sheet" ref={box}>
      <header className="notes__head"><h2 className="notes__title">{m.about}</h2></header>
      <nav className="toc" aria-label="Темы конспекта">
        {notes.sections.map((s) => <a key={s.topic} href={`#/m/${m.n}/notes/${s.topic}`} onClick={() => document.getElementById(`t-${s.topic}`)?.scrollIntoView()}><Inline s={s.title} /></a>)}
      </nav>
      {notes.sections.map((s) => (
        <section className="topic" id={`t-${s.topic}`} key={s.topic}>
          <h2 className="topic__title"><Inline s={s.title} /></h2>
          <p className="topic__term" lang="en">{s.en}</p>
          {s.blocks.map((b, i) => 'rule' in b
            ? <p className="rule" key={i}><Inline s={b.rule} /></p>
            : (
              <div className="fx" key={i}>
                {b.name && <p className="fx__name">{b.name}</p>}
                <div className="fx__formula"><Tex t={b.formula} block /></div>
                <div className="fx__example">{b.lead && <p><Inline s={b.lead} /></p>}<div><Tex t={b.example} block /></div></div>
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
