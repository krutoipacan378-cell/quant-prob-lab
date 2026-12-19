import { useCallback, useEffect, useRef, useState } from 'react'
import type { SimParams, SimReply } from './types.ts'

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Эксперимент в воркере. Сдвинули параметр — результат очищается. */
export function useSim<T>(sim: string, params: SimParams) {
  const worker = useRef<Worker>(null)
  const [state, set] = useState<{ data: T | null; runs: number; running: boolean; error?: string }>({ data: null, runs: 0, running: false })
  const key = JSON.stringify([sim, params])
  const stop = () => { worker.current?.terminate(); worker.current = null }
  const reset = useCallback(() => { stop(); set({ data: null, runs: 0, running: false }) }, [])
  useEffect(() => { reset(); return stop }, [key, reset])
  const start = (runs: number) => {
    stop()
    const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    worker.current = w
    set({ data: null, runs: 0, running: true })
    w.onmessage = (e: MessageEvent<SimReply>) => {
      const m = e.data
      if ('error' in m) { stop(); return set({ data: null, runs: 0, running: false, error: m.error }) }
      if (m.done || !still()) set({ data: m.data as T, runs: m.runs, running: !m.done })
      if (m.done) stop()
    }
    w.onerror = () => { stop(); set({ data: null, runs: 0, running: false, error: 'не запустилась' }) }
    w.postMessage({ sim, params, runs, seed: Math.floor(Math.random() * 2 ** 31) })
  }
  return { ...state, start, reset }
}
