import { useMemo, useState } from 'react'
import { approx } from '../engine/expr.ts'
import { Seg, Slider } from '../ui/kit.tsx'
import { num, Plot, type PlotSpec } from '../ui/Plot.tsx'
import { SimFrame } from '../ui/SimFrame.tsx'
import { useSim } from './useSim.ts'

export default function Sim() {
  const [mode, setMode] = useState<'ruin' | 'wait'>('ruin')
  return (
    <>
      <div style={{ marginBottom: 'var(--sp-4)' }}>
        <Seg value={mode} onChange={setMode} label="Симуляция" options={[{ v: 'ruin', t: 'Разорение' }, { v: 'wait', t: 'Узоры' }]} />
      </div>
      {mode === 'ruin' ? <Ruin /> : <Wait />}
    </>
  )
}

function Ruin() {
  const [a0, setA] = useState(5), [n, setN] = useState(10), [p, setP] = useState(0.5)
  const a = Math.min(a0, n - 1)
  const sim = useSim<{ share: number; time: number; paths: number[][] }>('m06/ruin', { a, n, p })
  const r = (1 - p) / p, fair = Math.abs(p - 0.5) < 1e-9
  const win = fair ? a / n : (1 - r ** a) / (1 - r ** n)
  const time = fair ? a * (n - a) : (n * win - a) / (2 * p - 1)
  const spec = useMemo<PlotSpec>(() => {
    const paths = sim.data?.paths ?? []
    const want = Math.max(10, ...paths.map((q) => q.length - 1)), len = [10, 20, 40, 60, 100, 200, 400].find((v) => v >= want) ?? 400
    return {
      x: [0, len], y: [0, n], xTicks: [0, len / 2, len], yTicks: a >= n / 12 && n - a >= n / 12 ? [0, a, n] : [0, n],
      draw: ({ line, dot, g, color }) => {
        g.globalAlpha = 0.75
        paths.forEach((q) => line(q.map((y, x) => [x, y]), color('exp'), 1.5))
        g.globalAlpha = 1
        line([[0, n], [len, n]], color('theory'), 2.5); line([[0, 0], [len, 0]], color('axis'), 2.5)
        paths.forEach((q) => { const y = q[q.length - 1]; if (y === 0 || y === n) dot(q.length - 1, y, color(y ? 'theory' : 'axis'), 4) })
      },
    }
  }, [a, n, sim.data])
  return (
    <SimFrame sim={sim} theory={win} exp={sim.data?.share ?? null} what="Шанс дойти до цели раньше разорения"
      lead="Каждая партия даёт или забирает доллар. Дойдёшь ли ты до цели раньше, чем проиграешь всё?"
      axis="Деньги, по горизонтали номер партии" xAxis=""
      note={`На рисунке первые 12 игр. Партий в игре в среднем $${approx(time)}$${sim.data ? `, в опыте $${approx(sim.data.time)}$` : ''}. Поставь шанс $0.48$ и цель $30$: маленький перевес казино заметно режет шансы.`}
      plot={<>
        <div className="legend sim__legend" role="group" aria-label="Обозначения">
          <span><i className="spot" style={{ background: 'var(--chart-exp)' }} />ход игры</span>
          <span><i className="spot" style={{ background: 'var(--chart-theory)' }} />цель</span>
          <span><i className="spot" style={{ background: 'var(--chart-axis)' }} />разорение</span>
        </div>
        <Plot spec={spec} label={`Старт ${a}, цель ${n}, шанс выиграть партию ${num(p)}. Дойти до цели: по теории ${approx(win)}${sim.data ? `, в опыте ${approx(sim.data.share)}` : ''}`} />
      </>}>
      <Slider label="Денег в начале" value={a} min={1} max={n - 1} step={1} onChange={setA} />
      <Slider label="Цель" value={n} min={2} max={30} step={1} onChange={setN} />
      <Slider label="Шанс выиграть партию" value={p} min={0.4} max={0.6} step={0.01} onChange={(v) => setP(+v.toFixed(2))} show={num} />
    </SimFrame>
  )
}

// О = 1, Р = 0; остальные узоры отличаются только заменой орла на решку
const WORDS = [{ code: 0b111, t: 'ООО' }, { code: 0b101, t: 'ОРО' }, { code: 0b110, t: 'ООР' }, { code: 0b100, t: 'ОРР' }]
const BARS = 20, W = 2, MAX = 2 + BARS * W
function Wait() {
  const [code, setCode] = useState(0b111)
  const word = WORDS.find((w) => w.code === code)!.t
  const sim = useSim<{ mean: number; share: number[] }>('m06/wait', { code, max: MAX })
  // совпадения начала узора с концом: длины k, на которых это одно и то же
  const same = [1, 2, 3].filter((k) => word.slice(0, k) === word.slice(3 - k)), mean = same.reduce((s, k) => s + 2 ** k, 0)
  const spec = useMemo<PlotSpec>(() => {
    // распределение по трём последним броскам
    let p = new Array<number>(8).fill(1 / 8)
    const pmf = [0, 0, 0, p[code]]
    p[code] = 0
    for (let t = 4; t <= MAX; t++) {
      const q = new Array<number>(8).fill(0)
      p.forEach((v, s) => { q[(s << 1) & 7] += v / 2; q[((s << 1) | 1) & 7] += v / 2 })
      pmf.push(q[code]); q[code] = 0; p = q
    }
    const bins = (f: number[]) => Array.from({ length: BARS }, (_, i) => f[3 + i * W] + f[4 + i * W])
    const theory = bins(pmf), exp = sim.data && bins(sim.data.share), at = (i: number) => 3.5 + i * W
    return {
      x: [2, MAX + 1], y: [0, 0.3], xTicks: [3, 13, 23, 33], yTicks: [0, 0.1, 0.2, 0.3],
      draw: ({ line, bar, dot, color, g, X, y0, y1 }) => {
        exp?.forEach((v, i) => bar(at(i), v, W, color('exp')))
        const pts = theory.map((v, i): [number, number] => [at(i), v])
        line(pts, color('theory'), 2.5); pts.forEach(([x, y]) => dot(x, y, color('theory'), 3.5))
        g.setLineDash([5, 5]); g.beginPath(); g.moveTo(X(mean), y0); g.lineTo(X(mean), y1); g.strokeStyle = color('axis'); g.lineWidth = 1.5; g.stroke(); g.setLineDash([])
        g.textAlign = 'left'; g.fillStyle = color('axis'); g.fillText('среднее', X(mean) + 6, y1 + 10)
      },
      tip: (x) => {
        const i = Math.min(BARS - 1, Math.max(0, Math.floor((x - 2.5) / W)))
        return { x: at(i), y: theory[i], text: `Бросков ${3 + i * W}–${4 + i * W}: теория ${theory[i].toFixed(3)}${exp ? `, опыт ${exp[i].toFixed(3)}` : ''}` }
      },
    }
  }, [code, mean, sim.data])
  return (
    <SimFrame sim={sim} theory={mean} exp={sim.data?.mean ?? null} what={`Бросков до узора ${word}`}
      lead="Бросаем монету, пока три последних броска не сложатся в узор. Все узоры равновероятны, но ждать их приходится по-разному."
      axis="Доля серий" xAxis="Бросков понадобилось, в столбике по 2"
      note={`Начало узора ${word} совпадает с концом на длинах: ${same.join(', ')}. Поэтому в среднем $${same.map((k) => `2^${k}`).join(' + ')} = ${mean}$.`}
      plot={<Plot spec={spec} label={`Узор ${word}: в среднем ${mean} бросков по теории${sim.data ? `, ${approx(sim.data.mean)} в опыте` : ''}`} />}>
      <div>
        <p className="muted" style={{ fontSize: 'var(--fs-sm)', marginBottom: 'var(--sp-2)' }}>О — орёл, Р — решка</p>
        <Seg wide label="Узор" value={code} onChange={setCode} options={WORDS.map((w) => ({ v: w.code, t: w.t }))} />
      </div>
    </SimFrame>
  )
}
