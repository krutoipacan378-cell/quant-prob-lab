// Рамка симуляции: показания «теория / эксперимент», график, параметры, кнопки.
import { useState, type ReactNode } from 'react'
import { Seg } from './kit.tsx'
import { Inline } from './Rich.tsx'

const fmt = (x: number) => x.toFixed(Math.abs(x) >= 100 ? 1 : Math.abs(x) >= 10 ? 2 : 4)
// крошечный шанс не «ноль», почти верный не «единица»
const value = (x: number) => (x > 0 && x < 5e-5 ? '< 0.0001' : x > 0.99995 && x < 1 ? '> 0.9999' : fmt(x))
const RUNS = [100, 1000, 10000, 100000]
const big = (n: number) => n.toLocaleString('ru-RU')

export function SimFrame({ lead, what, theory, exp, sim, children, plot, axis, xAxis, note }: {
  lead: string; what: string; theory: number; exp: number | null
  sim: { runs: number; running: boolean; error?: string; start: (n: number) => void; reset: () => void }
  children: ReactNode; plot: ReactNode; axis: string; xAxis: string; note: string
}) {
  const [n, setN] = useState(10000)
  return (
    <div className="sim">
      <p className="sim__lead"><Inline s={lead} /></p>
      <section className="sim__stage" aria-label="Результат">
        <p className="sim__what">{what}</p>
        <dl className="compare">
          <div><dt><i className="compare__key" />Теория</dt><dd>{value(theory)}</dd></div>
          <div><dt><i className="compare__key compare__key--exp" />Эксперимент</dt><dd>{exp === null ? '—' : value(exp)}</dd></div>
          <div><dt>Расхождение</dt><dd>{exp === null ? '—' : fmt(Math.abs(exp - theory))}</dd></div>
          <div><dt>Прогонов</dt><dd>{big(sim.runs)}</dd></div>
        </dl>
        <p className="sim__axis">{axis}</p>
        {plot}
        <p className="sim__axis" style={{ textAlign: 'right' }}>{xAxis}</p>
      </section>
      <section className="sim__panel" aria-label="Параметры">
        {children}
        <div>
          <p className="muted" style={{ fontSize: 'var(--fs-sm)', marginBottom: 'var(--sp-2)' }}>Прогонов за запуск</p>
          <Seg wide label="Прогонов за запуск" value={n} onChange={setN} options={RUNS.map((v) => ({ v, t: v === 100000 ? <span aria-label="100 000">10<sup>5</sup></span> : big(v) }))} />
        </div>
        <div className="sim__buttons">
          <button className="btn btn--primary" type="button" onClick={() => sim.start(n)}>{sim.running ? 'Сначала' : 'Запустить'}</button>
          <button className="btn" type="button" onClick={sim.reset} disabled={!sim.runs}>Сбросить</button>
        </div>
        {sim.error && <p role="alert">Симуляция остановилась: {sim.error}</p>}
        <p className="muted sim__note"><Inline s={note} /></p>
      </section>
    </div>
  )
}
