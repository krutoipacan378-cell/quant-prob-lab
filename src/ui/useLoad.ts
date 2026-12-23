import { useEffect, useState } from 'react'

/** Загрузка с повтором. load нужно держать в useCallback: новая функция запускает загрузку заново. */
export function useLoad<T>(load: () => Promise<T>) {
  const [c, set] = useState<{ load?: () => Promise<T>; data?: T; error?: boolean }>({})
  const [again, retry] = useState(0)
  useEffect(() => {
    let live = true
    load().then((data) => live && set({ load, data }), () => live && set({ load, error: true }))
    return () => { live = false }
  }, [load, again])
  const cur = c.load === load ? c : {}
  return { data: cur.data, error: cur.error, retry: () => { set({}); retry((n) => n + 1) } }
}
