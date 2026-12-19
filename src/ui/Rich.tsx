// Текст с формулами: $…$ в строке, $$…$$ отдельной строкой, **жирный**, пустая строка делит абзацы.
import katex from 'katex'
import { Fragment, memo, type ReactNode } from 'react'

export const Tex = memo(({ t, block = false }: { t: string; block?: boolean }) => (
  <span dangerouslySetInnerHTML={{ __html: katex.renderToString(t, { displayMode: block, throwOnError: false, strict: false }) }} />
))

function inline(s: string): ReactNode[] {
  return s.split(/((?<!\\)\$[^$]+?(?<!\\)\$|\*\*[^*]+\*\*)/g).map((part, i) => {
    if (part.startsWith('$') && part.length > 1) return <Tex key={i} t={part.slice(1, -1)} />
    if (part.startsWith('**')) return <b key={i}>{part.slice(2, -2)}</b>
    return <Fragment key={i}>{part.replace(/\\\$/g, '$')}</Fragment>
  })
}

export const Inline = memo(({ s }: { s: string }) => <>{inline(s)}</>)

export const Rich = memo(({ s }: { s: string }) => (
  <div className="rich">
    {s.trim().split(/\n\s*\n/).map((par, i) => {
      const m = /^\s*\$\$([\s\S]+)\$\$\s*$/.exec(par)
      return m ? <div key={i}><Tex t={m[1].trim()} block /></div> : <p key={i}>{inline(par)}</p>
    })}
  </div>
))
