import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { problemsOf } from '../content/modules.ts'
import { mastery, type Progress, type ProblemRecord } from '../engine/progress.ts'

const ICONS = {
  today: '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="2.500"/>',
  modules: '<path d="M4 4h7v7H4zM16.500 4l4 7h-8zM4 13.500h7v7H4z"/><circle cx="16.500" cy="17" r="3.500"/>',
  review: '<path d="M4 12a8 8 0 1 0 2.600-5.900M4 4v4.500h4.500"/>',
  progress: '<path d="M4 4v16h16M8 15l3.500-4 3 2.500L20 7"/>',
  drill: '<path d="M4 8h7M7.500 4.500v7M14 8h6M5 15l5 5M10 15l-5 5M14 16h6M14 19.500h6"/>',
  interview: '<path d="M4 4.500h16v11.500h-8.500L7 20v-4H4zM8 8.500h8M8 12h5"/>',
  train: '<path d="M4.500 9v6M8 6.500v11M16 6.500v11M19.500 9v6M8 12h8"/>',
  search: '<circle cx="10.500" cy="10.500" r="6"/><path d="M15 15l5 5"/>',
  theme: '<circle cx="12" cy="12" r="8"/><path d="M12 4v16a8 8 0 0 0 0-16z" fill="currentColor"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  ok: '<path d="M4.500 12.500l5 5 10-11"/>',
  no: '<path d="M6 6l12 12M18 6L6 18"/>',
  warn: '<path d="M12 4.500v9M12 18.500v.01"/>',
  back: '<path d="M9 5H21v14H9l-6-7zM12 9.500l5 5M17 9.500l-5 5"/>',
  left: '<path d="M14.500 6l-6 6 6 6"/>',
  right: '<path d="M9.500 6l6 6-6 6"/>',
}
export type IconName = keyof typeof ICONS
export const Icon = ({ n }: { n: IconName }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONS[n] }} />
)

// ---------- метки задач ----------
export type Look = 'clean' | 'hint' | 'solution'
const R = { clean: 'clean', hinted: 'hint', shown: 'solution' } as const
export const lookOf = (r?: ProblemRecord): Look | undefined => (!r ? undefined : r.recovered ? 'clean' : R[r.quality])

export const modulePct = (p: Progress, mod: string) => mastery(p, problemsOf(mod))
/** Ряд меток модуля: восемь задач и босс. */
export function Marks({ p, mod, now }: { p: Progress; mod: string; now?: string }) {
  const list = problemsOf(mod), done = list.filter((q) => p.solved[q.id]).length
  return (
    <span className="marks" role="img" aria-label={`Решено ${done} из ${list.length}`}>
      {list.map((q) => <i key={q.id} className={`mark${q.boss ? ' mark--boss' : ''}${q.id === now ? ' mark--now' : ''}`} data-r={lookOf(p.solved[q.id])} />)}
    </span>
  )
}
export const Legend = () => (
  <div className="legend" role="group" aria-label="Обозначения">
    <span><i className="mark" data-r="clean" />чисто</span>
    <span><i className="mark" data-r="hint" />с подсказкой</span>
    <span><i className="mark" data-r="solution" />с решением</span>
    <span><i className="mark" />впереди</span>
  </div>
)

// ---------- элементы ----------
export function Seg<T extends string | number>({ value, options, onChange, label, wide }: {
  value: T; options: { v: T; t: ReactNode }[]; onChange: (v: T) => void; label: string; wide?: boolean
}) {
  const box = useRef<HTMLDivElement>(null)
  const at = options.findIndex((o) => o.v === value)
  const key = (e: React.KeyboardEvent) => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!d) return
    e.preventDefault()
    const k = (at + d + options.length) % options.length
    onChange(options[k].v); (box.current!.children[k] as HTMLElement).focus()
  }
  return (
    <div className={`seg${wide ? ' seg--wide' : ''}`} role="radiogroup" aria-label={label} ref={box} onKeyDown={key}>
      {options.map((o) => (
        <button key={o.v} type="button" role="radio" aria-checked={o.v === value} tabIndex={o.v === value ? 0 : -1} onClick={() => onChange(o.v)}>{o.t}</button>
      ))}
    </div>
  )
}

export function Slider({ label, value, min, max, step, onChange, show }: {
  label: ReactNode; value: number; min: number; max: number; step: number; onChange: (v: number) => void; show?: (v: number) => string
}) {
  const text = show ? show(value) : String(value), id = useId()
  return (
    <div className="slider">
      <label htmlFor={id}>{label}</label><output htmlFor={id}>{text}</output>
      <input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={text}
        style={{ ['--v' as string]: `${((value - min) / (max - min)) * 100}%` }} onChange={(e) => onChange(+e.target.value)} />
    </div>
  )
}

export function plural(n: number, one: string, few: string, many: string) {
  const a = n % 100, b = n % 10
  return `${n} ${a > 10 && a < 20 ? many : b === 1 ? one : b > 1 && b < 5 ? few : many}`
}
export const tasks = (n: number) => plural(n, 'задача', 'задачи', 'задач')

/** Широкий экран: тот же порог, что и в CSS. */
export function useWide() {
  const q = '(min-width: 900px)', [on, set] = useState(() => matchMedia(q).matches)
  useEffect(() => { const m = matchMedia(q), f = () => set(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  return on
}
