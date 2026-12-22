import { useMemo, useState } from 'react'
import { approx } from '../engine/expr.ts'
import { Seg, Slider } from '../ui/kit.tsx'
import { num, Plot, type PlotSpec } from '../ui/Plot.tsx'
import { Inline } from '../ui/Rich.tsx'
import { SimFrame } from '../ui/SimFrame.tsx'
import { SLOPE, xs } from './m08.compute.ts'
import { normalTail } from './normal.ts'
import { useSim } from './useSim.ts'

export default function Sim() {
  const [mode, setMode] = useState<'ci' | 'reg'>('ci')
  return (
    <>
      <div style={{ marginBottom: 'var(--sp-4)' }}>
        <Seg value={mode} onChange={setMode} label="Симуляция" options={[{ v: 'ci', t: 'Интервалы' }, { v: 'reg', t: 'Регрессия' }]} />
      </div>
      {mode === 'ci' ? <Ci /> : <Reg />}
    </>
  )
}

function Ci() {
  const [n, setN] = useState(25), [k, setK] = useState(2)
  const sim = useSim<{ cover: number; first: number[] }>('m08/ci', { n, k })
  const theory = 1 - normalTail(k), half = k / Math.sqrt(n)
  const missed = sim.data?.first.filter((m) => Math.abs(m) > half).length ?? 0
  const spec = useMemo<PlotSpec>(() => {
    return {
      // ось не зависит от n, чтобы было видно, как интервалы сужаются
      x: [0, 51], y: [-2, 2], xTicks: [1, 10, 20, 30, 40, 50], yTicks: [-2, -1, 0, 1, 2],
      draw: ({ line, g, X, Y, x0, x1, y0, y1, color }) => {
        g.save(); g.beginPath(); g.rect(x0, y1, x1 - x0, y0 - y1); g.clip()
        line([[0, 0], [51, 0]], color('theory'), 2.5)
        sim.data?.first.forEach((m, i) => {
          const miss = Math.abs(m) > half
          line([[i + 1, m - half], [i + 1, m + half]], color(miss ? '4' : 'exp'), miss ? 3.5 : 2)
          g.beginPath(); g.arc(X(i + 1), Y(m), miss ? 4 : 2.5, 0, 7); g.fillStyle = color(miss ? '4' : 'exp'); g.fill()
        })
        g.restore()
      },
      tip: (x) => {
        const i = Math.min(50, Math.max(1, Math.round(x))), m = sim.data?.first[i - 1]
        return m === undefined ? null : { x: i, y: m, text: `№ ${i}: от ${(m - half).toFixed(2)} до ${(m + half).toFixed(2)}, ${Math.abs(m) > half ? 'промах' : 'накрыл'}` }
      },
    }
  }, [half, sim.data])
  return (
    <SimFrame sim={sim} theory={theory} exp={sim.data?.cover ?? null} what="Доля интервалов, накрывших правду"
      lead="Настоящее среднее равно 0. У одного измерения $\sigma = 1$, у среднего $\sigma = \dfrac{1}{\sqrt{n}}$. Как часто интервал накрывает правду?"
      axis="Интервал для среднего" xAxis="Номер выборки"
      note={`${sim.data ? `Промахов среди первых ${sim.data.first.length} интервалов: ${missed}. ` : ''}Больше измерений делает интервалы уже, но доля промахов та же: её задаёт только полуширина в сигмах среднего.`}
      plot={<>
        <div className="legend sim__legend" role="group" aria-label="Обозначения">
          <span><i className="spot" style={{ background: 'var(--chart-theory)' }} />правда</span>
          <span><i className="spot" style={{ background: 'var(--chart-exp)' }} />накрыл</span>
          <span><i className="spot" style={{ background: 'var(--chart-4)' }} />промах</span>
        </div>
        <Plot spec={spec} label={`Первые 50 интервалов, промахов ${missed}. Накрывают правду: по теории ${approx(theory)}${sim.data ? `, в опыте ${approx(sim.data.cover)}` : ''}`} />
      </>}>
      <Slider label={<Inline s="Измерений $n$" />} value={n} min={4} max={100} step={1} onChange={setN} />
      <Slider label="Полуширина, в σ среднего" value={k} min={0.5} max={3} step={0.1} onChange={(v) => setK(+v.toFixed(1))} show={num} />
    </SimFrame>
  )
}

function Reg() {
  const [n, setN] = useState(20), [s, setS] = useState(1)
  const sim = useSim<{ sd: number; mean: number; lines: [number, number][]; pts: [number, number][] }>('m08/reg', { n, s })
  const theory = s / Math.sqrt(xs(n).reduce((a, v) => a + v * v, 0))
  const spec = useMemo<PlotSpec>(() => {
    const top = Math.ceil(1 + 2.6 * s)
    return {
      x: [-1.05, 1.05], y: [-top, top], xTicks: [-1, -0.5, 0, 0.5, 1], yTicks: [-top, 0, top],
      draw: ({ line, g, X, Y, x0, x1, y0, y1, color }) => {
        g.save(); g.beginPath(); g.rect(x0, y1, x1 - x0, y0 - y1); g.clip()
        g.globalAlpha = 0.35
        for (const [a, b] of sim.data?.lines ?? []) line([[-1.05, a - 1.05 * b], [1.05, a + 1.05 * b]], color('exp'), 1.25)
        g.globalAlpha = 1
        line([[-1.05, -1.05 * SLOPE], [1.05, 1.05 * SLOPE]], color('theory'), 3)
        g.fillStyle = color('4')
        for (const [x, y] of sim.data?.pts ?? []) { g.beginPath(); g.arc(X(x), Y(y), 3.5, 0, 7); g.fill() }
        g.restore()
      },
      tip: (x) => { const c = Math.min(1, Math.max(-1, x)); return { x: c, y: SLOPE * c, text: `x = ${c.toFixed(2)}: на настоящей прямой y = ${(SLOPE * c).toFixed(2)}` } },
    }
  }, [s, sim.data])
  return (
    <SimFrame sim={sim} theory={theory} exp={sim.data?.sd ?? null} what="Разброс σ найденного наклона"
      lead="Настоящая прямая $y = x$, к точкам добавлен шум. Насколько разные прямые найдёт регрессия?"
      axis="Значение y" xAxis="Значение x"
      note={`Настоящий наклон 1${sim.data ? `, в среднем нашли $${approx(sim.data.mean)}$` : ''}. Два разброса наклона это ${approx(2 * theory)}: ${theory > 0.5 ? 'больше самого наклона, по одной выборке связь легко не заметить.' : theory > 0.33 ? 'чуть меньше самого наклона, по одной выборке связь видна не всегда.' : 'намного меньше самого наклона, связь обычно видна по одной выборке.'} На рисунке первые 40 прямых и точки первой выборки.`}
      plot={<>
        <div className="legend sim__legend" role="group" aria-label="Обозначения">
          <span><i className="spot" style={{ background: 'var(--chart-theory)' }} />настоящая прямая</span>
          <span><i className="spot" style={{ background: 'var(--chart-exp)' }} />найденные</span>
          <span><i className="spot" style={{ background: 'var(--chart-4)' }} />точки</span>
        </div>
        <Plot spec={spec} label={`Прямые регрессии по ${n} точкам: разброс наклона по теории ${approx(theory)}${sim.data ? `, в опыте ${approx(sim.data.sd)}` : ''}`} />
      </>}>
      <Slider label={<Inline s="Точек $n$" />} value={n} min={5} max={100} step={1} onChange={setN} />
      <Slider label={<Inline s="Шум $\sigma$" />} value={s} min={0.2} max={3} step={0.1} onChange={(v) => setS(+v.toFixed(1))} show={num} />
    </SimFrame>
  )
}
