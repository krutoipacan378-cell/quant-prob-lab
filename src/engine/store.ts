// Хранилище прогресса: localStorage + подписка React. Вкладки синхронизируются.
import { useSyncExternalStore } from 'react'
import { emptyProgress, parseProgress, type Progress } from './progress.ts'

const KEY = 'quant-prob-lab'
export const storageStatus = { ok: true }

function read(): Progress {
  let raw: string | null = null
  try { raw = localStorage.getItem(KEY) } catch { storageStatus.ok = false }
  if (!raw) return emptyProgress()
  try {
    const p = parseProgress(JSON.parse(raw))
    if (p) return p
  } catch { /* ниже сохраняем копию */ }
  // данные не читаются: не затираем их молча
  try { localStorage.setItem(`${KEY}-broken`, raw) } catch { /* места нет */ }
  return emptyProgress()
}

let state = read()
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())

export const getProgress = () => state
export function update(f: (p: Progress) => Progress) {
  const next = f(state)
  if (next === state) return
  state = next
  try { localStorage.setItem(KEY, JSON.stringify(state)); storageStatus.ok = true }
  catch { storageStatus.ok = false }
  emit()
}
addEventListener('storage', (e) => { if (e.key === KEY) { state = read(); emit() } })

export const useProgress = () =>
  useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, getProgress)
