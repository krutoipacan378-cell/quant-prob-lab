import { useMemo, useState } from 'react'
import { approx } from '../engine/expr.ts'
import { Seg, Slider } from '../ui/kit.tsx'
import { num, Plot, type PlotSpec } from '../ui/Plot.tsx'
import { Inline } from '../ui/Rich.tsx'
import { SimFrame } from '../ui/SimFrame.tsx'
import { CELLS, LO, marks, STEP } from './m07.compute.ts'
import { density, normalTail } from './normal.ts'
import { useSim } from './useSim.ts'

export default function Sim() {
  const [mode, setMode] = useState<'lln' | 'clt'>('lln')
  return (
    <>
      <div style={{ marginBottom: 'var(--sp-4)' }}>
        <Seg value={mode} onChange={setMode} label="Симуляция" options={[{ v: 'lln', t: 'Большие числа' }, { v: 'clt', t: 'Сумма' }]} />
      </div>
      {mode === 'lln' ? <Lln /> : <Clt />}
    </>
  )
}

function Lln() {
  const [n, setN] = useState(200), [p, setP] = useState(0.5)
  const sim = useSim<{ rms: number; paths: number[][] }>('m07/lln', { p, n })
  const theory = Math.sqrt((p * (1 - p)) / n)
  const spec = useMemo<PlotSpec>(() => {
    const at = marks(n), sd = (k: number) => Math.sqrt((p * (1 - p)) / k)
    const edge = (sign: number) => at.map((k): [number, number] => [k, Math.min(1, Math.max(0, p + sign * 2 * sd(k)))])
    return {
      x: [1, n], y: [-0.04, 1.04], xTicks: [1, n / 2, n], yTicks: [0, 0.5, 1],
      draw: ({ line, g, color }) => {
        line([[1, p], [n, p]], color('axis'), 1.5)
        line(edge(1), color('theory'), 2.5); line(edge(-1), color('theory'), 2.5)
        g.globalAlpha = 0.65
        for (const path of sim.data?.paths ?? []) line(path.map((y, i) => [at[i], y]), color('exp'), 1.25)
        g.globalAlpha = 1
      },
      tip: (x) => {
        const k = Math.min(n, Math.max(1, Math.round(x)))
        return { x: k, y: Math.min(1, p + 2 * sd(k)), text: `Попыток ${k}: доля ${num(p)} ± ${(2 * sd(k)).toFixed(3)}` }
      },
    }
  }, [n, p, sim.data])
  return (
    <SimFrame sim={sim} theory={theory} exp={sim.data?.rms ?? null} what="Разброс σ доли успехов"
      lead="Повторяем попытку много раз и следим за долей успехов. Как быстро она прижимается к вероятности $p$?"
      axis="Доля успехов" xAxis="Сколько попыток сделано"
      note={`На рисунке первые 12 серий. Коридор в две сигмы сужается как $\\dfrac{1}{\\sqrt{n}}$: чтобы он стал вдвое уже, попыток нужно вчетверо больше.`}
      plot={<>
        <div className="legend sim__legend" role="group" aria-label="Обозначения">
          <span><i className="spot" style={{ background: 'var(--chart-exp)' }} />серии</span>
          <span><i className="spot" style={{ background: 'var(--chart-theory)' }} />коридор ±2σ</span>
          <span><i className="spot" style={{ background: 'var(--chart-axis)' }} />вероятность p</span>
        </div>
        <Plot spec={spec} label={`Доля успехов в ${n} попытках: разброс по теории ${approx(theory)}${sim.data ? `, в опыте ${approx(sim.data.rms)}` : ''}`} />
      </>}>
      <Slider label={<Inline s="Попыток $n$" />} value={n} min={20} max={1000} step={20} onChange={setN} />
      <Slider label={<Inline s="Шанс успеха $p$" />} value={p} min={0.05} max={0.95} step={0.05} onChange={(v) => setP(+v.toFixed(2))} show={num} />
    </SimFrame>
  )
}

const CURVE = Array.from({ length: 161 }, (_, i): [number, number] => [LO + i / 20, density(LO + i / 20)])

function Clt() {
  const [n, setN] = useState(5), [kind, setKind] = useState(0)
  const sim = useSim<{ out: number; height: number[] }>('m07/clt', { kind, n })
  const theory = normalTail(1)
  const top = Math.max(0.5, Math.ceil(Math.max(0, ...(sim.data?.height ?? [])) * 4) / 4)
  const spec = useMemo<PlotSpec>(() => ({
    x: [-4, 4], y: [0, top], xTicks: [-3, -2, -1, 0, 1, 2, 3], yTicks: [0, top / 2, top],
    draw: ({ line, bar, color }) => {
      sim.data?.height.forEach((h, i) => bar(LO + (i + 0.5) * STEP, h, STEP, color('exp')))
      line(CURVE, color('theory'), 2.5)
    },
    tip: (x) => {
      const i = Math.min(CELLS - 1, Math.max(0, Math.floor((x - LO) / STEP))), c = LO + (i + 0.5) * STEP
      return { x: c, y: density(c), text: `Около ${num(c)}σ: колокол ${density(c).toFixed(3)}${sim.data ? `, опыт ${sim.data.height[i].toFixed(3)}` : ''}` }
    },
  }), [top, sim.data])
  return (
    <SimFrame sim={sim} theory={theory} exp={sim.data?.out ?? null} what="Доля сумм дальше 1σ от среднего"
      lead="Складываем $n$ одинаковых случайных величин. С какого $n$ сумма становится похожа на колокол?"
      axis="Плотность" xAxis="Отклонение суммы от среднего, в сигмах"
      note={['Равномерное слагаемое уже при $n = 3$ почти не отличить от колокола.', 'Экспоненциальное слагаемое скошено вправо. Даже при $n = 10$ видно, что пик левее нуля.', 'Две горки: слагаемое около $-1$ или около $1$, середины нет. Поставь $n = 1$, потом 2, 3 и смотри, как провал заполняется.'][kind] + ' «Теория» здесь это значение для колокола, то есть предел при большом $n$. Поэтому при малом $n$ расхождение настоящее.'}
      plot={<>
        <div className="legend sim__legend" role="group" aria-label="Обозначения">
          <span><i className="spot" style={{ background: 'var(--chart-exp)' }} />суммы</span>
          <span><i className="spot" style={{ background: 'var(--chart-theory)' }} />нормальная кривая</span>
        </div>
        <Plot spec={spec} label={`Сумма ${n} слагаемых и нормальная кривая: дальше 1σ по теории ${approx(theory)}${sim.data ? `, в опыте ${approx(sim.data.out)}` : ''}`} />
      </>}>
      <div>
        <p className="muted" style={{ fontSize: 'var(--fs-sm)', marginBottom: 'var(--sp-2)' }}>Одно слагаемое</p>
        <Seg wide label="Одно слагаемое" value={kind} onChange={setKind} options={[{ v: 0, t: 'Равн.' }, { v: 1, t: 'Эксп.' }, { v: 2, t: '2 горки' }]} />
      </div>
      <Slider label={<Inline s="Слагаемых $n$" />} value={n} min={1} max={50} step={1} onChange={setN} />
    </SimFrame>
  )
}
