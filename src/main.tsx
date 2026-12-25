import '@fontsource-variable/archivo'
import '@fontsource-variable/jetbrains-mono'
import 'katex/dist/katex.min.css'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import './app/style.css'

createRoot(document.getElementById('root')!).render(<App />)
if (import.meta.env.PROD && 'serviceWorker' in navigator) addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => {}) })
