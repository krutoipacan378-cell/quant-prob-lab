// Текст с формулами: $…$ в строке, $$…$$ отдельной строкой, **жирный**, пустая строка делит абзацы.
import katex from 'katex'
import { Fragment, memo, type ReactNode } from 'react'

/** Дробь внутри дроби мельче, иначе четыре этажа сливаются. */
export function nestFractions(t: string): string {
  const at = t.indexOf('\\dfrac{')
  if (at < 0) return t
  let i = at + 6, out = t.slice(0, i)
  for (let k = 0; k < 2 && t[i] === '{'; k++) {
    const from = i
    for (let depth = 0; i < t.length; i++) {
      if (t[i] === '{') depth++
      if (t[i] === '}' && --depth === 0) { i++; break }
    }
    out += t.slice(from, i).replaceAll('\\dfrac', '\\frac')
  }
  return out + nestFractions(t.slice(i))
}

// число и единица не расходятся по строкам
const glue = (s: string) => s.replace(/(^|\d) (?=(?:км|м|ч|мин)(?![а-яё]))/g, '$1\u00a0').replace(/(\d)-(?=[а-я])/g, '$1\u2060-\u2060').replace(/км\/ч/g, 'км/\u2060ч')

export const Tex = memo(({ t, block = false }: { t: string; block?: boolean }) => (
  <span dangerouslySetInnerHTML={{ __html: katex.renderToString(nestFractions(t), { displayMode: block, throwOnError: false, strict: false }) }} />
))

function inline(s: string): ReactNode[] {
  const parts = s.split(/((?<!\\)\$[^$]+?(?<!\\)\$|\*\*[^*]+\*\*)/g)
  return parts.map((part, i) => {
    if (part.startsWith('$') && part.length > 1) {
      // знак препинания не отрывается от короткой формулы
      const mark = part.length < 26 && /^[,.;:?!)»]+/.exec(parts[i + 1] ?? '')
      const tex = <Tex key={i} t={part.slice(1, -1)} />
      if (!mark) return tex
      parts[i + 1] = parts[i + 1].slice(mark[0].length)
      return <span key={i} className="nobr">{tex}{mark[0]}</span>
    }
    if (part.startsWith('**')) return <b key={i}>{part.slice(2, -2)}</b>
    return <Fragment key={i}>{glue(part.replace(/\\\$/g, '$'))}</Fragment>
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
