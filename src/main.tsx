import '@fontsource-variable/geologica/index.css'
import '@fontsource-variable/golos-text/index.css'
import '@fontsource-variable/source-serif-4/opsz.css'
import 'katex/dist/katex.min.css'
import '../design/tokens.css'
import '../design/components.css'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'

createRoot(document.getElementById('root')!).render(<App />)
