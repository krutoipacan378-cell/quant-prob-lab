// Картинка модуля: настоящая симуляция, в которой прогонов тем больше, чем больше решено задач.
import { useEffect, useRef } from 'react'
import { problemsOf } from '../content/modules.ts'
import type { Progress } from '../engine/progress.ts'
import { exposure, FIELDS_SQUARE, layer, paint, run, runsOf, share, UNIT, type View } from './fields.ts'

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const ease = (t: number) => 1 - (1 - t) ** 3
const LIMIT = 1.7e6 // больше точек экрана не считаем: разницы не видно, а телефон греется

type Props = {
  n: number
  solved: number
  total: number
  /** Где центр картинки, в долях ширины и высоты, и какую долю высоты она занимает. */
  cx?: number; cy?: number; zoom?: number
  /** Сколько прогонов показать, если они считаются не по задачам, и сколько из них было раньше. */
  runs?: number; was?: number
  /** Набрать прогоны на глазах при появлении. */
  intro?: boolean
  /** Последняя задача только что решена: её прогоны прилетают тёплыми и остывают. */
  fresh?: boolean
  /** Вся картинка тёплая: босс. */
  warm?: boolean
}

export function Field({ n, solved, total, cx = 0.5, cy = 0.5, zoom = 0.94, runs, was, intro, fresh, warm }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const played = useRef(false)

  useEffect(() => {
    const c = ref.current!, g = c.getContext('2d')!
    let frame = 0, size = ''
    const all = runs ?? runsOf(n, share(solved, total)), before = fresh ? was ?? runsOf(n, share(solved - 1, total)) : 0

    const draw = (animate: boolean) => {
      cancelAnimationFrame(frame)
      const cw = c.clientWidth, ch = c.clientHeight
      if (!cw || !ch) return
      const r = Math.min(devicePixelRatio || 1, 2, Math.sqrt(LIMIT / (cw * ch))), w = Math.round(cw * r), h = Math.round(ch * r)
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h }
      // узкое место: квадратной картинке нужна и ширина
      const v: View = { w, h, cx, cy, unit: (FIELDS_SQUARE[n] ? Math.min(h, w) : h) * 0.5 * zoom }
      const full = layer(w, h)
      run(full, n, v, 0, all)
      const top = exposure(full)
      if (!animate || calm()) return paint(g, full, top, warm)
      const now = layer(w, h), start = performance.now(), T = fresh ? 900 : 1500
      if (fresh) run(now, n, v, 0, before)
      let at = before
      const step = (t: number) => {
        const k = Math.min(1, (t - start) / T), to = Math.round(before + (all - before) * (fresh ? k : ease(k) ** 1.5))
        run(now, n, v, at, to, fresh); at = to
        const heat = fresh ? Math.min(1, Math.max(0, 1 - (t - start - T - 250) / 1100)) : 1
        if (k < 1 || (fresh && heat > 0)) { paint(g, now, top, warm, heat); frame = requestAnimationFrame(step) } else paint(g, full, top, warm)
      }
      frame = requestAnimationFrame(step)
    }
    const ro = new ResizeObserver(() => {
      const s = `${c.clientWidth}x${c.clientHeight}`
      if (s === size) return
      const first = size === ''
      size = s
      draw(first && Boolean(fresh || (intro && !played.current)))
      played.current = true
    })
    ro.observe(c)
    return () => { ro.disconnect(); cancelAnimationFrame(frame) }
  }, [n, solved, total, runs, was, cx, cy, zoom, intro, fresh, warm])

  return <canvas ref={ref} className="field" aria-hidden="true" />
}

const count = (p: Progress, id: string) => problemsOf(id).filter((q) => p.solved[q.id]).length

export function ModuleField({ p, n, id, ...rest }: { p: Progress; n: number; id: string } & Partial<Props>) {
  return <Field n={n} solved={count(p, id)} total={problemsOf(id).length} {...rest} />
}

/** «Решено 5 из 9, блужданий на картинке: 380» */
export function FieldNote({ p, n, id }: { p: Progress; n: number; id: string }) {
  const s = count(p, id), all = problemsOf(id).length
  return <p className="field-note num">Решено {s} из {all}. {UNIT[n]} на картинке: {runsOf(n, share(s, all)).toLocaleString('ru-RU')}</p>
}

export const Brand = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
    {Array.from({ length: 7 }, (_, i) => {
      const s = 15 * 0.77 ** i, a = i * 0.32
      return <path key={i} d={`M${[0, 1, 2, 3].map((k) => `${(16 + s * Math.cos(a + (k * Math.PI) / 2)).toFixed(2)} ${(16 + s * Math.sin(a + (k * Math.PI) / 2)).toFixed(2)}`).join('L')}Z`} />
    })}
  </svg>
)
