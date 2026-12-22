import { useMemo, useState } from 'react'
import { approx } from '../engine/expr.ts'
import { Seg, Slider } from '../ui/kit.tsx'
import { Plot, type PlotSpec } from '../ui/Plot.tsx'
import { SimFrame } from '../ui/SimFrame.tsx'
import { useSim } from './useSim.ts'

export default function Sim() {
  const [mode, setMode] = useState<'doors' | 'test'>('doors')
  return (
    <>
      <div style={{ marginBottom: 'var(--sp-4)' }}>
        <Seg value={mode} onChange={setMode} label="Симуляция" options={[{ v: 'doors', t: 'Монти Холл' }, { v: 'test', t: 'Тест и Байес' }]} />
      </div>
      {mode === 'doors' ? <Doors /> : <Test />}
    </>
  )
}

function Doors() {
  const [n, setN] = useState(3), [k0, setK] = useState(1)
  const k = Math.min(k0, n - 2)
  const sim = useSim<{ move: number; stay: number; path: [number, number, number][] }>('m02/doors', { n, k })
  const move = (n - 1) / n / (n - 1 - k), stay = 1 / n
  const top = [0.25, 0.5].find((v) => v >= 1.8 * move) ?? 1
  const spec = useMemo<PlotSpec>(() => ({
    x: [0, 5], y: [0, top], xTicks: [0, 1, 2, 3, 4, 5], yTicks: [0, top / 2, top],
    fmtX: (v) => ['1', '10', '100', '1000', '10⁴', '10⁵'][v],
    draw: ({ g, X, Y, x0, x1, y0, y1, line, color }) => {
      g.save(); g.beginPath(); g.rect(x0, y1 - 2, x1 - x0, y0 - y1 + 4); g.clip() // первые игры скачут от 0 до 1
      const path = sim.data?.path ?? []
      line(path.map(([m, , s]) => [Math.log10(m), s]), color('3'), 2)
      line(path.map(([m, w]) => [Math.log10(m), w]), color('exp'), 2.5)
      g.restore()
      g.setLineDash([6, 5])
      line([[0, move], [5, move]], color('theory'), 2.5)
      line([[0, stay], [5, stay]], color('theory'), 1.5)
      g.setLineDash([])
      g.textAlign = 'right'; g.fillStyle = color('axis')
      g.fillText('сменить', X(5), Y(move) - 7)
      g.fillText('остаться', X(5), Y(stay) + 16)
    },
    tip: (x) => {
      const path = sim.data?.path
      if (!path) return null
      const at = path.reduce((a, b) => (Math.abs(Math.log10(b[0]) - x) < Math.abs(Math.log10(a[0]) - x) ? b : a))
      return { x: Math.log10(at[0]), y: Math.min(at[1], top), text: `Игр ${at[0]}: сменить ${at[1].toFixed(3)}, остаться ${at[2].toFixed(3)}` }
    },
  }), [move, stay, top, sim.data])
  return (
    <SimFrame sim={sim} theory={move} exp={sim.data?.move ?? null} what="Выигрыш, если сменить дверь"
      lead="За одной дверью приз. Ты выбрал дверь, ведущий знает ответ и открывает пустые из остальных. Менять выбор?"
      axis="Доля побед, по горизонтали число игр" xAxis=""
      note={`Твоя дверь верна с вероятностью $\\dfrac{1}{${n}}$, и ведущий этого не меняет. Остальное, $\\dfrac{${n - 1}}{${n}}$, ${n - 1 - k === 1 ? 'целиком достаётся единственной другой закрытой двери' : `делят поровну другие закрытые двери, их ${n - 1 - k}`}.`}
      plot={<>
        <Plot spec={spec} label={`Сменить дверь: по теории ${approx(move)}${sim.data ? `, в опыте ${approx(sim.data.move)}` : ''}. Остаться: по теории ${approx(stay)}${sim.data ? `, в опыте ${approx(sim.data.stay)}` : ''}`} />
        <div className="legend sim__legend" role="group" aria-label="Обозначения">
          <span><i className="spot" style={{ background: 'var(--chart-exp)' }} />сменить, опыт</span>
          <span><i className="spot" style={{ background: 'var(--chart-3)' }} />остаться, опыт</span>
          <span>пунктир: теория</span>
        </div>
      </>}>
      <Slider label="Всего дверей" value={n} min={3} max={10} step={1} onChange={setN} />
      {n > 3 && <Slider label="Ведущий открывает" value={k} min={1} max={n - 2} step={1} onChange={setK} />}
    </SimFrame>
  )
}

const COLS = 40, ROWS = 25
function Test() {
  const [p, setP] = useState(10), [s, setS] = useState(90), [f, setF] = useState(10)
  const sim = useSim<{ share: number | null; people: number[] }>('m02/test', { p, s, f })
  const sick = p * s, well = (100 - p) * f, theory = sick / (sick + well)
  const spec = useMemo<PlotSpec>(() => {
    // до запуска показываем, как всё делится в среднем
    const a = Math.round(sick / 10), b = Math.round(well / 10), c = Math.round(p * 10) - a
    const people = [...(sim.data?.people ?? Array.from({ length: 1000 }, (_, i) => (i < a ? 0 : i < a + b ? 1 : i < a + b + c ? 2 : 3)))].sort((x, y) => x - y)
    return {
      x: [-0.5, COLS - 0.5], y: [-0.5, ROWS - 0.5], xTicks: [], yTicks: [-0.5], fmtY: () => '',
      draw: ({ g, X, Y, color }) => {
        const r = Math.min(X(1) - X(0), Y(0) - Y(1)) * 0.36
        people.forEach((kind, i) => {
          const x = X(i % COLS), y = Y(ROWS - 1 - Math.floor(i / COLS))
          g.beginPath(); g.arc(x, y, r, 0, 7)
          g.globalAlpha = kind === 3 ? 0.6 : 1
          g.fillStyle = g.strokeStyle = color(kind === 0 || kind === 2 ? '4' : kind === 1 ? '3' : 'axis')
          if (kind === 2) { g.lineWidth = 1.5; g.stroke() } else g.fill()
        })
        g.globalAlpha = 1
      },
    }
  }, [p, sick, well, sim.data])
  return (
    <SimFrame sim={sim} theory={theory} exp={sim.data?.share ?? null} what="Доля больных среди тех, у кого плюс"
      lead="Тест положительный. Насколько вероятно, что человек болен?"
      axis={sim.data ? `Первые ${sim.data.people.length} человек из опыта` : 'Как 1000 человек делятся в среднем'} xAxis=""
      note={`Плюс получат в среднем $${approx(sick / 10)}$ больных и $${approx(well / 10)}$ здоровых из 1000. Если болезнь редкая, здоровых с ошибочным плюсом больше, чем больных.`}
      plot={<>
        <Plot spec={spec} label={`Из 1000 человек плюс получат ${approx(sick / 10)} больных и ${approx(well / 10)} здоровых`} />
        <div className="legend sim__legend" role="group" aria-label="Обозначения">
          <span><i className="spot" style={{ background: 'var(--chart-4)' }} />болен, плюс</span>
          <span><i className="spot" style={{ background: 'var(--chart-3)' }} />здоров, плюс</span>
          <span><i className="spot" style={{ boxShadow: 'inset 0 0 0 2px var(--chart-4)' }} />болен, минус</span>
          <span><i className="spot" style={{ background: 'var(--chart-axis)', opacity: 0.6 }} />здоров, минус</span>
        </div>
      </>}>
      <Slider label="Больных среди всех, %" value={p} min={1} max={50} step={1} onChange={setP} />
      <Slider label="Плюс у больных, %" value={s} min={50} max={100} step={1} onChange={setS} />
      <Slider label="Плюс у здоровых, %" value={f} min={1} max={50} step={1} onChange={setF} />
    </SimFrame>
  )
}
