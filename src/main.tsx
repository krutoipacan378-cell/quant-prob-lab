import '@fontsource-variable/geologica/index.css'
import '@fontsource-variable/golos-text/index.css'
import '@fontsource-variable/source-serif-4/opsz.css'
import 'katex/dist/katex.min.css'
import '../design/tokens.css'
import '../design/components.css'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { startOffline } from './offline.ts'

// Вкладка открыта со старой версией, а её файлов на сервере уже нет: перезагружаемся один раз.
addEventListener('vite:preloadError', () => {
  const KEY = 'qpl-reload'
  try {
    if (!navigator.onLine || Date.now() - Number(sessionStorage.getItem(KEY)) < 60_000) return
    sessionStorage.setItem(KEY, String(Date.now()))
  } catch { return }
  location.reload()
})

createRoot(document.getElementById('root')!).render(<App />)
startOffline()
