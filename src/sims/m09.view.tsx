import { useMemo, useState } from 'react'
import { approx } from '../engine/expr.ts'
import { Seg, Slider } from '../ui/kit.tsx'
import { num, Plot, type PlotSpec } from '../ui/Plot.tsx'
import { Inline } from '../ui/Rich.tsx'
import { SimFrame } from '../ui/SimFrame.tsx'
import { BINS, GRID, WIN_HH, WIN_TT } from './m09.compute.ts'
import { useSim } from './useSim.ts'

export default function Sim() {
  const [mode, setMode] = useState<'pennies' | 'auction'>('pennies')
  return (
    <>
      <div style={{ marginBottom: 'var(--sp-4)' }}>
        <Seg value={mode} onChange={setMode} label="Симуляция" options={[{ v: 'pennies', t: 'Орлянка' }, { v: 'auction', t: 'Аукцион' }]} />
      </div>
      {mode === 'pennies' ? <Pennies /> : <Auction />}
    </>
  )
}

const cell = (p: number) => Math.round(p * (GRID - 1))

function Pennies() {
  const [p, setP] = useState(0.5), [c, setC] = useState(2)
  const sim = useSim<{ mean: number[] }>('m09/pennies', { c })
  const vsHeads = (x: number) => WIN_HH * x - c * (1 - x), vsTails = (x: number) => WIN_TT * (1 - x) - c * x
  const worst = (x: number) => Math.min(vsHeads(x), vsTails(x))
  const best = (WIN_TT + c) / (WIN_HH + WIN_TT + 2 * c), value = worst(best), theory = worst(p)
  const spec = useMemo<PlotSpec>(() => ({
    x: [0, 1], y: [-3.2, 3.2], xTicks: [0, 0.25, 0.5, 0.75, 1], yTicks: [-3, -2, -1, 0, 1, 2, 3],
    draw: ({ line, dot, color }) => {
      line([[0, vsHeads(0)], [1, vsHeads(1)]], color('3'), 1.5)
      line([[0, vsTails(0)], [1, vsTails(1)]], color('4'), 1.5)
      line([[0, worst(0)], [best, value], [1, worst(1)]], color('theory'), 3.5)
      line([[p, -3.2], [p, 3.2]], color('axis'), 1)
      sim.data?.mean.forEach((m, i) => dot(i / (GRID - 1), m, color('exp'), i === cell(p) ? 6 : 3.5))
    },
    tip: (x) => {
      const q = Math.min(1, Math.max(0, x))
      return { x: q, y: worst(q), text: `Орёл в ${Math.round(q * 100)}% партий: в среднем ${worst(q).toFixed(2)}` }
    },
  }), [p, c, sim.data])
  return (
    <SimFrame sim={sim} theory={theory} exp={sim.data?.mean[cell(p)] ?? null} what="Твой средний выигрыш за партию"
      lead={`Два орла приносят тебе ${WIN_HH}, две решки ${WIN_TT}, а за разные стороны платишь ты. Соперник считает твои орлы и подстраивается. Как часто класть орла?`}
      axis="Средний выигрыш" xAxis="Как часто кладёшь орла"
      note={`Лучше всего класть орла с вероятностью $${approx(best)}$, тогда соперник ничего не выгадает: выйдет $${approx(value)}$ за партию. ${value < -1e-9 ? 'Это меньше нуля, играть не стоит.' : value > 1e-9 ? 'Это больше нуля, играть стоит.' : 'Игра честная.'}`}
      plot={<>
        <div className="legend sim__legend" role="group" aria-label="Обозначения">
          <span><i className="spot" style={{ background: 'var(--chart-3)' }} />он кладёт орла</span>
          <span><i className="spot" style={{ background: 'var(--chart-4)' }} />он кладёт решку</span>
          <span><i className="spot" style={{ background: 'var(--chart-theory)' }} />худшее для тебя</span>
          <span><i className="spot" style={{ background: 'var(--chart-exp)' }} />опыт</span>
        </div>
        <Plot spec={spec} label={`Средний выигрыш при разных частотах орла. При ${num(p)}: по теории ${approx(theory)}${sim.data ? `, в опыте ${approx(sim.data.mean[cell(p)])}` : ''}. Вершина при ${approx(best)}`} />
      </>}>
      <Slider label={<Inline s="Частота орла $p$" />} value={p} min={0} max={1} step={0.05} onChange={(v) => setP(+v.toFixed(2))} show={num} />
      <Slider label="Плата за разные стороны" value={c} min={1} max={3} step={0.25} onChange={(v) => setC(+v.toFixed(2))} show={num} />
    </SimFrame>
  )
}

function Auction() {
  const [kind, setKind] = useState(0), [n, setN] = useState(3)
  const sim = useSim<{ mean: number; share: number[] }>('m09/auction', { n, kind })
  const theory = (n - 1) / (n + 1), cut = (n - 1) / n
  // вероятность, что доход меньше x
  const cdf = (x: number) => (kind ? n * x ** (n - 1) - (n - 1) * x ** n : Math.min(1, x / cut) ** n)
  const spec = useMemo<PlotSpec>(() => {
    const mass = Array.from({ length: BINS }, (_, i) => cdf((i + 1) / BINS) - cdf(i / BINS))
    const top = Math.max(...mass, ...(sim.data?.share ?? [])) * 1.12
    const tick = [0.02, 0.05, 0.1, 0.2, 0.5].find((t) => top / t < 5) ?? 1
    return {
      x: [0, 1], y: [0, top], xTicks: [0, 0.25, 0.5, 0.75, 1],
      yTicks: Array.from({ length: Math.floor(top / tick) + 1 }, (_, i) => i * tick), fmtY: (v) => `${Math.round(v * 100)}%`,
      draw: ({ line, bar, color }) => {
        sim.data?.share.forEach((s, i) => bar((i + 0.5) / BINS, s, 1 / BINS, color('exp')))
        line(mass.flatMap((m, i): [number, number][] => [[i / BINS, m], [(i + 1) / BINS, m]]), color('theory'), 2.5)
        line([[theory, 0], [theory, top]], color('axis'), 1.5)
      },
      tip: (x) => {
        const i = Math.min(BINS - 1, Math.max(0, Math.floor(x * BINS)))
        return { x: (i + 0.5) / BINS, y: mass[i], text: `Доход от ${(i / BINS).toFixed(2)} до ${((i + 1) / BINS).toFixed(2)}: ${(mass[i] * 100).toFixed(1)}%` }
      },
    }
  }, [n, kind, sim.data])
  return (
    <SimFrame sim={sim} theory={theory} exp={sim.data?.mean ?? null} what="Средний доход продавца"
      lead="Ценности покупателей случайны от 0 до 1. По первой цене каждый занижает ставку до $\dfrac{n - 1}{n}$ своей ценности, по второй называет её честно. Где продавец получит больше?"
      axis="Как часто бывает такой доход" xAxis="Доход продавца"
      note={kind ? 'Доход скачет сильнее, чем по первой цене, но в среднем он тот же. Переключи правило и сравни.' : `Больше ${num(+cut.toFixed(2))} не заплатит никто: ставки занижены. Среднее то же, что и по второй цене, а разброс меньше.`}
      plot={<>
        <div className="legend sim__legend" role="group" aria-label="Обозначения">
          <span><i className="spot" style={{ background: 'var(--chart-theory)' }} />теория</span>
          <span><i className="spot" style={{ background: 'var(--chart-exp)' }} />опыт</span>
          <span><i className="spot" style={{ background: 'var(--chart-axis)' }} />среднее</span>
        </div>
        <Plot spec={spec} label={`Доход продавца, покупателей ${n}: среднее по теории ${approx(theory)}${sim.data ? `, в опыте ${approx(sim.data.mean)}` : ''}`} />
      </>}>
      <Seg wide label="Правило аукциона" value={kind} onChange={setKind} options={[{ v: 0, t: 'Первая цена' }, { v: 1, t: 'Вторая цена' }]} />
      <Slider label={<Inline s="Покупателей $n$" />} value={n} min={2} max={12} step={1} onChange={setN} />
    </SimFrame>
  )
}
