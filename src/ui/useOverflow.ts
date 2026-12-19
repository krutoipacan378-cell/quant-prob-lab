import { useEffect, useRef } from 'react'

/** Формула шире экрана: край тает и блок получает фокус, чтобы прокручивать с клавиатуры. */
export function useOverflow<T extends HTMLElement>(sel: string, dep?: unknown) {
  const box = useRef<T>(null)
  useEffect(() => {
    const mark = () => box.current?.querySelectorAll<HTMLElement>(sel).forEach((e) => {
      e.dataset.overflow = String(e.scrollWidth - e.clientWidth - e.scrollLeft > 2)
      if (e.scrollWidth > e.clientWidth + 2) { e.tabIndex = 0; e.setAttribute('role', 'group'); e.setAttribute('aria-label', 'Формула, прокручивается вбок') }
      else { e.removeAttribute('tabindex'); e.removeAttribute('role'); e.removeAttribute('aria-label') }
      e.onscroll = mark
    })
    mark(); document.fonts.ready.then(mark)
    addEventListener('resize', mark)
    return () => removeEventListener('resize', mark)
  }, [sel, dep])
  return box
}
