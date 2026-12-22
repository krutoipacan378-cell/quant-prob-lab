import { useMemo, useState } from 'react'
import { approx } from '../engine/expr.ts'
import { Seg, Slider } from '../ui/kit.tsx'
import { num, Plot, type PlotSpec } from '../ui/Plot.tsx'
import { Inline } from '../ui/Rich.tsx'
import { SimFrame } from '../ui/SimFrame.tsx'
import { GRID } from './m05.compute.ts'
import { useSim } from './useSim.ts'

export default function Sim() {
  const [mode, setMode] = useState<'pairs' | 'tails'>('pairs')
  return (
    <>
      <div style={{ marginBottom: 'var(--sp-4)' }}>
        <Seg value={mode} onChange={setMode} label="Симуляция" options={[{ v: 'pairs', t: 'Корреляция' }, { v: 'tails', t: 'Чебышёв' }]} />
      </div>
      {mode === 'pairs' ? <Pairs /> : <Tails />}
    </>
  )
}

function Pairs() {
  const [rho, setRho] = useState(0.7)
  const sim = useSim<{ r: number | null; pts: [number, number][] }>('m05/pairs', { rho })
  const spec = useMemo<PlotSpec>(() => ({
    square: true, x: [-3.5, 3.5], y: [-3.5, 3.5], xTicks: [-3, -2, -1, 0, 1, 2, 3], yTicks: [-3, 0, 3],
    draw: ({ g, X, Y, x0, x1, y0, y1, line, color }) => {
      g.save(); g.beginPath(); g.rect(x0, y1, x1 - x0, y0 - y1); g.clip()
      g.fillStyle = color('exp'); g.globalAlpha = 0.55
      for (const [x, y] of sim.data?.pts ?? []) { g.beginPath(); g.arc(X(x), Y(y), 2, 0, 7); g.fill() }
      g.globalAlpha = 1
      line([[-3.5, -3.5 * rho], [3.5, 3.5 * rho]], color('theory'), 2.5)
      g.restore()
    },
    tip: (x) => { const c = Math.min(3.5, Math.max(-3.5, x)); return { x: c, y: rho * c, text: `X = ${c.toFixed(1)}: в среднем Y = ${(rho * c).toFixed(2)}` } },
  }), [rho, sim.data])
  return (
    <SimFrame sim={sim} theory={rho} exp={sim.data?.r ?? null} what="Корреляция"
      lead="Задаём корреляцию $\rho$ и смотрим, как выглядит облако точек. Двигай ползунок и запоминай картинки."
      axis="Y, в сигмах" xAxis="X, в сигмах"
      note={`Прямая показывает средний $Y$ при данном $X$. Доля разброса $Y$, которую объясняет $X$, равна $\\rho^2 = ${approx(rho * rho)}$. На рисунке первые 1500 точек.`}
      plot={<Plot spec={spec} label={`Облако точек с корреляцией ${num(rho)}${sim.data?.r != null ? `, в опыте ${approx(sim.data.r)}` : ''}`} />}>
      <Slider label={<Inline s="Корреляция $\rho$" />} value={rho} min={-1} max={1} step={0.05} onChange={(v) => setRho(+v.toFixed(2))} show={num} />
    </SimFrame>
  )
}

/** Вероятность нормальной уйти дальше k сигм: интеграл Симпсона, точности хватает для графика. */
function normalTail(k: number) {
  const f = (x: number) => Math.exp((-x * x) / 2) * Math.sqrt(2 / Math.PI), n = 200, h = (9 - k) / n
  let s = f(k) + f(9)
  for (let i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * f(k + i * h)
  return (s * h) / 3
}
const TAIL = [normalTail, (k: number) => Math.exp(-1 - k) + (k < 1 ? 1 - Math.exp(k - 1) : 0), (k: number) => (k <= 1 ? 1 : 0)]

function Tails() {
  const [k, setK] = useState(1), [kind, setKind] = useState(0)
  const sim = useSim<{ own: number; share: number[] }>('m05/tails', { k, kind })
  const theory = TAIL[kind](k), bound = Math.min(1, 1 / k ** 2)
  const spec = useMemo<PlotSpec>(() => ({
    x: [0.5, 4], y: [0, 1.05], xTicks: [1, 2, 3, 4], yTicks: [0, 0.5, 1],
    draw: ({ line, dot, g, X, y0, y1, color }) => {
      g.setLineDash([5, 5]); g.beginPath(); g.moveTo(X(k), y0); g.lineTo(X(k), y1); g.strokeStyle = color('axis'); g.lineWidth = 1.5; g.stroke(); g.setLineDash([])
      line(GRID.map((v) => [v, Math.min(1, 1 / v ** 2)]), color('4'), 2.5)
      // у монеты хвост обрывается на одной сигме, рисуем ступеньку честно
      line(kind === 2 ? [[0.5, 1], [1, 1], [1, 0], [4, 0]] : GRID.map((v) => [v, TAIL[kind](v)]), color('theory'), 2.5)
      if (sim.data) GRID.forEach((v, i) => i % 2 === 0 && dot(v, sim.data!.share[i], color('exp'), 3.5))
    },
    tip: (x) => {
      const v = GRID[Math.min(GRID.length - 1, Math.max(0, Math.round((x - 0.5) * 10)))]
      return { x: v, y: TAIL[kind](v), text: `Дальше ${num(v)}σ: на деле ${TAIL[kind](v).toFixed(3)}, граница ${Math.min(1, 1 / v ** 2).toFixed(3)}` }
    },
  }), [k, kind, sim.data])
  return (
    <SimFrame sim={sim} theory={theory} exp={sim.data?.own ?? null} what={`Вероятность уйти на ${num(k)}σ и дальше`}
      lead="Чебышёв обещает: дальше $k$ сигм не больше $\dfrac{1}{k^2}$ случаев. Насколько он осторожен?"
      axis="Доля случаев, по горизонтали расстояние от среднего в сигмах" xAxis=""
      note={`Граница Чебышёва здесь $${approx(bound)}$. Монета со значениями $\\pm 1$ при $k = 1$ достигает её точно, поэтому улучшить неравенство для всех распределений сразу нельзя.`}
      plot={<>
        <div className="legend sim__legend" role="group" aria-label="Обозначения">
          <span><i className="spot" style={{ background: 'var(--chart-4)' }} />граница Чебышёва</span>
          <span><i className="spot" style={{ background: 'var(--chart-theory)' }} />точная вероятность</span>
          <span><i className="spot" style={{ background: 'var(--chart-exp)' }} />опыт</span>
        </div>
        <Plot spec={spec} label={`Дальше ${num(k)} сигм: по теории ${approx(theory)}, граница Чебышёва ${approx(bound)}${sim.data ? `, в опыте ${approx(sim.data.own)}` : ''}`} />
      </>}>
      <div>
        <p className="muted" style={{ fontSize: 'var(--fs-sm)', marginBottom: 'var(--sp-2)' }}>Распределение</p>
        <Seg wide label="Распределение" value={kind} onChange={setKind} options={[{ v: 0, t: 'Норм.' }, { v: 1, t: 'Эксп.' }, { v: 2, t: 'Монета' }]} />
      </div>
      <Slider label={<Inline s="Сколько сигм $k$" />} value={k} min={0.5} max={4} step={0.1} onChange={(v) => setK(+v.toFixed(1))} show={num} />
    </SimFrame>
  )
}
