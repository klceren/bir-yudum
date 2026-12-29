import { createRoot } from 'react-dom/client'
import '@fontsource/caveat/latin-600.css'
import '@fontsource/caveat/latin-ext-600.css'
import './fonts.css'
import './styles.css'
import { App } from './App'
import { startPush } from './lib/push'

createRoot(document.getElementById('root')!).render(<App />)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const hadController = !!navigator.serviceWorker.controller
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) location.reload()
  })
  navigator.serviceWorker
    .register('./sw.js')
    .then((reg) => {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => {})
        // Yeni sürüme kimse bakmıyorken geç.
        else reg.waiting?.postMessage('yeni-surume-gec')
      })
    })
    .catch(() => {})
}

startPush()

// Tarayıcıdan verileri kalıcı tutmasını iste; reddederse uygulama yine çalışır.
void navigator.storage?.persist?.().catch(() => {})
