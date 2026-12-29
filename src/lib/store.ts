import { useEffect, useState, useSyncExternalStore } from 'react'
import { dayKey } from './date'
import { initialState, readState, type AppState } from './state'

const KEY = 'bir-yudum:v1'

function load(): AppState {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(KEY)
    if (raw === null) return initialState()
    const state = readState(JSON.parse(raw))
    if (state) return state
  } catch {
    /* aşağıda ele alınır */
  }
  // Okunamayan veriyi ezmeden kenara koy.
  try {
    if (raw) localStorage.setItem(KEY + ':okunamadi', raw)
  } catch {
    /* yer yok */
  }
  return initialState()
}

let state = load()
let saveFailed = false
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export const getState = () => state

export function update(fn: (s: AppState) => AppState) {
  state = fn(state)
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
    saveFailed = false
  } catch {
    saveFailed = true
  }
  emit()
}

// Uygulama iki yerde açıksa biri diğerinin kaydını ezmesin.
window.addEventListener('storage', (e) => {
  if (e.key !== KEY) return
  state = load()
  emit()
})

export const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const useAppState = () => useSyncExternalStore(subscribe, () => state)
export const useSaveFailed = () => useSyncExternalStore(subscribe, () => saveFailed)

/** Bugünün anahtarı; gece yarısında ve uygulama öne gelince yenilenir. */
export function useToday(): string {
  const [, setToday] = useState(() => dayKey(new Date()))
  useEffect(() => {
    const check = () => setToday(dayKey(new Date()))
    const timer = setInterval(check, 15_000)
    document.addEventListener('visibilitychange', check)
    window.addEventListener('pageshow', check)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('pageshow', check)
    }
  }, [])
  return dayKey(new Date())
}
