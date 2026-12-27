import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Preview } from './visual-preview/Preview'
import { initPlaytestLedger } from './playtestLedger'
import './reset.css'

initPlaytestLedger()

createRoot(document.getElementById('root')!).render(
  <StrictMode><Preview /></StrictMode>,
)

// Register only in production builds. In dev, Vite's own module graph and
// HMR websocket already own reloading /index.html and every asset under it —
// a service worker sitting in front of that would cache-first its way into
// serving stale modules and silently defeating HMR, which costs real hours
// to even notice is happening.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch(() => {
      // Offline / blocked — game still runs from the network response.
    })
  })
  // When a new SW claims the page after a deploy, reload once so we are not
  // stuck on a frozen shell (old map / blank battle overlay).
  // The first claim already runs the current shell. Restarting it interrupts the intro.
  let controlled = !!navigator.serviceWorker.controller
  let refreshing = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (refreshing || !navigator.serviceWorker.controller) return
    if (!controlled) {
      controlled = true
      return
    }
    refreshing = true
    window.location.reload()
  })
}
