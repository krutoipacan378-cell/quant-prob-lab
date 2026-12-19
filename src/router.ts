import { useSyncExternalStore } from 'react'

const sub = (f: () => void) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }
const read = () => location.hash.replace(/^#\/?/, '')
/** Адрес вида #/m/0/notes → ['m', '0', 'notes']. */
export const useRoute = () => useSyncExternalStore(sub, read).split('/').filter(Boolean)
export const go = (path: string) => { location.hash = `#/${path}` }
