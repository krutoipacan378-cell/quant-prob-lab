// Последние попытки столбиками, новая справа.
const SHOWN = 10
export const signed = (n: number) => (n < 0 ? `−${-n}` : String(n))

export function Attempts({ list }: { list: number[] }) {
  const a = list.slice(-SHOWN), top = Math.max(1, ...a), low = Math.min(0, ...a), px = 130 / (top - low)
  if (a.length < 2) return null
  return (
    <div>
      <div className="attempts" role="img" aria-label={`Последние попытки: ${a.map(signed).join(', ')}`} style={{ ['--up' as string]: `${top * px + 18}px`, height: 130 + (low < 0 ? 36 : 18) }}>
        {a.map((v, i) => <span key={i} data-neg={v < 0 ? '' : undefined}><b>{signed(v)}</b><i style={{ height: Math.max(2, Math.abs(v) * px) }} data-now={i === a.length - 1 ? '' : undefined} /></span>)}
      </div>
      <p className="muted attempts__note">{list.length > SHOWN ? `Последние ${SHOWN} попыток` : `Все попытки: ${list.length}`}, справа самая новая</p>
    </div>
  )
}
