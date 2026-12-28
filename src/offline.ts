// Работа без интернета: регистрирует public/sw.js и следит за новой версией сайта.
import { useSyncExternalStore } from 'react'

let waiting: ServiceWorker | null = null
const subs = new Set<() => void>()
let reloading = false

/** Включить новую версию: она заменяет старую целиком, страница перезагружается. */
export function applyUpdate() {
  if (!waiting || reloading) return
  reloading = true
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true })
  waiting.postMessage('activate')
}
export const useUpdate = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => waiting !== null)

export async function startOffline() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  const found = (w: ServiceWorker | null) => { if (w && navigator.serviceWorker.controller) { waiting = w; subs.forEach((f) => f()) } }
  try {
    const reg = await navigator.serviceWorker.register('./sw.js')
    // версия скачалась в прошлый раз: включаем сразу, пока ничего не начато
    if (reg.waiting) { found(reg.waiting); return applyUpdate() }
    reg.addEventListener('updatefound', () => {
      const w = reg.installing
      w?.addEventListener('statechange', () => { if (w.state === 'installed') found(w) })
    })
    addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}) })
  } catch { /* без service worker сайт работает как обычно */ }
}
