import { useSyncExternalStore } from 'react'
import config from '../../bildirim-ayari.json'
import defaultLevels from '../../sinir-mesajlari.json'
import type { Report } from './nag'
import type { AppState } from './state'
import { getState, subscribe as onStateChange } from './store'
import { totalOf } from './water'

const SERVER = config.sunucu.replace(/\/+$/, '')
// Yedek dosyasına girmesin diye ana kayıttan ayrı durur.
const TOKEN_KEY = 'bir-yudum:bildirim'

export const DEFAULT_LEVELS: string[] = defaultLevels
export const levelsOf = (s: AppState) => s.settings.levels ?? DEFAULT_LEVELS

export const pushReady = SERVER !== ''
export const pushSupported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

/** kapali | acik | bekliyor: sunucuya ulaşılamadı, yeniden denenecek | koptu: izin ya da abonelik kalkmış */
export type PushStatus = 'kapali' | 'acik' | 'bekliyor' | 'koptu'

const readToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}
let token = pushReady ? readToken() : null
let status: PushStatus = token ? 'acik' : 'kapali'
let lastSent = ''
let running = false
let again = false
const listeners = new Set<() => void>()

function setStatus(next: PushStatus) {
  if (next === status) return
  status = next
  listeners.forEach((l) => l())
}
export const usePushStatus = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => status,
  )

/** Sunucunun bilmesi gereken kadarı: ayarlar, seviyeler, son içme anı. */
export function buildReport(s: AppState, subscription: Report['subscription'], tz: string): Report {
  const { interval, repeat, sleepStart, sleepEnd } = s.settings
  const lastDay = Object.keys(s.days).sort().at(-1)
  const day = lastDay ? s.days[lastDay] : undefined
  const last = day?.entries.at(-1)
  return {
    subscription, interval, repeat, sleepStart, sleepEnd, tz,
    levels: levelsOf(s),
    lastDrink: last ? Date.parse(last.at) : null,
    done: !!day && totalOf(day) >= day.goal,
  }
}

const call = (method: string, path: string, body?: string) =>
  fetch(SERVER + path, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body,
    signal: AbortSignal.timeout(15_000),
  })

const plain = (sub: PushSubscription): Report['subscription'] => {
  const { endpoint, keys } = sub.toJSON()
  return { endpoint: endpoint!, p256dh: keys!.p256dh, auth: keys!.auth }
}

/** Son durumu sunucuya bildirir. Aynı anda tek istek gider; arada değişen olursa sonra bir daha. */
export async function syncPush(): Promise<void> {
  if (!token) return
  if (running) {
    again = true
    return
  }
  running = true
  try {
    do {
      again = false
      const reg = await navigator.serviceWorker.ready
      const sub = Notification.permission === 'granted' ? await reg.pushManager.getSubscription() : null
      if (!token) return
      if (!sub) {
        setStatus('koptu')
        return
      }
      const body = JSON.stringify(
        buildReport(getState(), plain(sub), Intl.DateTimeFormat().resolvedOptions().timeZone),
      )
      if (body !== lastSent) {
        const res = await call('PUT', '/cihaz', body)
        if (!res.ok) throw new Error(String(res.status))
        lastSent = body
      }
      setStatus('acik')
    } while (again)
  } catch {
    if (token) setStatus('bekliyor')
  } finally {
    running = false
  }
}

/** Sunucunun açık anahtarı; izin penceresi dokunuşa bağlı olduğu için önceden alınır. */
export async function fetchKey(): Promise<string | null> {
  try {
    const res = await fetch(SERVER + '/anahtar', { signal: AbortSignal.timeout(15_000) })
    const { anahtar } = (await res.json()) as { anahtar?: string }
    return res.ok && anahtar ? anahtar : null
  } catch {
    return null
  }
}

const bytes = (b64: string) =>
  Uint8Array.from(atob(b64.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))

export async function enablePush(key: string): Promise<'tamam' | 'izin-yok' | 'hata'> {
  try {
    if ((await Notification.requestPermission()) !== 'granted') return 'izin-yok'
    const reg = await navigator.serviceWorker.ready
    // Sunucu yeniden kurulduysa eski anahtarlı abonelik işe yaramaz.
    await (await reg.pushManager.getSubscription())?.unsubscribe()
    await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) })
    if (!token) {
      token = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
        .replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
      localStorage.setItem(TOKEN_KEY, token)
    }
    lastSent = ''
    await syncPush()
    return status === 'acik' ? 'tamam' : 'hata'
  } catch {
    if (token) setStatus('bekliyor')
    return 'hata'
  }
}

/** Sunucudaki kaydı da siler. Ulaşılamazsa abonelik yine kalkar; sunucu ilk denemede kaydı kendi siler. */
export async function disablePush(): Promise<void> {
  try {
    await call('DELETE', '/cihaz')
  } catch {
    /* çevrimdışı */
  }
  token = null
  lastSent = ''
  localStorage.removeItem(TOKEN_KEY)
  setStatus('kapali')
  try {
    const reg = await navigator.serviceWorker.ready
    await (await reg.pushManager.getSubscription())?.unsubscribe()
  } catch {
    /* zaten yok */
  }
}

export async function sendTest(): Promise<boolean> {
  try {
    return (await call('POST', '/deneme')).ok
  } catch {
    return false
  }
}

/** Su içilince ekranda bekleyen darlamaları kaldırır. */
export async function clearNotifications(): Promise<void> {
  if (!token) return
  try {
    const reg = await navigator.serviceWorker.ready
    for (const n of await reg.getNotifications()) n.close()
  } catch {
    /* desteklenmiyor */
  }
}

export function startPush(): void {
  if (!pushReady || !pushSupported) return
  let timer = 0
  const soon = () => {
    clearTimeout(timer)
    timer = window.setTimeout(() => void syncPush(), 400)
  }
  onStateChange(soon)
  window.addEventListener('online', soon)
  document.addEventListener('visibilitychange', () => {
    // Uygulama hemen kapatılırsa beklemeden gönder.
    if (document.visibilityState === 'hidden') clearTimeout(timer)
    void syncPush()
  })
  setInterval(() => status === 'bekliyor' && void syncPush(), 30_000)
  void syncPush()
}
