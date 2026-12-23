// Обратный отсчёт с полоской. Время считается по часам, поэтому перезагрузка его не сбивает.
import { useEffect, useRef, useState } from 'react'

export const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

export function Timer({ until, total, onEnd, warn = 10, say = 'Осталось 10 секунд' }: { until: number; total: number; onEnd: () => void; warn?: number; say?: string }) {
  const left = () => Math.max(0, until - Date.now()), [ms, setMs] = useState(left)
  const end = useRef(onEnd)
  useEffect(() => { end.current = onEnd })
  useEffect(() => {
    const t = setInterval(() => { const x = left(); setMs(x); if (x === 0) { clearInterval(t); end.current() } }, 100)
    return () => clearInterval(t)
  }, [until])
  const s = Math.ceil(ms / 1000)
  return <><span className="sr-only" role="status">{s <= warn ? say : ''}</span><span className="timer" role="timer" data-low={s <= warn ? '' : undefined}><span className="timer__n">{clock(s)}</span><span className="timer__bar"><i style={{ ['--v' as string]: `${(ms / 1000 / total) * 100}%` }} /></span></span></>
}
