import { useRef, type ReactNode } from 'react'
import { problemsOf } from '../content/modules.ts'
import { mastery, type Progress, type ProblemRecord } from '../engine/progress.ts'

const ICONS = {
  today: '<circle cx="12" cy="6" r="3"/><path d="M4 20h16M7 16.5v.01M12 16.5v.01M17 16.5v.01M12 12.500v.01"/>',
  modules: '<path d="M5 20V9M12 20V4M19 20v-7"/>',
  review: '<path d="M4 12a8 8 0 1 0 2.600-5.900M4 4v4.500h4.500"/>',
  progress: '<path d="M4 4v16h16M8 15l3.500-4 3 2.500L20 7"/>',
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

// ---------- шарики ----------
const R = { clean: 'clean', hinted: 'hint', shown: 'solution' } as const
const lookOf = (r?: ProblemRecord) => (!r ? undefined : r.recovered ? 'clean' : R[r.quality])

export function Ball({ rec, boss, now, fresh }: { rec?: ProblemRecord; boss?: boolean; now?: boolean; fresh?: boolean }) {
  return <span aria-hidden="true" data-r={lookOf(rec)} className={`ball${boss ? ' ball--boss' : ''}${now ? ' ball--now' : ''}${fresh ? ' ball--new' : ''}`} />
}
/** Ряд шариков модуля. Босс последний. У модуля без содержания показываем только места. */
export function moduleBalls(p: Progress, mod: string, opts: { now?: string; fresh?: (id: string) => boolean } = {}) {
  const list = problemsOf(mod)
  if (!list.length) return Array.from({ length: 8 }, (_, i) => <Ball key={i} boss={i === 7} />)
  return list.map((q) => <Ball key={q.id} rec={p.solved[q.id]} boss={q.boss} now={q.id === opts.now} fresh={opts.fresh?.(q.id)} />)
}
export const modulePct = (p: Progress, mod: string) => mastery(p, problemsOf(mod))
export function Balls(props: { p: Progress; mod: string; now?: string; fresh?: string }) {
  const list = problemsOf(props.mod), done = list.filter((q) => props.p.solved[q.id]).length
  return (
    <span className="balls" role="img" aria-label={`Решено ${done} из ${list.length}`}>
      {moduleBalls(props.p, props.mod, { now: props.now, fresh: (id) => id === props.fresh })}
    </span>
  )
}
export const Legend = () => (
  <div className="legend" role="group" aria-label="Обозначения">
    <span><i className="ball" data-r="clean" />чисто</span>
    <span><i className="ball" data-r="hint" />с подсказкой</span>
    <span><i className="ball" data-r="solution" />с решением</span>
    <span><i className="ball" />впереди</span>
    <span><i className="ball ball--boss" style={{ ['--d' as string]: '16px' }} />босс</span>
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
  const text = show ? show(value) : String(value)
  return (
    <label className="slider">
      <span className="muted" style={{ fontSize: 'var(--fs-sm)' }}>{label}</span><output>{text}</output>
      <input type="range" min={min} max={max} step={step} value={value} aria-valuetext={text}
        style={{ ['--v' as string]: `${((value - min) / (max - min)) * 100}%` }} onChange={(e) => onChange(+e.target.value)} />
    </label>
  )
}

export function plural(n: number, one: string, few: string, many: string) {
  const a = n % 100, b = n % 10
  return `${n} ${a > 10 && a < 20 ? many : b === 1 ? one : b > 1 && b < 5 ? few : many}`
}
export const tasks = (n: number) => plural(n, 'задача', 'задачи', 'задач')
