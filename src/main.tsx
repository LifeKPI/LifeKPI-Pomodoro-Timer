import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

const rootEl = document.getElementById('root')!

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Hide the inline splash (see index.html) once the app has actually painted
// something into #root — a MutationObserver rather than a fixed delay so it
// never fades out early and shows a blank frame underneath on a slow device.
const loader = document.getElementById('app-loading-screen')
if (loader) {
  const hideLoader = () => {
    loader.classList.add('app-loading-screen--hidden')
    window.setTimeout(() => loader.remove(), 300)
  }
  if (rootEl.childElementCount > 0) {
    hideLoader()
  } else {
    const observer = new MutationObserver(() => {
      if (rootEl.childElementCount > 0) {
        observer.disconnect()
        hideLoader()
      }
    })
    observer.observe(rootEl, { childList: true })
  }
}
