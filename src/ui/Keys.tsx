// Математическая клавиатура: общая для задач и интервью.
import type { ReactNode } from 'react'
import { Icon } from './kit.tsx'
import { Tex } from './Rich.tsx'

export const touch = () => matchMedia('(pointer: coarse)').matches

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

/** Нажатие в поле ответа. true: текст изменился, false: сдвинулся только курсор. */
export function pressKey(el: HTMLInputElement, v: string): boolean {
  let a = el.selectionStart ?? el.value.length
  const z = el.selectionEnd ?? a
  if (v === 'left' || v === 'right') { a = Math.max(0, Math.min(el.value.length, a + (v === 'left' ? -1 : 1))); el.focus(); el.setSelectionRange(a, a); return false }
  if (v === 'back') { if (a === z) a = Math.max(0, a - 1); el.setRangeText('', a, z, 'end') } else el.setRangeText(v, a, z, 'end')
  el.focus()
  return true
}

export const Keys = ({ press }: { press: (v: string) => void }) => (
  <div className="keys" role="group" aria-label="Математическая клавиатура">
    {KEYS.map((b) => (
      <button key={b.v} data-v={b.v} type="button" className={`key ${b.c}`} aria-label={b.name} onPointerDown={(e) => e.preventDefault()} onClick={() => press(b.v)}>{b.k}</button>
    ))}
  </div>
)
