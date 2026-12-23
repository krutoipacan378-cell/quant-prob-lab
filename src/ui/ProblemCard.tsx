// Одна задача: условие, ответ, клавиатура, разбор ошибки, подсказки, решение.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { valToTeX } from '../engine/expr.ts'
import { grade, preview } from '../engine/grade.ts'
import { instantiate } from '../engine/problem.ts'
import { emptyDraft, qualityOf, type Draft, type Quality } from '../engine/progress.ts'
import type { Problem } from '../engine/types.ts'
import { Icon, type IconName } from './kit.tsx'
import { Rich, Tex } from './Rich.tsx'
import { useOverflow } from './useOverflow.ts'

type KeyDef = { k: ReactNode; v: string; name?: string; c: string }
const T = (t: string) => <Tex t={t} />
const ph = 'key--phone', op = 'key--op'
const digit = (d: string): KeyDef => ({ k: d, v: d, c: ph })
const KEYS: KeyDef[] = [
  digit('7'), digit('8'), digit('9'),
  { k: <span className="key__frac"><i /><i /></span>, v: '/', name: 'Дробь', c: `${ph} ${op}` },
  { k: T('x^{n}'), v: '^', name: 'Степень', c: op }, { k: T('\\sqrt{\\ }'), v: '√(', name: 'Корень', c: op },
  { k: <Icon n="back" />, v: 'back', name: 'Стереть', c: `${ph} ${op}` },
  digit('4'), digit('5'), digit('6'),
  { k: '(', v: '(', c: `${ph} ${op}` }, { k: ')', v: ')', c: `${ph} ${op}` },
  { k: T('C_n^k'), v: 'C(', name: 'Сочетания C(n, k)', c: op }, { k: '!', v: '!', name: 'Факториал', c: `${ph} ${op}` },
  digit('1'), digit('2'), digit('3'),
  { k: '+', v: '+', name: 'Плюс', c: `${ph} ${op}` }, { k: '−', v: '−', name: 'Минус', c: `${ph} ${op}` }, { k: '×', v: '×', name: 'Умножить', c: op },
  { k: 'ln', v: 'ln(', name: 'Натуральный логарифм', c: op },
  digit('0'), { k: '.', v: '.', name: 'Десятичная точка', c: ph }, { k: ',', v: ',', name: 'Запятая между числами', c: ph },
  { k: T('e'), v: 'e', name: 'Число e', c: op }, { k: T('\\pi'), v: 'π', name: 'Число пи', c: op },
  { k: <Icon n="left" />, v: 'left', name: 'Курсор влево', c: `${ph} ${op}` }, { k: <Icon n="right" />, v: 'right', name: 'Курсор вправо', c: `${ph} ${op}` },
]

type Feedback =
  | { kind: 'rough'; message: string }
  | { kind: 'wrong'; why: string; hint: string }
  | { kind: 'hint'; hint: string }
  | { kind: 'correct' }
  | { kind: 'solution' }

const LOOK: Record<Feedback['kind'], { icon?: IconName; title: string }> = {
  rough: { icon: 'warn', title: 'Округлено слишком грубо' },
  wrong: { icon: 'no', title: 'Неверно' },
  hint: { icon: 'warn', title: 'Подсказка' },
  correct: { icon: 'ok', title: 'Верно' },
  solution: { title: 'Решение' },
}
const touch = () => matchMedia('(pointer: coarse)').matches
const NEXT_MS = 1600

export function ProblemCard({ problem, variant = 0, draft: saved, onDraft, onDone, onNext, nextLabel, exit, top, head, art }: {
  problem: Problem; variant?: number
  draft?: Draft; onDraft?: (d: Draft) => void
  onDone: (q: Quality) => void; onNext: () => void
  nextLabel: string; exit: string; top: ReactNode; head: string
  /** Картинка модуля. */
  art: ReactNode
}) {
  const q = useMemo(() => instantiate(problem, variant), [problem, variant])
  const [draft, setDraftState] = useState<Draft>(() => saved ?? emptyDraft())
  const [fb, setFb] = useState<Feedback | null>(() => (saved?.shown ? { kind: 'solution' } : null))
  const [keys, setKeys] = useState(true)
  const [auto, setAuto] = useState(false)
  const done = useRef(false)
  const input = useRef<HTMLInputElement>(null)
  const goBtn = useRef<HTMLButtonElement>(null)
  const lastWrong = useRef('')
  const scroll = useOverflow<HTMLDivElement>('.katex-display', fb)

  const save = (d: Draft) => { setDraftState(d); onDraft?.(d) }
  const finished = fb?.kind === 'correct' || fb?.kind === 'solution'
  const view = useMemo(() => preview(draft.input, q.vars), [draft.input, q.vars])

  useEffect(() => {
    if (!touch()) input.current?.focus()
    // условие не помещается над клавиатурой: сначала дать его прочитать
    const s = scroll.current!
    if (touch() && s.scrollHeight > s.clientHeight + 4) setKeys(false)
  }, []) // eslint-disable-line
  // тень снизу, пока есть что прокрутить
  const more = () => { const s = scroll.current; if (s) s.dataset.more = String(s.scrollHeight - s.clientHeight - s.scrollTop > 4) }
  useEffect(() => { more(); document.fonts.ready.then(more) })
  useEffect(() => {
    if (!auto) return
    const t = setTimeout(onNext, NEXT_MS)
    return () => clearTimeout(t)
  }, [auto]) // eslint-disable-line
  useEffect(() => {
    if (finished) goBtn.current?.focus({ preventScroll: true })
    if (fb) scroll.current?.querySelector('.feedback')?.scrollIntoView({ block: 'nearest' })
  }, [fb, finished])

  const type = (v: string) => {
    save({ ...draft, input: v })
    if (fb?.kind === 'rough' || fb?.kind === 'wrong') setFb(null)
  }
  const press = (v: string) => {
    const el = input.current!
    let a = el.selectionStart ?? el.value.length
    const z = el.selectionEnd ?? a
    if (v === 'left' || v === 'right') { a = Math.max(0, Math.min(el.value.length, a + (v === 'left' ? -1 : 1))); el.focus(); el.setSelectionRange(a, a); return }
    if (v === 'back') { if (a === z) a = Math.max(0, a - 1); el.setRangeText('', a, z, 'end') } else el.setRangeText(v, a, z, 'end')
    el.focus()
    type(el.value)
  }
  const finishWith = (d: Draft, f: Feedback) => {
    setFb(f)
    if (!done.current && f.kind === 'correct') { done.current = true; onDone(qualityOf(d)); setAuto(true) }
  }
  const hintAt = (n: number) => q.hints[Math.min(n, q.hints.length - 1)]

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (finished) {
      if (!done.current) { done.current = true; onDone('shown') }
      setAuto(false); onNext(); return
    }
    const g = grade(draft.input, q)
    if (g.status === 'empty' || g.status === 'unreadable') return
    if (g.status === 'wrong' && lastWrong.current === draft.input.trim()) return // тот же ответ: попытка не тратится
    if (g.status === 'coarse') return setFb({ kind: 'rough', message: g.message })
    if (g.status === 'right') return finishWith(draft, { kind: 'correct' })
    lastWrong.current = draft.input.trim()
    setFb({ kind: 'wrong', why: g.why, hint: hintAt(draft.hints) })
    setKeys(false)
    save({ ...draft, wrongs: draft.wrongs + 1, hints: Math.min(draft.hints + 1, q.hints.length) })
  }
  const hint = () => {
    setFb({ kind: 'hint', hint: hintAt(draft.hints) }); setKeys(false)
    if (!touch()) input.current?.focus()
    save({ ...draft, hints: Math.min(draft.hints + 1, q.hints.length) })
  }
  const solution = () => {
    setAuto(false)
    if (!done.current) save({ ...draft, shown: true })
    setFb({ kind: 'solution' })
  }

  const state = fb && ['rough', 'wrong', 'correct'].includes(fb.kind) ? fb.kind : !view ? 'empty' : 'error' in view ? 'unreadable' : 'ok'
  const hintsLeft = draft.hints < q.hints.length
  const readable = view !== null && 'tex' in view

  return (
    <div className={`problem${q.boss ? ' problem--boss' : ''}`} data-keys={keys && !finished ? 'open' : 'closed'}>
      <div className="problem__work">
      <header className="problem__top">
        <a className="btn btn--icon" href={exit} aria-label="Выйти"><Icon n="close" /></a>
        {top}
      </header>
      <div className="problem__scroll" ref={scroll} onScroll={more}>
        <section className="problem__sheet">
          <h1 className="sr-only">{head}: {q.title}</h1>
          {q.boss && <div className="problem__boss">{head}<div className="problem__band stage" aria-hidden="true">{art}</div></div>}
          <div className="problem__text"><Rich s={q.text} /></div>
        </section>
        <div aria-live="polite" style={{ display: 'contents' }} onPointerDown={() => setAuto(false)} onWheel={() => setAuto(false)}>
          {fb && (
            <div className="feedback" data-kind={fb.kind}>
              {LOOK[fb.kind].icon && <Icon n={LOOK[fb.kind].icon!} />}
              <h2 className="feedback__title" style={{ fontSize: 'inherit' }}>
                {LOOK[fb.kind].title}{fb.kind === 'correct' && <>{q.range ? <>, наша оценка около {Math.round(q.value.x).toLocaleString('ru-RU')}</> : <>: <Tex t={valToTeX(q.value)} /></>}{q.unit && ` ${q.unit}`}</>}
              </h2>
              {fb.kind !== 'correct' && (
                <div className="feedback__body">
                  {fb.kind === 'rough' && <p>Введи точную дробь или хотя бы три значащие цифры. Попытка не потрачена.</p>}
                  {fb.kind === 'wrong' && <><Rich s={fb.why} /><hr className="feedback__sep" /><Rich s={fb.hint} /></>}
                  {fb.kind === 'hint' && <Rich s={fb.hint} />}
                  {fb.kind === 'solution' && <Rich s={q.solution} />}
                </div>
              )}
              {fb.kind === 'correct' && <div className="feedback__art stage">{art}</div>}
            </div>
          )}
        </div>
      </div>
      <form className="problem__dock" onSubmit={submit}>
        {fb?.kind !== 'solution' && (
          <div className="problem__help">
            {fb?.kind !== 'correct' && <button type="button" className="btn btn--quiet" disabled={!hintsLeft && (fb?.kind === 'hint' || fb?.kind === 'wrong')} onClick={hint}>
              {draft.hints && hintsLeft ? 'Ещё подсказка' : 'Подсказка'}</button>}
            <button type="button" className="btn btn--quiet problem__solve" onClick={solution}>Покажи решение</button>
          </div>
        )}
        {fb?.kind !== 'solution' && (
          <div className="answer" data-state={state}>
            <div className="answer__preview">
              {!view ? 'Дробь, десятичная дробь или выражение' : 'tex' in view ? <Tex t={view.tex} block /> : <><Icon n="warn" /><span>{view.error}</span></>}
            </div>
            <input ref={input} className="answer__input" value={draft.input} onChange={(e) => type(e.target.value)} onClick={() => setKeys(true)}
              readOnly={finished} inputMode={touch() ? 'none' : 'text'} aria-label={q.unit ? `Ответ, ${q.unit}` : 'Ответ'} aria-invalid={state === 'wrong'}
              placeholder={q.unit ? `Ответ, ${q.unit}` : 'Ответ'} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} maxLength={120} />
          </div>
        )}
        <div className="keys" role="group" aria-label="Математическая клавиатура">
          {KEYS.map((b) => (
            <button key={b.v} data-v={b.v} type="button" className={`key ${b.c}`} aria-label={b.name} onPointerDown={(e) => e.preventDefault()} onClick={() => press(b.v)}>{b.k}</button>
          ))}
        </div>
        <button ref={goBtn} className="btn btn--primary btn--wide" type="submit" disabled={!finished && !readable}>{finished ? nextLabel : 'Проверить'}</button>
      </form>
      </div>
      <aside className="problem__art stage" aria-hidden="true">{art}</aside>
    </div>
  )
}
